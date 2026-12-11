const SAVE_KEY = "vtuber-quiz-js-v1";
const IMAGE_ROOT = "./vtuber/";
const $ = (selector) => document.querySelector(selector);
const characters = Array.isArray(window.CHARACTERS) ? window.CHARACTERS : [];
let state = { deck: [], lastName: null, current: null, correct: 0, answered: 0 };

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (saved && typeof saved === "object") state = { ...state, ...saved };
  } catch { /* Start fresh if saved data is unreadable or storage is unavailable. */ }
  if (!Array.isArray(state.deck)) state.deck = [];
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    /* The game still works without saved progress. */
  }
  $("#score").textContent = `${state.correct}/${state.answered}`;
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
  const names = characters.map((c) => c.name);
  state.deck = state.deck.filter((name) => names.includes(name));
  if (state.deck.length === 0) {
    state.deck = shuffle(names);
    if (state.deck.length > 1 && state.deck.at(-1) === state.lastName) {
      [state.deck[state.deck.length - 1], state.deck[state.deck.length - 2]] =
        [state.deck[state.deck.length - 2], state.deck[state.deck.length - 1]];
    }
  }
  const answer = state.deck.pop();
  const choices = shuffle([answer, ...shuffle(names.filter((name) => name !== answer)).slice(0, 3)]);
  state.lastName = answer;
  state.current = { answer, choices, selected: null, correct: null };
  saveState();
  renderQuestion();
}

function renderQuestion() {
  if (!state.current) return drawQuestion();
  const current = state.current;
  $("#game").hidden = false;
  $("#status").textContent =
    `Postać ${characters.length - state.deck.length}/${characters.length} w tej rundzie`;
  const clue = characters.find((c) => c.name === current.answer);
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
  if (!state.current || state.current.selected !== null) return;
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
  const full = characters.find((c) => c.name === current.answer);
  $("#full").src = imageUrl(current.answer, full.fullFile);
}

$("#next").addEventListener("click", drawQuestion);
$("#reset").addEventListener("click", () => {
  if (!confirm("Zresetować wynik i losową kolejkę w tej przeglądarce?")) return;
  try { localStorage.removeItem(SAVE_KEY); } catch { /* Ignore unavailable storage. */ }
  state = { deck: [], lastName: null, current: null, correct: 0, answered: 0 };
  saveState();
  drawQuestion();
});

function start() {
  if (characters.length < 4) {
    $("#status").textContent = "Lista postaci jest pusta lub zawiera mniej niż cztery wpisy.";
    return;
  }
  loadState();
  state.deck = state.deck.filter((name) => characters.some((c) => c.name === name));
  if (state.current && !characters.some((c) => c.name === state.current.answer)) state.current = null;
  saveState();
  renderQuestion();
}
start();


