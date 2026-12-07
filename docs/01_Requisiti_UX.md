# 01 — Requisiti di Prodotto e UX

## Visione del Prodotto

**La Mangiatoia** è una PWA mobile-first per la pianificazione nutrizionale personalizzata costruita intorno alla vita reale dell'utente.

### I 4 Pilastri del Prodotto (Stella Polare)
1. **Ti do una dieta personalizzata** valutando il tuo profilo (dati fisici, stile di vita, abitudini e vincoli alimentari).
2. **Ti dico cosa mangiare e quando** in base ai tuoi impegni reali (turni, giorni di riposo, orari spostabili liberamente).
3. **Ti do alternative valide** per ogni pasto (3 modalità di consumo + sostituzione intelligente dei singoli ingredienti con riequilibrio automatico).
4. **Ti imposto un ciclo di dieta sul calendario** (blocchi da 4 settimane con check settimanale del peso) **e la riadatto sulla base dei tuoi progressi** e della tua attività sportiva.

### Principi dell'Esperienza
- **Autorevolezza accessibile:** citare i termini tecnici essenziali (BMI, BMR, TDEE, NEAT, glicogeno, densità calorica) per dare credibilità scientifica, traducendoli subito in linguaggio chiaro e applicabile alla vita quotidiana.
- **Realismo salutistico:** permettere di registrare varianti e pasti fuori senza sensi di colpa, mantenendo un'aderenza misurabile ed evitando spinte verso obiettivi estremi non salutistici.
- **Zero attrito e retention:** micro-interazioni fluide, gamification sobria (Streak, aderenza reale, progresso lettura guide) e percorso guidato nel tempo.

---

## Roadmap Consolidata (Taglio Rilasci UX)

- **Rilasciato (`v0.1` → `v0.4`):** MVP, Wizard a 5 step con slider e validazione salutistica (`US-01`, `US-02`, `US-03`), Diario giornaliero a 3 stati con aderenza pesata e Streak (`US-04`, `US-05`, `US-06`), Educazione nel Profilo con Bottom Sheet (`US-07`), Pillole pratiche personalizzate in Strategie (`US-08`).
- **v0.5 (Sprint corrente) — Ciclo 4 settimane, Check-in settimanale & Calendario base:**
  - Introduzione del **Ciclo da 4 settimane** con check peso settimanale (`US-09`).
  - **Vista Calendario** (passato + futuro) con dichiarazione del tipo di giornata (incluso *Giorno di riposo / festivo*) e spostamento libero degli orari dei pasti (`US-10`).
  - Risoluzione casi limite su turni oltre mezzanotte (`00:00–03:00`), pesate multiple, cambio numero pasti a metà giornata e stato offline note.
- **v0.6 — Profilo evoluto & Alternative modulari:**
  - **Vincoli alimentari** nel profilo (`US-11`) e **percorso dedicato di modifica profilo motivata** separato dal check-in (`US-12`).
  - **3 formati equivalenti** su tutti i pasti (*Piatto completo*, *Piatto unico*, *Veloce / senza fornelli*) e **sostituzione intelligente del singolo ingrediente** con riequilibrio automatico delle altre grammature (`US-13`).
- **v0.7 — Motore Sport & Timing nutrienti:**
  - Dichiarazione dell'**attività sportiva** sulla singola giornata del calendario (catalogo di max 10 sport classici) con aumento calorico automatico e spostamento dei nutrienti pre/post allenamento (`US-14`).

---

## User Stories Consolidate

### Pilastro 1 — Dieta personalizzata sul profilo
- **US-01 (Profilazione guidata — Rilasciata):** Come nuovo utente, voglio ricevere un suggerimento sull'obiettivo più adatto al mio BMI e livello di attività, con motivazione semplice e peso target precompilato ma modificabile.
- **US-03 (Input fluido — Rilasciata v0.4):** Come utente mobile, voglio impostare età, altezza e peso tramite slider interattivi con pulsanti `−` / `+` e illustrazioni dedicate, completando il wizard in meno di 90 secondi.
- **US-07 (Comprensione dei numeri — Rilasciata v0.4):** Come utente, voglio toccare qualsiasi metrica nel Profilo (`BMI`, `BMR`, `TDEE`, `Kcal Target`, `Proteine`, `Carboidrati`, `Grassi`) per aprire un Bottom Sheet che spieghi il termine tecnico e il suo impatto sul mio piano.
- **US-11 (Vincoli alimentari — Target v0.6):** Come utente con preferenze o esclusioni alimentari (es. *Onnivoro, Vegetariano, Senza lattosio, Senza glutine, No pesce*), voglio dichiararle nel profilo affinché tutti i pasti e le alternative proposte siano coerenti fin da subito.
- **US-12 (Modifica profilo motivata — Target v0.6):** Come utente a cui cambia la vita quotidiana (lavoro, turni, allenamenti, vincoli alimentari, numero di pasti o obiettivo), voglio un percorso dedicato di modifica profilo che mi chieda *cosa è cambiato* prima di aggiornare solo i parametri pertinenti, tenendo questo evento nettamente separato dal riadattamento settimanale sui progressi.

