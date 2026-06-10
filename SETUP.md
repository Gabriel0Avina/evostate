# 🧠 EvoState — Segundo Cerebro Visual

## Guía de Setup del Proyecto

---

### 1. Requisitos Previos

- **Node.js** >= 18.x (recomendado 20.x)
- **npm** >= 9.x
- **PostgreSQL** >= 14 (local o Supabase)
- **Git**

---

### 2. Clonar e Instalar Dependencias

```bash
git clone <repo-url>
cd evostate
npm install
```

#### Dependencias Principales Instaladas

| Paquete | Versión | Propósito |
|---------|---------|----------|
| `next` | 14.x | Framework React con SSR |
| `react` / `react-dom` | 18.x | UI Library |
| `typescript` | 5.x | Tipado estático |
| `tailwindcss` | 3.4+ | Estilos utilitarios |
| `@prisma/client` + `prisma` | 7.x | ORM para PostgreSQL |
| `@google/generative-ai` | 0.24+ | Gemini API SDK |
| `zustand` | 5.x | Estado global ligero |
| `@tanstack/react-query` | 5.x | Server state management |
| `framer-motion` | 12.x | Animaciones React |
| `lucide-react` | 0.577+ | Iconos |
| `jsonwebtoken` | 9.x | JWT auth |
| `bcryptjs` | 3.x | Hash de passwords |
| `@radix-ui/*` | latest | Componentes UI accesibles |
| `class-variance-authority` | 0.7+ | Variantes de componentes |
| `clsx` + `tailwind-merge` | latest | Utilidades de clases CSS |

---

### 3. Configurar Variables de Entorno

```bash
cp .env.example .env
```

Edita `.env` con tus valores:

```env
# Base de datos PostgreSQL
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/evostate?schema=public"

# Gemini API Key (obtener en https://aistudio.google.com/app/apikey)
GEMINI_API_KEY="tu-api-key-aquí"

# JWT Secret (generar con: openssl rand -base64 32)
JWT_SECRET="tu-secret-aquí"

# URL de la app
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

---

### 4. Configurar Base de Datos

#### Opción A: PostgreSQL Local con Docker

```bash
# Levantar PostgreSQL
docker run --name evostate-db \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=evostate \
  -p 5432:5432 \
  -d postgres:16
```

#### Opción B: Supabase (Recomendado para producción)

1. Crear proyecto en [supabase.com](https://supabase.com)
2. Copiar el connection string de **Settings > Database**
3. Pegar en `DATABASE_URL` de tu `.env`

---

### 5. Inicializar Prisma

```bash
# Generar el cliente de Prisma
npx prisma generate

# Crear las tablas en la base de datos
npx prisma db push

# (Opcional) Ver la base de datos con Prisma Studio
npx prisma studio
```

> **Nota:** En desarrollo usamos `db push` para iterar rápido.
> Para producción usaremos `prisma migrate dev` con migraciones formales.

---

### 6. Correr el Proyecto

```bash
# Modo desarrollo (con hot reload)
npm run dev

# Abrir en el navegador
# http://localhost:3000
```

---

### 7. Scripts Disponibles

| Comando | Descripción |
|---------|------------|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Servidor de producción |
| `npm run lint` | Linting con ESLint |
| `npx prisma studio` | UI visual de la base de datos |
| `npx prisma db push` | Sincronizar schema con la BD |
| `npx prisma generate` | Regenerar cliente de Prisma |

---

### 8. Estructura del Proyecto

```
evostate/
├── prisma/
│   └── schema.prisma          # Schema de base de datos
├── public/                     # Assets estáticos
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── api/                # API Routes
│   │   │   ├── auth/login/     # POST /api/auth/login
│   │   │   ├── auth/register/  # POST /api/auth/register
│   │   │   ├── chat/           # POST /api/chat
│   │   │   ├── areas/          # GET/POST /api/areas
│   │   │   ├── subareas/       # GET/POST /api/subareas
│   │   │   └── thoughts/       # GET/POST /api/thoughts
│   │   ├── login/              # Página de login
│   │   ├── signup/             # Página de registro
│   │   ├── globals.css         # Estilos globales
│   │   ├── layout.tsx          # Layout raíz
│   │   └── page.tsx            # Dashboard principal
│   ├── components/
│   │   ├── 3d/                 # Avatar, EvoStateCanvas, IslandNode
│   │   ├── atoms/              # Button, Icon, Badge, Spinner
│   │   ├── molecules/          # ThoughtCard, ChatMessage, AreaAura
│   │   ├── organisms/          # ChatInterface, AvatarCenter, AreaGrid
│   │   ├── layouts/            # MainLayout, AuthLayout
│   │   └── ui/                 # Shadcn/Radix components
│   ├── hooks/                  # Custom React hooks
│   │   ├── useChat.ts
│   │   ├── useAreas.ts
│   │   ├── useVoiceInput.ts
│   │   └── useAvatarAnimation.ts
│   ├── lib/                    # Utilidades y clientes
│   │   ├── gemini/client.ts    # Cliente de Gemini API
│   │   ├── prisma/client.ts    # Cliente de Prisma
│   │   ├── constants.ts        # Constantes del sistema
│   │   └── utils.ts            # cn() y utilidades generales
│   ├── services/               # Lógica de negocio
│   │   ├── ai/                 # classifier, chat, sentiment
│   │   ├── areas/              # CRUD de áreas
│   │   └── thoughts/           # CRUD de pensamientos
│   ├── stores/                 # Zustand stores
│   │   ├── useAuthStore.ts
│   │   ├── useAreasStore.ts
│   │   ├── useThoughtsStore.ts
│   │   └── useAvatarStore.ts
│   └── types/                  # TypeScript types
│       ├── index.ts
│       └── database.ts
├── .env.example                # Plantilla de variables de entorno
├── .gitignore
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── SETUP.md                    # Esta guía
```

---

### 9. Obtener API Key de Gemini

1. Ir a [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Click en "Create API Key"
3. Copiar la key y pegarla en tu `.env` como `GEMINI_API_KEY`
4. El tier gratuito permite **60 requests por minuto** (suficiente para desarrollo)

---

### 10. Troubleshooting

**Error: `GEMINI_API_KEY is not defined`**
→ Verifica que tu `.env` tiene la variable y reinicia el servidor dev.

**Error: `Can't reach database server`**
→ Verifica que PostgreSQL está corriendo y que `DATABASE_URL` es correcto.

**Error: `@prisma/client not generated`**
→ Ejecuta `npx prisma generate` y reinicia.

**Error de tipos de Prisma:**
→ Ejecuta `npx prisma generate` después de cualquier cambio en `schema.prisma`.
