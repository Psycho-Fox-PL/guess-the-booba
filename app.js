const SAVE_KEY = "vtuber-quiz-js-v2";
const IMAGE_ROOT = "./vtuber/";
const REPOSITORY_URL = "https://github.com/Psycho-Fox-PL/guess-the-booba";
const $ = (selector) => document.querySelector(selector);
const characters = Array.isArray(window.CHARACTERS) ? window.CHARACTERS : [];
let state = { deck: [], lastName: null, current: null, correct: 0, answered: 0, finished: false };

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (saved && typeof saved === "object") state = { ...state, ...saved };
  } catch {
    /* Start fresh if saved data is unreadable or storage is unavailable. */
  }
  if (!Array.isArray(state.deck)) state.deck = [];
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* The game still works without saved progress. */
  }
  $("#score").textContent = `${state.correct}/${characters.length}`;
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function imageUrl(character, file) {
  return IMAGE_ROOT + encodeURIComponent(character) + "/" + encodeURIComponent(file);
}

function drawQuestion() {
  if (state.finished) {
    renderFinished();
    return;
  }

  const names = characters.map((character) => character.name);
  state.deck = state.deck.filter((name) => names.includes(name));

  if (state.deck.length === 0) {
    if (state.answered >= characters.length) {
      finishGame();
      return;
    }

    state.deck = shuffle(names);
    if (state.deck.length > 1 && state.deck.at(-1) === state.lastName) {
      [state.deck[state.deck.length - 1], state.deck[state.deck.length - 2]] =
        [state.deck[state.deck.length - 2], state.deck[state.deck.length - 1]];
    }
  }

  const answer = state.deck.pop();
  const choices = shuffle([
    answer,
    ...shuffle(names.filter((name) => name !== answer)).slice(0, 3),
  ]);

  state.lastName = answer;
  state.current = { answer, choices, selected: null, correct: null };
  saveState();
  renderQuestion();
}

function renderQuestion() {
  if (!state.current) {
    drawQuestion();
    return;
  }

  const current = state.current;
  $("#game").hidden = false;
  $("#finished").hidden = true;
  $("#status").textContent =
    `Postać ${characters.length - state.deck.length}/${characters.length} w tej rundzie`;

  const clue = characters.find((character) => character.name === current.answer);
  $("#clue").src = imageUrl(current.answer, clue.clueFile);
  $("#clue").onerror = () => {
    $("#status").textContent =
      `Nie mogę wczytać obrazka wskazówki dla: ${current.answer}`;
  };

  const choices = $("#choices");
  choices.replaceChildren();
  for (const name of current.choices) {
    const button = document.createElement("button");
    button.textContent = name;
    button.disabled = current.selected !== null;
    button.addEventListener("click", () => answer(name));
    choices.append(button);
  }

  if (current.selected !== null) revealResult();
  else $("#result").hidden = true;
}

function answer(selected) {
  if (!state.current || state.current.selected !== null || state.finished) return;

  state.current.selected = selected;
  state.current.correct = selected === state.current.answer;
  state.answered += 1;
  if (state.current.correct) state.correct += 1;

  saveState();
  renderQuestion();
}

function revealResult() {
  const current = state.current;
  const result = $("#result");
  result.hidden = false;
  result.className = `result ${current.correct ? "good" : "bad"}`;
  $("#result-text").textContent = current.correct
    ? `Dobrze! To ${current.answer}.`
    : `Nie tym razem — poprawna odpowiedź: ${current.answer}.`;

  const full = characters.find((character) => character.name === current.answer);
  const fullImage = $("#full");
  fullImage.onload = scrollToNextButton;
  fullImage.onerror = scrollToNextButton;
  fullImage.src = imageUrl(current.answer, full.fullFile);
  if (fullImage.complete) requestAnimationFrame(scrollToNextButton);
}

function scrollToNextButton() {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  $("#next").scrollIntoView({
    behavior: reducedMotion ? "auto" : "smooth",
    block: "center",
  });
}

function finishGame() {
  state.finished = true;
  saveState();
  $("#game").hidden = true;
  $("#finished").hidden = false;
  $("#status").textContent = "Koniec rundy!";

  const percentage = characters.length
    ? Math.round((state.correct / characters.length) * 100)
    : 0;
  $("#finished-score").textContent =
    `Twój wynik: ${state.correct}/${characters.length} — ${percentage}%`;
  $("#repository-link").href = REPOSITORY_URL;
  renderLeaderboard();
}

function renderLeaderboard() {
  const list = $("#leaderboard-list");
  const empty = $("#leaderboard-empty");
  list.replaceChildren();

  const entries = Array.isArray(window.TOPKA)
    ? window.TOPKA
        .filter(
          (entry) =>
            entry &&
            typeof entry.name === "string" &&
            Number.isFinite(Number(entry.wynik)),
        )
        .sort((a, b) => Number(b.wynik) - Number(a.wynik))
        .slice(0, 20)
    : [];

  empty.hidden = entries.length > 0;
  for (const [index, entry] of entries.entries()) {
    const item = document.createElement("li");
    const label = document.createElement(entry.twitch ? "a" : "span");
    label.textContent = entry.name;

    if (entry.twitch && /^https:\/\/(www\.)?twitch\.tv\/[A-Za-z0-9_]+\/?$/i.test(entry.twitch)) {
      label.href = entry.twitch;
      label.target = "_blank";
      label.rel = "noopener noreferrer";
    } else if (entry.twitch) {
      label.textContent += " (nieprawidłowy link)";
    }

    item.value = index + 1;
    item.append(label);
    list.append(item);
  }
}

function startNewRound() {
  state = {
    deck: [],
    lastName: null,
    current: null,
    correct: 0,
    answered: 0,
    finished: false,
  };
  saveState();
  drawQuestion();
}

$("#next").addEventListener("click", drawQuestion);
$("#play-again").addEventListener("click", startNewRound);
$("#reset").addEventListener("click", () => {
  if (!confirm("Zresetować wynik i losową kolejkę w tej przeglądarce?")) return;
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* Ignore unavailable storage. */
  }
  startNewRound();
});

async function loadLeaderboard() {
  try {
    const response = await fetch("./topka.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("Nie udało się wczytać topka.json");
    const entries = await response.json();
    window.TOPKA = Array.isArray(entries) ? entries : [];
  } catch {
    // Gra nadal działa bez topki, np. przy otwarciu pliku bezpośrednio z dysku.
    window.TOPKA = [];
  }
}
async function start() {
  if (characters.length < 4) {
    $("#status").textContent =
      "Lista postaci jest pusta lub zawiera mniej niż cztery wpisy.";
    return;
  }

  await loadLeaderboard();
  loadState();
  state.deck = state.deck.filter((name) =>
    characters.some((character) => character.name === name),
  );
  if (state.current && !characters.some((character) => character.name === state.current.answer)) {
    state.current = null;
  }
  saveState();

  if (state.finished) renderFinished();
  else if (state.deck.length === 0 && state.answered >= characters.length) finishGame();
  else renderQuestion();
}

function renderFinished() {
  const percentage = characters.length
    ? Math.round((state.correct / characters.length) * 100)
    : 0;
  $("#game").hidden = true;
  $("#finished").hidden = false;
  $("#status").textContent = "Koniec rundy!";
  $("#finished-score").textContent =
    `Twój wynik: ${state.correct}/${characters.length} — ${percentage}%`;
  $("#repository-link").href = REPOSITORY_URL;
  renderLeaderboard();
}

start();






