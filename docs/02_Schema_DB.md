# 02 — Schema Database e Architettura Dati

## Scelte Architetturali

- **Database:** Cloud Firestore (NoSQL document-oriented, piano gratuito Spark).
- **Modello di isolamento:** gerarchia root `users/{uid}` legata direttamente all'identità Firebase Authentication.
- **Ottimizzazione letture (Client):**
  - La **Streak** viene inizializzata con una singola lettura della subcollection `dailyLogs` al login e mantenuta aggiornata in memoria (`Set` di date attive) per evitare query ripetute ad ogni interazione.
  - Il **motore di calcolo nutrizionale** (Mifflin-St Jeor, scaling grammature, orari, calcolo aderenza) è deterministico e gira lato client in funzioni pure, separato dallo strato UI per facilitare un'eventuale futura migrazione di framework senza modificare il database.
- **Stato locale non sanitario (`v0.4`):** lo stato di lettura delle pillole educative (`US-08`) risiede in `localStorage` con chiave isolata per utente (`mangiatoia_guides_${uid}`) contenente esclusivamente gli ID delle guide lette.

---

## Schema Attuale (`As-Is` — `v0.3.1` / `v0.4` — `schemaVersion: 2`)

Utilizzato in produzione fino al completamento dello Sprint 3A (`v0.4`), senza necessità di migrazioni immediate.

### 1. Documento Profilo Utente
**Percorso:** `users/{uid}`

| Campo | Tipo | Obbligatorio | Descrizione |
| :--- | :--- | :--- | :--- |
| `name` | `string` | Sì | Nome visualizzato nell'app |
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
| `includeFastFood` | `boolean` | No | Opzionale; sincronizzato con il chip `'fastfood'` in `habits` e modificabile dal Profilo |
| `shift` | `string` | No | Turno attivo selezionato (`'mattina'` \| `'pomeriggio'` \| `'sera'`) |
| `selectedOpt` | `map` | No | Mappa `{ [mealId]: number }` dell'opzione pasto preferita |
| `weights` | `array` | No | *(Deprecato in v0.5)* Lista ordinata decrescente `[{ date: 'YYYY-MM-DD', val: number }]` |
| `schemaVersion` | `number` | Sì | Versione schema profilo (`2` per v0.3.1/v0.4) |

### 2. Subcollection Diario Giornaliero
**Percorso:** `users/{uid}/dailyLogs/{YYYY-MM-DD}`

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `meals` | `map` | Mappa per `mealId` (`colazione`, `spuntino1`, `pranzo`, `spuntino2`, `cena`) → `{ status: 'planned'\|'variant'\|'skipped'\|'', note: string }` |
| `water` | `number` | Bicchieri d'acqua registrati (`0`–`30`) |
| `energy` | `string` | Livello energia percepita (`'low'` \| `'mid'` \| `'high'` \| `''`) |
| `done` *(legacy)* | `map` | Campo deprecato v0.2 (`{ [mealId]: boolean }`), normalizzato in lettura lato client |

---

## Schema Target Congelato (`To-Be` — `v0.5` / `v1.0` — `schemaVersion: 3`)

Progettato per supportare il **Check-in settimanale (`US-09`)**, la risoluzione dei casi limite sui log storici e le future funzioni `v1.0` (grafici peso, editor piano personale).

### 1. Documento Profilo Utente Evoluto
**Percorso:** `users/{uid}`

Mantiene i campi anagrafici e di configurazione sopra elencati, rimuove l'array `weights` e aggiunge:

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `activePlanId` | `string` | ID del documento attivo nella subcollection `plans` |
| `includeFastFood` | `boolean` | Opzionale; abilita alternativa pasto fuori/fast food nei pasti principali |
| `stats` | `map` | Blocco denormalizzato per bootstrap rapido: `{ currentStreak: number, lastActiveDate: string, latestWeight: number, latestWeightDate: string, lastCheckinWeek: string }` |
| `schemaVersion` | `number` | Valore `3` |

