# 03 — Regole di Sicurezza e Accesso Dati

## Principi di Sicurezza

1. **Isolamento Multi-Tenant Rigoroso:** ogni utente autenticato può leggere e scrivere **esclusivamente** il proprio albero `users/{uid}` e le relative subcollection.
2. **Default Deny:** qualsiasi percorso non esplicitamente autorizzato è bloccato sia in lettura sia in scrittura.
3. **Zero Accesso Anonimo:** tutte le operazioni richiedono `request.auth != null`.
4. **Validazione Strutturale & Immutabilità Storica:**
   - I valori numerici fisiologici, gli enum di dominio (`dayType`, `sport`, `source`) e i formati delle chiavi (`YYYY-MM-DD`, `YYYY-Www`) sono validati direttamente lato server nelle Security Rules.
   - I piani nutrizionali (`plans`) sono **append-only** (nessuna modifica o cancellazione dopo la creazione).
   - I check-in settimanali (`checkins`) sono **blindati** dopo la creazione: è consentita esclusivamente la transizione di stato del campo `decision` da `'pending'` a `'accepted'` o `'dismissed'`.
5. **Repository Pubblico Sicuro:**
   - Nei file di documentazione e nel codice non devono mai comparire chiavi private di backend, service account, token, email personali o UID reali.
   - Le credenziali client Firebase (`firebaseConfig`) sono per architettura pubbliche lato browser; la protezione effettiva dei dati è garantita esclusivamente dalle **Firestore Security Rules** e dalla whitelist dei **Domini Autorizzati** in Firebase Authentication.
6. **Igiene Persistenza Locale (`v0.4` / `v0.5+`):**
   - Lo stato locale delle guide (`localStorage`) contiene solo identificativi non sanitari isolati per `uid`.
   - Con la cache offline di Firestore (`v0.5`), su dispositivi condivisi l'utente deve sempre eseguire il **Logout** esplicito dall'app.

---

## Matrice dei Permessi

| Percorso Firestore | Lettura (`read`) | Creazione (`create`) | Aggiornamento (`update`) | Eliminazione (`delete`) |
| :--- | :--- | :--- | :--- | :--- |
| `users/{uid}` | Solo proprietario (`auth.uid == uid`) | Solo proprietario + validazione campi/range/ciclo | Solo proprietario + validazione campi/range/ciclo | **Negata** (`false`) |
| `users/{uid}/dailyLogs/{dateKey}` | Solo proprietario | Solo proprietario + `YYYY-MM-DD` + validazione log/calendario/sport | Solo proprietario + `YYYY-MM-DD` + validazione log/calendario/sport | Solo proprietario |
| `users/{uid}/weights/{dateKey}` *(v0.5)* | Solo proprietario | Solo proprietario + `date == dateKey` + range peso | Solo proprietario + `date == dateKey` + range peso | Solo proprietario |
| `users/{uid}/plans/{planId}` *(v0.5)* | Solo proprietario | Solo proprietario + validazione piano | **Negata** (storico immutabile) | **Negata** (storico immutabile) |
| `users/{uid}/checkins/{weekId}` *(v0.5)* | Solo proprietario | Solo proprietario + `YYYY-Www` + validazione | **Blindata:** solo `decision` (`pending` → `accepted`\|`dismissed`) | **Negata** (storico immutabile) |
| Qualsiasi altro percorso | **Negata** | **Negata** | **Negata** | **Negata** |

---

## File `firestore.rules` Allineato

