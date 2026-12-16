/* ==========================================================================
   LESNÍ TRENAŽÉR – Vyjmenovaná slova po M (výběr stanovišť na mapě)
   ========================================================================== */
const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbymx1b0yaEdAukU0NKjmk-a_uMy_J4spWH-V4Zoem8JIrvQ3FwqvTj93kiM8mH3TU-BNg/exec";

const trainerState = {
  playerName: "Strážce mýtiny",
  classCode: "",
  level: "standard", // "easy" (3. třída) | "standard" (4. třída)
  discipline: "gates",
  completed: {},
  tasks: [],
  idx: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answered: false,
  soundOn: false,
  mistakeDetails: [],
  resultsSent: false,
};

/* === ZVUKY === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.16) {
  if (!trainerState.soundOn) return;
  if (audioCtx.state === "suspended") audioCtx.resume();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioCtx.currentTime + duration,
  );
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playSuccess() {
  playTone(523.25, "triangle", 0.13);
  setTimeout(() => playTone(659.25, "triangle", 0.13), 110);
  setTimeout(() => playTone(783.99, "triangle", 0.22), 220);
}

function playError() {
  playTone(210, "sawtooth", 0.24);
}

function toggleSound() {
  trainerState.soundOn = !trainerState.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = trainerState.soundOn ? "🔊" : "🔇";
}

function recordTrainerMistake(task) {
  let label = "";
  if (task.type === "gates" || task.type === "riddles") {
    label = task.correct;
  } else if (task.type === "chests") {
    label = task.word;
  } else if (task.type === "sentences") {
    label = task.bad;
  } else if (task.type === "spotting") {
    label = task.fix.replace(/[.,!?]/g, "");
  }
  if (label && !trainerState.mistakeDetails.includes(label)) {
    trainerState.mistakeDetails.push(label);
  }
}

/* === BANKA ÚLOH PRO TRENAŽÉR === */
const BANK = {
  gates: [
    {
      level: "easy",
      sentence: "Před jídlem si musíme pořádně ___ ruce mýdlem.",
      options: ["mýt", "mít"],
      correct: "mýt",
      explain: "„Mýt“ vodou a mýdlem je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Chtěl bych ___ doma malého křečka.",
      options: ["mýt", "mít"],
      correct: "mít",
      explain: "„Mít“ znamená vlastnit → píšeme měkké Í.",
    },
    {
      level: "easy",
      sentence: "U potoka si oplachoval tlapky pruhovaný ___.",
      options: ["mýval", "míval"],
      correct: "mýval",
      explain: "„Mýval“ je zvíře (vyjmenované slovo po M) → tvrdé Ý.",
    },
    {
      level: "easy",
      sentence: "Dědeček ___ na zahradě velký dřevěný stůl.",
      options: ["mýval", "míval"],
      correct: "míval",
      explain: "„Míval“ znamená dříve měl → měkké Í.",
    },
    {
      level: "easy",
      sentence: "___ všichni půjdeme v sobotu na výlet do lesa.",
      options: ["My", "Mi"],
      correct: "My",
      explain: "„My“ jako celá skupina (všichni) → tvrdé Y.",
    },
    {
      level: "easy",
      sentence: "Podej ___ prosím ten proutěný košík na houby.",
      options: ["my", "mi"],
      correct: "mi",
      explain: "„Mi“ znamená mně (jedné osobě) → měkké I.",
    },
    {
      level: "easy",
      sentence: "Náš nový spolužák je moc hodný a ___ kluk.",
      options: ["mýlí", "milý"],
      correct: "milý",
      explain: "„Milý“ (hodný) není vyjmenované slovo → měkké I.",
    },
    {
      level: "easy",
      sentence: "Malá šedá ___ rychle proběhla podél pařezu.",
      options: ["myš", "míš"],
      correct: "myš",
      explain: "Zvířátko „myš“ je první vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Každý člověk se občas v něčem ___.",
      options: ["mýlí", "milý"],
      correct: "mýlí",
      explain: "„Mýlit se“ (dělat chybu) je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "V kuchyni stojí hluboká porcelánová ___ na polévku.",
      options: ["mýsa", "mísa"],
      correct: "mísa",
      explain: "„Mísa“ (nádoba) není vyjmenované slovo → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Na zledovatělé cestě dostal vůz nebezpečný ___.",
      options: ["smyk", "smích"],
      correct: "smyk",
      explain: "„Smyk“ (uklouznutí) je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "standard",
      sentence: "Z chaloupky se ozýval veselý dětský ___.",
      options: ["smyk", "smích"],
      correct: "smích",
      explain: "„Smích“ (od smát se) není vyjmenované slovo → měkké Í.",
    },
    {
      level: "standard",
      sentence: "Maminka šla ___ zašpiněné nádobí po obědě.",
      options: ["umýt", "umít"],
      correct: "umýt",
      explain: "„Umýt“ souvisí se slovem mýt (čistit vodou) → tvrdé Ý.",
    },
    {
      level: "standard",
      sentence: "Dřevorubci museli ___ staré nemocné stromy u cesty.",
      options: ["vymýtit", "vymítit"],
      correct: "vymýtit",
      explain: "„Vymýtit“ (vykácet les) souvisí se slovem mýtit → tvrdé Ý.",
    },
  ],

  chests: [
    {
      level: "easy",
      word: "myška",
      options: ["MYŠ", "MÝDLO", "ZAMYKAT", "🗑️ Chyták"],
      correct: "MYŠ",
      explain: "„myška“ je malá myš → příbuzné k vyjmenovanému slovu MYŠ.",
    },
    {
      level: "easy",
      word: "mydlinky",
      options: ["MÝDLO", "HMYZ", "SMYK", "🗑️ Chyták"],
      correct: "MÝDLO",
      explain: "„mydlinky“ jsou bubliny z mýdla → příbuzné ke slovu MÝDLO.",
    },
    {
      level: "easy",
      word: "odemykat",
      options: ["ZAMYKAT", "MÝTIT", "MÝTO", "🗑️ Chyták"],
      correct: "ZAMYKAT",
      explain: "„odemykat“ je opak slova ZAMYKAT.",
    },
    {
      level: "easy",
      word: "hmyzí",
      options: ["HMYZ", "MYŠ", "CHMÝŘÍ", "🗑️ Chyták"],
      correct: "HMYZ",
      explain: "„hmyzí“ (např. hmyzí domeček) souvisí se slovem HMYZ.",
    },
    {
      level: "easy",
      word: "smyčka",
      options: ["SMYK", "ZAMYKAT", "MÝDLO", "🗑️ Chyták"],
      correct: "SMYK",
      explain: "„smyčka“ je příbuzné slovo ke slovu SMYK.",
    },
    {
      level: "easy",
      word: "miska",
      options: ["MYŠ", "MÝDLO", "HMYZ", "🗑️ Chyták"],
      correct: "🗑️ Chyták",
      explain: "Chyták! Nádoba „miska“ má měkké I a nesouvisí s myší.",
    },
    {
      level: "easy",
      word: "míchat",
      options: ["MÝDLO", "SMYK", "MÝTIT", "🗑️ Chyták"],
      correct: "🗑️ Chyták",
      explain: "Chyták! Slovo „míchat“ (měkké Í) není vyjmenované slovo po M.",
    },
    {
      level: "standard",
      word: "průsmyk",
      options: ["SMYK", "MÝTIT", "MÝTO", "🗑️ Chyták"],
      correct: "SMYK",
      explain: "„průsmyk“ (horský průchod) je příbuzné ke slovu SMYK.",
    },
    {
      level: "standard",
      word: "mýtina",
      options: ["MÝTIT", "MÝTO", "MYSLIT", "🗑️ Chyták"],
      correct: "MÝTIT",
      explain: "„mýtina“ vznikne kácením (mýcením) lesa → slovo MÝTIT.",
    },
    {
      level: "standard",
      word: "mýtné",
      options: ["MÝTO", "MÝTIT", "MÝLIT SE", "🗑️ Chyták"],
      correct: "MÝTO",
      explain: "„mýtné“ (poplatek za průjezd) souvisí se slovem MÝTO.",
    },
    {
      level: "standard",
      word: "omyl",
      options: ["MÝLIT SE", "MYSLIT", "HMYZ", "🗑️ Chyták"],
      correct: "MÝLIT SE",
      explain: "„omyl“ je chyba, když se někdo mýlí → MÝLIT SE.",
    },
    {
      level: "standard",
      word: "myslivec",
      options: ["MYSLIT", "MÝLIT SE", "MÝTIT", "🗑️ Chyták"],
      correct: "MYSLIT",
      explain: "„myslivec“ je slovo příbuzné k vyjmenovanému slovu MYSLIT.",
    },
    {
      level: "standard",
      word: "míza",
      options: ["HMYZ", "MÝTIT", "CHMÝŘÍ", "🗑️ Chyták"],
      correct: "🗑️ Chyták",
      explain: "Chyták! Stromová „míza“ se píše s měkkým Í.",
    },
    {
      level: "standard",
      word: "místo",
      options: ["MÝTO", "MÝTIT", "SMYK", "🗑️ Chyták"],
      correct: "🗑️ Chyták",
      explain: "Chyták! Slovo „místo“ (měkké Í) nesouvisí s mýtem.",
    },
  ],

  sentences: [
    {
      level: "easy",
      good: "Uprostřed lesa se rozprostírá slunná mýtina.",
      bad: "Na konci stezky je malá lesní mítina.",
      explain: "„mýtina“ je příbuzné ke slovu MÝTIT → píšeme tvrdé Ý.",
    },
    {
      level: "easy",
      good: "Na keři v lese dozrály sladké červené maliny.",
      bad: "Do košíku jsme nasbírali čerstvé malyny.",
      explain: "„maliny“ není vyjmenované slovo po M → píšeme měkké I.",
    },
    {
      level: "easy",
      good: "Kolem lesní studánky bzučel drobný hmyz.",
      bad: "Nad loukou poletoval všelijaký hmiz.",
      explain: "„hmyz“ je vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    {
      level: "easy",
      good: "Ze střechy hájenky stoupá bílý kouř z komína.",
      bad: "Vlaštovka usedla na vysoký cihlový komýn.",
      explain: "„komín“ není vyjmenované slovo po M → píšeme měkké Í.",
    },
    {
      level: "easy",
      good: "Po umytí rukou zůstaly v umyvadle bílé mydlinky.",
      bad: "Na dlani se mi vytvořily voňavé midlinky.",
      explain: "„mydlinky“ jsou od vyjmenovaného slova MÝDLO → tvrdé Y.",
    },
    {
      level: "easy",
      good: "Našli jsme tajné místo pod starým dubem.",
      bad: "Tohle je naše nejoblíbenější mýsto v lese.",
      explain: "„místo“ není vyjmenované slovo po M → píšeme měkké Í.",
    },
    {
      level: "easy",
      good: "Nezapomeň večer pečlivě zamykat zahradní branku.",
      bad: "Hajný začal těžkým klíčem zamikat dveře.",
      explain: "„zamykat“ je vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    {
      level: "standard",
      good: "Vítr rozfoukal po louce bílé chmýří pampelišek.",
      bad: "Ptáčata v hnízdě mají ještě jemné chmíří.",
      explain: "„chmýří“ je vyjmenované slovo po M → píšeme tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Včera odpoledne vál přes mýtinu jen mírný vánek.",
      bad: "Od potoka foukal příjemný a mýrný vítr.",
      explain: "„mírný“ (od mír) není vyjmenované slovo → píšeme měkké Í.",
    },
    {
      level: "standard",
      good: "Ten starý myslivec se v lese nikdy nezmýlí.",
      bad: "Ani zkušený stopař se občas nezmílí v cestě.",
      explain: "„myslivec“ (myslit) i „nezmýlí“ (mýlit se) mají tvrdé Y/Ý.",
    },
    {
      level: "standard",
      good: "K našemu táboráku se náhodou nachomýtl zvědavý ježek.",
      bad: "Kolem stanu se přichomítl malý zatoulaný pes.",
      explain: "„nachomýtl“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      good: "Horský průsmyk byl po nočním dešti celý rozblácený.",
      bad: "Úzký skalní průsmik vedl až na druhou stranu hory.",
      explain: "„průsmyk“ je příbuzné ke slovu SMYK → tvrdé Y.",
    },
  ],

  spotting: [
    {
      level: "easy",
      tokens: ["Dnes", "ráno", "jsem", "musel", "zamikat", "bránu."],
      errIdx: 4,
      fix: "zamykat",
      explain: "Sloveso „zamykat“ je vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Nad", "vodou", "bzučel", "nějaký", "drobný", "hmiz."],
      errIdx: 5,
      fix: "hmyz.",
      explain: "Podstatné jméno „hmyz“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["Před", "svačinou", "si", "umyj", "tlapky", "mídlem."],
      errIdx: 5,
      fix: "mýdlem.",
      explain: "Slovo „mýdlo“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["Na", "stole", "stojí", "miska", "a", "malá", "miška."],
      errIdx: 6,
      fix: "myška.",
      explain: "„myška“ je příbuzná ke slovu MYŠ → píšeme tvrdé Y.",
    },
    {
      level: "easy",
      tokens: ["U", "potoka", "bydlí", "náš", "kamarád", "míval", "Míša."],
      errIdx: 5,
      fix: "mýval",
      explain: "Zvíře „mýval“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "easy",
      tokens: ["V", "trávě", "rostly", "sladké", "malyny", "a", "jahody."],
      errIdx: 4,
      fix: "maliny",
      explain: "„maliny“ není vyjmenované slovo → píšeme měkké I.",
    },
    {
      level: "standard",
      tokens: ["Za", "kopcem", "začíná", "široká", "lesní", "mítina."],
      errIdx: 5,
      fix: "mýtina.",
      explain: "„mýtina“ je příbuzná ke slovu MÝTIT → tvrdé Ý.",
    },
    {
      level: "standard",
      tokens: ["Na", "tomto", "místě", "se", "dříve", "platilo", "míto."],
      errIdx: 6,
      fix: "mýto.",
      explain: "„mýto“ (poplatek) je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      tokens: ["Na", "cestě", "pokryté", "mízou", "dostal", "vozík", "smik."],
      errIdx: 6,
      fix: "smyk.",
      explain: "„smyk“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "standard",
      tokens: ["Zkušený", "hajný", "se", "v", "lese", "nikdy", "nemílí."],
      errIdx: 6,
      fix: "nemýlí.",
      explain: "„nemýlí“ je od vyjmenovaného slova MÝLIT SE → tvrdé Ý.",
    },
    {
      level: "standard",
      tokens: ["Nad", "loukou", "poletovalo", "bílé", "chmíří", "pampelišek."],
      errIdx: 4,
      fix: "chmýří",
      explain: "„chmýří“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      tokens: ["Ze", "střechy", "chalupy", "stoupal", "kouř", "z", "komýna."],
      errIdx: 6,
      fix: "komína.",
      explain: "„komín“ není vyjmenované slovo po M → měkké Í.",
    },
  ],

  riddles: [
    {
      level: "easy",
      question:
        "Drobný lesní hlodavec s dlouhým ocáskem, první vyjmenované slovo po M:",
      options: ["myš", "miš", "mýval"],
      correct: "myš",
      explain: "„myš“ je hned první vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "easy",
      question:
        "Věc, kterou používáme spolu s vodou k mytí rukou, aby dělala bublinky:",
      options: ["mýdlo", "mídlo", "mísa"],
      correct: "mýdlo",
      explain: "„mýdlo“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "easy",
      question: "Otáčet klíčem v zámku, aby nikdo nemohl vstoupit:",
      options: ["zamykat", "zamikat", "míchat"],
      correct: "zamykat",
      explain: "„zamykat“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "easy",
      question: "Souhrnný název pro brouky, včely, motýly a komáry:",
      options: ["hmyz", "hmiz", "myš"],
      correct: "hmyz",
      explain: "„hmyz“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "easy",
      question: "Nebezpečné uklouznutí kol auta nebo saní na ledu:",
      options: ["smyk", "smik", "smích"],
      correct: "smyk",
      explain: "„smyk“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      level: "easy",
      question:
        "Medvídek s černou maskou kolem očí, který si oplachuje potravu:",
      options: ["mýval", "míval", "myslivec"],
      correct: "mýval",
      explain: "„mýval“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      question: "Jemné, lehounké peříčko nebo bílé chomáčky pampelišky:",
      options: ["chmýří", "chmíří", "míza"],
      correct: "chmýří",
      explain: "„chmýří“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      question:
        "Poplatek, který se dříve platil za průjezd přes most nebo bránu:",
      options: ["mýto", "míto", "místo"],
      correct: "mýto",
      explain: "„mýto“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      question: "Kácet stromy v lese, až vznikne volná mýtina:",
      options: ["mýtit", "mítit", "míchat"],
      correct: "mýtit",
      explain: "„mýtit“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      question: "Náhoda, když se někdo nečekaně objeví na nějakém místě:",
      options: ["nachomýtnout se", "nachomítnout se", "namydlit se"],
      correct: "nachomýtnout se",
      explain: "„nachomýtnout se“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      level: "standard",
      question: "Úzký horský průchod mezi dvěma hřebeny hor:",
      options: ["průsmyk", "průsmik", "průhled"],
      correct: "průsmyk",
      explain: "„průsmyk“ je příbuzné ke slovu SMYK → tvrdé Y.",
    },
    {
      level: "standard",
      question: "Člověk, který pečuje o zvěř a les a nosí zelenou kamizolu:",
      options: ["myslivec", "mislivec", "mýtný"],
      correct: "myslivec",
      explain: "„myslivec“ je příbuzné ke slovu MYSLIT → tvrdé Y.",
    },
  ],
};

