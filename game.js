/* ==========================================================================
   TAJEMSTVÍ KOUZELNÉ MÝTINY – Herní logika (4. třída + 3. třída)
   ========================================================================== */

// Volitelná URL pro Google Apps Script (tabulka výsledků a počítadlo přehrání)
const GOOGLE_SHEET_URL =
  "https://script.google.com/macros/s/AKfycbymx1b0yaEdAukU0NKjmk-a_uMy_J4spWH-V4Zoem8JIrvQ3FwqvTj93kiM8mH3TU-BNg/exec";

// Platné přístupové kódy (ponechte prázdné pole [], pokud chcete pustit jakýkoliv neprázdný kód)
const VALID_ACCESS_CODES = ["LES2026", "MYTINA3", "SKOLA"];

/* === KÓDY STANOVIŠŤ === */
const stationCodes = { 1: "4", 2: "8", 3: "2", 4: "7", 5: "5" };
const FINAL_CODE = "48275";

/* === STAV HRY === */
const state = {
  playerName: "Strážce mýtiny",
  classCode: "",
  mode: "standard",
  startTime: 0,
  completed: { 1: false, 2: false, 3: false, 4: false, 5: false },
  currentStation: 0,
  currentHint:
    "Klikni na kterékoliv ze 5 stanovišť na mapě mýtiny a získej všechny číslice kódu k bráně!",
  soundOn: false,
  mistakes: 0,
  mistakesByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  mistakeDetails: [],
  hintsUsed: 0,
  hintsByStation: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  resultsSent: false,
};

function updatePlayCounterUI(count) {
  const text = `🎮 Odehráno celkem: ${count}×`;
  const loginCounter = document.getElementById("global-play-counter");
  const hubCounter = document.getElementById("hub-play-counter");
  if (loginCounter) loginCounter.textContent = text;
  if (hubCounter) hubCounter.textContent = text;
}

async function loadGlobalPlayCounter() {
  const localFallback = Number(
    localStorage.getItem("mytina_play_count") || "0",
  );
  updatePlayCounterUI(localFallback);

  if (!GOOGLE_SHEET_URL) return;

  try {
    const res = await fetch(`${GOOGLE_SHEET_URL}?action=stats`);
    const data = await res.json();
    if (data && typeof data.totalPlays === "number") {
      localStorage.setItem("mytina_play_count", String(data.totalPlays));
      updatePlayCounterUI(data.totalPlays);
    }
  } catch (_) {}
}

/* === POČÍTADLO PŘEHRÁNÍ === */
function trackGamePlay(modeName) {
  const storageKey = "mytina_play_count";
  const currentCount = Number(localStorage.getItem(storageKey) || "0") + 1;
  localStorage.setItem(storageKey, String(currentCount));
  updatePlayCounterUI(currentCount);

  if (!GOOGLE_SHEET_URL) return;
  const modeLabel =
    modeName === "easy" ? "Úniková hra (3. třída)" : "Úniková hra (4. třída)";

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      event: "start_game",
      code: state.classCode || "Volná hra",
      name: state.playerName,
      modeLabel: modeLabel,
    }),
  }).catch(() => {});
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

function recordMistake(stationName, detail) {
  state.mistakes++;
  if (state.currentStation >= 1 && state.currentStation <= 5) {
    state.mistakesByStation[state.currentStation] =
      (state.mistakesByStation[state.currentStation] || 0) + 1;
  }
  const entry = `${stationName}: ${detail}`;
  if (!state.mistakeDetails.includes(entry)) {
    state.mistakeDetails.push(entry);
  }
}

/* === PŘIHLÁŠENÍ KÓDEM A VÝBĚR HRY === */
async function verifyCodeAndOpenHub() {
  const nameInput = document.getElementById("player-name").value.trim();
  const codeInput = document
    .getElementById("class-code")
    .value.trim()
    .toUpperCase();
  const errEl = document.getElementById("login-error");
  const loginBtn = document.querySelector("#screen-login .btn-primary");

  if (!codeInput) {
    if (errEl) {
      errEl.textContent = "Zadej prosím přístupový kód od paní učitelky.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  if (errEl) errEl.classList.add("hidden");

  if (GOOGLE_SHEET_URL) {
    if (loginBtn) {
      loginBtn.disabled = true;
      loginBtn.textContent = "Ověřuji kód... ⏳";
    }

    try {
      const url = `${GOOGLE_SHEET_URL}?action=check&code=${encodeURIComponent(codeInput)}`;
      const res = await fetch(url);
      const data = await res.json();

      if (!data.valid) {
        if (errEl) {
          errEl.textContent =
            data.message || "Neplatný přístupový kód. Zkontroluj překlepy.";
          errEl.classList.remove("hidden");
        }
        return;
      }
    } catch (e) {
      if (errEl) {
        errEl.textContent =
          "Nepodařilo se spojit se serverem pro ověření kódu. Zkontroluj připojení k internetu.";
        errEl.classList.remove("hidden");
      }
      return;
    } finally {
      if (loginBtn) {
        loginBtn.disabled = false;
        loginBtn.textContent = "Pokračovat k výběru hry 🔑";
      }
    }
  } else if (
    VALID_ACCESS_CODES.length > 0 &&
    !VALID_ACCESS_CODES.includes(codeInput)
  ) {
    if (errEl) {
      errEl.textContent =
        "Tento přístupový kód není platný. Zkontroluj překlepy.";
      errEl.classList.remove("hidden");
    }
    return;
  }

  state.playerName = nameInput || "Strážce mýtiny";
  state.classCode = codeInput;

  sessionStorage.setItem(
    "mytina_auth",
    JSON.stringify({
      playerName: state.playerName,
      classCode: state.classCode,
    }),
  );

  openHubScreen();
}

function openHubScreen() {
  document.getElementById("screen-login").classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");

  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.add("hidden");

  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.add("hidden");

  const hubBadge = document.getElementById("hub-user-badge");
  if (hubBadge) {
    hubBadge.textContent = `👤 ${state.playerName} • Kód: ${state.classCode}`;
  }

  document.getElementById("screen-hub").classList.remove("hidden");
}

function logoutToLogin() {
  sessionStorage.removeItem("mytina_auth");
  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("screen-login").classList.remove("hidden");
}

function resetGameProgress() {
  state.completed = { 1: false, 2: false, 3: false, 4: false, 5: false };
  state.currentStation = 0;
  state.mistakes = 0;
  state.mistakeDetails = [];
  state.mistakesByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.hintsUsed = 0;
  state.hintsByStation = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  state.resultsSent = false;

  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    if (pin) {
      pin.classList.remove("done");
      const chk = pin.querySelector(".pin-check");
      if (chk) chk.classList.add("hidden");
    }
    const digitEl = document.getElementById(`digit-${i}`);
    if (digitEl) {
      digitEl.textContent = "?";
      digitEl.classList.remove("unlocked");
    }
  }

  const chestPin = document.getElementById("pin-chest");
  if (chestPin) {
    chestPin.classList.add("locked");
    chestPin.classList.remove("ready");
  }
}

function launchEscapeGame(mode = "standard") {
  state.mode = mode;
  resetGameProgress();
  trackGamePlay(mode);
  state.startTime = Date.now();

  const titleEl = document.querySelector(".game-title");
  if (titleEl) {
    const gradeLabel = mode === "easy" ? "3. třída" : "4. třída";
    titleEl.innerHTML = `
      <img src="images/myval-pruvodce.jpg" alt="Mýval Míša" class="title-icon" />
      Tajemství kouzelné lesní mýtiny (${gradeLabel})
    `;
  }

  const badge = document.getElementById("player-badge");
  if (badge) {
    badge.textContent = `${state.playerName} (${state.classCode})`;
  }

  const soundBtn = document.getElementById("btn-sound");
  if (soundBtn) {
    soundBtn.textContent = state.soundOn ? "🔊" : "🔇";
  }

  document.getElementById("screen-hub").classList.add("hidden");
  document.getElementById("top-bar").classList.remove("hidden");

  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.remove("hidden");

  showMap();
  playSuccess();
}

/* === OPUŠTĚNÍ ROZEHRANÉ HRY ZPĚT NA VÝBĚR === */
function confirmLeaveGame() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.remove("hidden");
}

function closeLeaveModal() {
  const modal = document.getElementById("modal-leave-game");
  if (modal) modal.classList.add("hidden");
}

function goToHubNow() {
  closeLeaveModal();
  resetGameProgress();
  openHubScreen();
}

/* === NAVIGACE MEZI OBRAZOVKAMI === */
function showMap() {
  state.currentStation = 0;
  state.currentHint =
    "Klikni na kterékoliv ze 5 stanovišť na mapě mýtiny. Za každé splněné stanoviště se ti nahoře odemkne jedna číslice kódu k bráně!";
  document.getElementById("screen-station").classList.add("hidden");
  document.getElementById("screen-victory").classList.add("hidden");
  document.getElementById("screen-map").classList.remove("hidden");

  const backBtn = document.getElementById("btn-back-map");
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.remove("hidden");

  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");
  if (backBtn) backBtn.classList.add("invisible-slot");

  let count = 0;
  for (let i = 1; i <= 5; i++) {
    const pin = document.getElementById(`pin-${i}`);
    const digitEl = document.getElementById(`digit-${i}`);
    if (state.completed[i]) {
      count++;
      if (pin) {
        pin.classList.add("done");
        const chk = pin.querySelector(".pin-check");
        if (chk) chk.classList.remove("hidden");
      }
      if (digitEl) {
        digitEl.textContent = stationCodes[i];
        digitEl.classList.add("unlocked");
      }
    }
  }

  const chestPin = document.getElementById("pin-chest");
  const chestLabel = document.getElementById("chest-label");
  const hintEl = document.getElementById("guide-hint");

  if (count === 5) {
    if (chestPin) {
      chestPin.classList.remove("locked");
      chestPin.classList.add("ready");
    }
    if (chestLabel) chestLabel.textContent = "🔓 Odemknout bránu! (5/5)";
    if (hintEl)
      hintEl.textContent =
        "Hurá! Máš všech 5 číslic kódu (4-8-2-7-5). Klikni na bránu kouzelné mýtiny a odemkni ji!";
  } else {
    if (chestLabel) chestLabel.textContent = `🔒 Brána mýtiny (${count}/5)`;
  }
}

