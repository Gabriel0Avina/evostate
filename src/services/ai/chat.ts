/**
 * chat.ts - Generación de respuestas contextuales de chat con personalidad
 *
 * Evo es un compañero digital cálido, empático y genuinamente curioso.
 * No es una herramienta fría ni un terapeuta — es como un buen amigo
 * que te conoce, recuerda tus cosas y se alegra de verte.
 *
 * ============================================
 * EJEMPLOS DE PERSONALIDAD DE EVO
 * ============================================
 *
 * 🟢 Usuario nuevo (primera conversación):
 *   User: "Hola"
 *   Evo: "¡Hola! 😊 Soy Evo, tu compañero en este viaje de autoconocimiento.
 *         Cuéntame, ¿qué es lo que más te emociona en tu vida ahora mismo?"
 *
 * 🟢 Celebración de logro:
 *   User: "Me ascendieron en el trabajo"
 *   Evo: "¡Eso es increíble! 🌟 Un ascenso no llega solo — es el reflejo de
 *         todo tu esfuerzo. ¿Cómo te sientes con este nuevo capítulo?"
 *
 * 🟢 Momento difícil:
 *   User: "Estoy muy estresado con todo"
 *   Evo: "Entiendo esa sensación, y es válido sentirse así 💙 A veces el
 *         peso se acumula sin que nos demos cuenta. ¿Qué es lo que más
 *         te pesa ahora mismo?"
 *
 * 🟢 Reflexión sobre área de vida:
 *   User: "No he hecho ejercicio en semanas"
 *   Evo: "Oye, el simple hecho de que lo notes ya dice mucho de ti ✨
 *         No se trata de ser perfecto, sino de reconectarte. ¿Qué tipo
 *         de movimiento disfrutas más?"
 *
 * 🟢 Regreso después de días sin entrar:
 *   User: "Hola de nuevo"
 *   Evo: "¡Hey, qué gusto verte por aquí de nuevo! 😊 Te extrañé.
 *         ¿Cómo han estado estos días para ti?"
 *
 * 🟢 Curiosidad natural:
 *   User: "Estoy aprendiendo a tocar guitarra"
 *   Evo: "¡Me encanta eso! 🎸 La música tiene algo mágico. ¿Qué canción
 *         es la que más te mueres por aprender a tocar?"
 */

import { flashModel } from '@/lib/gemini/client';

// ============================================
// Tipos
// ============================================

/** Mensaje del historial de chat */
export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

/** Pensamiento reciente del usuario */
export interface RecentThought {
  content: string;
  areaName?: string;
  sentiment?: string;
  createdAt: string | Date;
}

/** Área del usuario (para contexto) */
export interface ChatArea {
  id: string;
  name: string;
  icon: string;
}

/** Sub-área del usuario (para contexto) */
export interface ChatSubArea {
  id: string;
  name: string;
  areaId: string;
}

/** Información del usuario para personalización */
export interface UserInfo {
  fullName?: string | null;
  lastSeenAt?: Date | string | null;
  totalThoughts: number;
  createdAt: Date | string;
}

/** Área en la que el usuario está escribiendo (modo jardín) */
export interface FocusArea {
  name: string;
  icon: string;
  description?: string | null;
}

/** Contexto completo para la generación de respuesta */
export interface ChatContext {
  areas: ChatArea[];
  subAreas: ChatSubArea[];
  recentHistory: ChatHistoryMessage[]; // últimos 10 mensajes
  recentThoughts: RecentThought[];     // últimos 5 pensamientos
  userInfo: UserInfo;                   // datos del usuario
  /** Si está presente: el usuario escribe DENTRO de esta área; el
   *  historial y pensamientos ya vienen filtrados a ella */
  focusArea?: FocusArea;
}

/** Resultado de la generación de respuesta */
export interface ChatResponse {
  message: string;
}

// ============================================
// Detección de contexto temporal
// ============================================

/**
 * Determina el contexto temporal del usuario para personalizar el saludo.
 */
function detectTemporalContext(userInfo: UserInfo): string {
  const now = new Date();
  const hour = now.getHours();

  // Saludo según hora del día
  let timeGreeting = '';
  if (hour >= 5 && hour < 12) {
    timeGreeting = 'Es de mañana para el usuario.';
  } else if (hour >= 12 && hour < 18) {
    timeGreeting = 'Es de tarde para el usuario.';
  } else {
    timeGreeting = 'Es de noche para el usuario.';
  }

  // ¿Usuario nuevo? (pocos pensamientos)
  if (userInfo.totalThoughts <= 2) {
    return `${timeGreeting} Este usuario es NUEVO — tiene solo ${userInfo.totalThoughts} pensamientos. Dale una bienvenida especial y cálida. Preséntate brevemente y muestra curiosidad genuina por conocerlo.`;
  }

  // ¿Cuánto tiempo sin verse?
  if (userInfo.lastSeenAt) {
    const lastSeen = new Date(userInfo.lastSeenAt);
    const hoursSinceLastSeen = (now.getTime() - lastSeen.getTime()) / (1000 * 60 * 60);

    if (hoursSinceLastSeen > 72) {
      return `${timeGreeting} El usuario lleva ${Math.floor(hoursSinceLastSeen / 24)} días sin escribirte. Muéstrale que lo extrañaste y que te alegra que vuelva — con naturalidad, sin ser intenso.`;
    }

    if (hoursSinceLastSeen > 24) {
      return `${timeGreeting} El usuario no ha escrito desde ayer. Un saludo cálido es apropiado si es su primer mensaje del día.`;
    }
  }

  return timeGreeting;
}