const DISCIPLINE_META = {
  gates: {
    title: "1. Mýtná brána (i/y ve větách)",
    bg: "images/stanoviste-1.jpg",
  },
  chests: {
    title: "2. Mývalova komůrka (třídění slov)",
    bg: "images/stanoviste-2.jpg",
  },
  sentences: {
    title: "3. Stezka přes mýtinu (správná věta)",
    bg: "images/stanoviste-3.jpg",
  },
  spotting: {
    title: "4. Zápisník strážce (lovec chyb)",
    bg: "images/stanoviste-4.jpg",
  },
  riddles: {
    title: "5. Hádanky u pařezu",
    bg: "images/stanoviste-5.jpg",
  },
  mix: {
    title: "🎲 Velký lesní mix (všech 5 stanovišť)",
    bg: "images/mapa-mytiny.jpg",
  },
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* === PŘEPÍNÁNÍ OBTÍŽNOSTI === */
function setTrainerLevel(lvl) {
  trainerState.level = lvl;
  document
    .getElementById("lvl-easy")
    ?.classList.toggle("active", lvl === "easy");
  document
    .getElementById("lvl-standard")
    ?.classList.toggle("active", lvl === "standard");
}

function showTrainerMenu() {
  document.getElementById("trainer-screen").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.add("hidden");
  document.getElementById("trainer-menu").classList.remove("hidden");
}

/* === SPUŠTĚNÍ DISCIPLÍNY === */
function buildTaskPool(discipline) {
  const filterByLevel = (list) =>
    trainerState.level === "easy"
      ? list.filter((item) => item.level === "easy")
      : list;

  const mapTyped = (type, list) =>
    filterByLevel(list).map((item) => ({ ...item, type }));

  let pool = [];
  if (discipline === "mix") {
    pool = [
      ...mapTyped("gates", BANK.gates),
      ...mapTyped("chests", BANK.chests),
      ...mapTyped("sentences", BANK.sentences),
      ...mapTyped("spotting", BANK.spotting),
      ...mapTyped("riddles", BANK.riddles),
    ];
  } else {
    pool = mapTyped(discipline, BANK[discipline] || []);
  }

  let shuffled = shuffle(pool);
  while (shuffled.length < 10 && pool.length > 0) {
    shuffled = shuffled.concat(shuffle(pool));
  }
  return shuffled.slice(0, 10);
}

function startDiscipline(discipline) {
  trainerState.discipline = discipline;
  trainerState.tasks = buildTaskPool(discipline);
  trainerState.idx = 0;
  trainerState.correct = 0;
  trainerState.streak = 0;
  trainerState.bestStreak = 0;
  trainerState.answered = false;
  trainerState.mistakeDetails = [];
  trainerState.resultsSent = false;

  const meta = DISCIPLINE_META[discipline] || DISCIPLINE_META.gates;

  document.getElementById("trainer-menu").classList.add("hidden");
  document.getElementById("btn-back-menu").classList.remove("hidden");
  document.getElementById("trainer-screen").classList.remove("hidden");

  const bgEl = document.getElementById("trainer-station-bg");
  if (bgEl) bgEl.style.backgroundImage = `url('${meta.bg}')`;

  document.getElementById("arena-title").textContent = meta.title;
  document.getElementById("arena-level-tag").textContent =
    trainerState.level === "easy" ? "🌱 3. třída" : "🌲 4. třída";

  renderCurrentTask();
  if (GOOGLE_SHEET_URL) {
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const discTitle = DISCIPLINE_META[discipline]?.title || "Trenažér";

    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        event: "start_game",
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        modeLabel: `Trenažér – ${discTitle} (${lvlLabel})`,
      }),
    }).catch(() => {});
  }
}

