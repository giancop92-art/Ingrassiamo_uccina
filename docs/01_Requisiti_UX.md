# 01 — Requisiti di Prodotto e UX

## Visione del Prodotto

**La Mangiatoia** è una PWA mobile-first per la pianificazione nutrizionale personalizzata. Non si limita a fornire una tabella fissa, ma adatta fabbisogno calorico, macro, numero di pasti e orari allo stile di vita reale dell'utente (lavoro sedentario o attivo, smart working, turni a rotazione).

Pilastri dell'esperienza:
1. **Autorevolezza accessibile:** citare i termini tecnici essenziali (BMI, BMR, TDEE, NEAT, glicogeno, densità calorica) per dare credibilità scientifica, traducendoli subito in linguaggio chiaro e applicabile alla vita quotidiana.
2. **Realismo salutistico:** permettere di registrare varianti e pasti fuori senza sensi di colpa, mantenendo un'aderenza misurabile ed evitando spinte verso obiettivi estremi non salutistici.
3. **Retention:** micro-interazioni fluide, gamification sobria (Streak, aderenza reale, progresso lettura guide) e pillole educative personalizzate.

---

## Roadmap & Taglio Rilasci UX

- **Sprint 3A (`v0.4` — Esperienza, Educazione & Wizard Evoluto):** rilascio focalizzato sul miglioramento dell'onboarding e dell'educazione utente (zero modifiche allo schema database):
  - **US-07:** Bottom Sheet esplicativi sulle metriche del Profilo.
  - **US-08:** Pillole pratiche personalizzate nella sezione `Strategie` con tracciamento lettura locale.
  - **US-03:** Restyling front-end del Wizard con slider + pulsanti di regolazione fine, illustrazioni SVG e validazione salutistica allo Step 4.
- **Sprint 3B (`v0.5` — Adattamento & Debito UX sui Dati):** Check-in settimanale dinamico (**US-09**) e gestione incremental-step dei casi limite legati ai log storici e al peso.

---

## User Stories Consolidate

### Onboarding & Profilazione
- **US-01 (Profilazione guidata):** Come nuovo utente, voglio ricevere un suggerimento sull'obiettivo più adatto al mio BMI e livello di attività, con motivazione semplice e peso target precompilato ma modificabile.
- **US-02 (Flessibilità lavorativa):** Come lavoratore su turni o in smart working, voglio impostare i miei orari reali e scegliere tra 3, 4 o 5 pasti al giorno con ridistribuzione automatica delle porzioni.
- **US-03 (Input fluido — Target v0.4):** Come utente mobile, voglio impostare età, altezza e peso tramite slider interattivi affiancati da pulsanti `−` / `+` per la regolazione fine e illustrazioni dedicate per step, completando il wizard in meno di 90 secondi.

### Diario Giornaliero & Gamification
- **US-04 (Tracciamento realistico):** Come utente, voglio segnare ogni pasto come `Da piano`, `Variante` (con nota libera autosalvata) o `Saltato`, ottenendo una percentuale di aderenza reale pesata (`100% / 50% / 0%`).
- **US-05 (Recupero giorni passati):** Come utente, voglio scorrere le date precedenti (`◀` / `▶`) per rivedere o completare i log mancanti.
- **US-06 (Motivazione onesta):** Come utente, voglio monitorare la mia Streak di giorni consecutivi e ricevere una celebrazione solo al completamento di tutti i pasti con aderenza reale ≥ 80%.

