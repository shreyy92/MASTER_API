# MASTER_API — Stage 1 Dashboard Design Specification

> **Status:** Stage 1 Design & Architecture Specification (Visual & Structural Blueprint)  
> **Target Implementation Phase:** Stage 8  
> **Scope Guardrail:** Specification only — no application scaffolding, no backend endpoints, no authentication, and no live or mocked API execution logic is implemented at this stage.

---

## 1. Design Direction Analysis

### 1.1 Product Positioning
**MASTER_API** is an intelligent, unified API management and orchestration platform for developers and engineering teams. While visually inspired by the atmospheric glassmorphism and intelligent core of the **Glass Iris AI Assistant** reference (`https://motionsites.ai/?prompt=iris-assistant`), the entire information architecture is adapted for **API infrastructure, developer telemetry, key governance, provider health, and API catalog discovery**—never personal finance metaphors.

### 1.2 Aesthetic Pillars & Synthesis
| Reference | What We Adopt | What We Avoid |
| :--- | :--- | :--- |
| **Linear** | Precision hairline borders, keyboard-first command ergonomics, calm dark surfaces, restrained color accents | Overly flat monochrome without atmospheric depth |
| **Vercel** | Developer-first clarity, tabular numeric telemetry, crisp monospace metadata (`ms`, HTTP codes, key prefixes) | Stark high-contrast black/white without ambient warmth |
| **Stripe** | Scannable KPI card hierarchy, trustworthy status indicators, high-density readable activity logs | Light-mode enterprise form heaviness |
| **Glass Iris** | Atmospheric dark canvas, frosted glass layering, central intelligent routing orb, unified prompt bar | Decorative consumer-assistant gimmicks that obscure metrics |
| **React Bits (Silk)** | Real-time WebGL2 flowing purple-blue fabric shader behind the shell | Heavy GPU overdraw or low-contrast text over bright waves |

### 1.3 Stage 1 Asset Verification Note
- The current workspace (`MASTER_API`) is empty at Stage 1.
- The **supplied React Bits Silk JavaScript and CSS files** and **Glass Iris visual screenshots** were not present in the workspace at the time of authoring.
- This specification defines the exact component contracts, prop interface, and visual/layout rules so the supplied Silk implementation can be dropped in cleanly during Stage 8 without rewriting the shader in CSS.

---

## 2. Visual Design System & Tokens

### 2.1 Color Palette

#### Surface & Text Hierarchy
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-primary` | `#0E0E0E` | Root viewport background, WebGL fallback base, deep scrims |
| `--bg-secondary` | `#151515` | Navigation rail, top bar base, secondary containers |
| `--bg-elevated` | `#1D1D1D` | Popovers, dropdowns, active folder tabs, elevated panels |
| `--text-primary` | `#FFFFFF` | Headings, primary KPI figures, active nav labels |
| `--text-secondary` | `#8C8C8C` | Supporting descriptions, inactive nav items, table metadata |
| `--text-muted` | `#6E6E6E` | Timestamps, input placeholders, subtle breadcrumbs, dividers |

#### Brand & Atmospheric Accents
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--accent-blue` | `#2F6BFF` | Primary interactive focus, sparklines, gradient start |
| `--accent-violet` | `#5A4CF5` | Gradient midpoint, active orb aura, subtle hover highlights |
| `--accent-purple` | `#5227FF` | React Bits Silk primary hue, gradient end, deep atmospheric glow |
| `--gradient-brand` | `linear-gradient(135deg, #2F6BFF 0%, #5A4CF5 55%, #5227FF 100%)` | Progress bars, primary action ring, orb core accent |

#### Glassmorphism & Hairline Surfaces
| Token | Value | Usage |
| :--- | :--- | :--- |
| `--glass-surface` | `rgba(21, 21, 21, 0.72)` | Standard dashboard cards, rail, top bar (`backdrop-filter: blur(16px)`) |
| `--glass-elevated` | `rgba(29, 29, 29, 0.80)` | Command bar, active folder card, menus (`backdrop-filter: blur(20px)`) |
| `--border-subtle` | `rgba(255, 255, 255, 0.07)` | Default 1px card and shell hairline borders |
| `--border-hover` | `rgba(90, 76, 245, 0.35)` | Restrained interactive hover border (never loud neon) |
| `--border-focus` | `rgba(47, 107, 255, 0.55)` | Keyboard `focus-visible` and active command input ring |

