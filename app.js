(() => {
  "use strict";

  const STORAGE_KEY = "zhixu-ai-notes-v1";
  const totalTopics = courseData.modules.reduce((sum, module) => sum + module.topics.length, 0);

  const defaultState = {
    theme: window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
    mastered: [],
    planDone: [],
    bestScore: null,
    customNotes: [],
    flashcardMarks: {},
    currentFlashcard: 0,
    openModules: ["foundations"],
    search: "",
    filter: "all"
  };

  const state = loadState();
  const pageLabels = {
    dashboard: "学习概览",
    notes: "课堂笔记",
    review: "记忆闪卡",
    quiz: "课堂测验",
    roadmap: "知识地图"
  };

  let quizSession = {
    index: 0,
    answers: [],
    showResult: false
  };
  let toastTimer = null;

  const elements = {
    sidebar: document.getElementById("sidebar"),
    sidebarScrim: document.getElementById("sidebar-scrim"),
    menuButton: document.getElementById("menu-button"),
    sidebarClose: document.getElementById("sidebar-close"),
    pageLabel: document.getElementById("page-label"),
    globalSearch: document.getElementById("global-search"),
    globalSearchForm: document.getElementById("global-search-form"),
    notesSearch: document.getElementById("notes-search"),
    themeToggle: document.getElementById("theme-toggle"),
    moduleGrid: document.getElementById("module-overview-grid"),
    notesModules: document.getElementById("notes-modules"),
    notesCount: document.getElementById("notes-result-count"),
    navNotesCount: document.getElementById("nav-notes-count"),
    learningPlan: document.getElementById("learning-plan-list"),
    planCount: document.getElementById("plan-count"),
    planProgress: document.getElementById("plan-progress"),
    sidebarProgressBar: document.getElementById("sidebar-progress-bar"),
    sidebarProgressValue: document.getElementById("sidebar-progress-value"),
    statTopics: document.getElementById("stat-topics"),
    statMastered: document.getElementById("stat-mastered"),
    statMasteredNote: document.getElementById("stat-mastered-note"),
    statQuiz: document.getElementById("stat-quiz"),
    bestScore: document.getElementById("best-score"),
    flashcard: document.getElementById("flashcard"),
    flashcardIndex: document.getElementById("flashcard-index"),
    flashcardTotal: document.getElementById("flashcard-total"),
    flashcardChapter: document.getElementById("flashcard-chapter"),
    flashcardTag: document.getElementById("flashcard-tag"),
    flashcardQuestion: document.getElementById("flashcard-question"),
    flashcardAnswer: document.getElementById("flashcard-answer"),
    reviewRadial: document.getElementById("review-radial"),
    reviewDoneCount: document.getElementById("review-done-count"),
    reviewMasteredCount: document.getElementById("review-mastered-count"),
    reviewFuzzyCount: document.getElementById("review-fuzzy-count"),
    quizArea: document.getElementById("quiz-area"),
    addNoteButton: document.getElementById("add-note-button"),
    noteDialog: document.getElementById("note-dialog"),
    noteDialogClose: document.getElementById("note-dialog-close"),
    noteCancel: document.getElementById("note-cancel"),
    noteForm: document.getElementById("note-form"),
    noteChapter: document.getElementById("note-chapter"),
    noteTitle: document.getElementById("note-title"),
    noteContent: document.getElementById("note-content"),
    customNotesSection: document.getElementById("custom-notes-section"),
    customNoteList: document.getElementById("custom-note-list"),
    expandAllButton: document.getElementById("expand-all-button"),
    toast: document.getElementById("toast"),
    printButton: document.getElementById("print-button"),
    printNotesButton: document.getElementById("print-notes-button"),
    roadmapPrintButton: document.getElementById("roadmap-print-button")
  };

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      return {
        ...defaultState,
        ...saved,
        mastered: Array.isArray(saved.mastered) ? saved.mastered : [],
        planDone: Array.isArray(saved.planDone) ? saved.planDone : [],
        customNotes: Array.isArray(saved.customNotes) ? saved.customNotes : [],
        flashcardMarks: saved.flashcardMarks && typeof saved.flashcardMarks === "object" ? saved.flashcardMarks : {},
        openModules: Array.isArray(saved.openModules) ? saved.openModules : defaultState.openModules
      };
    } catch {
      return { ...defaultState };
    }
  }

  function persistState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // The page remains usable when storage is disabled.
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function icon(name, className = "icon") {
    return `<svg class="${className}" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;
  }

  function getModule(moduleId) {
    return courseData.modules.find((module) => module.id === moduleId);
  }

  function getMasteredCount(module = null) {
    const topicIds = module ? module.topics.map((topic) => topic.id) : courseData.modules.flatMap((item) => item.topics.map((topic) => topic.id));
    return topicIds.filter((topicId) => state.mastered.includes(topicId)).length;
  }

  function showToast(message) {
    window.clearTimeout(toastTimer);
    elements.toast.textContent = message;
    elements.toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
      elements.toast.classList.remove("is-visible");
    }, 2200);
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.dataset.theme = theme;
    elements.themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
    elements.themeToggle.setAttribute("aria-label", theme === "dark" ? "切换浅色模式" : "切换深色模式");
    const metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (metaThemeColor) {
      metaThemeColor.setAttribute("content", theme === "dark" ? "#101815" : "#123b36");
    }
  }

  function openSidebar() {
    elements.sidebar.classList.add("is-open");
    elements.sidebarScrim.classList.add("is-visible");
    elements.menuButton.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
  }

  function closeSidebar() {
    elements.sidebar.classList.remove("is-open");
    elements.sidebarScrim.classList.remove("is-visible");
    elements.menuButton.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
  }

  function changeView(viewName, updateHash = true) {
    if (!pageLabels[viewName]) return;

    document.querySelectorAll("[data-view-panel]").forEach((panel) => {
      const isActive = panel.dataset.viewPanel === viewName;
      panel.hidden = !isActive;
      panel.classList.toggle("is-active", isActive);
    });

    document.querySelectorAll(".nav-item[data-view]").forEach((item) => {
      const isActive = item.dataset.view === viewName;
      item.classList.toggle("is-active", isActive);
      if (isActive) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    });

    elements.pageLabel.textContent = pageLabels[viewName];
    document.title = `${pageLabels[viewName]} · 知序 AI 课堂笔记`;
    closeSidebar();

    if (updateHash) {
      try {
        history.replaceState(null, "", `#${viewName}`);
      } catch {
        // Ignore hash failures in restricted local contexts.
      }
    }

    if (viewName === "notes") {
      applyNotesFilter();
    }

    if (viewName === "review") {
      renderFlashcard();
    }

    if (viewName === "quiz" && !elements.quizArea.hasChildNodes()) {
      renderQuiz();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderModuleOverview() {
    elements.moduleGrid.innerHTML = courseData.modules.map((module) => {
      const mastered = getMasteredCount(module);
      const total = module.topics.length;
      return `
        <a class="module-card" href="#notes" data-open-module="${module.id}" style="--module-color:${module.color}">
          <div class="module-card-top">
            <span class="module-number">${module.number}</span>
            <span class="module-progress-label">${mastered}/${total} 已掌握</span>
          </div>
          <h3>${escapeHtml(module.shortTitle)}</h3>
          <p>${escapeHtml(module.description)}</p>
          <div class="module-card-bottom">
            <div class="module-tags">
              ${module.tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}
            </div>
            <span class="module-arrow">${icon("arrow-right")}</span>
          </div>
        </a>
      `;
    }).join("");
  }

  function renderLearningPlan() {
    elements.learningPlan.innerHTML = courseData.learningPlan.map((plan, index) => {
      const done = state.planDone.includes(plan.id);
      return `
        <div class="plan-item${done ? " is-done" : ""}" data-plan-item="${plan.id}">
          <label class="plan-check">
            <input type="checkbox" data-plan-id="${plan.id}" ${done ? "checked" : ""}>
            <span>${icon("check")}</span>
            <span class="sr-only">标记“${escapeHtml(plan.title)}”为完成</span>
          </label>
          <div class="plan-item-copy">
            <strong>${escapeHtml(plan.title)}</strong>
            <small>${escapeHtml(plan.meta)}</small>
          </div>
          <button class="plan-time" type="button" data-go-view="${plan.targetView}" aria-label="前往${pageLabels[plan.targetView]}，预计 ${escapeHtml(plan.duration)}">${escapeHtml(plan.duration)}</button>
        </div>
      `;
    }).join("");
    updatePlanProgress();
  }

  function updatePlanProgress() {
    const validIds = courseData.learningPlan.map((plan) => plan.id);
    const done = state.planDone.filter((id) => validIds.includes(id)).length;
    const percent = Math.round((done / courseData.learningPlan.length) * 100);
    elements.planCount.textContent = `${done}/${courseData.learningPlan.length}`;
    elements.planProgress.setAttribute("aria-valuenow", String(percent));
    elements.planProgress.querySelector("span").style.width = `${percent}%`;
  }

  function renderNotes() {
    elements.notesModules.innerHTML = courseData.modules.map((module) => {
      const mastered = getMasteredCount(module);
      const total = module.topics.length;
      const percent = Math.round((mastered / total) * 100);
      const topicsMarkup = module.topics.map((topic) => {
        const isMastered = state.mastered.includes(topic.id);
        const searchText = [
          module.title,
          module.description,
          topic.title,
          topic.type,
          topic.summary,
          ...topic.points,
          topic.formula,
          topic.tip
        ].join(" ").toLowerCase();

        return `
          <article class="knowledge-card${isMastered ? " is-mastered" : ""}" data-topic-card="${topic.id}" data-search="${escapeHtml(searchText)}">
            <div class="knowledge-card-head">
              <span class="knowledge-type">${escapeHtml(topic.type)}</span>
              <button class="mastery-button" type="button" data-topic-id="${topic.id}" aria-pressed="${isMastered}" aria-label="${isMastered ? "取消掌握" : "标记掌握"}：${escapeHtml(topic.title)}">
                ${icon("check")}
                <span>${isMastered ? "已掌握" : "标记掌握"}</span>
              </button>
            </div>
            <h3>${escapeHtml(topic.title)}</h3>
            <p>${escapeHtml(topic.summary)}</p>
            <ul class="knowledge-points">
              ${topic.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}
            </ul>
            ${topic.formula ? `<div class="knowledge-formula">${escapeHtml(topic.formula)}</div>` : ""}
            <div class="knowledge-tip">${icon("lightbulb")}<span><strong>提示：</strong>${escapeHtml(topic.tip)}</span></div>
          </article>
        `;
      }).join("");

      const isOpen = state.openModules.includes(module.id);
      return `
        <section class="note-module" data-module-id="${module.id}" data-module-filter="${module.id}" style="--module-color:${module.color}">
          <button class="note-module-header" type="button" data-toggle-module="${module.id}" aria-expanded="${isOpen}">
            <span class="note-module-index">${module.number}</span>
            <span class="note-module-title">
              <strong>${escapeHtml(module.title)}</strong>
              <span>${escapeHtml(module.stage)} · ${total} 个知识点</span>
            </span>
            <span class="note-module-meta">
              <span>${mastered}/${total} 已掌握</span>
              <span class="note-module-progress"><span data-module-progress="${module.id}" style="width:${percent}%"></span></span>
            </span>
            <span class="note-module-chevron">${icon("chevron-down")}</span>
          </button>
          <div class="note-module-body" data-module-body="${module.id}" ${isOpen ? "" : "hidden"}>
            <div class="teacher-quote">
              <strong>课堂原话</strong>
              <span>${escapeHtml(module.teacherQuote.replace(/^老师(反复)?(强调|提醒|说|最后强调)[：:]/, ""))}</span>
            </div>
            <div class="knowledge-list">${topicsMarkup}</div>
          </div>
        </section>
      `;
    }).join("") + '<div class="empty-state" id="notes-empty" hidden>没有找到匹配的知识点，试试“A*”“过拟合”或“知识图谱”。</div>';

    elements.navNotesCount.textContent = String(totalTopics);
    elements.notesSearch.value = state.search;
    syncAccordionUI();
    applyNotesFilter();
    renderCustomNotes();
  }

  function syncAccordionUI() {
    document.querySelectorAll("[data-toggle-module]").forEach((button) => {
      const moduleId = button.dataset.toggleModule;
      const isOpen = state.openModules.includes(moduleId);
      button.setAttribute("aria-expanded", String(isOpen));
      button.closest(".note-module").classList.toggle("is-open", isOpen);
      const body = document.querySelector(`[data-module-body="${moduleId}"]`);
      if (body) body.hidden = !isOpen;
    });

    const allOpen = courseData.modules.every((module) => state.openModules.includes(module.id));
    elements.expandAllButton.textContent = allOpen ? "全部收起" : "全部展开";
  }

  function updateAccordionButton(button) {
    const moduleId = button.dataset.toggleModule;
    const isOpen = state.openModules.includes(moduleId);
    button.setAttribute("aria-expanded", String(isOpen));
    button.closest(".note-module").classList.toggle("is-open", isOpen);
    const body = document.querySelector(`[data-module-body="${moduleId}"]`);
    if (body) body.hidden = !isOpen;
    const allOpen = courseData.modules.every((module) => state.openModules.includes(module.id));
    elements.expandAllButton.textContent = allOpen ? "全部收起" : "全部展开";
  }

  function toggleModule(moduleId) {
    const index = state.openModules.indexOf(moduleId);
    if (index >= 0) {
      state.openModules.splice(index, 1);
    } else {
      state.openModules.push(moduleId);
    }
    persistState();
    const button = document.querySelector(`[data-toggle-module="${moduleId}"]`);
    if (button) updateAccordionButton(button);
  }

  function applyNotesFilter() {
    if (!elements.notesModules) return;
    const query = state.search.trim().toLowerCase();
    let visibleTotal = 0;

    document.querySelectorAll(".note-module").forEach((moduleElement) => {
      const moduleId = moduleElement.dataset.moduleId;
      const filterMatch = state.filter === "all" || state.filter === moduleId;
      let visibleInModule = 0;

      moduleElement.querySelectorAll("[data-topic-card]").forEach((card) => {
        const queryMatch = !query || card.dataset.search.includes(query);
        const visible = filterMatch && queryMatch;
        card.hidden = !visible;
        if (visible) visibleInModule += 1;
      });

      moduleElement.hidden = visibleInModule === 0;
      const body = moduleElement.querySelector(".note-module-body");
      if (visibleInModule > 0 && (query || state.filter !== "all")) {
        body.hidden = false;
      } else if (!query && state.filter === "all") {
        body.hidden = !state.openModules.includes(moduleId);
      }
      visibleTotal += visibleInModule;
    });

    const empty = document.getElementById("notes-empty");
    if (empty) empty.hidden = visibleTotal !== 0;
    elements.notesCount.textContent = `${visibleTotal} 个知识点`;
  }

  function setFilter(filter) {
    state.filter = filter;
    document.querySelectorAll("[data-filter]").forEach((button) => {
      const active = button.dataset.filter === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    applyNotesFilter();
    persistState();
  }

  function updateLearningStats() {
    const mastered = getMasteredCount();
    const percent = Math.round((mastered / totalTopics) * 100);
    elements.sidebarProgressValue.textContent = `${percent}%`;
    elements.sidebarProgressBar.setAttribute("aria-valuenow", String(percent));
    elements.sidebarProgressBar.querySelector("span").style.width = `${percent}%`;
    elements.statTopics.textContent = String(totalTopics);
    elements.statMastered.textContent = String(mastered);
    elements.statMasteredNote.textContent = mastered ? `覆盖 ${Math.round((mastered / totalTopics) * 100)}% 的课程重点` : "从第一讲开始标记";
    elements.statQuiz.textContent = state.bestScore ? `${state.bestScore}%` : "—";
    elements.bestScore.textContent = state.bestScore ? `${state.bestScore}%` : "—";
  }

  function toggleMastery(topicId) {
    const index = state.mastered.indexOf(topicId);
    let topicTitle = "";
    let isNowMastered = false;

    courseData.modules.some((module) => module.topics.some((topic) => {
      if (topic.id === topicId) {
        topicTitle = topic.title;
        return true;
      }
      return false;
    }));

    if (index >= 0) {
      state.mastered.splice(index, 1);
      showToast(`已取消“${topicTitle}”的掌握标记`);
    } else {
      state.mastered.push(topicId);
      isNowMastered = true;
      showToast(`已掌握：${topicTitle}`);
    }

    persistState();
    const masterButton = document.querySelector(`[data-topic-id="${topicId}"]`);
    const card = masterButton ? masterButton.closest(".knowledge-card") : null;
    if (masterButton && card) {
      card.classList.toggle("is-mastered", isNowMastered);
      masterButton.setAttribute("aria-pressed", String(isNowMastered));
      masterButton.querySelector("span").textContent = isNowMastered ? "已掌握" : "标记掌握";
      const topic = courseData.modules.flatMap((module) => module.topics).find((item) => item.id === topicId);
      masterButton.setAttribute("aria-label", `${isNowMastered ? "取消掌握" : "标记掌握"}：${topic ? topic.title : ""}`);
      const moduleElement = masterButton.closest(".note-module");
      const module = getModule(moduleElement.dataset.moduleId);
      const moduleMastered = getMasteredCount(module);
      moduleElement.querySelector(".note-module-meta > span").textContent = `${moduleMastered}/${module.topics.length} 已掌握`;
      moduleElement.querySelector(`[data-module-progress="${module.id}"]`).style.width = `${(moduleMastered / module.topics.length) * 100}%`;
    }

    updateLearningStats();
    renderModuleOverview();
  }

  function renderCustomNotes() {
    const notes = state.customNotes;
    elements.customNotesSection.hidden = notes.length === 0;
    elements.customNoteList.innerHTML = notes.map((note) => `
      <article class="custom-note">
        <button type="button" data-delete-note="${note.id}" aria-label="删除笔记：${escapeHtml(note.title)}">${icon("x")}</button>
        <span>${escapeHtml(note.chapterTitle)} · ${escapeHtml(note.date)}</span>
        <h3>${escapeHtml(note.title)}</h3>
        <p>${escapeHtml(note.content)}</p>
      </article>
    `).join("");
  }

  function populateChapterOptions() {
    elements.noteChapter.innerHTML = courseData.modules.map((module) => (
      `<option value="${module.id}">${escapeHtml(module.title)}</option>`
    )).join("");
  }

  function openNoteDialog() {
    elements.noteForm.reset();
    populateChapterOptions();
    if (typeof elements.noteDialog.showModal === "function") {
      elements.noteDialog.showModal();
    } else {
      elements.noteDialog.setAttribute("open", "");
    }
    window.setTimeout(() => elements.noteTitle.focus(), 0);
  }

  function closeNoteDialog() {
    if (typeof elements.noteDialog.close === "function") {
      elements.noteDialog.close();
    } else {
      elements.noteDialog.removeAttribute("open");
    }
  }

  function saveCustomNote(event) {
    event.preventDefault();
    const module = getModule(elements.noteChapter.value);
    const title = elements.noteTitle.value.trim();
    const content = elements.noteContent.value.trim();
    if (!module || !title || !content) return;

    const now = new Date();
    state.customNotes.unshift({
      id: `note-${Date.now()}`,
      chapterId: module.id,
      chapterTitle: module.title,
      title,
      content,
      date: now.toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" })
    });
    persistState();
    renderCustomNotes();
    closeNoteDialog();
    showToast("补充笔记已保存在本机");
  }

  function deleteCustomNote(noteId) {
    const note = state.customNotes.find((item) => item.id === noteId);
    if (!note) return;
    const shouldDelete = window.confirm(`确定删除笔记“${note.title}”吗？`);
    if (!shouldDelete) return;
    state.customNotes = state.customNotes.filter((item) => item.id !== noteId);
    persistState();
    renderCustomNotes();
    showToast("笔记已删除");
  }

  function renderFlashcard() {
    const cards = courseData.flashcards;
    const index = ((state.currentFlashcard % cards.length) + cards.length) % cards.length;
    const card = cards[index];
    state.currentFlashcard = index;
    elements.flashcard.classList.remove("is-flipped");
    elements.flashcardIndex.textContent = String(index + 1).padStart(2, "0");
    elements.flashcardTotal.textContent = String(cards.length);
    elements.flashcardChapter.textContent = card.chapter;
    elements.flashcardTag.textContent = card.tag;
    elements.flashcardQuestion.textContent = card.question;
    elements.flashcardAnswer.textContent = card.answer;
    updateReviewCounts();
  }

  function updateReviewCounts() {
    const marks = Object.values(state.flashcardMarks);
    const mastered = marks.filter((mark) => mark === "mastered").length;
    const fuzzy = marks.filter((mark) => mark === "fuzzy").length;
    const done = mastered + fuzzy;
    const percent = Math.round((done / courseData.flashcards.length) * 100);
    elements.reviewDoneCount.textContent = String(done);
    elements.reviewMasteredCount.textContent = String(mastered);
    elements.reviewFuzzyCount.textContent = String(fuzzy);
    elements.reviewRadial.style.setProperty("--progress", String(percent));
    elements.reviewRadial.setAttribute("aria-label", `本轮已判断 ${done} 张，共 ${courseData.flashcards.length} 张`);
  }

  function moveFlashcard(direction) {
    state.currentFlashcard = (state.currentFlashcard + direction + courseData.flashcards.length) % courseData.flashcards.length;
    persistState();
    renderFlashcard();
  }

  function markFlashcard(mark) {
    state.flashcardMarks[String(state.currentFlashcard)] = mark;
    persistState();
    updateReviewCounts();
    showToast(mark === "mastered" ? "已记为掌握，继续下一张" : "已加入需回看，继续下一张");
    moveFlashcard(1);
  }

  function renderQuiz() {
    if (quizSession.showResult) {
      renderQuizResult();
      return;
    }

    const question = courseData.quiz[quizSession.index];
    const selected = quizSession.answers[quizSession.index];
    const hasAnswered = Number.isInteger(selected);
    const progress = ((quizSession.index + 1) / courseData.quiz.length) * 100;
    const letters = ["A", "B", "C", "D"];
    elements.quizArea.setAttribute("aria-live", "polite");

    const options = question.options.map((option, index) => {
      let statusClass = "";
      let resultIcon = "";
      if (hasAnswered && index === question.correct) {
        statusClass = " is-correct";
        resultIcon = icon("check", "icon option-result-icon");
      } else if (hasAnswered && index === selected) {
        statusClass = " is-wrong";
        resultIcon = icon("x", "icon option-result-icon");
      }
      return `
        <button class="quiz-option${statusClass}" type="button" data-quiz-answer="${index}" ${hasAnswered ? "disabled" : ""}>
          <span class="option-letter">${letters[index]}</span>
          <span>${escapeHtml(option)}</span>
          ${resultIcon}
        </button>
      `;
    }).join("");

    const wasCorrect = hasAnswered && selected === question.correct;
    elements.quizArea.innerHTML = `
      <div class="quiz-progress-row">
        <span>${String(quizSession.index + 1).padStart(2, "0")} / ${String(courseData.quiz.length).padStart(2, "0")}</span>
        <div class="progress-track" role="progressbar" aria-label="测验进度" aria-valuemin="1" aria-valuemax="${courseData.quiz.length}" aria-valuenow="${quizSession.index + 1}">
          <span style="width:${progress}%"></span>
        </div>
      </div>
      <article class="quiz-card">
        <div class="quiz-card-top">
          <span>${escapeHtml(question.chapter)}</span>
          <strong>单项选择</strong>
        </div>
        <h2 class="quiz-question">${escapeHtml(question.question)}</h2>
        <div class="quiz-options">${options}</div>
        ${hasAnswered ? `
          <div class="quiz-explanation" role="status">
            ${icon("lightbulb")}
            <div>
              <strong>${wasCorrect ? "回答正确" : `正确答案是 ${letters[question.correct]}`}</strong>
              <p>${escapeHtml(question.explanation)}</p>
            </div>
          </div>
        ` : ""}
        <div class="quiz-footer">
          <span class="quiz-feedback">${hasAnswered ? (wasCorrect ? "继续保持，理解得很准确。" : "把解析对应回课堂笔记，再继续下一题。") : "选择一个答案后查看解析。"}</span>
          <button class="button button-primary" type="button" data-quiz-next ${hasAnswered ? "" : "disabled"}>
            ${quizSession.index === courseData.quiz.length - 1 ? "查看结果" : "下一题"}
            ${icon("arrow-right")}
          </button>
        </div>
      </article>
    `;
  }

  function answerQuiz(optionIndex) {
    if (Number.isInteger(quizSession.answers[quizSession.index])) return;
    quizSession.answers[quizSession.index] = optionIndex;
    renderQuiz();
  }

  function nextQuizQuestion() {
    if (!Number.isInteger(quizSession.answers[quizSession.index])) return;
    if (quizSession.index >= courseData.quiz.length - 1) {
      quizSession.showResult = true;
      renderQuizResult();
      return;
    }
    quizSession.index += 1;
    renderQuiz();
  }

  function renderQuizResult() {
    const correct = quizSession.answers.reduce((sum, answer, index) => (
      sum + (answer === courseData.quiz[index].correct ? 1 : 0)
    ), 0);
    const percent = Math.round((correct / courseData.quiz.length) * 100);
    const wrong = courseData.quiz.length - correct;
    if (!state.bestScore || percent > state.bestScore) {
      state.bestScore = percent;
      persistState();
      updateLearningStats();
    }

    const message = percent >= 84
      ? "掌握得很扎实，可以用闪卡再巩固一次。"
      : percent >= 67
        ? "基础已经建立，回看答错题对应的笔记会更稳。"
        : "先回到课堂笔记整理概念，再做一轮测验。";

    elements.quizArea.innerHTML = `
      <article class="quiz-result">
        <div class="result-mark">${percent}%</div>
        <h2>${percent >= 67 ? "这一轮完成得不错" : "还需要再梳理一下"}</h2>
        <p>${message}</p>
        <div class="result-breakdown">
          <div><strong>${correct}</strong><span>答对</span></div>
          <div><strong>${wrong}</strong><span>待回看</span></div>
          <div><strong>${state.bestScore}%</strong><span>个人最佳</span></div>
        </div>
        <div class="result-actions">
          <button class="button button-secondary" type="button" data-go-view="notes">回到课堂笔记</button>
          <button class="button button-primary" type="button" data-quiz-restart>${icon("rotate")} 再测一次</button>
        </div>
      </article>
    `;
  }

  function restartQuiz() {
    quizSession = { index: 0, answers: [], showResult: false };
    renderQuiz();
  }

  function renderRoadmap() {
    const path = document.getElementById("learning-path");
    path.innerHTML = courseData.modules.map((module) => `
      <article class="path-step" style="--module-color:${module.color}">
        <span class="path-marker">${module.number}</span>
        <h3>${escapeHtml(module.shortTitle)}</h3>
        <p>${escapeHtml(module.tags.join(" · "))}</p>
      </article>
    `).join("");
  }

  function printCurrentView() {
    window.setTimeout(() => window.print(), 80);
  }

  function initializeEvents() {
    document.addEventListener("click", (event) => {
      const navButton = event.target.closest(".nav-item[data-view]");
      if (navButton) {
        changeView(navButton.dataset.view);
        return;
      }

      const goButton = event.target.closest("[data-go-view]");
      if (goButton) {
        changeView(goButton.dataset.goView);
        return;
      }

      const viewLink = event.target.closest("[data-view-link]");
      if (viewLink) {
        event.preventDefault();
        changeView(viewLink.dataset.viewLink);
        return;
      }

      const openModuleLink = event.target.closest("[data-open-module]");
      if (openModuleLink) {
        event.preventDefault();
        const moduleId = openModuleLink.dataset.openModule;
        if (!state.openModules.includes(moduleId)) state.openModules.push(moduleId);
        persistState();
        changeView("notes");
        syncAccordionUI();
        window.setTimeout(() => {
          document.querySelector(`[data-module-id="${moduleId}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
        return;
      }

      const toggleButton = event.target.closest("[data-toggle-module]");
      if (toggleButton) {
        toggleModule(toggleButton.dataset.toggleModule);
        return;
      }

      const filterButton = event.target.closest("[data-filter]");
      if (filterButton) {
        setFilter(filterButton.dataset.filter);
        return;
      }

      const masteryButton = event.target.closest("[data-topic-id]");
      if (masteryButton) {
        toggleMastery(masteryButton.dataset.topicId);
        return;
      }

      const deleteButton = event.target.closest("[data-delete-note]");
      if (deleteButton) {
        deleteCustomNote(deleteButton.dataset.deleteNote);
        return;
      }

      const quizAnswer = event.target.closest("[data-quiz-answer]");
      if (quizAnswer) {
        answerQuiz(Number(quizAnswer.dataset.quizAnswer));
        return;
      }

      if (event.target.closest("[data-quiz-next]")) {
        nextQuizQuestion();
        return;
      }

      if (event.target.closest("[data-quiz-restart]")) {
        restartQuiz();
      }
    });

    elements.learningPlan.addEventListener("change", (event) => {
      const checkbox = event.target.closest("[data-plan-id]");
      if (!checkbox) return;
      const planId = checkbox.dataset.planId;
      const index = state.planDone.indexOf(planId);
      if (checkbox.checked && index < 0) {
        state.planDone.push(planId);
      } else if (!checkbox.checked && index >= 0) {
        state.planDone.splice(index, 1);
      }
      checkbox.closest(".plan-item").classList.toggle("is-done", checkbox.checked);
      persistState();
      updatePlanProgress();
    });

    elements.expandAllButton.addEventListener("click", () => {
      const allOpen = courseData.modules.every((module) => state.openModules.includes(module.id));
      state.openModules = allOpen ? [] : courseData.modules.map((module) => module.id);
      persistState();
      syncAccordionUI();
      if (state.search || state.filter !== "all") applyNotesFilter();
    });

    elements.notesSearch.addEventListener("input", () => {
      state.search = elements.notesSearch.value;
      applyNotesFilter();
    });

    elements.globalSearch.addEventListener("input", () => {
      state.search = elements.globalSearch.value;
      elements.notesSearch.value = state.search;
      if (state.search.trim()) changeView("notes");
      applyNotesFilter();
    });

    elements.globalSearchForm.addEventListener("submit", (event) => {
      event.preventDefault();
      state.search = elements.globalSearch.value;
      elements.notesSearch.value = state.search;
      changeView("notes");
      applyNotesFilter();
    });

    elements.themeToggle.addEventListener("click", () => {
      const nextTheme = state.theme === "dark" ? "light" : "dark";
      applyTheme(nextTheme);
      persistState();
    });

    elements.flashcard.addEventListener("click", () => {
      elements.flashcard.classList.toggle("is-flipped");
    });

    document.getElementById("flashcard-prev").addEventListener("click", () => moveFlashcard(-1));
    document.getElementById("flashcard-next").addEventListener("click", () => moveFlashcard(1));
    document.getElementById("flashcard-fuzzy").addEventListener("click", () => markFlashcard("fuzzy"));
    document.getElementById("flashcard-mastered").addEventListener("click", () => markFlashcard("mastered"));

    elements.addNoteButton.addEventListener("click", openNoteDialog);
    elements.noteDialogClose.addEventListener("click", closeNoteDialog);
    elements.noteCancel.addEventListener("click", closeNoteDialog);
    elements.noteForm.addEventListener("submit", saveCustomNote);

    elements.menuButton.addEventListener("click", openSidebar);
    elements.sidebarClose.addEventListener("click", closeSidebar);
    elements.sidebarScrim.addEventListener("click", closeSidebar);

    elements.printButton.addEventListener("click", () => {
      changeView("notes");
      printCurrentView();
    });
    elements.printNotesButton.addEventListener("click", printCurrentView);
    elements.roadmapPrintButton.addEventListener("click", printCurrentView);

    document.addEventListener("keydown", (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (window.innerWidth <= 620) {
          changeView("notes");
          window.setTimeout(() => elements.notesSearch.focus(), 80);
        } else {
          elements.globalSearch.focus();
        }
      }

      if (event.key === "Escape" && elements.sidebar.classList.contains("is-open")) {
        closeSidebar();
        elements.menuButton.focus();
      }
    });

    window.addEventListener("hashchange", () => {
      const view = window.location.hash.replace("#", "");
      if (pageLabels[view]) changeView(view, false);
    });
  }

  function initialize() {
    applyTheme(state.theme);
    renderLearningPlan();
    renderModuleOverview();
    renderNotes();
    renderFlashcard();
    renderRoadmap();
    updateLearningStats();
    setFilter(state.filter);
    initializeEvents();

    const initialView = window.location.hash.replace("#", "");
    changeView(pageLabels[initialView] ? initialView : "dashboard", false);
  }

  initialize();
})();