### Pilastro 2 — Cosa mangiare e quando sui tuoi impegni
- **US-02 (Flessibilità lavorativa — Rilasciata):** Come lavoratore su turni o in smart working, voglio scegliere la mia modalità settimanale e il numero di pasti sostenibili (`3`, `4` o `5`) con ridistribuzione automatica delle porzioni.
- **US-04 (Tracciamento realistico — Rilasciata):** Come utente, voglio segnare ogni pasto come `Da piano` (100%), `Variante` (50% con nota autosalvata) o `Saltato` (0%), gestendo gli imprevisti senza sensi di colpa.
- **US-05 (Recupero giorni passati — Rilasciata):** Come utente, voglio scorrere le date precedenti (`◀` / `▶`) per rivedere o completare i log mancanti.
- **US-06 (Motivazione onesta — Rilasciata):** Come utente, voglio monitorare la mia Streak di giorni consecutivi e ricevere una celebrazione solo al completamento di tutti i pasti con aderenza reale ≥ 80%.
- **US-08 (Pillole pratiche — Rilasciata v0.4):** Come utente, voglio consultare mini-guide operative in `Strategie` ordinate con badge **"Consigliata per te"** in base al mio profilo e con spunta `Letta ✓` locale.
- **US-10 (Orari liberi & Giorno di riposo — Target v0.5):** Come utente, voglio che l'app mi proponga gli orari dei pasti in base al tipo di giornata (incluso *Giorno di riposo / festivo* per chi lavora su turni), ma voglio poter spostare liberamente l'orario di ogni singolo pasto per adattarlo ai miei impegni reali.

### Pilastro 3 — Alternative valide per ogni pasto
- **US-13 (Alternative modulari & scambio ingrediente — Target v0.6):** Come utente, voglio trovare su **tutti i pasti** 3 alternative equivalenti in base a come posso mangiare (*Piatto completo*, *Piatto unico*, *Veloce / senza fornelli*), e poter toccare un singolo ingrediente chiave per sostituirlo con un'alternativa valida vedendo ricalcolare in automatico le altre grammature del pasto per restare in target di calorie e macro.

### Pilastro 4 — Ciclo sul calendario, sport e riadattamento
- **US-09 (Ciclo 4 settimane & Check-in settimanale — Target v0.5):** Come utente, voglio seguire un percorso organizzato in **cicli da 4 settimane** con un check del peso ogni settimana, così che l'app incroci l'andamento del peso e l'aderenza del diario per dirmi se stabilizzare la costanza, continuare così o applicare un micro-aggiustamento calorico (`±150 kcal`).
- **US-10b (Vista Calendario panoramica — Target v0.5):** Come utente, voglio una vista Calendario che mi mostri a colpo d'occhio i giorni passati (aderenza/storico) e i prossimi giorni del ciclo (tappe di pesata/check-in), permettendomi di dichiarare in anticipo il tipo di giornata (turno di lavoro / festivo / riposo).
- **US-14 (Sport & Timing nutrienti — Target v0.7):** Come utente che fa attività fisica, voglio dichiarare nella singola giornata del calendario se faccio sport scegliendo da un catalogo essenziale di max 10 sport classici (*Palestra, Corsa, Nuoto, Calcio, Tennis, Ciclismo, Basket, Padel, Camminata veloce, Crossfit/HIIT*), così che l'app aumenti in automatico il fabbisogno giornaliero e sposti i nutrienti prima dell'allenamento (performance) e dopo (recupero).

---

## Flussi Utente Principali

### Flusso A — Primo Accesso & Onboarding
1. **Auth:** accesso tramite Email/Password o Google.
2. **Wizard (5 Step):**
   - **Step 1:** Dati fisici (nome, sesso biologico, età, altezza, peso con slider + `−` / `+`).
   - **Step 2:** Stile di vita (livello attività lavorativa `NEAT` + allenamenti settimanali).
   - **Step 3:** Abitudini critiche attuali + numero di pasti sostenibili (`3` / `4` / `5`) + **vincoli alimentari** *(v0.6)*.
   - **Step 4:** Suggerimento automatico obiettivo (badge `Consigliato` basato su BMI/attività) + peso target con validazione inline salutistica.
   - **Step 5:** Organizzazione settimana (`Fisso` / `Smart` / `Turni personalizzabili` + *Riposo/Festivo*).
3. **Reveal & Avvio Ciclo:** calcolo piano → contatori animati + coriandoli → avvio automatico del **Ciclo 1 (4 settimane)** e ingresso nella vista `Oggi`.

### Flusso B — Percorso Dedicato di Modifica Profilo *(Target v0.6)*
1. Ingresso dalla scheda `Profilo` tramite azione dedicata *"È cambiato qualcosa?"*.
2. Selezione della motivazione contestualizzata:
   - *È cambiato il mio lavoro o i miei orari/turni*
   - *Ho cambiato ritmo di allenamento*
   - *Sono cambiati i miei vincoli o preferenze alimentari*
   - *Voglio cambiare il numero di pasti sostenibili*
   - *Voglio rivedere il mio obiettivo*
