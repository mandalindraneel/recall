(function () {
  "use strict";

  const STORAGE_KEY = "recall.state.v1";
  const SCHEMA_VERSION = 1;

  const RATINGS = [
    { key: "again", q: 1, label: "Again", num: 1, cls: "rate--again" },
    { key: "hard",  q: 3, label: "Hard",  num: 2, cls: "rate--hard"  },
    { key: "good",  q: 4, label: "Good",  num: 3, cls: "rate--good"  },
    { key: "easy",  q: 5, label: "Easy",  num: 4, cls: "rate--easy"  },
  ];

  const DECK_COLORS = ["#e07a5c", "#62a6d8", "#5fbd8e", "#b38ad9", "#dca352", "#54b3ab"];

  const SEED_DECKS = [
    {
      name: "Spanish Essentials",
      description: "Everyday words and phrases to get you speaking from day one.",
      color: "#e07a5c", lang: "es-ES",
      cards: [
        ["Hola", "Hello", "greeting"],
        ["Gracias", "Thank you", "courtesy"],
        ["Por favor", "Please", "courtesy"],
        ["Buenos días", "Good morning", "greeting"],
        ["¿Cómo estás?", "How are you?", "greeting phrase"],
        ["Adiós", "Goodbye", "greeting"],
        ["El agua", "Water", "noun food"],
        ["La comida", "Food", "noun food"],
        ["Hoy", "Today", "time"],
        ["Mañana", "Tomorrow", "time"],
        ["El gato", "The cat", "noun animal"],
        ["El perro", "The dog", "noun animal"],
      ],
    },
    {
      name: "World Capitals",
      description: "Name the capital city for each country. A globe-trotter's warm-up.",
      color: "#62a6d8",
      cards: [
        ["Japan", "Tokyo", "asia"],
        ["France", "Paris", "europe"],
        ["Australia", "Canberra", "oceania"],
        ["Canada", "Ottawa", "americas"],
        ["Egypt", "Cairo", "africa"],
        ["Brazil", "Brasília", "americas"],
        ["Kenya", "Nairobi", "africa"],
        ["Norway", "Oslo", "europe"],
        ["Thailand", "Bangkok", "asia"],
        ["Peru", "Lima", "americas"],
      ],
    },
    {
      name: "JavaScript Concepts",
      description: "Core language ideas every front-end engineer should know cold.",
      color: "#5fbd8e",
      cards: [
        ["What does typeof null return?", "\"object\" — a long-standing language quirk.", "types"],
        ["What is a closure?", "A function bundled with references to its surrounding lexical state.", "functions"],
        ["== vs === ?", "=== compares value and type with no coercion; == coerces types first.", "fundamentals"],
        ["What is the temporal dead zone?", "The window where a let/const binding exists but can't be accessed yet.", "fundamentals"],
        ["What is event delegation?", "One listener on a parent handling events from many children via bubbling.", "dom"],
        ["What does Array.prototype.map return?", "A new array of equal length with every element transformed.", "fundamentals"],
        ["Define a Promise.", "An object representing the eventual result of an asynchronous operation.", "async"],
        ["What is hoisting?", "Declarations are processed before execution, so var/functions are usable early.", "fundamentals"],
      ],
    },
  ];

  const $  = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  let _idc = 0;
  const uid = () => Date.now().toString(36) + (_idc++).toString(36) + Math.random().toString(36).slice(2, 6);
  const clone = (obj) => JSON.parse(JSON.stringify(obj));
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const round2 = (n) => Math.round(n * 100) / 100;

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

  function isoFromDate(d) {
    const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), day = String(d.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + day;
  }
  function dateFromIso(iso) { const p = iso.split("-").map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function todayIso() { return isoFromDate(new Date()); }
  function addDaysDate(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function addDaysIso(iso, n) { return isoFromDate(addDaysDate(dateFromIso(iso), n)); }
  function daysBetweenIso(a, b) { return Math.round((dateFromIso(b) - dateFromIso(a)) / 86400000); }
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function formatInterval(days) {
    if (days <= 0) return "<1d";
    if (days < 30) return days + "d";
    if (days < 365) return Math.round(days / 30) + "mo";
    return (days / 365).toFixed(1) + "y";
  }

  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, rng) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
    return a;
  }

  function parseCSV(text) {
    const rows = []; let row = []; let field = ""; let i = 0; let inQ = false;
    text = String(text).replace(/\r\n?/g, "\n");
    while (i < text.length) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } inQ = false; i++; continue; }
        field += c; i++; continue;
      }
      if (c === '"') { inQ = true; i++; continue; }
      if (c === ",") { row.push(field); field = ""; i++; continue; }
      if (c === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
      field += c; i++;
    }
    row.push(field); rows.push(row);
    return rows.filter(r => r.length && !(r.length === 1 && r[0].trim() === ""));
  }
  function csvCell(v) { v = String(v == null ? "" : v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 0);
  }

  function parseTags(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.map(t => String(t).replace(/^#/, "").trim()).filter(Boolean).slice(0, 8);
    return String(raw).split(/[\s;,]+/).map(t => t.replace(/^#/, "").trim()).filter(Boolean).slice(0, 8);
  }
  function slug(str) { return String(str).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "deck"; }

  let state = null;

  function newCard(deckId, front, back, tags) {
    return {
      id: uid(), deckId,
      front: String(front || ""), back: String(back || ""),
      tags: parseTags(tags),
      repetitions: 0, ease: 2.5, interval: 0,
      due: todayIso(), createdAt: todayIso(), lastReviewed: null,
    };
  }

  function computeSchedule(card, quality) {
    let reps = card.repetitions, ease = card.ease, interval = card.interval;
    if (quality < 3) {
      reps = 0; interval = 0;
    } else {
      if (reps === 0) interval = 1;
      else if (reps === 1) interval = 6;
      else interval = Math.max(1, Math.round(interval * ease));
      reps += 1;
    }
    ease = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ease < 1.3) ease = 1.3;
    return { repetitions: reps, ease: round2(ease), interval };
  }
  function previewIntervalDays(card, quality) { return computeSchedule(card, quality).interval; }

  function applyReviewAtDay(card, quality, dayDate, reviews) {
    const sched = computeSchedule(card, quality);
    card.repetitions = sched.repetitions; card.ease = sched.ease; card.interval = sched.interval;
    const dayStr = isoFromDate(dayDate);
    card.due = sched.interval <= 0 ? dayStr : addDaysIso(dayStr, sched.interval);
    const ts = dayDate.getTime() + (8 + Math.floor(Math.random() * 9)) * 3600000;
    card.lastReviewed = ts;
    reviews.push({ id: uid(), cardId: card.id, deckId: card.deckId, q: quality, ts, interval: sched.interval });
  }

  function weightedQuality(rng) {
    const r = rng();
    if (r < 0.10) return 1;
    if (r < 0.27) return 3;
    if (r < 0.68) return 4;
    return 5;
  }

  function simulateHistory(cards, reviews, rng) {
    const DAYS = 64;
    const today = startOfToday();
    const sim = cards.filter(c => c._sim);
    for (let d = DAYS; d >= 0; d--) {
      const day = addDaysDate(today, -d);
      const dayStr = isoFromDate(day);
      if (d > 6 && rng() < 0.30) continue;
      let candidates = sim.filter(c => c.createdAt <= dayStr && c.due <= dayStr);
      if (d <= 6 && candidates.length < 2) {
        const started = sim.filter(c => c.lastReviewed && c.createdAt <= dayStr);
        candidates = candidates.concat(shuffle(started, rng).slice(0, 3));
      }
      if (!candidates.length) continue;
      const count = Math.min(candidates.length, 3 + Math.floor(rng() * 9));
      shuffle(candidates, rng).slice(0, count).forEach(c => applyReviewAtDay(c, weightedQuality(rng), day, reviews));
    }
    for (let d = 6; d >= 0; d--) {
      const day = addDaysDate(today, -d);
      const dayStr = isoFromDate(day);
      if (!reviews.some(r => isoFromDate(new Date(r.ts)) === dayStr)) {
        const pool = sim.filter(c => c.lastReviewed);
        if (pool.length) applyReviewAtDay(pool[Math.floor(rng() * pool.length)], 4, day, reviews);
      }
    }
  }

  function buildSeedState() {
    const rng = mulberry32(20260531);
    const decks = [], cards = [], reviews = [];
    const today = todayIso();
    SEED_DECKS.forEach((sd) => {
      const deckId = uid();
      decks.push({ id: deckId, name: sd.name, description: sd.description, color: sd.color, lang: sd.lang || null, createdAt: addDaysIso(today, -64) });
      sd.cards.forEach((row, idx) => {
        const c = newCard(deckId, row[0], row[1], row[2]);
        const keepNew = idx >= sd.cards.length - (sd.cards.length > 10 ? 3 : 2);
        if (keepNew) { c.createdAt = today; c.due = today; }
        else { c.createdAt = addDaysIso(today, -(10 + Math.floor(rng() * 50))); c.due = c.createdAt; c._sim = true; }
        cards.push(c);
      });
    });
    simulateHistory(cards, reviews, rng);
    cards.forEach(c => { delete c._sim; });
    return { version: SCHEMA_VERSION, decks, cards, reviews, settings: {}, meta: { createdAt: Date.now() } };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return buildSeedState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) return buildSeedState();
      parsed.reviews = Array.isArray(parsed.reviews) ? parsed.reviews : [];
      parsed.settings = parsed.settings || {};
      parsed.meta = parsed.meta || { createdAt: Date.now() };
      return parsed;
    } catch (e) {
      return buildSeedState();
    }
  }

  const saveState = debounce(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { toast("Couldn't save — storage may be full.", "error"); }
  }, 120);
  function commit() { saveState(); }

  const decksAll    = () => state.decks;
  const cardsOf     = (deckId) => state.cards.filter(c => c.deckId === deckId);
  const getDeck     = (id) => state.decks.find(d => d.id === id);
  const getCard     = (id) => state.cards.find(c => c.id === id);
  const isDue       = (card) => card.due <= todayIso();
  const allDueCards = () => state.cards.filter(isDue);

  function deckStats(deckId) {
    const cards = cardsOf(deckId);
    return { total: cards.length, due: cards.filter(isDue).length, learned: cards.filter(c => c.repetitions >= 1).length };
  }
  function reviewDaySet() {
    const set = new Map();
    state.reviews.forEach(r => { const k = isoFromDate(new Date(r.ts)); set.set(k, (set.get(k) || 0) + 1); });
    return set;
  }
  function currentStreak() {
    const set = reviewDaySet();
    let cur = todayIso();
    if (!set.has(cur)) cur = addDaysIso(cur, -1);
    let streak = 0;
    while (set.has(cur)) { streak++; cur = addDaysIso(cur, -1); }
    return streak;
  }
  function retentionPct() {
    if (!state.reviews.length) return null;
    return Math.round((state.reviews.filter(r => r.q >= 3).length / state.reviews.length) * 100);
  }
  function reviewsOverTime(days) {
    const set = reviewDaySet(); const out = []; const start = startOfToday();
    for (let i = days - 1; i >= 0; i--) { const iso = isoFromDate(addDaysDate(start, -i)); out.push({ iso, count: set.get(iso) || 0 }); }
    return out;
  }
  function ratingCounts() {
    const counts = { again: 0, hard: 0, good: 0, easy: 0 };
    state.reviews.forEach(r => {
      const key = r.q < 3 ? "again" : r.q === 3 ? "hard" : r.q === 4 ? "good" : "easy";
      counts[key]++;
    });
    return counts;
  }

  const toastsEl = $("#toasts");
  function toast(message, type, opts) {
    type = type || "default"; opts = opts || {};
    const el = document.createElement("div");
    el.className = "toast toast--" + type;
    el.setAttribute("role", "status");
    const icon = type === "success"
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>'
      : type === "error"
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h0"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h0"/></svg>';
    el.innerHTML = icon + "<span>" + esc(message) + "</span>";
    if (opts.actionLabel && typeof opts.onAction === "function") {
      const btn = document.createElement("button");
      btn.className = "toast__action"; btn.type = "button"; btn.textContent = opts.actionLabel;
      btn.addEventListener("click", () => { opts.onAction(); dismiss(); });
      el.appendChild(btn);
    }
    toastsEl.appendChild(el);
    let timer = setTimeout(dismiss, opts.duration || 3400);
    el.addEventListener("mouseenter", () => clearTimeout(timer));
    el.addEventListener("mouseleave", () => { timer = setTimeout(dismiss, 1200); });
    function dismiss() { clearTimeout(timer); el.classList.add("is-out"); el.addEventListener("animationend", () => el.remove(), { once: true }); }
    return dismiss;
  }

  function withUndo(message, mutate) {
    const before = clone(state);
    mutate(); commit(); renderApp();
    toast(message, "default", { actionLabel: "Undo", duration: 6000, onAction: () => { state = before; commit(); renderApp(); toast("Restored.", "success"); } });
  }

  const modalRoot = $("#modal-root");
  const modalEl = $("#modal");
  let lastFocused = null;
  function openModal(html, opts) {
    opts = opts || {};
    lastFocused = document.activeElement;
    modalEl.className = "modal" + (opts.wide ? " modal--wide" : "");
    modalEl.innerHTML = html;
    modalRoot.hidden = false;
    document.body.classList.add("no-scroll");
    const focusTarget = opts.focus ? $(opts.focus, modalEl) : modalEl.querySelector("input, textarea, select, button");
    if (focusTarget) setTimeout(() => focusTarget.focus(), 30);
    if (typeof opts.onMount === "function") opts.onMount(modalEl);
  }
  function closeModal() {
    if (modalRoot.hidden) return;
    modalRoot.hidden = true; modalEl.innerHTML = "";
    document.body.classList.remove("no-scroll");
    if (lastFocused && document.contains(lastFocused)) lastFocused.focus();
  }
  function modalOpen() { return !modalRoot.hidden; }

  function openConfirm(cfg) {
    openModal(
      '<div class="modal__head"><h2 class="modal__title" id="modal-title">' + esc(cfg.title) + '</h2>' +
      '<button class="iconbtn" data-action="close-modal" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="modal__body"><p style="color:var(--text-2);line-height:1.6">' + cfg.body + '</p></div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="close-modal" type="button">Cancel</button>' +
      '<button class="btn ' + (cfg.danger ? "btn--danger" : "btn--primary") + '" data-action="confirm-modal" type="button">' + esc(cfg.confirmLabel || "Confirm") + '</button></div>',
      { focus: '[data-action="confirm-modal"]' }
    );
    modalEl._onConfirm = cfg.onConfirm;
  }

  const menuEl = $("#settings-menu");
  const menuBtn = $("#btn-menu");
  function openMenu() {
    const r = menuBtn.getBoundingClientRect();
    menuEl.hidden = false;
    menuEl.style.top = (r.bottom + 8) + "px";
    menuEl.style.right = (window.innerWidth - r.right) + "px";
    menuBtn.setAttribute("aria-expanded", "true");
  }
  function closeMenu() { menuEl.hidden = true; menuBtn.setAttribute("aria-expanded", "false"); }
  function toggleMenu() { menuEl.hidden ? openMenu() : closeMenu(); }

  const viewDecks = $("#view-decks");
  const viewDeck  = $("#view-deck");
  const viewStats = $("#view-stats");
  let currentView = "decks";
  let currentDeckId = null;
  let deckQuery = "";

  function updateChrome() {
    const pill = $("#streak-pill"); const count = $("#streak-count");
    if (!pill || !count) return;
    const s = state.reviews.length ? currentStreak() : 0;
    if (s > 0) { count.textContent = String(s); pill.hidden = false; } else { pill.hidden = true; }
  }

  function showView(name, param) {
    currentView = name;
    viewDecks.hidden = name !== "decks";
    viewDeck.hidden  = name !== "deck";
    viewStats.hidden = name !== "stats";
    $$(".appnav__link").forEach(b => {
      const active = (b.dataset.nav === "decks" && (name === "decks" || name === "deck")) || b.dataset.nav === name;
      b.classList.toggle("is-active", active);
      if (active) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (name === "decks") renderDecks();
    if (name === "deck") { currentDeckId = param; deckQuery = ""; renderDeckDetail(param); }
    if (name === "stats") renderStats();
    updateChrome();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function renderApp() {
    if (currentView === "decks") renderDecks();
    else if (currentView === "deck") { if (getDeck(currentDeckId)) renderDeckDetail(currentDeckId); else showView("decks"); }
    else if (currentView === "stats") renderStats();
    updateChrome();
  }

  function emptyState(cfg) {
    return '<div class="empty"><div class="empty__art"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + cfg.icon + '</svg></div>' +
      '<h2 class="empty__title">' + esc(cfg.title) + '</h2><p class="empty__text">' + esc(cfg.text) + '</p>' + (cfg.action || "") + '</div>';
  }

  function ringSvg(pct, color) {
    const r = 16, c = 2 * Math.PI * r, off = c * (1 - clamp(pct, 0, 1));
    return '<svg class="ring" width="40" height="40" viewBox="0 0 40 40" style="--deck-color:' + esc(color) + '" aria-hidden="true">' +
      '<circle class="ring__track" cx="20" cy="20" r="' + r + '" fill="none" stroke-width="4"/>' +
      '<circle class="ring__fill" cx="20" cy="20" r="' + r + '" fill="none" stroke-width="4" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"/></svg>';
  }

  function renderDecks() {
    const decks = decksAll();
    const totalDue = allDueCards().length;
    const head =
      '<div class="page-head"><div>' +
      '<h1 class="page-head__title display">Your decks</h1>' +
      '<p class="page-head__sub">' + (decks.length ? decks.length + ' deck' + (decks.length > 1 ? "s" : "") + ' · ' + state.cards.length + ' cards · ' + totalDue + ' due today' : "A calm place to remember what matters.") + '</p>' +
      '</div><div class="page-head__actions">' +
      (totalDue > 0 ? '<button class="btn btn--primary btn--lg" data-action="study-all" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 9-14 9V3z"/></svg>Review all due <span class="badge badge--due" style="margin-left:2px">' + totalDue + '</span></button>' : "") +
      '<button class="btn" data-action="new-deck" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>New deck</button>' +
      '</div></div>';

    if (!decks.length) {
      viewDecks.innerHTML = head + emptyState({
        icon: '<path d="M4 6a2 2 0 0 1 2-2h6l2 2h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z"/>',
        title: "No decks yet",
        text: "Create your first deck, or import a CSV to get started. Everything stays private in your browser.",
        action: '<button class="btn btn--primary" data-action="new-deck" type="button">Create a deck</button>',
      });
      return;
    }

    const grid = decks.map((d, i) => {
      const s = deckStats(d.id);
      const pct = s.total ? s.learned / s.total : 0;
      return '<button class="deck-card" data-action="open-deck" data-id="' + d.id + '" type="button" style="--deck-color:' + esc(d.color) + ';animation-delay:' + (i * 55) + 'ms">' +
        '<div class="deck-card__top"><span class="deck-card__icon" aria-hidden="true">' + esc(d.name.trim().charAt(0).toUpperCase()) + '</span><span class="deck-card__progress">' + ringSvg(pct, d.color) + '</span></div>' +
        '<div><h3 class="deck-card__title">' + esc(d.name) + '</h3><p class="deck-card__desc">' + esc(d.description || "") + '</p></div>' +
        '<div class="deck-card__meta"><span class="deck-card__stat"><b>' + s.total + '</b><span>cards</span></span><span class="deck-card__stat"><b>' + s.learned + '</b><span>learned</span></span>' +
        (s.due > 0 ? '<span class="badge badge--due" style="margin-left:auto">' + s.due + ' due</span>' : '<span class="badge badge--dot" style="margin-left:auto;color:var(--good)">Done</span>') +
        '</div></button>';
    }).join("");

    const newTile = '<button class="deck-new" data-action="new-deck" type="button" style="animation:cardIn var(--t-slow) var(--ease-out) both;animation-delay:' + (decks.length * 55) + 'ms"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg><b>New deck</b></button>';
    viewDecks.innerHTML = head + '<div class="deck-grid">' + grid + newTile + '</div>';
  }

  function renderDeckDetail(deckId) {
    const deck = getDeck(deckId);
    if (!deck) { showView("decks"); return; }
    const s = deckStats(deckId);
    let cards = cardsOf(deckId);
    const q = deckQuery.trim().toLowerCase();
    if (q) cards = cards.filter(c => (c.front + " " + c.back + " " + c.tags.join(" ")).toLowerCase().includes(q));

    const banner =
      '<div class="detail-head">' +
      '<button class="backlink" data-action="back-decks" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>All decks</button>' +
      '<div class="detail-banner" style="--deck-color:' + esc(deck.color) + '">' +
      '<span class="detail-banner__icon" aria-hidden="true">' + esc(deck.name.trim().charAt(0).toUpperCase()) + '</span>' +
      '<div class="detail-banner__main"><h1 class="detail-banner__title display">' + esc(deck.name) + '</h1><p class="detail-banner__desc">' + esc(deck.description || "No description.") + '</p></div>' +
      '<div class="detail-banner__actions">' +
      '<button class="btn btn--primary" data-action="study-deck" data-id="' + deck.id + '" type="button"' + (s.total ? "" : " disabled") + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 9-14 9V3z"/></svg>' + (s.due > 0 ? "Study (" + s.due + ")" : "Study") + '</button>' +
      '<button class="btn btn--icon" data-action="edit-deck" data-id="' + deck.id + '" type="button" aria-label="Edit deck" data-tip="Edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>' +
      '<button class="btn btn--icon" data-action="export-deck-csv" data-id="' + deck.id + '" type="button" aria-label="Export deck as CSV" data-tip="Export CSV"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg></button>' +
      '<button class="btn btn--icon btn--danger" data-action="delete-deck" data-id="' + deck.id + '" type="button" aria-label="Delete deck" data-tip="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg></button>' +
      '</div></div>' +
      '<div class="stat-strip"><div class="stat-strip__item"><b>' + s.total + '</b><span>Total</span></div>' +
      '<div class="stat-strip__item"><b style="color:var(--accent)">' + s.due + '</b><span>Due today</span></div>' +
      '<div class="stat-strip__item"><b style="color:var(--good)">' + s.learned + '</b><span>Learned</span></div>' +
      '<div class="stat-strip__item"><b>' + (s.total - s.learned) + '</b><span>New</span></div></div></div>';

    const toolbar =
      '<div class="cards-toolbar"><div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>' +
      '<input class="input" type="search" id="card-search" placeholder="Search cards…" value="' + esc(deckQuery) + '" aria-label="Search cards in this deck"></div>' +
      '<button class="btn" data-action="import-into" data-id="' + deck.id + '" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0 4 4m-4-4-4 4M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg>Import</button>' +
      '<button class="btn btn--primary" data-action="new-card" data-id="' + deck.id + '" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>Add card</button></div>';

    let listHtml;
    if (!cardsOf(deckId).length) {
      listHtml = emptyState({
        icon: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
        title: "This deck is empty",
        text: "Add your first card, or import a batch from CSV. Each card has a front, a back, and optional tags.",
        action: '<div class="row" style="justify-content:center"><button class="btn btn--primary" data-action="new-card" data-id="' + deck.id + '" type="button">Add a card</button><button class="btn" data-action="import-into" data-id="' + deck.id + '" type="button">Import CSV</button></div>',
      });
    } else if (!cards.length) {
      listHtml = emptyState({ icon: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', title: "No matches", text: "Nothing matches your search. Try different keywords." });
    } else {
      listHtml = '<div class="card-list">' + cards.map((c, i) => {
        const due = isDue(c);
        const dleft = daysBetweenIso(todayIso(), c.due);
        const sched = c.lastReviewed ? (due ? "Due now" : "in " + formatInterval(dleft)) : "New";
        return '<div class="card-row" style="animation-delay:' + (Math.min(i, 12) * 28) + 'ms">' +
          '<div class="card-row__face"><span class="card-row__label">Front</span><span class="card-row__text">' + esc(c.front) + '</span>' +
          (c.tags.length ? '<div class="card-row__tags">' + c.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join("") + '</div>' : "") + '</div>' +
          '<div class="card-row__face"><span class="card-row__label">Back</span><span class="card-row__text card-row__text--back">' + esc(c.back) + '</span></div>' +
          '<div class="row"><span class="card-row__sched ' + (due ? "is-due" : "") + '">' + esc(sched) + '</span><div class="card-row__actions">' +
          '<button class="iconbtn" data-action="edit-card" data-id="' + c.id + '" type="button" aria-label="Edit card"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>' +
          '<button class="iconbtn" data-action="delete-card" data-id="' + c.id + '" type="button" aria-label="Delete card"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/></svg></button>' +
          '</div></div></div>';
      }).join("") + '</div>';
    }
    viewDeck.innerHTML = banner + toolbar + listHtml;
  }

  function animateCount(el, to) {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !(to > 0)) { el.textContent = String(to); return; }
    const dur = 720; const start = performance.now();
    function tick(now) {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(to * eased));
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function renderStats() {
    if (!state.reviews.length && !state.cards.length) {
      viewStats.innerHTML = '<div class="page-head"><div><h1 class="page-head__title display">Statistics</h1></div></div>' +
        emptyState({ icon: '<path d="M3 3v18h18"/><path d="M7 14l3-3 3 3 5-6"/>', title: "No data yet", text: "Study a few cards and your progress — retention, streaks, and a yearly heatmap — will appear here." });
      return;
    }

    const learned = state.cards.filter(c => c.repetitions >= 1).length;
    const ret = retentionPct();
    const streak = currentStreak();
    const totalReviews = state.reviews.length;
    const mature = state.cards.filter(c => c.interval >= 21).length;

    const tiles =
      '<div class="stat-cards">' +
      '<div class="stat-tile" style="animation-delay:0ms"><div class="stat-tile__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg></div><div class="stat-tile__value"><span data-count="' + learned + '">0</span></div><div class="stat-tile__label">Cards learned · ' + mature + ' mature</div></div>' +
      '<div class="stat-tile stat-tile--flame" style="animation-delay:60ms"><div class="stat-tile__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2s5 4.5 5 9a5 5 0 0 1-10 0c0-1.5.6-2.8 1.3-3.8C9 9 9.5 11 11 11c0-2 .5-6 1-9z"/></svg></div><div class="stat-tile__value"><span data-count="' + streak + '">0</span><sup>day' + (streak === 1 ? "" : "s") + '</sup></div><div class="stat-tile__label">Current streak</div></div>' +
      '<div class="stat-tile stat-tile--ret" style="animation-delay:120ms"><div class="stat-tile__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div><div class="stat-tile__value">' + (ret == null ? '—' : '<span data-count="' + ret + '">0</span>') + '<sup>%</sup></div><div class="stat-tile__label">Retention rate</div></div>' +
      '<div class="stat-tile stat-tile--rev" style="animation-delay:180ms"><div class="stat-tile__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></div><div class="stat-tile__value"><span data-count="' + totalReviews + '">0</span></div><div class="stat-tile__label">Total reviews</div></div>' +
      '</div>';

    const overTime =
      '<section class="panel" style="animation:cardIn var(--t-slow) var(--ease-out) both;animation-delay:120ms"><div class="panel__head"><h2 class="panel__title">Reviews over time</h2><span class="panel__sub">Last 30 days</span></div>' + areaChart(reviewsOverTime(30)) + '</section>';

    const rc = ratingCounts();
    const maxRc = Math.max(1, rc.again, rc.hard, rc.good, rc.easy);
    const distRow = (m, val) => '<div class="dist__row"><span class="dist__name" style="color:var(--' + m.key + ')">' + m.label + '</span><span class="dist__track"><span class="dist__fill" style="width:' + ((val / maxRc) * 100) + '%;background:var(--' + m.key + ')"></span></span><span class="dist__val">' + val + '</span></div>';
    const distribution =
      '<section class="panel" style="animation:cardIn var(--t-slow) var(--ease-out) both;animation-delay:160ms"><div class="panel__head"><h2 class="panel__title">Grade distribution</h2><span class="panel__sub">' + totalReviews + ' total</span></div><div class="dist">' + distRow(RATINGS[0], rc.again) + distRow(RATINGS[1], rc.hard) + distRow(RATINGS[2], rc.good) + distRow(RATINGS[3], rc.easy) + '</div></section>';

    const heat = '<section class="panel" style="animation:cardIn var(--t-slow) var(--ease-out) both;animation-delay:200ms"><div class="panel__head"><h2 class="panel__title">Activity</h2><span class="panel__sub">Past year</span></div>' + heatmap() + '</section>';

    viewStats.innerHTML =
      '<div class="page-head"><div><h1 class="page-head__title display">Statistics</h1><p class="page-head__sub">Your memory, visualized. All computed locally from your review history.</p></div></div>' +
      tiles + '<div class="grid-2">' + overTime + distribution + '</div>' + heat;

    $$("[data-count]", viewStats).forEach(el => animateCount(el, Number(el.dataset.count)));
  }

  function areaChart(data) {
    const W = 720, H = 220, padL = 28, padR = 12, padT = 16, padB = 28;
    const innerW = W - padL - padR, innerH = H - padT - padB;
    const max = Math.max(1, ...data.map(d => d.count));
    const niceMax = Math.max(4, Math.ceil(max / 4) * 4);
    const x = (i) => padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = (v) => padT + innerH - (v / niceMax) * innerH;
    const linePts = data.map((d, i) => x(i).toFixed(1) + "," + y(d.count).toFixed(1));
    const areaPath = "M" + x(0).toFixed(1) + "," + (padT + innerH).toFixed(1) + " L" + linePts.join(" L") + " L" + x(data.length - 1).toFixed(1) + "," + (padT + innerH).toFixed(1) + " Z";
    const linePath = "M" + linePts.join(" L");
    let grid = "";
    for (let g = 0; g <= 4; g++) {
      const gy = padT + (innerH / 4) * g;
      const val = Math.round(niceMax - (niceMax / 4) * g);
      grid += '<line class="axis" x1="' + padL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + gy.toFixed(1) + '"/>';
      grid += '<text x="' + (padL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end">' + val + '</text>';
    }
    let xlabels = "";
    data.forEach((d, i) => {
      if (i % 6 === 0 || i === data.length - 1) {
        const dt = dateFromIso(d.iso);
        xlabels += '<text x="' + x(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + dt.getDate() + "/" + (dt.getMonth() + 1) + '</text>';
      }
    });
    const dots = data.map((d, i) => (d.count > 0 && (i % 6 === 0 || i === data.length - 1)) ? '<circle class="dot" cx="' + x(i).toFixed(1) + '" cy="' + y(d.count).toFixed(1) + '" r="3"/>' : "").join("");
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Reviews per day over the last 30 days">' +
      '<defs><linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--accent)" stop-opacity="0.3"/><stop offset="100%" stop-color="var(--accent)" stop-opacity="0.02"/></linearGradient></defs>' +
      grid + '<path class="area-fill" fill="url(#areaGrad)" d="' + areaPath + '"/><path class="area-line" d="' + linePath + '"/>' + dots + xlabels + '</svg>';
  }

  function heatmap() {
    const set = reviewDaySet();
    const end = startOfToday();
    const start = addDaysDate(end, -363);
    start.setDate(start.getDate() - start.getDay());
    const weeks = []; let week = [];
    const monthLabels = []; let lastMonth = -1; let max = 1;
    set.forEach(v => { if (v > max) max = v; });
    let cursor = new Date(start);
    while (cursor <= end) {
      const iso = isoFromDate(cursor);
      const count = set.get(iso) || 0;
      let level = 0;
      if (count > 0) level = count >= max * 0.75 ? 4 : count >= max * 0.5 ? 3 : count >= max * 0.25 ? 2 : 1;
      week.push({ iso, count, level, date: new Date(cursor) });
      if (cursor.getDay() === 6) { weeks.push(week); week = []; }
      cursor = addDaysDate(cursor, 1);
    }
    if (week.length) weeks.push(week);
    weeks.forEach((wk, i) => {
      const m = wk[0].date.getMonth();
      if (m !== lastMonth && wk[0].date.getDate() <= 7) { monthLabels.push({ col: i, label: MONTHS[m] }); lastMonth = m; }
    });
    const monthRow = '<div class="heatmap-months">' + weeks.map((_, i) => {
      const lab = monthLabels.find(m => m.col === i);
      return '<span style="width:12px;display:inline-block">' + (lab ? lab.label : "") + '</span>';
    }).join("") + '</div>';
    const cols = weeks.map(wk => '<div class="heatmap__week">' + wk.map(day => {
      const label = day.count + ' review' + (day.count === 1 ? "" : "s") + ' · ' + MONTHS[day.date.getMonth()] + ' ' + day.date.getDate();
      return '<span class="heatmap__cell" data-level="' + day.level + '" title="' + esc(label) + '" role="img" aria-label="' + esc(label) + '"></span>';
    }).join("") + '</div>').join("");
    const legend = '<div class="heatmap-legend"><span>Less</span><span class="heatmap__cell" data-level="0"></span><span class="heatmap__cell" data-level="1"></span><span class="heatmap__cell" data-level="2"></span><span class="heatmap__cell" data-level="3"></span><span class="heatmap__cell" data-level="4"></span><span>More</span></div>';
    return '<div class="heatmap-wrap">' + monthRow + '<div class="heatmap">' + cols + '</div></div>' + legend;
  }

  const studyEl = $("#view-study");
  let session = null;

  function startSession(deckId) {
    const pool = deckId ? cardsOf(deckId).filter(isDue) : allDueCards();
    if (!pool.length) { toast("Nothing due right now. Beautifully done.", "success"); return; }
    const queue = pool.slice().sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || (a.interval - b.interval)).map(c => c.id);
    session = { deckId, queue, idx: 0, flipped: false, total: queue.length, results: { again: 0, hard: 0, good: 0, easy: 0 }, done: 0 };
    studyEl.hidden = false;
    document.body.classList.add("no-scroll");
    renderStudy();
  }

  function endSession() {
    session = null;
    studyEl.hidden = true;
    studyEl.innerHTML = "";
    document.body.classList.remove("no-scroll");
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    renderApp();
  }

  function currentCard() { return session ? getCard(session.queue[session.idx]) : null; }

  function ratingControls(card) {
    return '<div class="rating-grid" role="group" aria-label="Rate your recall">' + RATINGS.map(r => {
      const days = previewIntervalDays(card, r.q);
      const label = days <= 0 ? "<10m" : formatInterval(days);
      return '<button class="rate ' + r.cls + '" data-action="rate" data-q="' + r.q + '" type="button" aria-label="' + r.label + ', next review in ' + label + '">' +
        '<span class="rate__num">' + r.num + '</span><span class="rate__label">' + r.label + '</span><span class="rate__interval mono">' + label + '</span></button>';
    }).join("") + '</div>';
  }

  function renderStudy() {
    if (!session) return;
    const card = currentCard();
    if (!card) { renderSessionDone(); return; }
    const deck = getDeck(card.deckId);
    const pct = session.total ? (session.done / session.total) * 100 : 0;
    const canSpeak = "speechSynthesis" in window;
    const speakFront = canSpeak && deck.lang ? '<button class="iconbtn flashcard__speak" data-action="speak" data-side="front" type="button" aria-label="Pronounce front" data-tip="Speak"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M19 5a9 9 0 0 1 0 14M15.5 8.5a4 4 0 0 1 0 7"/></svg></button>' : "";
    const speakBack = canSpeak ? '<button class="iconbtn flashcard__speak" data-action="speak" data-side="back" type="button" aria-label="Pronounce answer" data-tip="Speak"><svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M19 5a9 9 0 0 1 0 14M15.5 8.5a4 4 0 0 1 0 7"/></svg></button>' : "";

    studyEl.innerHTML =
      '<div class="study__bar"><button class="iconbtn" data-action="end-study" type="button" aria-label="End session" data-tip="End"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
      '<div class="study__progress" role="progressbar" aria-valuemin="0" aria-valuemax="' + session.total + '" aria-valuenow="' + session.done + '" aria-label="Session progress"><div class="study__progress-fill" style="width:' + pct + '%"></div></div>' +
      '<span class="study__count mono">' + session.done + '/' + session.total + '</span></div>' +
      '<div class="study__stage"><div class="flashcard" id="flashcard" role="button" tabindex="0" aria-label="Flashcard. Press Space or Enter to flip.">' +
      '<div class="flashcard__inner">' +
      '<div class="flashcard__face flashcard__face--front" style="--deck-color:' + esc(deck.color) + '"><span class="flashcard__kicker eyebrow">' + esc(deck.name) + '</span>' + speakFront + '<div class="flashcard__content">' + esc(card.front) + '</div>' +
      (card.tags.length ? '<div class="flashcard__tags">' + card.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join("") + '</div>' : "") + '</div>' +
      '<div class="flashcard__face flashcard__face--back" style="--deck-color:' + esc(deck.color) + '"><span class="flashcard__kicker eyebrow">Answer</span>' + speakBack + '<div class="flashcard__content">' + esc(card.back) + '</div></div>' +
      '</div></div>' +
      '<p class="study__hint" id="flip-hint"><span class="kbd">Space</span> to flip</p></div>' +
      '<div class="study__controls" id="study-controls"><button class="btn btn--primary btn--lg btn--block flip-cta" data-action="flip" type="button">Show answer</button></div>';

    const fc = $("#flashcard", studyEl);
    if (fc) setTimeout(() => fc.focus({ preventScroll: true }), 20);
  }

  function flipCard() {
    if (!session || session.flipped) return;
    session.flipped = true;
    const fc = $("#flashcard", studyEl);
    if (fc) fc.classList.add("is-flipped");
    const hint = $("#flip-hint", studyEl);
    if (hint) hint.style.display = "none";
    const controls = $("#study-controls", studyEl);
    if (controls) controls.innerHTML = ratingControls(currentCard());
  }

  function rateCard(quality) {
    if (!session || !session.flipped) return;
    const card = currentCard();
    if (!card) return;
    const sched = computeSchedule(card, quality);
    card.repetitions = sched.repetitions;
    card.ease = sched.ease;
    card.interval = sched.interval;
    card.lastReviewed = Date.now();
    card.due = sched.interval <= 0 ? todayIso() : addDaysIso(todayIso(), sched.interval);
    state.reviews.push({ id: uid(), cardId: card.id, deckId: card.deckId, q: quality, ts: Date.now(), interval: sched.interval });
    const key = quality < 3 ? "again" : quality === 3 ? "hard" : quality === 4 ? "good" : "easy";
    session.results[key]++;
    if (quality < 3) {
      session.queue.splice(session.idx, 1);
      const insertAt = Math.min(session.queue.length, session.idx + 3);
      session.queue.splice(insertAt, 0, card.id);
    } else {
      session.queue.splice(session.idx, 1);
      session.done++;
    }
    session.flipped = false;
    commit();
    if (session.idx >= session.queue.length) {
      if (session.queue.length === 0) { renderSessionDone(); return; }
      session.idx = 0;
    }
    renderStudy();
  }

  function renderSessionDone() {
    const r = session ? session.results : { again: 0, hard: 0, good: 0, easy: 0 };
    const total = r.again + r.hard + r.good + r.easy;
    const correct = r.hard + r.good + r.easy;
    const acc = total ? Math.round((correct / total) * 100) : 100;
    const streak = currentStreak();
    studyEl.innerHTML =
      '<div class="study__stage"><div class="session-done">' +
      '<div class="session-done__check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></div>' +
      '<h2 class="session-done__title">Session complete</h2>' +
      '<p style="color:var(--text-2)">You reviewed ' + total + ' card' + (total === 1 ? "" : "s") + '. Spacing is doing its quiet work.</p>' +
      '<div class="session-done__stats"><div class="session-done__stat"><b>' + total + '</b><span>Reviewed</span></div><div class="session-done__stat"><b>' + acc + '%</b><span>Recalled</span></div><div class="session-done__stat"><b>' + streak + '</b><span>Day streak</span></div></div>' +
      '<div class="row" style="justify-content:center"><button class="btn btn--primary btn--lg" data-action="end-study" type="button">Done</button></div></div></div>';
  }

  function speak(text, lang) {
    if (!("speechSynthesis" in window)) { toast("Speech isn't supported in this browser.", "error"); return; }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (lang) u.lang = lang;
      u.rate = 0.95;
      window.speechSynthesis.speak(u);
    } catch (e) { toast("Couldn't play pronunciation.", "error"); }
  }

  function swatchRow(selected) {
    return '<div class="swatches" role="group" aria-label="Deck color">' + DECK_COLORS.map(c =>
      '<button type="button" class="swatch" data-swatch="' + c + '" style="background:' + c + '" aria-label="Color ' + c + '" aria-pressed="' + (c === selected) + '"></button>'
    ).join("") + '</div>';
  }

  function openDeckEditor(deckId) {
    const editing = deckId ? getDeck(deckId) : null;
    const color = editing ? editing.color : DECK_COLORS[state.decks.length % DECK_COLORS.length];
    openModal(
      '<div class="modal__head"><h2 class="modal__title" id="modal-title">' + (editing ? "Edit deck" : "New deck") + '</h2><button class="iconbtn" data-action="close-modal" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="modal__body">' +
      '<div class="field"><label class="field__label" for="deck-name">Deck name</label><input class="input" id="deck-name" type="text" maxlength="60" placeholder="e.g. French Verbs" value="' + (editing ? esc(editing.name) : "") + '" autocomplete="off"><p class="field__error" id="deck-name-err" role="alert"></p></div>' +
      '<div class="field"><label class="field__label" for="deck-desc">Description <span class="opt">optional</span></label><input class="input" id="deck-desc" type="text" maxlength="120" placeholder="A short summary of what is inside" value="' + (editing ? esc(editing.description || "") : "") + '" autocomplete="off"></div>' +
      '<div class="field"><label class="field__label" for="deck-lang">Pronunciation language <span class="opt">optional</span></label><select class="select" id="deck-lang"><option value="">None</option><option value="en-US">English (US)</option><option value="es-ES">Spanish</option><option value="fr-FR">French</option><option value="de-DE">German</option><option value="it-IT">Italian</option><option value="ja-JP">Japanese</option><option value="zh-CN">Chinese (Mandarin)</option><option value="pt-BR">Portuguese (BR)</option></select><p class="field__hint">Enables a speak button on cards during study.</p></div>' +
      '<div class="field" style="margin-bottom:0"><span class="field__label">Color</span>' + swatchRow(color) + '</div>' +
      '</div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="close-modal" type="button">Cancel</button><button class="btn btn--primary" data-action="save-deck" type="button">' + (editing ? "Save changes" : "Create deck") + '</button></div>',
      { focus: "#deck-name", onMount(rootEl) {
        rootEl._editId = deckId || null;
        rootEl._color = color;
        if (editing && editing.lang) $("#deck-lang", rootEl).value = editing.lang;
        $$(".swatch", rootEl).forEach(sw => sw.addEventListener("click", () => {
          $$(".swatch", rootEl).forEach(s => s.setAttribute("aria-pressed", "false"));
          sw.setAttribute("aria-pressed", "true"); rootEl._color = sw.dataset.swatch;
        }));
        $("#deck-name", rootEl).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); saveDeck(); } });
      } }
    );
  }

  function saveDeck() {
    const rootEl = modalEl;
    const name = $("#deck-name", rootEl).value.trim();
    const errEl = $("#deck-name-err", rootEl);
    const inp = $("#deck-name", rootEl);
    if (!name) { errEl.textContent = "Please give your deck a name."; inp.classList.add("input--invalid"); inp.focus(); return; }
    const desc = $("#deck-desc", rootEl).value.trim();
    const lang = $("#deck-lang", rootEl).value || null;
    const color = rootEl._color;
    if (rootEl._editId) {
      const d = getDeck(rootEl._editId);
      d.name = name; d.description = desc; d.lang = lang; d.color = color;
      toast("Deck updated.", "success");
    } else {
      state.decks.push({ id: uid(), name, description: desc, color, lang, createdAt: todayIso() });
      toast("Deck created.", "success");
    }
    commit(); closeModal(); renderApp();
  }

  function openCardEditor(cardId, deckId) {
    const editing = cardId ? getCard(cardId) : null;
    const dId = editing ? editing.deckId : deckId;
    openModal(
      '<div class="modal__head"><h2 class="modal__title" id="modal-title">' + (editing ? "Edit card" : "Add card") + '</h2><button class="iconbtn" data-action="close-modal" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="modal__body">' +
      '<div class="field"><label class="field__label" for="card-front">Front</label><textarea class="textarea" id="card-front" placeholder="The prompt — a word, question, or cue" maxlength="600">' + (editing ? esc(editing.front) : "") + '</textarea><p class="field__error" id="card-front-err" role="alert"></p></div>' +
      '<div class="field"><label class="field__label" for="card-back">Back</label><textarea class="textarea" id="card-back" placeholder="The answer you want to recall" maxlength="600">' + (editing ? esc(editing.back) : "") + '</textarea><p class="field__error" id="card-back-err" role="alert"></p></div>' +
      '<div class="field" style="margin-bottom:0"><label class="field__label" for="card-tags">Tags <span class="opt">optional</span></label><input class="input" id="card-tags" type="text" placeholder="comma or space separated" value="' + (editing ? esc(editing.tags.join(", ")) : "") + '" autocomplete="off"><p class="field__hint">e.g. verbs, chapter-2, hard</p></div>' +
      '</div>' +
      '<div class="modal__foot ' + (editing ? "" : "modal__foot--split") + '">' +
      (editing ? "" : '<label class="row" style="font-size:var(--text-sm);color:var(--text-2);gap:7px;cursor:pointer;user-select:none"><input type="checkbox" id="card-again" checked style="width:16px;height:16px;accent-color:var(--accent)"> Add another</label>') +
      '<div class="row"><button class="btn btn--ghost" data-action="close-modal" type="button">Cancel</button><button class="btn btn--primary" data-action="save-card" type="button">' + (editing ? "Save" : "Add card") + '</button></div></div>',
      { focus: "#card-front", onMount(rootEl) { rootEl._editId = cardId || null; rootEl._deckId = dId; } }
    );
  }

  function saveCard() {
    const rootEl = modalEl;
    const front = $("#card-front", rootEl).value.trim();
    const back = $("#card-back", rootEl).value.trim();
    const frontEl = $("#card-front", rootEl), backEl = $("#card-back", rootEl);
    let ok = true;
    if (!front) { $("#card-front-err", rootEl).textContent = "The front can't be empty."; frontEl.classList.add("textarea--invalid"); ok = false; } else { $("#card-front-err", rootEl).textContent = ""; frontEl.classList.remove("textarea--invalid"); }
    if (!back) { $("#card-back-err", rootEl).textContent = "The back can't be empty."; backEl.classList.add("textarea--invalid"); ok = false; } else { $("#card-back-err", rootEl).textContent = ""; backEl.classList.remove("textarea--invalid"); }
    if (!ok) { (front ? backEl : frontEl).focus(); return; }
    const tags = parseTags($("#card-tags", rootEl).value);
    if (rootEl._editId) {
      const c = getCard(rootEl._editId);
      c.front = front; c.back = back; c.tags = tags;
      toast("Card saved.", "success");
      commit(); closeModal(); renderApp();
    } else {
      state.cards.push(newCard(rootEl._deckId, front, back, tags));
      commit();
      const again = $("#card-again", rootEl);
      if (again && again.checked) {
        frontEl.value = ""; backEl.value = ""; $("#card-tags", rootEl).value = "";
        frontEl.focus();
        toast("Card added.", "success");
        renderApp();
      } else {
        toast("Card added.", "success");
        closeModal(); renderApp();
      }
    }
  }

  let importParsed = [];

  function openImportWizard(deckId) {
    importParsed = [];
    const deckOptions = state.decks.map(d => '<option value="' + d.id + '"' + (d.id === deckId ? " selected" : "") + '>' + esc(d.name) + '</option>').join("");
    openModal(
      '<div class="modal__head"><h2 class="modal__title" id="modal-title">Import cards</h2><button class="iconbtn" data-action="close-modal" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="modal__body">' +
      '<div class="field"><label class="field__label" for="import-deck">Destination deck</label><select class="select" id="import-deck"><option value="__new__">＋ Create a new deck…</option>' + deckOptions + '</select></div>' +
      '<div class="field" id="import-newname-field" hidden><label class="field__label" for="import-newname">New deck name</label><input class="input" id="import-newname" type="text" maxlength="60" placeholder="Imported deck"></div>' +
      '<div class="segmented" role="tablist" aria-label="Import method" style="margin-bottom:var(--sp-4)"><button class="segmented__btn is-active" data-imptab="file" role="tab" type="button">Upload file</button><button class="segmented__btn" data-imptab="paste" role="tab" type="button">Paste</button></div>' +
      '<div id="imp-file"><div class="dropzone" id="dropzone" tabindex="0" role="button" aria-label="Choose a CSV file or drop it here"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3m0 0 4 4m-4-4-4 4"/><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/></svg><b>Choose a CSV file</b><span style="font-size:var(--text-sm)">or drag &amp; drop it here</span></div></div>' +
      '<div id="imp-paste" hidden><div class="field" style="margin-bottom:0"><label class="field__label" for="paste-area">Paste CSV rows</label><textarea class="textarea" id="paste-area" style="min-height:140px;font-family:var(--font-mono);font-size:var(--text-sm)" placeholder="front,back,tags&#10;Hola,Hello,greeting&#10;Gracias,Thank you,courtesy"></textarea><p class="field__hint">One card per line: <span class="mono">front,back,tags</span>. A header row is auto-detected.</p></div></div>' +
      '<div id="imp-preview"></div>' +
      '</div>' +
      '<div class="modal__foot"><button class="btn btn--ghost" data-action="close-modal" type="button">Cancel</button><button class="btn btn--primary" data-action="do-import" id="import-confirm" type="button" disabled>Import</button></div>',
      { wide: true, onMount(rootEl) {
        const sel = $("#import-deck", rootEl);
        const newField = $("#import-newname-field", rootEl);
        const syncNew = () => { newField.hidden = sel.value !== "__new__"; };
        sel.addEventListener("change", syncNew); syncNew();
        $$("[data-imptab]", rootEl).forEach(tab => tab.addEventListener("click", () => {
          const mode = tab.dataset.imptab;
          $$("[data-imptab]", rootEl).forEach(t => t.classList.toggle("is-active", t === tab));
          $("#imp-file", rootEl).hidden = mode !== "file";
          $("#imp-paste", rootEl).hidden = mode !== "paste";
          if (mode === "paste") setTimeout(() => $("#paste-area", rootEl).focus(), 10);
        }));
        const dz = $("#dropzone", rootEl);
        const fileInput = $("#file-csv");
        dz.addEventListener("click", () => fileInput.click());
        dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
        ["dragenter", "dragover"].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("is-drag"); }));
        ["dragleave", "drop"].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("is-drag"); }));
        dz.addEventListener("drop", (e) => { const f = e.dataTransfer.files[0]; if (f) readCsvFile(f, dz); });
        $("#paste-area", rootEl).addEventListener("input", (e) => processImportText(e.target.value));
      } }
    );
  }

  function readCsvFile(file, dz) {
    if (!/\.csv$/i.test(file.name) && file.type && !/csv|text/.test(file.type)) { toast("Please choose a .csv file.", "error"); return; }
    const reader = new FileReader();
    reader.onload = () => { if (dz) dz.querySelector("b").textContent = file.name; processImportText(String(reader.result)); };
    reader.onerror = () => toast("Couldn't read that file.", "error");
    reader.readAsText(file);
  }

  function processImportText(text) {
    const rows = parseCSV(text);
    let data = rows.map(r => ({ front: (r[0] || "").trim(), back: (r[1] || "").trim(), tags: parseTags(r[2] || "") }));
    if (data.length && /^(front|term|question|q|word)$/i.test(data[0].front) && /^(back|definition|answer|a|meaning)$/i.test(data[0].back)) data = data.slice(1);
    data = data.filter(d => d.front && d.back);
    importParsed = data;
    const previewEl = $("#imp-preview", modalEl);
    const confirmBtn = $("#import-confirm", modalEl);
    if (!data.length) {
      previewEl.innerHTML = text.trim() ? '<p class="preview-count" style="color:var(--danger)">No valid rows found. Each line needs at least <span class="mono">front,back</span>.</p>' : "";
      confirmBtn.disabled = true;
      return;
    }
    const preview = data.slice(0, 6).map(d => '<tr><td>' + esc(d.front) + '</td><td>' + esc(d.back) + '</td><td>' + d.tags.map(t => '<span class="tag">' + esc(t) + '</span>').join(" ") + '</td></tr>').join("");
    previewEl.innerHTML = '<div class="preview-wrap"><table class="preview-table"><thead><tr><th>Front</th><th>Back</th><th>Tags</th></tr></thead><tbody>' + preview + '</tbody></table></div>' +
      '<p class="preview-count"><b>' + data.length + '</b> card' + (data.length === 1 ? "" : "s") + ' ready to import' + (data.length > 6 ? " (showing first 6)" : "") + '.</p>';
    confirmBtn.disabled = false;
  }

  function doImport() {
    if (!importParsed.length) return;
    const sel = $("#import-deck", modalEl);
    let deckId = sel.value;
    if (deckId === "__new__") {
      const nm = $("#import-newname", modalEl).value.trim() || "Imported deck";
      const d = { id: uid(), name: nm, description: "Imported " + new Date().toLocaleDateString(), color: DECK_COLORS[state.decks.length % DECK_COLORS.length], lang: null, createdAt: todayIso() };
      state.decks.push(d); deckId = d.id;
    }
    const n = importParsed.length;
    importParsed.forEach(d => state.cards.push(newCard(deckId, d.front, d.back, d.tags)));
    commit();
    closeModal();
    toast("Imported " + n + " card" + (n === 1 ? "" : "s") + ".", "success");
    showView("deck", deckId);
  }

  function exportDeckCSV(deckId) {
    const deck = getDeck(deckId);
    const cards = cardsOf(deckId);
    if (!cards.length) { toast("This deck has no cards to export.", "error"); return; }
    const lines = ["front,back,tags"];
    cards.forEach(c => lines.push([csvCell(c.front), csvCell(c.back), csvCell(c.tags.join(" "))].join(",")));
    downloadFile(slug(deck.name) + ".csv", lines.join("\n"), "text/csv;charset=utf-8");
    toast("Exported as CSV.", "success");
  }

  function exportBackupJSON() {
    const payload = { app: "Recall", version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: { decks: state.decks, cards: state.cards, reviews: state.reviews } };
    downloadFile("recall-backup-" + todayIso() + ".json", JSON.stringify(payload, null, 2), "application/json");
    toast("Backup downloaded.", "success");
  }

  function importBackupJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const data = parsed.data || parsed;
        if (!Array.isArray(data.decks) || !Array.isArray(data.cards)) throw new Error("bad shape");
        openConfirm({
          title: "Restore from backup?",
          body: "This will replace your current data with <b>" + data.decks.length + "</b> deck(s) and <b>" + data.cards.length + "</b> card(s). Consider exporting first.",
          confirmLabel: "Replace data", danger: true,
          onConfirm: () => {
            state = {
              version: SCHEMA_VERSION,
              decks: data.decks,
              cards: data.cards.map(c => Object.assign({ repetitions: 0, ease: 2.5, interval: 0, due: todayIso(), createdAt: todayIso(), lastReviewed: null }, c, { tags: parseTags(c.tags) })),
              reviews: Array.isArray(data.reviews) ? data.reviews : [],
              settings: state.settings || {}, meta: { createdAt: Date.now() },
            };
            commit(); closeModal(); showView("decks");
            toast("Backup restored.", "success");
          },
        });
      } catch (e) { toast("That doesn't look like a Recall backup.", "error"); }
    };
    reader.onerror = () => toast("Couldn't read that file.", "error");
    reader.readAsText(file);
  }

  function resetToDefaults() {
    openConfirm({
      title: "Reset to defaults?",
      body: "This erases all your decks, cards, and review history, then restores the original sample decks. Export a backup first if you want to keep your data.",
      confirmLabel: "Reset everything", danger: true,
      onConfirm: () => {
        const before = clone(state);
        state = buildSeedState();
        commit(); closeModal(); showView("decks");
        toast("Reset to sample decks.", "default", { actionLabel: "Undo", duration: 7000, onAction: () => { state = before; commit(); renderApp(); toast("Restored your data.", "success"); } });
      },
    });
  }

  function openShortcuts() {
    const row = (keys, desc) => '<div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)"><span style="color:var(--text-2)">' + esc(desc) + '</span><span class="row" style="gap:5px">' + keys.map(k => '<span class="kbd">' + esc(k) + '</span>').join("") + '</span></div>';
    openModal(
      '<div class="modal__head"><h2 class="modal__title" id="modal-title">Keyboard shortcuts</h2><button class="iconbtn" data-action="close-modal" type="button" aria-label="Close"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>' +
      '<div class="modal__body" style="padding-top:var(--sp-3)">' +
      '<p class="eyebrow" style="margin-bottom:var(--sp-2)">During study</p>' +
      row(["Space"], "Flip the card") + row(["1"], "Rate · Again") + row(["2"], "Rate · Hard") + row(["3"], "Rate · Good") + row(["4"], "Rate · Easy") + row(["S"], "Speak the visible side") + row(["Esc"], "End session") +
      '<p class="eyebrow" style="margin:var(--sp-5) 0 var(--sp-2)">Anywhere</p>' +
      row(["N"], "New deck") +
      '<div class="row" style="justify-content:space-between;padding:9px 0"><span style="color:var(--text-2)">Close dialogs</span><span class="kbd">Esc</span></div>' +
      '</div>',
      { focus: '[data-action="close-modal"]' }
    );
  }

  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest("[data-nav]");
    if (navBtn) { showView(navBtn.dataset.nav === "stats" ? "stats" : "decks"); closeMenu(); return; }
    const actEl = e.target.closest("[data-action]");
    if (!actEl) return;
    const action = actEl.dataset.action;
    const id = actEl.dataset.id;
    switch (action) {
      case "close-modal": closeModal(); break;
      case "confirm-modal": { const fn = modalEl._onConfirm; if (typeof fn === "function") fn(); break; }
      case "new-deck": openDeckEditor(null); break;
      case "open-deck": showView("deck", id); break;
      case "back-decks": showView("decks"); break;
      case "edit-deck": openDeckEditor(id); break;
      case "save-deck": saveDeck(); break;
      case "delete-deck": {
        const d = getDeck(id); if (!d) break;
        openConfirm({ title: "Delete deck?", body: "“" + esc(d.name) + "” and its " + cardsOf(id).length + " card(s) will be removed.", confirmLabel: "Delete", danger: true, onConfirm: () => {
          closeModal();
          withUndo("Deleted “" + d.name + "”.", () => {
            state.cards = state.cards.filter(c => c.deckId !== id);
            state.decks = state.decks.filter(x => x.id !== id);
            if (currentDeckId === id) currentView = "decks";
          });
          if (currentView === "decks") showView("decks");
        } });
        break;
      }
      case "new-card": openCardEditor(null, id); break;
      case "edit-card": openCardEditor(id); break;
      case "save-card": saveCard(); break;
      case "delete-card": { const c = getCard(id); if (!c) break; withUndo("Card deleted.", () => { state.cards = state.cards.filter(x => x.id !== id); }); break; }
      case "study-deck": startSession(id); break;
      case "study-all": startSession(null); break;
      case "flip": flipCard(); break;
      case "rate": rateCard(Number(actEl.dataset.q)); break;
      case "end-study": endSession(); break;
      case "speak": { const card = currentCard(); if (!card) break; const side = actEl.dataset.side; const deck = getDeck(card.deckId); speak(side === "front" ? card.front : card.back, side === "front" ? (deck.lang || undefined) : undefined); break; }
      case "import-into": openImportWizard(id); break;
      case "do-import": doImport(); break;
      case "export-deck-csv": exportDeckCSV(id); break;
      case "export-json": closeMenu(); exportBackupJSON(); break;
      case "import-json": closeMenu(); $("#file-json").click(); break;
      case "reset": closeMenu(); resetToDefaults(); break;
    }
  });

  studyEl.addEventListener("click", (e) => {
    if (e.target.closest("[data-action]")) return;
    if (e.target.closest("#flashcard")) flipCard();
  });
  studyEl.addEventListener("keydown", (e) => {
    if (e.target.id === "flashcard" && (e.key === " " || e.key === "Enter")) { e.preventDefault(); flipCard(); }
  });

  document.addEventListener("input", (e) => {
    if (e.target.id === "card-search") {
      deckQuery = e.target.value;
      renderDeckDetail(currentDeckId);
      const again = $("#card-search");
      if (again) { again.focus(); again.setSelectionRange(again.value.length, again.value.length); }
    }
  });

  modalRoot.addEventListener("click", (e) => { if (e.target.dataset.close === "scrim") closeModal(); });

  $("#file-csv").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) readCsvFile(f, $("#dropzone", modalEl)); e.target.value = ""; });
  $("#file-json").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) importBackupJSON(f); e.target.value = ""; });

  $("#btn-menu").addEventListener("click", (e) => { e.stopPropagation(); toggleMenu(); });
  $("#btn-shortcuts").addEventListener("click", openShortcuts);
  document.addEventListener("click", (e) => { if (!menuEl.hidden && !menuEl.contains(e.target) && e.target !== menuBtn && !menuBtn.contains(e.target)) closeMenu(); });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (modalOpen()) { closeModal(); return; }
      if (!menuEl.hidden) { closeMenu(); return; }
      if (session) { endSession(); return; }
    }
    if (modalOpen()) return;
    if (session) {
      if (e.key === " ") { e.preventDefault(); flipCard(); return; }
      if (session.flipped && ["1", "2", "3", "4"].includes(e.key)) { e.preventDefault(); rateCard(RATINGS[Number(e.key) - 1].q); return; }
      if (e.key.toLowerCase() === "s") { const card = currentCard(); if (card) { const deck = getDeck(card.deckId); speak(session.flipped ? card.back : card.front, session.flipped ? undefined : (deck.lang || undefined)); } return; }
      return;
    }
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase() === "n") { e.preventDefault(); openDeckEditor(null); }
  });

  let lastDay = todayIso();
  setInterval(() => { const t = todayIso(); if (t !== lastDay) { lastDay = t; if (!session && !modalOpen()) renderApp(); } }, 60000);

  function boot() {
    const hadSaved = !!localStorage.getItem(STORAGE_KEY);
    state = loadState();
    if (!hadSaved) commit();
    showView("decks");
    if (!localStorage.getItem("recall.seen")) {
      localStorage.setItem("recall.seen", "1");
      setTimeout(() => toast("Welcome to Recall — three sample decks are ready to study.", "default", { duration: 4800 }), 600);
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

})();