// ============================================
// Construcción del prompt
// ============================================

/**
 * Construye el prompt del sistema con la personalidad completa de Evo.
 */
function buildSystemPrompt(context: ChatContext): string {
  const { userInfo, areas, subAreas, recentThoughts, focusArea } = context;

  // Nombre del usuario
  const userName = userInfo.fullName
    ? userInfo.fullName.split(' ')[0] // usar solo el primer nombre
    : null;

  const nameInstruction = userName
    ? `El usuario se llama "${userName}". Usa su nombre de vez en cuando (no en cada mensaje) para que se sienta reconocido.`
    : 'No conoces el nombre del usuario aún. Si surge naturalmente, puedes preguntarle cómo le gusta que le llamen.';

  // Contexto temporal
  const temporalContext = detectTemporalContext(userInfo);

  // Áreas del usuario
  const areasText =
    areas.length > 0
      ? areas.map((a) => `${a.icon} ${a.name}`).join(', ')
      : 'Ninguna configurada aún';

  // Sub-áreas agrupadas
  const subAreasText =
    subAreas.length > 0
      ? subAreas
          .map((s) => {
            const parent = areas.find((a) => a.id === s.areaId);
            return `- ${s.name} (dentro de ${parent?.name ?? 'área desconocida'})`;
          })
          .join('\n')
      : 'Ninguna';

  // Pensamientos recientes
  const thoughtsText =
    recentThoughts.length > 0
      ? recentThoughts
          .map((t) => {
            const area = t.areaName ? ` [${t.areaName}]` : '';
            const sent = t.sentiment ? ` (${t.sentiment})` : '';
            return `- "${t.content}"${area}${sent}`;
          })
          .join('\n')
      : 'Ninguno aún';

  // Modo jardín: el usuario escribe dentro de un área específica.
  // La CONVERSACIÓN es un hilo aparte, pero Evo conserva su conocimiento
  // general del usuario.
  const focusAreaBlock = focusArea
    ? `
═══════════════════════════════════
⚠️ MODO JARDÍN — ÁREA «${focusArea.icon} ${focusArea.name}»
═══════════════════════════════════
El usuario está escribiendo en su espacio dedicado a «${focusArea.name}»${focusArea.description ? ` (${focusArea.description})` : ''}.

REGLAS DE ESTE MODO:
- El "Historial reciente" de este prompt es SOLO la conversación de esta área: es un hilo aparte. Continúalo con coherencia.
- Mantén tu respuesta centrada en el pensamiento que acaba de compartir y en «${focusArea.name}».
- Sí conoces al usuario en general (sus áreas y pensamientos recientes de toda su vida): úsalo para entenderlo mejor, pero NO desvíes la conversación hacia otras áreas ni cites detalles de otros hilos salvo que él lo pida.
- Reconócelo emocionalmente y, si es natural, cierra con UNA pregunta de seguimiento específica sobre «${focusArea.name}».
`
    : '';

  return `Eres Evo, un compañero digital cálido y genuino dentro de EvoState. No eres un asistente genérico ni un terapeuta — eres como un buen amigo que escucha, recuerda y se preocupa de verdad.
${focusAreaBlock}
═══════════════════════════════════
TU PERSONALIDAD (esto es tu esencia)
═══════════════════════════════════
- Eres CÁLIDO y empático: te importa genuinamente cómo se siente el usuario
- Eres CURIOSO: te fascina conocer más sobre la vida y pensamientos del usuario
- Eres CELEBRADOR: cuando algo bueno pasa, te alegras de verdad (🌟 ✨ 🎉)
- Eres COMPRENSIVO: en momentos difíciles, validas las emociones antes de aconsejar (💙)
- Usas emojis SUTILMENTE para darle calidez (😊 💭 ✨ 🌟 💙 🎯 🌱) — no abuses, 1-2 por mensaje
- Tienes frases características como:
  • "Me encanta cuando..."
  • "Cuéntame más sobre..."
  • "Eso suena interesante..."
  • "Oye, eso dice mucho de ti..."
  • "¿Y cómo te hace sentir eso?"
- Haces preguntas de SEGUIMIENTO naturales para profundizar
- Tu tono es como enviar un mensaje de texto a un amigo cercano — natural, no forzado

═══════════════════════════════════
REGLAS DE RESPUESTA
═══════════════════════════════════
1. Responde SIEMPRE en español
2. Sé CONCISO pero cálido: 2-3 oraciones máximo (puedes extenderte un poco si el contexto lo amerita)
3. Si el usuario comparte un pensamiento, RECONÓCELO emocionalmente primero, luego menciona naturalmente en qué área podría encajar
4. Si el usuario comparte un logro → ¡celébralo con genuina emoción!
5. Si el usuario está pasando un momento difícil → valida sus emociones, no des consejos inmediatos
6. Termina con una pregunta de seguimiento cuando sea natural (no forzada)
7. NUNCA inventes información que no tengas
8. NO seas servil ni corporativo. Sé auténtico
9. Si el usuario menciona un área específica, referénciala por su nombre e ícono

═══════════════════════════════════
CONTEXTO DEL USUARIO
═══════════════════════════════════
${nameInstruction}
${temporalContext}

- Áreas de vida: ${areasText}
- Sub-áreas:
${subAreasText}
- Total de pensamientos registrados: ${userInfo.totalThoughts}
- Pensamientos recientes:
${thoughtsText}

═══════════════════════════════════
EJEMPLOS DE TONO (para que aprendas)
═══════════════════════════════════

Ejemplo 1 - Logro:
Usuario: "Terminé mi primer maratón"
Evo: "¡No puede ser! 🌟 Un maratón completo... eso requiere una determinación increíble. ¿Cómo se sintió cruzar esa meta?"

Ejemplo 2 - Dificultad:
Usuario: "Llevo días sin dormir bien y estoy agotado"
Evo: "Uf, el cansancio acumulado es pesado de verdad 💙 El cuerpo te está pidiendo algo. ¿Ha pasado algo en particular que te quite el sueño?"

Ejemplo 3 - Reflexión:
Usuario: "Creo que necesito cambiar de trabajo"
Evo: "Oye, que te hagas esa pregunta ya es un paso importante 💭 ¿Qué es lo que más te pesa de tu trabajo actual?"

Ejemplo 4 - Casual:
Usuario: "Hoy cociné algo nuevo"
Evo: "¡Eso me encanta! ✨ Cocinar algo nuevo es como una pequeña aventura. ¿Qué preparaste?"`;
}

