# 02 — Schema Database e Architettura Dati

## Scelte Architetturali

- **Database:** Cloud Firestore (NoSQL document-oriented, piano gratuito Spark).
- **Modello di isolamento:** gerarchia root `users/{uid}` legata direttamente all'identità Firebase Authentication.
- **Ottimizzazione letture (Client):**
  - La **Streak** viene inizializzata con una singola lettura della subcollection `dailyLogs` al login e mantenuta aggiornata in memoria (`Set` di date attive) per evitare query ripetute ad ogni interazione.
  - Il **motore di calcolo nutrizionale** (Mifflin-St Jeor, scaling grammature, riequilibrio sostituzioni ingredienti, timing pre/post sport, calcolo aderenza) è deterministico e gira lato client in funzioni pure, separato dallo strato UI.
- **Stato locale non sanitario (`v0.4+`):** lo stato di lettura delle pillole educative (`US-08`) risiede in `localStorage` con chiave isolata per utente (`mangiatoia_guides_${uid}`) contenente esclusivamente gli ID delle guide lette.

---

## Schema Attuale (`As-Is` — `v0.4` — `schemaVersion: 2`)

Utilizzato in produzione fino al completamento dello Sprint `v0.5`, senza necessità di migrazioni immediate.

### 1. Documento Profilo Utente (`schemaVersion: 2`)
**Percorso:** `users/{uid}`

| Campo | Tipo | Obbligatorio | Descrizione |
| :--- | :--- | :--- | :--- |
| `name` | `string` | Sì | Nome visualizzato nell'app (`1`–`60` caratteri) |
| `sex` | `string` | Sì | `'F'` \| `'M'` |
| `age` | `number` | Sì | Età in anni (`14`–`100`) |
| `height` | `number` | Sì | Altezza in cm (`120`–`230`) |
| `startWeight` | `number` | Sì | Peso iniziale / di riferimento per i calcoli in kg (`25`–`300`) |
| `work` | `string` | Sì | `'sedentario'` \| `'misto'` \| `'attivo'` \| `'pesante'` |
| `training` | `number` | Sì | Frequenza allenamenti settimanali (`0`, `2`, `4`, `6`) |
| `habits` | `string[]` | Sì | Array di chiavi abitudini critiche selezionate |
| `mealsCount` | `number` | Sì | Numero di pasti giornalieri (`3`, `4`, `5`) |
| `goal` | `string` | Sì | `'bulk'` \| `'maintain'` \| `'recomp'` \| `'cut'` |
| `targetWeight` | `number` | Sì | Peso obiettivo in kg (`25`–`300`) |
| `scheduleType` | `string` | Sì | `'fixed'` \| `'smart'` \| `'shifts'` |
| `shiftLabels` | `map` | Sì | `{ mattina: string, pomeriggio: string, sera: string }` |
| `includeFastFood` | `boolean` | No | Opzionale; sincronizzato con `'fastfood'` in `habits` e modificabile dal Profilo |
| `shift` | `string` | No | Turno attivo selezionato (`'mattina'` \| `'pomeriggio'` \| `'sera'` \| `'rest'`) |
| `selectedOpt` | `map` | No | Mappa `{ [mealId]: number }` dell'opzione pasto preferita |
| `weights` | `array` | No | *(Deprecato in v0.5)* Lista ordinata decrescente `[{ date: 'YYYY-MM-DD', val: number }]` |
| `schemaVersion` | `number` | Sì | Versione schema profilo (`2` per v0.4) |

---

## Schema Target Consolidato (`To-Be` — `v0.5` / `v0.6` / `v0.7` — `schemaVersion: 3`)

Progettato per supportare il **Ciclo di 4 settimane**, la **Vista Calendario**, il **Check-in settimanale (`US-09`)**, gli **orari flessibili (`US-10`)**, i **vincoli alimentari e le alternative modulari (`v0.6`)** e il **motore sport (`v0.7`)** senza richiedere ulteriori migrazioni di versione.

### 1. Documento Profilo Utente Evoluto
**Percorso:** `users/{uid}`

Mantiene i campi anagrafici e di configurazione base, rimuove l'array `weights` e aggiunge:

