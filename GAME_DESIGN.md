# 🌿 GAME DESIGN — EvoState: El Valle

**Fecha:** 9 de Junio de 2026
**Visión:** Un mundo íntimo tipo hogar/santuario, natural y orgánico (estilo Ghibli/Avatar),
donde dejas tus pensamientos escribiendo en el chat y el mundo crece contigo.

---

## 1. 🏞️ Concepto central

Tu mente es **un valle natural privado**. No es el espacio exterior: es un lugar cálido,
con vegetación, agua y bioluminiscencia, que se siente como *tu hogar*.

- **El Hogar (centro del valle):** una casa-árbol junto a una fogata donde vive Evo.
  Es el hub: ahí conversas con Evo (el chat actual), ves el resumen de tu día y
  accedes al taller de decoración.
- **Jardines temáticos (uno por área mental):** rodean al hogar, conectados por
  senderos de piedra y un río. Cada área de tu vida es un jardín con identidad propia.
- **Los pensamientos son vida vegetal/luz:** no son texto flotante; son flores,
  farolillos y frutos que brotan donde la IA los clasifica.

### Mapa de jardines (áreas default)

| Área | Jardín | Pensamiento se manifiesta como |
|------|--------|-------------------------------|
| 💡 Ideas | Invernadero con luciérnagas | Flor de luz que brota del suelo |
| 🚀 Proyectos | Huerto en terrazas + taller | Cultivo que crece por etapas |
| ❤️ Relaciones | Jardín de cerezos con bancas | Farolillo de papel colgado de las ramas |
| 🎯 Objetivos | Sendero que sube la colina | Hito/piedra luminosa en el camino |
| ✨ Área custom | Claro nuevo en el valle | Flor genérica del color del área |

### Lenguaje visual de un pensamiento

- **Sentimiento** → color de la luz: positivo = dorado cálido, neutral = azul cielo,
  reflexivo/negativo = violeta con niebla suave.
- **Antigüedad** → madurez: brote (hoy) → flor (semana) → árbol/farol permanente (mes).
  Los pensamientos viejos se vuelven paisaje: tu historia construye literalmente el mundo.
- **Click en cualquier elemento** → se abre el pensamiento (detalle + chat contextual).

---

## 2. 🎮 Mecánicas

### A. Escribir = sembrar (entrada principal, ya existe el 80%)
Sigues escribiendo en el chat como ahora. El clasificador (ya implementado) decide el
jardín; una **semilla de luz** sale volando del hogar hasta el jardín y brota la flor
en vivo. Si estás lejos, Evo te avisa ("algo floreció en Relaciones 🌸").

### B. El mundo crece solo (automático)
- Cada jardín tiene **nivel** (XP = pensamientos + constancia/streaks).
  Nivel 1 = claro con pasto → Nivel 5 = jardín frondoso con estructuras (pérgolas,
  estanques, faroles). Presets predefinidos por nivel.
- **Salud del área** (`AreaHealth`, ya está en el schema, sin explotar): días sin
  escribir → el jardín pierde saturación, aparece niebla, hojas secas. Volver a
  escribir lo revive con una animación de lluvia de luz. Este es el loop que
  refuerza el hábito de journaling.
- **Clima emocional global:** el sentimiento promedio de tus últimos 7 días controla
  el cielo del valle (dorado/despejado ↔ nublado/lluvia suave) y el ciclo día/noche
  acompaña la hora real.

### C. Tú lo personalizas (manual)
- **Inventario de decoraciones desbloqueables:** fuentes, puentes, faroles, columpios,
  criaturas (koi, pájaros). Se ganan con misiones y streaks, no con dinero.
- **Modo decorar:** seleccionas un item, preview fantasma sobre el terreno (raycast),
  rotas y colocas. Se guarda en BD. Es *tu* valle.

### D. Exploración con Evo (ya implementado el modo piloto)
- Caminas o vuelas con Evo por el valle (WASD ya funciona).
- Al acercarte a un jardín: prompt **"E — entrar"** (reemplaza el click-en-isla).
- Evo como guía: si un jardín está descuidado, Evo vuela hacia él y te invita
  (conectar con `/api/proactive`, ya existe).

### E. Misiones diarias (IA)
Gemini genera 2-3 misiones según tus datos: "Llevas 5 días sin visitar Relaciones",
"Escribe 3 ideas hoy y desbloquea la fuente de luciérnagas". Completarlas da XP
y desbloqueos.

