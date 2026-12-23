(() => {
  const { QuestStorage, QuestUI } = window;
  const tg = QuestStorage.getTelegramApp();

  if (tg) {
    tg.ready();
    tg.expand();
  }

  const defaultState = {
    points: 0,
    quests: [
      { id: "q1", title: "Випити 2 л води", note: "Протягом дня", reward: 20 },
      { id: "q2", title: "Почитати 15 сторінок", note: "Книга, не соцмережі", reward: 35 }
    ],
    history: []
  };

  let state = { ...defaultState };

  function completeQuest(id) {
    const idx = state.quests.findIndex((q) => q.id === id);
    if (idx === -1) return;

    const [quest] = state.quests.splice(idx, 1);
    const reward = Number(quest.reward) || 0;

    state.points += reward;
    state.history.unshift({
      title: quest.title,
      reward,
      at: new Date().toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" })
    });
    state.history = state.history.slice(0, 10);

    QuestStorage.save(state, QuestUI.setStatus);
    QuestUI.render(state);
    tg?.HapticFeedback?.notificationOccurred("success");
  }

  function bindEvents() {
    QuestUI.els.tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => QuestUI.switchTab(btn.dataset.tab));
    });

    QuestUI.els.questsList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-quest-id]");
      if (!btn) return;
      completeQuest(btn.dataset.questId);
    });

    QuestUI.els.form.addEventListener("submit", (e) => {
      e.preventDefault();
      const formData = new FormData(e.currentTarget);
      const title = String(formData.get("title") || "").trim();
      const reward = Math.max(1, parseInt(formData.get("reward"), 10) || 10);
      const note = String(formData.get("note") || "").trim();
      if (!title) return;

      state.quests.unshift({
        id: `q_${Date.now()}`,
        title,
        note,
        reward
      });

      QuestStorage.save(state, QuestUI.setStatus);
      QuestUI.render(state);
      QuestUI.resetForm();
      QuestUI.switchTab("view");
    });
  }

  bindEvents();
  QuestStorage.load(defaultState, (loadedState, statusMessage) => {
    state = loadedState;
    QuestUI.render(state);
    QuestUI.setStatus(statusMessage);
  });
})();