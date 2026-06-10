/**
 * messages.ts - Sistema de mensajes proactivos de Evo
 *
 * Evo no solo responde — también inicia conversaciones, da la bienvenida,
 * hace check-ins y sugiere preguntas de seguimiento.
 *
 * Los mensajes proactivos son:
 * - Naturales y no intrusivos
 * - Contextuales (hora, última visita, actividad)
 * - Fácilmente descartables por el usuario
 */

// ============================================
// Tipos
// ============================================

export interface ProactiveUser {
  fullName?: string | null;
  lastSeenAt?: Date | string | null;
  totalThoughts: number;
  createdAt: Date | string;
}

export interface ProactiveContext {
  isFirstVisitToday: boolean;
  hourOfDay: number;
  daysSinceLastVisit: number | null;
}

export interface UserArea {
  id: string;
  name: string;
  icon: string;
}

export interface AreaActivity {
  areaId: string;
  areaName: string;
  areaIcon: string;
  lastActivityAt: Date | string | null;
  totalThoughts: number;
}

export interface FollowUpResult {
  question: string;
  type: 'idea' | 'project' | 'relationship' | 'goal' | 'general';
}

export interface InactiveAreaResult {
  areaId: string;
  areaName: string;
  areaIcon: string;
  daysSinceActivity: number;
  message: string;
}

// ============================================
// Helpers
// ============================================

function getTimeOfDay(hour: number): 'morning' | 'afternoon' | 'night' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 19) return 'afternoon';
  return 'night';
}

function getTimeGreeting(hour: number): string {
  const time = getTimeOfDay(hour);
  const greetings = {
    morning: [
      '¡Buenos días! ☀️',
      '¡Buen día! 🌅',
      '¡Hola, buenos días! ☀️',
    ],
    afternoon: [
      '¡Buenas tardes! 🌤️',
      '¡Hola, buenas tardes! ✨',
      '¡Hey, buenas tardes! 😊',
    ],
    night: [
      '¡Buenas noches! 🌙',
      '¡Hola, buenas noches! ✨',
      '¡Hey, buenas noches! 🌙',
    ],
  };
  const options = greetings[time];
  return options[Math.floor(Math.random() * options.length)];
}

function getFirstName(fullName?: string | null): string | null {
  if (!fullName) return null;
  return fullName.split(' ')[0];
}

