import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  initializeFirestore,
  persistentLocalCache,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  getDocs,
  query,
  orderBy,
  limit,
  writeBatch,
  deleteField,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ================= CONFIGURAZIONE FIREBASE =================
const firebaseConfig = {
  apiKey: "AIzaSyCgNMnl1P9hT-R7oU1M9DWT6QTTFV9d8Bo",
  authDomain: "la-mangiatoia.firebaseapp.com",
  projectId: "la-mangiatoia",
  storageBucket: "la-mangiatoia.firebasestorage.app",
  messagingSenderId: "145986100247",
  appId: "1:145986100247:web:dc72f5696442e6cf5e5052"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache()
});
const googleProvider = new GoogleAuthProvider();

// ================= STATO GLOBALE =================
let currentUser = null;
let userProfile = null;
let activePlan = null;
let selectedDateKey = getTodayKey();
let currentDayLog = null;
let activeDaysSet = new Set();
let weightsList = [];
let latestCheckin = null;
let selectedCalendarDate = getTodayKey();
let pendingOverwriteWeight = null;
let isRegisterMode = false;
let wizardStep = 1;
let selectedHabits = new Set();
let wizardMealsCount = 5;
let noteSaveTimers = {};
let dismissMidnightBanner = false;

// ================= COSTANTI EDUCATIVE & CATALOGO GUIDE =================
const WIZARD_META = {
  1: {
    title: "Conosciamoci",
    sub: "Partiamo dai tuoi dati fisici per stimare il tuo metabolismo basale.",
    svg: `<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="36" fill="#CCFBF1"/><circle cx="40" cy="30" r="12" fill="#0F766E"/><path d="M20 62c0-11 9-18 20-18s20 7 20 18" fill="#115E59"/></svg>`
  },
  2: {
    title: "Il tuo ritmo quotidiano",
    sub: "Lavoro e movimento incidono molto sul tuo dispendio energetico (NEAT).",
    svg: `<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="36" fill="#FEF3C7"/><path d="M26 52l10-16 8 10 10-18" stroke="#D97706" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="54" cy="28" r="4" fill="#D97706"/></svg>`
  },
  3: {
    title: "Abitudini e pasti",
    sub: "Costruiamo un piano sostenibile partendo da come mangi oggi.",
    svg: `<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="36" fill="#D1FAE5"/><circle cx="40" cy="40" r="20" fill="#fff" stroke="#059669" stroke-width="4"/><path d="M32 36h16M32 44h10" stroke="#059669" stroke-width="3.5" stroke-linecap="round"/></svg>`
  },
  4: {
    title: "Il tuo obiettivo",
    sub: "Scegli una direzione realistica, equilibrata e salutistica.",
    svg: `<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="36" fill="#DBEAFE"/><circle cx="40" cy="40" r="18" stroke="#1E40AF" stroke-width="4"/><circle cx="40" cy="40" r="8" fill="#1E40AF"/></svg>`
  },
  5: {
    title: "Orari e impegni",
    sub: "Adattiamo gli orari dei pasti alla tua settimana lavorativa.",
    svg: `<svg viewBox="0 0 80 80" fill="none"><circle cx="40" cy="40" r="36" fill="#FCE7F3"/><circle cx="40" cy="40" r="19" fill="#fff" stroke="#9D174D" stroke-width="4"/><path d="M40 30v11l7 5" stroke="#9D174D" stroke-width="3.5" stroke-linecap="round"/></svg>`
  }
};

const GUIDES_CATALOG = [
  {
    id: "scale_fluctuations",
    title: "Perché la bilancia oscilla da un giorno all'altro?",
    preview: "Glicogeno, acqua e sale possono spostare il peso di 1–2 kg in 24 ore senza che sia grasso.",
    match: () => true,
    blocks: [
      { label: "Concetto chiave", text: "Il peso corporeo non misura solo il grasso: include acqua extracellulare, glicogeno muscolare, contenuto intestinale e sale." },
      { label: "Cosa succede davvero", text: "Ogni grammo di carboidrati immagazzinato come glicogeno lega circa 3 grammi d'acqua. Dopo una pizza o un turno pesante puoi pesare +1,2 kg il mattino dopo senza aver accumulato grasso." },
      { label: "Come applicarlo subito", text: "Pesati 1 volta a settimana nelle stesse condizioni (mattino, a digiuno, dopo il bagno) e valuta il trend sulle 2–4 settimane del ciclo." }
    ]
  },
  {
    id: "shift_management",
    title: "Gestire i turni senza arrivare affamati la sera",
    preview: "Come spostare i pasti principali sul ritmo circadiano reale quando lavori su turni o fino a tardi.",
    match: (p) => p.scheduleType === "shifts" || (p.habits || []).includes("evening_hunger"),
    blocks: [
      { label: "Ritmo circadiano & orari", text: "Il corpo non guarda l'orologio da parete ma la distanza dal risveglio e dal sonno. Saltare lo spuntino pomeridiano sul turno sera porta quasi sempre ad abbuffate al rientro." },
      { label: "Strategia pratica", text: "Usa il selettore giornata in cima a 'Oggi' (o pianificalo nel Calendario) e sposta liberamente l'orario del singolo pasto quando il turno slitta." },
      { label: "Regola anti-fame notturna", text: "Se rientri dopo mezzanotte, punta su una quota proteica leggera (yogurt greco, fiocchi di latte o tacchino) evitando zuccheri semplici prima di dormire." }
    ]
  },
  {
    id: "eating_out",
    title: "Pasti fuori e Fast Food senza rovinare la settimana",
    preview: "Come gestire densità calorica e porzioni quando mangi al bar, al ristorante o al fast food.",
    match: (p) => Boolean(p.includeFastFood) || (p.habits || []).includes("fastfood"),
    blocks: [
      { label: "Densità calorica", text: "I cibi dei locali concentrano molte calorie in poco volume per via di condimenti, salse e fritture. Non serve evitarli: basta compensare con equilibrio." },
      { label: "Mossa intelligente", text: "Scegli una fonte proteica chiara (panino singolo alla piastra, poke con base riso + salmone/pollo, secondi ai ferri), chiedi le salse a parte e sostituisci le bibite zuccherate con acqua." },
      { label: "Zero sensi di colpa", text: "Segna il pasto come 'Variante' con una breve nota e riprendi subito dal pasto successivo senza digiuni punitivi." }
    ]
  },
  {
    id: "smart_swaps",
    title: "Sostituzioni equivalenti: come cambiare alimenti",
    preview: "Non hai un ingrediente in frigo? Ecco le equivalenze pratiche per mantenere i macro.",
    match: () => true,
    blocks: [
      { label: "Gruppo Proteine", text: "100 g di petto di pollo/tacchino equivalgono circa a 120 g di merluzzo/nasello, 2 uova medie + 100 ml albume, 170 g yogurt greco 0% o 90 g tonno al naturale." },
      { label: "Gruppo Carboidrati", text: "80 g di pasta o riso equivalgono circa a 100 g di pane integrale, 300 g di patate o 1 piadina media (70–75 g)." },
      { label: "Gruppo Grassi", text: "10 g di olio EVO (1 cucchiaio) equivalgono a 15 g di frutta secca (mandorle/noci) o 15 g di burro d'arachidi 100%." }
    ]
  },
  {
    id: "raw_vs_cooked",
    title: "Pesi a crudo vs cotti e porzioni a occhio",
    preview: "Come regolarsi quando non hai la bilancia da cucina sotto mano.",
    match: (p) => (p.habits || []).includes("skip_meals") || (p.habits || []).includes("low_protein"),
    blocks: [
      { label: "Regola della bilancia", text: "Tutte le grammature del piano sono intese a crudo e al netto degli scarti. Pasta e riso raddoppiano circa il peso in cottura; carne e pesce perdono il 20–25% di acqua." },
      { label: "Metodo della mano (fuori casa)", text: "1 palmo = ~100–120 g di carne/pesce; 1 pugno chiuso = ~70–80 g di pasta/riso o 250 g patate; 1 pollice = ~10 g di olio o frutta secca." }
    ]
  },
  {
    id: "rule_80_20",
    title: "La regola 80/20: perché la costanza batte la perfezione",
    preview: "Perché un'aderenza reale all'80% produce più risultati di una dieta perfetta abbandonata dopo 10 giorni.",
    match: (p) => (p.habits || []).includes("sweets") || (p.habits || []).includes("low_water"),
    blocks: [
      { label: "Perché si molla", text: "Il pensiero 'tutto o niente' trasforma un singolo sgarro in un week-end fuori controllo. Nell'app una Variante vale comunque 50% di aderenza positiva." },
      { label: "Obiettivo settimanale", text: "Puntare a stare sopra il 75–80% di aderenza media nel ciclo di 4 settimane è sufficiente per attivare il dimagrimento o la ricomposizione senza stress." }
    ]
  }
];

// ================= UTILITY DATE & VALIDAZIONE =================
function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getTodayKey() {
  return formatDateKey(new Date());
}

function shiftDateKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return formatDateKey(dt);
}

function formatReadableDate(dateKey) {
  const today = getTodayKey();
  const yesterday = shiftDateKey(today, -1);
  const tomorrow = shiftDateKey(today, 1);
  if (dateKey === today) return "Oggi";
  if (dateKey === yesterday) return "Ieri";
  if (dateKey === tomorrow) return "Domani";
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short" });
}

function getISOWeekId(dateObj = new Date()) {
  const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function isValidTimeFormat(val) {
  return typeof val === "string" && /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(val);
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add("hidden"), 2600);
}

// ================= MOTORE DI CALCOLO PURO (MIFFLIN-ST JEOR & CICLO) =================
function calculateEnergyProfile(profile) {
  const weight = Number(profile.startWeight) || 70;
  const height = Number(profile.height) || 170;
  const age = Number(profile.age) || 30;
  const sex = profile.sex === "M" ? "M" : "F";

  const hMeters = height / 100;
  const bmi = +(weight / (hMeters * hMeters)).toFixed(1);

  const bmrRaw = (10 * weight) + (6.25 * height) - (5 * age) + (sex === "M" ? 5 : -161);
  const bmr = Math.round(bmrRaw);

  const workMult = {
    sedentario: 1.2,
    misto: 1.32,
    attivo: 1.45,
    pesante: 1.6
  }[profile.work] || 1.25;

  const trainBonus = { 0: 0, 2: 0.08, 4: 0.16, 6: 0.24 }[Number(profile.training)] || 0;
  const tdee = Math.round(bmr * (workMult + trainBonus));

  const goalFactor = {
    cut: 0.82,
    recomp: 0.92,
    maintain: 1.0,
    bulk: 1.12
  }[profile.goal] || 1.0;

  const baseTargetKcal = clamp(Math.round(tdee * goalFactor), 1200, 5000);
  const kcalAdjustment = activePlan && typeof activePlan.kcalAdjustment === "number"
    ? activePlan.kcalAdjustment
    : 0;
  const targetKcal = clamp(baseTargetKcal + kcalAdjustment, 1100, 5500);

  const proPerKg = profile.goal === "cut" || profile.goal === "recomp" ? 1.9 : 1.7;
  const protein = Math.round(weight * proPerKg);
  const fat = Math.round((targetKcal * 0.27) / 9);
  const carbs = Math.max(50, Math.round((targetKcal - (protein * 4) - (fat * 9)) / 4));

  return {
    bmi,
    bmr,
    tdee,
    baseTargetKcal,
    kcalAdjustment,
    targetKcal,
    macros: { protein, carbs, fat }
  };
}