function completeStation(id) {
  state.completed[id] = true;
  const digitEl = document.getElementById(`digit-${id}`);
  if (digitEl) {
    digitEl.textContent = stationCodes[id];
    digitEl.classList.add("unlocked");
  }
  playSuccess();

  const box = document.getElementById("station-feedback");
  if (box) {
    box.innerHTML = `
      <div>🎉 Výborně! Získal jsi číslici <strong>${stationCodes[id]}</strong> do kódu k bráně!</div>
      <button class="btn-primary" style="margin-top: 12px;" onclick="showMap()">Pokračovat na mapu mýtiny ➡</button>
    `;
    box.className = "feedback-box ok";
    box.classList.remove("hidden");
  }
}

function showFeedback(text, isOk) {
  const box = document.getElementById("station-feedback");
  if (!box) return;
  box.textContent = text;
  box.className = "feedback-box " + (isOk ? "ok" : "err");
  box.classList.remove("hidden");
}

/* === OTEVŘENÍ JEDNOTLIVÝCH STANOVIŠŤ === */
const stationConfigs = {
  1: {
    title: "1. Mýtná brána u potoka",
    desc: "Klikni na dřevěnou branku se slovem, které významem správně patří do věty, a zvedni závoru!",
    bg: "images/stanoviste-1.jpg",
  },
  2: {
    title: "2. Mývalova komůrka s truhličkami",
    desc: "Přetáhni každou kartičku se slovem myší (nebo prstem) do správné truhličky!",
    bg: "images/stanoviste-2.jpg",
  },
  3: {
    title: "3. Stezka přes lesní mýtinu",
    desc: "Vyber pravopisně správnou větu na rozcestníku a převeď mývala přes mýtinu!",
    bg: "images/stanoviste-3.jpg",
  },
  4: {
    title: "4. Zápisník lesního strážce",
    descEasy:
      "V zápisu jsou 3 pravopisné chyby. Klikni přímo na chybně napsaná slova a oprav je!",
    desc: "V zápisu jsou 4 pravopisné chyby. Klikni přímo na chybně napsaná slova a oprav je!",
    bg: "images/stanoviste-4.jpg",
  },
  5: {
    title: "5. Lesní hádanky u starého pařezu",
    desc: "Vyvaž lesní váhu správným pytlíkem podle hádanky.",
    bg: "images/stanoviste-5.jpg",
  },
};

function openStation(id) {
  const backBtn = document.getElementById("btn-back-map");
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.remove("hidden");

  const bubble = document.getElementById("guide-bubble");
  if (bubble) bubble.classList.add("hidden");

  if (backBtn) backBtn.classList.remove("invisible-slot");
  state.currentStation = id;
  const cfg = stationConfigs[id];
  if (!cfg) return;

  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("screen-station").classList.remove("hidden");
  document.getElementById("station-feedback").classList.add("hidden");

  document.getElementById("station-title").textContent = cfg.title;
  document.getElementById("station-desc").textContent =
    state.mode === "easy" && cfg.descEasy ? cfg.descEasy : cfg.desc;
  document.getElementById("station-bg").style.backgroundImage =
    `url('${cfg.bg}')`;

  const body = document.getElementById("station-body");
  body.innerHTML = "";

  if (id === 1) renderStones(body);
  if (id === 2) renderChests(body);
  if (id === 3) renderMaze(body);
  if (id === 4) renderBook(body);
  if (id === 5) renderScale(body);
}

/* === MINIHRA 1: MÝTNÁ BRÁNA U POTOKA (3. TŘÍDA: 8 VĚT / 4. TŘÍDA: 15 VĚT) === */
function renderStones(container) {
  const allQuestions = [
    {
      sentence: "Před jídlem si musíme pořádně ___ ruce mýdlem.",
      options: ["mýt", "mít"],
      correct: "mýt",
      hint: "„Mýt“ vodou a mýdlem je vyjmenované slovo po M → píšeme tvrdé Ý.",
    },
    {
      sentence: "Chtěl bych ___ doma malého křečka nebo koťátko.",
      options: ["mýt", "mít"],
      correct: "mít",
      hint: "„Mít“ znamená vlastnit (např. mít hračku) → není to vyjmenované slovo, píšeme měkké Í.",
    },
    {
      sentence: "U potoka si oplachoval tlapky pruhovaný ___.",
      options: ["mýval", "míval"],
      correct: "mýval",
      hint: "„Mýval“ je lesní zvíře (vyjmenované slovo po M) → píšeme tvrdé Ý.",
    },
    {
      sentence: "Dědeček ___ na zahradě velký dřevěný stůl.",
      options: ["mýval", "míval"],
      correct: "míval",
      hint: "„Míval“ znamená dříve měl / vlastníval → píšeme měkké Í.",
    },
    {
      sentence: "___ všichni půjdeme v sobotu na výlet do lesa.",
      options: ["My", "Mi"],
      correct: "My",
      hint: "„My“ jako celá skupina (všichni dohromady) se píše s tvrdým Y.",
    },
    {
      sentence: "Podej ___ prosím ten proutěný košík na houby.",
      options: ["my", "mi"],
      correct: "mi",
      hint: "„Mi“ znamená mně (jedné osobě) → píšeme měkké I.",
    },
    {
      sentence: "Náš nový spolužák je moc hodný a ___ kluk.",
      options: ["mýlí", "milý"],
      correct: "milý",
      hint: "„Milý“ (hodný, příjemný) není vyjmenované slovo → píšeme měkké I.",
    },
    {
      sentence: "Malá šedá ___ rychle proběhla podél starého pařezu.",
      options: ["myš", "míš"],
      correct: "myš",
      hint: "Zvířátko „myš“ je hned první vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    // Od 9. otázky pokračuje verze pro 4. třídu
    {
      sentence: "Každý člověk se občas v něčem ___.",
      options: ["mýlí", "milý"],
      correct: "mýlí",
      hint: "„Mýlit se“ (dělat chybu, omyl) je vyjmenované slovo po M → píšeme tvrdé Ý.",
    },
    {
      sentence: "V kuchyni stojí hluboká porcelánová ___ na polévku.",
      options: ["mýsa", "mísa"],
      correct: "mísa",
      hint: "„Mísa“ (nádoba, miska) není vyjmenované slovo po M → píšeme měkké Í.",
    },
    {
      sentence: "Na zledovatělé cestě dostal kočár nebezpečný ___.",
      options: ["smyk", "smích"],
      correct: "smyk",
      hint: "„Smyk“ (uklouznutí) je vyjmenované slovo po M → píšeme tvrdé Y.",
    },
    {
      sentence: "Z chaloupky se ozýval veselý dětský ___.",
      options: ["smyk", "smích"],
      correct: "smích",
      hint: "„Smích“ (od smát se) není vyjmenované slovo po M → píšeme měkké Í.",
    },
    {
      sentence: "Maminka šla ___ zašpiněné nádobí po obědě.",
      options: ["umýt", "umít"],
      correct: "umýt",
      hint: "„Umýt“ souvisí se slovem mýt (čistit vodou) → píšeme tvrdé Ý.",
    },
    {
      sentence: "Dřevorubci museli ___ staré nemocné stromy u cesty.",
      options: ["vymýtit", "vymítit"],
      correct: "vymýtit",
      hint: "„Vymýtit“ (vykácet les) souvisí se slovem mýtit → píšeme tvrdé Ý.",
    },
    {
      sentence: "Které jídlo máš ze všech nejraději, pověz ___ to!",
      options: ["my", "mi"],
      correct: "mi",
      hint: "„Pověz mi“ = pověz mně (jedné osobě) → píšeme měkké I.",
    },
  ];

  const questions =
    state.mode === "easy" ? allQuestions.slice(0, 8) : allQuestions;
  let idx = 0;

  function draw() {
    const q = questions[idx];
    state.currentHint = q.hint;
    container.innerHTML = `
      <div class="mirror-sentence-box">
        <div class="step-counter">Věta ${idx + 1} z ${questions.length}</div>
        <div>${q.sentence}</div>
      </div>
      <div class="gates-row">
        ${q.options
          .map(
            (opt) => `
          <button class="toll-gate-btn" data-val="${opt}">
            <span class="gate-bar">🚧</span>
            <span class="gate-word">${opt}</span>
            <span class="gate-sub">Zvednout závoru</span>
          </button>
        `,
          )
          .join("")}
      </div>
    `;
    container.querySelectorAll(".toll-gate-btn").forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.val === q.correct) {
          playSuccess();
          idx++;
          if (idx < questions.length) {
            document.getElementById("station-feedback").classList.add("hidden");
            draw();
          } else {
            completeStation(1);
          }
        } else {
          recordMistake("1. Mýtná brána", q.correct);
          playError();
          showFeedback(
            "Tahle branka zůstala zavřená! Zkus druhou branku (nebo klikni na mývala Míšu vpravo dole).",
            false,
          );
        }
      };
    });
  }

  draw();
}