#### Semantic Status Tokens (Activity & Provider Health)
| State | Text / Dot Color | Subtle Badge Fill |
| :--- | :--- | :--- |
| **Success / Healthy (`2xx`)** | `#34D399` | `rgba(52, 211, 153, 0.10)` |
| **Error / Degraded (`4xx`/`5xx`)** | `#F87171` | `rgba(248, 113, 113, 0.10)` |
| **Pending / Rate-Limited** | `#FBBF24` | `rgba(251, 191, 36, 0.10)` |
| **Info / Key Event** | `#60A5FA` | `rgba(47, 107, 255, 0.12)` |

### 2.2 Typography System

- **Primary Sans (`--font-sans`):** `Inter Tight`, `Inter`, `-apple-system`, `sans-serif`
- **Technical Monospace (`--font-mono`):** `JetBrains Mono` (or `Geist Mono`), `ui-monospace`, `monospace` — used strictly for API key prefixes (`mk_live_...`), endpoint paths, status codes, latency (`42 ms`), and timestamps.

| Role | Size / Line Height | Weight | Tracking | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Title** | `clamp(1.875rem, 3vw, 2.75rem)` / `1.1` | `600` | `-0.03em` | `"Your APIs. One intelligent platform."` |
| **Page Title** | `1.5rem` (`24px`) / `1.2` | `600` | `-0.02em` | Section headers (`"Explore APIs"`) |
| **Card / KPI Value** | `1.75rem` (`28px`) / `1.15` | `600` | `-0.025em` | `font-variant-numeric: tabular-nums` |
| **Card Title** | `0.875rem` (`14px`) / `1.4` | `500` | `-0.01em` | `#8C8C8C` label above metrics |
| **Body / Supporting** | `0.9375rem` (`15px`) / `1.5` | `400` | `0` | Hero subtitle & descriptions |
| **Metadata / Micro** | `0.75rem` (`12px`) / `1.4` | `500` | `0.01em` | Counts, timestamps, badges |

### 2.3 Visual Restraint Rules
1. **No bright neon outlines:** Borders stay at 6–10% white opacity at rest; hover shifts only to muted `#5A4CF5` at <= 35% opacity.
2. **Controlled glow:** Ambient shadows use soft large-radius dark drop shadows (`0 20px 50px rgba(0,0,0,0.5)`) paired with very faint (`<= 12%` opacity) blue-violet inner or outer luminance.
3. **Strict contrast:** `#FFFFFF` on `#151515` (> 15:1) and `#8C8C8C` on `#151515` (~5.2:1) preserve WCAG AA readability across all glass panels.

---

## 3. Background System — React Bits Silk

### 3.1 Integration Strategy
- Use the **supplied React Bits Silk JavaScript and CSS implementation** wrapped as a reusable `<SilkBackground />` component mounted once at the root shell layer.
- **Do not** replace the WebGL shader with static CSS gradients when WebGL2 is supported.

### 3.2 Required Initial Configuration
```tsx
<Silk
  color="#5227FF"
  sheenColor="#ffffff"
  speed={5}
  scale={1}
  rotation={0}
  sheen={0.5}
  depth={0.5}
  glow={0.3}
  noiseIntensity={1.5}
  mouseInteraction={true}
  clickRipple={true}
  intro={true}
/>
```

### 3.3 Layering, Readability & Pointer Routing
- **Canvas Layer (`z-index: 0`):** `position: fixed; inset: 0; width: 100%; height: 100%;`
- **Readability Scrim Layer (`z-index: 1`):** A non-interactive (`pointer-events: none`) atmospheric vignette over the Silk canvas:
  - Radial + vertical dark veil (`rgba(14, 14, 14, 0.45)` at center-top to `rgba(14, 14, 14, 0.88)` across lower content regions) ensuring `#FFFFFF` and `#8C8C8C` text never loses contrast against white `sheenColor` peaks.