function getGoalRecommendation(bmi, training) {
  if (bmi >= 26) {
    return {
      goal: "cut",
      reason: `Con un BMI di ${bmi}, un deficit calorico graduale e sostenibile è la scelta più efficace per ridurre il grasso preservando energia.`
    };
  }
  if (bmi < 19.5) {
    return {
      goal: "bulk",
      reason: `Con un BMI di ${bmi}, un surplus calorico pulito ti aiuta ad aumentare peso e tono muscolare con gradualità.`
    };
  }
  if (Number(training) >= 2) {
    return {
      goal: "recomp",
      reason: `Il tuo BMI (${bmi}) è già in fascia normopeso: la ricomposizione corporea migliora tono e composizione senza tagli drastici.`
    };
  }
  return {
    goal: "maintain",
    reason: `Il tuo BMI (${bmi}) è equilibrato: partire con il mantenimento ti aiuta a stabilizzare orari e abitudini.`
  };
}

function buildDefaultCycle(startKey = getTodayKey()) {
  return {
    cycleNumber: 1,
    startDate: startKey,
    endDate: shiftDateKey(startKey, 27)
  };
}

function getCycleWeekIndex(cycle, targetKey = getTodayKey()) {
  if (!cycle || !cycle.startDate) return 1;
  const [sy, sm, sd] = cycle.startDate.split("-").map(Number);
  const [ty, tm, td] = targetKey.split("-").map(Number);
  const startDt = new Date(sy, sm - 1, sd);
  const targetDt = new Date(ty, tm - 1, td);
  const diffDays = Math.floor((targetDt - startDt) / 86400000);
  if (diffDays < 0) return 1;
  return clamp(Math.floor(diffDays / 7) + 1, 1, 4);
}

// ================= ORARI & PASTI DINAMICI =================
const DEFAULT_SCHEDULES = {
  fixed: {
    colazione: "07:30",
    spuntino1: "10:30",
    pranzo: "13:00",
    spuntino2: "17:00",
    cena: "20:00"
  },
  smart: {
    colazione: "08:30",
    spuntino1: "11:15",
    pranzo: "13:30",
    spuntino2: "17:30",
    cena: "20:30"
  },
  mattina: {
    colazione: "05:30",
    spuntino1: "09:30",
    pranzo: "14:15",
    spuntino2: "17:30",
    cena: "20:15"
  },
  pomeriggio: {
    colazione: "08:30",
    spuntino1: "11:00",
    pranzo: "13:15",
    spuntino2: "18:00",
    cena: "22:15"
  },
  sera: {
    colazione: "09:30",
    spuntino1: "12:30",
    pranzo: "15:00",
    spuntino2: "19:30",
    cena: "23:45"
  },
  rest: {
    colazione: "09:00",
    spuntino1: "11:30",
    pranzo: "13:45",
    spuntino2: "17:30",
    cena: "20:30"
  }
};

function resolveEffectiveDayType(profile, dayLog) {
  if (dayLog && dayLog.dayType) return dayLog.dayType;
  if (profile.scheduleType === "shifts") return profile.shift || "mattina";
  if (profile.scheduleType === "smart") return "smart";
  return "fixed";
}

function getMealTime(mealId, profile, dayLog) {
  if (dayLog && dayLog.mealTimesOverride && isValidTimeFormat(dayLog.mealTimesOverride[mealId])) {
    return dayLog.mealTimesOverride[mealId];
  }
  if (profile.customMealTimes && isValidTimeFormat(profile.customMealTimes[mealId])) {
    return profile.customMealTimes[mealId];
  }
  const dayType = resolveEffectiveDayType(profile, dayLog);
  const map = DEFAULT_SCHEDULES[dayType] || DEFAULT_SCHEDULES.fixed;
  return map[mealId] || "12:00";
}

function buildMealsForProfile(profile, energy, dayLog) {
  const count = (dayLog && dayLog.mealsCountSnapshot) || Number(profile.mealsCount) || 5;
  const kcal = energy.targetKcal;
  const scale = +(kcal / 2000).toFixed(2);
  const sc = (g) => Math.max(5, Math.round((g * scale) / 5) * 5);

  const shares = count === 3
    ? { colazione: 0.28, pranzo: 0.40, cena: 0.32 }
    : count === 4
      ? { colazione: 0.25, pranzo: 0.36, spuntino2: 0.10, cena: 0.29 }
      : { colazione: 0.22, spuntino1: 0.08, pranzo: 0.34, spuntino2: 0.09, cena: 0.27 };

  const includeFF = Boolean(profile.includeFastFood) || (profile.habits || []).includes("fastfood");

  const catalog = [
    {
      id: "colazione",
      name: "Colazione",
      kcal: Math.round(kcal * shares.colazione),
      options: [
        {
          label: "Dolce bilanciata",
          items: [`${sc(200)} ml latte o bevanda vegetale`, `${sc(50)} g fiocchi d'avena o fette biscottate`, `${sc(15)} g frutta secca o crema 100%`]
        },
        {
          label: "Yogurt & Frutta",
          items: [`${sc(170)} g yogurt greco 0%`, `${sc(40)} g cereali integrali o granola`, `1 frutto fresco di stagione`]
        },
        {
          label: "Salata",
          items: [`${sc(70)} g pane integrale tostato`, `2 uova strapazzate (o ${sc(70)} g affettato magro)`, `${sc(10)} g olio EVO o avocado`]
        }
      ]
    },
    {
      id: "spuntino1",
      name: "Spuntino Mattina",
      kcal: Math.round(kcal * (shares.spuntino1 || 0)),
      options: [
        {
          label: "Frutta & Secca",
          items: [`1 frutto medio (mela, banana o pera)`, `${sc(15)} g mandorle o noci`]
        },
        {
          label: "Yogurt & Taralli",
          items: [`${sc(125)} g yogurt bianco magro`, `${sc(25)} g taralli integrali o cracker`]
        }
      ]
    },
    {
      id: "pranzo",
      name: "Pranzo",
      kcal: Math.round(kcal * shares.pranzo),
      options: [
        {
          label: "Pasta / Riso",
          items: [`${sc(85)} g pasta o riso integrale`, `${sc(130)} g petto di pollo / pesce / legumi`, `Verdure a piacere + ${sc(10)} g olio EVO`]
        },
        {
          label: "Piadina / Panino",
          items: [`1 piadina integrale (${sc(75)} g) o ${sc(95)} g pane`, `${sc(110)} g fesa di tacchino, tonno o hummus`, `Insalata/pomodori + ${sc(10)} g olio EVO`]
        },
        {
          label: "Piatto freddo",
          items: [`${sc(80)} g farro, orzo o cous cous`, `${sc(120)} g feta light, uova o ceci`, `Verdure grigliate + ${sc(10)} g olio EVO`]
        },
        ...(includeFF ? [{
          label: "🍔 Pasto fuori / Fast Food",
          items: [`1 panino singolo alla piastra (no doppi fritti)`, `Acqua o bibita zero (evita patatine grandi)`, `Riduci leggermente l'olio a cena`]
        }] : [])
      ]
    },
    {
      id: "spuntino2",
      name: "Spuntino Pomeriggio",
      kcal: Math.round(kcal * (shares.spuntino2 || 0)),
      options: [
        {
          label: "Parmigiano & Frutta",
          items: [`${sc(30)} g Parmigiano Reggiano`, `1 frutto fresco o ${sc(25)} g gallette`]
        },
        {
          label: "Pane & Burro d'arachidi",
          items: [`${sc(45)} g pane integrale`, `${sc(15)} g burro d'arachidi 100%`]
        },
        {
          label: "Al volo (lavoro/turno)",
          items: [`1 barretta proteica bilanciata (~180 kcal)`, `1 caffè o tè senza zucchero`]
        }
      ]
    },
    {
      id: "cena",
      name: "Cena",
      kcal: Math.round(kcal * shares.cena),
      options: [
        {
          label: "Completa a casa",
          items: [`${sc(160)} g carne bianca, pesce o tofu`, `${sc(70)} g pane integrale (o ${sc(240)} g patate)`, `Verdure abbondanti + ${sc(10)} g olio EVO`]
        },
        ...(includeFF ? [{
          label: "🍕 Pizza / Cena fuori",
          items: [`1 pizza Margherita o Ortolana`, `Acqua naturale o frizzante`, `Colazione regolare il mattino dopo`]
        }] : [])
      ]
    }
  ];

  return catalog
    .filter((m) => shares[m.id] !== undefined)
    .map((m) => ({
      ...m,
      time: getMealTime(m.id, profile, dayLog)
    }));
}

function computeWeightedAdherence(mealsList, mealsLogMap) {
  if (!mealsList || !mealsList.length) return { pct: 0, loggedCount: 0, totalCount: 0 };
  let points = 0;
  let loggedCount = 0;
  mealsList.forEach((m) => {
    const entry = mealsLogMap && mealsLogMap[m.id];
    const st = entry && entry.status ? entry.status : "";
    if (st === "planned") {
      points += 1;
      loggedCount += 1;
    } else if (st === "variant") {
      points += 0.5;
      loggedCount += 1;
    } else if (st === "skipped") {
      loggedCount += 1;
    }
  });
  const pct = Math.round((points / mealsList.length) * 100);
  return { pct, loggedCount, totalCount: mealsList.length };
}

// ================= AUTENTICAZIONE =================
const authForm = document.getElementById("auth-form");
const authError = document.getElementById("auth-error");

document.getElementById("btn-auth-toggle").addEventListener("click", () => {
  isRegisterMode = !isRegisterMode;
  document.getElementById("btn-auth-submit").textContent = isRegisterMode ? "Crea account" : "Accedi";
  document.getElementById("auth-switch-text").textContent = isRegisterMode ? "Hai già un account?" : "Non hai un account?";
  document.getElementById("btn-auth-toggle").textContent = isRegisterMode ? "Accedi" : "Registrati";
  authError.classList.add("hidden");
});

authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.classList.add("hidden");
  const email = document.getElementById("auth-email").value.trim();
  const pass = document.getElementById("auth-password").value;
  try {
    if (isRegisterMode) {
      await createUserWithEmailAndPassword(auth, email, pass);
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }
  } catch (err) {
    authError.textContent = "Credenziali non valide o errore di connessione.";
    authError.classList.remove("hidden");
  }
});

document.getElementById("btn-google").addEventListener("click", async () => {
  authError.classList.add("hidden");
  try {
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    authError.textContent = "Accesso con Google non completato.";
    authError.classList.remove("hidden");
  }
});

document.getElementById("btn-logout").addEventListener("click", async () => {
  closeDrawer();
  await signOut(auth);
});

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  if (!user) {
    userProfile = null;
    activePlan = null;
    showOnlyScreen("auth-screen");
    return;
  }

  document.getElementById("drawer-user-email").textContent = user.email || "";
  await loadUserAndBootstrap();
});

function showOnlyScreen(id) {
  ["auth-screen", "wizard-screen", "reveal-screen", "app-shell"].forEach((s) => {
    const el = document.getElementById(s);
    if (el) el.classList.toggle("hidden", s !== id);
  });
}

// ================= MIGRAZIONE LAZY SCHEMA v2 -> v3 & BOOTSTRAP =================
async function loadUserAndBootstrap() {
  const userRef = doc(db, "users", currentUser.uid);
  const snap = await getDoc(userRef);

  if (!snap.exists()) {
    openWizard();
    return;
  }

  let data = snap.data();

  // Migrazione atomica lazy da schemaVersion < 3
  if ((data.schemaVersion || 2) < 3) {
    data = await migrateUserToV3(userRef, data);
  }

  userProfile = data;
  document.getElementById("drawer-user-name").textContent = userProfile.name || "Utente";

  // Carica piano attivo
  if (userProfile.activePlanId) {
    const planSnap = await getDoc(doc(db, "users", currentUser.uid, "plans", userProfile.activePlanId));
    if (planSnap.exists()) {
      activePlan = { id: planSnap.id, ...planSnap.data() };
    }
  }

  // Carica storico pesate, streak e ultimo check-in
  await Promise.all([
    loadWeightsFromSubcollection(),
    initStreakCache(),
    loadLatestCheckin()
  ]);

  showOnlyScreen("app-shell");
  checkMidnightShiftBanner();
  selectedDateKey = getTodayKey();
  await loadAndRenderDay(selectedDateKey);
  renderProfileView();
  renderGuidesView();
  renderWeightView();
}

async function migrateUserToV3(userRef, legacyData) {
  const batch = writeBatch(db);
  const todayKey = getTodayKey();
  const cycle = buildDefaultCycle(todayKey);

  // 1. Migra array weights nella subcollection weights/{YYYY-MM-DD}
  const dedupWeights = new Map();
  if (Array.isArray(legacyData.weights)) {
    legacyData.weights.forEach((w) => {
      if (w && typeof w.date === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(w.date)) {
        const val = clamp(Number(w.val) || Number(legacyData.startWeight) || 70, 25, 300);
        dedupWeights.set(w.date, val);
      }
    });
  }

  let latestWeight = Number(legacyData.startWeight) || 70;
  let latestWeightDate = todayKey;
  if (dedupWeights.size > 0) {
    const sortedDates = Array.from(dedupWeights.keys()).sort();
    sortedDates.forEach((dKey) => {
      const valKg = dedupWeights.get(dKey);
      const wDocRef = doc(db, "users", currentUser.uid, "weights", dKey);
      batch.set(wDocRef, {
        date: dKey,
        valueKg: valKg,
        updatedAt: serverTimestamp()
      });
    });
    latestWeightDate = sortedDates[sortedDates.length - 1];
    latestWeight = dedupWeights.get(latestWeightDate);
  }

  // 2. Crea documento iniziale nella subcollection plans/{planId}
  const energy = calculateEnergyProfile(legacyData);
  const initialPlanRef = doc(collection(db, "users", currentUser.uid, "plans"));
  const planPayload = {
    createdAt: serverTimestamp(),
    source: "migration",
    cycleNumber: 1,
    goal: legacyData.goal || "maintain",
    mealsCount: Number(legacyData.mealsCount) || 5,
    baseTargetKcal: energy.baseTargetKcal,
    kcalAdjustment: 0,
    effectiveTargetKcal: energy.targetKcal,
    macros: energy.macros,
    bmr: energy.bmr,
    tdee: energy.tdee,
    bmi: energy.bmi
  };
  batch.set(initialPlanRef, planPayload);

  // 3. Aggiorna users/{uid} a schemaVersion: 3
  const statsBlock = {
    currentStreak: 0,
    lastActiveDate: "",
    latestWeight,
    latestWeightDate,
    lastCheckinWeek: ""
  };

  batch.update(userRef, {
    schemaVersion: 3,
    activePlanId: initialPlanRef.id,
    currentCycle: cycle,
    stats: statsBlock,
    weights: deleteField()
  });

  await batch.commit();

  activePlan = { id: initialPlanRef.id, ...planPayload };
  return {
    ...legacyData,
    schemaVersion: 3,
    activePlanId: initialPlanRef.id,
    currentCycle: cycle,
    stats: statsBlock
  };
}

// ================= EDGE CASE 1: TURNO SERALE OLTRE MEZZANOTTE =================
function checkMidnightShiftBanner() {
  const banner = document.getElementById("midnight-shift-banner");
  if (!banner || dismissMidnightBanner || !userProfile) return;

  const hour = new Date().getHours();
  const isNightWindow = hour >= 0 && hour < 3;
  const isShiftUser = userProfile.scheduleType === "shifts" || userProfile.shift === "sera";

  if (isNightWindow && isShiftUser) {
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

document.getElementById("btn-midnight-yesterday").addEventListener("click", async () => {
  dismissMidnightBanner = true;
  document.getElementById("midnight-shift-banner").classList.add("hidden");
  selectedDateKey = shiftDateKey(getTodayKey(), -1);
  await loadAndRenderDay(selectedDateKey, -1);
  showToast("Aperto il diario di ieri per completare il turno serale");
});

document.getElementById("btn-midnight-dismiss").addEventListener("click", () => {
  dismissMidnightBanner = true;
  document.getElementById("midnight-shift-banner").classList.add("hidden");
});

// ================= WIZARD 5 STEP =================
function openWizard() {
  wizardStep = 1;
  selectedHabits = new Set((userProfile && userProfile.habits) || []);
  wizardMealsCount = (userProfile && Number(userProfile.mealsCount)) || 5;

  if (userProfile) {
    document.getElementById("wiz-name").value = userProfile.name || "";
    setWizardSex(userProfile.sex || "F");
    setSliderValue("wiz-age", userProfile.age || 32);
    setSliderValue("wiz-height", userProfile.height || 168);
    setSliderValue("wiz-weight", userProfile.startWeight || 68);
    document.getElementById("wiz-training").value = String(userProfile.training ?? 2);
    document.getElementById("wiz-target-weight").value = userProfile.targetWeight || 64;
  }

  document.querySelectorAll("#wiz-habits .chip").forEach((c) => {
    c.classList.toggle("active", selectedHabits.has(c.dataset.habit));
  });
  document.querySelectorAll("#wiz-meals-count .seg-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.meals) === wizardMealsCount);
  });

  showOnlyScreen("wizard-screen");
  renderWizardStep(1);
}

function setWizardSex(sex) {
  document.getElementById("wiz-sex").value = sex;
  document.querySelectorAll("#wiz-sex-group .seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.sex === sex);
  });
}

document.querySelectorAll("#wiz-sex-group .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => setWizardSex(btn.dataset.sex));
});

function setSliderValue(id, rawVal) {
  const input = document.getElementById(id);
  const label = document.getElementById(`${id}-val`);
  if (!input || !label) return;
  const min = Number(input.min);
  const max = Number(input.max);
  const step = Number(input.step) || 1;
  const clamped = clamp(Number(rawVal), min, max);
  input.value = clamped;
  label.textContent = step < 1 ? clamped.toFixed(1) : String(Math.round(clamped));
}

["wiz-age", "wiz-height", "wiz-weight"].forEach((id) => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener("input", () => setSliderValue(id, el.value));
  }
});

document.querySelectorAll(".step-adj-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.target;
    const delta = Number(btn.dataset.delta);
    const input = document.getElementById(targetId);
    if (!input) return;
    setSliderValue(targetId, Number(input.value) + delta);
  });
});

// Radio cards selection styling
document.querySelectorAll(".radio-cards").forEach((group) => {
  group.addEventListener("change", (e) => {
    if (e.target.type !== "radio") return;
    group.querySelectorAll(".radio-card").forEach((c) => c.classList.remove("selected"));
    e.target.closest(".radio-card").classList.add("selected");

    if (e.target.name === "wiz-schedule") {
      document.getElementById("custom-shifts-box").classList.toggle("hidden", e.target.value !== "shifts");
    }
    if (e.target.name === "wiz-goal") {
      validateWizardGoalTarget();
    }
  });
});

document.querySelectorAll("#wiz-habits .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const h = chip.dataset.habit;
    if (selectedHabits.has(h)) selectedHabits.delete(h);
    else selectedHabits.add(h);
    chip.classList.toggle("active");
  });
});

document.querySelectorAll("#wiz-meals-count .seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    wizardMealsCount = Number(btn.dataset.meals);
    document.querySelectorAll("#wiz-meals-count .seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  });
});

document.getElementById("wiz-target-weight").addEventListener("input", validateWizardGoalTarget);

