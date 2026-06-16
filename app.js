const screens = {
  home: document.querySelector("#screen-home"),
  level: document.querySelector("#screen-level"),
  about: document.querySelector("#screen-about"),
  game: document.querySelector("#screen-game"),
};

const difficultyConfig = {
  easy: { label: "Facil", turns: 10, popularity: 2, handSize: 4 },
  normal: { label: "Normal", turns: 8, popularity: 0, handSize: 3 },
  hard: { label: "Dificil", turns: 7, popularity: -1, handSize: 3 },
};

const state = {
  actionDeck: [],
  eventDeck: [],
  hand: [],
  activeEvents: [],
  currentEvent: null,
  popularity: 0,
  turnCount: 0,
  difficulty: "normal",
  started: false,
  locked: false,
  phaseText: "Turno del gobierno",
};

let actionCards = [];
let eventCards = [];
let lastDifficulty = "normal";
let cardsReady = false;

const els = {
  popularityValue: document.querySelector("#popularity-value"),
  popularityFill: document.querySelector("#popularity-fill"),
  turnValue: document.querySelector("#turn-value"),
  difficultyLabel: document.querySelector("#difficulty-label"),
  phaseLabel: document.querySelector("#phase-label"),
  eventRarity: document.querySelector("#event-rarity"),
  eventSuit: document.querySelector("#event-suit"),
  eventTitle: document.querySelector("#game-title"),
  eventDescription: document.querySelector("#event-description"),
  eventImpact: document.querySelector("#event-impact"),
  activeRules: document.querySelector("#active-rules"),
  handGrid: document.querySelector("#hand-grid"),
  deckCount: document.querySelector("#deck-count"),
  logList: document.querySelector("#log-list"),
  bestRecord: document.querySelector("#best-record"),
  resultDialog: document.querySelector("#result-dialog"),
  resultTitle: document.querySelector("#result-title"),
  resultCopy: document.querySelector("#result-copy"),
  resultKicker: document.querySelector("#result-kicker"),
  fxLayer: document.querySelector("#fx-layer"),
};

async function loadCards() {
  const [actionsResponse, eventsResponse] = await Promise.all([
    fetch("scr/data/cards/actionCards.json?v=3"),
    fetch("scr/data/cards/eventCards.json?v=3"),
  ]);

  actionCards = await actionsResponse.json();
  eventCards = await eventsResponse.json();
  cardsReady = true;
  document.querySelectorAll("[data-difficulty]").forEach((button) => {
    button.disabled = false;
  });
  renderBestRecord();
}

function showScreen(name) {
  Object.values(screens).forEach((screen) => screen.classList.remove("screen-active"));
  screens[name].classList.add("screen-active");
  if (name !== "game" && els.resultDialog.open) {
    els.resultDialog.close();
  }
}

function clamp(value) {
  return Math.max(-10, Math.min(10, value));
}