| Campo | Tipo | Target | Descrizione |
| :--- | :--- | :--- | :--- |
| `activePlanId` | `string` | `v0.5` | ID del documento attivo nella subcollection `plans` |
| `currentCycle` | `map` | `v0.5` | Ciclo attivo di 4 settimane: `{ cycleNumber: number, startDate: 'YYYY-MM-DD', endDate: 'YYYY-MM-DD' }` |
| `customMealTimes` | `map` | `v0.5` | Opzionale; orari personalizzati default `{ [mealId]: 'HH:MM' }` spostati dall'utente |
| `dietaryConstraints` | `string[]` | `v0.6` | Opzionale; esclusioni/preferenze (`'omnivore'`, `'vegetarian'`, `'lactose_free'`, `'gluten_free'`, `'no_fish'`) |
| `stats` | `map` | `v0.5` | Blocco denormalizzato per bootstrap rapido: `{ currentStreak: number, lastActiveDate: string, latestWeight: number, latestWeightDate: string, lastCheckinWeek: string }` |
| `schemaVersion` | `number` | `v0.5` | Valore `3` |

### 2. Subcollection Piani Nutrizionali (Storico Immutabile)
**Percorso:** `users/{uid}/plans/{planId}`  
**Pattern di scrittura:** *Append-only* (ogni ricalcolo, modifica profilo motivata o micro-aggiustamento calorico crea un nuovo documento e aggiorna `users/{uid}.activePlanId`).

| Campo | Tipo | Target | Descrizione |
| :--- | :--- | :--- | :--- |
| `createdAt` | `timestamp` | `v0.5` | Data/ora creazione versione piano (`serverTimestamp()`) |
| `source` | `string` | `v0.5` | `'wizard'` \| `'checkin_adjust'` \| `'profile_change'` \| `'migration'` |
| `changeReason` | `string` | `v0.6` | Opzionale; motivazione se `source == 'profile_change'` (`'work_shift'` \| `'training_change'` \| `'dietary_constraints'` \| `'meals_count'` \| `'goal_review'`) |
| `cycleNumber` | `number` | `v0.5` | Numero del ciclo di 4 settimane in cui è stato generato il piano |
| `goal` | `string` | `v0.5` | `'bulk'` \| `'maintain'` \| `'recomp'` \| `'cut'` |
| `mealsCount` | `number` | `v0.5` | `3` \| `4` \| `5` |
| `baseTargetKcal` | `number` | `v0.5` | Fabbisogno calcolato da Mifflin-St Jeor prima di aggiustamenti |
| `kcalAdjustment` | `number` | `v0.5` | Delta calorico applicato dal check-in settimanale (es. `0`, `+150`, `-150`) |
| `effectiveTargetKcal` | `number` | `v0.5` | Calorie giornaliere effettive base del piano (`900`–`6000`) |
| `macros` | `map` | `v0.5` | `{ protein: number, carbs: number, fat: number }` (grammi/giorno) |
| `bmr` | `number` | `v0.5` | Metabolismo basale stimato (kcal) |
| `tdee` | `number` | `v0.5` | Dispendio energetico totale stimato (kcal) |
| `bmi` | `number` | `v0.5` | Indice di massa corporea al momento della creazione |

### 3. Subcollection Diario & Pianificazione Giornaliera (Calendario)
**Percorso:** `users/{uid}/dailyLogs/{YYYY-MM-DD}`  
**Ruolo:** rappresenta sia il diario dei giorni passati/odierni sia la pianificazione anticipata dei giorni futuri nella vista Calendario (tipo giornata, turno, riposo/festivo, sport).

| Campo | Tipo | Target | Descrizione |
| :--- | :--- | :--- | :--- |
| `dayType` | `string` | `v0.5` | Tipo giornata pianificato o effettivo: `'standard'` \| `'smart'` \| `'mattina'` \| `'pomeriggio'` \| `'sera'` \| `'rest'` |
| `mealTimesOverride` | `map` | `v0.5` | Opzionale; orari pasti spostati solo per questa specifica data `{ [mealId]: 'HH:MM' }` |
| `meals` | `map` | `v0.5` | Mappa per `mealId` → `{ status: 'planned'\|'variant'\|'skipped'\|'', note: string, format?: 'complete'\|'single_dish'\|'quick', ingredientSwaps?: map }` |
| `water` | `number` | `v0.5` | Bicchieri d'acqua registrati (`0`–`30`) |
| `energy` | `string` | `v0.5` | `'low'` \| `'mid'` \| `'high'` \| `''` |
| `mealsCountSnapshot` | `number` | `v0.5` | Numero di pasti previsti in quella specifica giornata (`3`, `4`, `5`) |
| `adherenceScore` | `number` | `v0.5` | Percentuale di aderenza pesata pre-calcolata (`0`–`100`) per calendario e check-in |
| `sport` | `map` | `v0.7` | Opzionale; attività sportiva del giorno `{ type: string, time: 'HH:MM', durationMin: number }` (catalogo max 10 sport) |
| `planId` | `string` | `v0.5` | Riferimento al `planId` attivo nel giorno del log |
| `updatedAt` | `timestamp` | `v0.5` | Ultimo aggiornamento del documento |

