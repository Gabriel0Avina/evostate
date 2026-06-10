/**
 * sentiment.ts - Análisis de sentimiento
 *
 * Usa Gemini Flash para analizar el sentimiento de un texto
 * y mapear el resultado a un estado del avatar 3D.
 */

import { flashModel } from '@/lib/gemini/client';

// ============================================
// Tipos
// ============================================

/** Sentimiento detectado */
export type Sentiment = 'positive' | 'neutral' | 'negative';

/** Estado emocional del avatar */
export type AvatarState = 'happy' | 'neutral' | 'sad' | 'excited';

/** Resultado del análisis de sentimiento */
export interface SentimentResult {
  sentiment: Sentiment;
  score: number; // -1 a 1
  avatarState: AvatarState;
}

// ============================================
// Helpers
// ============================================

/**
 * Limpia la respuesta de Gemini eliminando bloques markdown ```json.
 */
function cleanJsonResponse(raw: string): string {
  let cleaned = raw.trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  const match = cleaned.match(/\{[\s\S]*\}/);
  return match ? match[0] : cleaned;
}

/**
 * Mapea un score de sentimiento (-1 a 1) al estado del avatar.
 *
 * Reglas:
 *   score > 0.5       → excited
 *   score 0.2 a 0.5   → happy
 *   score -0.2 a 0.2  → neutral
 *   score < -0.2      → sad
 */
export function mapScoreToAvatarState(score: number): AvatarState {
  if (score > 0.5) return 'excited';
  if (score >= 0.2) return 'happy';
  if (score >= -0.2) return 'neutral';
  return 'sad';
}

// ============================================
// Función principal
// ============================================

/**
 * Analiza el sentimiento de un texto y retorna el score,
 * la etiqueta de sentimiento y el estado correspondiente del avatar.
 *
 * @param text - Texto a analizar
 * @returns Resultado con sentiment, score y avatarState
 */
export async function analyzeSentiment(text: string): Promise<SentimentResult> {
  const prompt = `Analiza el sentimiento del siguiente texto y responde ÚNICAMENTE con un JSON válido.

Texto:
"${text}"

Reglas:
1. "sentiment" debe ser "positive", "neutral" o "negative".
2. "score" es un número de -1 (muy negativo) a 1 (muy positivo).
3. Sé preciso: frases neutras deben tener score cercano a 0.

Responde con este formato exacto:
{
  "sentiment": "<positive|neutral|negative>",
  "score": <número entre -1 y 1>
}`;

  try {
    const result = await flashModel.generateContent(prompt);
    const responseText = result.response.text();
    const cleaned = cleanJsonResponse(responseText);
    const parsed = JSON.parse(cleaned) as { sentiment: Sentiment; score: number };

    // Normalizar score al rango [-1, 1]
    const normalizedScore = Math.max(-1, Math.min(1, parsed.score));

    // Validar sentiment
    const validSentiments: Sentiment[] = ['positive', 'neutral', 'negative'];
    const sentiment = validSentiments.includes(parsed.sentiment)
      ? parsed.sentiment
      : 'neutral';

    return {
      sentiment,
      score: normalizedScore,
      avatarState: mapScoreToAvatarState(normalizedScore),
    };
  } catch (error) {
    console.error('[analyzeSentiment] Error al analizar sentimiento:', error);

    // Fallback: sentimiento neutral
    return {
      sentiment: 'neutral',
      score: 0,
      avatarState: 'neutral',
    };
  }
}
