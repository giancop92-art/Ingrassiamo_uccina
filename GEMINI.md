# Contesto Globale — La Mangiatoia (PWA)

## Architettura e Vincoli Tecnici
- **Stack:** Vanilla HTML5, CSS3, JavaScript (ES Modules), GSAP 3, canvas-confetti. Nessun bundler o framework.
- **Hosting:** GitHub Pages (deploy automatico su branch `main`).
- **Backend:** Firebase Authentication + Cloud Firestore (piano gratuito Spark).
- **Repository Pubblico:** NON inserire mai chiavi private, token, email personali o UID reali nei file `/docs` o nei commenti.

## Fonte di Verità Obbligatoria
Prima di modificare qualsiasi file, leggi sempre lo stato aggiornato in:
1. `docs/00_Stato_Progetto.md`
2. `docs/01_Requisiti_UX.md`
3. `docs/02_Schema_DB.md`
4. `docs/03_Regole_Sicurezza.md`

## Regole di Lavoro del Team
- Procedi sempre nell'ordine: **PM (`agents/01_pm.md`) → Architect (`agents/02_architect.md`) → Dev (`agents/03_dev.md`) → Reviewer (`agents/04_reviewer.md`)**.
- Non riscrivere file invariati (es. `sw.js` e `manifest.json` se non servono modifiche).
- Mantieni separata la logica di calcolo pura (Mifflin-St Jeor, aderenza, check-in) dallo strato UI in `app.js`.
- Al termine di ogni sprint, aggiorna sempre `docs/00_Stato_Progetto.md` (e `BACKLOG.md` se presente) prima di consegnare.