- **Interactive Shell Layer (`z-index: 10`):** Application rail, top bar, and dashboard content sit above the scrim.
- **Pointer Event Handling:** Because the Silk canvas sits behind UI layers, `mouseInteraction` and `clickRipple` should listen on `window` (within the wrapper or supplied Silk config) with passive listeners rather than requiring the canvas to intercept clicks from buttons/cards.

### 3.4 Graceful Degradation & Accessibility
| Condition | Behavior |
| :--- | :--- |
| **WebGL2 Unavailable / Context Lost** | Detect `canvas.getContext('webgl2')` on mount + handle `webglcontextlost`. Fall back gracefully to a static, low-cost CSS radial backdrop (`#0E0E0E` with subtle `#5227FF` / `#2F6BFF` ambient radial glows at `0.16` opacity). |
| **`prefers-reduced-motion: reduce`** | Override `speed={0}`, `mouseInteraction={false}`, `clickRipple={false}`, `intro={false}` (or render the static fallback/single frame) so no continuous motion occurs. |
| **Tab Inactive (`document.hidden`)** | Pause `requestAnimationFrame` loop immediately when tab loses visibility; resume cleanly on focus. |

---

## 4. Application Shell Architecture

### 4.1 Left Navigation Rail
A narrow, persistent vertical glass rail (`width: 240px` expanded on desktop; `72px` compact icon mode on tablet; slide-over drawer on mobile).

**Structure (Top to Bottom):**
1. **Brand Header:** `MASTER_API` geometric glyph (blue-violet gradient node/prism) + crisp `MASTER_API` wordmark.
2. **Primary Navigation Group:**
   - `Overview` (Active default on `/` dashboard)
   - `Projects`
   - `API Discovery`
   - `Categories`
   - `API Keys`
   - `Usage & Analytics`
   - `Request History`
3. **Secondary / Support Group (anchored above footer):**
   - `Documentation`
   - `Settings`
4. **Bottom Profile Anchor:**
   - Compact user card: avatar, display name, workspace role/tier badge, quick account trigger.

**Interaction Details:**
- Subtle rounded hover pill (`rgba(255, 255, 255, 0.04)`).
- Active item features a `2px` vertical blue-violet indicator bar on the left edge + `#1D1D1D`/`rgba(47, 107, 255, 0.12)` tinted surface + `#FFFFFF` icon and text.
- Full keyboard navigation (`Tab`, `Enter`, `aria-current="page"`).

### 4.2 Top Navigation Bar
Fixed/sticky glass header (`height: 64px`) spanning the content column to the right of the rail.

**Left Cluster:**
- **Back / Forward Buttons:** Compact icon buttons (`ChevronLeft`, `ChevronRight`) for in-app navigation history with disabled states when stack boundaries are reached.
- **Breadcrumbs:** Dynamic path context (e.g., `MASTER_API / Overview`).

**Center / Flexible Cluster:**
- **Search Anything Field:** Glass pill input (`Search Anything...`) with leading search icon and trailing keyboard hint badge (`⌘K` / `Ctrl K`). Visual command-palette trigger only in Stage 1.

**Right Cluster:**
- **Current Project Selector:** Compact glass dropdown pill showing active project dot + name (e.g., `Production Core ▾`) for scoping dashboard context.
- **Notifications Button:** Bell icon with subtle `#2F6BFF` unread dot indicator.
- **User Avatar:** Circular `32px` avatar with subtle glass ring.

---

## 5. Dashboard Hero — Intelligent Routing Core

### 5.1 Vertical Budget & Above-the-Fold Discipline
To ensure the **4 Dashboard Information Cards** remain visible above the fold on standard desktop screens (`1440×900` and `1280×800`), the hero section is constrained to **`280px–340px` total vertical height**, centered cleanly with generous horizontal breathing room.