function updateStatsBar() {
  const total = trainerState.tasks.length;
  const currentNum = Math.min(trainerState.idx + 1, total);
  document.getElementById("stat-progress").textContent =
    `Úkol ${currentNum} / ${total}`;
  document.getElementById("stat-correct").textContent =
    `✅ Správně: ${trainerState.correct}`;
  document.getElementById("stat-streak").textContent =
    `🔥 Série: ${trainerState.streak}`;
}

function renderCurrentTask() {
  trainerState.answered = false;
  updateStatsBar();

  const fb = document.getElementById("arena-feedback");
  const nextWrap = document.getElementById("arena-next-wrap");
  fb.classList.add("hidden");
  nextWrap.classList.add("hidden");

  const task = trainerState.tasks[trainerState.idx];
  const content = document.getElementById("arena-content");

  if (task.type === "gates") {
    content.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 14px;">
        <div class="step-counter">Doplň správné slovo do věty</div>
        <div>${task.sentence}</div>
      </div>
      <div class="gates-row">
        ${task.options
          .map(
            (opt) => `
          <button class="toll-gate-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            <span class="gate-bar">🚧</span>
            <span class="gate-word">${opt}</span>
            <span class="gate-sub">Vybrat</span>
          </button>
        `,
          )
          .join("")}
      </div>
    `;
  } else if (task.type === "chests") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 14px;">
        <div class="step-counter">Kam patří toto slovo?</div>
        <div style="font-size: 1.7rem; color: #1b4332;">🍃 ${task.word}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt === "🗑️ Chyták" ? opt : "🧰 " + opt}
          </button>
        `,
          )
          .join("")}
      </div>
    `;
  } else if (task.type === "sentences") {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    content.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 14px;">
        <div class="step-counter">Která věta je napsaná pravopisně správně?</div>
      </div>
      <div class="maze-signs-col">
        ${pair
          .map(
            (item) => `
          <button class="maze-sign-btn" data-ok="${item.ok}" onclick="handleSentenceChoice(this, ${item.ok})">
            🪧 ${item.text}
          </button>
        `,
          )
          .join("")}
      </div>
    `;
  } else if (task.type === "spotting") {
    content.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 14px;">
        <div class="step-counter">Klikni na 1 chybně napsané slovo ve větě</div>
      </div>
      <div class="book-page" style="text-align: center; font-size: 1.4rem;">
        ${task.tokens
          .map(
            (tok, i) => `
          <span class="book-word" id="spot-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>
        `,
          )
          .join(" ")}
      </div>
    `;
  } else if (task.type === "riddles") {
    const opts = shuffle(task.options);
    content.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 14px;">
        <div class="step-counter">Lesní hádanka</div>
        <div style="font-size: 1.2rem;">${task.question}</div>
      </div>
      <div class="trainer-options-grid">
        ${opts
          .map(
            (opt) => `
          <button class="trainer-choice-btn" data-opt="${opt}" onclick="handleChoice(this, '${opt}')">
            🌰 ${opt}
          </button>
        `,
          )
          .join("")}
      </div>
    `;
  }
}