/* === MINIHRA 2: TRUHLIČKY + KOŠ NA CHYTÁKY (3. TŘÍDA: 1 KOLO / 4. TŘÍDA: 2 KOLA) === */
function renderChests(container) {
  const allRounds = [
    {
      title: "1. část: První pětice vyjmenovaných slov po M",
      chests: [
        { id: "MYS", title: "1. MYŠ", items: [] },
        { id: "MYDLO", title: "2. MÝDLO", items: [] },
        { id: "ZAMYKAT", title: "3. ZAMYKAT", items: [] },
        { id: "HMYZ", title: "4. HMYZ", items: [] },
        { id: "SMYK", title: "5. SMYK", items: [] },
      ],
      words: [
        {
          text: "myška",
          target: "MYS",
          hint: "„myška“ je malá myš → patří do truhličky MYŠ.",
        },
        {
          text: "myšák",
          target: "MYS",
          hint: "„myšák“ souvisí se slovem myš → patří do truhličky MYŠ.",
        },
        {
          text: "mydlinky",
          target: "MYDLO",
          hint: "„mydlinky“ jsou bubliny z mýdla → patří do truhličky MÝDLO.",
        },
        {
          text: "namydlit",
          target: "MYDLO",
          hint: "„namydlit“ (potřít mýdlem) patří do truhličky MÝDLO.",
        },
        {
          text: "odemykat",
          target: "ZAMYKAT",
          hint: "„odemykat“ je opak slova zamykat → patří do truhličky ZAMYKAT.",
        },
        {
          text: "zámek",
          target: "ZAMYKAT",
          hint: "„zámek“ se zamyká klíčem → patří do truhličky ZAMYKAT.",
        },
        {
          text: "hmyzí",
          target: "HMYZ",
          hint: "„hmyzí“ (např. hmyzí domeček) patří do truhličky HMYZ.",
        },
        {
          text: "hmyzožravý",
          target: "HMYZ",
          hint: "„hmyzožravý“ (žeroucí hmyz) patří do truhličky HMYZ.",
        },
        {
          text: "smyčka",
          target: "SMYK",
          hint: "„smyčka“ souvisí se slovem smyk → patří do truhličky SMYK.",
        },
        {
          text: "průsmyk",
          target: "SMYK",
          hint: "„průsmyk“ (úzký průchod horami) patří do truhličky SMYK.",
        },
        {
          text: "miska",
          target: "TRAP",
          hint: "Chyták! Nádoba „miska“ (měkké I) nesouvisí s myší → patří do koše!",
        },
        {
          text: "míchat",
          target: "TRAP",
          hint: "Chyták! „míchat“ polévku (měkké Í) nesouvisí s mýdlem → patří do koše!",
        },
        {
          text: "míza",
          target: "TRAP",
          hint: "Chyták! Stromová „míza“ (měkké Í) nesouvisí s hmyzem → patří do koše!",
        },
        {
          text: "smích",
          target: "TRAP",
          hint: "Chyták! Veselý „smích“ (měkké Í) nesouvisí se smykem → patří do koše!",
        },
      ],
    },
    {
      title: "2. část: Druhá pětice slov po M",
      chests: [
        { id: "CHMYRI", title: "1. CHMÝŘÍ", items: [] },
        { id: "MYTO", title: "2. MÝTO", items: [] },
        { id: "MYTIT", title: "3. MÝTIT", items: [] },
        { id: "NACHOMYTNOUT", title: "4. NACHOMÝTNOUT SE", items: [] },
        { id: "MYLIT", title: "5. MÝLIT SE", items: [] },
      ],
      words: [
        {
          text: "chmýříčko",
          target: "CHMYRI",
          hint: "„chmýříčko“ je jemné chmýří → patří do truhličky CHMÝŘÍ.",
        },
        {
          text: "ochmýřený",
          target: "CHMYRI",
          hint: "„ochmýřený“ (pokrytý jemným chmýřím) patří do truhličky CHMÝŘÍ.",
        },
        {
          text: "mýtné",
          target: "MYTO",
          hint: "„mýtné“ (poplatek za průjezd) patří do truhličky MÝTO.",
        },
        {
          text: "mýtná brána",
          target: "MYTO",
          hint: "„mýtná brána“ souvisí se slovem mýto → patří do truhličky MÝTO.",
        },
        {
          text: "mýtina",
          target: "MYTIT",
          hint: "„mýtina“ vznikne vykácením (mýcením) lesa → patří do truhličky MÝTIT.",
        },
        {
          text: "vymýtit",
          target: "MYTIT",
          hint: "„vymýtit“ (vykácet stromy) patří do truhličky MÝTIT.",
        },
        {
          text: "nachomýtl se",
          target: "NACHOMYTNOUT",
          hint: "„nachomýtl se“ (náhodou se objevil) patří do truhličky NACHOMÝTNOUT SE.",
        },
        {
          text: "přichomýtnout se",
          target: "NACHOMYTNOUT",
          hint: "„přichomýtnout se“ patří do truhličky NACHOMÝTNOUT SE.",
        },
        {
          text: "omyl",
          target: "MYLIT",
          hint: "„omyl“ je chyba, když se někdo mýlí → patří do truhličky MÝLIT SE.",
        },
        {
          text: "neomylný",
          target: "MYLIT",
          hint: "„neomylný“ (kdo se nemýlí) patří do truhličky MÝLIT SE.",
        },
        {
          text: "místo",
          target: "TRAP",
          hint: "Chyták! „místo“ (měkké Í) nesouvisí s mýtem → patří do koše!",
        },
        {
          text: "malina",
          target: "TRAP",
          hint: "Chyták! Sladká „malina“ (měkké I) není vyjmenované slovo → patří do koše!",
        },
        {
          text: "milovat",
          target: "TRAP",
          hint: "Chyták! „milovat“ (měkké I) nesouvisí se slovem mýlit se → patří do koše!",
        },
        {
          text: "komín",
          target: "TRAP",
          hint: "Chyták! „komín“ (měkké Í) nepatří do žádné z truhliček → hoď ho do koše!",
        },
      ],
    },
  ];

  if (state.mode === "easy") {
    allRounds[0].words = allRounds[0].words.filter(
      (w) => !["hmyzožravý", "průsmyk", "míza", "smích"].includes(w.text),
    );
  }

  const rounds = state.mode === "easy" ? [allRounds[0]] : allRounds;
  rounds.forEach((r) => r.words.sort(() => Math.random() - 0.5));

  let roundIdx = 0;
  let trapItems = [];
  let selectedWordIdx = null;

  function updateHint() {
    const r = rounds[roundIdx];
    const nextWord = r.words.find((w) => !w.done);
    if (nextWord) {
      state.currentHint = `Kartička „${nextWord.text}“: ${nextWord.hint}`;
    }
  }

  function handlePlace(wordIdx, targetId) {
    const r = rounds[roundIdx];
    const word = r.words[wordIdx];
    if (!word || word.done) return;

    if (word.target === targetId) {
      word.done = true;
      selectedWordIdx = null;
      if (targetId === "TRAP") {
        trapItems.push(word.text);
      } else {
        const chest = r.chests.find((c) => c.id === targetId);
        if (chest) chest.items.push(word.text);
      }
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();

      if (r.words.every((w) => w.done)) {
        roundIdx++;
        if (roundIdx < rounds.length) {
          trapItems = [];
          draw();
          showFeedback(
            "Skvěle! První pětice truhliček je hotová. Teď druhá pětice slov po M!",
            true,
          );
        } else {
          drawFinished();
          completeStation(2);
        }
      } else {
        draw();
      }
    } else {
      recordMistake("2. Mývalova komůrka", word.text);
      playError();
      if (word.target === "TRAP") {
        showFeedback(
          `Pozor! Slovo „${word.text}“ je chyták a nepatří do žádné z 5 truhliček. Hoď ho do koše na chytáky!`,
          false,
        );
      } else {
        showFeedback(
          `Slovo „${word.text}“ do této truhličky nepatří! Zkus jinou truhličku.`,
          false,
        );
      }
    }
  }

  function drawFinished() {
    container.innerHTML = `
      <div class="mirror-sentence-box" style="margin-bottom: 0;">
        <div class="step-counter">Hotovo: ${rounds.length} / ${rounds.length}</div>
        <div>Výborně! Roztřídil jsi všechny kartičky do správných truhliček!</div>
      </div>
    `;
  }

  function draw() {
    const r = rounds[roundIdx];
    updateHint();
    const remaining = r.words.filter((w) => !w.done).length;

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 8px;">
        <span class="step-counter">Kolo ${roundIdx + 1} / ${rounds.length} (${r.title}) • Zbývá kartiček: ${remaining}</span>
      </div>

      <div class="drag-words-pool" id="words-pool">
        ${r.words
          .map((w, i) =>
            w.done
              ? ""
              : `
          <div class="drag-card ${selectedWordIdx === i ? "selected-card" : ""}" draggable="true" data-i="${i}">
            🍃 ${w.text}
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="five-chests-row">
        ${r.chests
          .map(
            (c) => `
          <div class="chest-dropzone chest-mini" data-target="${c.id}">
            <div class="chest-emoji-icon">🧰</div>
            <h4>${c.title}</h4>
            <div class="chest-items">
              ${c.items.map((t) => `<span class="sorted-badge">${t}</span>`).join("")}
            </div>
          </div>
        `,
          )
          .join("")}
      </div>

      <div class="chest-dropzone trap-zone" data-target="TRAP">
        <div class="trap-header">🗑️ <strong>Koš na chytáky (nepříbuzná slova)</strong> – sem odlož slova, která nepatří ani do jedné truhličky</div>
        <div class="chest-items">
          ${trapItems.map((t) => `<span class="trap-badge">${t}</span>`).join("")}
        </div>
      </div>
    `;

    container.querySelectorAll(".drag-card").forEach((card) => {
      const idx = Number(card.dataset.i);

      card.addEventListener("click", () => {
        selectedWordIdx = selectedWordIdx === idx ? null : idx;
        draw();
      });

      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", String(idx));
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));

      let activeTouch = false;
      card.addEventListener(
        "touchstart",
        () => {
          activeTouch = true;
          card.classList.add("dragging");
        },
        { passive: true },
      );
      card.addEventListener("touchend", (e) => {
        if (!activeTouch) return;
        activeTouch = false;
        card.classList.remove("dragging");
        const touch = e.changedTouches[0];
        const targetEl = document.elementFromPoint(
          touch.clientX,
          touch.clientY,
        );
        const zone = targetEl ? targetEl.closest(".chest-dropzone") : null;
        if (zone) handlePlace(idx, zone.dataset.target);
      });
    });

    container.querySelectorAll(".chest-dropzone").forEach((zone) => {
      zone.addEventListener("click", () => {
        if (selectedWordIdx !== null) {
          handlePlace(selectedWordIdx, zone.dataset.target);
        }
      });
      zone.addEventListener("dragover", (e) => {
        e.preventDefault();
        zone.classList.add("drag-over");
      });
      zone.addEventListener("dragleave", () =>
        zone.classList.remove("drag-over"),
      );
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        const idx = Number(e.dataTransfer.getData("text/plain"));
        handlePlace(idx, zone.dataset.target);
      });
    });
  }

  draw();
}

