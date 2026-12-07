# 01 — Requisiti di Prodotto e UX

## Visione del Prodotto

**La Mangiatoia** è una PWA mobile-first per la pianificazione nutrizionale personalizzata. Non si limita a fornire una tabella fissa, ma adatta fabbisogno calorico, macro, numero di pasti e orari allo stile di vita reale dell'utente (lavoro sedentario o attivo, smart working, turni a rotazione).

Pilastri dell'esperienza:
1. **Accessibilità:** guidare anche chi non conosce termini tecnici (BMR, TDEE, bulk/cut) con suggerimenti chiari.
2. **Realismo:** permettere di registrare varianti e pasti fuori senza sensi di colpa, mantenendo un'aderenza misurabile.
3. **Retention:** micro-interazioni fluide, gamification sobria (Streak, aderenza reale) e pillole educative contestuali.

---

## User Stories Consolidate

### Onboarding & Profilazione
- **US-01 (Profilazione guidata):** Come nuovo utente, voglio ricevere un suggerimento sull'obiettivo più adatto al mio BMI e livello di attività, con motivazione semplice e peso target precompilato ma modificabile.
- **US-02 (Flessibilità lavorativa):** Come lavoratore su turni o in smart working, voglio impostare i miei orari reali e scegliere tra 3, 4 o 5 pasti al giorno con ridistribuzione automatica delle porzioni.
- **US-03 (Input fluido — Target Sprint 3):** Come utente mobile, voglio impostare età, altezza e peso tramite slider interattivi con feedback immediato, completando il wizard in meno di 90 secondi.

### Diario Giornaliero & Gamification
- **US-04 (Tracciamento realistico):** Come utente, voglio segnare ogni pasto come `Da piano`, `Variante` (con nota libera autosalvata) o `Saltato`, ottenendo una percentuale di aderenza reale pesata (`100% / 50% / 0%`).
- **US-05 (Recupero giorni passati):** Come utente, voglio scorrere le date precedenti (`◀` / `▶`) per rivedere o completare i log mancanti.
- **US-06 (Motivazione onesta):** Come utente, voglio monitorare la mia Streak di giorni consecutivi e ricevere una celebrazione solo al completamento di tutti i pasti con aderenza reale ≥ 80%.

### Educazione & Adattamento (Target Sprint 3)
- **US-07 (Comprensione dei numeri):** Come utente, voglio toccare qualsiasi metrica nel Profilo (BMI, BMR, TDEE, NEAT, macro) per aprire un Bottom Sheet con una spiegazione semplice.
- **US-08 (Pillole pratiche):** Come utente, voglio leggere brevi guide operative nella sezione Strategie (gestione turni, fast food/cene fuori, sostituzioni, pesata corretta).
- **US-09 (Check-in settimanale):** Come utente, voglio che l'app incroci l'andamento del peso delle ultime 2 settimane con l'aderenza del diario per consigliarmi se stabilizzare la costanza, proseguire così o applicare un micro-aggiustamento calorico.

---

## Flussi Utente Principali

### Flusso A — Primo Accesso & Onboarding
1. **Auth:** accesso tramite Email/Password o Google.
2. **Verifica profilo:** se assente o `schemaVersion` non aggiornata, apertura automatica del Wizard.
3. **Wizard (5 Step):**
   - Step 1: Dati fisici (nome, sesso biologico, età, altezza, peso).
   - Step 2: Stile di vita (livello attività lavorativa NEAT + allenamenti settimanali).
   - Step 3: Abitudini critiche attuali (chip multipli) + numero di pasti sostenibili (3 / 4 / 5).
   - Step 4: Suggerimento automatico obiettivo (badge `Consigliato` basato su BMI/attività) + peso target.
   - Step 5: Organizzazione settimana (Fisso / Smart / Turni personalizzabili) + flag gestione Pasti fuori/Fast Food.
4. **Reveal:** breve loader di calcolo → contatori animati (Kcal target, BMI, TDEE, Proteine) + coriandoli → ingresso nella vista `Oggi`.

### Flusso B — Routine Quotidiana
1. Selezione turno del giorno in header (solo se modalità Turni attiva).
2. Consultazione del pasto e scelta tra le alternative equivalenti (es. Dolce/Yogurt/Salata, Pasta/Piadina/Freddo, Fast Food).
3. Registrazione stato pasto (`Da piano`, `Variante` + nota autosalvata, `Saltato`).
4. Aggiornamento tracker rapidi (Acqua e Energia/Fame).
5. Ricalcolo immediato di aderenza pesata e Streak.

### Flusso C — Check-in Settimanale (Target Sprint 3)
1. Inserimento pesata settimanale nella tab `Peso`.
2. Valutazione combinata (ultimi 14 giorni):
   - **Aderenza media < 70%:** nessuna modifica calorica; invito a stabilizzare la regolarità.
   - **Aderenza media ≥ 70% e trend in linea:** conferma del piano attuale.
   - **Aderenza media ≥ 70% e peso fermo da 2+ settimane:** proposta di micro-aggiustamento (es. `+150 kcal` in aumento peso / `-150 kcal` in dimagrimento).

---

## Casi Limite (Edge Cases) & Regole UX

| Area | Caso Limite | Gestione Prevista |
| :--- | :--- | :--- |
| **Turni** | Turno serale oltre mezzanotte (`00:00–03:00`) | Finestra logica o banner discreto per completare la giornata di ieri senza saltare al giorno nuovo. |
| **Obiettivo** | Incoerenza obiettivo vs peso target (es. *Prendere peso* con target < peso attuale) | Validazione inline allo Step 4 con azione rapida per correggere obiettivo o target. |
| **Valori estremi** | BMI `< 16,5` o `> 35` | Mantenere il calcolo ma mostrare un disclaimer chiaro che invita al confronto con un professionista sanitario. |
| **Offline** | Perdita rete durante digitazione nota `Variante` | Persistenza locale Firestore + stato discreto (`Salvataggio...` / `Salvato` / `In attesa di rete`). |
| **Ricalcolo** | Cambio numero pasti a metà giornata | Snapshot del numero pasti nel `dailyLog` giornaliero per non corrompere l'aderenza storica. |
| **Peso** | Pesate multiple nella stessa data | Richiesta di sovrascrittura della pesata odierna; check-in basato solo su intervalli ≥ 7–14 giorni. |
