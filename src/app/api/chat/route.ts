import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma/client';
import { getAuthFromRequest } from '@/lib/auth';
import { rateLimit } from '@/lib/rate-limit';
import { streamChatResponse } from '@/services/ai/chat';
import { classifyThought, type ClassificationResult } from '@/services/ai/classifier';
import { analyzeSentiment } from '@/services/ai/sentiment';
import { generateFollowUpQuestion } from '@/services/proactive/messages';
import type { ChatContext, ChatHistoryMessage, RecentThought, ChatArea, ChatSubArea, UserInfo } from '@/services/ai/chat';
import type { AvatarState } from '@/lib/constants';

const META_MARKER = '\n\n<<<META>>>';
const ERROR_MARKER = '\n\n<<<ERROR>>>';

// Cada mensaje dispara 3 llamadas a Gemini (chat + clasificación + sentimiento):
// limitar longitud y frecuencia protege la cuota de la API.
const MAX_MESSAGE_LENGTH = 4000;
const CHAT_RATE_LIMIT = { maxAttempts: 10, windowMs: 60 * 1000 };

// GET: Load chat history (los 100 más recientes, en orden cronológico)
export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const recentMessages = await prisma.chatMessage.findMany({
      where: { userId: auth.userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        role: true,
        content: true,
        thoughtId: true,
        createdAt: true,
        thought: {
          select: {
            areaId: true,
            sentiment: true,
            sentimentScore: true,
            classificationConfidence: true,
            area: { select: { name: true } },
          },
        },
      },
    });

    const messages = recentMessages.reverse().map((m) => ({
      id: m.id,
      role: m.role,
      content: m.content,
      thoughtId: m.thoughtId,
      areaId: m.thought?.areaId ?? null,
      createdAt: m.createdAt,
      classification:
        m.thought?.area && m.thought.classificationConfidence != null
          ? { area: m.thought.area.name, confidence: m.thought.classificationConfidence }
          : undefined,
      sentiment:
        m.thought?.sentiment != null
          ? { label: m.thought.sentiment, score: m.thought.sentimentScore ?? 0 }
          : undefined,
    }));

    return NextResponse.json({ messages });
  } catch (error) {
    console.error('[chat GET] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

// POST: Send message — streaming response
export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const limit = rateLimit(`chat:${auth.userId}`, CHAT_RATE_LIMIT.maxAttempts, CHAT_RATE_LIMIT.windowMs);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Estás escribiendo muy rápido. Espera un momento.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    // forcedAreaId: el usuario escribió DESDE un jardín del valle → el
    // pensamiento se clasifica directo en esa área (sin llamar al clasificador)
    const { message, forcedAreaId } = body as { message?: string; forcedAreaId?: string };

    if (!message?.trim()) {
      return NextResponse.json({ error: 'Mensaje es requerido' }, { status: 400 });
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `El mensaje no puede superar ${MAX_MESSAGE_LENGTH} caracteres` },
        { status: 400 }
      );
    }

    const userMessage = message.trim();
    const userId = auth.userId;

    // Get user context
    const [userAreas, userSubAreas, recentMessages, recentThoughtsRaw, userData, totalThoughts, userPrefs] =
      await Promise.all([
        prisma.area.findMany({
          where: { userId, isActive: true },
          select: { id: true, name: true, icon: true, color: true, description: true },
          orderBy: { sortOrder: 'asc' },
        }),
        prisma.subArea.findMany({
          where: { userId },
          select: { id: true, name: true, areaId: true },
        }),
        prisma.chatMessage.findMany({
          // Modo jardín: solo el historial de ESA área (mensajes ligados
          // a pensamientos del área) — la conversación general no se mezcla
          where: forcedAreaId
            ? { userId, thought: { areaId: forcedAreaId } }
            : { userId },
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: { role: true, content: true },
        }),
        prisma.thought.findMany({
          // Siempre globales: Evo conserva el contexto general del usuario
          // aunque la CONVERSACIÓN esté separada por área
          where: { userId, isArchived: false },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: {
            content: true,
            sentiment: true,
            createdAt: true,
            area: { select: { name: true } },
          },
        }),
        prisma.user.findUnique({
          where: { id: userId },
          select: { fullName: true, lastSeenAt: true, createdAt: true },
        }),
        prisma.thought.count({ where: { userId } }),
        prisma.userPreferences.findUnique({
          where: { userId },
          select: { enableFollowUpQuestions: true },
        }),
      ]);

    // Persist the user's message BEFORE calling the AI: if the stream
    // fails or the user closes the tab, their thought is not lost.
    const userChatMessage = await prisma.chatMessage.create({
      data: { userId, role: 'user', content: userMessage },
    });

    const chatAreas: ChatArea[] = userAreas.map((a) => ({ id: a.id, name: a.name, icon: a.icon }));
    const chatSubAreas: ChatSubArea[] = userSubAreas.map((s) => ({ id: s.id, name: s.name, areaId: s.areaId }));
    const recentHistory: ChatHistoryMessage[] = recentMessages.reverse().map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));
    const recentThoughts: RecentThought[] = recentThoughtsRaw.map((t) => ({
      content: t.content,
      areaName: t.area?.name,
      sentiment: t.sentiment ?? undefined,
      createdAt: t.createdAt.toISOString(),
    }));
    const userInfo: UserInfo = {
      fullName: userData?.fullName ?? null,
      lastSeenAt: userData?.lastSeenAt ?? null,
      totalThoughts,
      createdAt: userData?.createdAt ?? new Date(),
    };

    // Si el mensaje viene de un jardín específico, el área ya está decidida
    // y la respuesta de Evo se enfoca exclusivamente en ella.
    const forcedArea = forcedAreaId ? userAreas.find((a) => a.id === forcedAreaId) : undefined;

    const context: ChatContext = {
      areas: chatAreas,
      subAreas: chatSubAreas,
      recentHistory,
      recentThoughts,
      userInfo,
      ...(forcedArea
        ? {
            focusArea: {
              name: forcedArea.name,
              icon: forcedArea.icon,
              description: forcedArea.description,
            },
          }
        : {}),
    };
    const classifyPromise: Promise<ClassificationResult> = forcedArea
      ? Promise.resolve({
          areaId: forcedArea.id,
          subAreaId: null,
          confidence: 1,
          reasoning: 'Escrito directamente en el jardín del área',
        })
      : classifyThought(
          userMessage,
          userAreas.map((a) => ({ id: a.id, name: a.name, description: a.description })),
          userSubAreas.map((s) => ({ id: s.id, areaId: s.areaId, name: s.name }))
        );
    const sentimentPromise = analyzeSentiment(userMessage);

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullText = '';

          // Stream chat response (runs in parallel with classify + sentiment)
          for await (const chunk of streamChatResponse(userMessage, context)) {
            fullText += chunk;
            controller.enqueue(encoder.encode(chunk));
          }

          const cleaned = fullText.trim() || 'Hmm, me quedé pensando... ¿puedes decirme eso de otra forma? 💭';

          // Await classification + sentiment (likely already done)
          const [classification, sentimentResult] = await Promise.all([classifyPromise, sentimentPromise]);

          // Persist thought + assistant message + user state atomically
          const thought = await prisma.$transaction(async (tx) => {
            const created = await tx.thought.create({
              data: {
                userId,
                content: userMessage,
                areaId: classification.areaId || null,
                subAreaId: classification.subAreaId || null,
                sentiment: sentimentResult.sentiment,
                sentimentScore: sentimentResult.score,
                classificationConfidence: classification.confidence,
                isManuallyClassified: Boolean(forcedArea),
              },
            });

            await tx.chatMessage.update({
              where: { id: userChatMessage.id },
              data: { thoughtId: created.id },
            });

            await tx.chatMessage.create({
              data: { userId, role: 'assistant', content: cleaned, thoughtId: created.id },
            });

            await tx.user.update({
              where: { id: userId },
              data: { avatarState: sentimentResult.avatarState as AvatarState, lastSeenAt: new Date() },
            });

            if (classification.areaId) {
              await tx.areaHealth.upsert({
                where: { userId_areaId: { userId, areaId: classification.areaId } },
                update: {
                  totalThoughts: { increment: 1 },
                  weeklyThoughts: { increment: 1 },
                  lastActivityAt: new Date(),
                },
                create: {
                  userId,
                  areaId: classification.areaId,
                  healthScore: 50,
                  totalThoughts: 1,
                  weeklyThoughts: 1,
                  lastActivityAt: new Date(),
                },
              });
            }

            return created;
          });

          // Follow-up
          const classifiedArea = userAreas.find((a) => a.id === classification.areaId);
          const classifiedSubArea = userSubAreas.find((s) => s.id === classification.subAreaId);
          const enableFollowUp = !userPrefs || userPrefs.enableFollowUpQuestions !== false;
          const followUp = enableFollowUp ? generateFollowUpQuestion(userMessage, classifiedArea?.name) : null;

          // Send metadata
          const meta = {
            thoughtId: thought.id,
            classification: {
              areaId: classification.areaId,
              areaName: classifiedArea?.name ?? 'Sin clasificar',
              subAreaId: classification.subAreaId ?? undefined,
              subAreaName: classifiedSubArea?.name ?? undefined,
              confidence: classification.confidence,
            },
            sentiment: {
              label: sentimentResult.sentiment,
              score: sentimentResult.score,
              avatarState: sentimentResult.avatarState,
            },
            ...(followUp ? { followUp: { question: followUp.question, type: followUp.type } } : {}),
          };

          controller.enqueue(encoder.encode(`${META_MARKER}${JSON.stringify(meta)}`));
          controller.close();
        } catch (err) {
          console.error('[chat POST stream] Error:', err);
          controller.enqueue(encoder.encode(`${ERROR_MARKER}{"message":"Error al procesar el mensaje"}`));
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-cache',
      },
    });
  } catch (error) {
    console.error('[chat POST] Error:', error);
    return NextResponse.json({ error: 'Error al procesar el mensaje' }, { status: 500 });
  }
}
