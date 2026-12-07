# 03 — Regole di Sicurezza e Accesso Dati

## Principi di Sicurezza

1. **Isolamento Multi-Tenant Rigoroso:** ogni utente autenticato può leggere e scrivere **esclusivamente** il proprio albero `users/{uid}` e le relative subcollection.
2. **Default Deny:** qualsiasi percorso non esplicitamente autorizzato è bloccato sia in lettura sia in scrittura.
3. **Zero Accesso Anonimo:** tutte le operazioni richiedono `request.auth != null`.
4. **Repository Pubblico Sicuro:**
   - Nei file di documentazione e nel codice non devono mai comparire chiavi private di backend, service account, token, email personali o UID reali.
   - Le credenziali client Firebase (`firebaseConfig`) sono per architettura pubbliche lato browser; la protezione effettiva dei dati è garantita esclusivamente dalle **Firestore Security Rules** e dalla whitelist dei **Domini Autorizzati** in Firebase Authentication.

---

## Matrice dei Permessi

| Percorso Firestore | Lettura (`read`) | Creazione / Aggiornamento (`create`, `update`) | Eliminazione (`delete`) |
| :--- | :--- | :--- | :--- |
| `users/{uid}` | Solo proprietario (`auth.uid == uid`) | Solo proprietario (`auth.uid == uid`) | Negata lato client (o solo proprietario) |
| `users/{uid}/dailyLogs/{dateKey}` | Solo proprietario (`auth.uid == uid`) | Solo proprietario (`auth.uid == uid`) + validazione base | Solo proprietario (`auth.uid == uid`) |
| `users/{uid}/weights/{dateKey}` *(To-Be)* | Solo proprietario (`auth.uid == uid`) | Solo proprietario (`auth.uid == uid`) | Solo proprietario (`auth.uid == uid`) |
| `users/{uid}/plans/{planId}` *(To-Be)* | Solo proprietario (`auth.uid == uid`) | Solo proprietario (`auth.uid == uid`) | Negata (storico immutabile) |
| `users/{uid}/checkins/{weekId}` *(To-Be)* | Solo proprietario (`auth.uid == uid`) | Solo proprietario (`auth.uid == uid`) | Negata (storico immutabile) |
| Qualsiasi altro percorso | **Negata** | **Negata** | **Negata** |

---

## File `firestore.rules` Allineato

Regole pronte per essere copiate nella console Firebase (Firestore Database → Regole), compatibili con la `v0.3.1` attuale e predisposte per le subcollection dello Sprint 3:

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

    match /users/{uid} {
      allow read, create, update: if isOwner(uid);
      allow delete: if false;

      // Diario giornaliero (v0.3.1)
      match /dailyLogs/{dateKey} {
        allow read, delete: if isOwner(uid);
        allow create, update: if isOwner(uid)
          && isValidDateKey(dateKey)
          && (!('water' in request.resource.data) || (request.resource.data.water is number && request.resource.data.water >= 0 && request.resource.data.water <= 30));
      }

      // Predisposizione Sprint 3 / v1.0
      match /weights/{dateKey} {
        allow read, create, update, delete: if isOwner(uid) && isValidDateKey(dateKey);
      }

      match /plans/{planId} {
        allow read, create, update: if isOwner(uid);
        allow delete: if false;
      }

      match /checkins/{weekId} {
        allow read, create, update: if isOwner(uid);
        allow delete: if false;
      }
    }

    // Blocca tutto il resto per default
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