function finishTaskStep(isOk, explanation) {
  trainerState.answered = true;
  const fb = document.getElementById("arena-feedback");

  if (isOk) {
    trainerState.correct++;
    trainerState.streak++;
    if (trainerState.streak > trainerState.bestStreak) {
      trainerState.bestStreak = trainerState.streak;
    }
    playSuccess();
    fb.textContent = `✅ Správně! ${explanation}`;
    fb.className = "feedback-box ok";
  } else {
    trainerState.streak = 0;
    recordTrainerMistake(trainerState.tasks[trainerState.idx]);
    playError();
    fb.textContent = `❌ Tentokrát to nevyšlo. ${explanation}`;
    fb.className = "feedback-box err";
  }

  fb.classList.remove("hidden");
  updateStatsBar();
  document.getElementById("arena-next-wrap").classList.remove("hidden");
}

function handleChoice(btnEl, picked) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = picked === task.correct;

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));

  if (isOk) {
    btnEl.classList.add("ans-correct");
  } else {
    btnEl.classList.add("ans-wrong");
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.opt === task.correct) b.classList.add("ans-correct");
    });
  }

  finishTaskStep(isOk, task.explain);
}

function handleSentenceChoice(btnEl, isOk) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];

  document
    .querySelectorAll("#arena-content button")
    .forEach((b) => (b.disabled = true));

  if (isOk) {
    btnEl.style.background = "#bbf7d0";
    btnEl.style.borderColor = "#16a34a";
  } else {
    btnEl.style.background = "#fee2e2";
    btnEl.style.borderColor = "#dc2626";
    document.querySelectorAll("#arena-content button").forEach((b) => {
      if (b.dataset.ok === "true") {
        b.style.background = "#bbf7d0";
        b.style.borderColor = "#16a34a";
      }
    });
  }

  finishTaskStep(isOk, task.explain);
}