/* === MINIHRA 3: STEZKA PŘES LESNÍ MÝTINU (3. TŘÍDA: 8 KROKŮ / 4. TŘÍDA: 15 KROKŮ) === */
function renderMaze(container) {
  const isEasy = state.mode === "easy";

  // 3. třída: 5x4 mřížka (9 kamenů = start + 8 kroků)
  // 4. třída: 8x6 mřížka (16 kamenů = start + 15 kroků, klikatá stezka přes les)
  const pathCoords = isEasy
    ? [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 2],
        [2, 2],
        [2, 1],
        [3, 1],
        [3, 2],
        [4, 2],
      ]
    : [
        [0, 1], // START (vlevo)
        [1, 1],
        [1, 2],
        [1, 3],
        [1, 4],
        [2, 4],
        [3, 4],
        [3, 3],
        [3, 2],
        [3, 1],
        [4, 1],
        [5, 1],
        [5, 2],
        [5, 3],
        [6, 3],
        [7, 3], // CÍL (vpravo)
      ];

  const allSteps = [
    {
      prompt: "1. Vyber pravopisně správnou větu:",
      good: {
        label: "Uprostřed lesa se rozprostírá slunná mýtina.",
        hint: "„mýtina“ je příbuzné ke slovu MÝTIT → píšeme tvrdé Ý.",
      },
      bad: {
        label: "Na konci stezky je malá lesní mítina.",
        hint: "Chyba! Slovo „mýtina“ (od MÝTIT) se píše s tvrdým Ý.",
      },
    },
    {
      prompt: "2. Která věta je napsaná bez chyby?",
      good: {
        label: "Na keři v lese dozrály sladké červené maliny.",
        hint: "„maliny“ není vyjmenované slovo po M → píšeme měkké I.",
      },
      bad: {
        label: "Do košíku jsme nasbírali čerstvé malyny.",
        hint: "Chyba! Slovo „maliny“ není vyjmenované slovo, správně je měkké I.",
      },
    },
    {
      prompt: "3. Kudy vede správná cesta dál?",
      good: {
        label: "Kolem lesní studánky bzučel drobný hmyz.",
        hint: "„hmyz“ je vyjmenované slovo po M → tvrdé Y.",
      },
      bad: {
        label: "Nad loukou poletoval všelijaký hmiz.",
        hint: "Chyba! „hmyz“ je vyjmenované slovo po M, píšeme tvrdé Y.",
      },
    },
    {
      prompt: "4. Pozor na pravopis! Která věta je správně?",
      good: {
        label: "Ze střechy hájenky stoupá bílý kouř z komína.",
        hint: "„komína“ není vyjmenované slovo po M → měkké Í.",
      },
      bad: {
        label: "Vlaštovka usedla na vysoký cihlový komýn.",
        hint: "Chyba! Slovo „komín“ není vyjmenované slovo, píšeme měkké Í.",
      },
    },
    {
      prompt: "5. Vyber správnou větu na dalším rozcestí:",
      good: {
        label: "Po umytí rukou zůstaly v umyvadle bílé mydlinky.",
        hint: "„umytí“ (od MÝT) i „mydlinky“ (od MÝDLO) mají tvrdé Y.",
      },
      bad: {
        label: "Na dlani se mi vytvořily voňavé midlinky.",
        hint: "Chyba! „mydlinky“ jsou od vyjmenovaného slova MÝDLO, píšeme tvrdé Y.",
      },
    },
    {
      prompt: "6. Dávej pozor na i/y. Která věta platí?",
      good: {
        label: "Našli jsme tajné místo pod starým dubem.",
        hint: "„místo“ není vyjmenované slovo po M → měkké Í.",
      },
      bad: {
        label: "Tohle je naše nejoblíbenější mýsto v lese.",
        hint: "Chyba! Slovo „místo“ není vyjmenované slovo po M, píšeme měkké Í.",
      },
    },
    {
      prompt: "7. Který nápis na rozcestníku je správně?",
      good: {
        label: "Auto dostalo na namrzlé silnici nebezpečný smyk.",
        hint: "„smyk“ je vyjmenované slovo po M → tvrdé Y.",
      },
      bad: {
        label: "Sáně dostaly v zatáčce prudký smik.",
        hint: "Chyba! „smyk“ je vyjmenované slovo po M, píšeme tvrdé Y.",
      },
    },
    {
      prompt: "8. Poslední krok k cíli! Vyber správnou větu:",
      good: {
        label: "Nezapomeň večer pečlivě zamykat zahradní branku.",
        hint: "„zamykat“ je vyjmenované slovo po M → tvrdé Y.",
      },
      bad: {
        label: "Hajný začal těžkým klíčem zamikat dveře.",
        hint: "Chyba! „zamykat“ je vyjmenované slovo po M, píšeme tvrdé Y.",
      },
    },
    // Od 9. kroku pokračuje verze pro 4. třídu
    {
      prompt: "9. Která věta je bez pravopisné chyby?",
      good: {
        label: "Z poraněné kůry smrku vytékala lepkavá míza.",
        hint: "„míza“ není vyjmenované slovo po M → měkké Í.",
      },
      bad: {
        label: "Na kmeni stromu se leskla pryskyřičná mýza.",
        hint: "Chyba! Stromová „míza“ není vyjmenované slovo, píšeme měkké Í.",
      },
    },
    {
      prompt: "10. Kudy povede další krok přes mýtinu?",
      good: {
        label: "Vítr rozfoukal po louce bílé chmýří pampelišek.",
        hint: "„chmýří“ je vyjmenované slovo po M → tvrdé Ý.",
      },
      bad: {
        label: "Ptáčata v hnízdě mají ještě jemné chmíří.",
        hint: "Chyba! „chmýří“ je vyjmenované slovo po M, píšeme tvrdé Ý.",
      },
    },
    {
      prompt: "11. Pozor na chytáky! Která věta je správně?",
      good: {
        label: "Včera odpoledne vál přes mýtinu jen mírný vánek.",
        hint: "„mýtinu“ (od MÝTIT) má tvrdé Ý, ale „mírný“ (mír) má měkké Í.",
      },
      bad: {
        label: "Od potoka foukal příjemný a mýrný vítr.",
        hint: "Chyba! Slovo „mírný“ (od mír) není vyjmenované slovo → píšeme měkké Í.",
      },
    },
    {
      prompt: "12. Vyber správnou větu na lesním ukazateli:",
      good: {
        label: "Ten starý myslivec se v lese nikdy nezmýlí.",
        hint: "„myslivec“ (myslet) i „nezmýlí“ (mýlit se) mají tvrdé Y/Ý.",
      },
      bad: {
        label: "Ani zkušený stopař se občas nezmílí v cestě.",
        hint: "Chyba! Slovo „nezmýlí“ je od vyjmenovaného slova MÝLIT SE → tvrdé Ý.",
      },
    },
    {
      prompt: "13. Zbývají poslední tři kroky! Která věta je správně?",
      good: {
        label: "K našemu táboráku se náhodou nachomýtl zvědavý ježek.",
        hint: "„nachomýtl“ je vyjmenované slovo po M → píšeme tvrdé Ý.",
      },
      bad: {
        label: "Kolem stanu se přichomítl malý zatoulaný pes.",
        hint: "Chyba! „přichomýtl“ je od vyjmenovaného slova NACHOMÝTNOUT SE → tvrdé Ý.",
      },
    },
    {
      prompt: "14. Předposlední krok! Otevři správnou větu:",
      good: {
        label: "Horský průsmyk byl po nočním dešti celý rozblácený.",
        hint: "„průsmyk“ je příbuzné ke slovu SMYK → píšeme tvrdé Y.",
      },
      bad: {
        label: "Úzký skalní průsmik vedl až na druhou stranu hory.",
        hint: "Chyba! „průsmyk“ souvisí se slovem SMYK → píšeme tvrdé Y.",
      },
    },
    {
      prompt: "15. Poslední krok k cíli! Která věta je bez chyby?",
      good: {
        label: "Každý správný strážce přírody musí o lese přemýšlet.",
        hint: "„přemýšlet“ je příbuzné ke slovu MYSLIT → píšeme tvrdé Ý.",
      },
      bad: {
        label: "Dlouho jsme museli přemíšlet nad těžkou hádankou.",
        hint: "Chyba! „přemýšlet“ souvisí se slovem MYSLIT → píšeme tvrdé Ý.",
      },
    },
  ];

  const steps = isEasy ? allSteps.slice(0, 8) : allSteps;
  let stepIdx = 0;
  let hasWeb = false;
  let swapOrder = false;

  function renderSvgMaze(currentStep, showWeb) {
    // 3. třída: 5x4 | 4. třída: 8x6
    const cols = isEasy ? 5 : 8;
    const rows = isEasy ? 4 : 6;
    const cell = isEasy ? 56 : 44;
    const pad = 12;
    const w = cols * cell + pad * 2;
    const h = rows * cell + pad * 2;

    const isPath = (c, r) =>
      pathCoords.some(([pc, pr]) => pc === c && pr === r);
    const isVisited = (c, r) =>
      pathCoords
        .slice(0, currentStep + 1)
        .some(([pc, pr]) => pc === c && pr === r);

    // Písková čára spojující všechny kameny stezky, aby cesta vypadala souvisle
    const fullPoints = pathCoords
      .map(
        ([c, r]) => `${pad + c * cell + cell / 2},${pad + r * cell + cell / 2}`,
      )
      .join(" ");

    const visitedPoints = pathCoords
      .slice(0, currentStep + 1)
      .map(
        ([c, r]) => `${pad + c * cell + cell / 2},${pad + r * cell + cell / 2}`,
      )
      .join(" ");

    let cellsSvg = "";
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = pad + c * cell;
        const y = pad + r * cell;
        if (!isPath(c, r)) {
          // Lesní okraj kolem stezky (jemný trávník + občas stromeček)
          const hasTree = (r * 7 + c * 3) % 3 === 0;
          cellsSvg += `
            <rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="8"
                  fill="url(#forestWall)" stroke="#1b4332" stroke-width="1.5" opacity="0.92" />
            ${
              hasTree
                ? `<text x="${x + cell / 2}" y="${y + cell / 2 + 5}" text-anchor="middle" font-size="${isEasy ? 18 : 15}" opacity="0.72">🌲</text>`
                : ""
            }
          `;
        } else {
          const visited = isVisited(c, r);
          cellsSvg += `
            <rect x="${x + 4}" y="${y + 4}" width="${cell - 8}" height="${cell - 8}" rx="10"
                  fill="${visited ? "rgba(254, 243, 199, 0.98)" : "rgba(255, 251, 235, 0.85)"}"
                  stroke="${visited ? "#f59e0b" : "rgba(116, 198, 157, 0.75)"}"
                  stroke-width="${visited ? "2.5" : "1.5"}" />
          `;
        }
      }
    }

    const startCoord = pathCoords[0];
    const startX = pad + startCoord[0] * cell + cell / 2;
    const startY = pad + startCoord[1] * cell + 12;

    const goalCoord = pathCoords[pathCoords.length - 1];
    const goalX = pad + goalCoord[0] * cell + cell / 2;
    const goalY = pad + goalCoord[1] * cell + cell / 2;

    const curCoord = pathCoords[currentStep];
    const playerX = pad + curCoord[0] * cell + cell / 2;
    const playerY = pad + curCoord[1] * cell + cell / 2;

    return `
      <svg viewBox="0 0 ${w} ${h}" class="maze-svg-board" aria-label="Stezka přes lesní mýtinu">
        <defs>
          <linearGradient id="forestWall" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#2d6a4f" />
            <stop offset="100%" stop-color="#1b4332" />
          </linearGradient>
          <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="16"
              fill="rgba(19, 34, 23, 0.88)" stroke="#52b788" stroke-width="3.5" />

        ${cellsSvg}

        <!-- Pěšina spojující kameny -->
        <polyline points="${fullPoints}" fill="none" stroke="rgba(253, 230, 138, 0.45)"
                  stroke-width="${isEasy ? 12 : 10}" stroke-linecap="round" stroke-linejoin="round" />
        <polyline points="${visitedPoints}" fill="none" stroke="#f59e0b"
                  stroke-width="${isEasy ? 6 : 5}" stroke-linecap="round" stroke-linejoin="round" />

        <text x="${startX}" y="${startY}" text-anchor="middle" font-size="8" font-weight="800" fill="#1b4332">START</text>

        <g transform="translate(${goalX}, ${goalY})">
          <circle r="${isEasy ? 17 : 15}" fill="#fef08a" opacity="0.95" />
          <text y="6" text-anchor="middle" font-size="${isEasy ? 20 : 17}">🏆</text>
        </g>

        <g transform="translate(${playerX}, ${playerY})" filter="url(#softShadow)">
          <circle r="${isEasy ? 18 : 16}" fill="${showWeb ? "#fee2e2" : "#fffbeb"}" stroke="${showWeb ? "#dc2626" : "#d97706"}" stroke-width="2.5" />
          <text y="6" text-anchor="middle" font-size="${isEasy ? 20 : 17}">${showWeb ? "🕸️" : "🦝"}</text>
        </g>
      </svg>
    `;
  }

  function choose(isGood) {
    const s = steps[stepIdx];
    if (isGood) {
      hasWeb = false;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      stepIdx++;
      swapOrder = Math.random() > 0.5;

      if (stepIdx >= steps.length) {
        container.innerHTML = `
          <div class="maze-layout">
            ${renderSvgMaze(steps.length, false)}
            <div class="maze-controls-card">
              <div class="step-counter">Cíl dosažen! ${steps.length} / ${steps.length} kroků</div>
              <p class="maze-prompt">🦝 Mýval Míša úspěšně přešel celou stezku přes mýtinu!</p>
            </div>
          </div>
        `;
        completeStation(3);
      } else {
        draw();
      }
    } else {
      recordMistake("3. Stezka přes mýtinu", s.bad.label);
      playError();
      hasWeb = true;
      if (stepIdx > 0) {
        stepIdx--;
      }
      swapOrder = Math.random() > 0.5;
      draw();
      showFeedback(`${s.bad.hint} Mýval se vrací o kámen zpět!`, false);
    }
  }

  function draw() {
    const s = steps[stepIdx];
    state.currentHint = s.good.hint;

    const btnGood = `<button class="maze-sign-btn" onclick="window._mazePick(true)">🪧 ${s.good.label}</button>`;
    const btnBad = `<button class="maze-sign-btn" onclick="window._mazePick(false)">🪧 ${s.bad.label}</button>`;

    container.innerHTML = `
      <div class="maze-layout">
        ${renderSvgMaze(stepIdx, hasWeb)}

        <div class="maze-controls-card">
          <div class="step-counter">Krok ${stepIdx + 1} z ${steps.length}</div>
          <p class="maze-prompt">${s.prompt}</p>
          <div class="maze-signs-col">
            ${swapOrder ? btnBad + btnGood : btnGood + btnBad}
          </div>
        </div>
      </div>
    `;
  }

  window._mazePick = choose;
  draw();
}
/* === MINIHRA 4: ZÁPISNÍK LESNÍHO STRÁŽCE (3. TŘÍDA: 2 HLÁŠENÍ PO 3 CHYBÁCH / 4. TŘÍDA: 3 HLÁŠENÍ PO 4 CHYBÁCH) === */
function renderBook(container) {
  const isEasy = state.mode === "easy";
  const targetErrCount = isEasy ? 3 : 4;

  const easyLetters = [
    {
      title: "1. hlášení: Ranní pochůzka kolem potoka",
      hint: "Pozor na chyták! Slovo „maliny“ má měkké I správně. Najdi 3 chyby ve vyjmenovaných slovech po M.",
      tokens: [
        { t: "Dnes", err: false },
        { t: "ráno", err: false },
        { t: "jsem", err: false },
        { t: "musel", err: false },
        { t: "zamikat", err: true, fix: "zamykat" },
        { t: "bránu", err: false },
        { t: "u", err: false },
        { t: "potoka.", err: false },
        { t: "Nad", err: false },
        { t: "vodou", err: false },
        { t: "bzučel", err: false },
        { t: "drobný", err: false },
        { t: "hmiz.", err: true, fix: "hmyz." },
        { t: "V", err: false },
        { t: "trávě", err: false },
        { t: "rostly", err: false },
        { t: "sladké", err: false },
        { t: "maliny", err: false },
        { t: "a", err: false },
        { t: "létalo", err: false },
        { t: "bílé", err: false },
        { t: "chmíří.", err: true, fix: "chmýří." },
      ],
    },
    {
      title: "2. hlášení: Vzkaz od mývala Míši",
      hint: "Nenech se nachytat! Slova „milý“ a „miska“ jsou správně. Najdi 3 chyby v ostatních slovech od M.",
      tokens: [
        { t: "Milý", err: false },
        { t: "kamaráde,", err: false },
        { t: "před", err: false },
        { t: "jídlem", err: false },
        { t: "si", err: false },
        { t: "umyj", err: false },
        { t: "tlapky", err: false },
        { t: "voňavým", err: false },
        { t: "mídlem.", err: true, fix: "mýdlem." },
        { t: "Na", err: false },
        { t: "stole", err: false },
        { t: "stojí", err: false },
        { t: "velká", err: false },
        { t: "miska", err: false },
        { t: "a", err: false },
        { t: "malá", err: false },
        { t: "miška.", err: true, fix: "myška." },
        { t: "Zdraví", err: false },
        { t: "tě", err: false },
        { t: "tvůj", err: false },
        { t: "míval", err: true, fix: "mýval" },
        { t: "Míša.", err: false },
      ],
    },
  ];

  const standardLetters = [
    {
      title: "1. hlášení: Zápis z ranní pochůzky kolem potoka",
      hint: "Pozor na chytáky! Slova „mírný“ a „vítr“ jsou napsaná správně. Hledej 4 chyby přímo ve vyjmenovaných slovech po M.",
      tokens: [
        { t: "Dnes", err: false },
        { t: "ráno", err: false },
        { t: "jsem", err: false },
        { t: "musel", err: false },
        { t: "zamikat", err: true, fix: "zamykat" },
        { t: "bránu", err: false },
        { t: "u", err: false },
        { t: "potoka.", err: false },
        { t: "Mislim,", err: true, fix: "Myslím," },
        { t: "že", err: false },
        { t: "nad", err: false },
        { t: "vodou", err: false },
        { t: "bzučel", err: false },
        { t: "nějaký", err: false },
        { t: "hmiz.", err: true, fix: "hmyz." },
        { t: "Vál", err: false },
        { t: "mírný", err: false },
        { t: "vítr", err: false },
        { t: "a", err: false },
        { t: "létalo", err: false },
        { t: "bílé", err: false },
        { t: "chmíří", err: true, fix: "chmýří" },
        { t: "z", err: false },
        { t: "pampelišek.", err: false },
      ],
    },
    {
      title: "2. hlášení: Vzkaz od mývala Míši",
      hint: "Nenech se nachytat! Slova „milý“, „miska“ a „míchat“ mají měkké i/í správně. Hledej 4 chyby v ostatních slovech od M.",
      tokens: [
        { t: "Milý", err: false },
        { t: "kamaráde,", err: false },
        { t: "před", err: false },
        { t: "svačinou", err: false },
        { t: "si", err: false },
        { t: "běž", err: false },
        { t: "umít", err: true, fix: "umýt" },
        { t: "tlapky", err: false },
        { t: "voňavým", err: false },
        { t: "mídlem.", err: true, fix: "mýdlem." },
        { t: "Na", err: false },
        { t: "stole", err: false },
        { t: "stojí", err: false },
        { t: "velká", err: false },
        { t: "miska", err: false },
        { t: "a", err: false },
        { t: "malá", err: false },
        { t: "miška", err: true, fix: "myška" },
        { t: "ti", err: false },
        { t: "pomůže", err: false },
        { t: "míchat", err: false },
        { t: "kaši.", err: false },
        { t: "Tvůj", err: false },
        { t: "míval", err: true, fix: "mýval" },
        { t: "Míša.", err: false },
      ],
    },
    {
      title: "3. hlášení: Zpráva od staré mýtné brány",
      hint: "Pozor na chytáky! Slova „místě“, „mízou“ a „smíchem“ jsou správně. Najdi 4 chyby ve vyjmenovaných a příbuzných slovech po M.",
      tokens: [
        { t: "Za", err: false },
        { t: "kopcem", err: false },
        { t: "začíná", err: false },
        { t: "široká", err: false },
        { t: "lesní", err: false },
        { t: "mítina.", err: true, fix: "mýtina." },
        { t: "Na", err: false },
        { t: "tomto", err: false },
        { t: "místě", err: false },
        { t: "se", err: false },
        { t: "dříve", err: false },
        { t: "platilo", err: false },
        { t: "míto.", err: true, fix: "mýto." },
        { t: "Na", err: false },
        { t: "cestě", err: false },
        { t: "pokryté", err: false },
        { t: "mízou", err: false },
        { t: "dostal", err: false },
        { t: "vozík", err: false },
        { t: "smik,", err: true, fix: "smyk," },
        { t: "ale", err: false },
        { t: "vše", err: false },
        { t: "skončilo", err: false },
        { t: "smíchem.", err: false },
        { t: "Hajný", err: false },
        { t: "se", err: false },
        { t: "nikdy", err: false },
        { t: "nemílí.", err: true, fix: "nemýlí." },
      ],
    },
  ];

  const letters = isEasy ? easyLetters : standardLetters;

  let letterIdx = 0;
  let selected = new Set();
  let evaluated = false;

  function toggleWord(idx) {
    if (evaluated) return;
    document.getElementById("station-feedback").classList.add("hidden");

    if (selected.has(idx)) {
      selected.delete(idx);
    } else {
      if (selected.size >= targetErrCount) {
        showFeedback(
          `Už máš označených ${targetErrCount} slov! Pokud chceš vybrat jiné, nejprve jedno z nich odklikni.`,
          false,
        );
        return;
      }
      selected.add(idx);
    }
    draw();
  }

  function submitLetter() {
    if (evaluated) return;
    if (selected.size < targetErrCount) {
      showFeedback(
        `Označil jsi zatím jen ${selected.size} ze ${targetErrCount} slov. Najdi všechna chybná slova!`,
        false,
      );
      return;
    }

    const cur = letters[letterIdx];
    let correctCount = 0;
    selected.forEach((idx) => {
      if (cur.tokens[idx].err) correctCount++;
    });

    if (correctCount === targetErrCount) {
      evaluated = true;
      playSuccess();
      draw();
      if (letterIdx < letters.length - 1) {
        showFeedback(
          `Výborně! Našel a opravil jsi všechny ${targetErrCount} chyby v zápisníku!`,
          true,
        );
      } else {
        completeStation(4);
      }
    } else {
      const wrongPicks = [...selected]
        .filter((idx) => !cur.tokens[idx].err)
        .map((idx) => cur.tokens[idx].t.replace(/[.,!?]/g, ""))
        .join(", ");

      recordMistake("4. Zápisník strážce", wrongPicks || cur.title);
      playError();
      evaluated = true;
      draw();
      showFeedback(
        `Správně jsi našel ${correctCount} ze ${targetErrCount} chyb (červeně jsou označené omyly). Zkus si zápis opravit znovu!`,
        false,
      );
    }
  }

  function retryLetter() {
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function nextLetter() {
    letterIdx++;
    selected.clear();
    evaluated = false;
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function draw() {
    const cur = letters[letterIdx];
    state.currentHint = cur.hint;

    const allCorrect =
      evaluated &&
      [...selected].every((idx) => cur.tokens[idx].err) &&
      selected.size === targetErrCount;

    const wordsHtml = cur.tokens
      .map((tok, idx) => {
        const isSel = selected.has(idx);
        let cls = "book-word";
        let displayText = tok.t;

        if (!evaluated) {
          if (isSel) cls += " book-word-selected";
        } else {
          if (isSel && tok.err) {
            cls += " found-error";
            displayText = tok.fix;
          } else if (isSel && !tok.err) {
            cls += " book-word-wrong";
          }
        }

        return `<span class="${cls}" onclick="window._bookToggle(${idx})">${displayText}</span>`;
      })
      .join(" ");

    let actionBtnHtml = "";
    if (!evaluated) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookSubmit()">
          ✉️ Odeslat a zkontrolovat zápis (${selected.size}/${targetErrCount})
        </button>
      `;
    } else if (allCorrect && letterIdx < letters.length - 1) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookNext()">
          Další zápis (${letterIdx + 2}/${letters.length}) ➡
        </button>
      `;
    } else if (!allCorrect) {
      actionBtnHtml = `
        <button class="btn-primary" onclick="window._bookRetry()">
          🔄 Opravit výběr v tomto zápisu
        </button>
      `;
    }

    container.innerHTML = `
      <div style="text-align: center; margin-bottom: 10px;">
        <span class="step-counter">Zápis ${letterIdx + 1} z ${letters.length}: ${cur.title} • Označeno: ${selected.size} / ${targetErrCount} slov</span>
      </div>

      <div class="book-page">
        ${wordsHtml}
      </div>

      <div style="text-align: center; margin-top: 14px;">
        ${actionBtnHtml}
      </div>
    `;
  }

  window._bookToggle = toggleWord;
  window._bookSubmit = submitLetter;
  window._bookRetry = retryLetter;
  window._bookNext = nextLetter;
  draw();
}

/* === MINIHRA 5: LESNÍ HÁDANKY U STARÉHO PAŘEZU (3. TŘÍDA: 8 HÁDANEK / 4. TŘÍDA: 15 HÁDANEK) === */
function renderScale(container) {
  const allRiddles = [
    {
      question:
        "1. hádanka: Jak se říká jemnému, lehounkému peříčku nebo bílým chomáčkům pampelišky?",
      clue: "Hledané slovo začíná na CHM- a patří mezi vyjmenovaná slova po M (píšeme v něm tvrdé Ý).",
      options: [
        {
          text: "chmýří",
          ok: true,
          explain:
            "Správně! „chmýří“ je vyjmenované slovo po M, proto píšeme tvrdé Ý.",
        },
        {
          text: "chmíří",
          ok: false,
          hint: "Význam je správný, ale tohle slovo patří mezi vyjmenovaná slova po M → zkontroluj i/y!",
        },
        {
          text: "míza",
          ok: false,
          hint: "„míza“ je lepkavá šťáva uvnitř stromu, ne lehké chomáčky pampelišky.",
        },
      ],
    },
    {
      question:
        "2. hádanka: Jak se nazýval poplatek, který se dříve platil za průjezd přes most nebo bránu?",
      clue: "Hledané slovo má jen 4 písmena, začíná na M- a dal podle něj jméno prvnímu stanovišti.",
      options: [
        {
          text: "mýto",
          ok: true,
          explain:
            "Výborně! „mýto“ je vyjmenované slovo po M, píšeme v něm tvrdé Ý.",
        },
        {
          text: "míto",
          ok: false,
          hint: "Pozor na pravopis! Toto slovo patří mezi vyjmenovaná slova po M.",
        },
        {
          text: "místo",
          ok: false,
          hint: "„místo“ označuje polohu nebo prostor, ne poplatek za průjezd.",
        },
      ],
    },
    {
      question:
        "3. hádanka: Jakým slovem označíme kácení stromů v lese, po kterém vznikne volná mýtina?",
      clue: "Od tohoto slovesa je odvozeno podstatné jméno „mýtina“ (vykácený kus lesa).",
      options: [
        {
          text: "mýtit",
          ok: true,
          explain:
            "Skvěle! „mýtit“ (kácet les) je vyjmenované slovo po M → píšeme tvrdé Ý.",
        },
        {
          text: "mítit",
          ok: false,
          hint: "Význam sedí, ale je to vyjmenované slovo po M → podívej se na první slabiku!",
        },
        {
          text: "míchat",
          ok: false,
          hint: "„míchat“ znamená promíchávat lžící, ne kácet stromy.",
        },
      ],
    },
    {
      question:
        "4. hádanka: Jak jedním slovem nazveme nebezpečné uklouznutí kol auta nebo saní na ledu?",
      clue: "Hledané slovo má 4 písmena, začíná na SM- a je příbuzné ke slovu „smyčka“.",
      options: [
        {
          text: "smyk",
          ok: true,
          explain:
            "Paráda! „smyk“ je vyjmenované slovo po M → píšeme v něm tvrdé Y.",
        },
        {
          text: "smik",
          ok: false,
          hint: "Význam je správný, ale je to vyjmenované slovo po M → zkontroluj y/i!",
        },
        {
          text: "smích",
          ok: false,
          hint: "„smích“ je veselý projev radosti, ne uklouznutí na cestě.",
        },
      ],
    },
    {
      question:
        "5. hádanka: Jak se jmenuje drobný lesní hlodavec s dlouhým ocáskem, který stojí hned na začátku řady vyjmenovaných slov po M?",
      clue: "První vyjmenované slovo po M – má 3 písmena.",
      options: [
        {
          text: "myš",
          ok: true,
          explain:
            "Správně! „myš“ je hned první vyjmenované slovo po M → píšeme tvrdé Y.",
        },
        {
          text: "miš",
          ok: false,
          hint: "Tohle zvířátko je první vyjmenované slovo po M → patří tam tvrdé Y!",
        },
        {
          text: "mýval",
          ok: false,
          hint: "„mýval“ je mnohem větší šelma s pruhovaným ocasem, ne drobný hlodavec.",
        },
      ],
    },
    {
      question:
        "6. hádanka: Co používáme spolu s vodou k mytí rukou, aby se vytvořily voňavé bublinky?",
      clue: "Hledané slovo je příbuzné ke slovu „mydlinky“ a začíná na MÝ-.",
      options: [
        {
          text: "mýdlo",
          ok: true,
          explain:
            "Výborně! „mýdlo“ je vyjmenované slovo po M → píšeme tvrdé Ý.",
        },
        {
          text: "mídlo",
          ok: false,
          hint: "Pozor! Od tohoto slova jsou „mydlinky“ → patří do vyjmenovaných slov po M.",
        },
        {
          text: "mísa",
          ok: false,
          hint: "„mísa“ je kuchyňská nádoba, ne věc na mytí rukou.",
        },
      ],
    },
    {
      question:
        "7. hádanka: Jaké sloveso vyjadřuje činnost, kdy otáčíme klíčem v zámku, aby nikdo nemohl vstoupit?",
      clue: "Opak slova „odemykat“ – začíná na ZA- a má v sobě tvrdé Y.",
      options: [
        {
          text: "zamykat",
          ok: true,
          explain:
            "Skvěle! „zamykat“ je vyjmenované slovo po M → píšeme tvrdé Y.",
        },
        {
          text: "zamikat",
          ok: false,
          hint: "Pozor na pravopis! Toto sloveso patří mezi vyjmenovaná slova po M.",
        },
        {
          text: "míchat",
          ok: false,
          hint: "„míchat“ znamená promíchávat, ne zavírat dveře na klíč.",
        },
      ],
    },
    {
      question:
        "8. hádanka: Jak souhrnně nazýváme všechny brouky, včely, motýly a komáry?",
      clue: "Hledané slovo má 4 písmena, začíná na HM- a označuje drobné šestinohé živočichy.",
      options: [
        {
          text: "hmyz",
          ok: true,
          explain:
            "Přesně tak! „hmyz“ je vyjmenované slovo po M → píšeme tvrdé Y.",
        },
        {
          text: "hmiz",
          ok: false,
          hint: "Význam sedí, ale je to vyjmenované slovo po M → oprav i/y!",
        },
        {
          text: "myš",
          ok: false,
          hint: "„myš“ je savec se srstí, ne brouk ani motýl.",
        },
      ],
    },
    // Od 9. hádanky pokračuje verze pro 4. třídu
    {
      question:
        "9. hádanka: Jak řekneme, když se někdo náhodou a nečekaně objeví na nějakém místě?",
      clue: "Je to dlouhé vyjmenované slovo po M začínající předponou na- (na-cho-...).",
      options: [
        {
          text: "nachomýtnout se",
          ok: true,
          explain:
            "Přesně tak! „nachomýtnout se“ je vyjmenované slovo po M → píšeme tvrdé Ý.",
        },
        {
          text: "nachomítnout se",
          ok: false,
          hint: "Pozor! Tohle dlouhé slovo patří mezi vyjmenovaná slova po M → oprav i/y.",
        },
        {
          text: "namydlit se",
          ok: false,
          hint: "„namydlit se“ znamená potřít se mýdlem, ne náhodou se někde objevit.",
        },
      ],
    },
    {
      question:
        "10. hádanka: Jak se říká medvídkovi s černou maskou kolem očí, který si rád oplachuje potravu ve vodě?",
      clue: "Je to náš průvodce Míša – jeho zvířecí druh je vyjmenované slovo po M.",
      options: [
        {
          text: "mýval",
          ok: true,
          explain:
            "Paráda! „mýval“ je vyjmenované slovo po M → píšeme tvrdé Ý.",
        },
        {
          text: "míval",
          ok: false,
          hint: "„míval“ znamená dříve měl. Zvíře s pruhovaným ocasem je vyjmenované slovo s Ý!",
        },
        {
          text: "myslivec",
          ok: false,
          hint: "„myslivec“ je člověk pečující o les, ne lesní zvíře s maskou.",
        },
      ],
    },
    {
      question:
        "11. hádanka: Jak jedním slovem nazveme úzký horský průchod mezi dvěma hřebeny hor?",
      clue: "Slovo začíná předponou prů- a jeho druhá část je příbuzná ke slovu „smyk“.",
      options: [
        {
          text: "průsmyk",
          ok: true,
          explain:
            "Výborně! „průsmyk“ je slovo příbuzné ke slovu SMYK → píšeme tvrdé Y.",
        },
        {
          text: "průsmik",
          ok: false,
          hint: "Pozor! Toto slovo je příbuzné k vyjmenovanému slovu SMYK → zkontroluj y/i.",
        },
        {
          text: "průhled",
          ok: false,
          hint: "„průhled“ znamená výhled skrz něco, ne úzkou horskou cestu.",
        },
      ],
    },
    {
      question:
        "12. hádanka: Jaké podstatné jméno znamená chybu nebo nedopatření, které uděláme, když se zmýlíme?",
      clue: "Začíná na O- (o-m_l) a souvisí se slovesem „mýlit se“.",
      options: [
        {
          text: "omyl",
          ok: true,
          explain:
            "Skvěle! „omyl“ je příbuzné k vyjmenovanému slovu MÝLIT SE → píšeme tvrdé Y.",
        },
        {
          text: "omil",
          ok: false,
          hint: "Pozor! Slovo je příbuzné k vyjmenovanému slovu MÝLIT SE → patří tam tvrdé Y.",
        },
        {
          text: "smích",
          ok: false,
          hint: "„smích“ není chyba ani nedopatření.",
        },
      ],
    },
    {
      question:
        "13. hádanka: Jak nazýváme člověka, který se stará o zvěř a les a nosí zelenou kamizolu?",
      clue: "Toto slovo je příbuzné k vyjmenovanému slovu „myslit“ (myslet).",
      options: [
        {
          text: "myslivec",
          ok: true,
          explain:
            "Správně! „myslivec“ je slovo příbuzné ke slovu MYSLIT → píšeme tvrdé Y.",
        },
        {
          text: "mislivec",
          ok: false,
          hint: "Toto povolání je příbuzné k vyjmenovanému slovu MYSLIT → oprav i/y!",
        },
        {
          text: "mýtný",
          ok: false,
          hint: "„mýtný“ vybíral poplatky u brány, nestaral se o lesní zvěř.",
        },
      ],
    },
    {
      question:
        "14. hádanka: Jak se říká jemným bílým bublinkám, které vzniknou na rukou při mytí mýdlem?",
      clue: "Slovo začíná na MYD- a je přímo odvozené od slova „mýdlo“.",
      options: [
        {
          text: "mydlinky",
          ok: true,
          explain:
            "Paráda! „mydlinky“ jsou příbuzné ke slovu MÝDLO → píšeme tvrdé Y.",
        },
        {
          text: "midlinky",
          ok: false,
          hint: "Pozor! Od slova MÝDLO odvozujeme slova s tvrdým Y.",
        },
        {
          text: "maliny",
          ok: false,
          hint: "„maliny“ jsou sladké lesní plody, ne bublinky z mýdla.",
        },
      ],
    },
    {
      question:
        "15. hádanka: Jak se nazývá slunný, otevřený prostor uprostřed lesa, kde byly stromy vymýceny?",
      clue: "Název celé naší kouzelné hry je Tajemství kouzelné ___!",
      options: [
        {
          text: "mýtina",
          ok: true,
          explain:
            "Výborně! „mýtina“ je příbuzná ke slovu MÝTIT → píšeme tvrdé Ý.",
        },
        {
          text: "mítina",
          ok: false,
          hint: "Pozor! Toto slovo souvisí s vyjmenovaným slovem MÝTIT → oprav i/y!",
        },
        {
          text: "místnost",
          ok: false,
          hint: "„místnost“ je pokoj uvnitř domu, ne otevřený prostor v lese.",
        },
      ],
    },
  ];

  const riddles = state.mode === "easy" ? allRiddles.slice(0, 8) : allRiddles;
  riddles.forEach((r) => r.options.sort(() => Math.random() - 0.5));

  let idx = 0;
  let balanced = false;
  let tiltAngle = -12;
  let pickedWord = "???";
  let lastExplanation = "";

  function renderSvgScale(angle, isBalanced, leftWord, rightWord) {
    return `
      <svg viewBox="0 0 560 250" class="modern-scale-svg" aria-label="Rovnoramenná lesní váha">
        <defs>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fde68a" />
            <stop offset="45%" stop-color="#d97706" />
            <stop offset="100%" stop-color="#78350f" />
          </linearGradient>
          <linearGradient id="woodBase" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2d6a4f" />
            <stop offset="100%" stop-color="#1b4332" />
          </linearGradient>
          <radialGradient id="flourSack" cx="40%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#ffffff" />
            <stop offset="70%" stop-color="#fef3c7" />
            <stop offset="100%" stop-color="#e7d3a8" />
          </radialGradient>
          <filter id="scaleShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000" flood-opacity="0.35"/>
          </filter>
        </defs>

        <!-- Podstavec váhy -->
        <rect x="165" y="214" width="230" height="22" rx="11" fill="url(#woodBase)" stroke="#fbbf24" stroke-width="2" filter="url(#scaleShadow)" />
        <rect x="200" y="202" width="160" height="14" rx="7" fill="url(#brassGrad)" />

        <!-- Středový sloup -->
        <rect x="271" y="54" width="18" height="150" rx="8" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
        <circle cx="280" cy="46" r="14" fill="url(#brassGrad)" stroke="#fef3c7" stroke-width="2" />

        <!-- Ukazatel rovnováhy -->
        <polygon points="280,22 273,34 287,34" fill="${isBalanced ? "#22c55e" : "#f59e0b"}" />

        <!-- Otočné rameno váhy -->
        <g transform="translate(280, 68) rotate(${angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
          <rect x="-185" y="-6" width="370" height="12" rx="6" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          <circle cx="0" cy="0" r="11" fill="#fef3c7" stroke="#b45309" stroke-width="3" />

          <!-- LEVÁ MISKA -->
          <g transform="translate(-165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="0" y1="0" x2="-48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="0" y2="78" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3" />

            <path d="M-36,76 C-44,44 -26,24 -12,24 L12,24 C26,24 44,44 36,76 Z" fill="url(#flourSack)" stroke="#b45309" stroke-width="2" filter="url(#scaleShadow)" />
            <path d="M-14,24 L-20,13 L0,18 L20,13 L14,24 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
            <rect x="-15" y="22" width="30" height="5" rx="2.5" fill="#dc2626" />
            <text y="53" text-anchor="middle" font-size="13" font-weight="900" fill="#78350f">${leftWord}</text>

            <path d="M-56,78 Q0,96 56,78 Z" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          </g>

          <!-- PRAVÁ MISKA -->
          <g transform="translate(165, 0) rotate(${-angle})" style="transition: transform 0.55s cubic-bezier(0.34, 1.56, 0.64, 1);">
            <line x1="0" y1="0" x2="-48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="48" y2="78" stroke="#d97706" stroke-width="2.5" />
            <line x1="0" y1="0" x2="0" y2="78" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 3" />

            ${
              rightWord !== "???"
                ? `
              <path d="M-46,76 C-54,44 -34,24 -14,24 L14,24 C34,24 54,44 46,76 Z" fill="url(#flourSack)" stroke="${isBalanced ? "#16a34a" : "#dc2626"}" stroke-width="2.5" filter="url(#scaleShadow)" />
              <path d="M-14,24 L-20,13 L0,18 L20,13 L14,24 Z" fill="#fef3c7" stroke="#b45309" stroke-width="1.5" />
              <rect x="-15" y="22" width="30" height="5" rx="2.5" fill="${isBalanced ? "#16a34a" : "#dc2626"}" />
              <text y="53" text-anchor="middle" font-size="11.5" font-weight="900" fill="${isBalanced ? "#14532d" : "#7f1d1d"}">${rightWord}</text>
            `
                : `
              <text y="64" text-anchor="middle" font-size="14" font-weight="800" fill="rgba(254,243,199,0.85)">Prázdná miska</text>
            `
            }

            <path d="M-56,78 Q0,96 56,78 Z" fill="url(#brassGrad)" stroke="#78350f" stroke-width="1.5" />
          </g>
        </g>
      </svg>
    `;
  }

  function pickSack(optIdx) {
    if (balanced) return;
    const r = riddles[idx];
    const opt = r.options[optIdx];
    pickedWord = opt.text;

    if (opt.ok) {
      tiltAngle = 0;
      balanced = true;
      lastExplanation = opt.explain;
      document.getElementById("station-feedback").classList.add("hidden");
      playSuccess();
      draw();

      if (idx === riddles.length - 1) {
        completeStation(5);
      }
    } else {
      tiltAngle = 11;
      recordMistake("5. Hádanky u pařezu", opt.text);
      playError();
      draw();
      showFeedback(opt.hint, false);
    }
  }

  function nextRiddle() {
    idx++;
    balanced = false;
    tiltAngle = -12;
    pickedWord = "???";
    lastExplanation = "";
    document.getElementById("station-feedback").classList.add("hidden");
    draw();
  }

  function draw() {
    const r = riddles[idx];
    state.currentHint = `Nápověda k ${idx + 1}. hádance: ${r.clue}`;

    container.innerHTML = `
      <div class="scale-arena">
        <div class="scale-riddle-card">
          <div class="step-counter">Hádanka ${idx + 1} z ${riddles.length} ${balanced ? "• ⚖️ VYVÁŽENO!" : ""}</div>
          <p class="scale-riddle-text">${r.question}</p>
        </div>

        ${renderSvgScale(tiltAngle, balanced, `Hádanka ${idx + 1}`, pickedWord)}

        ${
          balanced
            ? `
          <div class="scale-answer-panel">
            <div class="scale-answer-msg">✅ ${lastExplanation}</div>
            ${
              idx < riddles.length - 1
                ? `
              <button class="btn-primary" onclick="window._scaleNext()">
                Další hádanka (${idx + 2}/${riddles.length}) ➡
              </button>
            `
                : ""
            }
          </div>
        `
            : `
          <div class="scale-sacks-row">
            ${r.options
              .map(
                (o, i) => `
              <button class="flour-sack-btn" onclick="window._scalePick(${i})">
                <span class="sack-icon">🌰</span>
                <span class="sack-label">${o.text}</span>
              </button>
            `,
              )
              .join("")}
          </div>
        `
        }
      </div>
    `;
  }

  window._scalePick = pickSack;
  window._scaleNext = nextRiddle;
  draw();
}

/* === FINÁLNÍ BRÁNA SE ZÁMKEM === */
function openChestModal() {
  const errEl = document.getElementById("chest-error");
  const inputEl = document.getElementById("final-code-input");
  const modalEl = document.getElementById("modal-chest");

  if (errEl) errEl.classList.add("hidden");
  if (inputEl) {
    inputEl.value = "";
    setTimeout(() => inputEl.focus(), 100);
  }
  if (modalEl) modalEl.classList.remove("hidden");
}

function closeChestModal() {
  document.getElementById("modal-chest").classList.add("hidden");
}

function checkChestCode() {
  const val = document.getElementById("final-code-input").value.trim();
  if (val === FINAL_CODE) {
    closeChestModal();
    showVictory();
  } else {
    state.mistakes++;
    state.mistakesByStation.gate = (state.mistakesByStation.gate || 0) + 1;
    playError();
    document.getElementById("chest-error").classList.remove("hidden");
  }
}

document
  .getElementById("final-code-input")
  ?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") checkChestCode();
  });