---

## 3. 🛠️ Plan técnico por fases

> Regla de oro: el backend (chat, clasificador, sentimiento, auth, proactive) queda
> intacto. El 90% del rediseño es capa de presentación 3D.
> Feature flag `NEXT_PUBLIC_WORLD=valley` para alternar mundo viejo/nuevo durante
> el desarrollo.

### Fase 0 — Cimientos del valle (semana 1)
- [x] Terreno continuo: plano con colinas suaves (heightmap procedural simple)
- [x] Cielo atardecer (gradiente/HDRI), niebla cálida, luz dorada direccional
- [x] Río/estanque con shader de agua simple
- [x] Layout fijo de zonas: hogar al centro, jardines en círculo, senderos
- [x] Avatar camina sobre el terreno (clamp a altura) además de volar
- [x] Pipeline de assets: geometría procedural low-poly (sin GLTF externos por ahora)

### Fase 1 — Pensamientos que brotan (semana 2)
- [x] Flores/farolillos por pensamiento real (InstancedMesh, color por sentimiento)
- [~] Posición estable por pensamiento: determinista vía hash del id (BD opcional después)
- [x] Animación de semilla de luz + brote al llegar mensaje nuevo
- [x] Click en flor → panel de detalle del pensamiento (+ "reflexionar con Evo")
- [x] Prompt de proximidad "E — entrar" en cada jardín

### Fase 2 — Crecimiento y salud (semana 3)
- [~] Identidad por jardín: invernadero/terrazas/cerezos/hitos (niveles por XP pendientes)
- [x] Salud por actividad → estado visual (marchitez, brillo del farol, 🥀); calculada client-side por recencia, `AreaHealth` BD pendiente
- [~] Clima emocional global (cielo/luz/niebla según sentimiento 7d) — ciclo día/noche por hora real pendiente
- [x] Madurez de pensamientos (brote → flor → flor-árbol por antigüedad)

### Fase 3 — Tu toque personal (semana 4)
- [ ] Modelo `PlacedItem` en Prisma + API CRUD
- [ ] Inventario y sistema de desbloqueos
- [ ] Modo decorar: raycast, preview fantasma, rotación, guardar

### Fase 4 — Vida (continuo)
- [x] Búsqueda global de pensamientos (Ctrl+K) → vuela a la flor
- [x] Panel "Estado de tu mente": racha, salud por jardín, sentimiento, sugerencias
- [ ] Misiones diarias generadas por Gemini
- [ ] Evo guía proactivo (volar hacia jardines descuidados)
- [ ] Sonido ambiental por zona (viento, agua, grillos de noche)
- [ ] Criaturas ambientales (luciérnagas, pájaros, koi)
- [ ] Minimapa en HUD + onboarding "tu primer día en el valle"

---

## 4. 🗄️ Cambios de schema (Prisma)

```prisma
model Thought {
  // ... existente
  worldX  Float?   // posición en el jardín (asignada al clasificar)
  worldZ  Float?
}

model Area {
  // ... existente
  level   Int @default(1)
  xp      Int @default(0)
}

model PlacedItem {
  id         String   @id @default(cuid())
  userId     String
  areaId     String?  // null = colocado en zona común del valle
  itemType   String   // "fountain" | "lantern" | "bridge" | ...
  x          Float
  y          Float
  z          Float
  rotationY  Float    @default(0)
  createdAt  DateTime @default(now())
  user       User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

---

## 5. ⚡ Guardas de rendimiento

- InstancedMesh para toda la vegetación y pensamientos (1 draw call por tipo)
- Máx ~150 elementos visibles por jardín; el resto se agrega como "+N recuerdos"
- LOD: jardines lejanos renderizan versión simplificada
- Mantener `dpr=[1,1.5]` y `shadows=false` actuales; luces: 1 direccional + ambiente
- Texturas/modelos: presupuesto < 5MB total comprimido

## 6. 🧭 Decisiones pendientes

- Nombre del mundo: ¿"El Valle", "El Santuario", "Tu Refugio"?
- ¿El chat se ancla a la fogata del hogar o sigue siempre disponible? (propuesta:
  siempre disponible, pero hablar *en* un jardín da contexto extra a Evo)
- ¿Subáreas como rincones dentro del jardín o se posponen a Fase 5?
