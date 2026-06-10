/**
 * Rate limiter en memoria (ventana deslizante).
 *
 * Suficiente para una app de instancia única con SQLite. Si la app
 * escala a múltiples instancias, reemplazar por Redis/Upstash.
 */

interface Bucket {
  timestamps: number[];
}

const buckets = new Map<string, Bucket>();

// Limpieza periódica para que el Map no crezca sin límite
const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
let lastCleanup = Date.now();

function cleanup(windowMs: number) {
  const now = Date.now();
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  Array.from(buckets.entries()).forEach(([key, bucket]) => {
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
    if (bucket.timestamps.length === 0) buckets.delete(key);
  });
}

/**
 * Registra un intento y devuelve si está permitido.
 *
 * @param key - Identificador (ej. "login:1.2.3.4" o "chat:userId")
 * @param maxAttempts - Máximo de intentos dentro de la ventana
 * @param windowMs - Tamaño de la ventana en ms
 */
export function rateLimit(key: string, maxAttempts: number, windowMs: number): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  cleanup(windowMs);

  const now = Date.now();
  const bucket = buckets.get(key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= maxAttempts) {
    const oldest = bucket.timestamps[0];
    const retryAfterSeconds = Math.ceil((oldest + windowMs - now) / 1000);
    buckets.set(key, bucket);
    return { allowed: false, retryAfterSeconds: Math.max(1, retryAfterSeconds) };
  }

  bucket.timestamps.push(now);
  buckets.set(key, bucket);
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Obtiene la IP del cliente desde headers de proxy o conexión directa. */
export function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}
