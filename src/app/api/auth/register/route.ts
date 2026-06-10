import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma/client';
import { hashPassword, generateToken } from '@/lib/auth';
import { DEFAULT_AREAS } from '@/lib/constants';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password, fullName } = body as {
      email?: string;
      password?: string;
      fullName?: string;
    };

    // Validate
    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email y contraseña son requeridos' },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'La contraseña debe tener al menos 6 caracteres' },
        { status: 400 }
      );
    }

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

    // Create user with default areas in a transaction
    const user = await prisma.user.create({
      data: {
        email,
        password: hashedPassword,
        fullName: fullName || null,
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

    // Create AreaHealth records for each default area
    for (const area of user.areas) {
      await prisma.areaHealth.create({
        data: {
          userId: user.id,
          areaId: area.id,
          healthScore: 50,
          totalThoughts: 0,
          weeklyThoughts: 0,
        },
      });
    }

    // Generate token
    const token = generateToken({ userId: user.id, email: user.email });

    return NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          avatarState: user.avatarState,
        },
        areas: user.areas,
        token,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('[register] Error:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}