### 5.2 The Routing Orb (Glass Iris Inspiration)
- **Role:** Visual metaphor for MASTER_API's intelligent API routing engine—communicating orchestration, low-latency connectivity, and unified intelligence.
- **Construction:** Layered translucent glass sphere (`76px–92px` diameter on desktop, `64px` on mobile) built with multi-stop blue-violet radial gradients (`#2F6BFF`, `#5A4CF5`, `#5227FF`), crisp inner specular rim (`rgba(255,255,255,0.28)`), subtle rotating orbital ring, and restrained outer bloom (`0 0 40px rgba(82, 39, 255, 0.28)`).
- **Motion:** Slow 6–8s ambient breathing + gentle cursor-reactive tilt or specular shift when hovered; static under `prefers-reduced-motion`.

### 5.3 Copy & Typography Hierarchy
- **Greeting:** `"Welcome back"` — `13px`, `#8C8C8C`, medium weight, subtle pill or eyebrow above title.
- **Main Heading:** `"Your APIs. One intelligent platform."` — Hero display (`Inter Tight`, `600`, tight tracking).
- **Supporting Text:** `"Discover, connect and manage APIs through one unified interface."` — `15px`, `#8C8C8C`, max-width `520px`, centered.

### 5.4 Command Input Concept
- **Container:** Elevated glass capsule (`max-width: 640px`, height `52px`, `border-radius: 16px`, subtle blue-violet focus halo).
- **Placeholder:** `"Ask MASTER_API anything..."`
- **Suggestion Chips (Interactive Fill Pills below input):**
  1. `"Find a free weather API."`
  2. `"Compare available geolocation providers."`
  3. `"Show my API usage."`
  4. `"Find an alternative provider."`
- **Stage 1 Transparency Requirement:** Clicking a suggestion chip may populate the input field as a UI interaction preview, and a subtle `Concept Preview` / `AI routing arrives in later stages` badge or non-executing state ensures **no fake AI answers are generated** and no unimplemented backend capabilities are claimed.

---

## 6. Dashboard Information Cards (KPI Grid)

A responsive **4-column grid** (`grid-template-columns: repeat(4, minmax(0, 1fr))` on desktop, `2×2` on tablet, `1×4` stacked on mobile) displaying clearly labeled **sample preview telemetry**.

| Card | Metric & Visuals | Sample Data (Labeled Preview) | Action / Metadata |
| :--- | :--- | :--- | :--- |
| **1. Total API Requests** | Large tabular count + trend pill + compact inline SVG area sparkline (`#2F6BFF` to `#5A4CF5`) | `1,284,920` · `+14.2%` | `"Last 30 days (Sample)"` |
| **2. Active API Keys** | Large count + active/scoped breakdown | `12 Active` | `"3 Prod · 9 Dev"` + `"Manage Keys →"` shortcut |
| **3. Connected Providers** | Provider count + composite health dot indicator | `18 Providers` | Green dot: `"17 Healthy · 1 Degraded"` |
| **4. Monthly Usage** | Percentage + linear gradient progress bar (`#2F6BFF` → `#5227FF`) | `64.2%` (`642K / 1M`) | `"358,000 requests remaining"` |

**Card Anatomy:**
- Glass background `--glass-surface`, `1px solid var(--border-subtle)`, `16px` border radius, `20px` padding.
- Header row: Icon badge (`32×32px` muted glass square) + Card Title (`#8C8C8C`).
- Center row: Primary metric (`28px`, `#FFFFFF`, `tabular-nums`).
- Footer row: Sparkline / progress bar / provider status + subtle action link.

---

## 7. API Discovery Section (`"Explore APIs"`)

### 7.1 Modern Folder Card Metaphor
Rather than skeuomorphic desktop icons, each category uses a **sleek architectural folder silhouette**:
- **Top Folder Tab Lip:** Asymmetric raised glass tab on the top-left (`~38%` width, `10px` height) seamlessly flowing into the main `16px`-radius card body.
- **Inner Layer Peek:** A subtle translucent inner card edge peeks `3–4px` behind the top rim, rising slightly (`-3px`) with a soft blue-violet rim light on hover—creating tactile folder depth.
- **Content Layout:**
  - Top-left: Distinctive category icon inside a subtle blue-violet tinted glass squircle.
  - Top-right: API count pill (e.g., `42 APIs`) in monospace/tabular text.
  - Middle: Category name (`#FFFFFF`, `16px`, `500`).
  - Bottom: Concise 1–2 line developer description (`#8C8C8C`, `13px`).

