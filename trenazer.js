/* ==========================================================================
   LESNÍ TRENAŽÉR – Vyjmenovaná slova po M (jedna úroveň)
   5 stanovišť × 6 jedinečných sad (po 6 úkolech) + 7. sada 🎲 Náhodný výběr
   Stejný systém jako trenažér po L + ukládání do Google Sheets a diplom
   ========================================================================== */

const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbymx1b0yaEdAukU0NKjmk-a_uMy_J4spWH-V4Zoem8JIrvQ3FwqvTj93kiM8mH3TU-BNg/exec";
const GAME_LEVEL_LABEL = "Po M – Lesní trenažér";

const TOTAL_FIXED_SETS = 6; // Sady 1–6 jsou jedinečné
const RANDOM_SET_IDX = 6; // Index 6 = 7. sada (🎲 Náhodný výběr)
const TASKS_PER_SET = 6;

/* === STAV TRENAŽÉRU === */
const state = {
  accessCode: "",
  studentName: "Strážce mýtiny",
  playerName: "Strážce mýtiny",
  classCode: "",
  startTime: null,
  currentStation: 0,
  currentSetIdx: 0,
  starsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  completedSets: { 1: [], 2: [], 3: [], 4: [], 5: [] },
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  currentHint:
    "Vyber si libovolné stanoviště na mapě mýtiny a procvičuj vyjmenovaná slova po M!",
  soundOn: true,
  mistakes: 0,
  hintsUsed: 0,
  hintsByStation: { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  hintDetails: [],
  tasks: [],
  idx: 0,
  answered: false,
};

function totalStars() {
  return Object.values(state.starsByStation).reduce((a, b) => a + b, 0);
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* === ZVUKOVÉ EFEKTY (Web Audio API) === */
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playTone(freq, type = "sine", duration = 0.18) {
  if (!state.soundOn) return;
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
  playTone(523.25, "triangle", 0.14);
  setTimeout(() => playTone(659.25, "triangle", 0.14), 120);
  setTimeout(() => playTone(783.99, "triangle", 0.25), 240);
}

function playError() {
  playTone(210, "sawtooth", 0.25);
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  const btn = document.getElementById("btn-sound");
  if (btn) btn.textContent = state.soundOn ? "🔊" : "🔇";
}

/* ==========================================================================
   BANKA ÚLOH PO M – 6 JEDINEČNÝCH SAD PO 6 ÚKOLECH NA STANOVIŠTĚ (36 / st.)
   ========================================================================== */
const BANK = {
  /* ---------------- 1. MÝTNÁ BRÁNA (výběr správného slova) ---------------- */
  1: [
    // Sada 1
    {
      sentence: "Před jídlem si musíme pořádně ___ ruce mýdlem.",
      options: ["mýt", "mít"],
      correct: "mýt",
      hint: "„Mýt“ vodou a mýdlem je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      sentence: "Chtěl bych ___ doma malého křečka.",
      options: ["mýt", "mít"],
      correct: "mít",
      hint: "„Mít“ znamená vlastnit → píšeme měkké Í.",
    },
    {
      sentence: "U potoka si oplachoval tlapky pruhovaný ___.",
      options: ["mýval", "míval"],
      correct: "mýval",
      hint: "„Mýval“ je zvíře (vyjmenované slovo po M) → tvrdé Ý.",
    },
    {
      sentence: "Dědeček ___ na zahradě velký dřevěný stůl.",
      options: ["mýval", "míval"],
      correct: "míval",
      hint: "„Míval“ znamená dříve měl → měkké Í.",
    },
    {
      sentence: "___ všichni půjdeme v sobotu na výlet do lesa.",
      options: ["My", "Mi"],
      correct: "My",
      hint: "„My“ jako celá skupina (všichni) → tvrdé Y.",
    },
    {
      sentence: "Podej ___ prosím ten proutěný košík na houby.",
      options: ["my", "mi"],
      correct: "mi",
      hint: "„Mi“ znamená mně (jedné osobě) → měkké I.",
    },
    // Sada 2
    {
      sentence: "Náš nový spolužák je moc hodný a ___ kluk.",
      options: ["mýlí", "milý"],
      correct: "milý",
      hint: "„Milý“ (hodný) není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "Malá šedá ___ rychle proběhla podél pařezu.",
      options: ["myš", "míš"],
      correct: "myš",
      hint: "Zvířátko „myš“ je první vyjmenované slovo po M → tvrdé Y.",
    },
    {
      sentence: "Každý člověk se občas v něčem ___.",
      options: ["mýlí", "milý"],
      correct: "mýlí",
      hint: "„Mýlit se“ (dělat chybu) je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      sentence: "V kuchyni stojí hluboká porcelánová ___ na polévku.",
      options: ["mýsa", "mísa"],
      correct: "mísa",
      hint: "„Mísa“ (nádoba) není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Na zledovatělé cestě dostal vůz nebezpečný ___.",
      options: ["smyk", "smích"],
      correct: "smyk",
      hint: "„Smyk“ (uklouznutí) je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      sentence: "Z chaloupky se ozýval veselý dětský ___.",
      options: ["smyk", "smích"],
      correct: "smích",
      hint: "„Smích“ (od smát se) není vyjmenované slovo → měkké Í.",
    },
    // Sada 3
    {
      sentence: "Maminka šla ___ zašpiněné nádobí po obědě.",
      options: ["umýt", "umít"],
      correct: "umýt",
      hint: "„Umýt“ souvisí se slovem mýt (čistit vodou) → tvrdé Ý.",
    },
    {
      sentence: "Dřevorubci museli ___ staré nemocné stromy u cesty.",
      options: ["vymýtit", "vymítit"],
      correct: "vymýtit",
      hint: "„Vymýtit“ (vykácet les) souvisí se slovem mýtit → tvrdé Ý.",
    },
    {
      sentence: "V létě nad lesní studánkou poletoval drobný ___.",
      options: ["hmyz", "hmiz"],
      correct: "hmyz",
      hint: "„Hmyz“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      sentence: "Po celém lese se rozprostírá voňavá slunná ___.",
      options: ["mýtina", "mítina"],
      correct: "mýtina",
      hint: "„Mýtina“ (od mýtit les) → tvrdé Ý.",
    },
    {
      sentence: "Nezapomeň večer pečlivě ___ zahradní branku.",
      options: ["zamykat", "zamikat"],
      correct: "zamykat",
      hint: "„Zamykat“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      sentence: "Ze stromu vytekla hustá lepkavá ___.",
      options: ["mýza", "míza"],
      correct: "míza",
      hint: "„Míza“ není vyjmenované slovo po M → měkké Í.",
    },
    // Sada 4
    {
      sentence: "Vítr rozfoukal po louce bílé ___ pampelišek.",
      options: ["chmýří", "chmíří"],
      correct: "chmýří",
      hint: "„Chmýří“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      sentence: "Na mostě se dříve vybíralo poplatkové ___.",
      options: ["mýto", "míto"],
      correct: "mýto",
      hint: "„Mýto“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      sentence: "Sedli jsme si na naše oblíbené ___ pod dubem.",
      options: ["mýsto", "místo"],
      correct: "místo",
      hint: "„Místo“ není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Můj bratr si v duchu pořádně něco ___.",
      options: ["myslel", "mislel"],
      correct: "myslel",
      hint: "„Myslit“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      sentence: "K našemu ohništi se náhodou ___ zvědavý ježek.",
      options: ["nachomýtl", "nachomítl"],
      correct: "nachomýtl",
      hint: "„Nachomýtnout se“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      sentence: "Na jaře vál přes údolí jen ___ vánek.",
      options: ["mýrný", "mírný"],
      correct: "mírný",
      hint: "„Mírný“ (od mír) není vyjmenované slovo → měkké Í.",
    },
    // Sada 5
    {
      sentence: "Zkušený ___ pečuje o zvěř i o stromy v lese.",
      options: ["myslivec", "mislivec"],
      correct: "myslivec",
      hint: "„Myslivec“ je příbuzné ke slovu MYSLIT → tvrdé Y.",
    },
    {
      sentence: "Kuchařka začala vařečkou ___ těsto na koláč.",
      options: ["mýchat", "míchat"],
      correct: "míchat",
      hint: "„Míchat“ není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Babička vytáhla ze skříně čisté voňavé ___.",
      options: ["mýdlo", "mídlo"],
      correct: "mýdlo",
      hint: "„Mýdlo“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      sentence: "Po vodě v umyvadle plavaly bílé ___.",
      options: ["mydlinky", "midlinky"],
      correct: "mydlinky",
      hint: "„Mydlinky“ (od mýdlo) → tvrdé Y.",
    },
    {
      sentence: "Vlaštovka usedla na vysoký cihlový ___.",
      options: ["komýn", "komín"],
      correct: "komín",
      hint: "„Komín“ není vyjmenované slovo → měkké Í.",
    },
    {
      sentence: "Horský ___ byl po dešti celý rozblácený.",
      options: ["průsmyk", "průsmik"],
      correct: "průsmyk",
      hint: "„Průsmyk“ je příbuzné ke slovu SMYK → tvrdé Y.",
    },
    // Sada 6
    {
      sentence: "V lese jsme našli sladké červené ___.",
      options: ["maliny", "malyny"],
      correct: "maliny",
      hint: "„Maliny“ není vyjmenované slovo → měkké I.",
    },
    {
      sentence: "Dědeček mi vyprávěl, že se v životě dopustil ___.",
      options: ["omylu", "omilu"],
      correct: "omylu",
      hint: "„Omyl“ (od mýlit se) → tvrdé Y.",
    },
    {
      sentence: "Tatínek musel ráno ___ zamčené dveře dílny.",
      options: ["odemykat", "odemikat"],
      correct: "odemykat",
      hint: "„Odemykat“ (od zamykat) → tvrdé Y.",
    },
    {
      sentence: "Malá ___ rychle zalezla do své díry pod skříní.",
      options: ["myška", "miška"],
      correct: "myška",
      hint: "„Myška“ (od myš) → tvrdé Y.",
    },
    {
      sentence: "U plotu visel na hřebíku malý ___ domeček.",
      options: ["hmyzí", "hmizí"],
      correct: "hmyzí",
      hint: "„Hmyzí“ (od hmyz) → tvrdé Y.",
    },
    {
      sentence: "Představ si, co ___ dnes řekla paní učitelka!",
      options: ["my", "mi"],
      correct: "mi",
      hint: "„Mi“ znamená mně (jedné osobě) → měkké I.",
    },
  ],

  /* ---------------- 2. MÝVALOVA KOMŮRKA (třídění slov) ---------------- */
  2: [
    // Sada 1
    {
      word: "myška",
      options: ["MYŠ", "MÝDLO", "ZAMYKAT", "🚫 Chyták (I/Í)"],
      correct: "MYŠ",
      hint: "„myška“ je malá myš → příbuzné k vyjmenovanému slovu MYŠ.",
    },
    {
      word: "mydlinky",
      options: ["MÝDLO", "HMYZ", "SMYK", "🚫 Chyták (I/Í)"],
      correct: "MÝDLO",
      hint: "„mydlinky“ jsou bubliny z mýdla → příbuzné ke slovu MÝDLO.",
    },
    {
      word: "odemykat",
      options: ["ZAMYKAT", "MÝTIT", "MÝTO", "🚫 Chyták (I/Í)"],
      correct: "ZAMYKAT",
      hint: "„odemykat“ je opak slova ZAMYKAT.",
    },
    {
      word: "hmyzí",
      options: ["HMYZ", "MYŠ", "CHMÝŘÍ", "🚫 Chyták (I/Í)"],
      correct: "HMYZ",
      hint: "„hmyzí“ (např. hmyzí domeček) souvisí se slovem HMYZ.",
    },
    {
      word: "smyčka",
      options: ["SMYK", "ZAMYKAT", "MÝDLO", "🚫 Chyták (I/Í)"],
      correct: "SMYK",
      hint: "„smyčka“ je příbuzné slovo ke slovu SMYK.",
    },
    {
      word: "miska",
      options: ["MYŠ", "MÝDLO", "HMYZ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Nádoba „miska“ má měkké I a nesouvisí s myší.",
    },
    // Sada 2
    {
      word: "průsmyk",
      options: ["SMYK", "MÝTIT", "MÝTO", "🚫 Chyták (I/Í)"],
      correct: "SMYK",
      hint: "„průsmyk“ (horský průchod) je příbuzné ke slovu SMYK.",
    },
    {
      word: "mýtina",
      options: ["MÝTIT", "MÝTO", "MYSLIT", "🚫 Chyták (I/Í)"],
      correct: "MÝTIT",
      hint: "„mýtina“ vznikne kácením (mýcením) lesa → slovo MÝTIT.",
    },
    {
      word: "mýtné",
      options: ["MÝTO", "MÝTIT", "MÝLIT SE", "🚫 Chyták (I/Í)"],
      correct: "MÝTO",
      hint: "„mýtné“ (poplatek za průjezd) souvisí se slovem MÝTO.",
    },
    {
      word: "omyl",
      options: ["MÝLIT SE", "MYSLIT", "HMYZ", "🚫 Chyták (I/Í)"],
      correct: "MÝLIT SE",
      hint: "„omyl“ je chyba, když se někdo mýlí → MÝLIT SE.",
    },
    {
      word: "myslivec",
      options: ["MYSLIT", "MÝLIT SE", "MÝTIT", "🚫 Chyták (I/Í)"],
      correct: "MYSLIT",
      hint: "„myslivec“ je slovo příbuzné k vyjmenovanému slovu MYSLIT.",
    },
    {
      word: "míchat",
      options: ["MÝDLO", "SMYK", "MÝTIT", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Slovo „míchat“ (měkké Í) není vyjmenované slovo po M.",
    },
    // Sada 3
    {
      word: "umyvadlo",
      options: ["MÝT", "MÝTIT", "MÝTO", "🚫 Chyták (I/Í)"],
      correct: "MÝT",
      hint: "„umyvadlo“ slouží k mytí → slovo MÝT.",
    },
    {
      word: "myšlenka",
      options: ["MYSLIT", "MÝLIT SE", "MYŠ", "🚫 Chyták (I/Í)"],
      correct: "MYSLIT",
      hint: "„myšlenka“ je příbuzná ke slovu MYSLIT.",
    },
    {
      word: "vymýtit",
      options: ["MÝTIT", "MÝTO", "SMYK", "🚫 Chyták (I/Í)"],
      correct: "MÝTIT",
      hint: "„vymýtit“ (vykácet) souvisí se slovem MÝTIT.",
    },
    {
      word: "mýtnice",
      options: ["MÝTO", "MÝDLO", "HMYZ", "🚫 Chyták (I/Í)"],
      correct: "MÝTO",
      hint: "„mýtnice“ je domek u mýtné brány → MÝTO.",
    },
    {
      word: "zmýlit se",
      options: ["MÝLIT SE", "MYSLIT", "ZAMYKAT", "🚫 Chyták (I/Í)"],
      correct: "MÝLIT SE",
      hint: "„zmýlit se“ (udělat chybu) → MÝLIT SE.",
    },
    {
      word: "míza",
      options: ["HMYZ", "MÝTIT", "CHMÝŘÍ", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Stromová „míza“ se píše s měkkým Í.",
    },
    // Sada 4
    {
      word: "namydlit",
      options: ["MÝDLO", "MÝT", "SMYK", "🚫 Chyták (I/Í)"],
      correct: "MÝDLO",
      hint: "„namydlit“ souvisí se slovem MÝDLO.",
    },
    {
      word: "zamykací",
      options: ["ZAMYKAT", "MÝTO", "MYŠ", "🚫 Chyták (I/Í)"],
      correct: "ZAMYKAT",
      hint: "„zamykací“ je od slova ZAMYKAT.",
    },
    {
      word: "myší (díra)",
      options: ["MYŠ", "MYSLIT", "HMYZ", "🚫 Chyták (I/Í)"],
      correct: "MYŠ",
      hint: "„myší“ je přivlastňovací slovo od MYŠ.",
    },
    {
      word: "smyčec",
      options: ["SMYK", "MÝDLO", "ZAMYKAT", "🚫 Chyták (I/Í)"],
      correct: "SMYK",
      hint: "„smyčec“ u houslí je příbuzný ke slovu SMYK.",
    },
    {
      word: "vymýšlet",
      options: ["MYSLIT", "MÝLIT SE", "MÝT", "🚫 Chyták (I/Í)"],
      correct: "MYSLIT",
      hint: "„vymýšlet“ je příbuzné ke slovu MYSLIT.",
    },
    {
      word: "místo",
      options: ["MÝTO", "MÝTIT", "SMYK", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! Slovo „místo“ (měkké Í) nesouvisí s mýtem.",
    },
    // Sada 5
    {
      word: "hmyzožravec",
      options: ["HMYZ", "MYŠ", "SMYK", "🚫 Chyták (I/Í)"],
      correct: "HMYZ",
      hint: "„hmyzožravec“ se živí hmyzem → HMYZ.",
    },
    {
      word: "chmýříčko",
      options: ["CHMÝŘÍ", "MÝDLO", "MYŠ", "🚫 Chyták (I/Í)"],
      correct: "CHMÝŘÍ",
      hint: "„chmýříčko“ je malé chmýří → CHMÝŘÍ.",
    },
    {
      word: "přimykat",
      options: ["ZAMYKAT", "SMYK", "MÝTO", "🚫 Chyták (I/Í)"],
      correct: "ZAMYKAT",
      hint: "„přimykat“ souvisí se slovem ZAMYKAT.",
    },
    {
      word: "mylný",
      options: ["MÝLIT SE", "MYSLIT", "MÝT", "🚫 Chyták (I/Í)"],
      correct: "MÝLIT SE",
      hint: "„mylný“ (chybný) je od slova MÝLIT SE.",
    },
    {
      word: "mýdlenka",
      options: ["MÝDLO", "MÝTIT", "HMYZ", "🚫 Chyták (I/Í)"],
      correct: "MÝDLO",
      hint: "„mýdlenka“ je krabička na mýdlo → MÝDLO.",
    },
    {
      word: "milý (kluk)",
      options: ["MÝLIT SE", "MYSLIT", "MÝDLO", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „milý“ (hodný) má měkké I.",
    },
    // Sada 6
    {
      word: "neomyvatelný",
      options: ["MÝT", "MÝDLO", "MÝTIT", "🚫 Chyták (I/Í)"],
      correct: "MÝT",
      hint: "„neomyvatelný“ (nelze omýt) → MÝT.",
    },
    {
      word: "smýčit",
      options: ["SMYK", "ZAMYKAT", "MYŠ", "🚫 Chyták (I/Í)"],
      correct: "SMYK",
      hint: "„smýčit“ je příbuzné ke slovu SMYK.",
    },
    {
      word: "rozmýšlet",
      options: ["MYSLIT", "MÝLIT SE", "CHMÝŘÍ", "🚫 Chyták (I/Í)"],
      correct: "MYSLIT",
      hint: "„rozmýšlet“ je od slova MYSLIT.",
    },
    {
      word: "ochmýřený",
      options: ["CHMÝŘÍ", "HMYZ", "MÝTO", "🚫 Chyták (I/Í)"],
      correct: "CHMÝŘÍ",
      hint: "„ochmýřený“ souvisí se slovem CHMÝŘÍ.",
    },
    {
      word: "průmysl",
      options: ["MYSLIT", "SMYK", "MÝTIT", "🚫 Chyták (I/Í)"],
      correct: "MYSLIT",
      hint: "„průmysl“ je příbuzné ke slovu MYSLIT.",
    },
    {
      word: "mít (knihu)",
      options: ["MÝT", "MÝDLO", "MÝTO", "🚫 Chyták (I/Í)"],
      correct: "🚫 Chyták (I/Í)",
      hint: "Chyták! „mít“ (vlastnit) má měkké Í.",
    },
  ],

  /* ---------------- 3. STEZKA PŘES MÝTINU (správná věta) ---------------- */
  3: [
    // Sada 1
    {
      good: "Uprostřed lesa se rozprostírá slunná mýtina.",
      bad: "Na konci stezky je malá lesní mítina.",
      hint: "„mýtina“ je příbuzné ke slovu MÝTIT → píšeme tvrdé Ý.",
    },
    {
      good: "Na keři v lese dozrály sladké červené maliny.",
      bad: "Do košíku jsme nasbírali čerstvé malyny.",
      hint: "„maliny“ není vyjmenované slovo po M → píšeme měkké I.",
    },
    {
      good: "Kolem lesní studánky bzučel drobný hmyz.",
      bad: "Nad loukou poletoval všelijaký hmiz.",
      hint: "„hmyz“ je vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    {
      good: "Ze střechy hájenky stoupá bílý kouř z komína.",
      bad: "Vlaštovka usedla na vysoký cihlový komýn.",
      hint: "„komín“ není vyjmenované slovo po M → píšeme měkké Í.",
    },
    {
      good: "Po umytí rukou zůstaly v umyvadle bílé mydlinky.",
      bad: "Na dlani se mi vytvořily voňavé midlinky.",
      hint: "„mydlinky“ jsou od vyjmenovaného slova MÝDLO → tvrdé Y.",
    },
    {
      good: "Našli jsme tajné místo pod starým dubem.",
      bad: "Tohle je naše nejoblíbenější mýsto v lese.",
      hint: "„místo“ není vyjmenované slovo po M → píšeme měkké Í.",
    },
    // Sada 2
    {
      good: "Nezapomeň večer pečlivě zamykat zahradní branku.",
      bad: "Hajný začal těžkým klíčem zamikat dveře.",
      hint: "„zamykat“ je vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    {
      good: "Vítr rozfoukal po louce bílé chmýří pampelišek.",
      bad: "Ptáčata v hnízdě mají ještě jemné chmíří.",
      hint: "„chmýří“ je vyjmenované slovo po M → píšeme tvrdé Ý.",
    },
    {
      good: "Včera odpoledne vál přes mýtinu jen mírný vánek.",
      bad: "Od potoka foukal příjemný a mýrný vítr.",
      hint: "„mírný“ (od mír) není vyjmenované slovo → píšeme měkké Í.",
    },
    {
      good: "Ten starý myslivec se v lese nikdy nezmýlí.",
      bad: "Ani zkušený stopař se občas nezmílí v cestě.",
      hint: "„myslivec“ (myslit) i „nezmýlí“ (mýlit se) mají tvrdé Y/Ý.",
    },
    {
      good: "K našemu táboráku se náhodou nachomýtl zvědavý ježek.",
      bad: "Kolem stanu se přichomítl malý zatoulaný pes.",
      hint: "„nachomýtl“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      good: "Horský průsmyk byl po nočním dešti celý rozblácený.",
      bad: "Úzký skalní průsmik vedl až na druhou stranu hory.",
      hint: "„průsmyk“ je příbuzné ke slovu SMYK → tvrdé Y.",
    },
    // Sada 3
    {
      good: "U potoka si oplachoval jablko pruhovaný mýval.",
      bad: "Dědeček v mládí mýval velkého bílého psa.",
      hint: "Zvíře „mýval“ (Ý), minulý čas od mít „míval“ (Í).",
    },
    {
      good: "My všichni se moc těšíme na školní výlet.",
      bad: "Podej my prosím ten červený batoh.",
      hint: "„My“ (všichni) → Y, „mi“ (mně) → I.",
    },
    {
      good: "Před obědem si důkladně umyj ruce mýdlem.",
      bad: "Na umyvadle leželo nové voňavé mídlo.",
      hint: "„mýdlo“ i „umyj“ mají tvrdé Y/Ý.",
    },
    {
      good: "Malá šedá myš rychle přeběhla přes cestu.",
      bad: "V koutě spala docela malá miška.",
      hint: "„myš“ i „myška“ mají tvrdé Y.",
    },
    {
      good: "Na stole stojí hluboká porcelánová mísa.",
      bad: "Babička dala těsto do velké mýsy.",
      hint: "Nádoba „mísa“ má měkké Í.",
    },
    {
      good: "Dřevorubci museli vymýtit staré suché stromy.",
      bad: "V lese začali dělníci rychle vymítit houštinu.",
      hint: "„vymýtit“ (od mýtit) má tvrdé Ý.",
    },
    // Sada 4
    {
      good: "Z pokoje se ozýval hlasitý dětský smích.",
      bad: "Na namrzlé silnici dostal řidič smích.",
      hint: "„smích“ (od smát se) má Í, „smyk“ (uklouznutí) má Y.",
    },
    {
      good: "Rád bych si odpoledne zamíchal ovocný salát.",
      bad: "Musíme pořádně zamýchat barvu v plechovce.",
      hint: "„míchat“ není vyjmenované slovo → měkké Í.",
    },
    {
      good: "Kolem naší chaloupky vede stará mýtná cesta.",
      bad: "Na hranicích se dříve platilo vysoké míto.",
      hint: "„mýto“ i „mýtná“ mají tvrdé Ý.",
    },
    {
      good: "Po dlouhém běhu měl na tváři velký úsměv.",
      bad: "Každý z nás může občas udělat nějaký omil.",
      hint: "„omyl“ (od mýlit se) má tvrdé Y.",
    },
    {
      good: "Tatínek připevnil na dřevěné dveře nový zámek.",
      bad: "Děti se učily správně odemikat starou branku.",
      hint: "„odemykat“ (od zamykat) má tvrdé Y.",
    },
    {
      good: "Na zahradě kvete náš oblíbený hmyzí domeček.",
      bad: "Včela i motýl patří mezi užitečný hmiz.",
      hint: "„hmyz“ i „hmyzí“ mají tvrdé Y.",
    },
    // Sada 5
    {
      good: "Mám vymyšlenou krásnou pohádku o lese.",
      bad: "Bráška si pořád vymíšlí nové hry.",
      hint: "„vymýšlet“ i „vymyšlený“ (od myslit) mají tvrdé Y/Ý.",
    },
    {
      good: "Při jízdě na kole jsme se drželi správné stopy.",
      bad: "Na kluzkém listí dostal můj bike silný smik.",
      hint: "„smyk“ je vyjmenované slovo → tvrdé Y.",
    },
    {
      good: "Zraněný strom měl na kůře čerstvou mízu.",
      bad: "Po kmeni borovice pomalu stékala lesní mýza.",
      hint: "„míza“ není vyjmenované slovo → měkké Í.",
    },
    {
      good: "Zahrádkáři se snažili ochmýřit mladé stromky.",
      bad: "Na hlavě ptáčete vyrostlo měkké chmíříčko.",
      hint: "„chmýří“ i „chmýříčko“ mají tvrdé Ý.",
    },
    {
      good: "Pan učitel je k dětem vždy velmi milý.",
      bad: "Naše babička je k nám moc mylá.",
      hint: "„milý“ (hodný) má měkké I.",
    },
    {
      good: "Všichni jsme si po výletě umyli zablácené boty.",
      bad: "Chtěl bych si v létě umít celé kolo.",
      hint: "„umýt“ (od mýt) má tvrdé Ý.",
    },
    // Sada 6
    {
      good: "Na půdě jsme zaslechli tiché myší škrábání.",
      bad: "V koutě se krčila malá šedá miší rodinka.",
      hint: "„myší“ (od myš) má tvrdé Y.",
    },
    {
      good: "Myslivec ráno vyrazil zkontrolovat lesní krmelec.",
      bad: "Starý mislivec znal každý strom v revíru.",
      hint: "„myslivec“ (od myslit) má tvrdé Y.",
    },
    {
      good: "Pověsil jsem mýdlo do čisté nové mýdlenky.",
      bad: "V koupelně chyběla skleněná mídlenka.",
      hint: "„mýdlenka“ (od mýdlo) má tvrdé Ý.",
    },
    {
      good: "Děti rády sbírají v lese sladké maliny.",
      bad: "Maminka upekla výborný malynový koláč.",
      hint: "„maliny“ i „malinový“ mají měkké I.",
    },
    {
      good: "Náš soused vždy večer pečlivě zamyká bránu.",
      bad: "Zahrádkář zapomněl včera zamikat kůlnu.",
      hint: "„zamyká“ i „zamykat“ mají tvrdé Y.",
    },
    {
      good: "Rozhodl jsem se, že si ještě vše rozmyslím.",
      bad: "Zítra si svůj plán pořádně rozmislym.",
      hint: "„rozmyslet“ (od myslit) má tvrdé Y.",
    },
  ],

  /* ---------------- 4. ZÁPISNÍK STRÁŽCE (lovec chyb) ---------------- */
  4: [
    // Sada 1
    {
      tokens: ["Dnes", "ráno", "jsem", "musel", "zamikat", "bránu."],
      errIdx: 4,
      fix: "zamykat",
      hint: "Sloveso „zamykat“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      tokens: ["Nad", "vodou", "bzučel", "nějaký", "drobný", "hmiz."],
      errIdx: 5,
      fix: "hmyz.",
      hint: "Podstatné jméno „hmyz“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      tokens: ["Před", "svačinou", "si", "umyj", "tlapky", "mídlem."],
      errIdx: 5,
      fix: "mýdlem.",
      hint: "Slovo „mýdlo“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      tokens: ["Na", "stole", "stojí", "miska", "a", "malá", "miška."],
      errIdx: 6,
      fix: "myška.",
      hint: "„myška“ je příbuzná ke slovu MYŠ → tvrdé Y.",
    },
    {
      tokens: ["U", "potoka", "bydlí", "náš", "kamarád", "míval", "Míša."],
      errIdx: 5,
      fix: "mýval",
      hint: "Zvíře „mýval“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      tokens: ["V", "trávě", "rostly", "sladké", "malyny", "a", "jahody."],
      errIdx: 4,
      fix: "maliny",
      hint: "„maliny“ není vyjmenované slovo → měkké I.",
    },
    // Sada 2
    {
      tokens: ["Za", "kopcem", "začíná", "široká", "lesní", "mítina."],
      errIdx: 5,
      fix: "mýtina.",
      hint: "„mýtina“ je příbuzná ke slovu MÝTIT → tvrdé Ý.",
    },
    {
      tokens: ["Na", "tomto", "místě", "se", "dříve", "platilo", "míto."],
      errIdx: 6,
      fix: "mýto.",
      hint: "„mýto“ (poplatek) je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      tokens: ["Na", "cestě", "pokryté", "mízou", "dostal", "vozík", "smik."],
      errIdx: 6,
      fix: "smyk.",
      hint: "„smyk“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      tokens: ["Zkušený", "hajný", "se", "v", "lese", "nikdy", "nemílí."],
      errIdx: 6,
      fix: "nemýlí.",
      hint: "„nemýlí“ je od vyjmenovaného slova MÝLIT SE → tvrdé Ý.",
    },
    {
      tokens: ["Nad", "loukou", "poletovalo", "bílé", "chmíří", "pampelišek."],
      errIdx: 4,
      fix: "chmýří",
      hint: "„chmýří“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      tokens: ["Ze", "střechy", "chalupy", "stoupal", "kouř", "z", "komýna."],
      errIdx: 6,
      fix: "komína.",
      hint: "„komín“ není vyjmenované slovo po M → měkké Í.",
    },
    // Sada 3
    {
      tokens: [
        "K",
        "táboráku",
        "se",
        "nečekaně",
        "nachomítl",
        "malý",
        "ježek.",
      ],
      errIdx: 4,
      fix: "nachomýtl",
      hint: "„nachomýtnout se“ má tvrdé Ý.",
    },
    {
      tokens: ["V", "kuchyni", "stojí", "velká", "porcelánová", "mýsa."],
      errIdx: 5,
      fix: "mísa.",
      hint: "Nádoba „mísa“ má měkké Í.",
    },
    {
      tokens: ["Můj", "strýc", "pracuje", "jako", "lesní", "mislivec."],
      errIdx: 5,
      fix: "myslivec.",
      hint: "„myslivec“ (od myslit) má tvrdé Y.",
    },
    {
      tokens: ["Po", "umytí", "rukou", "zůstaly", "všude", "midlinky."],
      errIdx: 5,
      fix: "mydlinky.",
      hint: "„mydlinky“ (od mýdlo) má tvrdé Y.",
    },
    {
      tokens: ["Na", "procházce", "nás", "chytil", "slabý", "mýrný", "déšť."],
      errIdx: 5,
      fix: "mírný",
      hint: "„mírný“ (od mír) má měkké Í.",
    },
    {
      tokens: ["Dřevorubec", "musel", "starý", "dub", "brzy", "vymítit."],
      errIdx: 5,
      fix: "vymýtit.",
      hint: "„vymýtit“ (od mýtit) má tvrdé Ý.",
    },
    // Sada 4
    {
      tokens: [
        "V",
        "horském",
        "průsmiku",
        "foukal",
        "velmi",
        "studený",
        "vítr.",
      ],
      errIdx: 2,
      fix: "průsmyku",
      hint: "„průsmyk“ (od smyk) má tvrdé Y.",
    },
    {
      tokens: ["Z", "lesní", "chaloupky", "se", "ozýval", "veselý", "smych."],
      errIdx: 6,
      fix: "smích.",
      hint: "„smích“ (od smát se) má měkké Í.",
    },
    {
      tokens: ["Stalo", "se", "to", "jen", "náhodným", "omilem."],
      errIdx: 5,
      fix: "omylem",
      hint: "„omylem“ je příbuzné k vyjmenovanému slovo",
    },
    {
      tokens: [
        "Na",
        "dřevěných",
        "dveřích",
        "jsme",
        "museli",
        "odemikat",
        "zámek.",
      ],
      errIdx: 5,
      fix: "odemykat",
      hint: "„odemykat“ (od zamykat) má tvrdé Y.",
    },
    {
      tokens: ["Ze", "skleněné", "misky", "si", "můžeš", "nabrat", "mýzu."],
      errIdx: 6,
      fix: "mízu.",
      hint: "„míza“ není vyjmenované slovo → měkké Í.",
    },
    {
      tokens: ["Našeho", "kamaráda", "mají", "všichni", "rádi,", "je", "mylý."],
      errIdx: 6,
      fix: "milý.",
      hint: "„milý“ (hodný) má měkké I.",
    },
    // Sada 5
    {
      tokens: ["Babička", "začala", "vařečkou", "mýchat", "polévku."],
      errIdx: 3,
      fix: "míchat",
      hint: "„míchat“ není vyjmenované slovo → měkké Í.",
    },
    {
      tokens: ["Na", "zahradě", "nám", "visí", "nový", "hmizí", "domeček."],
      errIdx: 5,
      fix: "hmyzí",
      hint: "„hmyzí“ (od hmyz) má tvrdé Y.",
    },
    {
      tokens: ["Před", "tím,", "než", "něco", "řekneš,", "vše", "rozmisli."],
      errIdx: 6,
      fix: "rozmysli.",
      hint: "„rozmyslet“ (od myslit) má tvrdé Y.",
    },
    {
      tokens: ["Mi", "všichni", "půjdeme", "v", "sobotu", "na", "výlet."],
      errIdx: 0,
      fix: "My",
      hint: "„My“ jako celá skupina → tvrdé Y.",
    },
    {
      tokens: ["Z", "košíku", "vypadla", "čerstvá", "lesní", "malina."],
      errIdx: 5,
      fix: "malina.",
      hint: "„malina“ má správně měkké I.",
    },
    {
      tokens: ["Chtěl", "bych", "doma", "mýt", "malého", "bílého", "králíka."],
      errIdx: 3,
      fix: "mít",
      hint: "„mít“ (vlastnit) má měkké Í.",
    },
    // Sada 6
    {
      tokens: ["Maminka", "koupila", "do", "koupelny", "novou", "mídlenku."],
      errIdx: 5,
      fix: "mýdlenku.",
      hint: "„mýdlenka“ (od mýdlo) má tvrdé Ý.",
    },
    {
      tokens: ["U", "lesní", "cesty", "bylo", "naše", "tajné", "mýsto."],
      errIdx: 6,
      fix: "místo.",
      hint: "„místo“ není vyjmenované slovo → měkké Í.",
    },
    {
      tokens: ["Při", "úklidu", "můžeme", "v", "dílny", "vše", "smíčit."],
      errIdx: 6,
      fix: "smýčit.",
      hint: "„smýčit“ (od smyk) má tvrdé Ý.",
    },
    {
      tokens: ["Z", "hnízda", "vypadlo", "malé", "ochmířené", "ptáčátko."],
      errIdx: 4,
      fix: "ochmýřené",
      hint: "„ochmýřený“ (od chmýří) má tvrdé Ý.",
    },
    {
      tokens: ["Rád", "si", "vymíšlím", "nové", "dobrodružné", "příběhy."],
      errIdx: 2,
      fix: "vymýšlím",
      hint: "„vymýšlet“ (od myslit) má tvrdé Ý.",
    },
    {
      tokens: ["Mám", "si", "před", "večeří", "umít", "obě", "ruce."],
      errIdx: 4,
      fix: "umýt",
      hint: "„umýt“ (čistit vodou) má tvrdé Ý.",
    },
  ],

  /* ---------------- 5. HÁDANKY U PAŘEZU (váha) ---------------- */
  5: [
    // Sada 1
    {
      question:
        "Drobný lesní hlodavec s dlouhým ocáskem, první vyjmenované slovo po M:",
      options: ["myš", "miš", "mýval"],
      correct: "myš",
      explain: "„myš“ je hned první vyjmenované slovo po M → tvrdé Y.",
    },
    {
      question:
        "Věc, kterou používáme spolu s vodou k mytí rukou, aby dělala bublinky:",
      options: ["mýdlo", "mídlo", "mísa"],
      correct: "mýdlo",
      explain: "„mýdlo“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      question: "Otáčet klíčem v zámku, aby nikdo nemohl vstoupit:",
      options: ["zamykat", "zamikat", "míchat"],
      correct: "zamykat",
      explain: "„zamykat“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      question: "Souhrnný název pro brouky, včely, motýly a komáry:",
      options: ["hmyz", "hmiz", "myš"],
      correct: "hmyz",
      explain: "„hmyz“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      question: "Nebezpečné uklouznutí kol auta nebo saní na ledu:",
      options: ["smyk", "smik", "smích"],
      correct: "smyk",
      explain: "„smyk“ je vyjmenované slovo po M → tvrdé Y.",
    },
    {
      question:
        "Medvídek s černou maskou kolem očí, který si oplachuje potravu:",
      options: ["mýval", "míval", "myslivec"],
      correct: "mýval",
      explain: "„mýval“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    // Sada 2
    {
      question: "Jemné, lehounké peříčko nebo bílé chomáčky pampelišky:",
      options: ["chmýří", "chmíří", "míza"],
      correct: "chmýří",
      explain: "„chmýří“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      question:
        "Poplatek, který se dříve platil za průjezd přes most nebo bránu:",
      options: ["mýto", "míto", "místo"],
      correct: "mýto",
      explain: "„mýto“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      question: "Kácet stromy v lese, až vznikne volná mýtina:",
      options: ["mýtit", "mítit", "míchat"],
      correct: "mýtit",
      explain: "„mýtit“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      question: "Náhoda, když se někdo nečekaně objeví na nějakém místě:",
      options: ["nachomýtnout se", "nachomítnout se", "namydlit se"],
      correct: "nachomýtnout se",
      explain: "„nachomýtnout se“ je vyjmenované slovo po M → tvrdé Ý.",
    },
    {
      question: "Úzký horský průchod mezi dvěma hřebeny hor:",
      options: ["průsmyk", "průsmik", "průhled"],
      correct: "průsmyk",
      explain: "„průsmyk“ je příbuzné ke slovu SMYK → tvrdé Y.",
    },
    {
      question: "Člověk, který pečuje o zvěř a les a nosí zelenou kamizolu:",
      options: ["myslivec", "mislivec", "mýtný"],
      correct: "myslivec",
      explain: "„myslivec“ je příbuzné ke slovu MYSLIT → tvrdé Y.",
    },
    // Sada 3
    {
      question: "Místo v lese, kde byly vykáceny stromy a svítí tam sluníčko:",
      options: ["mýtina", "mítina", "místo"],
      correct: "mýtina",
      explain: "„mýtina“ (od mýtit) → tvrdé Ý.",
    },
    {
      question: "Co vzniká na rukou, když mydlo spojíme s vodou?",
      options: ["mydlinky", "midlinky", "maliny"],
      correct: "mydlinky",
      explain: "„mydlinky“ (od mýdlo) → tvrdé Y.",
    },
    {
      question: "Opačný význam slova „zamykat“:",
      options: ["odemykat", "odemikat", "mýtit"],
      correct: "odemykat",
      explain: "„odemykat“ (od zamykat) → tvrdé Y.",
    },
    {
      question: "Hluboká nádoba na polévku nebo salát:",
      options: ["mísa", "mýsa", "myš"],
      correct: "mísa",
      explain: "„mísa“ není vyjmenované slovo → měkké Í.",
    },
    {
      question: "Chyba, které se dopustíme, když se v něčem splete:",
      options: ["omyl", "omil", "mýval"],
      correct: "omyl",
      explain: "„omyl“ (od mýlit se) → tvrdé Y.",
    },
    {
      question: "Sladká hustá šťáva, která vytéká z poraněného stromu:",
      options: ["míza", "mýza", "mýto"],
      correct: "míza",
      explain: "„míza“ není vyjmenované slovo → měkké Í.",
    },
    // Sada 4
    {
      question: "Sloveso, které znamená čistit se vodou:",
      options: ["mýt", "mít", "míchat"],
      correct: "mýt",
      explain: "„mýt“ (vodou) je vyjmenované slovo → tvrdé Ý.",
    },
    {
      question: "Sloveso, které znamená něco vlastnit:",
      options: ["mít", "mýt", "mýtit"],
      correct: "mít",
      explain: "„mít“ (vlastnit) má měkké Í.",
    },
    {
      question: "Zařízení v koupelně, ve kterém si myjeme ruce:",
      options: ["umyvadlo", "umivadlo", "mýdlenka"],
      correct: "umyvadlo",
      explain: "„umyvadlo“ (od mýt) → tvrdé Y.",
    },
    {
      question: "Co nám běží hlavou, když přemýšlíme?",
      options: ["myšlenka", "mišlenka", "míza"],
      correct: "myšlenka",
      explain: "„myšlenka“ (od myslit) → tvrdé Y.",
    },
    {
      question: "Sladké červené lesní plody:",
      options: ["maliny", "malyny", "mydlinky"],
      correct: "maliny",
      explain: "„maliny“ nejsou vyjmenované slovo → měkké I.",
    },
    {
      question: "Domeček ze dřeva a šišek pro broučky a včely:",
      options: ["hmyzí domeček", "hmizí domeček", "myší domeček"],
      correct: "hmyzí domeček",
      explain: "„hmyzí“ (od hmyz) → tvrdé Y.",
    },
    // Sada 5
    {
      question: "Cihlová část střechy, ze které stoupá kouř:",
      options: ["komín", "komýn", "mýto"],
      correct: "komín",
      explain: "„komín“ není vyjmenované slovo → měkké Í.",
    },
    {
      question: "Krabička nebo mistička na odložení mýdla:",
      options: ["mýdlenka", "mídlenka", "miska"],
      correct: "mýdlenka",
      explain: "„mýdlenka“ (od mýdlo) → tvrdé Ý.",
    },
    {
      question: "Dlouhá tyčka s koňskými žíněmi, kterou se hraje na housle:",
      options: ["smyčec", "smičec", "smích"],
      correct: "smyčec",
      explain: "„smyčec“ (od smyk) → tvrdé Y.",
    },
    {
      question: "Kdo je hodný, přátelský a příjemný:",
      options: ["milý", "mylý", "mýlí"],
      correct: "milý",
      explain: "„milý“ (hodný) má měkké I.",
    },
    {
      question: "Radostný zvuk, když je nám něco k smíchu:",
      options: ["smích", "smyk", "smik"],
      correct: "smích",
      explain: "„smích“ (od smát se) má měkké Í.",
    },
    {
      question: "Dílna, továrna a výroba dohromady:",
      options: ["průmysl", "průmisyl", "průsmyk"],
      correct: "průmysl",
      explain: "„průmysl“ (od myslit) → tvrdé Y.",
    },
    // Sada 6
    {
      question: "Zámek, do kterého je potřeba vsunout klíč a otočit:",
      options: ["zamykací", "zamikací", "míchací"],
      correct: "zamykací",
      explain: "„zamykací“ (od zamykat) → tvrdé Y.",
    },
    {
      question: "Vážná chyba, která vznikla špatným úsudkem:",
      options: ["mylný úsudek", "milný úsudek", "mírný úsudek"],
      correct: "mylný úsudek",
      explain: "„mylný“ (od mýlit se) → tvrdé Y.",
    },
    {
      question: "Slabý a příjemný větřík:",
      options: ["mírný vánek", "mýrný vánek", "hmyzí vánek"],
      correct: "mírný vánek",
      explain: "„mírný“ (od mír) má měkké Í.",
    },
    {
      question: "Když má ptáčátko jemné peříčka na hlavě:",
      options: ["ochmýřené", "ochmířené", "omyté"],
      correct: "ochmýřené",
      explain: "„ochmýřený“ (od chmýří) → tvrdé Ý.",
    },
    {
      question: "Míchání těsta nebo salátu vařečkou:",
      options: ["míchat", "mýchat", "mýtit"],
      correct: "míchat",
      explain: "„míchat“ není vyjmenované slovo → měkké Í.",
    },
    {
      question: "Základní tvar slova, ze kterého pochází slovo „mýval“:",
      options: ["mýt", "mít", "mýto"],
      correct: "mýt",
      explain: "Zvíře mýval si „myje“ potravu ve vodě → MÝT.",
    },
  ],
};

/* === NAVIGACE A MAPA === */
function updateTopStars() {
  const el = document.getElementById("stars-count");
  if (el) el.textContent = `${totalStars()} ⭐`;
}

function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Vyber si libovolné stanoviště na mapě mýtiny. V každém na tebe čeká 6 jedinečných sad + náhodný mix!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");
  document.getElementById("top-bar").classList.remove("hidden");

  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.add("invisible-slot");

  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.remove("hidden");
  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");

  updateTopStars();

  const names = {
    1: "1. Mýtná brána",
    2: "2. Mývalova komůrka",
    3: "3. Stezka přes mýtinu",
    4: "4. Zápisník strážce",
    5: "5. Hádanky u pařezu",
  };

  for (let i = 1; i <= 5; i++) {
    const lbl = document.getElementById(`label-${i}`);
    const pin = document.getElementById(`pin-${i}`);
    const s = state.starsByStation[i];
    if (lbl) lbl.textContent = `${names[i]} (${s} ⭐)`;
    if (pin && s > 0) pin.classList.add("done");
  }
}

/* === KONFIGURACE STANOVIŠŤ === */
const stationConfigs = {
  1: {
    title: "1. Mýtná brána",
    desc: "Vyber správně napsané slovo do věty.",
    bg: "images/stanoviste-1.jpg",
  },
  2: {
    title: "2. Mývalova komůrka",
    desc: "Urči, ke kterému vyjmenovanému slovu slovo patří, nebo zda jde o chyták.",
    bg: "images/stanoviste-2.jpg",
  },
  3: {
    title: "3. Stezka přes mýtinu",
    desc: "Vyber pravopisně správnou větu a projdi bezpečně lesem!",
    bg: "images/stanoviste-3.jpg",
  },
  4: {
    title: "4. Zápisník strážce",
    desc: "Klikni na 1 chybně napsané slovo ve větě.",
    bg: "images/stanoviste-4.jpg",
  },
  5: {
    title: "5. Hádanky u pařezu",
    desc: "Vyvaž misku správnou odpovědí podle lesní hádanky.",
    bg: "images/stanoviste-5.jpg",
  },
};

function renderSetSelector(stationId) {
  const el = document.getElementById("set-selector");
  if (!el) return;
  const doneList = state.completedSets[stationId] || [];
  let html = "";
  for (let i = 0; i < TOTAL_FIXED_SETS; i++) {
    const active = state.currentSetIdx === i ? "active" : "";
    const done = doneList.includes(i) ? "completed" : "";
    html += `<button type="button" class="set-btn ${active} ${done}" onclick="openStation(${stationId}, ${i})">Sada ${i + 1}</button>`;
  }
  const randActive = state.currentSetIdx === RANDOM_SET_IDX ? "active" : "";
  html += `<button type="button" class="set-btn set-btn-random ${randActive}" onclick="openStation(${stationId}, ${RANDOM_SET_IDX})">🎲 Náhodný výběr</button>`;
  el.innerHTML = html;
}

function buildTaskPool(stationId, setIdx) {
  const list = BANK[stationId] || [];
  if (setIdx === RANDOM_SET_IDX) {
    return shuffle(list).slice(0, TASKS_PER_SET);
  }
  const start = setIdx * TASKS_PER_SET;
  return shuffle(list.slice(start, start + TASKS_PER_SET));
}

function openStation(id, setIdx = 0) {
  state.currentStation = id;
  state.currentSetIdx = setIdx;
  state.tasks = buildTaskPool(id, setIdx);
  state.idx = 0;
  state.answered = false;

  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.remove("invisible-slot");
  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");

  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent = cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('${cfg.bg}')`;

  renderSetSelector(id);
  renderCurrentTask();
}

function completeTrainerRound(id) {
  if (id === "mix") {
    playSuccess();
    const box = document.getElementById("station-feedback");
    if (box) {
      box.innerHTML = `
      <div>🏆 Skvělá práce! Dokončil jsi celý Velký mix po M!</div>
      <div style="margin-top: 12px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
        <button class="btn-wood" onclick="showMap()">🗺️ Zpět na mapu mýtiny</button>
        <button class="btn-primary" onclick="openMixMode()">🎲 Další Velký mix</button>
      </div>
    `;
      box.className = "feedback-box ok";
      box.classList.remove("hidden");
    }
    return;
  }
  state.starsByStation[id] = (state.starsByStation[id] || 0) + 1;
  if (
    state.currentSetIdx < TOTAL_FIXED_SETS &&
    !state.completedSets[id].includes(state.currentSetIdx)
  ) {
    state.completedSets[id].push(state.currentSetIdx);
  }
  updateTopStars();
  renderSetSelector(id);
  playSuccess();

  const isRand = state.currentSetIdx === RANDOM_SET_IDX;
  const nextSet = (state.currentSetIdx + 1) % TOTAL_FIXED_SETS;
  const nextBtn = isRand
    ? `<button class="btn-primary" onclick="openStation(${id}, ${RANDOM_SET_IDX})">🎲 Další náhodný mix</button>`
    : `<button class="btn-primary" onclick="openStation(${id}, ${nextSet})">➡ Další sada (Sada ${nextSet + 1})</button>`;

  const box = document.getElementById("station-feedback");
  if (box) {
    box.innerHTML = `
      <div>⭐ Skvěle! Získal jsi hvězdičku (celkem už máš <strong>${totalStars()} ⭐</strong>)!</div>
      <div style="margin-top: 12px; display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
        <button class="btn-wood" onclick="showMap()">🗺️ Zpět na mapu mýtiny</button>
        ${nextBtn}
      </div>
    `;
    box.className = "feedback-box ok";
    box.classList.remove("hidden");
  }
}

/* === SVG BLUDIŠTĚ PRO 3. STANOVIŠTĚ === */
function renderSvgMaze(currentStep, totalSteps) {
  const pathCoords = [
    [0, 0],
    [1, 0],
    [2, 0],
    [2, 1],
    [2, 2],
    [3, 2],
    [3, 3],
  ].slice(0, totalSteps + 1);
  const cell = 64,
    pad = 14,
    w = 4 * cell + pad * 2,
    h = 4 * cell + pad * 2;
  const isPath = (c, r) => pathCoords.some(([pc, pr]) => pc === c && pr === r);
  const isVisited = (c, r) =>
    pathCoords
      .slice(0, currentStep + 1)
      .some(([pc, pr]) => pc === c && pr === r);

  let cellsSvg = "";
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = pad + c * cell,
        y = pad + r * cell;
      cellsSvg += !isPath(c, r)
        ? `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12" fill="#1b4332" stroke="#081c15" stroke-width="2.5" />`
        : `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="12" fill="${isVisited(c, r) ? "rgba(254,243,199,0.96)" : "rgba(216,243,220,0.85)"}" stroke="${isVisited(c, r) ? "#f59e0b" : "#52b788"}" stroke-width="2" />`;
    }
  }
  const goal = pathCoords[pathCoords.length - 1];
  const cur = pathCoords[Math.min(currentStep, pathCoords.length - 1)];
  return `
    <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board">
      <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="20" fill="rgba(19,34,23,0.9)" stroke="#52b788" stroke-width="4" />
      ${cellsSvg}
      <g transform="translate(${pad + goal[0] * cell + cell / 2}, ${pad + goal[1] * cell + cell / 2})">
        <circle r="22" fill="#fef08a" /><text y="8" text-anchor="middle" font-size="25">🏆</text>
      </g>
      <g transform="translate(${pad + cur[0] * cell + cell / 2}, ${pad + cur[1] * cell + cell / 2})">
        <circle r="22" fill="#d8f3dc" stroke="#2d6a4f" stroke-width="3" />
        <text y="8" text-anchor="middle" font-size="24">🦝</text>
      </g>
    </svg>`;
}

/* === SVG VÁHA PRO 5. STANOVIŠTĚ === */
function renderSvgScale(angle, isBalanced, rightWord) {
  return `
    <svg viewBox="0 0 560 225" class="modern-scale-svg" style="width:100%;max-width:520px;margin:0 auto;display:block;">
      <rect x="165" y="192" width="230" height="20" rx="10" fill="#1b4332" stroke="#95d5b2" stroke-width="2" />
      <rect x="271" y="48" width="18" height="144" rx="8" fill="#2d6a4f" stroke="#1b4332" stroke-width="1.5" />
      <polygon points="280,16 273,28 287,28" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />
      <g id="tr-m-beam" transform="translate(280, 60) rotate(${angle})" style="transition: transform 0.5s ease;">
        <rect x="-185" y="-6" width="370" height="12" rx="6" fill="#2d6a4f" stroke="#1b4332" stroke-width="1.5" />
        <g id="tr-m-left" transform="translate(-165, 0) rotate(${-angle})" style="transition: transform 0.5s ease;">
          <line x1="0" y1="0" x2="-48" y2="72" stroke="#2d6a4f" stroke-width="2.5" />
          <line x1="0" y1="0" x2="48" y2="72" stroke="#2d6a4f" stroke-width="2.5" />
          <path d="M-36,70 C-44,40 -26,20 -12,20 L12,20 C26,20 44,40 36,70 Z" fill="#d8f3dc" stroke="#2d6a4f" stroke-width="2" />
          <text y="49" text-anchor="middle" font-size="13" font-weight="900" fill="#1b4332">Hádanka</text>
          <path d="M-56,72 Q0,88 56,72 Z" fill="#2d6a4f" />
        </g>
        <g id="tr-m-right" transform="translate(165, 0) rotate(${-angle})" style="transition: transform 0.5s ease;">
          <line x1="0" y1="0" x2="-48" y2="72" stroke="#2d6a4f" stroke-width="2.5" />
          <line x1="0" y1="0" x2="48" y2="72" stroke="#2d6a4f" stroke-width="2.5" />
          <text id="tr-m-right-text" y="54" text-anchor="middle" font-size="13.5" font-weight="800" fill="#1b4332">${rightWord}</text>
          <path d="M-56,72 Q0,88 56,72 Z" fill="#2d6a4f" />
        </g>
      </g>
    </svg>`;
}

/* === VYKRESLENÍ AKTUÁLNÍ ÚLOHY === */
function renderCurrentTask() {
  state.answered = false;
  const task = state.tasks[state.idx];
  const st = task._mixStation || state.currentStation;
  const body = document.getElementById("station-body");
  document.getElementById("station-feedback").classList.add("hidden");
  state.currentHint = task.hint || task.explain || "";

  const setLabel =
    state.currentSetIdx === RANDOM_SET_IDX
      ? "🎲 Náhodný výběr"
      : `Sada ${state.currentSetIdx + 1}`;
  const stepText = `${setLabel} • Úkol ${state.idx + 1} z ${state.tasks.length}`;

  if (st === 1) {
    const opts = shuffle(task.options);
    body.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">${stepText}</div>
        <div>${task.sentence}</div>
      </div>
      <div class="gates-row">
        ${opts
          .map(
            (opt) => `
          <button class="toll-gate-btn" data-val="${opt}" onclick="handleChoice(this, '${opt}')">
            <span class="gate-bar">🚧</span>
            <span class="gate-word">${opt}</span>
            <span class="gate-sub">Vybrat</span>
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (st === 2) {
    const opts = shuffle(task.options);
    body.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom:14px;">
        <div class="step-counter">${stepText} • Kam patří toto slovo?</div>
        <div style="font-size:1.7rem;color:#1b4332;">🍃 ${task.word}</div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;max-width:860px;margin:0 auto;">
        ${opts
          .map(
            (opt) => `
          <button class="maze-sign-btn" style="text-align:center;justify-content:center;padding:12px 8px;font-size:0.95rem;" data-val="${opt}" onclick="handleChoice(this, '${opt}')">
            ${opt.startsWith("🚫") ? opt : "🧰 " + opt}
          </button>`,
          )
          .join("")}
      </div>`;
  } else if (st === 3) {
    const pair = shuffle([
      { text: task.good, ok: true },
      { text: task.bad, ok: false },
    ]);
    body.innerHTML = `
      <div class="maze-layout">
        ${renderSvgMaze(state.idx, state.tasks.length)}
        <div class="maze-controls-card">
          <div class="step-counter">${stepText}</div>
          <p class="maze-prompt">Vyber pravopisně správnou větu:</p>
          <div class="maze-signs-col">
            ${pair
              .map(
                (p) => `
              <button class="maze-sign-btn" data-ok="${p.ok}" onclick="handleSentenceChoice(this, ${p.ok})">
                🪧 ${p.text}
              </button>`,
              )
              .join("")}
          </div>
        </div>
      </div>`;
  } else if (st === 4) {
    body.innerHTML = `
      <div style="text-align:center;margin-bottom:10px;">
        <span class="step-counter">${stepText} • Klikni na 1 chybně napsané slovo ve větě</span>
      </div>
      <div class="book-page" style="text-align:center;font-size:1.4rem;">
        ${task.tokens
          .map(
            (tok, i) =>
              `<span class="book-word" id="book-tok-${i}" onclick="handleSpotClick(${i})">${tok}</span>`,
          )
          .join(" ")}
      </div>`;
  } else if (st === 5) {
    const opts = shuffle(task.options);
    body.innerHTML = `
      <div class="scale-arena" style="text-align:center;">
        <div class="scale-riddle-card" style="margin-bottom:12px;">
          <div class="step-counter">${stepText}</div>
          <p class="scale-riddle-text">${task.question}</p>
        </div>
        ${renderSvgScale(-11, false, "???")}
        <div class="scale-sacks-row" style="margin-top:14px;">
          ${opts
            .map(
              (opt) => `
            <button class="flour-sack-btn" data-val="${opt}" onclick="handleScaleChoice(this, '${opt}')">
              <span class="sack-icon">🌰</span><span>${opt}</span>
            </button>`,
            )
            .join("")}
        </div>
      </div>`;
  }
}

function advanceAfterStep(isOk, msg) {
  state.answered = true;
  if (isOk) {
    playSuccess();
    state.idx++;
    if (state.idx >= state.tasks.length) {
      completeTrainerRound(state.currentStation);
    } else {
      const box = document.getElementById("station-feedback");
      box.innerHTML = `<div>✅ Správně! ${msg}</div>
        <div style="margin-top:10px;"><button class="btn-primary" onclick="renderCurrentTask()">Další úkol ➡</button></div>`;
      box.className = "feedback-box ok";
      box.classList.remove("hidden");
    }
  } else {
    playError();
    const box = document.getElementById("station-feedback");
    box.innerHTML = `<div>❌ ${msg}</div>
      <div style="margin-top:10px;"><button class="btn-primary" onclick="nextAfterError()">Další úkol ➡</button></div>`;
    box.className = "feedback-box err";
    box.classList.remove("hidden");
  }
}

function nextAfterError() {
  state.idx++;
  if (state.idx >= state.tasks.length) {
    completeTrainerRound(state.currentStation);
  } else {
    renderCurrentTask();
  }
}

function handleChoice(btnEl, picked) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  const isOk = picked === task.correct;
  document
    .querySelectorAll("#station-body button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.borderColor = "#16a34a";
    btnEl.style.background = "#dcfce7";
  } else {
    recordMistake(`zvolil „${picked}“ místo „${task.correct}“`);
    btnEl.style.borderColor = "#dc2626";
    btnEl.style.background = "#fee2e2";
    document.querySelectorAll("#station-body button").forEach((b) => {
      if (b.dataset.val === task.correct) {
        b.style.borderColor = "#16a34a";
        b.style.background = "#dcfce7";
      }
    });
  }
  advanceAfterStep(isOk, task.hint || task.explain || "");
}

function handleSentenceChoice(btnEl, isOk) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  document
    .querySelectorAll("#station-body button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.borderColor = "#16a34a";
    btnEl.style.background = "#dcfce7";
  } else {
    recordMistake(`chybná věta: „${task.bad}“`);
    btnEl.style.borderColor = "#dc2626";
    btnEl.style.background = "#fee2e2";
    document.querySelectorAll("#station-body button").forEach((b) => {
      if (b.dataset.ok === "true") {
        b.style.borderColor = "#16a34a";
        b.style.background = "#dcfce7";
      }
    });
  }
  advanceAfterStep(isOk, task.hint || task.explain || "");
}

function handleSpotClick(clickedIdx) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  const isOk = clickedIdx === task.errIdx;
  const rightEl = document.getElementById(`book-tok-${task.errIdx}`);
  if (rightEl) {
    rightEl.classList.add("found-error");
    rightEl.textContent = task.fix;
  }
  if (!isOk) {
    recordMistake(`zápisník: hledal chybu u „${task.fix}“`);
    const wrongEl = document.getElementById(`book-tok-${clickedIdx}`);
    if (wrongEl) wrongEl.classList.add("book-word-wrong");
  }
  advanceAfterStep(isOk, task.hint || task.explain || "");
}

function handleScaleChoice(btnEl, picked) {
  if (state.answered) return;
  const task = state.tasks[state.idx];
  const isOk = picked === task.correct;
  const angle = isOk ? 0 : 11;

  const beam = document.getElementById("tr-m-beam");
  const leftPan = document.getElementById("tr-m-left");
  const rightPan = document.getElementById("tr-m-right");
  const rightText = document.getElementById("tr-m-right-text");
  if (beam)
    beam.setAttribute("transform", `translate(280, 60) rotate(${angle})`);
  if (leftPan)
    leftPan.setAttribute("transform", `translate(-165, 0) rotate(${-angle})`);
  if (rightPan)
    rightPan.setAttribute("transform", `translate(165, 0) rotate(${-angle})`);
  if (rightText) {
    rightText.textContent = picked;
    rightText.setAttribute("fill", isOk ? "#15803d" : "#dc2626");
  }

  document
    .querySelectorAll("#station-body button")
    .forEach((b) => (b.disabled = true));
  if (isOk) {
    btnEl.style.borderColor = "#16a34a";
    btnEl.style.background = "#dcfce7";
  } else {
    recordMistake(`hádanka: zvolil „${picked}“`);
    btnEl.style.borderColor = "#dc2626";
    btnEl.style.background = "#fee2e2";
  }
  advanceAfterStep(isOk, task.hint || task.explain || "");
}

/* === DIPLOM A ULOŽENÍ VÝSLEDKŮ DO TABULKY === */
function finishTrainer() {
  sendResultsToSheets();

  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");

  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").innerHTML = `
    ⭐ Celkem splněných sad: <strong>${totalStars()}</strong>
    (Brána: ${state.starsByStation[1]}⭐ • Komůrka: ${state.starsByStation[2]}⭐ • Stezka: ${state.starsByStation[3]}⭐ • Zápisník: ${state.starsByStation[4]}⭐ • Hádanky: ${state.starsByStation[5]}⭐)<br/>
    ${state.mistakes === 0 ? "🌟 Perfektní výkon bez jediné chyby!" : `Opravených zádrhelů během tréninku: ${state.mistakes}`}
  `;
  playSuccess();
}

function backToTrainerMap() {
  document.getElementById("screen-victory").classList.add("hidden");
  showMap();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;

  const isOpening = bubble.classList.contains("hidden");
  if (isOpening) {
    state.hintsUsed++;
    const st = state.currentStation || 0;
    state.hintsByStation[st] = (state.hintsByStation[st] || 0) + 1;
    state.hintDetails.push(st === 0 ? "Mapa" : `St.${st}`);
  }

  if (hintEl && state.currentHint) hintEl.textContent = state.currentHint;
  bubble.classList.toggle("hidden");
}

function recordMistake(detail) {
  state.mistakes++;
  if (state.currentStation) {
    state.mistakesByStation[state.currentStation] =
      (state.mistakesByStation[state.currentStation] || 0) + 1;
  }
  if (detail)
    state.mistakeDetails.push(`[Trenažér ${state.currentStation}] ${detail}`);
}

async function sendResultsToSheets() {
  if (!GOOGLE_SHEET_URL) return;
  const elapsedSec = Math.floor(
    (Date.now() - (state.startTime || Date.now())) / 1000,
  );
  const mins = Math.floor(elapsedSec / 60);
  const secs = elapsedSec % 60;
  const hintsSummary =
    state.hintsUsed === 0
      ? "0× (bez nápovědy)"
      : `${state.hintsUsed}× (${state.hintDetails.join(", ")})`;

  const payload = {
    code: state.accessCode || "Volná hra",
    name: `${state.studentName} [${GAME_LEVEL_LABEL} – ${totalStars()}⭐]`,
    timeFormatted: `${mins} min ${secs} s`,
    totalMistakes: state.mistakes,
    mistakesByStation: state.mistakesByStation,
    mistakeDetails: state.mistakeDetails.join("; "),
    hintsUsed: state.hintsUsed,
    hintsSummary: hintsSummary,
    modeLabel: GAME_LEVEL_LABEL,
  };

  try {
    await fetch(GOOGLE_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
  } catch (e) {
    console.error("Chyba při ukládání výsledků:", e);
  }
}

/* === AUTOMATICKÉ SPUŠTĚNÍ === */
document.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("mytina_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.playerName) {
        state.playerName = parsed.playerName;
        state.studentName = parsed.playerName;
        state.classCode = parsed.classCode || "";
        state.accessCode = parsed.classCode || "";
      }
    } catch (_) {}
  }

  state.startTime = Date.now();
  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = state.classCode
      ? `${state.playerName} (${state.classCode})`
      : state.playerName;
  }

  showMap();
});

function confirmLeaveGame(event) {
  if (event) event.preventDefault();
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.remove("hidden");
  return false;
}

function closeLeaveModal() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.add("hidden");
}

function goToHubNow() {
  const btn = document.getElementById("hub-floating-btn");
  window.location.href = btn ? btn.href : "index.html";
}

/* === REŽIM VELKÝ MIX (všech 5 stanovišť dohromady) === */
function openMixMode() {
  const all = [];
  for (let st = 1; st <= 5; st++) {
    const list = BANK[st] || [];
    list.forEach((item) => all.push({ ...item, _mixStation: st }));
  }

  state.currentStation = "mix";
  state.currentSetIdx = RANDOM_SET_IDX;
  state.tasks = shuffle(all).slice(0, 10);
  state.idx = 0;
  state.answered = false;

  const backBtn = document.getElementById("btn-back-map");
  if (backBtn) backBtn.classList.remove("invisible-slot");
  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = "🎲 Velký mix po M";
  document.getElementById("station-desc").textContent =
    "Náhodný výběr 10 úkolů ze všech 5 stanovišť na mýtině!";
  document.getElementById("station-bg").style.backgroundImage =
    "url('images/mapa-mytiny.jpg')";

  const setSel = document.getElementById("set-selector");
  if (setSel) setSel.innerHTML = "";

  renderCurrentTask();
}
