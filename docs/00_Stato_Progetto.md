# 00 — Stato del Progetto: La Mangiatoia (PWA)

- **Versione attuale in produzione:** `v0.4` (Sprint 3A — Educazione, Pillole & Wizard Evoluto)
- **Hosting:** GitHub Pages
- **Backend / BaaS:** Firebase (Authentication + Cloud Firestore — `schemaVersion: 2`)
- **Stack Frontend:** Vanilla HTML5, CSS3, JavaScript (ES Modules), GSAP 3, canvas-confetti

---

## Alberatura File Attuale

    /
    ├── index.html          # Struttura SPA (Auth, Wizard, Reveal, Drawer, Bottom Sheet, 4 viste)
    ├── style.css           # Design system mobile-first, slider custom, Bottom Sheet, card guide
    ├── app.js              # Logica applicativa, Firebase SDK, Mifflin-St Jeor, GSAP, contenuti edu
    ├── sw.js               # Service Worker con strategia Network-First
    ├── manifest.json       # Configurazione PWA installabile
    ├── BACKLOG.md          # Roadmap sprint e changelog deploy
    └── docs/
        ├── 00_Stato_Progetto.md
        ├── 01_Requisiti_UX.md
        ├── 02_Schema_DB.md
        └── 03_Regole_Sicurezza.md

---

## Feature Completate

### v0.1 — MVP Tecnico
- PWA installabile su smartphone (`manifest.json` + `sw.js` Network-First).
- Autenticazione Firebase (Email/Password + Google OAuth).
- Persistenza cloud per singolo utente su Cloud Firestore.

### v0.2 / v0.2.1 — Sprint 1: Architettura, UI & Wizard
- Refactoring modulare in 3 file principali (`index.html`, `style.css`, `app.js`).
- Restyling UI mobile-first e aggiunta menu laterale (Navigation Drawer `☰`).
- Wizard di onboarding a 5 step con animazioni GSAP (slide direzionali e stagger) e schermata finale di Reveal con contatori animati e coriandoli.
- Analisi abitudini critiche (chip multipli) e scelta flessibile del numero di pasti (3, 4 o 5) con ridistribuzione calorica automatica.
- Calcolo deterministico profilo energetico (Mifflin-St Jeor: BMI, BMR, TDEE, kcal target e macro) con suggerimento guidato dell'obiettivo.
- Gestione orari flessibile: Giornata standard, Smart Working e Turni a rotazione con etichette personalizzabili.

### v0.3 / v0.3.1 — Sprint 2: Diario Giornaliero & Gamification
- Diario giornaliero a 3 stati per singolo pasto: `Da piano` (100%), `Variante` (50%, con nota libera ad autosalvataggio debounce/blur) e `Saltato` (0%).
- Calcolo dell'aderenza reale pesata; celebrazione (coriandoli) solo a giornata completa con aderenza ≥ 80%.
- Selettore data (`◀` / `▶` + `Torna a oggi`) con transizioni direzionali GSAP.
- Tracker giornalieri: idratazione (barra animata 0–8+ bicchieri) e livello energia/fame.
- Contatore Streak in header ottimizzato con cache in memoria (singola lettura collezione al login).
- Diario peso con barra progresso verso l'obiettivo e storico pesate.

### v0.4 — Sprint 3A: Educazione, Pillole & Wizard Evoluto
- **Educazione nel Profilo (`US-07`):** tutte le 7 metriche (`BMI`, `BMR`, `TDEE`, `Kcal Target`, `Proteine`, `Carboidrati`, `Grassi`) sono cliccabili (`ⓘ`) e aprono un Bottom Sheet animato con GSAP strutturato in 4 micro-blocchi personalizzati sul profilo (`NEAT` lavorativo, allenamenti, obiettivo).
- **Toggle Pasto fuori / Fast Food nel Profilo:** attivazione/disattivazione rapida di `includeFastFood` sincronizzata con pasti e strategie.
- **Pillole pratiche in Strategie (`US-08`):** catalogo di 6 mini-guide operative ordinate dinamicamente con badge **"Consigliata per te"** in base a turni e abitudini, con tracciamento `Letta ✓` salvato in `localStorage` isolato per utente (`mangiatoia_guides_${uid}`).
- **Restyling Front-End Wizard (`US-03`):** illustrazioni SVG dedicate per step, selettore sesso a pillole, slider interattivi con pulsanti `−` / `+` (Età `16–85`, Altezza `140–215 cm`, Peso `40–160 kg`), validazione inline salutistica allo Step 4 (coerenza obiettivo/target con quick-fix e disclaimer BMI `< 18,5`, `< 16,5`, `> 35`), rimozione checkbox Fast Food allo Step 5 (derivata da `habits`) e clamping sui range delle `firestore.rules`.

---

## Prossimo Passo del Backlog — Sprint 3B (`v0.5`)

**Obiettivo:** Introdurre il Check-in settimanale dinamico e risolvere il debito tecnico su log storici e pesate tramite la migrazione a `schemaVersion: 3`.

1. **Migrazione atomica *lazy* (`writeBatch`):** passaggio da `schemaVersion: 2` a `3` con estrazione delle subcollection `weights/{YYYY-MM-DD}`, `plans/{planId}` (append-only) e `checkins/{YYYY-Www}` (blindata), più blocco `stats` su `users/{uid}` e snapshot `adherenceScore`/`mealsCountSnapshot` su `dailyLogs`.
2. **Check-in Settimanale Dinamico (`US-09`):** incrocio tra trend peso (ultime 2 settimane) e media aderenza diario per proporre stabilizzazione, mantenimento o micro-aggiustamento calorico (`±150 kcal`).
3. **Risoluzione casi limite UX/Dati:** sovrascrittura guidata per pesate multiple nella stessa data, finestra logica per turni serali oltre mezzanotte (`00:00–03:00`), stabilità aderenza in caso di cambio numero pasti a metà giornata e feedback visivo offline sulle note.

---

## Backlog Futuro (`v1.0+`)

- **Gamification Evoluta (Compagni & Collezionabili stile Tamagotchi/Pokémon):** scelta creatura *starter* nell'onboarding, sistema EXP/livellamento legato alle azioni quotidiane ed educative, evoluzioni e sblocco nuove creature senza meccaniche punitive o legate al peso.
- Lista della spesa automatica settimanale.
- Editor piano personale (modifica/sostituzione singoli alimenti su Firestore).
- Integrazione AI ibrida (Cloudflare Worker + rigenerazione pasto rispettando i macro).
- Grafico andamento peso (Chart.js con media mobile settimanale).

---

## Bug Noti & Limiti Tecnici (Debito Tecnico — Target `v0.5`)

- **Turni serali oltre mezzanotte:** dopo le `00:00` il cambio automatico di `todayKey` può registrare l'ultimo spuntino del turno serale sul giorno nuovo anziché su quello appena concluso.
- **Ricalcolo Wizard a metà giornata:** cambiare il numero di pasti (es. da 5 a 3) altera il denominatore dell'aderenza del giorno corrente.
- **Pesate multiple nella stessa data:** inserendo due pesate nello stesso giorno vengono salvate entrambe nell'array invece di chiedere conferma di sovrascrittura.
- **Feedback offline sulle note:** l'autosalvataggio della nota `Variante` non distingue ancora visivamente tra salvataggio completato online e coda offline.
- **Documento `users/{uid}` monolitico:** l'array `weights` e le preferenze UI (`selectedOpt`, `shift`) convivono nel documento anagrafico (migrazione a `schemaVersion: 3` pianificata per la `v0.5`).