function updateWizardStep4Guidance() {
  const w = Number(document.getElementById("wiz-weight").value);
  const h = Number(document.getElementById("wiz-height").value) / 100;
  const train = document.getElementById("wiz-training").value;
  const bmi = +(w / (h * h)).toFixed(1);

  const rec = getGoalRecommendation(bmi, train);
  document.getElementById("goal-suggestion-box").innerHTML = `<strong>✨ Suggerimento sul tuo profilo:</strong> ${rec.reason}`;

  const healthBox = document.getElementById("bmi-health-disclaimer");
  if (bmi > 35 || bmi < 16.5) {
    healthBox.textContent = `Nota salutistica: il tuo BMI stimato è ${bmi}. I calcoli dell'app restano informativi: per percorsi in fasce estreme ti consigliamo il supporto di un medico o nutrizionista.`;
    healthBox.classList.remove("hidden");
  } else if (bmi < 18.5) {
    healthBox.textContent = `Nota salutistica: il tuo BMI è ${bmi} (sottopeso). L'app non promuove ulteriori riduzioni caloriche non salutistiche.`;
    healthBox.classList.remove("hidden");
  } else {
    healthBox.classList.add("hidden");
  }

  document.querySelectorAll("#wiz-goal-group .radio-card").forEach((card) => {
    const isRec = card.dataset.goalCard === rec.goal;
    card.querySelector(".rec-badge").classList.toggle("hidden", !isRec);
    if (isRec && !userProfile) {
      card.querySelector("input").checked = true;
      card.classList.add("selected");
      const suggestedTarget = rec.goal === "cut"
        ? +(w - Math.min(6, Math.max(2, w * 0.06))).toFixed(1)
        : rec.goal === "bulk"
          ? +(w + 3).toFixed(1)
          : w;
      document.getElementById("wiz-target-weight").value = suggestedTarget;
    } else if (!isRec && !userProfile) {
      card.classList.remove("selected");
    }
  });

  validateWizardGoalTarget();
}

function validateWizardGoalTarget() {
  const w = Number(document.getElementById("wiz-weight").value);
  const target = Number(document.getElementById("wiz-target-weight").value);
  const goalEl = document.querySelector('input[name="wiz-goal"]:checked');
  const goal = goalEl ? goalEl.value : "maintain";
  const box = document.getElementById("target-validation-box");

  if (!target || target < 25 || target > 300) {
    box.innerHTML = `<p>Inserisci un peso obiettivo realistico compreso tra 25 e 300 kg.</p>`;
    box.classList.remove("hidden");
    return false;
  }

  if (goal === "cut" && target >= w) {
    const fix = +(w - 3).toFixed(1);
    box.innerHTML = `<p>Hai scelto <strong>Dimagrimento</strong> ma il peso obiettivo (${target} kg) non è inferiore al peso attuale (${w} kg).</p>
      <button type="button" id="btn-quick-fix-target">Imposta ${fix} kg</button>`;
    box.classList.remove("hidden");
    document.getElementById("btn-quick-fix-target").onclick = () => {
      document.getElementById("wiz-target-weight").value = fix;
      validateWizardGoalTarget();
    };
    return false;
  }

  if (goal === "bulk" && target <= w) {
    const fix = +(w + 3).toFixed(1);
    box.innerHTML = `<p>Hai scelto <strong>Aumento peso</strong> ma il peso obiettivo (${target} kg) non è superiore al peso attuale (${w} kg).</p>
      <button type="button" id="btn-quick-fix-target">Imposta ${fix} kg</button>`;
    box.classList.remove("hidden");
    document.getElementById("btn-quick-fix-target").onclick = () => {
      document.getElementById("wiz-target-weight").value = fix;
      validateWizardGoalTarget();
    };
    return false;
  }

  box.classList.add("hidden");
  return true;
}

function renderWizardStep(step, direction = 1) {
  wizardStep = step;
  const meta = WIZARD_META[step];
  document.getElementById("wizard-step-label").textContent = `Step ${step} di 5`;
  document.getElementById("wizard-pct").textContent = `${step * 20}%`;
  document.getElementById("wizard-progress-bar").style.width = `${step * 20}%`;
  document.getElementById("wizard-illustration").innerHTML = meta.svg;
  document.getElementById("wizard-title").textContent = meta.title;
  document.getElementById("wizard-subtitle").textContent = meta.sub;

  document.querySelectorAll(".wizard-step").forEach((el) => {
    el.classList.toggle("hidden", Number(el.dataset.step) !== step);
  });

  document.getElementById("btn-wiz-prev").classList.toggle("hidden", step === 1);
  document.getElementById("btn-wiz-next").textContent = step === 5 ? "Genera il mio piano" : "Continua";

  if (step === 4) updateWizardStep4Guidance();

  if (window.gsap) {
    const activeEl = document.querySelector(`.wizard-step[data-step="${step}"]`);
    gsap.fromTo(activeEl, { opacity: 0, x: direction * 24 }, { opacity: 1, x: 0, duration: 0.28, ease: "power2.out" });
  }
}

document.getElementById("btn-wiz-prev").addEventListener("click", () => {
  if (wizardStep > 1) renderWizardStep(wizardStep - 1, -1);
});

document.getElementById("btn-wiz-next").addEventListener("click", async () => {
  if (wizardStep === 1) {
    const name = document.getElementById("wiz-name").value.trim();
    if (!name) {
      showToast("Inserisci il tuo nome per continuare");
      return;
    }
  }
  if (wizardStep === 4 && !validateWizardGoalTarget()) {
    showToast("Controlla il peso obiettivo prima di continuare");
    return;
  }
  if (wizardStep < 5) {
    renderWizardStep(wizardStep + 1, 1);
    return;
  }
  await completeWizardAndSave();
});

async function completeWizardAndSave() {
  showOnlyScreen("reveal-screen");
  document.getElementById("reveal-loading").classList.remove("hidden");
  document.getElementById("reveal-content").classList.add("hidden");

  const name = document.getElementById("wiz-name").value.trim().slice(0, 60);
  const sex = document.getElementById("wiz-sex").value === "M" ? "M" : "F";
  const age = clamp(Number(document.getElementById("wiz-age").value), 14, 100);
  const height = clamp(Number(document.getElementById("wiz-height").value), 120, 230);
  const startWeight = clamp(Number(document.getElementById("wiz-weight").value), 25, 300);
  const work = document.querySelector('input[name="wiz-work"]:checked').value;
  const training = Number(document.getElementById("wiz-training").value);
  const habits = Array.from(selectedHabits);
  const mealsCount = [3, 4, 5].includes(wizardMealsCount) ? wizardMealsCount : 5;
  const goalEl = document.querySelector('input[name="wiz-goal"]:checked');
  const goal = goalEl ? goalEl.value : "maintain";
  const targetWeight = clamp(Number(document.getElementById("wiz-target-weight").value), 25, 300);
  const scheduleType = document.querySelector('input[name="wiz-schedule"]:checked').value;
  const shiftLabels = {
    mattina: document.getElementById("shift-label-mattina").value.trim() || "Mattina (06:00–14:00)",
    pomeriggio: document.getElementById("shift-label-pomeriggio").value.trim() || "Pomeriggio (14:00–22:00)",
    sera: document.getElementById("shift-label-sera").value.trim() || "Sera (16:00–24:00)"
  };

  const todayKey = getTodayKey();
  const cycle = (userProfile && userProfile.currentCycle) || buildDefaultCycle(todayKey);

  const draftProfile = {
    name,
    sex,
    age,
    height,
    startWeight,
    work,
    training,
    habits,
    mealsCount,
    goal,
    targetWeight,
    scheduleType,
    shiftLabels,
    includeFastFood: habits.includes("fastfood"),
    shift: scheduleType === "shifts" ? "mattina" : "fixed",
    selectedOpt: (userProfile && userProfile.selectedOpt) || {},
    customMealTimes: (userProfile && userProfile.customMealTimes) || {},
    currentCycle: cycle,
    schemaVersion: 3
  };

  // Crea nuovo piano append-only (kcalAdjustment azzerato su ricalcolo wizard)
  activePlan = null;
  const energy = calculateEnergyProfile(draftProfile);

  const batch = writeBatch(db);
  const newPlanRef = doc(collection(db, "users", currentUser.uid, "plans"));
  const planPayload = {
    createdAt: serverTimestamp(),
    source: "wizard",
    cycleNumber: cycle.cycleNumber || 1,
    goal,
    mealsCount,
    baseTargetKcal: energy.baseTargetKcal,
    kcalAdjustment: 0,
    effectiveTargetKcal: energy.targetKcal,
    macros: energy.macros,
    bmr: energy.bmr,
    tdee: energy.tdee,
    bmi: energy.bmi
  };
  batch.set(newPlanRef, planPayload);

  // Registra pesata iniziale del wizard nella subcollection weights
  const weightDocRef = doc(db, "users", currentUser.uid, "weights", todayKey);
  batch.set(weightDocRef, {
    date: todayKey,
    valueKg: startWeight,
    note: "Peso iniziale piano",
    updatedAt: serverTimestamp()
  });

  const statsBlock = {
    currentStreak: (userProfile && userProfile.stats && userProfile.stats.currentStreak) || 0,
    lastActiveDate: (userProfile && userProfile.stats && userProfile.stats.lastActiveDate) || "",
    latestWeight: startWeight,
    latestWeightDate: todayKey,
    lastCheckinWeek: (userProfile && userProfile.stats && userProfile.stats.lastCheckinWeek) || ""
  };

  draftProfile.activePlanId = newPlanRef.id;
  draftProfile.stats = statsBlock;

  const userRef = doc(db, "users", currentUser.uid);
  batch.set(userRef, draftProfile, { merge: true });

  await batch.commit();

  userProfile = draftProfile;
  activePlan = { id: newPlanRef.id, ...planPayload };
  document.getElementById("drawer-user-name").textContent = name;

  setTimeout(() => {
    document.getElementById("reveal-loading").classList.add("hidden");
    document.getElementById("reveal-content").classList.remove("hidden");
    document.getElementById("reveal-greeting").textContent = `Piano pronto, ${name}!`;
    document.getElementById("reveal-summary").textContent = `Ciclo ${cycle.cycleNumber} attivo • ${mealsCount} pasti al giorno adattati ai tuoi orari.`;
    document.getElementById("rev-bmi").textContent = energy.bmi;
    document.getElementById("rev-tdee").textContent = `${energy.tdee} kcal`;
    document.getElementById("rev-kcal").textContent = `${energy.targetKcal} kcal`;
    document.getElementById("rev-pro").textContent = `${energy.macros.protein}g Proteine`;
    document.getElementById("rev-carb").textContent = `${energy.macros.carbs}g Carbo`;
    document.getElementById("rev-fat").textContent = `${energy.macros.fat}g Grassi`;
    if (window.confetti) confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
  }, 550);
}

document.getElementById("btn-start-app").addEventListener("click", async () => {
  await loadWeightsFromSubcollection();
  showOnlyScreen("app-shell");
  selectedDateKey = getTodayKey();
  await loadAndRenderDay(selectedDateKey);
  renderProfileView();
  renderGuidesView();
  renderWeightView();
});

// ================= NAVIGAZIONE & DRAWER =================
const drawer = document.getElementById("nav-drawer");
const drawerOverlay = document.getElementById("drawer-overlay");