Regole pronte per essere copiate nella console Firebase (**Firestore Database → Regole**). Sono 100% retrocompatibili con `v0.4` (`schemaVersion: 2`) e pronte per tutte le subcollection e i campi di `v0.5`, `v0.6` e `v0.7` (`schemaVersion: 3`):

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isOwner(uid) {
      return request.auth != null && request.auth.uid == uid;
    }

    function isValidDateKey(key) {
      return key.matches('^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
    }

    function isValidWeekKey(key) {
      return key.matches('^[0-9]{4}-W(0[1-9]|[1-4][0-9]|5[0-3])$');
    }

    function isValidTime(val) {
      return val is string && val.matches('^([01][0-9]|2[0-3]):[0-5][0-9]$');
    }

    function isValidUserProfile(data) {
      return data.name is string && data.name.size() >= 1 && data.name.size() <= 60
        && data.sex in ['F', 'M']
        && data.age is number && data.age >= 14 && data.age <= 100
        && data.height is number && data.height >= 120 && data.height <= 230
        && data.startWeight is number && data.startWeight >= 25 && data.startWeight <= 300
        && data.targetWeight is number && data.targetWeight >= 25 && data.targetWeight <= 300
        && data.mealsCount in [3, 4, 5]
        && data.goal in ['bulk', 'maintain', 'recomp', 'cut']
        && data.schemaVersion in [2, 3]
        && (!('includeFastFood' in data) || data.includeFastFood is bool)
        && (!('dietaryConstraints' in data) || (data.dietaryConstraints is list && data.dietaryConstraints.size() <= 10))
        && (!('currentCycle' in data) || (
          data.currentCycle is map
          && data.currentCycle.cycleNumber is number && data.currentCycle.cycleNumber >= 1
          && isValidDateKey(data.currentCycle.startDate)
          && isValidDateKey(data.currentCycle.endDate)
        ));
    }

    function isValidDailyLog(data) {
      return (!('water' in data) || (data.water is number && data.water >= 0 && data.water <= 30))
        && (!('energy' in data) || data.energy in ['', 'low', 'mid', 'high'])
        && (!('mealsCountSnapshot' in data) || data.mealsCountSnapshot in [3, 4, 5])
        && (!('adherenceScore' in data) || (data.adherenceScore is number && data.adherenceScore >= 0 && data.adherenceScore <= 100))
        && (!('dayType' in data) || data.dayType in ['standard', 'smart', 'mattina', 'pomeriggio', 'sera', 'rest'])
        && (!('sport' in data) || (
          data.sport is map
          && data.sport.type in ['palestra', 'corsa', 'nuoto', 'calcio', 'tennis', 'ciclismo', 'basket', 'padel', 'camminata', 'hiit']
          && isValidTime(data.sport.time)
          && data.sport.durationMin is number && data.sport.durationMin >= 10 && data.sport.durationMin <= 360
        ));
    }

    function isValidWeight(dateKey, data) {
      return data.date == dateKey
        && data.valueKg is number && data.valueKg >= 25 && data.valueKg <= 300
        && (!('note' in data) || (data.note is string && data.note.size() <= 200));
    }

    function isValidPlan(data) {
      return data.source in ['wizard', 'checkin_adjust', 'profile_change', 'migration']
        && data.goal in ['bulk', 'maintain', 'recomp', 'cut']
        && data.mealsCount in [3, 4, 5]
        && data.baseTargetKcal is number && data.baseTargetKcal >= 900 && data.baseTargetKcal <= 6000
        && data.kcalAdjustment is number && data.kcalAdjustment >= -1000 && data.kcalAdjustment <= 1000
        && data.effectiveTargetKcal is number && data.effectiveTargetKcal >= 900 && data.effectiveTargetKcal <= 6000
        && (!('cycleNumber' in data) || (data.cycleNumber is number && data.cycleNumber >= 1));
    }

    function isValidCheckinCreate(weekId, data) {
      return data.weekId == weekId
        && data.avgAdherence is number && data.avgAdherence >= 0 && data.avgAdherence <= 100
        && data.weightStartKg is number && data.weightStartKg >= 25 && data.weightStartKg <= 300
        && data.weightEndKg is number && data.weightEndKg >= 25 && data.weightEndKg <= 300
        && data.weightDeltaKg is number
        && data.outcome in ['low_adherence', 'on_track', 'stalled_propose_adjust']
        && data.proposedKcalDelta is number && data.proposedKcalDelta in [0, 150, -150]
        && data.decision in ['pending', 'accepted', 'dismissed', 'not_applicable']
        && (!('cycleNumber' in data) || (data.cycleNumber is number && data.cycleNumber >= 1))
        && (!('cycleWeekIndex' in data) || data.cycleWeekIndex in [1, 2, 3, 4]);
    }

    function isValidCheckinUpdate(oldData, newData) {
      return newData.diff(oldData).affectedKeys().hasOnly(['decision'])
        && oldData.decision == 'pending'
        && newData.decision in ['accepted', 'dismissed'];
    }

    match /users/{uid} {
      allow read: if isOwner(uid);
      allow create, update: if isOwner(uid) && isValidUserProfile(request.resource.data);
      allow delete: if false;

      // Diario & pianificazione calendario (v0.4 / v0.5 / v0.6 / v0.7)
      match /dailyLogs/{dateKey} {
        allow read, delete: if isOwner(uid);
        allow create, update: if isOwner(uid)
          && isValidDateKey(dateKey)
          && isValidDailyLog(request.resource.data);
      }

      // Storico peso giornaliero (v0.5)
      match /weights/{dateKey} {
        allow read, delete: if isOwner(uid) && isValidDateKey(dateKey);
        allow create, update: if isOwner(uid)
          && isValidDateKey(dateKey)
          && isValidWeight(dateKey, request.resource.data);
      }

      // Storico piani nutrizionali append-only (v0.5+)
      match /plans/{planId} {
        allow read: if isOwner(uid);
        allow create: if isOwner(uid) && isValidPlan(request.resource.data);
        allow update, delete: if false;
      }

      // Check-in settimanali blindati (v0.5)
      match /checkins/{weekId} {
        allow read: if isOwner(uid);
        allow create: if isOwner(uid)
          && isValidWeekKey(weekId)
          && isValidCheckinCreate(weekId, request.resource.data);
        allow update: if isOwner(uid)
          && isValidWeekKey(weekId)
          && isValidCheckinUpdate(resource.data, request.resource.data);
        allow delete: if false;
      }
    }

    // Default Deny su qualsiasi altro percorso
    match /{document=**} {
      allow read, write: if false;
    }
  }
}