function shuffle(cards) {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildWeightedDeck(cards) {
  const weighted = cards.flatMap((card) => {
    const weight = Number.isFinite(card.drawWeight) ? card.drawWeight : 1;
    return Array.from({ length: Math.max(1, weight) }, () => card);
  });
  return shuffle(weighted);
}

function drawAction() {
  if (state.actionDeck.length === 0) {
    state.actionDeck = buildWeightedDeck(actionCards);
    addLog("Se recompone el mazo de accion.");
  }
  return state.actionDeck.pop();
}

function drawEvent() {
  if (state.eventDeck.length === 0) {
    state.eventDeck = buildWeightedDeck(eventCards);
    addLog("La agenda politica vuelve a agitarse.");
  }
  return state.eventDeck.pop();
}

function startGame(difficulty) {
  if (!cardsReady) {
    alert("Los mazos aun se estan preparando.");
    return;
  }

  const config = difficultyConfig[difficulty];
  lastDifficulty = difficulty;
  state.difficulty = difficulty;
  state.actionDeck = buildWeightedDeck(actionCards);
  state.eventDeck = buildWeightedDeck(eventCards);
  state.hand = [];
  state.activeEvents = [];
  state.currentEvent = null;
  state.popularity = config.popularity;
  state.turnCount = config.turns;
  state.started = true;
  state.locked = true;
  state.phaseText = "Preparando legislatura";
  els.logList.innerHTML = "";

  for (let i = 0; i < config.handSize; i += 1) {
    state.hand.push(drawAction());
  }

  showScreen("game");
  beginTurn("Investidura superada. Empieza la legislatura.");
}

function beginTurn(message) {
  if (state.popularity <= -10 || state.turnCount <= 0) {
    finishIfNeeded();
    return;
  }

  state.locked = true;
  state.phaseText = "Revelando evento";
  addLog(message);
  render();

  window.setTimeout(() => {
    state.currentEvent = drawEvent();
    state.popularity = clamp(state.popularity + state.currentEvent.immediateImpact);
    if (state.currentEvent.ruleChange) {
      state.activeEvents.push({
        ...state.currentEvent.ruleChange,
        source: state.currentEvent.name,
        remaining: state.currentEvent.ruleChange.duration,
      });
    }

    addLog(`${state.currentEvent.name}: ${formatSigned(state.currentEvent.immediateImpact)} popularidad.`);
    render();
    revealEventCard();

    window.setTimeout(() => {
      animateEventReveal(state.currentEvent.immediateImpact);
      pulsePopularity();
    }, 620);

    window.setTimeout(() => {
      if (finishIfNeeded()) return;
      state.phaseText = "Robando carta";
      state.hand.push(drawAction());
      render();
      animateDrawCard();
    }, 1250);

    window.setTimeout(() => {
      if (finishIfNeeded()) return;
      state.locked = false;
      state.phaseText = "Elige una carta";
      render();
    }, 1900);
  }, 520);
}

function isCardBlocked(card) {
  return state.activeEvents.some((event) => event.type === "block_action" && card.tags.includes(event.target));
}

function hasFrozenTurns() {
  return state.activeEvents.some((event) => event.type === "freeze_turns");
}

function resolveImpact(card) {
  let popularityImpact = card.popularityImpact;
  const doubleCost = state.activeEvents.some(
    (event) => event.type === "double_cost" && card.tags.includes(event.target),
  );

  if (doubleCost && popularityImpact < 0) {
    popularityImpact *= 2;
  }

  return {
    popularityImpact,
    turnModifier: card.turnModifier,
  };
}

function playCard(cardId, cardElement = null) {
  if (state.locked) return;
  const index = state.hand.findIndex((card) => card.id === cardId);
  if (index < 0) return;

  const card = state.hand[index];
  if (isCardBlocked(card)) {
    addLog(`${card.name} esta bloqueada por el evento activo.`);
    render();
    return;
  }

  state.locked = true;
  state.phaseText = "Lanzando carta";
  const impact = resolveImpact(card);
  state.hand.splice(index, 1);
  animateCardPlay(cardElement, impact);
  render();

  window.setTimeout(() => {
    state.phaseText = "Resolviendo impacto";
    if (impact.turnModifier !== 0) {
      state.turnCount = Math.max(0, state.turnCount + impact.turnModifier);
    }

    if (!hasFrozenTurns()) {
      state.turnCount = Math.max(0, state.turnCount - 1);
    } else {
      addLog("La huelga congela el calendario: el turno no avanza.");
    }

    state.popularity = clamp(state.popularity + impact.popularityImpact);
    addLog(`${card.name}: ${formatSigned(impact.popularityImpact)} popularidad, ${formatSigned(impact.turnModifier)} turnos.`);
    tickActiveEvents();
    render();
    pulsePopularity();
  }, 920);

  window.setTimeout(() => {
    if (finishIfNeeded()) return;
    beginTurn("Nuevo turno. La oposicion ya esta calentando.");
  }, 1850);
}

function tickActiveEvents() {
  state.activeEvents = state.activeEvents
    .map((event) => ({ ...event, remaining: event.remaining - 1 }))
    .filter((event) => event.remaining > 0);
}

function finishIfNeeded() {
  if (state.popularity <= -10) {
    state.locked = true;
    saveRecord(false);
    showResult("Caida del gobierno", "La popularidad ha tocado fondo. La legislatura termina entre dimisiones y titulares feroces.", false);
    return true;
  }

  if (state.turnCount <= 0) {
    state.locked = true;
    const victory = state.popularity > 0;
    saveRecord(victory);
    if (victory) {
      showResult("Legislatura salvada", "Has llegado al final con popularidad positiva. El gobierno aguanta y puede vender el mandato.", true);
    } else {
      showResult("Mandato agotado", "Has llegado al ultimo turno, pero sin popularidad positiva no hay relato que sostenga al gobierno.", false);
    }
    return true;
  }

  return false;
}

function showResult(title, copy, victory) {
  els.resultKicker.textContent = victory ? "Victoria" : "Derrota";
  els.resultTitle.textContent = title;
  els.resultCopy.textContent = copy;
  render();
  if (!els.resultDialog.open) {
    els.resultDialog.showModal();
  }
}

function render() {
  els.popularityValue.textContent = state.popularity;
  els.turnValue.textContent = state.turnCount;
  els.difficultyLabel.textContent = difficultyConfig[state.difficulty].label;
  els.phaseLabel.textContent = state.phaseText || "Objetivo: terminar con Pop > 0";
  els.popularityFill.style.width = `${((state.popularity + 10) / 20) * 100}%`;
  els.deckCount.textContent = `Mazo ${state.actionDeck.length}`;

  if (state.currentEvent) {
    els.eventTitle.textContent = state.currentEvent.name;
    els.eventDescription.textContent = state.currentEvent.description;
    els.eventRarity.textContent = rarityLabel(state.currentEvent.rarity);
    if (els.eventSuit) {
      els.eventSuit.textContent = eventSuitLabel(state.currentEvent);
      els.eventSuit.dataset.tone = state.currentEvent.immediateImpact < 0 ? "danger" : "safe";
    }
    els.eventImpact.innerHTML = `
      <span class="${state.currentEvent.immediateImpact > 0 ? "positive" : state.currentEvent.immediateImpact < 0 ? "negative" : "neutral"}">Popularidad ${formatSigned(state.currentEvent.immediateImpact)}</span>
    `;
  }

  els.activeRules.innerHTML = "";
  if (state.activeEvents.length > 0) {
    state.activeEvents.forEach((event) => {
      els.activeRules.append(createRuleChip(ruleLabel(event)));
    });
  }

  renderHand();
}

function renderHand() {
  els.handGrid.innerHTML = "";
  const playableCards = state.hand.filter((card) => !isCardBlocked(card));
  state.hand.forEach((card) => {
    const impact = resolveImpact(card);
    const blocked = isCardBlocked(card);
    const mainTag = card.tags[0] || "politics";
    const button = document.createElement("button");
    button.className = `card-button card-${mainTag}`;
    button.type = "button";
    button.disabled = blocked || state.locked;
    button.dataset.cardId = card.id;
    button.dataset.tag = mainTag;
    button.innerHTML = `
      <span class="card-topline">
        <span class="card-cost">${Math.max(1, Math.abs(impact.popularityImpact) + Math.abs(impact.turnModifier))}</span>
        <span class="card-archetype">${tagLabel(mainTag)}</span>
      </span>
      <span class="card-name">${card.name}</span>
      <span class="impact-row">
        <span class="${impact.popularityImpact > 0 ? "positive" : impact.popularityImpact < 0 ? "negative" : "neutral"}">Pop ${formatSigned(impact.popularityImpact)}</span>
        <span class="${impact.turnModifier > 0 ? "positive" : impact.turnModifier < 0 ? "negative" : "neutral"}">T ${formatSigned(impact.turnModifier)}</span>
      </span>
      <span class="card-desc">${blocked ? "Bloqueada por evento activo." : card.description}</span>
      <span class="tag-row">${card.tags.map((tag) => `<span class="tag-chip">${tag}</span>`).join("")}</span>
    `;
    button.addEventListener("click", () => playCard(card.id, button));
    button.addEventListener(
      "touchstart",
      (event) => {
        event.preventDefault();
        playCard(card.id, button);
      },
      { passive: false },
    );
    els.handGrid.append(button);
  });

  if (state.hand.length > 0 && playableCards.length === 0 && !state.locked) {
    const emergencyButton = document.createElement("button");
    emergencyButton.className = "card-button card-emergency";
    emergencyButton.type = "button";
    emergencyButton.dataset.tag = "emergency";
    emergencyButton.innerHTML = `
      <span class="card-topline">
        <span class="card-cost">5</span>
        <span class="card-archetype">Decreto</span>
      </span>
      <span class="card-name">Decreto de Urgencia</span>
      <span class="impact-row">
        <span class="negative">Pop -3</span>
        <span class="neutral">Turnos 0</span>
      </span>
      <span class="card-desc">No quedan acciones legales disponibles. Gobiernas por decreto y pagas el coste politico.</span>
      <span class="tag-row"><span class="tag-chip">emergency</span></span>
    `;
    emergencyButton.addEventListener("click", playEmergencyAction);
    emergencyButton.addEventListener(
      "touchstart",
      (event) => {
        event.preventDefault();
        playEmergencyAction();
      },
      { passive: false },
    );
    els.handGrid.append(emergencyButton);
  }
}

function tagLabel(tag) {
  return {
    media: "Medios",
    politics: "Politica",
    economy: "Economia",
    social: "Social",
    justice: "Justicia",
    emergency: "Decreto",
  }[tag] || tag;
}

function eventSuitLabel(event) {
  if (event.ruleChange?.target && event.ruleChange.target !== "all") {
    return tagLabel(event.ruleChange.target).slice(0, 3).toUpperCase();
  }
  if (event.immediateImpact > 0) return "BON";
  if (event.immediateImpact < 0) return "CRI";
  return "GOB";
}

function playEmergencyAction() {
  if (state.locked) return;
  state.locked = true;
  state.phaseText = "Lanzando decreto";
  animateCardPlay(document.querySelector(".card-emergency"), { popularityImpact: -3, turnModifier: 0 });

  window.setTimeout(() => {
    state.phaseText = "Resolviendo impacto";
    state.popularity = clamp(state.popularity - 3);
    if (!hasFrozenTurns()) {
      state.turnCount = Math.max(0, state.turnCount - 1);
    } else {
      addLog("La emergencia evita avanzar el calendario.");
    }

    addLog("Decreto de Urgencia: -3 popularidad.");
    tickActiveEvents();
    render();
    pulsePopularity();
  }, 920);

  window.setTimeout(() => {
    if (finishIfNeeded()) return;
    beginTurn("Nuevo turno. El decreto deja heridas abiertas.");
  }, 1850);
}

function createRuleChip(label) {
  const chip = document.createElement("span");
  chip.className = "rule-chip";
  chip.textContent = label;
  return chip;
}

function ruleLabel(event) {
  const target = event.target === "all" ? "todo" : tagLabel(event.target).toLowerCase();
  const labels = {
    block_action: `Bloquea ${target}`,
    double_cost: `Coste x2 ${target}`,
    freeze_turns: "Turno congelado",
  };
  return labels[event.type] || `${event.source} (${event.remaining})`;
}

function rarityLabel(rarity) {
  return {
    common: "Comun",
    uncommon: "Inusual",
    rare: "Raro",
    legendary: "Legendario",
  }[rarity] || rarity;
}

function formatSigned(value) {
  return value > 0 ? `+${value}` : `${value}`;
}

function addLog(message) {
  const item = document.createElement("li");
  item.textContent = message;
  els.logList.prepend(item);
  while (els.logList.children.length > 4) {
    els.logList.lastElementChild.remove();
  }
}

function animateCardPlay(cardElement, impact) {
  if (!cardElement) {
    showFloatingImpact(impact);
    return;
  }

  const from = cardElement.getBoundingClientRect();
  const to = els.eventTitle.getBoundingClientRect();
  const ghost = cardElement.cloneNode(true);
  ghost.classList.add("played-card-ghost");
  ghost.style.left = `${from.left}px`;
  ghost.style.top = `${from.top}px`;
  ghost.style.width = `${from.width}px`;
  ghost.style.height = `${from.height}px`;
  ghost.style.setProperty("--fly-x", `${to.left + to.width / 2 - (from.left + from.width / 2)}px`);
  ghost.style.setProperty("--fly-y", `${to.top + to.height / 2 - (from.top + from.height / 2)}px`);
  els.fxLayer.append(ghost);
  window.setTimeout(() => ghost.remove(), 760);
  window.setTimeout(() => showFloatingImpact(impact), 220);
}

function showFloatingImpact(impact) {
  const eventRect = document.querySelector(".event-panel").getBoundingClientRect();
  const pop = document.createElement("span");
  pop.className = `impact-float ${impact.popularityImpact >= 0 ? "gain" : "loss"}`;
  pop.textContent = `Popularidad ${formatSigned(impact.popularityImpact)}`;
  pop.style.left = `${eventRect.left + eventRect.width / 2}px`;
  pop.style.top = `${eventRect.top + eventRect.height * 0.42}px`;
  els.fxLayer.append(pop);
  window.setTimeout(() => pop.remove(), 950);

  if (impact.turnModifier !== 0) {
    const turn = document.createElement("span");
    turn.className = `impact-float turn ${impact.turnModifier > 0 ? "gain" : "loss"}`;
    turn.textContent = `Turnos ${formatSigned(impact.turnModifier)}`;
    turn.style.left = `${eventRect.left + eventRect.width / 2}px`;
    turn.style.top = `${eventRect.top + eventRect.height * 0.55}px`;
    els.fxLayer.append(turn);
    window.setTimeout(() => turn.remove(), 1050);
  }

  document.querySelector(".event-panel").classList.add("event-hit");
  window.setTimeout(() => document.querySelector(".event-panel").classList.remove("event-hit"), 520);
}

function animateEventReveal(popularityImpact) {
  window.setTimeout(() => {
    showFloatingImpact({ popularityImpact, turnModifier: 0 });
  }, 120);
}

function revealEventCard() {
  const panel = document.querySelector(".event-panel");
  panel.classList.remove("event-reveal");
  void panel.offsetWidth;
  panel.classList.add("event-reveal");
  window.setTimeout(() => panel.classList.remove("event-reveal"), 1000);
}

function animateDrawCard() {
  const cards = els.handGrid.querySelectorAll(".card-button");
  const drawn = cards[cards.length - 1];
  if (!drawn) return;
  drawn.classList.add("drawn-card");
  showDrawFloat(drawn);
  window.setTimeout(() => drawn.classList.remove("drawn-card"), 1050);
}

function showDrawFloat(cardElement) {
  const rect = cardElement.getBoundingClientRect();
  const label = document.createElement("span");
  label.className = "draw-float";
  label.textContent = "Nueva carta";
  label.style.left = `${rect.left + rect.width / 2}px`;
  label.style.top = `${rect.top - 8}px`;
  els.fxLayer.append(label);
  window.setTimeout(() => label.remove(), 1000);
}

function pulsePopularity() {
  els.popularityValue.closest(".status-block").classList.add("popularity-pulse");
  window.setTimeout(() => {
    els.popularityValue.closest(".status-block").classList.remove("popularity-pulse");
  }, 650);
}

function saveRecord(victory) {
  const record = {
    victory,
    difficulty: difficultyConfig[state.difficulty].label,
    popularity: state.popularity,
    date: new Date().toISOString(),
  };
  const current = readRecord();
  const currentScore = current ? scoreRecord(current) : -Infinity;
  if (scoreRecord(record) > currentScore) {
    localStorage.setItem("crisisGobiernoBestRecord", JSON.stringify(record));
  }
  renderBestRecord();
}

function readRecord() {
  try {
    return JSON.parse(localStorage.getItem("crisisGobiernoBestRecord"));
  } catch {
    return null;
  }
}

function scoreRecord(record) {
  return (record.victory ? 100 : 0) + record.popularity;
}

function renderBestRecord() {
  const record = readRecord();
  if (!record) {
    els.bestRecord.textContent = "Sin datos";
    return;
  }
  els.bestRecord.textContent = `${record.victory ? "Victoria" : "Caida"} · ${record.difficulty} · P${formatSigned(record.popularity)}`;
}

async function shareGame() {
  const shareData = {
    title: "Crisis de Gobierno",
    text: "Prueba Crisis de Gobierno, un juego tactico de cartas politicas para movil.",
    url: window.location.href,
  };

  if (navigator.share) {
    await navigator.share(shareData);
    return;
  }

  await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
  alert("Enlace copiado al portapapeles.");
}

document.querySelectorAll("[data-screen]").forEach((button) => {
  button.addEventListener("click", () => showScreen(button.dataset.screen));
});

document.querySelectorAll("[data-difficulty]").forEach((button) => {
  button.disabled = true;
  button.addEventListener("click", () => startGame(button.dataset.difficulty));
});

document.querySelector("#share-button").addEventListener("click", () => {
  shareGame().catch(() => alert("No se pudo compartir en este navegador."));
});

document.querySelector("#quit-button").addEventListener("click", () => showScreen("home"));
document.querySelector("#restart-ingame-button").addEventListener("click", () => startGame(lastDifficulty));
document.querySelector("#restart-button").addEventListener("click", () => {
  if (els.resultDialog.open) els.resultDialog.close();
  startGame(lastDifficulty);
});

loadCards().catch((error) => {
  console.error(error);
  alert("No se pudieron cargar las cartas. Sirve la carpeta con un servidor local.");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
