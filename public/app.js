"use strict";

const byId = (id) => document.getElementById(id);
const text = (id, value) => { byId(id).textContent = value; };
const numberLabel = (number) => String(number).padStart(3, "0");
const allIds = QUESTIONS.map(({ id }) => id);
const sections = new Map();
for (const question of QUESTIONS) {
  if (!sections.has(question.section)) sections.set(question.section, []);
  sections.get(question.section).push(question.id);
}
const storageKey = "fairtrade-quiz-2026-v1";
const defaultSession = () => ({ mode: "all", ids: allIds, index: 0, selection: null, checked: false });
let state = { answers: {}, saved: [], session: defaultSession() };

try {
  const savedState = JSON.parse(localStorage.getItem(storageKey));
  if (savedState?.session && Array.isArray(savedState.session.ids) &&
      savedState.answers && Array.isArray(savedState.saved)) {
    state = savedState;
  }
} catch {
  byId("storage-warning").hidden = false;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    byId("storage-warning").hidden = false;
  }
}

function counts() {
  const answered = Object.keys(state.answers);
  const wrong = answered.filter((id) => state.answers[id] !== QUESTIONS[Number(id) - 1].answer);
  return { answered, wrong, correct: answered.length - wrong.length };
}

function renderProgress() {
  const { answered, wrong, correct } = counts();
  const done = answered.length;
  text("completed", done);
  text("wrong-count", wrong.length);
  text("saved-count", state.saved.length);
  text("accuracy", done ? `${Math.round(correct / done * 100)}%` : "–");
  text("progress-caption", `풀이 완료 ${(done / allIds.length * 100).toFixed(done > 0 && done < 9 ? 1 : 0)}%`);
  byId("progress").value = done;
}

function currentQuestion() {
  const { ids, index } = state.session;
  return QUESTIONS[ids[index] - 1];
}

function renderCard() {
  const { mode, ids, index, selection, checked } = state.session;
  const question = currentQuestion();
  byId("mode").value = mode;
  byId("card").hidden = !question;
  byId("controls").hidden = !question;
  byId("empty").hidden = Boolean(question);

  if (!question) {
    text("empty-title", ids.length ? "학습을 마쳤습니다" : "풀 문제가 없습니다");
    text("empty-text", ids.length ? `이 범위의 ${ids.length}개 카드를 끝까지 봤습니다.` : "다른 학습 범위를 선택할 수 있습니다.");
    return;
  }

  text("number", `Q${numberLabel(question.id)}`);
  text("section", question.section);
  text("question", question.question);
  byId("bookmark").setAttribute("aria-pressed", state.saved.includes(question.id));
  byId("previous").disabled = index === 0;
  byId("check").disabled = selection === null;
  text("check", checked ? (index === ids.length - 1 ? "학습 마치기" : "다음 문제 →") : "정답 확인");
  byId("next").hidden = checked;
  byId("controls").classList.toggle("checked", checked);

  const buttons = question.choices.map((choice, index) => {
    const button = document.createElement("button");
    const marker = document.createElement("span");
    const label = document.createElement("span");
    button.type = "button";
    button.className = "choice";
    button.dataset.choice = index;
    button.setAttribute("aria-pressed", selection === index);
    button.disabled = checked;
    marker.className = "choice-mark";
    marker.textContent = index + 1;
    label.textContent = choice;
    if (checked && index === question.answer) button.dataset.grade = "correct";
    if (checked && index === selection && index !== question.answer) button.dataset.grade = "wrong";
    button.append(marker, label);
    return button;
  });
  byId("choices").replaceChildren(...buttons);

  byId("result").hidden = !checked;
  if (checked) {
    const correct = selection === question.answer;
    byId("result").dataset.grade = correct ? "correct" : "wrong";
    text("result-heading", correct ? `정답입니다 · ${question.answer + 1}번` : `오답입니다 · 정답은 ${question.answer + 1}번`);
    text("explanation", question.explanation);
    text("source-page", `교재 ${question.page}쪽 · ${numberLabel(question.id)}번`);
  }
}

