# 00 — Stato del Progetto: La Mangiatoia (PWA)

- **Versione attuale in produzione:** `v0.3.1` (Quality & Logic Polish)
- **Hosting:** GitHub Pages
- **Backend / BaaS:** Firebase (Authentication + Cloud Firestore)
- **Stack Frontend:** Vanilla HTML5, CSS3, JavaScript (ES Modules), GSAP 3, canvas-confetti

---

## Alberatura File Attuale

    /
    ├── index.html          # Struttura SPA (Auth, Wizard, Reveal, Drawer, 4 viste principali)
    ├── style.css           # Design system mobile-first, layout responsive, stati card
    ├── app.js              # Logica applicativa, Firebase SDK, motore Mifflin-St Jeor, GSAP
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

---

## Prossimo Passo del Backlog — Sprint 3 (`v0.4`)

**Obiettivo:** Elevare la UX del Wizard e introdurre la componente educativa e di adattamento settimanale.

1. **Restyling Front-End Wizard:** slider interattivi per età/altezza/peso, illustrazioni/SVG per step, validazione inline di incoerenze tra obiettivo e peso target.
2. **Educazione nel Profilo:** Bottom Sheet / modali esplicative cliccabili su BMI, BMR, TDEE, NEAT e macro.
3. **Sezione Guide / Pillole:** mini-articoli pratici dentro `Strategie` (turni, pasti fuori, pesata corretta, sostituzioni equivalenti).
4. **Check-in Settimanale Dinamico:** incrocio tra trend peso (ultime 2 settimane) e media aderenza diario per proporre il mantenimento o un micro-aggiustamento calorico.

---

## Backlog Futuro (`v1.0`)

- Lista della spesa automatica settimanale.
- Editor piano personale (modifica/sostituzione singoli alimenti su Firestore).
- Integrazione AI ibrida (Cloudflare Worker + rigenerazione pasto rispettando i macro).
- Grafico andamento peso (Chart.js con media mobile settimanale).

---

## Bug Noti & Limiti Tecnici (Debito Tecnico)

- **Turni serali oltre mezzanotte:** dopo le `00:00` il cambio automatico di `todayKey` può registrare l'ultimo spuntino del turno serale sul giorno nuovo anziché su quello appena concluso.
- **Ricalcolo Wizard a metà giornata:** cambiare il numero di pasti (es. da 5 a 3) altera il denominatore dell'aderenza del giorno corrente.
- **Pesate multiple nella stessa data:** inserendo due pesate nello stesso giorno vengono salvate entrambe nell'array invece di chiedere conferma di sovrascrittura.
- **Feedback offline sulle note:** l'autosalvataggio della nota `Variante` non distingue ancora visivamente tra salvataggio completato online e coda offline.
- **Documento `users/{uid}` monolitico:** l'array `weights` e le preferenze UI (`selectedOpt`, `shift`) convivono nel documento anagrafico (evoluzione tracciata in `02_Schema_DB.md`).
