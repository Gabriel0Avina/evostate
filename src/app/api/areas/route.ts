import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma/client';
import { getAuthFromRequest } from '@/lib/auth';

// El valle tiene espacio para 8 jardines: mantiene el anillo legible
const MAX_AREAS = 8;

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const areas = await prisma.area.findMany({
      where: { userId: auth.userId },
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        name: true,
        icon: true,
        color: true,
        description: true,
        sortOrder: true,
        isActive: true,
      },
    });

    return NextResponse.json({ areas });
  } catch (error) {
    console.error('[areas GET] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { name, icon, color, description } = body as {
      name: string;
      icon?: string;
      color?: string;
      description?: string;
    };

    if (!name) {
      return NextResponse.json({ error: 'Nombre es requerido' }, { status: 400 });
    }

    // Count existing areas for sort order + límite del valle
    const count = await prisma.area.count({ where: { userId: auth.userId } });
    if (count >= MAX_AREAS) {
      return NextResponse.json(
        { error: `Tu valle está completo: máximo ${MAX_AREAS} jardines. Archiva uno para plantar otro.` },
        { status: 400 }
      );
    }

    const area = await prisma.area.create({
      data: {
        userId: auth.userId,
        name,
        icon: icon || '💡',
        color: color || '#a78bfa',
        description: description || null,
        sortOrder: count,
      },
      select: {
        id: true,
        name: true,
        icon: true,
        color: true,
        description: true,
        sortOrder: true,
        isActive: true,
      },
    });

    // Create AreaHealth
    await prisma.areaHealth.create({
      data: {
        userId: auth.userId,
        areaId: area.id,
        healthScore: 50,
        totalThoughts: 0,
        weeklyThoughts: 0,
      },
    });

    return NextResponse.json({ area }, { status: 201 });
  } catch (error) {
    console.error('[areas POST] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const body = await req.json();
    const { id, ...data } = body as { id: string; name?: string; icon?: string; color?: string; description?: string };

    if (!id) {
      return NextResponse.json({ error: 'ID es requerido' }, { status: 400 });
    }

    // Verify ownership
    const existing = await prisma.area.findFirst({ where: { id, userId: auth.userId } });
    if (!existing) {
      return NextResponse.json({ error: 'Área no encontrada' }, { status: 404 });
    }

    const area = await prisma.area.update({
      where: { id },
      data,
      select: {
        id: true, name: true, icon: true, color: true, description: true, sortOrder: true, isActive: true,
      },
    });

    return NextResponse.json({ area });
  } catch (error) {
    console.error('[areas PUT] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID es requerido' }, { status: 400 });
    }

    // Verify ownership
    const existing = await prisma.area.findFirst({ where: { id, userId: auth.userId } });
    if (!existing) {
      return NextResponse.json({ error: 'Área no encontrada' }, { status: 404 });
    }

    await prisma.area.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[areas DELETE] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
