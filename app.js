import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword,
  createUserWithEmailAndPassword, GoogleAuthProvider, signInWithPopup, signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, collection, getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

function toDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

const todayKey = toDateKey(new Date());
let activeDateKey = todayKey;
let currentUser = null;
let userProfile = null;
let activeLog = { meals: {}, water: 0, energy: '' };
let loggedDatesCache = new Set();
let celebratedDays = new Set();
let noteTimers = {};
let isRegisterMode = false;
let wizardStep = 1;
let selectedHabits = new Set();
let selectedMealsCount = 5;

const authScreen = document.getElementById('auth-screen');
const wizardScreen = document.getElementById('wizard-screen');
const revealScreen = document.getElementById('reveal-screen');
const appShell = document.getElementById('app-shell');
const authError = document.getElementById('auth-error');

// === ANIMAZIONI GSAP HELPER ===
const hasGsap = () => typeof window.gsap !== 'undefined';

function popEl(el) {
  if (!hasGsap() || !el) return;
  window.gsap.fromTo(el, { scale: 0.9 }, { scale: 1, duration: 0.28, ease: "back.out(2.2)", clearProps: "transform" });
}

function animateBar(selector, pct) {
  if (hasGsap()) {
    window.gsap.to(selector, { width: `${pct}%`, duration: 0.45, ease: "power2.out" });
  } else {
    const el = document.querySelector(selector);
    if (el) el.style.width = `${pct}%`;
  }
}

function animateWizardStep(stepEl, direction = 1) {
  if (!hasGsap() || !stepEl) return;
  const xOffset = direction >= 0 ? 42 : -42;
  window.gsap.fromTo(stepEl, { opacity: 0, x: xOffset }, { opacity: 1, x: 0, duration: 0.36, ease: "power3.out" });
  const items = stepEl.querySelectorAll('.anim-item');
  if (items.length) {
    window.gsap.fromTo(
      items,
      { opacity: 0, y: 14, scale: 0.98 },
      { opacity: 1, y: 0, scale: 1, duration: 0.34, stagger: 0.05, ease: "back.out(1.2)", clearProps: "transform" }
    );
  }
}

function animateMealsList(direction = 0) {
  if (!hasGsap()) return;
  const cards = document.querySelectorAll('#meals-container .meal-card');
  if (!cards.length) return;
  const xOffset = direction === 0 ? 0 : (direction > 0 ? 32 : -32);
  window.gsap.fromTo(
    cards,
    { opacity: 0, x: xOffset, y: direction === 0 ? 12 : 0 },
    { opacity: 1, x: 0, y: 0, duration: 0.34, stagger: 0.05, ease: "power2.out", clearProps: "transform" }
  );
}

function animateCounter(el, target, decimals = 0, suffix = '') {
  if (!hasGsap()) { el.textContent = `${target.toFixed(decimals)}${suffix}`; return; }
  const obj = { val: 0 };
  window.gsap.to(obj, {
    val: target, duration: 1.15, ease: "power2.out",
    onUpdate: () => { el.textContent = `${obj.val.toFixed(decimals)}${suffix}`; }
  });
}

function fireConfetti() {
  if (typeof window.confetti !== 'function') return;
  window.confetti({
    particleCount: 75, spread: 68, origin: { y: 0.62 },
    colors: ['#1b4332', '#2d6a4f', '#52b788', '#e07a5f', '#f4a261']
  });
}

// === ILLUSTRAZIONI SVG PER STEP WIZARD (US-03) ===
const WIZARD_SVGS = {
  1: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="28" fill="#e8f3ee"/><circle cx="32" cy="24" r="9" fill="#2d6a4f"/><path d="M18 48c0-7.7 6.3-13 14-13s14 5.3 14 13" stroke="#1b4332" stroke-width="4" stroke-linecap="round"/></svg>`,
  2: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="28" fill="#e8f3ee"/><path d="M35 16l-11 18h9l-4 14 14-20h-9l1-12z" fill="#e07a5f" stroke="#1b4332" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  3: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="28" fill="#e8f3ee"/><circle cx="32" cy="34" r="14" fill="#fff" stroke="#1b4332" stroke-width="3"/><path d="M24 34a8 8 0 0 1 16 0" fill="#52b788"/><path d="M28 24c0-3 2-5 4-5s4 2 4 5" stroke="#e07a5f" stroke-width="3" stroke-linecap="round"/></svg>`,
  4: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="28" fill="#e8f3ee"/><circle cx="32" cy="32" r="16" stroke="#2d6a4f" stroke-width="3"/><circle cx="32" cy="32" r="9" stroke="#e07a5f" stroke-width="3"/><circle cx="32" cy="32" r="3.5" fill="#1b4332"/></svg>`,
  5: `<svg viewBox="0 0 64 64" fill="none"><circle cx="32" cy="32" r="28" fill="#e8f3ee"/><circle cx="32" cy="32" r="16" fill="#fff" stroke="#1b4332" stroke-width="3"/><path d="M32 22v10l7 4" stroke="#e07a5f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
};

// === MOTORE DI CALCOLO & SUGGERIMENTO ===
function round5(n) { return Math.max(5, Math.round(n / 5) * 5); }

function calculateEnergyProfile(p) {
  const bmr = p.sex === 'M'
    ? (10 * p.startWeight) + (6.25 * p.height) - (5 * p.age) + 5
    : (10 * p.startWeight) + (6.25 * p.height) - (5 * p.age) - 161;

  const workMult = { sedentario: 1.25, misto: 1.36, attivo: 1.48, pesante: 1.65 }[p.work] || 1.36;
  const trainAdd = { '0': 0, '2': 0.08, '4': 0.16, '6': 0.24 }[String(p.training)] || 0;
  const tdee = Math.round(bmr * (workMult + trainAdd));

  const goalFactor = { bulk: 1.12, maintain: 1.0, recomp: 0.95, cut: 0.85 }[p.goal] || 1.0;
  const targetKcal = Math.round((tdee * goalFactor) / 10) * 10;

  const protPerKg = (p.goal === 'cut' || p.goal === 'recomp') ? 2.0 : 1.8;
  const protein = Math.round(p.startWeight * protPerKg);
  const fat = Math.round((targetKcal * 0.28) / 9);
  const carbs = Math.max(80, Math.round((targetKcal - (protein * 4) - (fat * 9)) / 4));
  const bmi = +(p.startWeight / Math.pow(p.height / 100, 2)).toFixed(1);

  return { bmi, bmr: Math.round(bmr), tdee, targetKcal, protein, fat, carbs };
}

function getGoalRecommendation(height, weight, training) {
  const bmi = +(weight / Math.pow(height / 100, 2)).toFixed(1);
  const idealMid = +(21.5 * Math.pow(height / 100, 2)).toFixed(1);
  if (bmi < 18.8) {
    return {
      goal: 'bulk',
      target: Math.round(Math.max(weight + 4, +(19.8 * Math.pow(height / 100, 2)).toFixed(1)) * 2) / 2,
      text: `Con un BMI di <strong>${bmi}</strong> sei in fascia sottopeso. Ti consigliamo un <strong>aumento di peso graduale</strong> per recuperare energia, regolarità e tono.`
    };
  }
  if (bmi >= 25.5) {
    return {
      goal: 'cut',
      target: Math.round(Math.max(idealMid, +(weight - 5).toFixed(1)) * 2) / 2,
      text: `Con un BMI di <strong>${bmi}</strong> ti consigliamo un <strong>dimagrimento graduale (-15%)</strong> sostenibile nel tempo senza tagli drastici.`
    };
  }
  if (Number(training) >= 2) {
    return {
      goal: 'recomp',
      target: weight,
      text: `Con un BMI di <strong>${bmi}</strong> (normopeso) e allenamento regolare, la <strong>ricomposizione corporea</strong> è ideale per migliorare tono e definizione.`
    };
  }
  return {
    goal: 'maintain',
    target: weight,
    text: `Con un BMI di <strong>${bmi}</strong> sei già in fascia normopeso. Ti consigliamo il <strong>mantenimento</strong> per stabilizzare energia e abitudini.`
  };
}

