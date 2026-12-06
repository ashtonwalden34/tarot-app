const CARDS_URL = "./data/cards.json";
const SPREADS_URL = "./data/spreads.json";
const DEFAULT_SPREAD_ID = "situation_action_outcome";
const REVERSAL_CHANCE = 0.35;
const DECK_STORAGE_KEY = "tarot_selected_pack";

const DECK_PACKS = {
  standard: {
    id: "standard",
    label: "Classic",
    folder: "./images/tarot",
  },
  cats: {
    id: "cats",
    label: "Feline",
    folder: "./images/cats",
  },
};

const ROMAN_NUMERALS = {
  0: "0",
  1: "I",
  2: "II",
  3: "III",
  4: "IV",
  5: "V",
  6: "VI",
  7: "VII",
  8: "VIII",
  9: "IX",
  10: "X",
  11: "XI",
  12: "XII",
  13: "XIII",
  14: "XIV",
  15: "XV",
  16: "XVI",
  17: "XVII",
  18: "XVIII",
  19: "XIX",
  20: "XX",
  21: "XXI",
};

const state = {
  cards: [],
  spread: null,
  remainingDeck: [],
  slots: [],
  justRevealedIndices: new Set(),
  selectedPack: "standard",
  castQuestion: "",
};

const els = {
  smokeCanvas: document.getElementById("smoke-canvas"),
  spreadTitle: document.getElementById("spread-title"),
  spreadDescription: document.getElementById("spread-description"),
  spreadInfoBtn: document.getElementById("spread-info-btn"),
  spreadInfoBackdrop: document.getElementById("spread-info-backdrop"),
  closeInfoBtn: document.getElementById("close-info-btn"),
  questionForm: document.getElementById("void-question-form"),
  questionInput: document.getElementById("question-input"),
  resetBtn: document.getElementById("reset-btn"),
  deckPackSelect: document.getElementById("deck-pack-select"),
  spreadGrid: document.getElementById("spread-grid"),
};

let smokeSurgeTimeout = null;
let questionHideTimeout = null;

function openSpreadInfoModal() {
  if (!els.spreadInfoBackdrop) return;
  els.spreadInfoBackdrop.hidden = false;
  els.closeInfoBtn?.focus();
}

function closeSpreadInfoModal() {
  if (!els.spreadInfoBackdrop) return;
  els.spreadInfoBackdrop.hidden = true;
  els.spreadInfoBtn?.focus();
}

function getDisplayPositionLabel(position) {
  const rawLabel = String(position?.label || "").trim();
  if (/^outcome$/i.test(rawLabel) || /^outcome$/i.test(String(position?.key || ""))) {
    return "Fate";
  }
  return rawLabel || "Fate";
}

function formatOccultTitle(rawTitle) {
  const normalized = String(rawTitle || "").trim();
  if (
    !normalized ||
    /^(situation\s*\/\s*action\s*\/\s*outcome|omens\s*\/\s*offering\s*\/\s*reckoning|shroud\s*\/\s*impulse\s*\/\s*fate)$/i.test(
      normalized
    )
  ) {
    return ["Situation", "Action", "Fate"];
  }
  return normalized.split(/\s*\/\s*/).filter(Boolean);
}

function setSpreadHeading(rawTitle) {
  if (!els.spreadTitle) return;
  const parts = formatOccultTitle(rawTitle);
  const glyphs = ["☀", "☽"];
  els.spreadTitle.innerHTML = parts
    .map((part, idx) => {
      if (idx === 0) return escapeHtml(part);
      const glyph = glyphs[(idx - 1) % glyphs.length];
      return ` <span class="title-glyph" aria-hidden="true">${glyph}</span> ${escapeHtml(part)}`;
    })
    .join("");
}

function getSubtleCardIcon(card) {
  const rawIcon = String(card.icon || "").trim();
  if (rawIcon === "💧" || String(card.suit || "").toLowerCase() === "cups") {
    return "⛾";
  }
  return rawIcon || "✦";
}