function show(screen, focus = true) {
  for (const name of ["study", "topics", "review"]) byId(name).hidden = screen !== name;
  for (const button of document.querySelectorAll("nav button")) {
    if (button.dataset.screen === screen) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  if (screen === "study") renderCard();
  if (screen === "topics") renderTopics();
  if (screen === "review") renderReview();
  renderProgress();
  if (focus) {
    const target = screen === "study" ? (currentQuestion() ? "question" : "empty-title") : `${screen}-title`;
    byId(target).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function shuffle(ids) {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function start(mode, ids, index = 0) {
  state.session = { mode, ids, index, selection: null, checked: false };
  save();
  show("study");
}

function move(offset) {
  const session = state.session;
  session.index = Math.max(0, Math.min(session.ids.length, session.index + offset));
  session.selection = null;
  session.checked = false;
  save();
  show("study");
}

function check() {
  const session = state.session;
  if (session.checked) {
    move(1);
    return;
  }
  const question = currentQuestion();
  if (!question || session.selection === null) return;
  state.answers[question.id] = session.selection;
  session.checked = true;
  save();
  renderCard();
  renderProgress();
  byId("result-heading").focus();
  byId("result").scrollIntoView({ block: "nearest" });
}

function renderTopics() {
  if (!byId("topics-list").childElementCount) {
    const groups = [
      ["하도급법 · 원사업자의 의무", 1, 256],
      ["하도급법 · 원사업자의 금지행위", 257, 600],
      ["하도급법 · 보충", 601, 659],
      ["건설산업기본법", 660, 759],
      ["의결례 및 기타", 760, 900],
    ];
    for (const [name, from, to] of groups) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      details.className = "topic-group";
      details.open = from === 1 || from === 660 || from === 760;
      summary.textContent = name;
      details.append(summary);
      for (const [section, ids] of sections) {
        const first = ids[0];
        if (first < from || first > to) continue;
        const button = document.createElement("button");
        const title = document.createElement("span");
        const range = document.createElement("small");
        button.type = "button";
        button.dataset.section = section;
        title.textContent = section;
        range.textContent = `${numberLabel(first)}–${numberLabel(ids.at(-1))}`;
        button.append(title, range);
        details.append(button);
      }
      byId("topics-list").append(details);
    }
  }
}

function renderReview() {
  const wrong = counts().wrong.map(Number);
  const saved = [...state.saved].sort((a, b) => a - b);
  const lists = [
    ["wrong", "오답 복습", wrong, "최근 풀이에서 틀린 문제를 다시 풉니다.", "아직 틀린 문제가 없습니다."],
    ["saved", "북마크", saved, "저장해 둔 문제만 다시 풉니다.", "문제 카드의 북마크 아이콘을 눌러 저장하세요."],
  ];
  byId("review-list").replaceChildren(...lists.map(([mode, name, ids, description, empty]) => {
    const item = document.createElement("div");
    const title = document.createElement("h3");
    const detail = document.createElement("p");
    item.className = "review-item";
    title.textContent = `${name} · ${ids.length}문항`;
    detail.textContent = ids.length ? description : empty;
    item.append(title, detail);
    if (ids.length) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "primary";
      button.textContent = `${name} 시작`;
      button.addEventListener("click", () => start(mode, ids));
      item.append(button);
    }
    return item;
  }));
}

document.querySelector("nav").addEventListener("click", (event) => {
  const screen = event.target.closest("[data-screen]")?.dataset.screen;
  if (screen) show(screen);
});

byId("mode").addEventListener("change", (event) => {
  const mode = event.target.value;
  if (mode === "all") start(mode, allIds);
  if (mode === "random") start(mode, shuffle(allIds));
  if (mode === "new") start(mode, allIds.filter((id) => !(id in state.answers)));
});

byId("topics-list").addEventListener("click", (event) => {
  const section = event.target.closest("[data-section]")?.dataset.section;
  if (section) start("topic", sections.get(section));
});

byId("choices").addEventListener("click", (event) => {
  const choice = event.target.closest("[data-choice]");
  if (!choice) return;
  state.session.selection = Number(choice.dataset.choice);
  for (const button of byId("choices").children) button.setAttribute("aria-pressed", button === choice);
  byId("check").disabled = false;
  save();
});

byId("bookmark").addEventListener("click", () => {
  const { id } = currentQuestion();
  const isSaved = state.saved.includes(id);
  state.saved = isSaved ? state.saved.filter((saved) => saved !== id) : [...state.saved, id];
  byId("bookmark").setAttribute("aria-pressed", !isSaved);
  save();
  renderProgress();
});

byId("check").addEventListener("click", check);
byId("next").addEventListener("click", () => move(1));
byId("previous").addEventListener("click", () => move(-1));
document.querySelector("[data-action='continue']").addEventListener("click", () => start("all", allIds));

byId("jump").addEventListener("click", () => {
  byId("jump-number").value = currentQuestion()?.id ?? "";
  byId("jump-dialog").showModal();
  byId("jump-number").select();
});
byId("close-jump").addEventListener("click", () => byId("jump-dialog").close());
byId("jump-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const number = byId("jump-number").valueAsNumber;
  byId("jump-dialog").close();
  start("all", allIds, number - 1);
});

show("study", false);
if ("serviceWorker" in navigator && window.isSecureContext) {
  navigator.serviceWorker.register("./sw.js").catch((error) => console.warn(error));
}