function openDrawer() {
  drawer.classList.add("open");
  drawerOverlay.classList.remove("hidden");
}

function closeDrawer() {
  drawer.classList.remove("open");
  drawerOverlay.classList.add("hidden");
}

document.getElementById("btn-open-drawer").addEventListener("click", openDrawer);
document.getElementById("btn-close-drawer").addEventListener("click", closeDrawer);
drawerOverlay.addEventListener("click", closeDrawer);
document.getElementById("btn-recalc-wizard").addEventListener("click", () => {
  closeDrawer();
  openWizard();
});

async function switchView(viewName) {
  closeDrawer();
  ["oggi", "calendario", "peso", "profilo", "regole"].forEach((v) => {
    document.getElementById(`view-${v}`).classList.toggle("hidden", v !== viewName);
  });
  document.querySelectorAll("[data-nav]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === viewName);
  });

  if (viewName === "calendario") {
    await renderCalendarView();
  } else if (viewName === "peso") {
    renderWeightView();
  } else if (viewName === "profilo") {
    renderProfileView();
  }
}

document.querySelectorAll("[data-nav]").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.nav));
});

// ================= STREAK CACHE =================
async function initStreakCache() {
  activeDaysSet.clear();
  const snap = await getDocs(collection(db, "users", currentUser.uid, "dailyLogs"));
  snap.forEach((d) => {
    const data = d.data();
    if ((data.adherenceScore || 0) > 0 || (data.water || 0) > 0) {
      activeDaysSet.add(d.id);
    }
  });
  updateStreakBadge();
}

function updateStreakBadge() {
  let streak = 0;
  let cursor = getTodayKey();
  if (!activeDaysSet.has(cursor)) {
    cursor = shiftDateKey(cursor, -1);
  }
  while (activeDaysSet.has(cursor)) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }
  document.getElementById("streak-badge").textContent = `🔥 ${streak}g`;
  return streak;
}

// ================= VISTA OGGI & ORARI FLESSIBILI =================
document.getElementById("btn-prev-day").addEventListener("click", async () => {
  selectedDateKey = shiftDateKey(selectedDateKey, -1);
  await loadAndRenderDay(selectedDateKey, -1);
});

document.getElementById("btn-next-day").addEventListener("click", async () => {
  selectedDateKey = shiftDateKey(selectedDateKey, 1);
  await loadAndRenderDay(selectedDateKey, 1);
});

document.getElementById("btn-today").addEventListener("click", async () => {
  selectedDateKey = getTodayKey();
  await loadAndRenderDay(selectedDateKey, 0);
});

async function loadAndRenderDay(dateKey, slideDir = 0) {
  const ref = doc(db, "users", currentUser.uid, "dailyLogs", dateKey);
  const snap = await getDoc(ref);
  currentDayLog = snap.exists() ? snap.data() : {
    meals: {},
    water: 0,
    energy: "",
    dayType: resolveEffectiveDayType(userProfile, null)
  };

  renderDayHeader(dateKey);
  renderDayTypeSelector(dateKey);
  renderMealsAndTrackers(dateKey, slideDir);
}

function renderDayHeader(dateKey) {
  document.getElementById("current-date-label").textContent = formatReadableDate(dateKey);
  document.getElementById("btn-today").classList.toggle("hidden", dateKey === getTodayKey());
  const cycle = userProfile.currentCycle || buildDefaultCycle();
  const weekIdx = getCycleWeekIndex(cycle, dateKey);
  document.getElementById("header-subtitle").textContent = `Ciclo ${cycle.cycleNumber} • Sett. ${weekIdx}/4`;
}

function getAvailableDayTypes() {
  if (userProfile.scheduleType === "shifts") {
    return [
      { id: "mattina", label: "🌅 Mattina" },
      { id: "pomeriggio", label: "☀️ Pomeriggio" },
      { id: "sera", label: "🌙 Sera" },
      { id: "rest", label: "🛋️ Riposo / Festivo" }
    ];
  }
  return [
    { id: "fixed", label: "🏢 Standard" },
    { id: "smart", label: "🏠 Smart" },
    { id: "rest", label: "🛋️ Riposo / Festivo" }
  ];
}

function renderDayTypeSelector(dateKey) {
  const container = document.getElementById("day-type-pills");
  const currentType = resolveEffectiveDayType(userProfile, currentDayLog);
  container.innerHTML = "";

  getAvailableDayTypes().forEach((dt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `shift-pill-btn ${currentType === dt.id ? "active" : ""}`;
    btn.textContent = dt.label;
    btn.addEventListener("click", async () => {
      currentDayLog.dayType = dt.id;
      if (dateKey === getTodayKey() && userProfile.scheduleType === "shifts") {
        userProfile.shift = dt.id;
        await updateDoc(doc(db, "users", currentUser.uid), { shift: dt.id });
      }
      await persistDayLog(dateKey);
      renderDayTypeSelector(dateKey);
      renderMealsAndTrackers(dateKey, 0);
    });
    container.appendChild(btn);
  });
}

function renderMealsAndTrackers(dateKey, slideDir = 0) {
  const energy = calculateEnergyProfile(userProfile);
  const mealsList = buildMealsForProfile(userProfile, energy, currentDayLog);
  const container = document.getElementById("meals-container");
  container.innerHTML = "";

  mealsList.forEach((meal) => {
    const logEntry = (currentDayLog.meals && currentDayLog.meals[meal.id]) || { status: "", note: "" };
    const selectedOptIdx = (userProfile.selectedOpt && userProfile.selectedOpt[meal.id]) || 0;
    const safeOptIdx = selectedOptIdx < meal.options.length ? selectedOptIdx : 0;
    const activeOption = meal.options[safeOptIdx];

    const card = document.createElement("article");
    card.className = `meal-card ${logEntry.status ? `status-${logEntry.status}` : ""}`;

    const optsHtml = meal.options.map((opt, idx) =>
      `<button type="button" class="opt-btn ${idx === safeOptIdx ? "active" : ""}" data-opt="${idx}">${opt.label}</button>`
    ).join("");

    const itemsHtml = activeOption.items.map((item) => `<li>${item}</li>`).join("");

    card.innerHTML = `
      <div class="meal-top">
        <div>
          <div class="meal-time-row">
            <span class="meal-time">🕒 ${meal.time}</span>
            <button type="button" class="time-edit-btn" title="Sposta orario pasto">Sposta</button>
          </div>
          <div class="time-editor-inline hidden">
            <input type="time" class="time-input-sm" value="${meal.time}" />
            <button type="button" class="btn btn-primary btn-xs btn-save-time">OK</button>
          </div>
          <h3 class="meal-title">${meal.name}</h3>
        </div>
        <span class="meal-kcal">~${meal.kcal} kcal</span>
      </div>

      <div class="meal-opts">${optsHtml}</div>
      <ul class="meal-items">${itemsHtml}</ul>

      <div class="meal-actions">
        <button type="button" class="state-btn ${logEntry.status === "planned" ? "active-planned" : ""}" data-state="planned">✅ Da piano</button>
        <button type="button" class="state-btn ${logEntry.status === "variant" ? "active-variant" : ""}" data-state="variant">🔄 Variante</button>
        <button type="button" class="state-btn ${logEntry.status === "skipped" ? "active-skipped" : ""}" data-state="skipped">⏭️ Saltato</button>
      </div>

      <div class="variant-box ${logEntry.status === "variant" ? "" : "hidden"}">
        <input type="text" class="input variant-input" maxlength="160" placeholder="Cosa hai mangiato al posto del piano?" value="${(logEntry.note || "").replace(/"/g, """)}" />
        <div class="variant-status-row">
          <span class="variant-saved-tag">${navigator.onLine ? "Salvato ✓" : "Salvato offline ☁️"}</span>
        </div>
      </div>
    `;

    // Spostamento libero orario pasto (US-10)
    const editBtn = card.querySelector(".time-edit-btn");
    const editorRow = card.querySelector(".time-editor-inline");
    const timeInput = card.querySelector(".time-input-sm");
    editBtn.addEventListener("click", () => editorRow.classList.toggle("hidden"));

    card.querySelector(".btn-save-time").addEventListener("click", async () => {
      const newTime = timeInput.value;
      if (!isValidTimeFormat(newTime)) {
        showToast("Formato orario non valido");
        return;
      }
      currentDayLog.mealTimesOverride = { ...(currentDayLog.mealTimesOverride || {}), [meal.id]: newTime };
      userProfile.customMealTimes = { ...(userProfile.customMealTimes || {}), [meal.id]: newTime };
      await Promise.all([
        persistDayLog(dateKey),
        updateDoc(doc(db, "users", currentUser.uid), { customMealTimes: userProfile.customMealTimes })
      ]);
      renderMealsAndTrackers(dateKey, 0);
      renderProfileView();
      showToast(`Orario ${meal.name} spostato alle ${newTime}`);
    });

    // Switch opzione pasto
    card.querySelectorAll(".opt-btn").forEach((ob) => {
      ob.addEventListener("click", async () => {
        const idx = Number(ob.dataset.opt);
        userProfile.selectedOpt = { ...(userProfile.selectedOpt || {}), [meal.id]: idx };
        await updateDoc(doc(db, "users", currentUser.uid), { selectedOpt: userProfile.selectedOpt });
        renderMealsAndTrackers(dateKey, 0);
      });
    });

    // 3 Stati pasto
    card.querySelectorAll(".state-btn").forEach((sb) => {
      sb.addEventListener("click", async () => {
        const chosen = sb.dataset.state;
        const prev = logEntry.status;
        const nextStatus = prev === chosen ? "" : chosen;

        currentDayLog.meals = currentDayLog.meals || {};
        currentDayLog.meals[meal.id] = {
          status: nextStatus,
          note: logEntry.note || ""
        };

        await persistDayLog(dateKey, true);
        renderMealsAndTrackers(dateKey, 0);
      });
    });

    // Nota variante con debounce + feedback offline/online
    const varInput = card.querySelector(".variant-input");
    const statusTag = card.querySelector(".variant-saved-tag");
    varInput.addEventListener("input", () => {
      statusTag.textContent = "Salvataggio...";
      statusTag.className = "variant-saved-tag saving";
      clearTimeout(noteSaveTimers[meal.id]);
      noteSaveTimers[meal.id] = setTimeout(async () => {
        currentDayLog.meals = currentDayLog.meals || {};
        currentDayLog.meals[meal.id] = {
          status: "variant",
          note: varInput.value.trim()
        };
        await persistDayLog(dateKey);
        if (navigator.onLine) {
          statusTag.textContent = "Salvato ✓";
          statusTag.className = "variant-saved-tag";
        } else {
          statusTag.textContent = "In attesa di rete ☁️";
          statusTag.className = "variant-saved-tag offline";
        }
      }, 650);
    });

    container.appendChild(card);
  });

  // Aggiorna aderenza e tracker
  const adh = computeWeightedAdherence(mealsList, currentDayLog.meals);
  document.getElementById("adherence-pct").textContent = `${adh.pct}%`;
  document.getElementById("adherence-detail").textContent = `${adh.loggedCount} / ${adh.totalCount} pasti registrati`;
  document.getElementById("adherence-bar").style.width = `${adh.pct}%`;

  const water = Number(currentDayLog.water) || 0;
  document.getElementById("water-label").textContent = `${water} / 8 bicchieri`;
  document.getElementById("water-bar").style.width = `${Math.min(100, (water / 8) * 100)}%`;

  document.querySelectorAll("#energy-pills .energy-btn").forEach((eb) => {
    eb.classList.toggle("active", eb.dataset.energy === (currentDayLog.energy || ""));
  });

  if (window.gsap && slideDir !== 0) {
    gsap.fromTo(container, { opacity: 0, x: slideDir * 20 }, { opacity: 1, x: 0, duration: 0.25 });
  }
}