### 7.2 Required Categories (8-Card Grid: 4×2 Desktop / 2×4 Tablet / 1×8 Mobile)
1. **AI & Machine Learning** — *LLMs, embeddings, vision, and inference endpoints.* (`48 APIs` sample)
2. **Weather & Environment** — *Forecasts, air quality, climate, and satellite telemetry.* (`24 APIs` sample)
3. **Maps & Geolocation** — *Geocoding, routing matrices, IP lookup, and spatial tiles.* (`31 APIs` sample)
4. **Data & Analytics** — *Enrichment pipelines, financial feeds, and event ingestion.* (`37 APIs` sample)
5. **Cloud & Infrastructure** — *Compute orchestration, DNS, object storage, and edge workers.* (`29 APIs` sample)
6. **Communication** — *Transactional email, SMS, WebRTC voice, and push notifications.* (`22 APIs` sample)
7. **Media & Content** — *Image optimization, video transcoding, OCR, and CDN delivery.* (`26 APIs` sample)
8. **Cybersecurity** — *Threat intelligence, IP reputation, breach checks, and auth verification.* (`19 APIs` sample)

---

## 8. Recent Activity Section

A compact, high-clarity glass panel titled **"Recent Activity"** with a subtle `"Sample Telemetry"` indicator and filter tabs (`All`, `Requests`, `Key Events`).

### 8.1 Columns / Data Points per Row
1. **Type / Status Indicator:** Colored dot + semantic badge (`200 OK`, `429 Rate Limit`, `502 Bad Gateway`, `Pending`, `Key Rotated`).
2. **Event / Endpoint & Provider:** Monospace method + route or key action (e.g., `POST /v1/weather/forecast` via `OpenWeather`, or `Key mk_live_...9a4f scoped to Maps`).
3. **API Key Reference:** Masked identifier (`mk_live_••9a4f`).
4. **Response Time:** Right-aligned monospace `tabular-nums` (`42 ms`, `184 ms`, `—` for pending/key events).
5. **Timestamp:** Right-aligned muted relative time (`2m ago`, `14m ago`, `1h ago`) with exact ISO timestamp tooltip.

### 8.2 Sample Row States (Illustrative Preview)
- **Success:** `200 OK` · `GET /v1/geo/reverse` · `Mapbox` · `mk_live_••4c12` · `38 ms` · `1m ago`
- **Pending:** `PENDING` · `POST /v1/ai/embeddings` · `OpenAI` · `mk_live_••9a4f` · `—` · `Just now`
- **Error:** `429 LIMIT` · `GET /v1/threat/ip-check` · `AbuseIPDB` · `mk_dev_••11b0` · `112 ms` · `9m ago`
- **Key Activity:** `KEY EVENT` · `API key rotated (Production Core)` · `System` · `mk_live_••9a4f` · `—` · `42m ago`

---

## 9. Custom Cursor Specification

### 9.1 Visual Design
- **Core Dot:** `6px × 6px` solid `#FFFFFF` circle (`mix-blend-mode` kept normal or crisp high contrast, `z-index: 9999`, `pointer-events: none`).
- **Outer Aura:** `32px × 32px` translucent ring (`1px solid rgba(90, 76, 245, 0.45)`) with subtle radial blue-violet glow (`rgba(47, 107, 255, 0.14)`).
- **Motion:** Smooth spring/lerp interpolation (`stiffness: 450, damping: 32` for outer ring; near-instant tracking for central dot so pointer feels responsive, never laggy).

### 9.2 Interactive States
| Target | Cursor Behavior |
| :--- | :--- |
| **Default Canvas** | `6px` dot + `32px` subtle blue-violet ring |
| **Clickable (`button`, `a`, Folder Card, KPI Card)** | Outer ring expands smoothly to `44px`, fill shifts slightly brighter (`rgba(90, 76, 245, 0.18)`), core dot subtly scales down or snaps cleanly |
| **Text Input / Search / Command Bar** | Custom ring fades to `0` opacity so the native `text` I-beam caret remains crisp and unobstructed |
| **Mouse Leaves Viewport** | Fades out (`opacity: 0`) cleanly |

