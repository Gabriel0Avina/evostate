# 📋 PROJECT AUDIT — EvoState (Segundo Cerebro Visual)

**Fecha:** 18 de Marzo de 2026  
**Estado:** Fase 1 — Setup & Fundación  
**Objetivo:** Reporte de auditoría antes de empezar a codear.

---

## 1. ✅ Dependencias Instaladas (package.json)

### Producción
| Paquete | Versión | Estado |
|---------|---------|--------|
| `next` | 14.x | ✅ Instalado |
| `react` / `react-dom` | 18.x | ✅ Instalado |
| `@prisma/client` + `prisma` | 7.x | ✅ Instalado |
| `@google/generative-ai` | 0.24+ | ✅ Instalado |
| `zustand` | 5.x | ✅ Instalado |
| `@tanstack/react-query` | 5.x | ✅ Instalado |
| `@tanstack/react-query-devtools` | 5.x | ✅ Instalado |
| `framer-motion` | 12.x | ✅ Instalado |
| `lucide-react` | 0.577+ | ✅ Instalado |
| `jsonwebtoken` | 9.x | ✅ Instalado |
| `bcryptjs` | 3.x | ✅ Instalado |
| `@radix-ui/react-dialog` | latest | ✅ Instalado |
| `@radix-ui/react-dropdown-menu` | latest | ✅ Instalado |
| `@radix-ui/react-tooltip` | latest | ✅ Instalado |
| `@radix-ui/react-slot` | latest | ✅ Instalado |
| `class-variance-authority` | 0.7+ | ✅ Instalado |
| `clsx` + `tailwind-merge` | latest | ✅ Instalado |

### Dev Dependencies
| Paquete | Estado |
|---------|--------|
| `typescript` | ✅ |
| `@types/node` | ✅ |
| `@types/react` / `@types/react-dom` | ✅ |
| `@types/jsonwebtoken` | ✅ |
| `@types/bcryptjs` | ✅ |
| `eslint` + `eslint-config-next` | ✅ |
| `tailwindcss` + `postcss` | ✅ |

---

## 2. 📦 Dependencias — Análisis Completo

### ✅ Presentes y Correctas
- **Gemini API:** `@google/generative-ai` ✅
- **Estado Global:** `zustand` ✅
- **Server State:** `@tanstack/react-query` + devtools ✅
- **ORM:** `prisma` + `@prisma/client` ✅
- **Animaciones:** `framer-motion` ✅
- **Auth:** `jsonwebtoken` + `bcryptjs` ✅
- **UI Primitives:** `@radix-ui/*` (dialog, dropdown, tooltip, slot) ✅
- **Styling Utils:** `clsx` + `tailwind-merge` + `class-variance-authority` ✅
- **Icons:** `lucide-react` ✅

### ⚠️ Para instalar cuando se necesiten (Fase 2+)
| Paquete | Propósito | Fase |
|---------|-----------|------|
| `react-speech-recognition` | Input de voz | Semana 5 |
| `@dnd-kit/core` + `@dnd-kit/sortable` | Drag & drop áreas | Semana 2 |
| `date-fns` | Formateo de fechas | Semana 3 |
| `sonner` o `react-hot-toast` | Toast notifications | Semana 5 |
| `zod` | Validación de schemas | Semana 1 (recomendado) |

> **Nota:** No instalamos todo de una vez para mantener el bundle ligero.
> Se van agregando conforme se necesiten.

---

## 3. 🗄️ Schema de Prisma — Estado

### Modelos Definidos
| Modelo | Campos | Relaciones | Estado |
|--------|--------|-----------|--------|
| `User` | 8 campos | → Areas, SubAreas, Thoughts, ChatMessages, AreaHealth | ✅ Completo |
| `Area` | 9 campos | → User, SubAreas, Thoughts, AreaHealth | ✅ Completo |
| `SubArea` | 8 campos | → Area, User, Thoughts, ParentSubArea (self-ref) | ✅ Completo |
| `Thought` | 12 campos | → User, Area, SubArea, ChatMessages | ✅ Completo |
| `ChatMessage` | 5 campos | → User, Thought | ✅ Completo |
| `AreaHealth` | 7 campos | → User, Area | ✅ Completo |

### Características del Schema
- ✅ Cascade deletes configurados correctamente
- ✅ Índices en campos de búsqueda frecuente (userId, areaId, subAreaId)
- ✅ Self-referencing en SubArea para anidamiento futuro
- ✅ Unique constraint en AreaHealth (userId + areaId)
- ✅ Mapeo a nombres snake_case en BD
- ✅ Defaults sensatos (avatarState: "neutral", isActive: true, etc.)

---

## 4. 🔐 Variables de Entorno

Archivo `.env.example` creado con:

| Variable | Requerida | Descripción |
|----------|-----------|-------------|
| `DATABASE_URL` | ✅ Sí | Connection string de PostgreSQL |
| `GEMINI_API_KEY` | ✅ Sí | API key de Google AI Studio |
| `JWT_SECRET` | ✅ Sí | Secret para firmar JWT tokens |
| `NEXT_PUBLIC_APP_URL` | ✅ Sí | URL base de la app |
| `NODE_ENV` | Opcional | development / production |