function buildMealsForProfile(p, calc) {
  const count = p.mealsCount || 5;
  const s = Math.max(0.65, Math.min(1.5, calc.targetKcal / 2150));
  const mainBoost = count === 3 ? 1.22 : (count === 4 ? 1.11 : 1.0);
  const sm = s * mainBoost;

  const mcOpt = {
    label: '🍔 Fuori / Fast Food',
    isMc: true,
    html: '<ul><li><strong>Bilanciata:</strong> 1 panino con carne/pollo (es. McChicken, Crispy McBacon) + patatine piccole o insalata</li><li><strong>Gourmet:</strong> 1 panino grande + insalata mista (1 bustina olio EVO)</li></ul><div class="note-box">Sempre Acqua o Bibita Zero. Max 1–2 volte/settimana.</div>'
  };

  const pranzoOpts = [
    {
      label: 'Pasta / Riso',
      html: `<ul><li><strong>${round5(90 * sm)} g</strong> pasta, riso o farro + verdure</li><li><strong>1 proteina:</strong> ${round5(100 * sm)} g tonno / pollo / macinato magro / ricotta + 20 g parmigiano / ${round5(110 * sm)} g salmone</li><li><strong>${round5(15 * sm)} g</strong> olio EVO + ${round5(15 * sm)} g parmigiano</li></ul>`
    },
    {
      label: 'Piadina / Panino',
      html: `<ul><li><strong>1 piadina</strong> (${round5(75 * sm)} g) o pane</li><li><strong>${round5(100 * sm)} g</strong> pollo/tacchino + <strong>${round5(40 * sm)} g</strong> mozzarella o spalmabile</li><li>Verdure + <strong>${round5(10 * sm)} g</strong> olio EVO + 1 frutto</li></ul>`
    },
    {
      label: 'Piatto freddo',
      html: `<ul><li><strong>${round5(90 * sm)} g</strong> riso, cous cous o pasta fredda</li><li><strong>${round5(100 * sm)} g</strong> tonno, pollo, feta o mozzarella</li><li>Verdure + <strong>${round5(15 * sm)} g</strong> olio EVO</li></ul>`
    }
  ];
  if (p.includeFastFood) pranzoOpts.push(mcOpt);

  const cenaOpts = [
    {
      label: 'Completa a casa',
      html: `<ul><li><strong>Proteina:</strong> ${round5(140 * sm)} g carne bianca/magra | ${round5(170 * sm)} g pesce bianco | 2 uova + ${round5(40 * sm)} g bresaola/crudo</li><li><strong>Carboidrati:</strong> ${round5(80 * sm)} g pane | ${round5(270 * sm)} g patate | ${round5(70 * sm)} g riso/pasta</li><li><strong>Contorno:</strong> verdure + <strong>${round5(15 * sm)} g</strong> olio EVO</li></ul>`
    }
  ];
  if (p.includeFastFood) cenaOpts.push(mcOpt);

  return {
    colazione: {
      title: 'Colazione', kcal: `~${Math.round(calc.targetKcal * (count === 3 ? 0.26 : 0.22))} kcal`,
      options: [
        { label: 'A • Dolce', html: `<ul><li><strong>${round5(200 * sm)} ml</strong> latte + <strong>${round5(50 * sm)} g</strong> pane o fette biscottate</li><li><strong>${round5(50 * sm)} g</strong> ricotta + <strong>${round5(20 * sm)} g</strong> marmellata + <strong>${round5(10 * sm)} g</strong> frutta secca</li></ul>` },
        { label: 'B • Yogurt', html: `<ul><li><strong>${round5(170 * sm)} g</strong> yogurt greco + <strong>${round5(50 * sm)} g</strong> avena/muesli</li><li><strong>${round5(15 * sm)} g</strong> cioccolato fondente (o miele) + <strong>${round5(10 * sm)} g</strong> frutta secca</li></ul>` },
        { label: 'C • Salata', html: `<ul><li><strong>${round5(70 * sm)} g</strong> pane + <strong>${round5(50 * sm)} g</strong> prosciutto/fesa + <strong>${round5(30 * sm)} g</strong> formaggio</li><li><strong>${round5(150 * sm)} ml</strong> latte o cappuccino</li></ul>` }
      ]
    },
    spuntino1: {
      title: 'Spuntino 1', kcal: `~${Math.round(calc.targetKcal * 0.11)} kcal`,
      options: [
        { label: 'Frutta & Secca', html: `<ul><li><strong>1 frutto medio</strong> + <strong>${round5(25 * s)} g</strong> frutta secca</li></ul>` },
        { label: 'Yogurt & Taralli', html: `<ul><li><strong>${round5(150 * s)} g</strong> yogurt + <strong>${round5(30 * s)} g</strong> taralli o cracker</li></ul>` }
      ]
    },
    pranzo: { title: 'Pranzo', kcal: `~${Math.round(calc.targetKcal * (count === 3 ? 0.39 : 0.31))} kcal`, options: pranzoOpts },
    spuntino2: {
      title: 'Spuntino 2', kcal: `~${Math.round(calc.targetKcal * 0.11)} kcal`,
      options: [
        { label: 'Parmigiano', html: `<ul><li><strong>${round5(30 * s)} g</strong> parmigiano/grana + <strong>${round5(35 * s)} g</strong> pane o taralli</li></ul>` },
        { label: 'Burro arachidi', html: `<ul><li><strong>${round5(40 * s)} g</strong> pane + <strong>${round5(20 * s)} g</strong> burro d’arachidi + 1 cucchiaino miele</li></ul>` },
        { label: 'Al volo', html: `<ul><li><strong>1 yogurt da bere</strong> + <strong>${round5(20 * s)} g</strong> frutta secca</li></ul>` }
      ]
    },
    cena: { title: 'Cena', kcal: `~${Math.round(calc.targetKcal * (count === 3 ? 0.35 : 0.25))} kcal`, options: cenaOpts }
  };
}

function getScheduleForProfile(p) {
  const count = p.mealsCount || 5;
  const mode = p.scheduleType === 'shifts' ? (p.shift || 'mattina') : p.scheduleType;
  const base = {
    fixed: [
      { id: 'colazione', time: '07:30 • Mattina' },
      { id: 'spuntino1', time: '10:30 • Metà mattina' },
      { id: 'pranzo', time: '13:00 • Pranzo' },
      { id: 'spuntino2', time: '16:30 • Pomeriggio' },
      { id: 'cena', time: '20:00 • Cena' }
    ],
    smart: [
      { id: 'colazione', time: '08:30 • Prima di iniziare' },
      { id: 'spuntino1', time: '11:00 • Pausa caffè' },
      { id: 'pranzo', time: '13:30 • Pausa pranzo' },
      { id: 'spuntino2', time: '17:00 • Metà pomeriggio' },
      { id: 'cena', time: '20:15 • Cena' }
    ],
    mattina: [
      { id: 'colazione', time: '07:45 • Prima del turno' },
      { id: 'spuntino1', time: '11:00 • Metà mattina' },
      { id: 'pranzo', time: '13:30 • Pausa lavoro' },
      { id: 'spuntino2', time: '16:30 • In turno' },
      { id: 'cena', time: '19:45 • A casa' }
    ],
    pomeriggio: [
      { id: 'colazione', time: '08:30 • A casa' },
      { id: 'pranzo', time: '11:30 • Pranzo anticipato' },
      { id: 'spuntino1', time: '15:30 • In turno' },
      { id: 'spuntino2', time: '18:30 • Pausa lavoro' },
      { id: 'cena', time: '21:30 • Al rientro' }
    ],
    sera: [
      { id: 'colazione', time: '09:30 • A casa' },
      { id: 'pranzo', time: '13:30 • A casa' },
      { id: 'spuntino1', time: '18:00 • In turno' },
      { id: 'cena', time: '20:30 • Pausa lavoro' },
      { id: 'spuntino2', time: '23:00 • Se hai fame' }
    ]
  }[mode] || [];

  if (count === 3) return base.filter(x => x.id !== 'spuntino1' && x.id !== 'spuntino2');
  if (count === 4) return base.filter(x => x.id !== 'spuntino1');
  return base;
}

const HABIT_ADVICE = {
  salto_pasti: '<strong>Salto pasti:</strong> tieni sempre in borsa uno spuntino tascabile (frutta secca o parmigiano) per evitare buchi di 6+ ore.',
  zuccheri: '<strong>Troppi zuccheri:</strong> mantieni il gusto dolce a colazione ma abbinalo sempre a proteine e grassi buoni per evitare cali di energia.',
  fastfood: '<strong>Pasti fuori:</strong> non serve vietarli, basta gestirli 1–2 volte a settimana scegliendo panini proteici ed evitando bibite zuccherate.',
  fame_sera: '<strong>Fame serale:</strong> spesso è il segnale che hai mangiato troppo poco a colazione o pranzo. Completa i primi pasti della giornata.',
  poca_acqua: '<strong>Idratazione:</strong> tieni una borraccia da 500 ml sempre visibile (obiettivo: 3–4 borracce al giorno).',
  poche_proteine: '<strong>Proteine:</strong> inserisci una piccola fonte proteica in ogni pasto principale, anche quando mangi la pasta.'
};