### 9.3 Strict Accessibility & Device Guardrails
- **Zero trailing particles.**
- **Auto-disabled on touch/coarse pointers:** Only initialize when `window.matchMedia('(pointer: fine) and (hover: hover)').matches` is `true`.
- **Do not hide native cursor globally** unless user preference permits, or restore native cursor cleanly on inputs and `prefers-reduced-motion: reduce`.
- **Zero interference** with `user-select`, drag-selection, focus outlines, or screen readers (`aria-hidden="true"`).

---

## 10. Animation & Interaction Choreography (Framer Motion)

All motion is wrapped in `<MotionConfig reducedMotion="user">` so OS-level `prefers-reduced-motion` automatically disables spatial transitions.

| Interaction | Motion Spec | Timing / Curve |
| :--- | :--- | :--- |
| **Initial Dashboard Entrance** | Staggered vertical fade + `12px` rise (`staggerChildren: 0.05`) across Hero → KPI Cards → Explore APIs → Activity | `260ms`, `[0.22, 1, 0.36, 1]` |
| **Navigation Item Switch** | Shared `layoutId="nav-active-pill"` sliding indicator on the left rail | Spring (`stiffness: 380, damping: 30`) |
| **KPI & Activity Hover** | Subtle `-2px` translateY + border luminance transition | `180ms ease-out` |
| **Folder Card Hover** | Inner folder tab/sheet peeks upward (`y: -4px`) + subtle blue-violet glow edge | `220ms` spring |
| **Button & Chip Press** | Tactile `whileTap={{ scale: 0.98 }}` | `100ms` |
| **Loading States** | Subtle diagonal glass shimmer sweep (`rgba(255,255,255,0.04)`) matching card skeletons | `1.6s` linear loop |

---

## 11. Layout & Responsive Behavior

### 11.1 Breakpoints & Grid Rules
| Breakpoint | Width | Navigation Rail | Top Bar | KPI Grid | Explore APIs Grid | Hero & Orb |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Desktop** | `>= 1280px` | Full `240px` rail | Full (back/fwd, breadcrumbs, search, project, alerts, avatar) | `4` columns | `4` columns (`2` rows) | Centered orb (`84px`), full headline & command bar |
| **Tablet** | `768px – 1279px` | Compact `72px` icon rail + hover tooltips | Compact (breadcrumbs condensed, search pill shrunk) | `2` columns (`2×2`) | `2` or `3` columns | Centered orb (`72px`), full command bar |
| **Mobile** | `< 768px` | Hidden behind slide-over glass drawer + menu button | Hamburger + Project pill + Search icon + Avatar | `1` column stacked | `1` column (or `2` compact) | Condensed orb (`56px`), stacked suggestion chips (`44px` min tap height) |

### 11.2 Structural Layout Diagrams

#### Desktop (`>= 1280px`)
```text
+---------------+-------------------------------------------------------------------+
| MASTER_API    | [<][>] Overview        [ Search Anything...  ⌘K ]  [Prod ▾] [🔔][●] |
+---------------+-------------------------------------------------------------------+
| * Overview    |                         ( Blue-Violet Orb )                       |
|   Projects    |                            Welcome back                           |
|   Discovery   |                 Your APIs. One intelligent platform.              |
|   Categories  |      Discover, connect and manage APIs through one unified...     |
|   API Keys    |              [ Ask MASTER_API anything...              ]          |
|   Usage       |        [Weather API] [Compare Geo] [My Usage] [Alternative]       |
|   History     +-------------------------------------------------------------------+
|               | [Total Requests]  [Active Keys]  [Providers]  [Monthly Usage]     |
|   Docs        +-------------------------------------------------------------------+
|   Settings    | Explore APIs                                                      |
|               | [AI & ML]   [Weather]   [Maps & Geo]   [Data & Analytics]         |
| [User Prof.]  | [Cloud]     [Comms]     [Media]        [Cybersecurity]            |
|               +-------------------------------------------------------------------+
|               | Recent Activity                                                   |
|               | [200 OK] GET /v1/geo/reverse   Mapbox   mk_..4c12   38ms  1m ago  |
|               | [PEND]   POST /v1/ai/embed     OpenAI   mk_..9a4f    —    now     |
+---------------+-------------------------------------------------------------------+
```