/* === VÍTĚZSTVÍ A ODESLÁNÍ VÝSLEDKŮ === */
function sendResultsToGoogleSheet() {
  if (!GOOGLE_SHEET_URL || state.resultsSent) return;
  state.resultsSent = true;

  const elapsedSec = Math.max(
    1,
    Math.round((Date.now() - (state.startTime || Date.now())) / 1000),
  );
  const mins = Math.floor(elapsedSec / 60);
  const secs = String(elapsedSec % 60).padStart(2, "0");
  const timeFormatted = `'${mins}:${secs}`;

  const usedStations = Object.entries(state.hintsByStation)
    .filter(([, cnt]) => cnt > 0)
    .map(([st, cnt]) => `${st}. st. (${cnt}×)`)
    .join(", ");
  const hintsSummary =
    state.hintsUsed > 0 ? `${state.hintsUsed}× (${usedStations})` : "0×";

  fetch(GOOGLE_SHEET_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      code: state.classCode || "Volná hra",
      name: state.playerName,
      timeFormatted: timeFormatted,
      totalMistakes: state.mistakes,
      mistakesByStation: state.mistakesByStation,
      mistakeDetails: state.mistakeDetails.join(" | ") || "Bez chyb",
      hintsSummary: hintsSummary,
      modeLabel:
        state.mode === "easy"
          ? "Úniková hra (3. třída)"
          : "Úniková hra (4. třída)",
    }),
  }).catch(() => {});
}