3. Modifica guidata dei soli campi pertinenti → ricalcolo piano → salvataggio della motivazione nello storico piani (distinto dai check-in settimanali).

### Flusso C — Routine Quotidiana & Alternative
1. Dichiarazione o conferma del **tipo di giornata** (turno / standard / riposo-festivo) e dell'eventuale **sport del giorno** *(v0.7)*.
2. Consultazione dei pasti ordinati sugli orari proposti (con possibilità di spostare liberamente l'orario del singolo pasto).
3. Scelta del formato equivalente (*Piatto completo* / *Piatto unico* / *Veloce senza fornelli*) ed eventuale **scambio singolo ingrediente** con ricalcolo automatico delle altre grammature *(v0.6)*.
4. Registrazione stato pasto (`Da piano`, `Variante` + nota autosalvata, `Saltato`) e tracker rapidi (Acqua, Energia).

### Flusso D — Calendario, Ciclo 4 Settimane & Check-in Settimanale *(Target v0.5)*
1. **Vista Calendario:** panoramica mensile/settimanale del ciclo di 4 settimane con stato dei giorni passati, giorni futuri pianificati (tipo giornata / sport) e tappe di check-in settimanale.
2. **Check-in Settimanale (ogni 7 giorni):** inserimento pesata nella tab `Peso` (o dal promemoria del ciclo) e valutazione combinata sugli ultimi 14 giorni:
   - **Aderenza media < 70%:** nessuna modifica calorica; invito a stabilizzare la regolarità.
   - **Aderenza media ≥ 70% e trend in linea:** conferma del piano attuale.
   - **Aderenza media ≥ 70% e peso fermo da 2+ settimane:** proposta di micro-aggiustamento (`+150 kcal` in aumento peso / `-150 kcal` in dimagrimento).
3. **Chiusura Ciclo (fine Settimana 4):** riepilogo del ciclo concluso e avvio del ciclo successivo (mantenendo o ricalibrando l'obiettivo).

---

## Casi Limite (Edge Cases) & Regole UX

| Area | Caso Limite | Gestione Prevista |
| :--- | :--- | :--- |
| **Obiettivo** | Incoerenza obiettivo vs peso target | Validazione inline allo Step 4 con avviso chiaro e correzione rapida. |
| **Approccio Salutistico** | BMI fuori fascia salutistica (`> 35` o `< 18,5`) | Calcolo informativo mantenuto, nessun incentivo a estremi; invito al consulto medico se `> 35` o `< 16,5`. |
| **Turni** *(v0.5)* | Turno serale oltre mezzanotte (`00:00–03:00`) | Finestra logica o banner discreto per completare la giornata appena conclusa senza saltare al giorno nuovo. |
| **Offline** *(v0.5)* | Perdita rete durante digitazione nota `Variante` | Persistenza locale Firestore + stato discreto (`Salvataggio...` / `Salvato` / `In attesa di rete`). |
| **Ricalcolo** *(v0.5)* | Cambio numero pasti a metà giornata | Snapshot del numero pasti nel `dailyLog` giornaliero per non corrompere l'aderenza storica. |
| **Peso** *(v0.5)* | Pesate multiple nella stessa data | Richiesta di conferma prima di sovrascrivere la pesata odierna; check-in basato su finestre ≥ 7–14 giorni. |
| **Sostituzioni** *(v0.6)* | Sostituzione ingrediente ad alta differenza macro (es. Pollo → Salmone o Legumi) | Riequilibrio automatico dei grassi/carboidrati di contorno del pasto con avviso se uno slot scende a `0 g`. |
| **Sport** *(v0.7)* | Allenamento a ridosso di un pasto o tardi la sera | Finestra di timing pre/post allenamento adattata agli orari reali del giorno senza creare pasti notturni irrealistici. |

---

## Backlog Futuro (`v1.0+`)

- **Notifiche / Promemoria pasti:** notifiche push locali o Web Push agganciate agli orari personalizzati dei pasti e al giorno di check-in settimanale.
- **Integrazione Calendario Smartphone:** sincronizzazione/esportazione (`.ics` o Google Calendar) del ciclo di dieta, dei turni e dei giorni di sport/check-in.
- **Gamification Evoluta (Compagni & Collezionabili stile Tamagotchi/Pokémon):** scelta di una creatura *starter* nell'onboarding, sistema di EXP e livellamento alimentato dalle azioni quotidiane ed educative, con evoluzioni e sblocco di nuove creature senza meccaniche punitive o legate al peso.
- **Lista della spesa automatica settimanale.**
- **Integrazione AI ibrida** (Cloudflare Worker + rigenerazione pasto rispettando i macro).
- **Grafico andamento peso** (Chart.js con media mobile settimanale).