async function persistDayLog(dateKey, celebrateIfComplete = false) {
  const energy = calculateEnergyProfile(userProfile);
  const snapshotCount = currentDayLog.mealsCountSnapshot || Number(userProfile.mealsCount) || 5;
  currentDayLog.mealsCountSnapshot = snapshotCount;

  const mealsList = buildMealsForProfile(userProfile, energy, currentDayLog);
  const adh = computeWeightedAdherence(mealsList, currentDayLog.meals);

  const payload = {
    dayType: resolveEffectiveDayType(userProfile, currentDayLog),
    meals: currentDayLog.meals || {},
    water: clamp(Number(currentDayLog.water) || 0, 0, 30),
    energy: ["", "low", "mid", "high"].includes(currentDayLog.energy) ? currentDayLog.energy : "",
    mealsCountSnapshot: snapshotCount,
    adherenceScore: adh.pct,
    planId: userProfile.activePlanId || "",
    updatedAt: serverTimestamp()
  };

  if (currentDayLog.mealTimesOverride) {
    payload.mealTimesOverride = currentDayLog.mealTimesOverride;
  }

  await setDoc(doc(db, "users", currentUser.uid, "dailyLogs", dateKey), payload, { merge: true });

  if (adh.pct > 0 || payload.water > 0) {
    activeDaysSet.add(dateKey);
  } else {
    activeDaysSet.delete(dateKey);
  }
  const streak = updateStreakBadge();

  if (celebrateIfComplete && adh.loggedCount === adh.totalCount && adh.pct >= 80 && window.confetti) {
    confetti({ particleCount: 55, spread: 55, origin: { y: 0.7 } });
  }

  if (userProfile.stats) {
    userProfile.stats.currentStreak = streak;
    if (adh.pct > 0) userProfile.stats.lastActiveDate = dateKey;
  }
}

// Tracker acqua & energia
document.getElementById("btn-water-minus").addEventListener("click", async () => {
  currentDayLog.water = Math.max(0, (Number(currentDayLog.water) || 0) - 1);
  await persistDayLog(selectedDateKey);
  renderMealsAndTrackers(selectedDateKey, 0);
});

document.getElementById("btn-water-plus").addEventListener("click", async () => {
  currentDayLog.water = Math.min(30, (Number(currentDayLog.water) || 0) + 1);
  await persistDayLog(selectedDateKey);
  renderMealsAndTrackers(selectedDateKey, 0);
});

document.querySelectorAll("#energy-pills .energy-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const val = btn.dataset.energy;
    currentDayLog.energy = currentDayLog.energy === val ? "" : val;
    await persistDayLog(selectedDateKey);
    renderMealsAndTrackers(selectedDateKey, 0);
  });
});

// ================= VISTA CALENDARIO & CICLO 4 SETTIMANE (US-10b) =================
async function renderCalendarView() {
  const cycle = userProfile.currentCycle || buildDefaultCycle();
  const todayKey = getTodayKey();
  const currentWeek = getCycleWeekIndex(cycle, todayKey);

  document.getElementById("cycle-number-badge").textContent = `Ciclo ${cycle.cycleNumber} • 4 Settimane`;
  document.getElementById("cycle-range-title").textContent = `${formatReadableDate(cycle.startDate)} → ${formatReadableDate(cycle.endDate)}`;
  document.getElementById("cycle-week-badge").textContent = `Settimana ${currentWeek}/4`;

  // Carica log del ciclo
  const logsMap = new Map();
  const snap = await getDocs(collection(db, "users", currentUser.uid, "dailyLogs"));
  snap.forEach((d) => logsMap.set(d.id, d.data()));

  const container = document.getElementById("calendar-weeks-container");
  container.innerHTML = "";

  const dowNames = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];

  for (let w = 0; w < 4; w++) {
    const weekCard = document.createElement("div");
    weekCard.className = "cal-week-card";
    weekCard.innerHTML = `
      <div class="cal-week-header">
        <strong>Settimana ${w + 1}</strong>
        <span class="badge-soft">Check-in giorno ${(w + 1) * 7}</span>
      </div>
      <div class="cal-days-grid"></div>
    `;

    const grid = weekCard.querySelector(".cal-days-grid");
    for (let d = 0; d < 7; d++) {
      const offset = (w * 7) + d;
      const dKey = shiftDateKey(cycle.startDate, offset);
      const [yy, mm, dd] = dKey.split("-").map(Number);
      const dt = new Date(yy, mm - 1, dd);
      const log = logsMap.get(dKey);
      const adh = log && typeof log.adherenceScore === "number" ? log.adherenceScore : null;
      const dType = log && log.dayType ? log.dayType : "";

      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-day-cell";
      if (dKey === todayKey) cell.classList.add("today");
      if (dKey === selectedCalendarDate) cell.classList.add("selected");
      if (adh !== null && adh >= 80) cell.classList.add("adh-high");
      else if (adh !== null && adh >= 50) cell.classList.add("adh-mid");
      if (dType === "rest") cell.classList.add("is-rest");

      const tagText = d === 6 ? "⚖️" : dType === "rest" ? "Rip" : adh !== null && adh > 0 ? `${adh}%` : "·";

      cell.innerHTML = `
        <span class="cal-dow">${dowNames[dt.getDay()]}</span>
        <span class="cal-num">${dd}</span>
        <span class="cal-tag">${tagText}</span>
      `;

      cell.addEventListener("click", () => {
        selectedCalendarDate = dKey;
        renderCalendarView();
        openCalendarDayDetail(dKey, logsMap.get(dKey));
      });

      grid.appendChild(cell);
    }

    container.appendChild(weekCard);
  }

  openCalendarDayDetail(selectedCalendarDate, logsMap.get(selectedCalendarDate));
}

function openCalendarDayDetail(dateKey, logData) {
  const detailBox = document.getElementById("calendar-day-detail");
  detailBox.classList.remove("hidden");
  document.getElementById("cal-detail-date").textContent = `${formatReadableDate(dateKey)} (${dateKey})`;

  const adh = logData && typeof logData.adherenceScore === "number" ? `${logData.adherenceScore}% aderenza` : "Giornata da completare";
  document.getElementById("cal-detail-status").textContent = adh;

  const currentType = resolveEffectiveDayType(userProfile, logData);
  const selector = document.getElementById("cal-daytype-selector");
  selector.innerHTML = "";

  getAvailableDayTypes().forEach((dt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `shift-pill-btn ${currentType === dt.id ? "active" : ""}`;
    btn.textContent = dt.label;
    btn.addEventListener("click", async () => {
      await setDoc(doc(db, "users", currentUser.uid, "dailyLogs", dateKey), {
        dayType: dt.id,
        updatedAt: serverTimestamp()
      }, { merge: true });
      showToast(`Giornata ${dateKey} impostata su: ${dt.label}`);
      await renderCalendarView();
    });
    selector.appendChild(btn);
  });

  document.getElementById("btn-open-cal-day").onclick = async () => {
    selectedDateKey = dateKey;
    await switchView("oggi");
    await loadAndRenderDay(dateKey, 0);
  };
}

// ================= PESO & CHECK-IN SETTIMANALE (US-09) =================
async function loadWeightsFromSubcollection() {
  const q = query(collection(db, "users", currentUser.uid, "weights"), orderBy("date", "desc"), limit(20));
  const snap = await getDocs(q);
  weightsList = [];
  snap.forEach((d) => weightsList.push(d.data()));
}

async function loadLatestCheckin() {
  const weekId = getISOWeekId();
  const snap = await getDoc(doc(db, "users", currentUser.uid, "checkins", weekId));
  latestCheckin = snap.exists() ? snap.data() : null;
}

function renderWeightView() {
  const currentW = weightsList.length > 0 ? weightsList[0].valueKg : Number(userProfile.startWeight);
  const startW = Number(userProfile.startWeight);
  const targetW = Number(userProfile.targetWeight);

  document.getElementById("weight-current").textContent = `${currentW.toFixed(1)} kg`;
  document.getElementById("weight-target").textContent = `${targetW.toFixed(1)} kg`;

  const totalDiff = Math.abs(targetW - startW);
  const doneDiff = Math.abs(currentW - startW);
  const pct = totalDiff > 0 ? clamp(Math.round((doneDiff / totalDiff) * 100), 0, 100) : 100;
  document.getElementById("weight-progress-bar").style.width = `${pct}%`;

  const listEl = document.getElementById("weight-history-list");
  listEl.innerHTML = "";
  if (weightsList.length === 0) {
    listEl.innerHTML = `<li><span>Nessuna pesata registrata</span></li>`;
  } else {
    weightsList.forEach((w) => {
      const li = document.createElement("li");
      li.innerHTML = `
        <div>
          <strong>${formatReadableDate(w.date)}</strong>
          ${w.note ? `<span class="weight-note-sub">${w.note}</span>` : ""}
        </div>
        <strong>${Number(w.valueKg).toFixed(1)} kg</strong>
      `;
      listEl.appendChild(li);
    });
  }

  renderCheckinCard();
}

