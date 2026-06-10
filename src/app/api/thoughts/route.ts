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
    const parsedLimit = parseInt(searchParams.get('limit') || '50', 10);
    const limit = Math.min(Math.max(Number.isNaN(parsedLimit) ? 50 : parsedLimit, 1), 200);

    const where: Record<string, unknown> = { userId: auth.userId, isArchived: false };
    if (areaId) where.areaId = areaId;

    const thoughts = await prisma.thought.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      select: {
        id: true,
        content: true,
        areaId: true,
        subAreaId: true,
        sentiment: true,
        sentimentScore: true,
        classificationConfidence: true,
        createdAt: true,
        area: { select: { name: true, icon: true, color: true } },
        subArea: { select: { name: true } },
      },
    });

    return NextResponse.json({ thoughts });
  } catch (error) {
    console.error('[thoughts GET] Error:', error);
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
    const { content, areaId, subAreaId } = body as {
      content: string;
      areaId?: string;
      subAreaId?: string;
    };

    if (!content) {
      return NextResponse.json({ error: 'Contenido es requerido' }, { status: 400 });
    }

    // Las áreas referenciadas deben pertenecer al usuario autenticado
    if (areaId) {
      const area = await prisma.area.findFirst({ where: { id: areaId, userId: auth.userId } });
      if (!area) {
        return NextResponse.json({ error: 'Área no encontrada' }, { status: 404 });
      }
    }
    if (subAreaId) {
      const subArea = await prisma.subArea.findFirst({ where: { id: subAreaId, userId: auth.userId } });
      if (!subArea) {
        return NextResponse.json({ error: 'Sub-área no encontrada' }, { status: 404 });
      }
    }

    const thought = await prisma.thought.create({
      data: {
        userId: auth.userId,
        content,
        areaId: areaId || null,
        subAreaId: subAreaId || null,
      },
      select: {
        id: true,
        content: true,
        areaId: true,
        subAreaId: true,
        sentiment: true,
        sentimentScore: true,
        classificationConfidence: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ thought }, { status: 201 });
  } catch (error) {
    console.error('[thoughts POST] Error:', error);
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
    const { id, content, areaId, subAreaId } = body as {
      id: string;
      content?: string;
      areaId?: string;
      subAreaId?: string;
    };

    if (!id) {
      return NextResponse.json({ error: 'ID es requerido' }, { status: 400 });
    }

    const existing = await prisma.thought.findFirst({ where: { id, userId: auth.userId } });
    if (!existing) {
      return NextResponse.json({ error: 'Pensamiento no encontrado' }, { status: 404 });
    }

    // Las áreas referenciadas deben pertenecer al usuario autenticado
    if (areaId) {
      const area = await prisma.area.findFirst({ where: { id: areaId, userId: auth.userId } });
      if (!area) {
        return NextResponse.json({ error: 'Área no encontrada' }, { status: 404 });
      }
    }
    if (subAreaId) {
      const subArea = await prisma.subArea.findFirst({ where: { id: subAreaId, userId: auth.userId } });
      if (!subArea) {
        return NextResponse.json({ error: 'Sub-área no encontrada' }, { status: 404 });
      }
    }

    const { isManuallyClassified } = body as { isManuallyClassified?: boolean };

    const data: Record<string, unknown> = {};
    if (content !== undefined) data.content = content;
    if (areaId !== undefined) data.areaId = areaId || null;
    if (subAreaId !== undefined) data.subAreaId = subAreaId || null;
    if (isManuallyClassified !== undefined) data.isManuallyClassified = isManuallyClassified;

    const thought = await prisma.thought.update({
      where: { id },
      data,
    });

    return NextResponse.json({ thought });
  } catch (error) {
    console.error('[thoughts PUT] Error:', error);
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

    const existing = await prisma.thought.findFirst({ where: { id, userId: auth.userId } });
    if (!existing) {
      return NextResponse.json({ error: 'Pensamiento no encontrado' }, { status: 404 });
    }

    await prisma.thought.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[thoughts DELETE] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
