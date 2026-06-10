import { NextResponse } from 'next/server';
import { clearAuthCookie } from '@/lib/auth';

// La cookie de sesión es httpOnly, así que el cliente no puede borrarla:
// este endpoint es la única forma de cerrar sesión.
export async function POST() {
  const res = NextResponse.json({ success: true });
  clearAuthCookie(res);
  return res;
}