function handleSpotClick(clickedIdx) {
  if (trainerState.answered) return;
  const task = trainerState.tasks[trainerState.idx];
  const isOk = clickedIdx === task.errIdx;

  const rightEl = document.getElementById(`spot-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }

  if (!isOk) {
    const wrongEl = document.getElementById(`spot-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }

  finishTaskStep(isOk, task.explain);
}

function nextTrainerTask() {
  trainerState.idx++;
  if (trainerState.idx >= trainerState.tasks.length) {
    showTrainerSummary();
  } else {
    renderCurrentTask();
  }
}

function updateStarsBar() {
  const keys = ["gates", "chests", "sentences", "spotting", "riddles"];
  let earned = 0;

  keys.forEach((key) => {
    const el = document.getElementById(`star-${key}`);
    if (!el) return;
    if (trainerState.completed[key]) {
      earned++;
      el.textContent = "⭐";
      el.classList.add("unlocked");
    } else {
      el.textContent = "☆";
      el.classList.remove("unlocked");
    }
  });

  return earned;
}

function showTrainerSummary() {
  const total = trainerState.tasks.length;
  const pct = Math.round((trainerState.correct / total) * 100);
  document.getElementById("arena-feedback").classList.add("hidden");
  document.getElementById("arena-next-wrap").classList.add("hidden");

  let earnedNewStar = false;

  // Udělíme hvězdičku za stanoviště při úspěšnosti alespoň 60 %
  if (pct >= 60 && trainerState.discipline !== "mix") {
    if (!trainerState.completed[trainerState.discipline]) {
      earnedNewStar = true;
    }
    trainerState.completed[trainerState.discipline] = true;

    const pin = document.getElementById(`tpin-${trainerState.discipline}`);
    if (pin) {
      pin.classList.add("done");
      const chk = pin.querySelector(".pin-check");
      if (chk) chk.classList.remove("hidden");
    }
  }

  // Odešleme výsledek do Google Tabulky (včetně mixu i pokusů pod 60 %, s pojistkou proti dvojímu odeslání)
  if (GOOGLE_SHEET_URL && !trainerState.resultsSent) {
    trainerState.resultsSent = true;
    const mistakesCount = total - trainerState.correct;
    const stationNumMap = {
      gates: 1,
      chests: 2,
      sentences: 3,
      spotting: 4,
      riddles: 5,
    };
    const stNum = stationNumMap[trainerState.discipline];
    const mBySt = stNum ? { [stNum]: mistakesCount } : {};
    const lvlLabel = trainerState.level === "easy" ? "3. třída" : "4. třída";
    const discTitle =
      DISCIPLINE_META[trainerState.discipline]?.title || "Trenažér";
    const mistakesText =
      trainerState.mistakeDetails.length > 0
        ? ` | chyby: ${trainerState.mistakeDetails.join(", ")}`
        : "";

    fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        code: trainerState.classCode || "Volná hra",
        name: trainerState.playerName,
        timeFormatted: "Trenažér",
        totalMistakes: mistakesCount,
        mistakesByStation: mBySt,
        mistakeDetails: `${discTitle} (${trainerState.correct}/${total})${mistakesText}`,
        hintsSummary: "0×",
        modeLabel: `Trenažér (${lvlLabel})`,
      }),
    }).catch(() => {});
  }

  const totalStars = updateStarsBar();

  let medal = "🌟";
  let msg = "Skvělá práce! Vyjmenovaná slova po M máš v malíčku!";
  if (pct < 60) {
    medal = "🌱";
    msg =
      "Dobrý začátek! Získej alespoň 60 % (6 správných odpovědí), ať se ti rozsvítí hvězdička ⭐.";
  } else if (totalStars === 5) {
    medal = "🏆";
    msg =
      "NEUVĚŘITELNÉ! Nasbíral jsi všech 5 zlatých hvězdiček ze všech stanovišť na mýtině!";
  } else if (earnedNewStar) {
    medal = "⭐";
    msg = `Paráda! Získáváš zlatou hvězdičku za toto stanoviště (máš už ${totalStars} z 5)!`;
  } else if (pct < 90) {
    medal = "🏅";
    msg = "Moc pěkný výsledek! Ještě pár tréninků a bude to bez jediné chyby.";
  }

  playSuccess();

  document.getElementById("arena-content").innerHTML = `
    <div style="text-align: center; padding: 16px 8px;">
      <div style="font-size: 3.4rem; margin-bottom: 8px;">${medal}</div>
      <h2>${totalStars === 5 ? "Mistr kouzelné mýtiny!" : "Trénink dokončen!"}</h2>
      <p class="intro-story" style="margin: 10px 0 16px;">${msg}</p>
      <div class="score-pills" style="justify-content: center; margin-bottom: 20px;">
        <span class="pill-stat ok">✅ Úspěšnost: ${trainerState.correct} / ${total} (${pct} %)</span>
        <span class="pill-stat">🔥 Nejdelší série: ${trainerState.bestStreak}</span>
        <span class="pill-stat">⭐ Hvězdičky: ${totalStars} / 5</span>
      </div>
      <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
        <button class="btn-primary" onclick="startDiscipline('${trainerState.discipline}')">
          🔄 Trénovat znovu (nové pořadí)
        </button>
        <button class="btn-wood" onclick="showTrainerMenu()">
          🗺️ Zpět na mapu trenažéru
        </button>
      </div>
    </div>
  `;
}

/* === NAČTENÍ JMÉNA Z PŘIHLÁŠENÍ === */
window.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("mytina_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        trainerState.playerName = parsed.playerName;
        trainerState.classCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = trainerState.classCode
      ? `${trainerState.playerName} (${trainerState.classCode})`
      : trainerState.playerName;
  }
});
