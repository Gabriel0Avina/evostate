import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';

const JWT_EXPIRES_IN = '7d';
const SALT_ROUNDS = 10;

export const AUTH_COOKIE_NAME = 'evostate-token';
export const AUTH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60; // 7 días, igual que el JWT

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error(
      'JWT_SECRET no está definido. Configura la variable de entorno antes de iniciar la app.'
    );
  }
  return secret;
}

// ============================================
// Types
// ============================================

export interface JwtPayload {
  userId: string;
  email: string;
  iat?: number;
  exp?: number;
}

// ============================================
// Password helpers
// ============================================

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword);
}

// ============================================
// Email helpers
// ============================================

/** Normaliza un email para que "Test@Mail.com" y "test@mail.com" sean la misma cuenta. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

// ============================================
// JWT helpers
// ============================================

export function generateToken(payload: { userId: string; email: string }): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: JWT_EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, getJwtSecret()) as JwtPayload;
}

/**
 * Extracts and verifies the JWT from the httpOnly cookie (preferred)
 * or the Authorization header (fallback for API clients).
 * Returns the payload or null if invalid/missing.
 */
export function getAuthFromRequest(req: NextRequest): JwtPayload | null {
  try {
    const cookieToken = req.cookies.get(AUTH_COOKIE_NAME)?.value;
    if (cookieToken) return verifyToken(cookieToken);

    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) return null;
    return verifyToken(authHeader.slice(7));
  } catch {
    return null;
  }
}

// ============================================
// Cookie helpers (server-side, httpOnly)
// ============================================

/** Setea el token de sesión como cookie httpOnly — inaccesible desde JavaScript (mitiga XSS). */
export function setAuthCookie(res: NextResponse, token: string): void {
  res.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE,
  });
}

export function clearAuthCookie(res: NextResponse): void {
  res.cookies.set(AUTH_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}