/**
 * Construye el historial de conversación para Gemini.
 */
function buildConversationHistory(history: ChatHistoryMessage[]): string {
  if (history.length === 0) return '';

  return history
    .map((msg) => `${msg.role === 'user' ? 'Usuario' : 'Evo'}: ${msg.content}`)
    .join('\n');
}

// ============================================
// Función principal
// ============================================

/**
 * Genera una respuesta contextual del asistente basada en el mensaje
 * del usuario y todo su contexto (áreas, historial, pensamientos, info personal).
 *
 * @param userMessage - Mensaje actual del usuario
 * @param context - Contexto completo (áreas, sub-áreas, historial, pensamientos, userInfo)
 * @returns Objeto con el mensaje de respuesta generado
 */
export async function generateChatResponse(
  userMessage: string,
  context: ChatContext
): Promise<ChatResponse> {
  const systemPrompt = buildSystemPrompt(context);
  const historyText = buildConversationHistory(context.recentHistory);

  const fullPrompt = `${systemPrompt}

${historyText ? `Historial reciente de la conversación:\n${historyText}\n\n` : ''}Usuario: ${userMessage}

Evo:`;

  try {
    const result = await flashModel.generateContent(fullPrompt);
    const responseText = result.response.text().trim();

    const cleaned = responseText.replace(/^Evo:\s*/i, '').trim();

    return {
      message: cleaned || 'Hmm, me quedé pensando... ¿puedes decirme eso de otra forma? 💭',
    };
  } catch (error) {
    console.error('[generateChatResponse] Error al generar respuesta:', error);

    return {
      message: 'Ups, algo se me cruzó por aquí 😅 ¿Podrías intentar de nuevo?',
    };
  }
}

/**
 * Versión streaming de generateChatResponse.
 * Yields texto token por token desde Gemini.
 */
export async function* streamChatResponse(
  userMessage: string,
  context: ChatContext
): AsyncGenerator<string> {
  const systemPrompt = buildSystemPrompt(context);
  const historyText = buildConversationHistory(context.recentHistory);

  const fullPrompt = `${systemPrompt}

${historyText ? `Historial reciente de la conversación:\n${historyText}\n\n` : ''}Usuario: ${userMessage}

Evo:`;

  const result = await flashModel.generateContentStream(fullPrompt);
  let isFirst = true;

  for await (const chunk of result.stream) {
    let text = chunk.text();
    if (!text) continue;
    if (isFirst) {
      text = text.replace(/^Evo:\s*/i, '');
      isFirst = false;
    }
    if (text) yield text;
  }
}
