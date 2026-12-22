# SILICON EMPIRE — Game Specification

Build a complete, high-craft **AdVenture Capitalist–style retro pixel-art arcade PWA web app** called **SILICON EMPIRE** (*Impero Tech & AI — dal garage alla megacorp*).

## 1. Tech Stack & Project Structure
- **Vite + React + TypeScript** (strict mode).
- Clean modular architecture:
  - `src/data/` — businesses, managers, cash & angel upgrades, milestones, story chapters, protagonist stages
  - `src/engine/` — game state, tick loop, big-number formatting, geometric cost math, prestige math, offline earnings, localStorage save/load/export/import, optional 8-bit Web Audio SFX
  - `src/sprites/` — custom inline SVG pixel-art sprites (`shape-rendering="crispEdges"`)
  - `src/components/` — modular UI components (TopBar, BottomNav, BusinessCard, ManagersTab, UpgradesTab, PrestigeTab, StoryTab, DialogueModal, OfflineModal, SettingsModal, ToastBanner)
- **Language:** Italian UI throughout (natural tech/arcade terms like Startup, Cloud, AI, Manager, Upgrade, Prestigio, Buy MAX).

## 2. Visual Style — Retro Pixel Art / Arcade
- **Fonts:** Load `Press Start 2P` (headings, titles, big counters) and `Silkscreen` / `VT323` (readable numbers, labels, dialogue) from Google Fonts in `index.html`, with crisp monospace fallback stacks so offline play stays sharp.
- **Palette:** Dark retro arcade cabinet (`#0a0d16`, `#12182b`, `#1a223b`) with pixel-stepped beveled borders, chunky arcade buttons with press states, neon accents: green (`#39ff14`), amber (`#ffb000`), cyan (`#00f0ff`), magenta (`#ff2a85`).
- **Optional CRT Scanlines:** Subtle toggleable CRT scanline overlay (off or light by default, toggleable in Settings).
- **Custom Inline SVG Pixel-Art Sprites (`shape-rendering="crispEdges"`):**
  - 10 distinct business icons
  - 10 distinct hilarious Tech/AI manager portraits
  - Angel Investor pixel icon
  - 6 evolving pixel-art portraits of protagonist **Marco "Byte" Ferri**
- **Juicy Arcade Feedback:**
  - Smooth `requestAnimationFrame` progress bars
  - Floating `+$...` pixel popups when collecting revenue
  - Milestone flash celebrations & non-intrusive toast notifications
  - Optional lightweight 8-bit Web Audio chiptune sound effects (click, buy, milestone, story unlock, prestige) with mute toggle in Settings.

## 3. Main Protagonist & Story Arc
- **Protagonist:** **Marco "Byte" Ferri**, uno sviluppatore squattrinato partito da un garage a Torino con un portatile scalcinato e il sogno di costruire il più grande impero Tech & AI della galassia.
- **Evolving Pixel Portrait & Rank (6 stages based on progress/lifetime earnings):**
  1. **Dev da Garage** (felpa scura, cuffie, monitor CRT)
  2. **Founder Indie** (t-shirt startup, caffè, occhiali)
  3. **CEO Startup** (giacca smart, badge conferenza, aura cyan)
  4. **Magnate AI** (completo futuristico, visore neurale, aura neon)
  5. **Visionario Orbitale** (tuta spaziale executive, sfondo stellato)
  6. **Architetto della Sfera di Dyson** (corona energetica, aura dorata/magenta)
- **11 Story Chapters** triggered automatically at major milestones:
  1. *Prologo — Il Garage di Torino* (avvio partita)
  2. *Cap. 1 — I Primi $1.000* ($1.000 lifetime)
  3. *Cap. 2 — Delega o Muori* (primo Manager assunto)
  4. *Cap. 3 — Il Club del Milione* ($1M lifetime)
  5. *Cap. 4 — Risveglio Neurale* (sblocco Modello AI Open-Source)
  6. *Cap. 5 — Unicorno da un Miliardo* ($1B lifetime)
  7. *Cap. 6 — Il Loop degli Angeli* (primo Prestigio effettuato)
  8. *Cap. 7 — Senza Gravità* (sblocco Data Center Orbitale)
  9. *Cap. 8 — La Sfera di Dyson* (sblocco Sciame Computazionale Dyson)
  10. *Cap. 9 — Singolarità Economica* ($1 Qa lifetime)
  11. *Epilogo — Impero Galattico* ($1 Qi lifetime)
- **Retro RPG Dialogue Popup:** When a chapter unlocks, show a sleek retro pixel dialogue modal with Marco's current pixel portrait, typewriter-style witty Italian lines (instantly skippable on click/tap), and a small celebratory permanent bonus (e.g. +5% profitti globali per capitolo sbloccato, chiaramente indicato).
- **Dedicated "Storia" Tab:** Shows Marco's current evolution stage & portrait, current story bonus, next story objective with progress bar, and the complete archive of unlocked chapters to re-read anytime (plus locked silhouettes for upcoming chapters).

