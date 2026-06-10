/**
 * classifier.ts - Clasificación automática de pensamientos
 *
 * Usa Gemini Flash para clasificar un pensamiento del usuario
 * en una de sus áreas (y opcionalmente sub-área) de forma dinámica.
 */

import { flashModel } from '@/lib/gemini/client';

// ============================================
// Tipos
// ============================================

/** Representación mínima de un área del usuario */
export interface Area {
  id: string;
  name: string;
  description?: string | null;
}

/** Representación mínima de una sub-área del usuario */
export interface SubArea {
  id: string;
  areaId: string;
  name: string;
}

/** Resultado de la clasificación */
export interface ClassificationResult {
  areaId: string;
  subAreaId: string | null;
  confidence: number; // 0 a 1
  reasoning: string;
}

// ============================================
// Helpers
// ============================================

/**
 * Limpia la respuesta de Gemini eliminando bloques markdown ```json
 * y cualquier texto extra fuera del JSON.
 */
function cleanJsonResponse(raw: string): string {
  let cleaned = raw.trim();
  // Remover bloques ```json ... ```
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
  // Intentar extraer el primer objeto JSON válido
  const match = cleaned.match(/\{[\s\S]*\}/);
  return match ? match[0] : cleaned;
}

// ============================================
// Función principal
// ============================================

/**
 * Clasifica un pensamiento en una de las áreas del usuario.
 *
 * @param thought - Texto del pensamiento a clasificar
 * @param userAreas - Áreas de vida del usuario
 * @param userSubAreas - Sub-áreas del usuario
 * @returns Resultado de clasificación con areaId, subAreaId opcional, confianza y razonamiento
 */
export async function classifyThought(
  thought: string,
  userAreas: Area[],
  userSubAreas: SubArea[]
): Promise<ClassificationResult> {
  // Si no hay áreas, no se puede clasificar
  if (userAreas.length === 0) {
    return {
      areaId: '',
      subAreaId: null,
      confidence: 0,
      reasoning: 'El usuario no tiene áreas configuradas.',
    };
  }

  // Construir lista dinámica de áreas y sub-áreas para el prompt
  const areasList = userAreas
    .map((a) => {
      const subs = userSubAreas.filter((s) => s.areaId === a.id);
      const subsText =
        subs.length > 0
          ? ` (sub-áreas: ${subs.map((s) => `"${s.name}" [id: ${s.id}]`).join(', ')})`
          : '';
      return `- "${a.name}" [id: ${a.id}]${subsText}`;
    })
    .join('\n');

  const prompt = `Eres un clasificador de pensamientos. Tu tarea es clasificar el siguiente pensamiento del usuario en UNA de sus áreas de vida.

Áreas disponibles del usuario:
${areasList}

Pensamiento a clasificar:
"${thought}"

Reglas:
1. Elige el área que MEJOR se relacione con el pensamiento.
2. Si hay una sub-área específica que aplique, inclúyela. Si no, deja subAreaId como null.
3. Asigna un nivel de confianza entre 0 y 1 (1 = muy seguro).
4. Da una breve razón de tu clasificación (1 oración).

Responde ÚNICAMENTE con un JSON válido con esta estructura exacta:
{
  "areaId": "<id del área elegida>",
  "subAreaId": "<id de la sub-área o null>",
  "confidence": <número entre 0 y 1>,
  "reasoning": "<breve explicación>"
}`;

  try {
    const result = await flashModel.generateContent(prompt);
    const responseText = result.response.text();
    const cleaned = cleanJsonResponse(responseText);
    const parsed: ClassificationResult = JSON.parse(cleaned);

    // Validar que el areaId existe en las áreas del usuario
    const areaExists = userAreas.some((a) => a.id === parsed.areaId);
    if (!areaExists) {
      // El modelo retornó un área inválida: dejar sin clasificar en vez
      // de inventar una clasificación que el usuario vería como real.
      return {
        areaId: '',
        subAreaId: null,
        confidence: 0,
        reasoning: 'El modelo retornó un área inválida; el pensamiento queda sin clasificar.',
      };
    }

    // Validar subAreaId si existe
    if (parsed.subAreaId) {
      const subExists = userSubAreas.some((s) => s.id === parsed.subAreaId);
      if (!subExists) {
        parsed.subAreaId = null;
      }
    }

    // Normalizar confianza
    parsed.confidence = Math.max(0, Math.min(1, parsed.confidence));

    return parsed;
  } catch (error) {
    console.error('[classifyThought] Error al clasificar:', error);

    // Dejar sin clasificar: el usuario puede reclasificar manualmente
    return {
      areaId: '',
      subAreaId: null,
      confidence: 0,
      reasoning: 'Error en la clasificación automática; el pensamiento queda sin clasificar.',
    };
  }
}