### 2. Subcollection Piani Nutrizionali (Storico Immutabile)
**Percorso:** `users/{uid}/plans/{planId}`  
**Pattern di scrittura:** *Append-only* (ogni ricalcolo Wizard o micro-aggiustamento calorico crea un nuovo documento e aggiorna `users/{uid}.activePlanId`).

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `createdAt` | `timestamp` | Data/ora creazione versione piano (`serverTimestamp()`) |
| `source` | `string` | Origine del piano: `'wizard'` \| `'checkin_adjust'` \| `'migration'` |
| `goal` | `string` | `'bulk'` \| `'maintain'` \| `'recomp'` \| `'cut'` |
| `mealsCount` | `number` | `3` \| `4` \| `5` |
| `baseTargetKcal` | `number` | Fabbisogno calcolato da Mifflin-St Jeor prima di aggiustamenti |
| `kcalAdjustment` | `number` | Delta calorico applicato dal check-in settimanale (es. `0`, `+150`, `-150`) |
| `effectiveTargetKcal` | `number` | Calorie giornaliere effettive del piano (`900`–`6000`) |
| `macros` | `map` | `{ protein: number, carbs: number, fat: number }` (grammi/giorno) |
| `bmr` | `number` | Metabolismo basale stimato (kcal) |
| `tdee` | `number` | Dispendio energetico totale stimato (kcal) |
| `bmi` | `number` | Indice di massa corporea al momento della creazione |
| `customMeals` | `map` | *(Predisposto v1.0)* Eventuali sostituzioni/personalizzazioni alimenti salvate dall'utente |

### 3. Subcollection Diario Giornaliero con Snapshot
**Percorso:** `users/{uid}/dailyLogs/{YYYY-MM-DD}`

Estende il documento `dailyLogs` con campi snapshot per evitare che modifiche future alterino lo storico:

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `meals` | `map` | Mappa per `mealId` → `{ status: 'planned'\|'variant'\|'skipped'\|'', note: string }` |
| `water` | `number` | Bicchieri d'acqua registrati (`0`–`30`) |
| `energy` | `string` | `'low'` \| `'mid'` \| `'high'` \| `''` |
| `mealsCountSnapshot` | `number` | Numero di pasti previsti in quella specifica giornata (`3`, `4`, `5`) |
| `adherenceScore` | `number` | Percentuale di aderenza pesata pre-calcolata (`0`–`100`) per query rapide del check-in |
| `planId` | `string` | Riferimento al `planId` attivo nel giorno del log |
| `updatedAt` | `timestamp` | Ultimo aggiornamento del log |

### 4. Subcollection Storico Peso
**Percorso:** `users/{uid}/weights/{YYYY-MM-DD}`  
**Vincolo chiave:** un solo documento per data (`YYYY-MM-DD`); eventuali pesate multiple nello stesso giorno richiedono conferma lato UI e sovrascrivono il documento della data corrente.

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `date` | `string` | Data ISO `'YYYY-MM-DD'` (deve coincidere con l'ID del documento) |
| `valueKg` | `number` | Peso registrato in kg (`25`–`300`) |
| `note` | `string` | Opzionale; nota breve contestuale (max 200 caratteri) |
| `updatedAt` | `timestamp` | Timestamp registrazione/aggiornamento |

### 5. Subcollection Check-in Settimanali
**Percorso:** `users/{uid}/checkins/{YYYY-Www}`  
**Vincolo chiave:** chiave settimana ISO (es. `2026-W50`). Garantisce al massimo una valutazione settimanale ed evita popup duplicati.

| Campo | Tipo | Descrizione |
| :--- | :--- | :--- |
| `weekId` | `string` | Settimana ISO `'YYYY-Www'` (deve coincidere con l'ID del documento) |
| `evaluatedAt` | `timestamp` | Timestamp della valutazione |
| `avgAdherence` | `number` | Media aderenza degli ultimi 14 giorni (`0`–`100`) |
| `weightStartKg` | `number` | Peso di riferimento inizio finestra 14 giorni |
| `weightEndKg` | `number` | Peso registrato al momento del check-in |
| `weightDeltaKg` | `number` | Variazione peso rilevata (`weightEndKg - weightStartKg`) |
| `outcome` | `string` | `'low_adherence'` \| `'on_track'` \| `'stalled_propose_adjust'` |
| `proposedKcalDelta` | `number` | Variazione calorica proposta (`0`, `+150`, `-150`) |
| `decision` | `string` | `'pending'` \| `'accepted'` \| `'dismissed'` \| `'not_applicable'` |

---

## Strategia di Migrazione (`v0.3.1` / `v0.4` → `v0.5`)

La migrazione avviene **lato client in modalità *lazy* e atomica (`writeBatch`)** al primo accesso dell'utente sulla `v0.5` quando `schemaVersion < 3`:

1. Legge il documento `users/{uid}` esistente.
2. Per ogni voce dell'array `weights` (deduplicando eventuali date ripetute mantenendo il valore più recente), prepara una scrittura su `users/{uid}/weights/{YYYY-MM-DD}`.
3. Calcola i parametri vigenti e crea il primo documento in `users/{uid}/plans/{initialPlanId}` con `source: 'migration'`.
4. Aggiorna `users/{uid}` impostando `schemaVersion: 3`, `activePlanId`, il blocco `stats` iniziale ed eliminando il campo `weights` (`deleteField()`).
5. Esegue `batch.commit()` in un'unica transazione atomica.