---

## 5. 📁 Estructura de Carpetas — Estado

### ✅ Carpetas Creadas
```
src/
├── app/api/auth/login/     ✅
├── app/api/auth/register/  ✅
├── app/api/chat/           ✅
├── app/api/areas/          ✅
├── app/api/subareas/       ✅
├── app/api/thoughts/       ✅
├── app/login/              ✅
├── app/signup/             ✅
├── components/3d/          ✅
├── components/atoms/       ✅ (vacía — por llenar)
├── components/molecules/   ✅ (vacía — por llenar)
├── components/organisms/   ✅ (vacía — por llenar)
├── components/layouts/     ✅ (vacía — por llenar)
├── components/ui/          ✅ (vacía — Shadcn se agrega con CLI)
├── hooks/                  ✅
├── lib/gemini/             ✅
├── lib/prisma/             ✅
├── services/ai/            ✅
├── services/areas/         ✅
├── services/thoughts/      ✅
├── stores/                 ✅
└── types/                  ✅
```

### Archivos Clave Creados
| Archivo | Estado | Contenido |
|---------|--------|-----------|
| `prisma/schema.prisma` | ✅ Completo | 6 modelos con relaciones |
| `src/lib/prisma/client.ts` | ✅ Completo | Singleton de PrismaClient |
| `src/lib/gemini/client.ts` | ✅ Completo | Configuración de modelos flash/pro |
| `src/lib/utils.ts` | ✅ Completo | cn() utility |
| `src/lib/constants.ts` | ✅ Completo | Colores, paletas, estados |
| `src/stores/useAuthStore.ts` | ✅ Completo | Estado de autenticación |
| `src/stores/useAreasStore.ts` | ✅ Completo | Estado de áreas |
| `src/stores/useThoughtsStore.ts` | ✅ Completo | Estado de pensamientos |
| `src/stores/useAvatarStore.ts` | ✅ Completo | Estado del avatar |
| `src/types/index.ts` | ✅ Completo | Types compartidos |
| `src/types/database.ts` | ✅ Completo | Re-exports de Prisma |
| API Routes (6) | ⏳ Placeholder | Endpoints con TODO |
| Hooks (4) | ⏳ Placeholder | Hooks con TODO |
| Services (5) | ⏳ Placeholder | Servicios con TODO |
| Components 3D (4) | ⏳ Placeholder | Componentes con TODO |
| Pages (login, signup) | ⏳ Placeholder | Páginas con TODO |

---

## 6. 🎯 Resumen — Qué Tenemos vs Qué Falta

### ✅ LISTO (Fundación)
- [x] Proyecto Next.js 14 + TypeScript + Tailwind
- [x] Todas las dependencias core instaladas
- [x] Schema de Prisma completo (6 modelos)
- [x] Estructura de carpetas según la arquitectura
- [x] Cliente de Prisma (singleton)
- [x] Cliente de Gemini API (flash + pro)
- [x] Zustand stores (auth, areas, thoughts, avatar)
- [x] Constantes del sistema (colores, paletas, estados)
- [x] Types compartidos
- [x] Variables de entorno (.env.example)
- [x] SETUP.md con instrucciones

### ⏳ POR IMPLEMENTAR — Fase 1 (Semana 1)
- [ ] `POST /api/auth/register` — Registro con bcrypt + JWT + áreas default
- [ ] `POST /api/auth/login` — Login con JWT
- [ ] `POST /api/chat` — Chat con Gemini + clasificación + sentimiento
- [ ] `GET/POST /api/areas` — CRUD de áreas
- [ ] `GET/POST /api/subareas` — CRUD de sub-áreas
- [ ] Middleware de autenticación JWT
- [ ] Página de login funcional
- [ ] Página de signup funcional
- [ ] Dashboard principal con chat funcional
- [ ] Servicio de clasificación IA (`services/ai/classifier.ts`)
- [ ] Servicio de chat IA (`services/ai/chat.ts`)
- [ ] Servicio de sentimiento IA (`services/ai/sentiment.ts`)
- [ ] Hook `useChat.ts` con React Query
- [ ] QueryClientProvider en layout.tsx
- [ ] Inicializar Prisma (generate + db push)
- [ ] Configurar base de datos PostgreSQL

---

## 7. 🚀 Próximos Pasos (Orden Recomendado)

1. **Configurar BD** → `npx prisma generate && npx prisma db push`
2. **Auth** → Implementar register/login con JWT
3. **Middleware** → Proteger rutas API
4. **Chat básico** → Gemini API sin clasificación primero
5. **Clasificación** → Agregar prompt dinámico con áreas del usuario
6. **Sentimiento** → Agregar análisis de sentimiento al flujo
7. **UI de Chat** → Interfaz funcional en el dashboard
8. **UI de Auth** → Login y Signup funcionales
9. **Testing** → Verificar flujo completo end-to-end
