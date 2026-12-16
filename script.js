(() => {
  "use strict";

  const rawQuestions = Array.isArray(window.QUIZ_QUESTIONS) ? window.QUIZ_QUESTIONS : [];
  const LETTERS = ["A", "B", "C", "D"];
  const NUMBER_KEYS = ["1", "2", "3", "4"];
  const RU_LETTER_KEYS = { "Ф": "A", "И": "B", "С": "C", "В": "D" };
  const STORAGE_KEY = "blender-quiz-best-v1";

  const TOPIC_COLORS = {
    "Меши и Edit Mode": "#ff9b42",
    "Интерфейс и навигация": "#62a8ff",
    "Модификаторы": "#b58cff",
    "Материалы и текстуры": "#ff6fa5",
    "Свет и рендер": "#ffd166",
    "Анимация и физика": "#46d39a",
    "Текст, кривые и файлы": "#4fd6e3",
    "Скульптинг и риггинг": "#ff7b6b",
    "Горячие клавиши": "#a6e35c"
  };

  const $ = (id) => document.getElementById(id);

  const startScreen = $("start-screen");
  const quizScreen = $("quiz-screen");
  const resultScreen = $("result-screen");

  const startBtn = $("start-btn");
  const loadError = $("load-error");
  const bestChip = $("best-chip");
  const bestScoreEl = $("best-score");

  const questionCounter = $("question-counter");
  const topicBadge = $("topic-badge");
  const progressTrack = $("progress-track");
  const progressBar = $("progress-bar");
  const questionText = $("question-text");
  const optionsEl = $("options");
  const feedbackEl = $("feedback");
  const nextBtn = $("next-btn");

  const scoreRing = $("score-ring");
  const scorePercent = $("score-percent");
  const resultHeading = $("result-heading");
  const scoreSummary = $("score-summary");
  const correctCount = $("correct-count");
  const wrongCount = $("wrong-count");
  const totalCount = $("total-count");
  const reviewSection = $("review-section");
  const reviewTitle = $("review-title");
  const reviewList = $("review-list");
  const perfectBlock = $("perfect-block");
  const restartBtn = $("restart-btn");

  const prefersReducedMotion = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const isValidQuestion = (q) =>
    q &&
    typeof q.question === "string" &&
    q.question.trim().length > 0 &&
    Array.isArray(q.options) &&
    q.options.length === 4 &&
    q.options.every((option) => typeof option === "string" && option.trim().length > 0) &&
    Number.isInteger(q.correct) &&
    q.correct >= 0 &&
    q.correct < 4;

  const allQuestions = rawQuestions.filter(isValidQuestion);

  let quiz = [];
  let currentIndex = 0;
  let score = 0;
  let selectedKey = null;
  let answered = false;
  let answers = [];

  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function prepareQuiz() {
    return shuffle(allQuestions).map((question) => {
      const options = shuffle(
        question.options.map((text, index) => ({
          text,
          isCorrect: index === question.correct
        }))
      ).map((option, index) => ({
        ...option,
        key: LETTERS[index]
      }));

      return {
        ...question,
        options,
        correctKey: LETTERS[options.findIndex((option) => option.isCorrect)]
      };
    });
  }

  function setButtonLabel(button, text, icon) {
    button.replaceChildren();
    button.append(document.createTextNode(text));
    const iconEl = document.createElement("span");
    iconEl.className = "btn-icon";
    iconEl.setAttribute("aria-hidden", "true");
    iconEl.textContent = icon;
    button.append(iconEl);
  }

  function scrollToTop() {
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion.matches ? "auto" : "smooth"
    });
  }

  function focusElement(element) {
    if (!element) return;
    try {
      element.focus({ preventScroll: true });
    } catch (error) {
      element.focus();
    }
  }

  function readBest() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Number.isFinite(parsed.percent) && parsed.percent > 0 ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function renderBestChip(best = readBest()) {
    if (!best) {
      bestChip.classList.add("hidden");
      return;
    }
    bestScoreEl.textContent = `${best.percent}%`;
    bestChip.classList.remove("hidden");
  }

  function saveBest(percent) {
    const previous = readBest();
    if (percent > 0 && (!previous || percent > previous.percent)) {
      const next = { percent, date: new Date().toISOString() };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (error) {
        // localStorage может быть недоступен, например в приватном режиме.
      }
      renderBestChip(next);
      return next;
    }
    return previous;
  }

  function startQuiz() {
    if (!allQuestions.length) {
      startBtn.disabled = true;
      loadError.classList.remove("hidden");
      return;
    }

    quiz = prepareQuiz();
    currentIndex = 0;
    score = 0;
    selectedKey = null;
    answered = false;
    answers = [];

    startScreen.classList.add("hidden");
    resultScreen.classList.add("hidden");
    quizScreen.classList.remove("hidden");

    renderQuestion();
    scrollToTop();
    focusElement(questionText);
  }

  function renderQuestion() {
    const q = quiz[currentIndex];
    selectedKey = null;
    answered = false;

    questionCounter.textContent = `Вопрос ${currentIndex + 1} из ${quiz.length}`;
    topicBadge.textContent = q.topic || "Blender";
    topicBadge.style.setProperty("--topic-color", TOPIC_COLORS[q.topic] || "var(--accent)");

    const progress = ((currentIndex + 1) / quiz.length) * 100;
    progressBar.style.width = `${progress}%`;
    progressTrack.setAttribute("aria-valuemax", String(quiz.length));
    progressTrack.setAttribute("aria-valuenow", String(currentIndex + 1));
    progressTrack.setAttribute("aria-valuetext", `Вопрос ${currentIndex + 1} из ${quiz.length}`);

    questionText.textContent = q.question;

    optionsEl.replaceChildren();
    feedbackEl.className = "feedback hidden";
    feedbackEl.replaceChildren();

    q.options.forEach((option) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "option";
      button.dataset.key = option.key;
      button.setAttribute("aria-pressed", "false");

      const letter = document.createElement("span");
      letter.className = "option-letter";
      letter.textContent = option.key;
      letter.setAttribute("aria-hidden", "true");

      const text = document.createElement("span");
      text.className = "option-text";
      text.textContent = option.text;

      const mark = document.createElement("span");
      mark.className = "option-mark";
      mark.setAttribute("aria-hidden", "true");

      button.append(letter, text, mark);
      button.addEventListener("click", () => selectOption(option.key));
      optionsEl.append(button);
    });

    nextBtn.disabled = true;
    setButtonLabel(nextBtn, "Проверить ответ", "→");
  }

  function selectOption(key) {
    if (answered) return;
    const option = quiz[currentIndex].options.find((item) => item.key === key);
    if (!option) return;

    selectedKey = key;
    optionsEl.querySelectorAll(".option").forEach((button) => {
      const isSelected = button.dataset.key === key;
      button.classList.toggle("selected", isSelected);
      button.setAttribute("aria-pressed", String(isSelected));
    });
    nextBtn.disabled = false;
  }

  function checkAnswer() {
    if (answered || !selectedKey) return;
    answered = true;

    const q = quiz[currentIndex];
    const isCorrect = selectedKey === q.correctKey;
    if (isCorrect) score += 1;

    const selectedOption = q.options.find((option) => option.key === selectedKey);
    const correctOption = q.options.find((option) => option.key === q.correctKey);

    answers.push({
      number: currentIndex + 1,
      topic: q.topic,
      question: q.question,
      explanation: q.explanation,
      selectedKey,
      selectedText: selectedOption.text,
      correctKey: q.correctKey,
      correctText: correctOption.text,
      isCorrect
    });

    optionsEl.querySelectorAll(".option").forEach((button) => {
      const key = button.dataset.key;
      button.disabled = true;
      button.classList.remove("selected");
      button.setAttribute("aria-pressed", "false");

      if (key === q.correctKey) {
        button.classList.add("correct");
        const mark = button.querySelector(".option-mark");
        if (mark) mark.textContent = "✓";
      } else if (key === selectedKey) {
        button.classList.add("incorrect");
        const mark = button.querySelector(".option-mark");
        if (mark) mark.textContent = "✕";
      }
    });

    feedbackEl.className = `feedback ${isCorrect ? "good" : "bad"}`;
    feedbackEl.replaceChildren();

    const heading = document.createElement("strong");
    heading.textContent = isCorrect
      ? "Верно!"
      : `Не совсем. Правильный ответ: ${q.correctKey}`;

    const answerLine = document.createElement("p");
    answerLine.className = "feedback-answer";

    const answerTag = document.createElement("span");
    answerTag.className = "feedback-tag";
    answerTag.textContent = isCorrect ? "Твой ответ" : "Правильный ответ";

    const answerText = document.createElement("span");
    answerText.textContent = `${q.correctKey} — ${correctOption.text}`;

    answerLine.append(answerTag, answerText);

    const explanation = document.createElement("p");
    explanation.className = "feedback-explanation";
    explanation.textContent = q.explanation || "";

    feedbackEl.append(heading, answerLine, explanation);

    const isLast = currentIndex === quiz.length - 1;
    setButtonLabel(nextBtn, isLast ? "Посмотреть результат" : "Следующий вопрос", "→");
    nextBtn.disabled = false;
    focusElement(nextBtn);
  }

  function nextQuestion() {
    if (!answered) {
      checkAnswer();
      return;
    }

    if (currentIndex < quiz.length - 1) {
      currentIndex += 1;
      renderQuestion();
      scrollToTop();
      focusElement(questionText);
    } else {
      showResults();
    }
  }

  function renderReview(wrongAnswers, total) {
    reviewList.replaceChildren();

    if (!wrongAnswers.length) {
      reviewSection.classList.add("hidden");
      perfectBlock.classList.remove("hidden");
      const perfectText = perfectBlock.querySelector("span:last-child");
      if (perfectText) {
        perfectText.textContent = `Ошибок нет — все ${total} ответов верные. Отличная подготовка к сессии!`;
      }
      return;
    }

    perfectBlock.classList.add("hidden");
    reviewSection.classList.remove("hidden");
    reviewTitle.textContent = `Разбор ошибок · ${wrongAnswers.length}`;

    wrongAnswers.forEach((answer) => {
      const item = document.createElement("details");
      item.className = "review-item";

      const summary = document.createElement("summary");

      const number = document.createElement("span");
      number.className = "review-number";
      number.textContent = String(answer.number).padStart(2, "0");

      const question = document.createElement("span");
      question.className = "review-question";
      question.textContent = answer.question;

      const chevron = document.createElement("span");
      chevron.className = "review-chevron";
      chevron.setAttribute("aria-hidden", "true");
      chevron.textContent = "▼";

      summary.append(number, question, chevron);
      item.append(summary);

      const body = document.createElement("div");
      body.className = "review-body";

      const yourAnswer = document.createElement("p");
      yourAnswer.className = "review-answer wrong";
      const yourLabel = document.createElement("span");
      yourLabel.textContent = "Твой ответ";
      yourAnswer.append(yourLabel, document.createTextNode(`${answer.selectedKey} — ${answer.selectedText}`));

      const rightAnswer = document.createElement("p");
      rightAnswer.className = "review-answer right";
      const rightLabel = document.createElement("span");
      rightLabel.textContent = "Правильный ответ";
      rightAnswer.append(rightLabel, document.createTextNode(`${answer.correctKey} — ${answer.correctText}`));

      body.append(yourAnswer, rightAnswer);

      if (answer.explanation) {
        const explanation = document.createElement("p");
        explanation.className = "review-explanation";
        explanation.textContent = answer.explanation;
        body.append(explanation);
      }

      item.append(body);
      reviewList.append(item);
    });
  }

  function showResults() {
    quizScreen.classList.add("hidden");
    resultScreen.classList.remove("hidden");

    const total = quiz.length;
    const percent = total ? Math.round((score / total) * 100) : 0;
    const wrong = total - score;
    const band = percent >= 90 ? "great" : percent >= 70 ? "good" : percent >= 50 ? "mid" : "low";

    resultScreen.dataset.band = band;
    scoreRing.style.setProperty("--score", String(percent));
    scorePercent.textContent = `${percent}%`;
    correctCount.textContent = String(score);
    wrongCount.textContent = String(wrong);
    totalCount.textContent = String(total);

    let heading = "Стоит повторить материал";
    let summary = `Ты правильно ответила на ${score} из ${total} вопросов. Загляни в разбор ошибок ниже и попробуй ещё раз.`;

    if (percent === 100) {
      heading = "Идеальный результат!";
      summary = `Все ${total} ответов верные. Можно смело идти на сессию!`;
    } else if (percent >= 90) {
      heading = "Превосходный результат!";
      summary = `Ты правильно ответила на ${score} из ${total} вопросов. До идеала рукой подать!`;
    } else if (percent >= 70) {
      heading = "Хорошая работа!";
      summary = `Ты правильно ответила на ${score} из ${total} вопросов. Ещё немного повторения — и будет отлично!`;
    } else if (percent >= 50) {
      heading = "База уже есть!";
      summary = `Ты правильно ответила на ${score} из ${total} вопросов. Разбери ошибки ниже — и результат заметно подрастёт.`;
    }

    const previousBest = readBest();
    const isNewBest = percent >= 50 && (!previousBest || percent > previousBest.percent);
    saveBest(percent);

    if (isNewBest) summary += " Это твой новый лучший результат!";

    resultHeading.textContent = heading;
    scoreSummary.textContent = summary;

    renderReview(
      answers.filter((answer) => !answer.isCorrect),
      total
    );

    scrollToTop();
    focusElement(resultHeading);
  }

  startBtn.addEventListener("click", startQuiz);
  nextBtn.addEventListener("click", nextQuestion);
  restartBtn.addEventListener("click", startQuiz);

  document.addEventListener("keydown", (event) => {
    if (quizScreen.classList.contains("hidden")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const target = event.target;
    const tagName = target && target.tagName ? target.tagName.toUpperCase() : "";
    if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") return;

    if (event.key === "Enter") {
      if (!answered) {
        if (selectedKey) {
          event.preventDefault();
          checkAnswer();
        }
      } else {
        event.preventDefault();
        nextQuestion();
      }
      return;
    }

    if (!answered) {
      const key = event.key.length === 1 ? event.key.toUpperCase() : "";
      let optionIndex = LETTERS.indexOf(key);
      if (optionIndex === -1 && RU_LETTER_KEYS[key]) {
        optionIndex = LETTERS.indexOf(RU_LETTER_KEYS[key]);
      }
      if (optionIndex === -1) {
        optionIndex = NUMBER_KEYS.indexOf(event.key);
      }
      if (optionIndex !== -1) {
        event.preventDefault();
        selectOption(LETTERS[optionIndex]);
      }
    }
  });

  renderBestChip();

  if (!allQuestions.length) {
    startBtn.disabled = true;
    loadError.classList.remove("hidden");
  } else if (allQuestions.length !== rawQuestions.length) {
    console.warn("Некоторые вопросы не загрузились из-за ошибок в данных.");
  }
})();
