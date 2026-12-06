const CARDS_URL = "./data/cards.json";
const SPREADS_URL = "./data/spreads.json";
const DEFAULT_SPREAD_ID = "situation_action_outcome";
const REVERSAL_CHANCE = 0.35;

const state = {
  cards: [],
  spread: null,
};

const els = {
  spreadTitle: document.getElementById("spread-title"),
  spreadDescription: document.getElementById("spread-description"),
  drawBtn: document.getElementById("draw-btn"),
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

function drawSpread(cards, spread, allowReversals) {
  const shuffled = shuffleFisherYates(cards);
  return spread.positions.map((pos, idx) => {
    const card = shuffled[idx];
    const isReversed = allowReversals && Math.random() < REVERSAL_CHANCE;
    const orientationKey = isReversed ? "reversed" : "upright";
    const meaning =
      card.spreadMeanings?.[spread.id]?.[pos.key]?.[orientationKey] ??
      "Meaning unavailable for this position.";
    const keywords = card.keywords?.[orientationKey] ?? [];

    return {
      position: pos,
      card,
      isReversed,
      orientationKey,
      meaning,
      keywords,
    };
  });
}

function renderReading(results) {
  els.spreadGrid.innerHTML = "";

  for (const item of results) {
    const article = document.createElement("article");
    article.className = "card-slot";

    const keywordsHtml = item.keywords
      .map((kw) => `<span class="keyword-tag">${escapeHtml(kw)}</span>`)
      .join("");

    article.innerHTML = `
      <div class="position-label">${escapeHtml(item.position.label)}</div>
      <p class="position-prompt">${escapeHtml(item.position.prompt)}</p>
      <div class="card-title-row">
        <h2 class="card-name">${escapeHtml(item.card.name)}</h2>
        <span class="orientation-badge ${item.isReversed ? "is-reversed" : ""}">
          ${item.isReversed ? "Reversed" : "Upright"}
        </span>
      </div>
      <div class="keywords">${keywordsHtml}</div>
      <p class="meaning">${escapeHtml(item.meaning)}</p>
    `;

    els.spreadGrid.appendChild(article);
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function handleDraw() {
  if (!state.cards.length || !state.spread) return;
  const results = drawSpread(
    state.cards,
    state.spread,
    els.reversalsToggle.checked
  );
  renderReading(results);
  els.statusMessage.textContent = `Drew ${results.length} unique cards from ${state.cards.length} cards.`;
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
    els.drawBtn.addEventListener("click", handleDraw);

    handleDraw();
  } catch (err) {
    els.statusMessage.textContent = `Could not initialize app: ${err.message}`;
  }
}

init();