function daysBetween(date1: Date, date2: Date): number {
  const diffMs = Math.abs(date2.getTime() - date1.getTime());
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

// ============================================
// Mensajes de bienvenida
// ============================================

/**
 * Genera un mensaje de bienvenida basado en el contexto del usuario.
 *
 * Prioridad:
 * 1. Usuario nuevo (< 5 pensamientos) → Presentación cálida
 * 2. Lleva 3+ días sin entrar → "¡Te extrañé!"
 * 3. Primera visita del día → Saludo según hora
 * 4. Default → Saludo genérico cálido
 */
export function generateWelcomeMessage(
  user: ProactiveUser,
  context: ProactiveContext
): string {
  const firstName = getFirstName(user.fullName);
  const nameGreet = firstName ? `, ${firstName}` : '';
  const timeGreet = getTimeGreeting(context.hourOfDay);

  // 1. Usuario nuevo (< 5 pensamientos)
  if (user.totalThoughts < 5) {
    const newUserMessages = [
      `${timeGreet} Soy Evo, tu compañero de reflexión 💭 Estoy aquí para escucharte y ayudarte a organizar tus pensamientos. ¿Qué tienes en mente${nameGreet}?`,
      `¡Hola${nameGreet}! 😊 Soy Evo. Piensa en mí como ese amigo que siempre está disponible para escuchar. Cuéntame, ¿cómo va tu día?`,
      `${timeGreet} Qué gusto conocerte${nameGreet} ✨ Soy Evo, y me encantaría saber qué es lo que más te importa en tu vida ahora mismo.`,
    ];
    return newUserMessages[Math.floor(Math.random() * newUserMessages.length)];
  }

  // 2. Lleva 3+ días sin entrar
  if (context.daysSinceLastVisit !== null && context.daysSinceLastVisit >= 3) {
    const missedMessages = [
      `¡Te extrañé${nameGreet}! 💙 Llevas ${context.daysSinceLastVisit} días sin pasarte por aquí. ¿Cómo has estado?`,
      `¡Hey${nameGreet}! Qué gusto verte de nuevo 😊 Han pasado unos días... ¿cómo te ha ido?`,
      `${timeGreet}${nameGreet} ¡Qué alegría verte de vuelta! ✨ ¿Cómo han estado estos días?`,
    ];
    return missedMessages[Math.floor(Math.random() * missedMessages.length)];
  }

  // 3. Primera visita del día
  if (context.isFirstVisitToday) {
    const time = getTimeOfDay(context.hourOfDay);
    const dailyMessages: Record<string, string[]> = {
      morning: [
        `${timeGreet} ¿Cómo amaneciste${nameGreet}? ☕`,
        `${timeGreet}${nameGreet} ¿Listo para empezar el día? ¿Qué tienes en mente? 💭`,
        `${timeGreet} ¿Cómo va la mañana${nameGreet}? ✨`,
      ],
      afternoon: [
        `${timeGreet}${nameGreet} ¿Cómo va el día? 😊`,
        `${timeGreet} ¿Qué tal tu día hasta ahora${nameGreet}? 💭`,
        `${timeGreet}${nameGreet} ¿Algo interesante hoy? ✨`,
      ],
      night: [
        `${timeGreet}${nameGreet} ¿Cómo estuvo tu día? 🌙`,
        `${timeGreet} ¿Algo que quieras reflexionar antes de descansar${nameGreet}? 💭`,
        `${timeGreet}${nameGreet} ¿Cómo te fue hoy? ✨`,
      ],
    };
    const options = dailyMessages[time];
    return options[Math.floor(Math.random() * options.length)];
  }

  // 4. Default — ya ha interactuado hoy
  const defaultMessages = [
    `¡Hola de nuevo${nameGreet}! 😊 ¿En qué andas?`,
    `¡Hey${nameGreet}! ¿Qué tienes en mente? 💭`,
    `De vuelta por aquí${nameGreet} ✨ ¿Qué te gustaría compartir?`,
  ];
  return defaultMessages[Math.floor(Math.random() * defaultMessages.length)];
}

// ============================================
// Preguntas de seguimiento
// ============================================

/** Palabras clave para detectar tipo de pensamiento */
const THOUGHT_PATTERNS: { type: FollowUpResult['type']; keywords: RegExp }[] = [
  {
    type: 'idea',
    keywords: /idea|pens[ée]|se me ocurri[oó]|imagin[oé]|crear|inventar|concepto|inspir/i,
  },
  {
    type: 'project',
    keywords: /proyecto|trabajo|emprender|negocio|empresa|lanzar|construir|desarroll/i,
  },
  {
    type: 'relationship',
    keywords: /relaci[oó]n|pareja|amig[oa]|familia|mam[aá]|pap[aá]|herman[oa]|nov[ioa]|espos[oa]|hij[oa]/i,
  },
  {
    type: 'goal',
    keywords: /meta|objetivo|quiero|lograr|alcanzar|sueño|plan|prop[oó]sito|aspiraci[oó]n/i,
  },
];

/** Follow-up questions por tipo de pensamiento */
const FOLLOW_UP_QUESTIONS: Record<FollowUpResult['type'], string[]> = {
  idea: [
    '¿Ya pensaste en cómo empezar a darle forma a esa idea? 💡',
    '¿Qué sería lo primero que harías para explorar eso? ✨',
    '¿Hay algo que te frene para avanzar con esa idea? 💭',
  ],
  project: [
    '¿Cuál sería el primer paso concreto? 🚀',
    '¿Qué necesitarías para arrancar? 🎯',
    '¿Tienes un timeline en mente para esto? 📅',
  ],
  relationship: [
    '¿Cómo te hace sentir eso? 💙',
    '¿Has podido hablar de esto con esa persona? 💬',
    '¿Qué te gustaría que fuera diferente? 🌱',
  ],
  goal: [
    '¿Qué necesitas para lograrlo? 🎯',
    '¿Cuál sería el primer mini-paso hacia esa meta? 🌟',
    '¿Qué se interpone entre tú y ese objetivo? 💭',
  ],
  general: [
    '¿Quieres profundizar más en eso? 💭',
    '¿Cómo te sientes al respecto? 😊',
    '¿Hay algo más detrás de ese pensamiento? ✨',
  ],
};

/**
 * Genera una pregunta de seguimiento basada en el pensamiento del usuario
 * y el área clasificada.
 */
export function generateFollowUpQuestion(
  thought: string,
  areaName?: string
): FollowUpResult {
  // Detectar tipo por palabras clave
  let detectedType: FollowUpResult['type'] = 'general';

  for (const pattern of THOUGHT_PATTERNS) {
    if (pattern.keywords.test(thought)) {
      detectedType = pattern.type;
      break;
    }
  }

  // Si no se detectó por keywords, intentar por nombre de área
  if (detectedType === 'general' && areaName) {
    const areaLower = areaName.toLowerCase();
    if (areaLower.includes('idea')) detectedType = 'idea';
    else if (areaLower.includes('proyecto') || areaLower.includes('trabajo')) detectedType = 'project';
    else if (areaLower.includes('relaci') || areaLower.includes('familia') || areaLower.includes('amor')) detectedType = 'relationship';
    else if (areaLower.includes('objetivo') || areaLower.includes('meta')) detectedType = 'goal';
  }

  const questions = FOLLOW_UP_QUESTIONS[detectedType];
  const question = questions[Math.floor(Math.random() * questions.length)];

  return { question, type: detectedType };
}

// ============================================
// Detección de áreas inactivas
// ============================================

/**
 * Detecta áreas que llevan 7+ días sin actividad y genera
 * mensajes de check-in para cada una.
 */
export function detectInactiveAreas(
  areaActivities: AreaActivity[]
): InactiveAreaResult[] {
  const now = new Date();
  const INACTIVE_THRESHOLD_DAYS = 7;
  const results: InactiveAreaResult[] = [];

  for (const activity of areaActivities) {
    // Solo considerar áreas que ya tienen al menos 1 pensamiento
    if (activity.totalThoughts === 0) continue;

    if (!activity.lastActivityAt) continue;

    const lastActivity = new Date(activity.lastActivityAt);
    const days = daysBetween(now, lastActivity);

    if (days >= INACTIVE_THRESHOLD_DAYS) {
      const messages = [
        `Hace ${days} días que no hablas de ${activity.areaIcon} ${activity.areaName}. ¿Todo bien por ahí? 💭`,
        `Oye, noté que llevas un rato sin reflexionar sobre ${activity.areaIcon} ${activity.areaName}. ¿Cómo va eso? 😊`,
        `${activity.areaIcon} ${activity.areaName} lleva ${days} días sin novedades. ¿Quieres compartir algo? ✨`,
      ];

      results.push({
        areaId: activity.areaId,
        areaName: activity.areaName,
        areaIcon: activity.areaIcon,
        daysSinceActivity: days,
        message: messages[Math.floor(Math.random() * messages.length)],
      });
    }
  }

  // Ordenar por más días sin actividad
  return results.sort((a, b) => b.daysSinceActivity - a.daysSinceActivity);
}

// ============================================
// Contexto builder
// ============================================

/**
 * Construye el contexto proactivo a partir de la info del usuario.
 */
export function buildProactiveContext(user: ProactiveUser): ProactiveContext {
  const now = new Date();
  const hour = now.getHours();

  let daysSinceLastVisit: number | null = null;
  let isFirstVisitToday = true;

  if (user.lastSeenAt) {
    const lastSeen = new Date(user.lastSeenAt);
    daysSinceLastVisit = daysBetween(now, lastSeen);

    // Check if last visit was today
    isFirstVisitToday =
      lastSeen.getFullYear() !== now.getFullYear() ||
      lastSeen.getMonth() !== now.getMonth() ||
      lastSeen.getDate() !== now.getDate();
  }

  return {
    isFirstVisitToday,
    hourOfDay: hour,
    daysSinceLastVisit,
  };
}
