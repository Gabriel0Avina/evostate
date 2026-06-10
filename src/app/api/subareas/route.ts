import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma/client';
import { getAuthFromRequest } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const areaId = searchParams.get('areaId');

    const where: Record<string, string> = { userId: auth.userId };
    if (areaId) where.areaId = areaId;

    const subAreas = await prisma.subArea.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      select: {
        id: true,
        areaId: true,
        name: true,
        icon: true,
        sortOrder: true,
      },
    });

    return NextResponse.json({ subAreas });
  } catch (error) {
    console.error('[subareas GET] Error:', error);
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
    const { areaId, name, icon } = body as {
      areaId: string;
      name: string;
      icon?: string;
    };

    if (!areaId || !name) {
      return NextResponse.json({ error: 'areaId y nombre son requeridos' }, { status: 400 });
    }

    // Verify area ownership
    const area = await prisma.area.findFirst({ where: { id: areaId, userId: auth.userId } });
    if (!area) {
      return NextResponse.json({ error: 'Área no encontrada' }, { status: 404 });
    }

    const count = await prisma.subArea.count({ where: { areaId } });

    const subArea = await prisma.subArea.create({
      data: {
        areaId,
        userId: auth.userId,
        name,
        icon: icon || null,
        sortOrder: count,
      },
      select: { id: true, areaId: true, name: true, icon: true, sortOrder: true },
    });

    return NextResponse.json({ subArea }, { status: 201 });
  } catch (error) {
    console.error('[subareas POST] Error:', error);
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

    const existing = await prisma.subArea.findFirst({ where: { id, userId: auth.userId } });
    if (!existing) {
      return NextResponse.json({ error: 'Sub-área no encontrada' }, { status: 404 });
    }

    await prisma.subArea.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[subareas DELETE] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