// Edge Case 2: Pesate multiple nella stessa data con conferma sovrascrittura
document.getElementById("weight-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const valRaw = Number(document.getElementById("weight-input").value);
  const note = document.getElementById("weight-note-input").value.trim().slice(0, 200);
  if (!valRaw || valRaw < 25 || valRaw > 300) {
    showToast("Inserisci un peso valido tra 25 e 300 kg");
    return;
  }

  const todayKey = getTodayKey();
  const existingToday = weightsList.find((w) => w.date === todayKey);

  if (existingToday) {
    pendingOverwriteWeight = { date: todayKey, valueKg: +valRaw.toFixed(1), note };
    document.getElementById("weight-overwrite-text").textContent =
      `Hai già registrato ${existingToday.valueKg} kg oggi. Vuoi sostituirlo con ${pendingOverwriteWeight.valueKg} kg?`;
    document.getElementById("weight-overwrite-box").classList.remove("hidden");
    return;
  }

  await saveWeightEntry(todayKey, +valRaw.toFixed(1), note);
});

document.getElementById("btn-confirm-overwrite").addEventListener("click", async () => {
  if (!pendingOverwriteWeight) return;
  const { date, valueKg, note } = pendingOverwriteWeight;
  pendingOverwriteWeight = null;
  document.getElementById("weight-overwrite-box").classList.add("hidden");
  await saveWeightEntry(date, valueKg, note);
});

document.getElementById("btn-cancel-overwrite").addEventListener("click", () => {
  pendingOverwriteWeight = null;
  document.getElementById("weight-overwrite-box").classList.add("hidden");
});

async function saveWeightEntry(dateKey, valueKg, note) {
  await setDoc(doc(db, "users", currentUser.uid, "weights", dateKey), {
    date: dateKey,
    valueKg,
    note,
    updatedAt: serverTimestamp()
  });

  if (userProfile.stats) {
    userProfile.stats.latestWeight = valueKg;
    userProfile.stats.latestWeightDate = dateKey;
    await updateDoc(doc(db, "users", currentUser.uid), { stats: userProfile.stats });
  }

  document.getElementById("weight-input").value = "";
  document.getElementById("weight-note-input").value = "";
  await loadWeightsFromSubcollection();
  renderWeightView();
  showToast(`Peso salvato: ${valueKg.toFixed(1)} kg`);
}

// Logica Check-in Settimanale (US-09)
function renderCheckinCard() {
  const weekId = getISOWeekId();
  document.getElementById("checkin-week-tag").textContent = weekId;

  const statsRow = document.getElementById("checkin-stats-row");
  const actionsEl = document.getElementById("checkin-actions");
  const titleEl = document.getElementById("checkin-title");
  const descEl = document.getElementById("checkin-desc");

  if (!latestCheckin) {
    titleEl.textContent = "Valutazione Settimanale Pronta";
    descEl.textContent = "Incrociamo l'aderenza degli ultimi 14 giorni e la bilancia per decidere se mantenere o ritoccare le calorie.";
    statsRow.classList.add("hidden");
    actionsEl.innerHTML = `<button type="button" id="btn-run-checkin" class="btn btn-primary btn-full">Analizza settimana adesso</button>`;
    document.getElementById("btn-run-checkin").onclick = evaluateWeeklyCheckin;
    return;
  }

  statsRow.classList.remove("hidden");
  document.getElementById("checkin-adh-val").textContent = `${latestCheckin.avgAdherence}%`;
  const sign = latestCheckin.weightDeltaKg > 0 ? "+" : "";
  document.getElementById("checkin-delta-val").textContent = `${sign}${latestCheckin.weightDeltaKg.toFixed(1)} kg`;
  const propSign = latestCheckin.proposedKcalDelta > 0 ? "+" : "";
  document.getElementById("checkin-prop-val").textContent = `${propSign}${latestCheckin.proposedKcalDelta} kcal`;

  if (latestCheckin.outcome === "low_adherence") {
    titleEl.textContent = "Priorità: stabilizzare la costanza";
    descEl.textContent = `Aderenza media al ${latestCheckin.avgAdherence}% (< 70%). Non modifichiamo le calorie: concentriamoci sulla regolarità questa settimana.`;
    actionsEl.innerHTML = `<span class="badge-soft">Check-in completato per ${weekId}</span>`;
  } else if (latestCheckin.outcome === "on_track") {
    titleEl.textContent = "Ottimo ritmo, continua così!";
    descEl.textContent = "Aderenza solida e andamento del peso in linea con il tuo obiettivo. Confermiamo le calorie attuali.";
    actionsEl.innerHTML = `<span class="badge-soft">Check-in completato per ${weekId}</span>`;
  } else {
    titleEl.textContent = "Peso stabile da 2 settimane";
    descEl.textContent = `Con un'aderenza del ${latestCheckin.avgAdherence}%, proponiamo un micro-aggiustamento di ${propSign}${latestCheckin.proposedKcalDelta} kcal al giorno.`;

    if (latestCheckin.decision === "pending") {
      actionsEl.innerHTML = `
        <button type="button" id="btn-accept-checkin" class="btn btn-primary">Applica ${propSign}${latestCheckin.proposedKcalDelta} kcal</button>
        <button type="button" id="btn-dismiss-checkin" class="btn btn-outline">Mantieni invariato</button>
      `;
      document.getElementById("btn-accept-checkin").onclick = () => resolveCheckinDecision("accepted");
      document.getElementById("btn-dismiss-checkin").onclick = () => resolveCheckinDecision("dismissed");
    } else {
      const label = latestCheckin.decision === "accepted" ? "Aggiustamento applicato ✓" : "Mantenuto piano attuale";
      actionsEl.innerHTML = `<span class="badge-soft">${label}</span>`;
    }
  }
}

async function evaluateWeeklyCheckin() {
  const weekId = getISOWeekId();
  const todayKey = getTodayKey();
  const cutoff14 = shiftDateKey(todayKey, -14);

  // Calcola media aderenza ultimi 14 giorni
  const logsSnap = await getDocs(collection(db, "users", currentUser.uid, "dailyLogs"));
  let sumAdh = 0;
  let countDays = 0;
  logsSnap.forEach((d) => {
    if (d.id >= cutoff14 && d.id <= todayKey) {
      const sc = d.data().adherenceScore;
      if (typeof sc === "number" && sc > 0) {
        sumAdh += sc;
        countDays += 1;
      }
    }
  });
  const avgAdherence = countDays > 0 ? Math.round(sumAdh / countDays) : 0;

  // Finestra peso 14 giorni
  const recentWeights = weightsList.filter((w) => w.date >= cutoff14).sort((a, b) => a.date.localeCompare(b.date));
  const weightEndKg = weightsList.length > 0 ? weightsList[0].valueKg : Number(userProfile.startWeight);
  const weightStartKg = recentWeights.length >= 2 ? recentWeights[0].valueKg : Number(userProfile.startWeight);
  const weightDeltaKg = +(weightEndKg - weightStartKg).toFixed(2);

  let outcome = "on_track";
  let proposedKcalDelta = 0;
  let decision = "not_applicable";

  if (avgAdherence < 70) {
    outcome = "low_adherence";
  } else if (recentWeights.length >= 2 && Math.abs(weightDeltaKg) < 0.25 && userProfile.goal !== "maintain") {
    outcome = "stalled_propose_adjust";
    proposedKcalDelta = userProfile.goal === "bulk" ? 150 : -150;
    decision = "pending";
  }

  const cycle = userProfile.currentCycle || buildDefaultCycle();
  const checkinPayload = {
    weekId,
    cycleNumber: cycle.cycleNumber || 1,
    cycleWeekIndex: getCycleWeekIndex(cycle, todayKey),
    evaluatedAt: serverTimestamp(),
    avgAdherence,
    weightStartKg,
    weightEndKg,
    weightDeltaKg,
    outcome,
    proposedKcalDelta,
    decision
  };

  await setDoc(doc(db, "users", currentUser.uid, "checkins", weekId), checkinPayload);
  latestCheckin = checkinPayload;
  renderCheckinCard();
}

async function resolveCheckinDecision(decision) {
  if (!latestCheckin || latestCheckin.decision !== "pending") return;
  const weekId = latestCheckin.weekId;

  // Update blindato: modifica esclusivamente 'decision'
  await updateDoc(doc(db, "users", currentUser.uid, "checkins", weekId), { decision });
  latestCheckin.decision = decision;

  if (decision === "accepted" && latestCheckin.proposedKcalDelta !== 0) {
    const prevAdj = activePlan && typeof activePlan.kcalAdjustment === "number" ? activePlan.kcalAdjustment : 0;
    const newAdj = clamp(prevAdj + latestCheckin.proposedKcalDelta, -1000, 1000);
    const baseEnergy = calculateEnergyProfile(userProfile);
    const newEffective = clamp(baseEnergy.baseTargetKcal + newAdj, 900, 6000);

    const newPlanRef = doc(collection(db, "users", currentUser.uid, "plans"));
    const planPayload = {
      createdAt: serverTimestamp(),
      source: "checkin_adjust",
      cycleNumber: latestCheckin.cycleNumber || 1,
      goal: userProfile.goal,
      mealsCount: Number(userProfile.mealsCount) || 5,
      baseTargetKcal: baseEnergy.baseTargetKcal,
      kcalAdjustment: newAdj,
      effectiveTargetKcal: newEffective,
      macros: baseEnergy.macros,
      bmr: baseEnergy.bmr,
      tdee: baseEnergy.tdee,
      bmi: baseEnergy.bmi
    };

    const batch = writeBatch(db);
    batch.set(newPlanRef, planPayload);
    batch.update(doc(db, "users", currentUser.uid), { activePlanId: newPlanRef.id });
    await batch.commit();

    activePlan = { id: newPlanRef.id, ...planPayload };
    userProfile.activePlanId = newPlanRef.id;
    renderProfileView();
    showToast(`Piano aggiornato (${latestCheckin.proposedKcalDelta > 0 ? "+" : ""}${latestCheckin.proposedKcalDelta} kcal/giorno)`);
  }

  renderCheckinCard();
}