// === CONTENUTI EDUCATIVI PROFILO (US-07) ===
function getMetricEducation(metricKey, p, calc) {
  const workDesc = {
    sedentario: 'un lavoro sedentario (NEAT basso)',
    misto: 'un lavoro misto tra scrivania e spostamenti (NEAT moderato)',
    attivo: 'un lavoro in piedi e dinamico (NEAT alto, incide moltissimo!)',
    pesante: 'un lavoro fisico intenso (NEAT molto alto)'
  }[p.work] || 'il tuo movimento quotidiano (NEAT)';

  const trainDesc = p.training > 0
    ? `più i tuoi ${p.training === 2 ? '1–2' : p.training === 4 ? '3–4' : '5+'} allenamenti settimanali`
    : 'senza allenamenti strutturati al momento';

  const goalDesc = {
    bulk: 'surplus graduale (+12%) per prendere peso senza appesantirti',
    maintain: 'pareggio calorico (0%) per stabilizzare peso ed energia',
    recomp: 'leggero deficit (-5%) con proteine alte per migliorare tono e composizione',
    cut: 'deficit sostenibile (-15%) per dimagrire senza fame eccessiva'
  }[p.goal] || 'il tuo obiettivo attuale';

  const bmiBand = calc.bmi < 18.5 ? 'sottopeso' : (calc.bmi < 25 ? 'normopeso' : (calc.bmi < 30 ? 'sovrappeso' : 'fascia alta'));

  const map = {
    bmi: {
      kicker: 'Indice di Massa Corporea',
      title: `BMI — ${calc.bmi} (${bmiBand})`,
      simple: 'Al netto della sigla, è il rapporto tra il tuo peso e la tua altezza. È una bussola iniziale, non un giudizio estetico.',
      yours: `Con ${p.startWeight} kg per ${p.height} cm rientri in fascia <strong>${bmiBand}</strong>. Non distingue tra muscolo e grasso, per questo lo usiamo solo insieme al tuo stile di vita.`,
      why: 'Serve a orientare in sicurezza la direzione iniziale del piano evitando obiettivi troppo aggressivi o non salutistici.'
    },
    bmr: {
      kicker: 'Metabolismo Basale (Mifflin-St Jeor)',
      title: `BMR — ${calc.bmr} kcal`,
      simple: 'È l’energia minima che il tuo corpo brucia a riposo assoluto (respirazione, organi, temperatura) anche se restassi a letto tutto il giorno.',
      yours: `È calcolato su età (${p.age} anni), altezza (${p.height} cm), peso (${p.startWeight} kg) e sesso biologico.`,
      why: 'È il pavimento sotto il quale non scendiamo mai: mangiare meno del proprio BMR a lungo termine porta stanchezza e abbandono.'
    },
    tdee: {
      kicker: 'Dispendio Energetico Totale Giornaliero',
      title: `TDEE — ${calc.tdee} kcal`,
      simple: 'È la benzina totale che consumi davvero in una giornata tipo. È il numero più importante da conoscere.',
      yours: `Unisce il tuo <strong>BMR (${calc.bmr} kcal)</strong> al consumo legato a <strong>${workDesc}</strong>, ${trainDesc}.`,
      why: 'È il punto di partenza esatto: se mangi intorno al TDEE mantieni il peso; sopra prendi peso, sotto dimagrisci.'
    },
    kcal: {
      kicker: 'Fabbisogno Target del Piano',
      title: `Kcal Target — ${calc.targetKcal} kcal/giorno`,
      simple: 'È il budget energetico giornaliero su cui sono scalate tutte le grammature dei tuoi pasti.',
      yours: `Parte dal tuo TDEE (${calc.tdee} kcal) e applica un <strong>${goalDesc}</strong>, distribuito su <strong>${p.mealsCount || 5} pasti</strong>.`,
      why: 'Non serve inseguire la singola caloria: se segui le porzioni indicate raggiungi questo target in automatico.'
    },
    prot: {
      kicker: 'Macronutriente Plastico',
      title: `Proteine — ${calc.protein} g/giorno`,
      simple: 'Sono i "mattoni" per muscoli, tono e sazietà. Ogni grammo fornisce 4 kcal.',
      yours: `Nel tuo piano sono impostate a <strong>${(p.goal === 'cut' || p.goal === 'recomp') ? '2,0' : '1,8'} g per kg</strong> di peso corporeo, distribuite tra colazione, pranzo e cena.`,
      why: 'Ti aiutano a preservare la massa magra e a ridurre gli attacchi di fame nervosa tra un pasto e l’altro.'
    },
    carb: {
      kicker: 'Macronutriente Energetico',
      title: `Carboidrati — ${calc.carbs} g/giorno`,
      simple: 'Sono il carburante principale per cervello, lavoro e allenamento (pasta, pane, riso, patate, frutta). Forniscono 4 kcal/g.',
      yours: `Coprono la quota energetica restante dopo proteine e grassi, garantendoti energia stabile per affrontare la giornata.`,
      why: 'Non vanno eliminati: tagliarli a zero svuota le riserve di glicogeno e ti fa sentire subito spossato.'
    },
    fat: {
      kicker: 'Macronutriente Ormonale',
      title: `Grassi buoni — ${calc.fat} g/giorno`,
      simple: 'Fondamentali per ormoni, assorbimento vitamine e gusto dei piatti (olio EVO, frutta secca, pesce azzurro). Forniscono 9 kcal/g.',
      yours: `Rappresentano circa il <strong>28%</strong> delle tue calorie giornaliere, una quota equilibrata e salutistica.`,
      why: 'Dosarli con attenzione (soprattutto l’olio EVO) è la chiave per rendere il piano preciso senza rinunciare al sapore.'
    }
  };
  return map[metricKey] || null;
}

// === CATALOGO 6 PILLOLE STRATEGIE (US-08) ===
const GUIDES_CATALOG = [
  {
    id: 'bilancia',
    icon: '⚖️',
    time: '1 min',
    title: 'Come pesarsi senza farsi ingannare',
    sub: 'Oscillazioni di acqua e glicogeno vs trend reale',
    isRecommended: () => false,
    kicker: 'Monitoraggio • Ritenzione & Glicogeno',
    blocks: [
      { lbl: 'Il meccanismo tecnico', text: 'Il peso corporeo può oscillare di <strong>0,5–1,5 kg in 24 ore</strong> per ritenzione idrica, sale, ciclo o scorte di <strong>glicogeno</strong> (ogni grammo di carboidrati immagazzinato lega circa 3 g d’acqua).' },
      { lbl: 'In parole semplici', text: 'Se domani pesi 800 g in più dopo una pizza, non hai messo grasso: hai solo trattenuto temporaneamente più acqua.' },
      { lbl: 'In pratica, cosa fare', list: ['Pesati <strong>1 volta a settimana</strong> (o 2–3 volte guardando la media), sempre al mattino a digiuno dopo il bagno.', 'Valuta il trend su finestre di <strong>almeno 2 settimane</strong>, mai sul singolo giorno.'] }
    ]
  },
  {
    id: 'sostituzioni',
    icon: '🔄',
    time: '1 min',
    title: 'Sostituzioni rapide equivalenti',
    sub: 'Cambia ingrediente senza rovinare i macro',
    isRecommended: p => (p.habits || []).includes('poche_proteine') || (p.habits || []).includes('salto_pasti'),
    kicker: 'Flessibilità • Macronutrienti Intercambiabili',
    blocks: [
      { lbl: 'Il meccanismo tecnico', text: 'A parità di <strong>macronutrienti</strong> (proteine, carboidrati, grassi), il corpo risponde in modo equivalente anche se cambi alimento.' },
      { lbl: 'In parole semplici', text: 'Non hai il pollo in frigo o non ti va la pasta? Puoi scambiare la fonte restando perfettamente in piano.' },
      { lbl: 'Scambi rapidi a pari porzione', list: ['<strong>Carboidrati:</strong> 80 g pasta/riso/farro ≈ 100 g pane ≈ 300 g patate.', '<strong>Proteine:</strong> 100 g pollo/tacchino ≈ 120 g pesce bianco ≈ 100 g tonno naturale ≈ 2 uova.', '<strong>Grassi:</strong> 10 g olio EVO (1 cucchiaio) ≈ 15 g mandorle/noci ≈ 40 g avocado.'] }
    ]
  },
  {
    id: 'turni',
    icon: '🕒',
    time: '1 min',
    title: 'Gestire turni e orari irregolari',
    sub: 'Ritmo circadiano, NEAT e incastro pasti',
    isRecommended: p => p.scheduleType === 'shifts' || (p.habits || []).includes('salto_pasti'),
    kicker: 'Stile di vita • Ritmo Circadiano & NEAT',
    blocks: [
      { lbl: 'Il meccanismo tecnico', text: 'Lavorare su turni altera il <strong>ritmo circadiano</strong> e sposta la finestra di fame, ma ciò che conta per il peso resta il <strong>bilancio energetico delle 24 ore</strong>.' },
      { lbl: 'In parole semplici', text: 'Non importa se pranzi alle 11:30 o ceni alle 21:30: importa non arrivare stremato dopo 7 ore di digiuno.' },
      { lbl: 'In pratica, cosa fare', list: ['Usa il selettore <strong>Mattina / Pomeriggio / Sera</strong> in alto per adattare gli orari.', 'Tieni sempre uno <strong>spuntino tascabile</strong> (frutta secca, parmigiano, yogurt da bere) per i turni più lunghi.'] }
    ]
  },
  {
    id: 'pasti_fuori',
    icon: '🍔',
    time: '1 min',
    title: 'Cene fuori, pizza e Fast Food con criterio',
    sub: 'Densità calorica e bilancio settimanale',
    isRecommended: p => !!p.includeFastFood || (p.habits || []).includes('fastfood'),
    kicker: 'Realismo • Densità Calorica',
    blocks: [
      { lbl: 'Il meccanismo tecnico', text: 'I pasti fuori casa hanno un’alta <strong>densità calorica</strong> (più kcal in poco volume, soprattutto da salse, fritture e bevande zuccherate).' },
      { lbl: 'In parole semplici', text: 'Non serve rinunciare alla vita sociale: basta gestire 1–2 pasti fuori a settimana con due accortezze intelligenti.' },
      { lbl: 'In pratica, cosa fare', list: ['Scegli una fonte proteica chiara (panino con carne/pollo, pizza semplice con prosciutto/tonno/bresaola).', 'Preferisci sempre <strong>Acqua o Bibite Zero</strong>: risparmi 200–300 kcal liquide inutili.', 'Segnalo nel diario come <strong>Variante</strong> (senza saltare il pasto successivo per "punizione").'] }
    ]
  },
  {
    id: 'crudo_occhio',
    icon: '🍝',
    time: '1 min',
    title: 'Pesi a crudo e porzioni a occhio',
    sub: 'Variazione in cottura e stima fuori casa',
    isRecommended: () => false,
    kicker: 'Pratica • Cottura & Stima Visiva',
    blocks: [
      { lbl: 'Il meccanismo tecnico', text: 'In cottura pasta e riso assorbono acqua (peso <strong>×2,2 / ×2,5</strong>), mentre carne e pesce perdono acqua (peso <strong>−20% / −25%</strong>).' },
      { lbl: 'In parole semplici', text: 'Per questo le grammature del piano sono sempre <strong>a crudo</strong>: è l’unico modo per non fare errori grossolani.' },
      { lbl: 'Come regolarti fuori casa (senza bilancia)', list: ['<strong>1 palmo della mano</strong> (spessore incluso) ≈ 120–140 g di carne o pesce.', '<strong>1 pugno chiuso</strong> ≈ 80–90 g di pasta/riso a crudo.', '<strong>1 pollice</strong> ≈ 10–15 g di olio EVO o burro d’arachidi.'] }
    ]
  },
  {
    id: 'regola_80_20',
    icon: '🧭',
    time: '1 min',
    title: 'Dopo una giornata "no": la regola dell’80/20',
    sub: 'Aderenza media settimanale vs perfezionismo',
    isRecommended: p => (p.habits || []).includes('fame_sera') || (p.habits || []).includes('zuccheri'),
    kicker: 'Mindset • Aderenza Sostenibile',
    blocks: [
      { lbl: 'Il meccanismo tecnico', text: 'I risultati dipendono dall’<strong>aderenza media settimanale</strong> (regola 80/20), non dalla perfezione del singolo giorno.' },
      { lbl: 'In parole semplici', text: 'Il vero nemico non è la cena fuori, ma il pensiero "ormai ho rovinato tutto, riprendo lunedì".' },
      { lbl: 'In pratica, cosa fare', list: ['Se hai saltato un pasto o esagerato a cena, <strong>riparti normalmente dal pasto successivo</strong> senza digiuni punitivi.', 'Punta a mantenere un’aderenza media intorno all’<strong>80%</strong>: è più che sufficiente per vedere risultati stabili.'] }
    ]
  }
];

