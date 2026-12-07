# 00 — Stato del Progetto: La Mangiatoia (PWA)

- **Versione attuale in produzione:** `v0.3.1` (Quality & Logic Polish)
- **Hosting:** GitHub Pages
- **Backend / BaaS:** Firebase (Authentication + Cloud Firestore)
- **Stack Frontend:** Vanilla HTML5, CSS3, JavaScript (ES Modules), GSAP 3, canvas-confetti

---

## Alberatura File Attuale

```text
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
