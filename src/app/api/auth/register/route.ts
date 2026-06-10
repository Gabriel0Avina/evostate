import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma/client';
import { hashPassword, generateToken, normalizeEmail, setAuthCookie } from '@/lib/auth';
import { rateLimit, getClientIp } from '@/lib/rate-limit';
import { DEFAULT_AREAS } from '@/lib/constants';

const MIN_PASSWORD_LENGTH = 8;

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const limit = rateLimit(`register:${ip}`, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Intenta de nuevo más tarde.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const body = await req.json();
    const { email: rawEmail, password, fullName } = body as {
      email?: string;
      password?: string;
      fullName?: string;
    };

    // Validate
    if (!rawEmail || !password) {
      return NextResponse.json(
        { error: 'Email y contraseña son requeridos' },
        { status: 400 }
      );
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres` },
        { status: 400 }
      );
    }

    const email = normalizeEmail(rawEmail);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Email inválido' },
        { status: 400 }
      );
    }

    // Check if user exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: 'Ya existe una cuenta con este email' },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user + default areas + area health atomically
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email,
          password: hashedPassword,
          fullName: fullName?.trim() || null,
          avatarState: 'neutral',
          areas: {
            create: DEFAULT_AREAS.map((area, index) => ({
              name: area.name,
              icon: area.icon,
              color: area.color,
              sortOrder: index,
              isActive: true,
            })),
          },
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          avatarState: true,
          areas: {
            select: { id: true, name: true, icon: true, color: true, sortOrder: true, isActive: true },
          },
        },
      });

      await tx.areaHealth.createMany({
        data: created.areas.map((area) => ({
          userId: created.id,
          areaId: area.id,
          healthScore: 50,
          totalThoughts: 0,
          weeklyThoughts: 0,
        })),
      });

      return created;
    });

    const token = generateToken({ userId: user.id, email: user.email });

    const res = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          avatarState: user.avatarState,
        },
        areas: user.areas,
      },
      { status: 201 }
    );
    setAuthCookie(res, token);
    return res;
  } catch (error) {
    console.error('[register] Error:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