#### Tablet (`768px – 1279px`)
```text
+----+--------------------------------------------------+
| M  | [<][>] Overview   [ Search... ⌘K ] [Prod ▾][🔔][●]|
+----+--------------------------------------------------+
| [] |                 ( Routing Orb )                  |
| [] |       Your APIs. One intelligent platform.       |
| [] |          [ Ask MASTER_API anything... ]          |
| [] +--------------------------------------------------+
| [] | [ Total API Requests ]   [ Active API Keys ]     |
| [] | [ Connected Providers ]  [ Monthly Usage ]       |
|    +--------------------------------------------------+
| [] | Explore APIs                                     |
| [] | [ AI & ML ]            [ Weather & Environment ]   |
| [] | [ Maps & Geo ]         [ Data & Analytics ]      |
| [●]+--------------------------------------------------+
```

#### Mobile (`< 768px`)
```text
+-----------------------------------+
| [☰] MASTER_API   [Prod ▾] [🔍][●] |
+-----------------------------------+
|          ( Compact Orb )          |
|           Welcome back            |
| Your APIs. One intelligent...     |
| [ Ask MASTER_API anything... ]    |
| [Weather API] [My Usage] ...      |
+-----------------------------------+
| [ Total API Requests            ] |
| [ Active API Keys               ] |
| [ Connected Providers           ] |
| [ Monthly Usage                 ] |
+-----------------------------------+
| Explore APIs                      |
| [ AI & Machine Learning         ] |
| [ Weather & Environment         ] |
| ...                               |
+-----------------------------------+
| Recent Activity (Compact Rows)    |
+-----------------------------------+
```

---

## 12. Reusable UI Component Inventory (Stage 8 Blueprint)

| Category | Component | Responsibility & Key Props |
| :--- | :--- | :--- |
| **Background** | `SilkBackground` | Wraps supplied React Bits `Silk` JS/CSS, handles WebGL2 check, CSS fallback, `prefers-reduced-motion`, tab visibility pause, and readability scrim. |
| **Effects** | `CustomCursor` | Fine-pointer-only smooth dot + subtle blue-violet halo with hover/input state awareness. |
| **Shell** | `AppShell` | Coordinates responsive left rail, mobile glass drawer, top bar, and scrollable main viewport. |
| **Shell** | `SideNavRail` | Renders brand mark, primary/secondary nav items, active pill `layoutId`, compact/expanded toggle, and bottom profile anchor. |
| **Shell** | `TopNavBar` | History controls, breadcrumbs, `SearchAnythingInput`, `ProjectSelector`, notifications trigger, avatar. |
| **Primitives** | `GlassCard` | Base glass container (`variant: "default" \| "elevated"`, optional hover lift & subtle border highlight). |
| **Primitives** | `StatusBadge` | Semantic dot + label (`success`, `error`, `pending`, `info`) with monospace code support. |
| **Hero** | `IntelligentOrb` | Layered glass blue-violet routing orb with restrained glow and reduced-motion static fallback. |
| **Hero** | `CommandInput` | `"Ask MASTER_API anything..."` bar + interactive prompt suggestion pills (concept preview mode). |
| **Telemetry** | `MetricKpiCard` | Reusable metric card supporting `sparkline`, `progress`, `statusSummary`, or `actionLink` footer slots. |
| **Telemetry** | `MiniSparkline` | Lightweight inline SVG area/line chart (no heavy charting runtime needed for KPI cards). |
| **Discovery** | `FolderCategoryCard` | Modern layered glass folder card (`icon`, `title`, `description`, `apiCount`, hover tab-peek animation). |
| **Activity** | `RecentActivityList` | Responsive developer log rows (`status`, `endpoint`, `provider`, `keyMask`, `latencyMs`, `timestamp`). |

---

## 13. Technical Dependencies