### Educazione & Adattamento
- **US-07 (Comprensione dei numeri — Target v0.4):** Come utente, voglio toccare qualsiasi metrica nel Profilo (`BMI`, `BMR`, `TDEE`, `Kcal Target`, `Proteine`, `Carboidrati`, `Grassi`) per aprire un Bottom Sheet che spieghi il termine tecnico reale, lo traduca in parole semplici e mostri come incide sul mio piano specifico (es. `NEAT` lavorativo, allenamenti, obiettivo).
- **US-08 (Pillole pratiche — Target v0.4):** Come utente, voglio consultare mini-guide operative nella sezione `Strategie` (pesata corretta e ritenzione idrica, sostituzioni equivalenti, gestione turni, pasti fuori/fast food, pesi a crudo/porzioni a occhio, regola dell'80/20), ordinate con badge **"Consigliata per te"** in base al mio profilo e dotate di spunta `Letta ✓` locale.
- **US-09 (Check-in settimanale — Target v0.5):** Come utente, voglio che l'app incroci l'andamento del peso delle ultime 2 settimane con l'aderenza del diario per consigliarmi se stabilizzare la costanza, proseguire così o applicare un micro-aggiustamento calorico.

---

## Flussi Utente Principali

### Flusso A — Primo Accesso & Onboarding
1. **Auth:** accesso tramite Email/Password o Google.
2. **Verifica profilo:** se assente o `schemaVersion` non aggiornata, apertura automatica del Wizard.
3. **Wizard (5 Step):**
   - **Step 1:** Dati fisici (nome, sesso biologico, età, altezza, peso con slider interattivi e pulsanti `−` / `+`).
   - **Step 2:** Stile di vita (livello attività lavorativa `NEAT` + allenamenti settimanali).
   - **Step 3:** Abitudini critiche attuali (chip multipli, incluso pasto fuori/fast food) + numero di pasti sostenibili (`3` / `4` / `5`).
   - **Step 4:** Suggerimento automatico obiettivo (badge `Consigliato` basato su BMI/attività) + peso target con validazione inline salutistica.
   - **Step 5:** Organizzazione settimana (`Fisso` / `Smart` / `Turni personalizzabili`).
4. **Reveal:** breve loader di calcolo → contatori animati (`Kcal target`, `BMI`, `TDEE`, `Proteine`) + coriandoli → ingresso nella vista `Oggi`.

### Flusso B — Routine Quotidiana
1. Selezione turno del giorno in header (solo se modalità Turni attiva).
2. Consultazione del pasto e scelta tra le alternative equivalenti (es. Dolce/Yogurt/Salata, Pasta/Piadina/Freddo, Pasto fuori).
3. Registrazione stato pasto (`Da piano`, `Variante` + nota autosalvata, `Saltato`).
4. Aggiornamento tracker rapidi (Acqua e Energia/Fame).
5. Ricalcolo immediato di aderenza pesata e Streak.

### Flusso C — Consultazione Educativa (Target v0.4)
1. **Nel Profilo:** tap su una metrica (`ⓘ`) → apertura Bottom Sheet a 4 micro-blocchi (*Termine tecnico + valore reale*, *Spiegazione semplice*, *Impatto sul tuo piano*, *A cosa ti serve*).
2. **In Strategie:** visualizzazione delle guide con in cima le pillole contrassegnate **"Consigliata per te"** (coerenti con turni e abitudini selezionate) + indicatore di lettura (`X / 6 guide lette`).

### Flusso D — Check-in Settimanale (Target v0.5)
1. Inserimento pesata settimanale nella tab `Peso`.
2. Valutazione combinata (ultimi 14 giorni):
   - **Aderenza media < 70%:** nessuna modifica calorica; invito a stabilizzare la regolarità.
   - **Aderenza media ≥ 70% e trend in linea:** conferma del piano attuale.
   - **Aderenza media ≥ 70% e peso fermo da 2+ settimane:** proposta di micro-aggiustamento (es. `+150 kcal` in aumento peso / `-150 kcal` in dimagrimento).

---

## Casi Limite (Edge Cases) & Regole UX

| Area | Caso Limite | Gestione Prevista |
| :--- | :--- | :--- |
| **Obiettivo** | Incoerenza obiettivo vs peso target (es. *Prendere peso* con target < peso attuale, o *Dimagrire* con target > peso attuale) | Validazione inline allo Step 4 con avviso chiaro e azione rapida per allineare l'obiettivo o correggere il peso target. |
| **Approccio Salutistico** | BMI fuori fascia salutistica (`> 35` oppure `< 18,5` / target sottopeso) | Calcolo mantenuto a scopo informativo, ma nessun incentivo verso estremi: invito gentile a rivolgersi a un professionista sanitario per `BMI > 35` o sottopeso marcato (`< 16,5`), e orientamento al recupero energia/peso forma se `BMI < 18,5`. |
| **Turni** *(v0.5)* | Turno serale oltre mezzanotte (`00:00–03:00`) | Finestra logica o banner discreto per completare la giornata di ieri senza saltare al giorno nuovo. |
| **Offline** *(v0.5)* | Perdita rete durante digitazione nota `Variante` | Persistenza locale Firestore + stato discreto (`Salvataggio...` / `Salvato` / `In attesa di rete`). |
| **Ricalcolo** *(v0.5)* | Cambio numero pasti a metà giornata | Snapshot del numero pasti nel `dailyLog` giornaliero per non corrompere l'aderenza storica. |
| **Peso** *(v0.5)* | Pesate multiple nella stessa data | Richiesta di sovrascrittura della pesata odierna; check-in basato solo su intervalli ≥ 7–14 giorni. |

---

## Backlog Futuro (`v1.0+`)

- **Gamification Evoluta (Compagni & Collezionabili stile Tamagotchi/Pokémon):** scelta di una creatura *starter* nell'onboarding, sistema di EXP e livellamento alimentato dalle azioni quotidiane ed educative (aderenza pasti, acqua, pesate, lettura pillole), con evoluzioni e sblocco di nuove creature senza meccaniche punitive o legate al peso.
- **Lista della spesa automatica settimanale.**
- **Editor piano personale** (modifica/sostituzione singoli alimenti su Firestore).
- **Integrazione AI ibrida** (Cloudflare Worker + rigenerazione pasto rispettando i macro).
- **Grafico andamento peso** (Chart.js con media mobile settimanale).