function triggerSmokeSurge() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  document.body.classList.remove("smoke-surging");
  void document.body.offsetWidth;
  document.body.classList.add("smoke-surging");

  if (smokeSurgeTimeout) {
    clearTimeout(smokeSurgeTimeout);
  }
  smokeSurgeTimeout = setTimeout(() => {
    document.body.classList.remove("smoke-surging");
  }, 1260);
}

function handleQuestionSubmit(event) {
  event.preventDefault();
  if (!els.questionForm || !els.questionInput) return;

  state.castQuestion = els.questionInput.value.trim();
  triggerSmokeSurge();

  els.questionForm.classList.remove("is-hidden");
  els.questionForm.classList.add("is-vanishing");

  if (questionHideTimeout) {
    clearTimeout(questionHideTimeout);
  }
  questionHideTimeout = setTimeout(() => {
    els.questionForm.classList.remove("is-vanishing");
    els.questionForm.classList.add("is-hidden");
  }, 720);
}

function restoreQuestionInput() {
  if (questionHideTimeout) {
    clearTimeout(questionHideTimeout);
  }
  state.castQuestion = "";
  if (els.questionForm && els.questionInput) {
    els.questionInput.value = "";
    els.questionForm.classList.remove("is-vanishing", "is-hidden");
  }
}