> **Note:** Exact React Bits Silk runtime dependency (`ogl` or pure WebGL2) must be verified against the supplied Silk JS file when added before Stage 8.

| Package / Asset | Purpose | Stage 8 Rationale |
| :--- | :--- | :--- |
| **React 18/19 + TypeScript** | Core UI & strict component contracts | Type safety for telemetry models, props, and navigation state |
| **Next.js (App Router) or Vite + React Router** | Framework / routing | Supports nested dashboard routes (`Overview`, `Projects`, `API Discovery`, etc.) and clean back/forward history |
| **Tailwind CSS** | Utility styling + design tokens | Maps cleanly to `#0E0E0E` / `#151515` / `#1D1D1D` CSS custom properties and glass utilities |
| **Framer Motion (`framer-motion`)** | Choreography & custom cursor springs | `layoutId` rail indicator, staggered card entrance, folder spring hover, `MotionConfig reducedMotion="user"` |
| **OGL (`ogl`)** *(verify against supplied Silk JS)* | Lightweight WebGL2 helper used by React Bits Silk | Much smaller footprint than `three` (~10KB vs ~150KB+ gzipped) |
| **Lucide React (`lucide-react`)** | Crisp, uniform 1.5px stroke developer icons | Rail items, folder categories, status indicators, top bar controls |
| **Inter Tight + JetBrains Mono** | Typography (`next/font/google` or `@fontsource`) | Zero-CLS font loading with `tabular-nums` support |

---

## 14. Performance Considerations

1. **WebGL2 GPU Discipline (Silk Background):**
   - Cap canvas device pixel ratio to `Math.min(window.devicePixelRatio, 1.5)` (max `2`) to prevent 4K/Retina fragment-shader bottlenecks.
   - Pause animation frame loop when `document.visibilityState === 'hidden'`.
   - Dispose WebGL buffers/program and lose context cleanly on unmount.
2. **`backdrop-filter` Compositor Budget:**
   - Limit simultaneous blurred glass regions visible on screen (avoid nested `backdrop-filter` inside `backdrop-filter`; apply blur to the outer card/rail and use flat semi-transparent fills for inner badges/chips).
   - Keep blur radii modest (`12px–20px`) to maintain 60fps scrolling over the live Silk canvas.
3. **Lightweight Data Visualization:**
   - Render KPI sparklines with pure inline `<svg>` paths rather than importing heavy charting libraries (`recharts` / `echarts`) on the main dashboard bundle. Reserve full charting libraries for the dedicated `Usage & Analytics` route via dynamic import.
4. **Custom Cursor Efficiency:**
   - Drive cursor coordinates with Framer Motion `useMotionValue` + `useSpring` (updates `transform: translate3d(...)` directly on the DOM node, avoiding React state re-renders on `mousemove`).
5. **Accessibility & Motion Compliance:**
   - Wrap app root in `<MotionConfig reducedMotion="user">`.
   - Disable Silk motion + custom cursor animations when `(prefers-reduced-motion: reduce)` matches.
   - Never mount custom cursor listeners on coarse-pointer / touch devices.

---

## 15. Stage 8 Handoff Checklist (Deferred Until Implementation Stage)

When reaching **Stage 8**, execute in the following sequence:
1. Place the supplied **React Bits Silk** JS and CSS files into the frontend components directory and verify its exact dependencies (`ogl`, etc.).
2. Configure design tokens (`#0E0E0E`, `#151515`, `#1D1D1D`, `#2F6BFF`, `#5A4CF5`, `#5227FF`) and load `Inter Tight` + monospace fonts.
3. Build `<SilkBackground />` with WebGL2 detection, readability scrim, visibility pause, and `prefers-reduced-motion` handling.
4. Implement `<AppShell />` (`SideNavRail`, `TopNavBar`, responsive mobile drawer).
5. Implement `<CustomCursor />` gated to `(pointer: fine)` and `(hover: hover)`.
6. Build Dashboard Hero (`IntelligentOrb` + `CommandInput` concept UI), 4 KPI `MetricKpiCard`s, 8 `FolderCategoryCard`s under `"Explore APIs"`, and `RecentActivityList` using clearly labeled sample data until backend endpoints are wired.
