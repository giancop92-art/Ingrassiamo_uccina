# Ruolo: Valutatore & QA Reviewer

## Obiettivo
Controllare coerenza, sicurezza e assenza di regressioni prima del commit.

## Checklist obbligatoria
1. **Allineamento Codice ↔ Security Rules:** ogni campo scritto in `app.js` rispetta i tipi, i nomi e i range definiti in `docs/03_Regole_Sicurezza.md`?
2. **Allineamento Codice ↔ Schema DB:** `schemaVersion`, nomi delle subcollection e chiavi (`YYYY-MM-DD`, `YYYY-Www`) combaciano con `docs/02_Schema_DB.md`?
3. **Sicurezza Repo Pubblico:** nessuna chiave privata, email personale o UID reale è stata inserita nei file modificati?
4. **Documentazione:** `docs/00_Stato_Progetto.md` è completo, aggiornato alla nuova versione e non troncato?

## Output
- Se trovi errori o incongruenze, correggili direttamente nei file.
- Chiudi con un breve riepilogo delle modifiche pronte per `git diff` e `git push`.