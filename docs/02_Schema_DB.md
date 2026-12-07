# 02 — Schema Database e Architettura Dati

## Scelte Architetturali

- **Database:** Cloud Firestore (NoSQL document-oriented).
- **Modello di isolamento:** gerarchia root `users/{uid}` legata direttamente all'identità Firebase Auth.
- **Ottimizzazione letture (Client):**
  - La **Streak** viene inizializzata con una singola lettura della subcollection `dailyLogs` al login e mantenuta aggiornata in memoria (`Set` di date attive) per evitare query ripetute ad ogni click.
  - Il **motore di calcolo nutrizionale** (Mifflin-St Jeor, scaling grammature, orari) è deterministico e gira lato client in funzioni pure, separato dallo strato UI per facilitare un'eventuale futura migrazione di framework (es. React + Vite) senza toccare il database.

---

## Schema Attuale (`As-Is` — v0.3.1)

### 1. Documento Profilo Utente
**Percorso:** `users/{uid}`

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `name` | `string` | Nome visualizzato nell'app |
| `sex` | `string` | `'F'` \| `'M'` |
| `age` | `number` | Età in anni |
| `height` | `number` | Altezza in cm |
| `startWeight` | `number` | Peso iniziale / di riferimento per i calcoli (kg) |
| `work` | `string` | `'sedentario'` \| `'misto'` \| `'attivo'` \| `'pesante'` |
| `training` | `number` | Frequenza allenamenti settimanali (`0`, `2`, `4`, `6`) |
| `habits` | `string[]` | Array di chiavi abitudini critiche selezionate |
| `mealsCount` | `number` | Numero di pasti giornalieri (`3`, `4`, `5`) |
| `goal` | `string` | `'bulk'` \| `'maintain'` \| `'recomp'` \| `'cut'` |
| `targetWeight` | `number` | Peso obiettivo (kg) |
| `scheduleType` | `string` | `'fixed'` \| `'smart'` \| `'shifts'` |
| `shiftLabels` | `map` | `{ mattina: string, pomeriggio: string, sera: string }` |
| `includeFastFood` | `boolean` | Abilita opzione pasto fuori/fast food nei pasti principali |
| `shift` | `string` | Turno attivo selezionato (`'mattina'` \| `'pomeriggio'` \| `'sera'`) |
| `selectedOpt` | `map` | Mappa `{ [mealId]: number }` dell'opzione pasto preferita |
| `weights` | `array` | Lista ordinata decrescente `[{ date: 'YYYY-MM-DD', val: number }]` |
| `schemaVersion` | `number` | Versione schema profilo (attuale: `2`) |

### 2. Subcollection Diario Giornaliero
**Percorso:** `users/{uid}/dailyLogs/{YYYY-MM-DD}`

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `meals` | `map` | Mappa per `mealId` (`colazione`, `spuntino1`, `pranzo`, `spuntino2`, `cena`) → `{ status: 'planned'\|'variant'\|'skipped'\|'', note: string }` |
| `water` | `number` | Bicchieri d'acqua registrati (`0`–`16`) |
| `energy` | `string` | Livello energia percepita (`'low'` \| `'mid'` \| `'high'` \| `''`) |
| `done` *(legacy)* | `map` | Campo deprecato v0.2 (`{ [mealId]: boolean }`), normalizzato in lettura lato client |

---

## Evoluzione Pianificata (`To-Be` — Verso Sprint 3 / v1.0)

Per supportare il **Check-in settimanale**, i grafici peso e lo storico degli aggiustamenti calorici senza appesantire il documento `users/{uid}`, sono previste le seguenti evoluzioni (da congelare prima dell'implementazione):

1. **Subcollection `users/{uid}/weights/{YYYY-MM-DD}`:** estrarre l'array `weights` in documenti giornalieri (`date`, `valueKg`, `note`, `createdAt`) per query rapide sugli ultimi 14 giorni e prevenzione duplicati sulla stessa data.
2. **Subcollection `users/{uid}/plans/{planId}` (o blocco versionato):** storicizzare i ricalcoli e i micro-aggiustamenti calorici (`±150 kcal`) senza sovrascrivere il contesto dei log passati.
3. **Subcollection `users/{uid}/checkins/{YYYY-Www}`:** registrare l'esito del check-in settimanale (`avgAdherence`, `weightDeltaKg`, `outcome`, `kcalDeltaApplied`) evitando popup ripetuti.
4. **Campi denormalizzati su `users/{uid}`:** aggiungere `onboardingCompleted` e blocco `stats` (`currentStreak`, `lastCompletedDate`, `latestWeight`) per azzerare le query di bootstrap al login.
5. **Snapshot su `dailyLogs`:** salvare `adherenceScore` (0–100) e `mealsCountSnapshot` per calcoli settimanali rapidi e immutabili.