### 4. Subcollection Storico Peso
**Percorso:** `users/{uid}/weights/{YYYY-MM-DD}`  
**Vincolo chiave:** un solo documento per data (`YYYY-MM-DD`); eventuali pesate multiple nello stesso giorno richiedono conferma lato UI e sovrascrivono il documento della data corrente.

| Campo | Tipo | Target | Descrizione |
| :--- | :--- | :--- | :--- |
| `date` | `string` | `v0.5` | Data ISO `'YYYY-MM-DD'` (deve coincidere con l'ID del documento) |
| `valueKg` | `number` | `v0.5` | Peso registrato in kg (`25`–`300`) |
| `note` | `string` | `v0.5` | Opzionale; nota breve contestuale (max 200 caratteri) |
| `updatedAt` | `timestamp` | `v0.5` | Timestamp registrazione/aggiornamento |

### 5. Subcollection Check-in Settimanali
**Percorso:** `users/{uid}/checkins/{YYYY-Www}`  
**Vincolo chiave:** chiave settimana ISO (es. `2026-W50`). Garantisce al massimo una valutazione settimanale all'interno del ciclo di 4 settimane.

| Campo | Tipo | Target | Descrizione |
| :--- | :--- | :--- | :--- |
| `weekId` | `string` | `v0.5` | Settimana ISO `'YYYY-Www'` (deve coincidere con l'ID del documento) |
| `cycleNumber` | `number` | `v0.5` | Numero del ciclo di 4 settimane di appartenenza |
| `cycleWeekIndex` | `number` | `v0.5` | Settimana del ciclo (`1`, `2`, `3`, `4`) |
| `evaluatedAt` | `timestamp` | `v0.5` | Timestamp della valutazione |
| `avgAdherence` | `number` | `v0.5` | Media aderenza degli ultimi 14 giorni (`0`–`100`) |
| `weightStartKg` | `number` | `v0.5` | Peso di riferimento inizio finestra 14 giorni |
| `weightEndKg` | `number` | `v0.5` | Peso registrato al momento del check-in |
| `weightDeltaKg` | `number` | `v0.5` | Variazione peso rilevata (`weightEndKg - weightStartKg`) |
| `outcome` | `string` | `v0.5` | `'low_adherence'` \| `'on_track'` \| `'stalled_propose_adjust'` |
| `proposedKcalDelta` | `number` | `v0.5` | Variazione calorica proposta (`0`, `+150`, `-150`) |
| `decision` | `string` | `v0.5` | `'pending'` \| `'accepted'` \| `'dismissed'` \| `'not_applicable'` |

---

## Strategia di Migrazione (`v0.4` → `v0.5`)

La migrazione avviene **lato client in modalità *lazy* e atomica (`writeBatch`)** al primo accesso dell'utente sulla `v0.5` quando `schemaVersion < 3`:

1. Legge il documento `users/{uid}` esistente.
2. Per ogni voce dell'array `weights` (deduplicando eventuali date ripetute mantenendo il valore più recente), prepara una scrittura su `users/{uid}/weights/{YYYY-MM-DD}`.
3. Calcola i parametri vigenti e crea il primo documento in `users/{uid}/plans/{initialPlanId}` con `source: 'migration'` e `cycleNumber: 1`.
4. Aggiorna `users/{uid}` impostando `schemaVersion: 3`, `activePlanId`, `currentCycle` (28 giorni a partire dalla data corrente o dall'inizio settimana), il blocco `stats` iniziale ed eliminando il campo `weights` (`deleteField()`).
5. Esegue `batch.commit()` in un'unica transazione atomica.