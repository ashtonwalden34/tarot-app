const CARDS_URL = "./data/cards.json";
const SPREADS_URL = "./data/spreads.json";
const DEFAULT_SPREAD_ID = "situation_action_outcome";
const REVERSAL_CHANCE = 0.35;

const state = {
  cards: [],
  spread: null,
  remainingDeck: [],
  slots: [],
};

const els = {
  spreadTitle: document.getElementById("spread-title"),
  spreadDescription: document.getElementById("spread-description"),
  questionInput: document.getElementById("question-input"),
  drawAllBtn: document.getElementById("draw-all-btn"),
  resetBtn: document.getElementById("reset-btn"),
  reversalsToggle: document.getElementById("reversals-toggle"),
  statusMessage: document.getElementById("status-message"),
  spreadGrid: document.getElementById("spread-grid"),
};

function shuffleFisherYates(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createSlotEntry(position, card, allowReversals) {
  const isReversed = allowReversals && Math.random() < REVERSAL_CHANCE;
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
  state.remainingDeck = shuffleFisherYates(state.cards);
  state.slots = state.spread.positions.map((pos) => ({
    position: pos,
    drawn: null,
  }));
  renderSpread();
  els.statusMessage.textContent = `Deck shuffled (${state.remainingDeck.length} cards ready). Draw cards individually or all at once.`;
}

function drawSlotAt(index) {
  const slot = state.slots[index];
  if (!slot || slot.drawn) return;

  if (!state.remainingDeck.length) {
    state.remainingDeck = shuffleFisherYates(state.cards);
  }

  const card = state.remainingDeck.pop();
  slot.drawn = createSlotEntry(
    slot.position,
    card,
    els.reversalsToggle.checked
  );

  renderSpread();
  const revealedCount = state.slots.filter((s) => Boolean(s.drawn)).length;
  els.statusMessage.textContent = `Revealed ${slot.position.label}: ${slot.drawn.card.name} (${revealedCount}/${state.slots.length} drawn).`;
}

function handleDrawAll() {
  if (!state.cards.length || !state.spread) return;

  const allDrawn = state.slots.every((s) => Boolean(s.drawn));
  if (allDrawn) {
    resetSpread();
  }

  state.slots.forEach((slot) => {
    if (!slot.drawn) {
      if (!state.remainingDeck.length) {
        state.remainingDeck = shuffleFisherYates(state.cards);
      }
      const card = state.remainingDeck.pop();
      slot.drawn = createSlotEntry(
        slot.position,
        card,
        els.reversalsToggle.checked
      );
    }
  });

  renderSpread();
  els.statusMessage.textContent = `Drew ${state.slots.length} unique cards from ${state.cards.length} cards.`;
}

function getCardBadgeText(card) {
  const icon = card.icon || "✦";
  if (card.arcana === "major") return `${icon} #${card.number}`;
  if (card.number === 1) return `${icon} Ace`;
  if (card.number >= 2 && card.number <= 10) return `${icon} ×${card.number}`;
  const courts = { 11: "Page", 12: "Knight", 13: "Queen", 14: "King" };
  return `${icon} ${courts[card.number] || ""}`.trim();
}

function renderSpread() {
  els.spreadGrid.innerHTML = "";

  state.slots.forEach((slot, index) => {
    const article = document.createElement("article");
    article.className = `card-slot ${slot.drawn ? "is-revealed" : "is-empty"}`;

    if (!slot.drawn) {
      article.innerHTML = `
        <div class="position-label">${escapeHtml(slot.position.label)}</div>
        <p class="position-prompt">${escapeHtml(slot.position.prompt)}</p>
        <div class="slot-placeholder">
          <button
            type="button"
            class="btn-secondary draw-slot-btn"
            data-index="${index}"
          >
            Draw ${escapeHtml(slot.position.label)}
          </button>
        </div>
      `;
    } else {
      const { card, isReversed, meaning, keywords } = slot.drawn;
      const keywordsHtml = keywords
        .map((kw) => `<span class="keyword-tag">${escapeHtml(kw)}</span>`)
        .join("");
      const badgeText = getCardBadgeText(card);

      article.innerHTML = `
        <div class="position-label">${escapeHtml(slot.position.label)}</div>
        <p class="position-prompt">${escapeHtml(slot.position.prompt)}</p>
        <div class="card-title-row">
          <div>
            <h2 class="card-name">${escapeHtml(card.name)}</h2>
            <span class="card-emblem">${escapeHtml(badgeText)}</span>
          </div>
          <span class="orientation-badge ${isReversed ? "is-reversed" : ""}">
            ${isReversed ? "Reversed" : "Upright"}
          </span>
        </div>
        <div class="keywords">${keywordsHtml}</div>
        <p class="meaning">${escapeHtml(meaning)}</p>
      `;
    }

    els.spreadGrid.appendChild(article);
  });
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
  if (!btn) return;
  const index = Number(btn.dataset.index);
  if (!Number.isInteger(index)) return;
  drawSlotAt(index);
}

async function init() {
  els.statusMessage.textContent = "Loading deck and spread data...";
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

    els.spreadTitle.textContent = state.spread.name;
    els.spreadDescription.textContent = state.spread.description;

    els.drawAllBtn.addEventListener("click", handleDrawAll);
    els.resetBtn.addEventListener("click", resetSpread);
    els.spreadGrid.addEventListener("click", handleGridClick);

    resetSpread();
  } catch (err) {
    els.statusMessage.textContent = `Could not initialize app: ${err.message}`;
  }
}

init();