## 4. Core AdVenture Capitalist Mechanics
- **10 Businesses** with balanced AdCap cost scaling, cycle times, and base revenues:
  1. **Script nel Garage** (starts at 1 unit owned, 1.0s cycle, fast fun start)
  2. **App Mobile Indie**
  3. **Micro-SaaS B2B**
  4. **Server Farm Cloud**
  5. **Modello AI Open-Source**
  6. **Flotta Droni Autonomi**
  7. **Gigafactory Robotica**
  8. **Laboratorio Interfacce Neurali**
  9. **Data Center Orbitale**
  10. **Sciame Computazionale Dyson**
- **Gameplay Loop:**
  - Click/tap business icon or progress bar to start cycle and collect cash.
  - Hire Manager to auto-run forever.
  - Sub-0.15s cycles smoothly switch to a hyper-speed continuous glowing neon bar displaying exact `$/sec`.
  - Offline earnings: on reload, calculate elapsed offline income from managed businesses and show a retro "Bentornato, Byte!" modal.
- **Sticky Buy Quantity Toggle:** `1x`, `10x`, `100x`, `MAX` using exact geometric series formulas for cost and affordable MAX count (when 0 affordable in MAX mode, show cost of 1x disabled).
- **Quantity Milestones:**
  - Per-business thresholds: `25, 50, 100, 200, 300, 400, 500` (alternating speed x2 and profit x2/x3).
  - "Tutti i Business" milestones (when all 10 businesses reach 25, 50, 100, 200, 300, 400, 500).
  - Mini progress bar toward the next milestone right on each business card.
- **Managers Tab:** 10 hilarious Tech/AI pixel-art managers (one per business) with Italian names/bio flavor and unread/affordable badge count on the nav tab.
- **Upgrades Tab:**
  - **Upgrade Cash** (business x3 multipliers & global profit multipliers).
  - **Upgrade Angeli** (powerful multipliers & Angel effectiveness boosts, with a clear confirmation modal when spending >10% of active Angels).
  - Affordable badge count on the nav tab.
- **Prestige Tab (Angeli Investitori):**
  - Displays Lifetime Earnings (session & total), Active Angels, Claimable Angels on reset, current Angel bonus % (`+2%` base per Angel, boostable by Angel Upgrades).
  - Balanced formula so first prestige is reachable in a fun session (around $100M–$1B lifetime earnings gives meaningful Angels, e.g., `Math.floor(150 * Math.sqrt(totalLifetime / 1e9))` minus already claimed/spent Angels, with a clear progress bar to next Angel).
  - "Incassa e Resetta" button with clear confirmation modal explaining what resets (cash, businesses, managers, cash upgrades) and what stays (Angels, unlocked story chapters & story bonus, lifetime stats).
- **Big Number Formatting:** `$1.23 K`, `M`, `B`, `T`, `Qa`, `Qi`, `Sx`, `Sp`, `Oc`, `No`, `Dc`, `Ud`, `Dd`, `Td`, `Qad`, `Qid`, etc.
- **Persistence & Settings:**
  - Auto-save to `localStorage` every 5 seconds and on major actions.
  - Settings modal: Save Now, Export/Import base64 save string, CRT scanlines toggle, Sound SFX toggle, Hard Reset (with confirmation).

## 5. PWA & Mobile-First Responsive Design
- **Full Installable PWA:**
  - `public/manifest.webmanifest` with name, short_name, description, `display: "standalone"`, `background_color`, `theme_color`, and PNG icons (`192x192` and `512x512`, plus maskable).
  - Generate real crisp pixel-art PNG icons in `public/icons/` (e.g., via a small Node script using pure PNG encoding with zero native deps, or canvas/zlib) so Android Chrome on Pixel 9 recognizes the PWA as installable.
  - Service worker (`public/sw.js`, registered in `src/main.tsx`) with offline cache-first/stale-while-revalidate strategy for app shell and assets.
  - Proper `index.html` meta tags (`theme-color`, `apple-mobile-web-app-capable`, `viewport` with `viewport-fit=cover`).
- **Mobile-First Layout:**
  - Sticky top bar: Cash, `$/sec`, Active Angels, Buy mode `1x/10x/100x/MAX`, Settings button.
  - Fixed bottom navigation bar: `Impero`, `Manager`, `Upgrade`, `Prestigio`, `Storia` with pixel icons and affordable/unread badges.
  - Generous touch targets, zero horizontal overflow on 360px–430px phones.
- **Desktop Layout:**
  - Clean 2-column business grid and crisp arcade cabinet header.

## 6. Verification Checklist (must pass before finishing)
1. `npx tsc --noEmit` exits with 0 errors.
2. `npm run build` exits with 0 errors.
3. `dist/` contains `index.html`, `manifest.webmanifest`, `sw.js`, and PNG icons in `dist/icons/`.
4. All game math (geometric series, MAX count, prestige formula, formatting) is clean, bug-free, and handles edge cases (0 cash, Infinity guards, NaN guards).