function startSmokeCanvas() {
  const canvas = els.smokeCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  let width = 0;
  let height = 0;
  let puffs = [];

  function createPuff(initialRandomY = false) {
    const isEmber = Math.random() < 0.14;
    return {
      x: Math.random() * width,
      y: initialRandomY ? Math.random() * height : height + Math.random() * 190,
      radius: 165 + Math.random() * 270,
      vx: (Math.random() - 0.5) * 0.85,
      vy: -(0.46 + Math.random() * 0.72),
      alpha: 0.24 + Math.random() * 0.22,
      driftPhase: Math.random() * Math.PI * 2,
      driftSpeed: 0.009 + Math.random() * 0.011,
      isEmber,
    };
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(54, Math.max(28, Math.floor(width / 32)));
    puffs = Array.from({ length: targetCount }, () => createPuff(true));
  }

  resize();
  window.addEventListener("resize", resize);

  function frame() {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < puffs.length; i += 1) {
      const p = puffs[i];
      p.driftPhase += p.driftSpeed;
      p.x += p.vx + Math.sin(p.driftPhase) * 0.78;
      p.y += p.vy;
      p.radius += 0.26;

      const lifeProgress = Math.max(0, Math.min(1, 1 - p.y / (height + 190)));
      const fadeEnvelope =
        lifeProgress < 0.14
          ? lifeProgress / 0.14
          : Math.max(0, 1 - (lifeProgress - 0.58) / 0.42);
      const currentAlpha = p.alpha * fadeEnvelope;

      if (currentAlpha > 0.005) {
        const grad = ctx.createRadialGradient(
          p.x,
          p.y,
          p.radius * 0.06,
          p.x,
          p.y,
          p.radius
        );
        if (p.isEmber) {
          grad.addColorStop(0, `rgba(196, 37, 56, ${currentAlpha * 0.85})`);
          grad.addColorStop(0.55, `rgba(74, 14, 22, ${currentAlpha * 0.42})`);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        } else {
          grad.addColorStop(0, `rgba(232, 220, 228, ${currentAlpha})`);
          grad.addColorStop(0.55, `rgba(132, 118, 128, ${currentAlpha * 0.58})`);
          grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.y < -p.radius * 1.1) {
        puffs[i] = createPuff(false);
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function getSavedPackId() {
  try {
    const saved = localStorage.getItem(DECK_STORAGE_KEY);
    if (saved && DECK_PACKS[saved]) return saved;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return "standard";
}

function setSelectedPack(packId) {
  const pack = DECK_PACKS[packId] || DECK_PACKS.standard;
  state.selectedPack = pack.id;
  document.body.dataset.deck = pack.id;

  if (els.deckPackSelect) {
    els.deckPackSelect.value = pack.id;
  }

  try {
    localStorage.setItem(DECK_STORAGE_KEY, pack.id);
  } catch {
    // Ignore storage access errors
  }
}

function shuffleFisherYates(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createSlotEntry(position, card) {
  const isReversed = Math.random() < REVERSAL_CHANCE;
  const orientationKey = isReversed ? "reversed" : "upright";
  const meaning =
    card.spreadMeanings?.[state.spread.id]?.[position.key]?.[orientationKey] ??
    "Meaning unavailable for this position.";
  const keywords = card.keywords?.[orientationKey] ?? [];

  return {
    position,
    card,
    isReversed,
    orientationKey,
    meaning,
    keywords,
  };
}

function resetSpread() {
  if (!state.spread) return;
  restoreQuestionInput();
  state.remainingDeck = shuffleFisherYates(state.cards);
  state.slots = state.spread.positions.map((pos) => ({
    position: pos,
    drawn: null,
  }));
  state.justRevealedIndices.clear();
  renderSpread();
}

function drawSlotAt(index) {
  const slot = state.slots[index];
  if (!slot || slot.drawn) return;

  if (!state.remainingDeck.length) {
    state.remainingDeck = shuffleFisherYates(state.cards);
  }

  const card = state.remainingDeck.pop();
  slot.drawn = createSlotEntry(slot.position, card);
  state.justRevealedIndices = new Set([index]);

  triggerSmokeSurge();
  renderSlotAt(index);
}

function handleDeckPackChange(event) {
  const nextPackId = event.target.value;
  setSelectedPack(nextPackId);

  state.justRevealedIndices.clear();
  state.slots.forEach((_, idx) => renderSlotAt(idx));
}

function getCardTopIndex(card) {
  if (card.arcana === "major") {
    return ROMAN_NUMERALS[card.number] ?? String(card.number);
  }
  if (card.number >= 1 && card.number <= 10) {
    return ROMAN_NUMERALS[card.number] ?? String(card.number);
  }
  const courtCodes = { 11: "P", 12: "Kn", 13: "Q", 14: "K" };
  return courtCodes[card.number] ?? "";
}

function getCandidateImagePaths(card) {
  const pack = DECK_PACKS[state.selectedPack] || DECK_PACKS.standard;
  const folder = pack.folder;
  const candidates = [];

  if (card.image?.url) {
    const fileName = card.image.url.split("/").pop();
    if (fileName) {
      candidates.push(`${folder}/${fileName}`);
    }
  }

  const num = Number(card.number ?? 0);
  const paddedNum = String(num).padStart(2, "0");
  const rawName = String(card.name || "");
  const shortName = rawName.replace(/^The\s+/i, "");

  const compactName = rawName
    .replaceAll("'", "")
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

  const compactShortName = shortName
    .replaceAll("'", "")
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");

  const snakeName = rawName
    .toLowerCase()
    .replaceAll("'", "")
    .replace(/\s+/g, "_");

  if (card.arcana === "major") {
    const altCatNum = num === 16 ? 17 : num === 17 ? 16 : num;
    const namesToTry = [...new Set([rawName, shortName])].filter(Boolean);
    const numsToTry = [...new Set([num, altCatNum])];

    for (const n of numsToTry) {
      for (const nm of namesToTry) {
        candidates.push(
          `${folder}/${n}. ${nm}.png`,
          `${folder}/${n}. ${nm}.jpg`
        );
      }
    }
  }

  candidates.push(
    `${folder}/${paddedNum}-${compactName}.jpg`,
    `${folder}/${paddedNum}-${compactName}.png`,
    `${folder}/${paddedNum}-${compactShortName}.jpg`,
    `${folder}/${paddedNum}-${compactShortName}.png`,
    `${folder}/${card.id}.jpg`,
    `${folder}/${card.id}.png`,
    `${folder}/${paddedNum}_${snakeName}.jpg`,
    `${folder}/${paddedNum}_${snakeName}.png`
  );

  if (card.suit) {
    const suitCap =
      card.suit.charAt(0).toUpperCase() + card.suit.slice(1).toLowerCase();
    const courtNames = {
      11: ["Page", "11"],
      12: ["Knight", "12"],
      13: ["Queen", "13"],
      14: ["King", "14"],
    };

    if (num >= 1 && num <= 14) {
      candidates.push(
        `${folder}/${suitCap}${paddedNum}.jpg`,
        `${folder}/${suitCap}${num}.jpg`,
        `${folder}/${suitCap}${paddedNum}.png`,
        `${folder}/${suitCap}${num}.png`
      );
    }
    if (courtNames[num]) {
      const [courtTitle] = courtNames[num];
      candidates.push(
        `${folder}/${suitCap}${courtTitle}.jpg`,
        `${folder}/${suitCap}${courtTitle}.png`
      );
    }
  }

  return [...new Set(candidates)];
}

function buildDarkOccultArtworkSvg(card) {
  const icon = escapeHtml(getSubtleCardIcon(card));
  const suit = card.suit || "major";

  const motifBySuit = {
    major: `
      <circle cx="100" cy="118" r="56" fill="none" stroke="#7a1320" stroke-width="1.2" stroke-dasharray="3 4"/>
      <polygon points="100,48 156,148 44,148" fill="none" stroke="#c42538" stroke-width="1.4"/>
      <polygon points="100,188 156,88 44,88" fill="none" stroke="#420912" stroke-width="1.1"/>
      <circle cx="100" cy="118" r="26" fill="#070507" stroke="#c42538" stroke-width="1.2"/>
    `,
    wands: `
      <line x1="100" y1="36" x2="100" y2="200" stroke="#7a1320" stroke-width="2"/>
      <polygon points="100,52 142,118 100,184 58,118" fill="none" stroke="#c42538" stroke-width="1.3"/>
      <circle cx="100" cy="118" r="30" fill="#070507" stroke="#7a1320" stroke-width="1.2"/>
      <path d="M74 68 L126 168 M126 68 L74 168" stroke="#36060d" stroke-width="1"/>
    `,
    cups: `
      <path d="M52 72 Q100 140 148 72" fill="none" stroke="#c42538" stroke-width="1.4"/>
      <path d="M52 164 Q100 96 148 164" fill="none" stroke="#7a1320" stroke-width="1.2"/>
      <circle cx="100" cy="118" r="46" fill="none" stroke="#420912" stroke-width="1.2" stroke-dasharray="4 3"/>
      <circle cx="100" cy="118" r="27" fill="#070507" stroke="#c42538" stroke-width="1.2"/>
    `,
    swords: `
      <line x1="100" y1="30" x2="100" y2="206" stroke="#c42538" stroke-width="1.8"/>
      <line x1="66" y1="84" x2="134" y2="84" stroke="#c42538" stroke-width="1.8"/>
      <polygon points="100,44 150,118 100,192 50,118" fill="none" stroke="#420912" stroke-width="1.2"/>
      <circle cx="100" cy="118" r="27" fill="#070507" stroke="#7a1320" stroke-width="1.2"/>
    `,
    pentacles: `
      <circle cx="100" cy="118" r="58" fill="none" stroke="#c42538" stroke-width="1.4"/>
      <circle cx="100" cy="118" r="48" fill="none" stroke="#420912" stroke-width="1"/>
      <polygon points="100,62 114,102 156,102 122,126 135,166 100,141 65,166 78,126 44,102 86,102" fill="none" stroke="#7a1320" stroke-width="1.2"/>
      <circle cx="100" cy="118" r="26" fill="#070507" stroke="#c42538" stroke-width="1.2"/>
    `,
  };

  return `
    <svg class="card-fallback-svg" viewBox="0 0 200 236" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeHtml(card.name)} illustration">
      <defs>
        <radialGradient id="abyss-${escapeHtml(card.id)}" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stop-color="#21060b"/>
          <stop offset="65%" stop-color="#060406"/>
          <stop offset="100%" stop-color="#000000"/>
        </radialGradient>
      </defs>
      <rect width="200" height="236" fill="url(#abyss-${escapeHtml(card.id)})"/>
      <rect x="8" y="8" width="184" height="220" rx="6" fill="none" stroke="#36060d" stroke-width="1"/>
      <path d="M16 24 L24 16 M184 24 L176 16 M16 212 L24 220 M184 212 L176 220" stroke="#7a1320" stroke-width="1.2"/>
      ${motifBySuit[suit] || motifBySuit.major}
      <text x="100" y="128" text-anchor="middle" font-size="28">${icon}</text>
    </svg>
  `;
}

function renderCardArtworkHtml(card) {
  const topIndex = getCardTopIndex(card);
  const suitLabel =
    card.arcana === "major" ? "ARCANA" : (card.suit || "").toUpperCase();
  const candidates = getCandidateImagePaths(card);
  const firstSrc = candidates[0] || "";
  const remainingSrcs = candidates.slice(1).join("|");

  return `
    <div class="tarot-visual-frame">
      <div class="tarot-card-artwork">
        <div class="tarot-art-border">
          <div class="tarot-art-header">
            <span>${escapeHtml(topIndex)}</span>
            <span>${escapeHtml(suitLabel)}</span>
          </div>
          <div class="tarot-art-canvas">
            <img
              src="${escapeHtml(firstSrc)}"
              data-more-srcs="${escapeHtml(remainingSrcs)}"
              alt="${escapeHtml(card.image?.alt || card.name)}"
              loading="lazy"
              onload="this.nextElementSibling.style.display='none'"
              onerror="const list = this.dataset.moreSrcs ? this.dataset.moreSrcs.split('|') : []; if (list.length) { this.src = list.shift(); this.dataset.moreSrcs = list.join('|'); } else { this.style.display='none'; }"
            />
            ${buildDarkOccultArtworkSvg(card)}
          </div>
          <div class="tarot-art-banner">${escapeHtml(card.name)}</div>
        </div>
      </div>
    </div>
  `;
}

function renderInfoIconsHtml(card) {
  const icon = getSubtleCardIcon(card);

  if (card.arcana === "major") {
    const numeral = ROMAN_NUMERALS[card.number] ?? card.number;
    return `
      <div class="info-icons-row">
        <span class="info-icons-emblem">${escapeHtml(icon)} Major Arcana ${escapeHtml(numeral)}</span>
      </div>
    `;
  }

  if (card.number === 1) {
    return `
      <div class="info-icons-row">
        <span class="ace-pip" aria-label="Ace of ${escapeHtml(card.suit)}">${escapeHtml(icon)}</span>
      </div>
    `;
  }

  if (card.number >= 2 && card.number <= 10) {
    const numeral = ROMAN_NUMERALS[card.number] ?? card.number;
    const repeatedPips = Array.from({ length: card.number }, () => {
      return `<span class="pip-item">${escapeHtml(icon)}</span>`;
    }).join("");

    return `
      <div class="info-icons-row count-${card.number}" aria-label="${escapeHtml(numeral)} ${escapeHtml(card.suit)} icons">
        ${repeatedPips}
      </div>
    `;
  }

  const courtLabels = { 11: "Page", 12: "Knight", 13: "Queen", 14: "King" };
  const rankLabel = courtLabels[card.number] || "";

  return `
    <div class="info-icons-row">
      <span class="info-icons-emblem">${escapeHtml(icon)} ${escapeHtml(rankLabel)} of ${escapeHtml(card.suit)}</span>
    </div>
  `;
}

function buildSlotInnerHtml(slot, index) {
  const displayLabel = getDisplayPositionLabel(slot.position);
  const sigilCycle = ["☽", "✦", "◈"];
  const cardSigil = sigilCycle[index % sigilCycle.length];

  if (!slot.drawn) {
    return `
      <div class="position-header">
        <span class="position-label">${escapeHtml(displayLabel)}</span>
        <span class="position-step">0${index + 1}</span>
      </div>
      <p class="position-prompt">${escapeHtml(slot.position.prompt)}</p>
      <div class="tarot-visual-frame">
        <div class="tarot-back" data-draw-index="${index}" role="region" aria-label="${escapeHtml(displayLabel)} card slot">
          <div class="tarot-back-inner">
            <span class="tarot-back-star" aria-hidden="true">${cardSigil}</span>
            <button
              type="button"
              class="btn-secondary draw-slot-btn"
              data-index="${index}"
            >
              Draw ${escapeHtml(displayLabel)}
            </button>
          </div>
        </div>
      </div>
    `;
  }

  const { card, isReversed, meaning, keywords } = slot.drawn;
  const artworkHtml = renderCardArtworkHtml(card);
  const iconsHtml = renderInfoIconsHtml(card);
  const keywordsHtml = keywords
    .map((kw) => `<span class="keyword-tag">${escapeHtml(kw)}</span>`)
    .join("");

  return `
    <div class="position-header">
      <span class="position-label">${escapeHtml(displayLabel)}</span>
      <span class="position-step">0${index + 1}</span>
    </div>
    <p class="position-prompt">${escapeHtml(slot.position.prompt)}</p>

    ${artworkHtml}

    <div class="card-info-box">
      <div class="info-box-header">
        <h2 class="card-name">${escapeHtml(card.name)}</h2>
        <span class="orientation-badge ${isReversed ? "is-reversed" : ""}">
          ${isReversed ? "Reversed" : "Upright"}
        </span>
      </div>

      ${iconsHtml}

      <div class="keywords">${keywordsHtml}</div>
      <p class="meaning">${escapeHtml(meaning)}</p>
    </div>
  `;
}

function renderSlotAt(index) {
  const slot = state.slots[index];
  if (!slot) return;

  const existingArticle = els.spreadGrid.querySelector(
    `[data-slot-index="${index}"]`
  );
  const shouldAnimateFlip =
    Boolean(slot.drawn) && state.justRevealedIndices.has(index);

  const article = existingArticle || document.createElement("article");
  article.dataset.slotIndex = String(index);
  article.className = `card-slot ${slot.drawn ? "is-revealed" : "is-empty"} ${
    shouldAnimateFlip ? "is-flipping dissolving-prompt" : ""
  }`;
  article.innerHTML = buildSlotInnerHtml(slot, index);

  if (!existingArticle) {
    els.spreadGrid.appendChild(article);
  }
}

function renderSpread() {
  els.spreadGrid.innerHTML = "";
  state.slots.forEach((_, index) => renderSlotAt(index));
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function handleGridClick(event) {
  const btn = event.target.closest(".draw-slot-btn");
  if (btn) {
    const index = Number(btn.dataset.index);
    if (!Number.isInteger(index)) return;
    drawSlotAt(index);
    return;
  }

  if (window.matchMedia("(max-width: 699px)").matches) {
    const cardBack = event.target.closest(".tarot-back[data-draw-index]");
    if (!cardBack) return;
    const index = Number(cardBack.dataset.drawIndex);
    if (!Number.isInteger(index)) return;
    drawSlotAt(index);
  }
}

async function init() {
  startSmokeCanvas();
  setSelectedPack(getSavedPackId());
  try {
    const [cardsRes, spreadsRes] = await Promise.all([
      fetch(CARDS_URL),
      fetch(SPREADS_URL),
    ]);
    if (!cardsRes.ok || !spreadsRes.ok) {
      throw new Error("Failed to load JSON data files.");
    }

    const cardsData = await cardsRes.json();
    const spreadsData = await spreadsRes.json();

    state.cards = cardsData.cards ?? [];
    state.spread =
      (spreadsData.spreads ?? []).find((s) => s.id === DEFAULT_SPREAD_ID) ??
      spreadsData.spreads?.[0];

    if (!state.cards.length || !state.spread) {
      throw new Error("Deck or spread data is empty.");
    }

    setSpreadHeading(state.spread.name);
    els.spreadDescription.textContent = state.spread.description;

    els.spreadInfoBtn?.addEventListener("click", openSpreadInfoModal);
    els.closeInfoBtn?.addEventListener("click", closeSpreadInfoModal);
    els.spreadInfoBackdrop?.addEventListener("click", (event) => {
      if (event.target === els.spreadInfoBackdrop) {
        closeSpreadInfoModal();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        els.spreadInfoBackdrop &&
        !els.spreadInfoBackdrop.hidden
      ) {
        closeSpreadInfoModal();
      }
    });

    els.questionForm?.addEventListener("submit", handleQuestionSubmit);
    els.resetBtn.addEventListener("click", resetSpread);
    els.deckPackSelect?.addEventListener("change", handleDeckPackChange);
    els.spreadGrid.addEventListener("click", handleGridClick);

    resetSpread();
  } catch (err) {
    els.spreadGrid.innerHTML = `<p class="position-prompt">Could not initialize app: ${escapeHtml(err.message)}</p>`;
  }
}

init();