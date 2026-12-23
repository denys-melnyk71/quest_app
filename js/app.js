(() => {
  const { QuestStorage, QuestUI } = window;
  const tg = QuestStorage.getTelegramApp();

  if (tg) {
    tg.ready();
    tg.expand();
  }

  const DAY_MS = 24 * 60 * 60 * 1000;
  const WEEK_MS = 7 * DAY_MS;

  function getDayKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getWeekKey(date = new Date()) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = copy.getDay();
    const diffToMonday = day === 0 ? -6 : 1 - day;
    copy.setDate(copy.getDate() + diffToMonday);
    return getDayKey(copy);
  }

  const defaultState = {
    points: 0,
    quests: [
      {
        id: "q_daily_1",
        type: "daily",
        title: "Випити 2 л води",
        note: "Протягом дня",
        reward: 20,
        everyDay: true,
        days: [],
        timeOfDay: "",
        deadline: null,
        completedAt: null
      },
      {
        id: "q_weekly_1",
        type: "weekly",
        title: "Генеральне прибирання",
        note: "До кінця тижня",
        reward: 120,
        everyDay: true,
        days: [],
        timeOfDay: "",
        deadline: null,
        completedAt: null
      }
    ],
    completedDaily: { dayKey: getDayKey(), items: [] },
    completedWeekly: { weekKey: getWeekKey(), items: [] },
    completedDeadline: []
  };

  let state = { ...defaultState };
  let activeTab = "day";
  let pendingDeleteId = null;

  function reconcilePeriods(now = new Date()) {
    const dayKey = getDayKey(now);
    const weekKey = getWeekKey(now);
    let changed = false;

    if (state.completedDaily.dayKey !== dayKey) {
      state.completedDaily = { dayKey, items: [] };
      changed = true;
    }

    if (state.completedWeekly.weekKey !== weekKey) {
      state.completedWeekly = { weekKey, items: [] };
      changed = true;
    }

    state.quests.forEach((q) => {
      if (!q.completedAt) return;
      const completedDate = new Date(q.completedAt);

      if (q.type === "daily" && getDayKey(completedDate) !== dayKey) {
        q.completedAt = null;
        changed = true;
      } else if (q.type === "weekly" && getWeekKey(completedDate) !== weekKey) {
        q.completedAt = null;
        changed = true;
      }
    });

    return changed;
  }

  function isDailyScheduledToday(quest, now = new Date()) {
    if (quest.everyDay) return true;
    const days = Array.isArray(quest.days) ? quest.days : [];
    return days.includes(now.getDay());
  }

  function sortByDeadlineAsc(a, b) {
    if (a.deadline && b.deadline) return a.deadline - b.deadline;
    if (a.deadline && !b.deadline) return -1;
    if (!a.deadline && b.deadline) return 1;
    return 0;
  }

  function getQuestsForTab(tab, nowMs = Date.now()) {
    const now = new Date(nowMs);
    const openQuests = state.quests.filter((q) => !q.completedAt);

    if (tab === "day") {
      const dailyToday = openQuests.filter((q) => q.type === "daily" && isDailyScheduledToday(q, now));
      const urgentDeadline = openQuests.filter(
        (q) => q.type === "deadline" && q.deadline && q.deadline - nowMs < DAY_MS
      );
      return [...dailyToday, ...urgentDeadline.sort(sortByDeadlineAsc)];
    }

    if (tab === "week") {
      const weekly = openQuests.filter((q) => q.type === "weekly");
      const soonDeadline = openQuests.filter((q) => {
        if (q.type !== "deadline" || !q.deadline) return false;
        const diff = q.deadline - nowMs;
        return diff >= DAY_MS && diff <= WEEK_MS;
      });
      return [...weekly, ...soonDeadline.sort(sortByDeadlineAsc)];
    }

    if (tab === "deadline") {
      return openQuests.filter((q) => q.type === "deadline").sort(sortByDeadlineAsc);
    }

    return [];
  }

  function getCompletedForTab(tab) {
    if (tab === "day") return state.completedDaily.items;
    if (tab === "week") return state.completedWeekly.items;
    if (tab === "deadline") return state.completedDeadline;
    return [];
  }

  function renderApp() {
    const nowMs = Date.now();
    reconcilePeriods(new Date(nowMs));

    QuestUI.els.pointsBadge.textContent = `${Number(state.points) || 0} балів`;

    if (activeTab === "manage") {
      QuestUI.renderManageTab({
        quests: state.quests.filter((q) => !q.completedAt),
        pendingDeleteId,
        nowMs
      });
      return;
    }

    if (activeTab !== "add") {
      QuestUI.renderQuestsTab({
        activeTab,
        points: state.points,
        items: getQuestsForTab(activeTab, nowMs),
        completedItems: getCompletedForTab(activeTab),
        nowMs
      });
    }
  }

  function completeQuest(id) {
    const quest = state.quests.find((q) => q.id === id);
    if (!quest || quest.completedAt) return;

    const now = new Date();
    const reward = Number(quest.reward) || 0;
    const entry = {
      id: quest.id,
      title: quest.title,
      reward,
      at: now.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })
    };

    quest.completedAt = now.toISOString();
    state.points += reward;

    if (quest.type === "daily") {
      state.completedDaily.dayKey = getDayKey(now);
      state.completedDaily.items.unshift(entry);
    } else if (quest.type === "weekly") {
      state.completedWeekly.weekKey = getWeekKey(now);
      state.completedWeekly.items.unshift(entry);
    } else {
      state.completedDeadline.unshift(entry);
      state.completedDeadline = state.completedDeadline.slice(0, 30);
    }

    if (pendingDeleteId === id) {
      pendingDeleteId = null;
    }

    QuestStorage.save(state, QuestUI.setStatus);
    renderApp();
    tg?.HapticFeedback?.notificationOccurred("success");
  }

  function deleteQuest(id) {
    state.quests = state.quests.filter((q) => q.id !== id);
    pendingDeleteId = null;
    QuestStorage.save(state, QuestUI.setStatus);
    renderApp();
    tg?.HapticFeedback?.notificationOccurred("warning");
  }

  function bindEvents() {
    QuestUI.els.tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        pendingDeleteId = null;
        QuestUI.switchTab(activeTab);
        renderApp();
      });
    });

    QuestUI.els.typeSelect.addEventListener("change", QuestUI.syncFormTypeUI);
    QuestUI.els.everyDayCheckbox.addEventListener("change", QuestUI.syncFormTypeUI);

    QuestUI.els.questsList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-quest-id]");
      if (!btn) return;
      completeQuest(btn.dataset.questId);
    });

    QuestUI.els.manageList.addEventListener("click", (e) => {
      const reqBtn = e.target.closest("[data-request-delete]");
      if (reqBtn) {
        pendingDeleteId = reqBtn.dataset.requestDelete;
        renderApp();
        return;
      }

      const confirmBtn = e.target.closest("[data-confirm-delete]");
      if (confirmBtn) {
        deleteQuest(confirmBtn.dataset.confirmDelete);
        return;
      }

      if (e.target.closest("[data-cancel-delete]")) {
        pendingDeleteId = null;
        renderApp();
      }
    });

    QuestUI.els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);

      const type = String(formData.get("type") || "daily");
      const title = String(formData.get("title") || "").trim();
      const reward = Math.max(1, parseInt(formData.get("reward"), 10) || 10);
      const note = String(formData.get("note") || "").trim();
      if (!title) return;

      const everyDay = Boolean(formData.get("everyDay"));
      const days = QuestUI.getSelectedDays();
      const timeOfDay = type === "daily" ? String(formData.get("timeOfDay") || "").trim() : "";

      const deadlineRaw = String(formData.get("deadline") || "").trim();
      const deadlineMs = deadlineRaw ? new Date(deadlineRaw).getTime() : NaN;

      if (type === "deadline" && !Number.isFinite(deadlineMs)) {
        QuestUI.setStatus("Для строкового квесту потрібно вказати дату і час");
        QuestUI.els.deadlineInput.focus();
        return;
      }

      state.quests.unshift({
        id: `q_${Date.now()}`,
        type,
        title,
        note,
        reward,
        everyDay: type === "daily" ? everyDay : true,
        days: type === "daily" && !everyDay ? days : [],
        timeOfDay,
        deadline: type === "deadline" ? deadlineMs : null,
        completedAt: null
      });

      QuestStorage.save(state, QuestUI.setStatus);
      QuestUI.resetForm();

      activeTab = type === "deadline" ? "deadline" : type === "weekly" ? "week" : "day";
      QuestUI.switchTab(activeTab);
      renderApp();
    });

    QuestUI.els.weekdaysPicker.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-day]");
      if (!btn) return;
      QuestUI.toggleDayButton(btn);
    });
  }

  QuestUI.syncFormTypeUI();
  bindEvents();

  QuestStorage.load(defaultState, (loadedState, statusMessage) => {
    state = loadedState;
    const changed = reconcilePeriods();
    if (changed) {
      QuestStorage.save(state, QuestUI.setStatus);
    }
    QuestUI.switchTab(activeTab)
    renderApp();
    QuestUI.setStatus(statusMessage);
  });
})();