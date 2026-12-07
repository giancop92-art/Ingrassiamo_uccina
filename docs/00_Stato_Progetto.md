# 00 — Stato del Progetto: La Mangiatoia (PWA)

- **Versione attuale in produzione:** `v0.5` (Ciclo 4 Settimane, Check-in Settimanale, Calendario & Orari Flessibili)
- **Hosting:** GitHub Pages
- **Backend / BaaS:** Firebase (Authentication + Cloud Firestore — `schemaVersion: 3`)
- **Stack Frontend:** Vanilla HTML5, CSS3, JavaScript (ES Modules), GSAP 3, canvas-confetti

---

## Alberatura File Attuale

    /
    ├── index.html          # Struttura SPA (Auth, Wizard, Reveal, Drawer, Bottom Sheet, 5 viste)
    ├── style.css           # Design system mobile-first, Calendario, Check-in, Bottom Sheet
    ├── app.js              # Logica applicativa, Firebase SDK (cache offline), migrazione v3, GSAP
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

### v0.5 — Ciclo 4 Settimane, Check-in Settimanale & Calendario
- **Migrazione atomica *lazy* (`writeBatch` — `schemaVersion: 3`):** conversione dell'array `weights` nella subcollection `weights/{YYYY-MM-DD}`, creazione dei piani append-only in `plans/{planId}`, inizializzazione di `currentCycle` (28 giorni) e `stats` su `users/{uid}`.
- **Check-in Settimanale Dinamico (`US-09`):** valutazione su `checkins/{YYYY-Www}` (blindata in update sul solo campo `decision`) che incrocia aderenza degli ultimi 14 giorni e delta peso per proporre stabilizzazione (`< 70%`), conferma (`on_track`) o micro-aggiustamento `±150 kcal`.
- **Vista Calendario (`US-10b`) & Orari Flessibili (`US-10`):** panoramica delle 4 settimane del ciclo (passato e futuro), impostazione anticipata del tipo di giornata (incluso **Giorno di riposo / festivo** `'rest'`) e spostamento libero dell'orario di ogni singolo pasto (`customMealTimes` / `mealTimesOverride`).
- **Risoluzione 4 Edge Case:** banner dedicato tra `00:00` e `03:00` per completare il turno serale del giorno precedente, conferma esplicita prima della sovrascrittura di pesate multiple nella stessa data, snapshot `mealsCountSnapshot` / `adherenceScore` / `planId` su `dailyLogs` e cache offline Firestore (`persistentLocalCache`) con indicatore di stato sync/offline sulle note `Variante`.

---

## Prossimo Passo del Backlog — `v0.6` (Profilo Evoluto & Alternative Modulari)

1. **Vincoli alimentari nel profilo (`US-11`):** supporto esplicito a preferenze/esclusioni (`Omnivore`, `Vegetarian`, `Lactose-free`, `Gluten-free`, `No fish`).
2. **Percorso dedicato di modifica profilo motivata (`US-12`):** flusso guidato separato dal check-in settimanale con tracciamento della motivazione (`changeReason`) in `plans/{planId}`.
3. **Alternative modulari & scambio singolo ingrediente (`US-13`):** 3 formati equivalenti su tutti i pasti (*Piatto completo*, *Piatto unico*, *Veloce / senza fornelli*) e sostituzione intelligente di un singolo ingrediente con riequilibrio automatico delle altre grammature del pasto.

---

## Backlog Futuro (`v0.7` & `v1.0+`)

- **`v0.7` — Motore Sport & Timing nutrienti (`US-14`):** dichiarazione dell'attività sportiva sul calendario giornaliero (catalogo di max 10 sport classici) con aumento calorico automatico e spostamento dei nutrienti pre/post allenamento.
- **Notifiche / Promemoria pasti (`v1.0+`):** promemoria agganciati agli orari personalizzati dei pasti e al giorno di check-in settimanale.
- **Integrazione Calendario Smartphone (`v1.0+`):** esportazione/sincronizzazione `.ics` o Google Calendar.
- **Gamification Evoluta (`v1.0+`):** compagni/creature collezionabili con EXP e livellamento legato alle azioni quotidiane ed educative.
- **Lista della spesa automatica settimanale, integrazione AI ibrida e grafico Chart.js andamento peso.**

---

## Bug Noti & Limiti Tecnici

- Nessun bug bloccante noto dopo la migrazione a `schemaVersion: 3`.
- **Nota operativa dispositivo condiviso:** con la persistenza locale Firestore attiva (`persistentLocalCache`), su dispositivi condivisi è necessario eseguire sempre il **Logout** esplicito dall'app.