// === PERSISTENZA LOCALE GUIDE (US-08 — ISOLATA PER UID) ===
function getGuidesStorageKey() {
  return currentUser ? `mangiatoia_guides_${currentUser.uid}` : null;
}

function getReadGuidesSet() {
  const key = getGuidesStorageKey();
  if (!key) return new Set();
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.filter(id => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

function saveReadGuidesSet(set) {
  const key = getGuidesStorageKey();
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {}
}

// === BOTTOM SHEET CONTROLLER (US-07 & US-08) ===
const sheetOverlay = document.getElementById('sheet-overlay');
const bottomSheet = document.getElementById('bottom-sheet');

function openBottomSheet({ kicker, title, bodyHtml, footerHtml }) {
  document.getElementById('sheet-kicker').textContent = kicker || '';
  document.getElementById('sheet-title').textContent = title || '';
  document.getElementById('sheet-body').innerHTML = bodyHtml || '';
  const footer = document.getElementById('sheet-footer');
  footer.innerHTML = footerHtml || '<button type="button" class="btn-primary full" id="sheet-ok-btn">Ho capito</button>';

  sheetOverlay.classList.remove('hidden');
  bottomSheet.classList.remove('hidden');
  document.body.classList.add('sheet-open');

  if (hasGsap()) {
    window.gsap.fromTo(sheetOverlay, { opacity: 0 }, { opacity: 1, duration: 0.2 });
    window.gsap.fromTo(bottomSheet, { y: '100%' }, { y: '0%', duration: 0.32, ease: "power3.out" });
  }
}

function closeBottomSheet() {
  if (bottomSheet.classList.contains('hidden')) return;
  document.body.classList.remove('sheet-open');
  if (hasGsap()) {
    window.gsap.to(sheetOverlay, { opacity: 0, duration: 0.18 });
    window.gsap.to(bottomSheet, {
      y: '100%', duration: 0.22, ease: "power2.in",
      onComplete: () => {
        sheetOverlay.classList.add('hidden');
        bottomSheet.classList.add('hidden');
      }
    });
  } else {
    sheetOverlay.classList.add('hidden');
    bottomSheet.classList.add('hidden');
  }
}

sheetOverlay.addEventListener('click', closeBottomSheet);
document.getElementById('sheet-close-btn').addEventListener('click', closeBottomSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeBottomSheet(); });

function openMetricSheet(metricKey) {
  if (!userProfile) return;
  const calc = calculateEnergyProfile(userProfile);
  const info = getMetricEducation(metricKey, userProfile, calc);
  if (!info) return;

  const bodyHtml = `
    <div class="edu-block">
      <div class="edu-block-lbl">In parole semplici</div>
      <p>${info.simple}</p>
    </div>
    <div class="edu-block highlight">
      <div class="edu-block-lbl">Cosa c'è dentro per te</div>
      <p>${info.yours}</p>
    </div>
    <div class="edu-block">
      <div class="edu-block-lbl">Perché ti serve saperlo</div>
      <p>${info.why}</p>
    </div>
  `;
  openBottomSheet({ kicker: info.kicker, title: info.title, bodyHtml });
}

function openGuideSheet(guideId) {
  const guide = GUIDES_CATALOG.find(g => g.id === guideId);
  if (!guide) return;
  const readSet = getReadGuidesSet();
  const isRead = readSet.has(guide.id);

  const bodyHtml = guide.blocks.map((b, idx) => `
    <div class="edu-block ${idx === guide.blocks.length - 1 ? 'highlight' : ''}">
      <div class="edu-block-lbl">${b.lbl}</div>
      ${b.text ? `<p>${b.text}</p>` : ''}
      ${b.list ? `<ul>${b.list.map(item => `<li>${item}</li>`).join('')}</ul>` : ''}
    </div>
  `).join('');

  const footerHtml = `
    <button type="button" class="btn-primary full" data-toggle-guide-read="${guide.id}">
      ${isRead ? 'Letta ✓ (Segna come da leggere)' : 'Segna come letta ✓'}
    </button>
  `;
  openBottomSheet({ kicker: guide.kicker, title: `${guide.icon} ${guide.title}`, bodyHtml, footerHtml });
}

// === DAILY LOGS & STREAK (IN-MEMORY CACHE) ===
function normalizeLogData(raw) {
  if (!raw) return { meals: {}, water: 0, energy: '' };
  const meals = raw.meals ? { ...raw.meals } : {};
  if (raw.done && !raw.meals) {
    Object.keys(raw.done).forEach(k => {
      if (raw.done[k]) meals[k] = { status: 'planned', note: '' };
    });
  }
  return { meals, water: Number(raw.water) || 0, energy: raw.energy || '' };
}

function isLogActive(log) {
  return Object.values(log.meals || {}).some(m => m && m.status) || (log.water || 0) > 0;
}

async function initStreakCache() {
  if (!currentUser) return;
  loggedDatesCache.clear();
  const snap = await getDocs(collection(db, 'users', currentUser.uid, 'dailyLogs'));
  snap.forEach(d => {
    if (isLogActive(normalizeLogData(d.data()))) loggedDatesCache.add(d.id);
  });
  recalcStreakFromCache();
}

function recalcStreakFromCache() {
  let streak = 0;
  const cursor = new Date();
  if (!loggedDatesCache.has(toDateKey(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (loggedDatesCache.has(toDateKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const badge = document.getElementById('streak-badge');
  const prevText = badge.textContent;
  badge.textContent = `🔥 ${streak}`;
  if (prevText !== badge.textContent) popEl(badge);
}

async function loadLogForDate(dateKey, direction = 0) {
  activeDateKey = dateKey;
  const logSnap = await getDoc(doc(db, 'users', currentUser.uid, 'dailyLogs', dateKey));
  activeLog = normalizeLogData(logSnap.exists() ? logSnap.data() : null);
  renderDateBar(direction);
  renderTrackers();
  renderMeals(calculateEnergyProfile(userProfile), true, direction);
}

async function saveActiveLog() {
  if (isLogActive(activeLog)) loggedDatesCache.add(activeDateKey);
  else loggedDatesCache.delete(activeDateKey);
  recalcStreakFromCache();
  await setDoc(doc(db, 'users', currentUser.uid, 'dailyLogs', activeDateKey), activeLog, { merge: true });
}

function renderDateBar(direction = 0) {
  const lbl = document.getElementById('date-label');
  const todayBtn = document.getElementById('date-today-btn');
  const nextBtn = document.getElementById('date-next');

  const isToday = activeDateKey === todayKey;
  nextBtn.disabled = isToday;
  todayBtn.classList.toggle('hidden', isToday);

  if (isToday) {
    lbl.textContent = 'Oggi';
  } else {
    const [y, m, d] = activeDateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    lbl.textContent = dt.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  if (direction !== 0 && hasGsap()) {
    window.gsap.fromTo(lbl, { opacity: 0, x: direction * 16 }, { opacity: 1, x: 0, duration: 0.25, ease: "power2.out" });
  }
}

function renderTrackers() {
  const w = activeLog.water || 0;
  document.getElementById('water-count').textContent = `${w} / 8`;
  animateBar('#water-bar', Math.min(100, (w / 8) * 100));
  document.querySelectorAll('.energy-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.energy === activeLog.energy);
  });
}

// === DATE & TRACKER EVENTS ===
document.getElementById('date-prev').addEventListener('click', () => {
  const [y, m, d] = activeDateKey.split('-').map(Number);
  loadLogForDate(toDateKey(new Date(y, m - 1, d - 1)), -1);
});
document.getElementById('date-next').addEventListener('click', () => {
  if (activeDateKey === todayKey) return;
  const [y, m, d] = activeDateKey.split('-').map(Number);
  loadLogForDate(toDateKey(new Date(y, m - 1, d + 1)), 1);
});
document.getElementById('date-today-btn').addEventListener('click', () => loadLogForDate(todayKey, 1));

document.getElementById('water-plus').addEventListener('click', async e => {
  activeLog.water = Math.min(30, (activeLog.water || 0) + 1);
  popEl(e.currentTarget);
  renderTrackers();
  await saveActiveLog();
});
document.getElementById('water-minus').addEventListener('click', async e => {
  activeLog.water = Math.max(0, (activeLog.water || 0) - 1);
  popEl(e.currentTarget);
  renderTrackers();
  await saveActiveLog();
});
document.getElementById('energy-pills').addEventListener('click', async e => {
  const btn = e.target.closest('.energy-btn');
  if (!btn) return;
  activeLog.energy = activeLog.energy === btn.dataset.energy ? '' : btn.dataset.energy;
  popEl(btn);
  renderTrackers();
  await saveActiveLog();
});

// === AUTH HANDLERS ===
document.getElementById('auth-toggle-btn').addEventListener('click', () => {
  isRegisterMode = !isRegisterMode;
  document.getElementById('auth-title').textContent = isRegisterMode ? 'Crea Account' : 'La Mangiatoia';
  document.getElementById('auth-submit-btn').textContent = isRegisterMode ? 'Registrati' : 'Accedi';
  document.getElementById('auth-switch-text').textContent = isRegisterMode ? 'Hai già un account?' : 'Non hai un account?';
  document.getElementById('auth-toggle-btn').textContent = isRegisterMode ? 'Accedi' : 'Registrati';
  authError.style.display = 'none';
});

document.getElementById('auth-form').addEventListener('submit', async e => {
  e.preventDefault();
  authError.style.display = 'none';
  try {
    const email = document.getElementById('auth-email').value.trim();
    const pass = document.getElementById('auth-password').value;
    if (isRegisterMode) await createUserWithEmailAndPassword(auth, email, pass);
    else await signInWithEmailAndPassword(auth, email, pass);
  } catch (err) {
    authError.textContent = 'Errore: ' + err.message;
    authError.style.display = 'block';
  }
});

document.getElementById('google-btn').addEventListener('click', async () => {
  try { await signInWithPopup(auth, googleProvider); }
  catch (err) { authError.textContent = 'Errore Google: ' + err.message; authError.style.display = 'block'; }
});

// === WIZARD SLIDERS & VALIDAZIONE STEP 4 (US-03) ===
function syncSliderDisplays() {
  const age = Number(document.getElementById('w-age').value);
  const height = Number(document.getElementById('w-height').value);
  const weight = parseFloat(document.getElementById('w-weight').value);
  document.getElementById('val-age').textContent = age;
  document.getElementById('val-height').textContent = height;
  document.getElementById('val-weight').textContent = weight.toFixed(1).replace('.', ',');
}

['w-age', 'w-height', 'w-weight'].forEach(id => {
  document.getElementById(id).addEventListener('input', syncSliderDisplays);
});

document.getElementById('sex-seg').addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  document.getElementById('w-sex').value = btn.dataset.sex;
  document.querySelectorAll('#sex-seg .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
  popEl(btn);
});

document.getElementById('target-minus').addEventListener('click', () => {
  const inp = document.getElementById('w-target');
  const v = clamp((parseFloat(inp.value) || 65) - 0.5, 25, 300);
  inp.value = v.toFixed(1);
  validateStep4();
});

document.getElementById('target-plus').addEventListener('click', () => {
  const inp = document.getElementById('w-target');
  const v = clamp((parseFloat(inp.value) || 65) + 0.5, 25, 300);
  inp.value = v.toFixed(1);
  validateStep4();
});

document.getElementById('w-target').addEventListener('input', validateStep4);
document.getElementById('goal-cards').addEventListener('change', validateStep4);

function validateStep4() {
  const h = Number(document.getElementById('w-height').value) || 170;
  const w = parseFloat(document.getElementById('w-weight').value) || 65;
  const target = parseFloat(document.getElementById('w-target').value);
  const goal = document.querySelector('input[name="w-goal"]:checked')?.value || 'maintain';

  const bmi = +(w / Math.pow(h / 100, 2)).toFixed(1);
  const targetBmi = !isNaN(target) ? +(target / Math.pow(h / 100, 2)).toFixed(1) : bmi;
  const minHealthyKg = Math.ceil((18.5 * Math.pow(h / 100, 2)) * 2) / 2;

  // 1. Disclaimer salutistico BMI
  const healthEl = document.getElementById('bmi-health-alert');
  if (bmi > 35) {
    healthEl.innerHTML = `🩺 <strong>Nota salutistica (BMI ${bmi}):</strong> il calcolo resta disponibile come riferimento, ma per un percorso dedicato e sicuro ti invitiamo a confrontarti anche con un medico o nutrizionista.`;
    healthEl.classList.remove('hidden');
  } else if (bmi < 16.5) {
    healthEl.innerHTML = `🩺 <strong>Nota salutistica (BMI ${bmi}):</strong> il tuo peso è in fascia sottopeso marcata. Oltre a un piano di recupero graduale, ti suggeriamo un confronto con il tuo medico o nutrizionista.`;
    healthEl.classList.remove('hidden');
  } else if (bmi < 18.5 && goal === 'cut') {
    healthEl.innerHTML = `💚 <strong>Approccio salutistico:</strong> con un BMI di ${bmi} sconsigliamo di scendere ulteriormente di peso. Ti consigliamo di orientarti sul recupero di energia e peso forma.`;
    healthEl.classList.remove('hidden');
  } else {
    healthEl.classList.add('hidden');
  }

  // 2. Validazione coerenza Obiettivo vs Peso Target
  const warnEl = document.getElementById('goal-coherence-warn');
  let warnHtml = '';

  if (!isNaN(target)) {
    if (goal === 'bulk' && target <= w) {
      const sug = Math.round((w + 4) * 2) / 2;
      warnHtml = `⚠️ Hai scelto <strong>Prendere peso</strong>, ma il target (${target} kg) non è superiore al tuo peso attuale (${w} kg).
        <div class="quick-fix-row">
          <button type="button" class="quick-fix-btn" data-fix-target="${sug}">Imposta ${sug} kg</button>
          <button type="button" class="quick-fix-btn" data-fix-goal="${target < w ? 'cut' : 'maintain'}">Allinea obiettivo</button>
        </div>`;
    } else if (goal === 'cut' && target >= w) {
      const sug = Math.max(minHealthyKg, Math.round((w - 4) * 2) / 2);
      warnHtml = `⚠️ Hai scelto <strong>Dimagrire</strong>, ma il target (${target} kg) non è inferiore al tuo peso attuale (${w} kg).
        <div class="quick-fix-row">
          <button type="button" class="quick-fix-btn" data-fix-target="${sug}">Imposta ${sug} kg</button>
          <button type="button" class="quick-fix-btn" data-fix-goal="${target > w ? 'bulk' : 'maintain'}">Allinea obiettivo</button>
        </div>`;
    } else if (targetBmi < 18.5 && goal === 'cut') {
      warnHtml = `⚠️ Il peso obiettivo inserito (${target} kg) porterebbe il BMI sotto 18,5. Per restare in fascia salutistica, prova un target da almeno <strong>${minHealthyKg} kg</strong> o scegli Mantenimento.
        <div class="quick-fix-row">
          <button type="button" class="quick-fix-btn" data-fix-target="${minHealthyKg}">Imposta ${minHealthyKg} kg</button>
          <button type="button" class="quick-fix-btn" data-fix-goal="maintain">Passa a Mantenimento</button>
        </div>`;
    }
  }

  if (warnHtml) {
    warnEl.innerHTML = warnHtml;
    warnEl.classList.remove('hidden');
  } else {
    warnEl.classList.add('hidden');
  }
}

const WIZARD_META = {
  1: { title: 'Conosciamoci', sub: 'Partiamo dalle basi per stimare il tuo metabolismo.' },
  2: { title: 'Il tuo stile di vita', sub: 'Quanto ti muovi al lavoro incide più di quanto pensi.' },
  3: { title: 'Le tue abitudini oggi', sub: 'Capiamo dove intervenire senza stravolgerti la vita.' },
  4: { title: 'Il tuo obiettivo', sub: 'Abbiamo analizzato i tuoi dati per guidarti nella scelta.' },
  5: { title: 'Orari e organizzazione', sub: 'Adattiamo i pasti alla tua settimana reale.' }
};

function updateWizardUI(direction = 1) {
  const pct = wizardStep * 20;
  document.getElementById('wizard-step-label').textContent = `Step ${wizardStep} di 5`;
  document.getElementById('wizard-pct').textContent = `${pct}%`;
  animateBar('#wizard-bar', pct);

  document.getElementById('wizard-svg').innerHTML = WIZARD_SVGS[wizardStep] || '';
  document.getElementById('wizard-title').textContent = WIZARD_META[wizardStep].title;
  document.getElementById('wizard-sub').textContent = WIZARD_META[wizardStep].sub;

  let activeStepEl = null;
  document.querySelectorAll('.wizard-step').forEach(el => {
    const isActive = Number(el.dataset.step) === wizardStep;
    el.classList.toggle('active', isActive);
    if (isActive) activeStepEl = el;
  });

  document.getElementById('w-prev').classList.toggle('hidden', wizardStep === 1);
  document.getElementById('w-next').classList.toggle('hidden', wizardStep === 5);
  document.getElementById('w-save').classList.toggle('hidden', wizardStep !== 5);

  if (wizardStep === 4) {
    const h = Number(document.getElementById('w-height').value) || 170;
    const w = parseFloat(document.getElementById('w-weight').value) || 65;
    const t = document.getElementById('w-training').value;
    const rec = getGoalRecommendation(h, w, t);

    document.getElementById('goal-suggestion-box').innerHTML = `✨ <strong>Consiglio per te:</strong> ${rec.text}`;
    document.querySelectorAll('.rec-tag').forEach(el => el.remove());
    const recCard = document.querySelector(`[data-goal-card="${rec.goal}"]`);
    if (recCard) {
      const tag = document.createElement('span');
      tag.className = 'rec-tag';
      tag.textContent = 'Consigliato';
      recCard.appendChild(tag);
      if (!document.querySelector('input[name="w-goal"]:checked')) recCard.querySelector('input').checked = true;
    }
    if (!document.getElementById('w-target').value) {
      document.getElementById('w-target').value = rec.target;
    }
    validateStep4();
  }
  animateWizardStep(activeStepEl, direction);
}

document.getElementById('w-next').addEventListener('click', () => {
  if (wizardStep === 1) {
    const nameVal = document.getElementById('w-name').value.trim();
    if (!nameVal) { document.getElementById('w-name').focus(); return; }
  }
  if (wizardStep === 4) {
    const tgt = parseFloat(document.getElementById('w-target').value);
    if (isNaN(tgt) || tgt < 25 || tgt > 300) {
      document.getElementById('w-target').focus();
      return;
    }
  }
  if (wizardStep < 5) { wizardStep++; updateWizardUI(1); }
});

document.getElementById('w-prev').addEventListener('click', () => {
  if (wizardStep > 1) { wizardStep--; updateWizardUI(-1); }
});

document.getElementById('habits-chips').addEventListener('click', e => {
  const btn = e.target.closest('.chip');
  if (!btn) return;
  const h = btn.dataset.habit;
  if (selectedHabits.has(h)) selectedHabits.delete(h);
  else selectedHabits.add(h);
  btn.classList.toggle('active', selectedHabits.has(h));
  popEl(btn);
});

document.getElementById('meals-count-seg').addEventListener('click', e => {
  const btn = e.target.closest('.seg-btn');
  if (!btn) return;
  selectedMealsCount = Number(btn.dataset.meals);
  document.querySelectorAll('#meals-count-seg .seg-btn').forEach(b => b.classList.toggle('active', b === btn));
  popEl(btn);
});

document.getElementById('w-schedule').addEventListener('change', e => {
  const box = document.getElementById('custom-shifts-box');
  const show = e.target.value === 'shifts';
  box.classList.toggle('hidden', !show);
  if (show && hasGsap()) window.gsap.fromTo(box, { opacity: 0, y: -8 }, { opacity: 1, y: 0, duration: 0.28, ease: "power2.out" });
});

function openWizard(prefill) {
  wizardStep = 1;
  selectedHabits = new Set(prefill?.habits || []);
  if (prefill?.includeFastFood) selectedHabits.add('fastfood');
  selectedMealsCount = [3, 4, 5].includes(prefill?.mealsCount) ? prefill.mealsCount : 5;

  document.getElementById('w-name').value = (prefill?.name || '').slice(0, 60);
  const sexVal = prefill?.sex === 'M' ? 'M' : 'F';
  document.getElementById('w-sex').value = sexVal;
  document.querySelectorAll('#sex-seg .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.sex === sexVal));

  document.getElementById('w-age').value = clamp(Number(prefill?.age) || 30, 16, 85);
  document.getElementById('w-height').value = clamp(Number(prefill?.height) || 170, 140, 215);
  document.getElementById('w-weight').value = clamp(parseFloat(prefill?.startWeight) || 65, 40, 160);
  syncSliderDisplays();

  document.getElementById('w-training').value = String(prefill?.training ?? '0');
  document.getElementById('w-target').value = prefill?.targetWeight ? clamp(parseFloat(prefill.targetWeight), 25, 300) : '';
  document.getElementById('w-schedule').value = prefill?.scheduleType || 'fixed';
  document.getElementById('custom-shifts-box').classList.toggle('hidden', (prefill?.scheduleType || 'fixed') !== 'shifts');

  if (prefill?.shiftLabels) {
    document.getElementById('w-shift-m').value = prefill.shiftLabels.mattina || '9:00 – 17:30';
    document.getElementById('w-shift-p').value = prefill.shiftLabels.pomeriggio || '12:30 – 21:00';
    document.getElementById('w-shift-s').value = prefill.shiftLabels.sera || '16:00 – 24:30';
  }

  const workRadio = document.querySelector(`input[name="w-work"][value="${prefill?.work || 'misto'}"]`);
  if (workRadio) workRadio.checked = true;
  document.querySelectorAll('input[name="w-goal"]').forEach(r => r.checked = (r.value === prefill?.goal));
  document.querySelectorAll('#habits-chips .chip').forEach(c => c.classList.toggle('active', selectedHabits.has(c.dataset.habit)));
  document.querySelectorAll('#meals-count-seg .seg-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.meals) === selectedMealsCount));

  closeDrawer();
  appShell.classList.add('hidden');
  revealScreen.classList.add('hidden');
  wizardScreen.classList.remove('hidden');
  updateWizardUI(1);
}

document.getElementById('wizard-form').addEventListener('submit', async e => {
  e.preventDefault();
  const cleanName = document.getElementById('w-name').value.trim().slice(0, 60) || 'Utente';
  const age = clamp(Number(document.getElementById('w-age').value) || 30, 14, 100);
  const height = clamp(Number(document.getElementById('w-height').value) || 170, 120, 230);
  const startWeight = clamp(parseFloat(document.getElementById('w-weight').value) || 65, 25, 300);
  const targetWeight = clamp(parseFloat(document.getElementById('w-target').value) || startWeight, 25, 300);
  const existingWeights = (userProfile?.weights?.length) ? userProfile.weights : [{ date: todayKey, val: startWeight }];
  const workVal = document.querySelector('input[name="w-work"]:checked')?.value || 'misto';
  const goalVal = document.querySelector('input[name="w-goal"]:checked')?.value || 'maintain';

  userProfile = {
    name: cleanName,
    sex: document.getElementById('w-sex').value === 'M' ? 'M' : 'F',
    age,
    height,
    startWeight,
    work: workVal,
    training: Number(document.getElementById('w-training').value),
    habits: Array.from(selectedHabits),
    mealsCount: [3, 4, 5].includes(selectedMealsCount) ? selectedMealsCount : 5,
    goal: goalVal,
    targetWeight,
    scheduleType: document.getElementById('w-schedule').value,
    shiftLabels: {
      mattina: document.getElementById('w-shift-m').value.trim() || 'Mattina',
      pomeriggio: document.getElementById('w-shift-p').value.trim() || 'Pomeriggio',
      sera: document.getElementById('w-shift-s').value.trim() || 'Sera'
    },
    includeFastFood: selectedHabits.has('fastfood'),
    shift: userProfile?.shift || 'mattina',
    selectedOpt: userProfile?.selectedOpt || {},
    weights: existingWeights,
    schemaVersion: 2
  };

  wizardScreen.classList.add('hidden');
  revealScreen.classList.remove('hidden');
  document.getElementById('reveal-loading').classList.remove('hidden');
  document.getElementById('reveal-result').classList.add('hidden');

  await setDoc(doc(db, 'users', currentUser.uid), userProfile, { merge: true });
  const calc = calculateEnergyProfile(userProfile);

  setTimeout(() => {
    document.getElementById('reveal-loading').classList.add('hidden');
    const resEl = document.getElementById('reveal-result');
    resEl.classList.remove('hidden');
    document.getElementById('reveal-title').textContent = `Ottimo, ${userProfile.name}!`;
    if (hasGsap()) window.gsap.fromTo(resEl, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.4)" });

    animateCounter(document.getElementById('rev-kcal'), calc.targetKcal, 0, '');
    animateCounter(document.getElementById('rev-bmi'), calc.bmi, 1, '');
    animateCounter(document.getElementById('rev-tdee'), calc.tdee, 0, '');
    animateCounter(document.getElementById('rev-prot'), calc.protein, 0, ' g');
    fireConfetti();
  }, 1150);
});

document.getElementById('reveal-start-btn').addEventListener('click', () => {
  revealScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  renderAll();
});

// === DRAWER & NAVIGATION ===
const drawer = document.getElementById('side-drawer');
const overlay = document.getElementById('drawer-overlay');

function openDrawer() { drawer.classList.add('open'); overlay.classList.remove('hidden'); }
function closeDrawer() { drawer.classList.remove('open'); overlay.classList.add('hidden'); }

document.getElementById('menu-btn').addEventListener('click', openDrawer);
overlay.addEventListener('click', closeDrawer);
document.getElementById('drawer-recalc').addEventListener('click', () => openWizard(userProfile));
document.getElementById('reopen-wizard-btn').addEventListener('click', () => openWizard(userProfile));
document.getElementById('drawer-logout').addEventListener('click', () => { closeDrawer(); signOut(auth); });

function switchView(view) {
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  let activeView = null;
  document.querySelectorAll('.view').forEach(v => {
    const isAct = v.id === `view-${view}`;
    v.classList.toggle('active', isAct);
    if (isAct) activeView = v;
  });
  if (hasGsap() && activeView) window.gsap.fromTo(activeView, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" });
  closeDrawer();
}

// === TOGGLE FAST FOOD DAL PROFILO ===
document.getElementById('profile-fastfood-toggle').addEventListener('change', async e => {
  if (!userProfile) return;
  userProfile.includeFastFood = e.target.checked;
  const calc = calculateEnergyProfile(userProfile);
  renderMeals(calc, false);
  renderGuides();
  renderRules();
  await saveProfile();
});

// === AUTH STATE & FIRESTORE ===
onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (!user) {
    authScreen.classList.remove('hidden');
    wizardScreen.classList.add('hidden');
    revealScreen.classList.add('hidden');
    appShell.classList.add('hidden');
    return;
  }
  authScreen.classList.add('hidden');
  document.getElementById('drawer-email').textContent = user.email || '';

  const snap = await getDoc(doc(db, 'users', user.uid));
  if (!snap.exists() || !snap.data().schemaVersion) {
    openWizard(snap.exists() ? snap.data() : null);
  } else {
    userProfile = snap.data();
    wizardScreen.classList.add('hidden');
    revealScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    await Promise.all([loadLogForDate(todayKey, 0), initStreakCache()]);
    renderAll(false);
  }
});

async function saveProfile() { await setDoc(doc(db, 'users', currentUser.uid), userProfile, { merge: true }); }

// === RENDER ===
function renderAll(animateList = true) {
  const calc = calculateEnergyProfile(userProfile);
  document.getElementById('app-greeting').textContent = `Ciao, ${userProfile.name}`;
  document.getElementById('drawer-name').textContent = userProfile.name;
  document.getElementById('header-kcal').textContent = `${calc.targetKcal} kcal`;

  const subLabels = { fixed: 'Giornata standard', smart: 'Smart Working', shifts: 'Turni a rotazione' };
  document.getElementById('header-sub').textContent = `${subLabels[userProfile.scheduleType] || ''} • ${userProfile.mealsCount || 5} pasti`;

  const isShifts = userProfile.scheduleType === 'shifts';
  document.getElementById('shift-selector').classList.toggle('hidden', !isShifts);
  if (isShifts && userProfile.shiftLabels) {
    document.getElementById('lbl-shift-m').textContent = userProfile.shiftLabels.mattina;
    document.getElementById('lbl-shift-p').textContent = userProfile.shiftLabels.pomeriggio;
    document.getElementById('lbl-shift-s').textContent = userProfile.shiftLabels.sera;
  }

  renderDateBar(0);
  renderTrackers();
  renderMeals(calc, animateList, 0);
  renderWeights();
  renderProfileStats(calc);
  renderGuides();
  renderRules();
}

function renderMeals(calc, animate = false, direction = 0) {
  const meals = buildMealsForProfile(userProfile, calc);
  const schedule = getScheduleForProfile(userProfile);
  const container = document.getElementById('meals-container');
  container.innerHTML = '';

  let loggedCount = 0;
  let scoreSum = 0;

  schedule.forEach(item => {
    const meal = meals[item.id];
    const logEntry = activeLog.meals[item.id] || { status: '', note: '' };
    const st = logEntry.status;
    if (st) loggedCount++;
    if (st === 'planned') scoreSum += 1;
    else if (st === 'variant') scoreSum += 0.5;

    let optIdx = (userProfile.selectedOpt && userProfile.selectedOpt[item.id]) || 0;
    if (optIdx >= meal.options.length) optIdx = 0;

    const card = document.createElement('div');
    card.className = 'card meal-card' + (st ? ` status-${st}` : '');
    const tabsHtml = meal.options.map((opt, idx) => `
      <button class="opt-btn ${opt.isMc ? 'mc-btn' : ''} ${idx === optIdx ? 'active' : ''}"
              data-meal="${item.id}" data-idx="${idx}">${opt.label}</button>
    `).join('');

    const variantHtml = st === 'variant' ? `
      <div class="variant-note-wrap">
        <input type="text" class="variant-note-input" data-note-input="${item.id}"
               placeholder="Cosa hai mangiato in alternativa?" value="${(logEntry.note || '').replace(/"/g, '"')}" />
        <span class="autosave-badge" data-save-badge="${item.id}">Salvato ✓</span>
      </div>
    ` : '';

    card.innerHTML = `
      <div class="meal-header">
        <div class="meal-title-wrap">
          <span class="meal-time">${item.time}</span>
          <div class="meal-title">${meal.title}</div>
          <div class="meal-kcal">${meal.kcal}</div>
        </div>
      </div>
      <div class="option-tabs">${tabsHtml}</div>
      <div class="meal-body">${meal.options[optIdx].html}</div>
      <div class="meal-status-bar">
        <button class="status-btn ${st === 'planned' ? 'active-planned' : ''}" data-set-status="planned" data-meal-id="${item.id}">✅ Da piano</button>
        <button class="status-btn ${st === 'variant' ? 'active-variant' : ''}" data-set-status="variant" data-meal-id="${item.id}">🔄 Variante</button>
        <button class="status-btn ${st === 'skipped' ? 'active-skipped' : ''}" data-set-status="skipped" data-meal-id="${item.id}">⏭️ Saltato</button>
      </div>
      ${variantHtml}
    `;
    container.appendChild(card);
  });

  const adherencePct = schedule.length ? Math.round((scoreSum / schedule.length) * 100) : 0;
  document.getElementById('progress-text').textContent = `${adherencePct}%`;
  document.getElementById('adherence-detail').textContent = `${loggedCount} / ${schedule.length} pasti registrati`;
  animateBar('#progress-bar', adherencePct);

  if (loggedCount === schedule.length && adherencePct >= 80 && !celebratedDays.has(activeDateKey)) {
    celebratedDays.add(activeDateKey);
    fireConfetti();
  }

  document.querySelectorAll('.shift-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.shift === (userProfile.shift || 'mattina'));
  });

  if (animate) animateMealsList(direction);
}

function renderWeights() {
  const list = document.getElementById('weight-list');
  list.innerHTML = '';
  const weights = userProfile.weights || [];
  const latest = weights.length ? weights[0].val : userProfile.startWeight;
  const start = userProfile.startWeight;
  const target = userProfile.targetWeight;

  document.getElementById('target-weight-title').textContent = `Obiettivo (${target.toFixed(1).replace('.', ',')} kg)`;
  document.getElementById('current-weight-label').textContent = `${latest.toFixed(1).replace('.', ',')} kg`;
  const pct = target !== start ? Math.max(0, Math.min(100, ((latest - start) / (target - start)) * 100)) : 100;
  animateBar('#weight-bar', pct);

  weights.forEach((w, i) => {
    const li = document.createElement('li');
    li.className = 'weight-item';
    const d = new Date(w.date).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' });
    li.innerHTML = `
      <span><strong>${w.val.toFixed(1).replace('.', ',')} kg</strong> <span style="color:var(--muted); font-size:0.8rem;">• ${d}</span></span>
      <button class="del-btn" data-delweight="${i}">Elimina</button>
    `;
    list.appendChild(li);
  });
}

function renderProfileStats(calc) {
  const goalLabels = { bulk: 'Aumento peso', maintain: 'Mantenimento', recomp: 'Ricomposizione', cut: 'Dimagrimento' };
  document.getElementById('profile-summary-sub').textContent =
    `${userProfile.height} cm • ${userProfile.age} anni • Obiettivo: ${goalLabels[userProfile.goal]}`;
  document.getElementById('st-bmi').textContent = calc.bmi;
  document.getElementById('st-bmr').textContent = calc.bmr;
  document.getElementById('st-tdee').textContent = calc.tdee;
  document.getElementById('st-kcal').textContent = calc.targetKcal;
  document.getElementById('st-prot').textContent = `${calc.protein} g`;
  document.getElementById('st-carb').textContent = `${calc.carbs} g`;
  document.getElementById('st-fat').textContent = `${calc.fat} g`;
  document.getElementById('profile-fastfood-toggle').checked = !!userProfile.includeFastFood;

  const habits = userProfile.habits || [];
  const card = document.getElementById('habits-summary-card');
  if (!habits.length) {
    card.classList.add('hidden');
  } else {
    card.classList.remove('hidden');
    document.getElementById('habits-advice-list').innerHTML =
      '<ul>' + habits.map(h => `<li>${HABIT_ADVICE[h] || ''}</li>`).join('') + '</ul>';
  }
}

function renderGuides() {
  const list = document.getElementById('guides-list');
  if (!list || !userProfile) return;
  const readSet = getReadGuidesSet();

  const sorted = [...GUIDES_CATALOG]
    .map(g => ({ ...g, recommended: g.isRecommended(userProfile), read: readSet.has(g.id) }))
    .sort((a, b) => Number(b.recommended) - Number(a.recommended));

  const readCount = sorted.filter(g => g.read).length;
  document.getElementById('guides-progress-text').textContent = `${readCount} / ${sorted.length} lette`;
  animateBar('#guides-progress-bar', sorted.length ? (readCount / sorted.length) * 100 : 0);

  list.innerHTML = sorted.map(g => `
    <button type="button" class="guide-card ${g.recommended ? 'is-recommended' : ''} ${g.read ? 'is-read' : ''}" data-open-guide="${g.id}">
      <div class="guide-icon">${g.icon}</div>
      <div class="guide-content">
        <div class="guide-badges">
          ${g.recommended ? '<span class="guide-tag rec">✨ Consigliata per te</span>' : ''}
          ${g.read ? '<span class="guide-tag read">Letta ✓</span>' : `<span class="guide-tag time">⏱ ${g.time}</span>`}
        </div>
        <div class="guide-title">${g.title}</div>
        <div class="guide-sub">${g.sub}</div>
      </div>
      <span class="guide-arrow">›</span>
    </button>
  `).join('');
}

function renderRules() {
  document.getElementById('mc-rules-card').classList.toggle('hidden', !userProfile.includeFastFood);
  const body = document.getElementById('dynamic-rules-body');
  if (userProfile.goal === 'bulk') {
    body.innerHTML = '<ul><li>Tutti i pesi di pasta, riso, carne e pesce sono <strong>a crudo</strong>.</li><li>Target salita peso: <strong>+200 / +300 g a settimana</strong>.</li><li>Se dopo 2 settimane il peso è fermo, aggiungi +10 g olio EVO e +15 g frutta secca al giorno.</li></ul>';
  } else if (userProfile.goal === 'cut') {
    body.innerHTML = '<ul><li>Tutti i pesi sono <strong>a crudo</strong>.</li><li>Target calo peso: <strong>-300 / -500 g a settimana</strong>.</li><li>Mantieni alte le proteine e l’idratazione; ricalcola il piano ogni 3–4 kg persi.</li></ul>';
  } else {
    body.innerHTML = '<ul><li>Tutti i pesi di pasta, riso, carne e pesce sono <strong>a crudo</strong>.</li><li>Monitora il peso 1 volta a settimana: oscillazioni entro ±0,5 kg sono normali nel mantenimento.</li></ul>';
  }
}

// === AUTOSAVE NOTE VARIANTE (DEBOUNCE + BLUR) ===
async function persistVariantNote(id, value) {
  if (!activeLog.meals[id] || activeLog.meals[id].status !== 'variant') return;
  activeLog.meals[id].note = value.trim();
  await saveActiveLog();
  const badge = document.querySelector(`[data-save-badge="${id}"]`);
  if (badge) {
    badge.classList.add('visible');
    setTimeout(() => badge.classList.remove('visible'), 1300);
  }
}

document.addEventListener('input', e => {
  const id = e.target.dataset.noteInput;
  if (!id) return;
  clearTimeout(noteTimers[id]);
  noteTimers[id] = setTimeout(() => persistVariantNote(id, e.target.value), 600);
});

document.addEventListener('focusout', e => {
  const id = e.target.dataset.noteInput;
  if (!id) return;
  clearTimeout(noteTimers[id]);
  persistVariantNote(id, e.target.value);
});

// === GLOBAL CLICK EVENTS ===
document.addEventListener('click', async e => {
  // Step 1 Slider +/- buttons
  if (e.target.dataset.slider) {
    const inp = document.getElementById(e.target.dataset.slider);
    const delta = parseFloat(e.target.dataset.delta);
    const next = clamp((parseFloat(inp.value) || 0) + delta, parseFloat(inp.min), parseFloat(inp.max));
    inp.value = next;
    syncSliderDisplays();
    popEl(e.target);
    return;
  }
  // Step 4 Quick-fix coherence buttons
  if (e.target.dataset.fixTarget) {
    document.getElementById('w-target').value = e.target.dataset.fixTarget;
    validateStep4();
    return;
  }
  if (e.target.dataset.fixGoal) {
    const r = document.querySelector(`input[name="w-goal"][value="${e.target.dataset.fixGoal}"]`);
    if (r) r.checked = true;
    validateStep4();
    return;
  }
  // Bottom Sheet OK / Toggle Guide Read
  if (e.target.id === 'sheet-ok-btn') {
    closeBottomSheet();
    return;
  }
  if (e.target.dataset.toggleGuideRead) {
    const id = e.target.dataset.toggleGuideRead;
    const readSet = getReadGuidesSet();
    if (readSet.has(id)) readSet.delete(id);
    else readSet.add(id);
    saveReadGuidesSet(readSet);
    renderGuides();
    closeBottomSheet();
    return;
  }
  // Click on Metric Box (US-07)
  if (e.target.closest('[data-metric]')) {
    const btn = e.target.closest('[data-metric]');
    popEl(btn);
    openMetricSheet(btn.dataset.metric);
    return;
  }
  // Click on Guide Card (US-08)
  if (e.target.closest('[data-open-guide]')) {
    openGuideSheet(e.target.closest('[data-open-guide]').dataset.openGuide);
    return;
  }
  // Shift Selector
  if (e.target.closest('.shift-btn')) {
    userProfile.shift = e.target.closest('.shift-btn').dataset.shift;
    renderMeals(calculateEnergyProfile(userProfile), true, 0);
    await saveProfile();
  }
  // Meal 3-state status
  if (e.target.dataset.setStatus) {
    const id = e.target.dataset.mealId;
    const newStatus = e.target.dataset.setStatus;
    const prev = activeLog.meals[id] || { status: '', note: '' };
    const toggledOff = prev.status === newStatus;
    activeLog.meals[id] = toggledOff
      ? { status: '', note: '' }
      : { status: newStatus, note: newStatus === 'variant' ? prev.note : '' };

    renderMeals(calculateEnergyProfile(userProfile), false);
    const updatedBtn = document.querySelector(`[data-set-status="${newStatus}"][data-meal-id="${id}"]`);
    if (!toggledOff) popEl(updatedBtn);

    if (!toggledOff && newStatus === 'variant') {
      const wrap = document.querySelector(`[data-note-input="${id}"]`)?.closest('.variant-note-wrap');
      if (wrap && hasGsap()) {
        window.gsap.fromTo(wrap, { opacity: 0, y: -6 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" });
      }
      document.querySelector(`[data-note-input="${id}"]`)?.focus();
    }
    await saveActiveLog();
  }
  // Meal Option Tabs
  if (e.target.dataset.meal) {
    userProfile.selectedOpt = userProfile.selectedOpt || {};
    userProfile.selectedOpt[e.target.dataset.meal] = Number(e.target.dataset.idx);
    renderMeals(calculateEnergyProfile(userProfile), false);
    await saveProfile();
  }
  // Delete Weight
  if (e.target.dataset.delweight !== undefined) {
    userProfile.weights.splice(Number(e.target.dataset.delweight), 1);
    renderWeights();
    await saveProfile();
  }
  // Bottom Nav & Drawer Nav
  if (e.target.closest('.nav-btn')) {
    switchView(e.target.closest('.nav-btn').dataset.view);
  }
  if (e.target.closest('[data-drawer-view]')) {
    switchView(e.target.closest('[data-drawer-view]').dataset.drawerView);
  }
});

document.getElementById('weight-form').addEventListener('submit', async e => {
  e.preventDefault();
  const val = parseFloat(document.getElementById('weight-input').value);
  if (!isNaN(val) && val >= 25 && val <= 300) {
    userProfile.weights = userProfile.weights || [];
    userProfile.weights.unshift({ date: new Date().toISOString().slice(0, 10), val });
    document.getElementById('weight-input').value = '';
    renderWeights();
    await saveProfile();
  }
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
