import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma/client';
import { getAuthFromRequest } from '@/lib/auth';
import {
  generateWelcomeMessage,
  buildProactiveContext,
  detectInactiveAreas,
} from '@/services/proactive/messages';
import type { ProactiveUser, AreaActivity } from '@/services/proactive/messages';

/**
 * GET /api/proactive
 * Returns proactive messages for the current user:
 * - Welcome message based on context
 * - Inactive areas check-in
 */
export async function GET(req: NextRequest) {
  try {
    const auth = getAuthFromRequest(req);
    if (!auth) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    const userId = auth.userId;

    // Get user data with preferences
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        fullName: true,
        lastSeenAt: true,
        createdAt: true,
        userPreferences: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    }

    // Check if proactive messages are enabled (default: true)
    const prefs = user.userPreferences;
    if (prefs && prefs.enableProactiveMessages === false) {
      return NextResponse.json({
        welcomeMessage: null,
        inactiveAreas: [],
        enabled: false,
      });
    }

    // Get thought count and area health data
    const [totalThoughts, areaHealths] = await Promise.all([
      prisma.thought.count({ where: { userId } }),
      prisma.areaHealth.findMany({
        where: { userId },
        include: {
          area: { select: { id: true, name: true, icon: true } },
        },
      }),
    ]);

    // Build proactive user info
    const proactiveUser: ProactiveUser = {
      fullName: user.fullName,
      lastSeenAt: user.lastSeenAt,
      totalThoughts,
      createdAt: user.createdAt,
    };

    // Build context and generate welcome message
    const context = buildProactiveContext(proactiveUser);
    const welcomeMessage = generateWelcomeMessage(proactiveUser, context);

    // Detect inactive areas
    const areaActivities: AreaActivity[] = areaHealths.map((ah) => ({
      areaId: ah.area.id,
      areaName: ah.area.name,
      areaIcon: ah.area.icon,
      lastActivityAt: ah.lastActivityAt,
      totalThoughts: ah.totalThoughts,
    }));

    const inactiveAreas = (!prefs || prefs.enableInactiveAreaAlerts !== false)
      ? detectInactiveAreas(areaActivities)
      : [];

    return NextResponse.json({
      welcomeMessage,
      inactiveAreas,
      context: {
        isFirstVisitToday: context.isFirstVisitToday,
        daysSinceLastVisit: context.daysSinceLastVisit,
        isNewUser: totalThoughts < 5,
      },
      enabled: true,
    });
  } catch (error) {
    console.error('[proactive GET] Error:', error);
    return NextResponse.json({ error: 'Error interno' }, { status: 500 });
  }
}