function showVictory() {
  const guideWidget = document.getElementById("guide-widget");
  if (guideWidget) guideWidget.classList.add("hidden");
  const hubBtn = document.getElementById("hub-floating-btn");
  if (hubBtn) hubBtn.classList.add("hidden");
  document.getElementById("screen-map").classList.add("hidden");
  document.getElementById("top-bar").classList.add("hidden");
  document.getElementById("screen-victory").classList.remove("hidden");
  document.getElementById("diploma-name").textContent = state.playerName;
  document.getElementById("diploma-stats").textContent =
    state.mistakes === 0
      ? "🌟 Perfektní výkon bez jediné chyby!"
      : `Celkem opravených zádrhelů po cestě: ${state.mistakes}`;
  playSuccess();
  sendResultsToGoogleSheet();
}

function toggleGuideHint() {
  const bubble = document.getElementById("guide-bubble");
  const hintEl = document.getElementById("guide-hint");
  if (!bubble) return;

  const isOpening = bubble.classList.contains("hidden");
  if (isOpening && state.currentStation >= 1 && state.currentStation <= 5) {
    state.hintsUsed++;
    state.hintsByStation[state.currentStation] =
      (state.hintsByStation[state.currentStation] || 0) + 1;
  }

  if (hintEl && state && state.currentHint) {
    hintEl.textContent = state.currentHint;
  }
  bubble.classList.toggle("hidden");
}

/* === ZAVŘENÍ BUBLINY PRŮVODCE KLIKNUTÍM MIMO === */
document.addEventListener("click", (e) => {
  const widget = document.getElementById("guide-widget");
  const bubble = document.getElementById("guide-bubble");
  if (!widget || !bubble || bubble.classList.contains("hidden")) return;

  if (!widget.contains(e.target)) {
    bubble.classList.add("hidden");
  }
});

/* === OBNOVENÍ PŘÍSTUPU PŘI OBNOVENÍ STRÁNKY === */
window.addEventListener("DOMContentLoaded", () => {
  loadGlobalPlayCounter();
  const saved = sessionStorage.getItem("mytina_auth");
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.classCode) {
        state.playerName = parsed.playerName || "Strážce mýtiny";
        state.classCode = parsed.classCode;
        openHubScreen();
      }
    } catch (_) {}
  }

  document.getElementById("class-code")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") verifyCodeAndOpenHub();
  });
});