// ================= PROFILO & BOTTOM SHEET EDUCATIVO (US-07) =================
function renderProfileView() {
  if (!userProfile) return;
  const energy = calculateEnergyProfile(userProfile);
  const goalNames = {
    cut: "Dimagrimento",
    recomp: "Ricomposizione",
    maintain: "Mantenimento",
    bulk: "Aumento peso"
  };

  document.getElementById("prof-name").textContent = userProfile.name;
  document.getElementById("prof-meta").textContent =
    `${userProfile.age} anni • ${userProfile.height} cm • ${userProfile.mealsCount} pasti/giorno`;
  document.getElementById("prof-goal-badge").textContent = goalNames[userProfile.goal] || "Piano";

  document.getElementById("prof-bmi").textContent = energy.bmi;
  document.getElementById("prof-bmr").textContent = `${energy.bmr}`;
  document.getElementById("prof-tdee").textContent = `${energy.tdee}`;
  document.getElementById("prof-kcal").textContent = `${energy.targetKcal}`;
  document.getElementById("prof-pro").textContent = `${energy.macros.protein}g Proteine`;
  document.getElementById("prof-carb").textContent = `${energy.macros.carbs}g Carbo`;
  document.getElementById("prof-fat").textContent = `${energy.macros.fat}g Grassi`;

  const ffToggle = document.getElementById("prof-fastfood-toggle");
  ffToggle.checked = Boolean(userProfile.includeFastFood) || (userProfile.habits || []).includes("fastfood");

  const hasCustomTimes = userProfile.customMealTimes && Object.keys(userProfile.customMealTimes).length > 0;
  document.getElementById("btn-reset-meal-times").classList.toggle("hidden", !hasCustomTimes);

  const tipsEl = document.getElementById("prof-tips-list");
  tipsEl.innerHTML = "";
  const habitTips = {
    skip_meals: "Hai indicato che salti spesso i pasti: usa gli spuntini rapidi per evitare cali di energia.",
    sweets: "Per la voglia di dolci, sfrutta la colazione dolce bilanciata invece di tagliare tutto.",
    fastfood: "Hai l'opzione Pasto fuori attiva a pranzo e cena per gestire le uscite senza stress.",
    evening_hunger: "Distribuisci bene le proteine tra colazione e pranzo per ridurre la fame serale.",
    low_water: "Tieni il tracker idratazione vicino ai pasti per arrivare facilmente a 8 bicchieri.",
    low_protein: `Il tuo target proteico giornaliero è ${energy.macros.protein}g: parti subito dalla colazione.`
  };

  const activeTips = (userProfile.habits || []).map((h) => habitTips[h]).filter(Boolean);
  if (activeTips.length === 0) {
    activeTips.push("Mantieni una costanza sopra l'80% durante le 4 settimane del ciclo e monitora il peso ogni settimana.");
  }
  activeTips.forEach((t) => {
    const li = document.createElement("li");
    li.textContent = t;
    tipsEl.appendChild(li);
  });
}

document.getElementById("prof-fastfood-toggle").addEventListener("change", async (e) => {
  const enabled = e.target.checked;
  userProfile.includeFastFood = enabled;
  const habitsSet = new Set(userProfile.habits || []);
  if (enabled) habitsSet.add("fastfood");
  else habitsSet.delete("fastfood");
  userProfile.habits = Array.from(habitsSet);

  await updateDoc(doc(db, "users", currentUser.uid), {
    includeFastFood: enabled,
    habits: userProfile.habits
  });
  renderMealsAndTrackers(selectedDateKey, 0);
  renderGuidesView();
  showToast(enabled ? "Opzione Pasto fuori attivata" : "Opzione Pasto fuori disattivata");
});

document.getElementById("btn-reset-meal-times").addEventListener("click", async () => {
  userProfile.customMealTimes = {};
  delete currentDayLog.mealTimesOverride;
  await Promise.all([
    updateDoc(doc(db, "users", currentUser.uid), { customMealTimes: {} }),
    persistDayLog(selectedDateKey)
  ]);
  renderProfileView();
  renderMealsAndTrackers(selectedDateKey, 0);
  showToast("Orari dei pasti ripristinati ai valori consigliati");
});

// Bottom Sheet Educativo (US-07 & US-08)
const sheetOverlay = document.getElementById("sheet-overlay");
const bottomSheet = document.getElementById("edu-bottom-sheet");

function openBottomSheet(badge, title, blocks) {
  document.getElementById("sheet-badge").textContent = badge;
  document.getElementById("sheet-title").textContent = title;
  const body = document.getElementById("sheet-body");
  body.innerHTML = blocks.map((b) => `
    <div class="edu-block">
      <span class="edu-block-label">${b.label}</span>
      <p>${b.text}</p>
    </div>
  `).join("");

  sheetOverlay.classList.remove("hidden");
  bottomSheet.classList.remove("hidden");
  if (window.gsap) {
    gsap.fromTo(bottomSheet, { y: 80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.25, ease: "power2.out" });
  }
}

function closeBottomSheet() {
  sheetOverlay.classList.add("hidden");
  bottomSheet.classList.add("hidden");
}

document.getElementById("btn-close-sheet").addEventListener("click", closeBottomSheet);
document.getElementById("btn-sheet-done").addEventListener("click", closeBottomSheet);
sheetOverlay.addEventListener("click", closeBottomSheet);

document.querySelectorAll("[data-metric]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.metric;
    const e = calculateEnergyProfile(userProfile);
    const map = {
      bmi: {
        badge: "Indice di Massa Corporea",
        title: `BMI: ${e.bmi}`,
        blocks: [
          { label: "Cos'è", text: "Il rapporto tra peso e altezza al quadrato. È un indicatore statistico iniziale, non distingue tra massa muscolare e massa grassa." },
          { label: "Sul tuo profilo", text: `Con ${userProfile.height} cm e ${userProfile.startWeight} kg il tuo BMI è ${e.bmi}. Lo usiamo insieme ad attività e obiettivo per calibrare il piano.` },
          { label: "A cosa ti serve", text: "Serve come bussola generale di salute, mentre i progressi reali li misuriamo su peso settimanale e aderenza." }
        ]
      },
      bmr: {
        badge: "Metabolismo Basale",
        title: `BMR: ${e.bmr} kcal`,
        blocks: [
          { label: "Cos'è", text: "L'energia minima che il tuo corpo consuma a riposo assoluto in 24 ore per funzioni vitali (respiro, cuore, cervello)." },
          { label: "Sul tuo profilo", text: `Stimato con la formula Mifflin-St Jeor sui tuoi dati anagrafici e fisici: ${e.bmr} kcal/giorno.` },
          { label: "Regola pratica", text: "Non scendere mai stabilmente sotto il tuo BMR: rallenterebbe energia, recupero e costanza." }
        ]
      },
      tdee: {
        badge: "Dispendio Energetico Totale",
        title: `TDEE: ${e.tdee} kcal`,
        blocks: [
          { label: "Cos'è", text: "Le calorie totali che bruci in una giornata tipo sommando BMR, movimento lavorativo (NEAT) e allenamenti." },
          { label: "Sul tuo profilo", text: `Con lavoro '${userProfile.work}' e ${userProfile.training} allenamenti/settimana, il tuo dispendio stimato è ${e.tdee} kcal.` },
          { label: "A cosa ti serve", text: "È il punto di equilibrio: mangiando intorno al TDEE mantieni il peso attuale." }
        ]
      },
      kcal: {
        badge: "Fabbisogno Giornaliero Piano",
        title: `Target: ${e.targetKcal} kcal`,
        blocks: [
          { label: "Come nasce", text: `Parte dal tuo TDEE (${e.tdee} kcal) adattato al tuo obiettivo (${userProfile.goal})${e.kcalAdjustment ? ` più aggiustamento check-in (${e.kcalAdjustment > 0 ? "+" : ""}${e.kcalAdjustment} kcal)` : ""}.` },
          { label: "Come usarlo", text: "Le porzioni dei tuoi pasti nella vista Oggi sono già scalate automaticamente su questo valore." }
        ]
      },
      protein: {
        badge: "Macronutriente Strutturale",
        title: `Proteine: ${e.macros.protein} g/giorno`,
        blocks: [
          { label: "Ruolo nel piano", text: "Proteggono la massa magra, aumentano il senso di sazietà e stabilizzano la glicemia tra un pasto e l'altro." },
          { label: "Dove le trovi", text: "Carne bianca, pesce, uova, yogurt greco, latticini magri, legumi e tofu distribuiti nei tuoi pasti." }
        ]
      },
      carbs: {
        badge: "Energia Primaria",
        title: `Carboidrati: ${e.macros.carbs} g/giorno`,
        blocks: [
          { label: "Ruolo nel piano", text: "Sono il carburante principale per cervello, lavoro e allenamento. Non vanno demonizzati ma dosati." },
          { label: "Dove li trovi", text: "Pasta, riso, pane, patate, avena, farro e frutta fresca." }
        ]
      },
      fat: {
        badge: "Ormoni & Assorbimento",
        title: `Grassi: ${e.macros.fat} g/giorno`,
        blocks: [
          { label: "Ruolo nel piano", text: "Essenziali per equilibrio ormonale, salute cellulare e assorbimento delle vitamine liposolubili." },
          { label: "Regola pratica", text: "Essendo molto densi (9 kcal/g), dosali con il cucchiaio (olio EVO, frutta secca) senza andare a occhio." }
        ]
      }
    };

    const item = map[key];
    if (item) openBottomSheet(item.badge, item.title, item.blocks);
  });
});

// ================= GUIDE / PILLOLE IN STRATEGIE (US-08) =================
function getReadGuidesSet() {
  if (!currentUser) return new Set();
  try {
    const raw = localStorage.getItem(`mangiatoia_guides_${currentUser.uid}`);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveReadGuideId(guideId) {
  if (!currentUser) return;
  const set = getReadGuidesSet();
  set.add(guideId);
  localStorage.setItem(`mangiatoia_guides_${currentUser.uid}`, JSON.stringify(Array.from(set)));
}

function renderGuidesView() {
  if (!userProfile) return;
  const readSet = getReadGuidesSet();
  const container = document.getElementById("guides-list");
  container.innerHTML = "";

  const sorted = [...GUIDES_CATALOG].sort((a, b) => Number(b.match(userProfile)) - Number(a.match(userProfile)));

  document.getElementById("guides-progress-badge").textContent = `${readSet.size} / ${GUIDES_CATALOG.length} lette`;
  document.getElementById("guides-progress-bar").style.width = `${Math.round((readSet.size / GUIDES_CATALOG.length) * 100)}%`;

  sorted.forEach((guide) => {
    const isRec = guide.match(userProfile);
    const isRead = readSet.has(guide.id);

    const card = document.createElement("article");
    card.className = `guide-card ${isRec ? "recommended" : ""} ${isRead ? "read" : ""}`;
    card.innerHTML = `
      <div class="guide-top">
        <div class="guide-badges">
          ${isRec ? `<span class="guide-rec-tag">✨ Consigliata per te</span>` : ""}
          ${isRead ? `<span class="guide-read-tag">Letta ✓</span>` : ""}
        </div>
      </div>
      <h3 class="guide-title">${guide.title}</h3>
      <p class="guide-preview">${guide.preview}</p>
    `;

    card.addEventListener("click", () => {
      saveReadGuideId(guide.id);
      renderGuidesView();
      openBottomSheet("Pillola Pratica", guide.title, guide.blocks);
    });

    container.appendChild(card);
  });
}