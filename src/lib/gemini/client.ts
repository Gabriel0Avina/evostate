import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY || '';

if (!apiKey && process.env.NODE_ENV === 'production') {
  console.warn('[Gemini] GEMINI_API_KEY is not defined. AI features will not work.');
}

const genAI = new GoogleGenerativeAI(apiKey);

// Modelo rápido para chat y clasificación
export const flashModel = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
});

// Modelo pro para análisis profundo (cuando se necesite)
export const proModel = genAI.getGenerativeModel({
  model: 'gemini-2.5-pro',
});

export { genAI };
