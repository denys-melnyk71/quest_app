window.QuestUI = (() => {
  const DAY_LABELS = {
    1: "Пн",
    2: "Вт",
    3: "Ср",
    4: "Чт",
    5: "Пт",
    6: "Сб",
    0: "Нд"
  };

  const TAB_TITLES = {
    day: "Квести дня",
    week: "Квести тижня",
    deadline: "Квести з терміном",
    add: "Новий квест",
    manage: "Керування та видалення"
  };

  const els = {
    dayButtons: Array.from(document.querySelectorAll(".day-btn")),
    sectionTitle: document.getElementById("sectionTitle"),
    pointsBadge: document.getElementById("pointsBadge"),
    questsView: document.getElementById("questsView"),
    addTab: document.getElementById("addTab"),
    manageTab: document.getElementById("manageTab"),
    questsList: document.getElementById("questsList"),
    manageList: document.getElementById("manageList"),
    completedTitle: document.getElementById("completedTitle"),
    completedList: document.getElementById("completedList"),
    statusText: document.getElementById("statusText"),
    tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
    form: document.getElementById("questForm"),
    typeSelect: document.getElementById("typeSelect"),
    everyDayCheckbox: document.getElementById("everyDayCheckbox"),
    weekdaysPicker: document.getElementById("weekdaysPicker"),
    dailyOptions: document.getElementById("dailyOptions"),
    deadlineOptions: document.getElementById("deadlineOptions"),
    deadlineInput: document.getElementById("deadlineInput"),
    timeOfDayInput: document.getElementById("timeOfDayInput"),
    rewardInput: document.getElementById("rewardInput")
  };

  function escapeHtml(str) {
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  function setStatus(message) {
    els.statusText.textContent = message;
  }

  function syncFormTypeUI() {
    const type = els.typeSelect.value;
    const isDeadline = type === "deadline";

    els.dailyOptions.classList.toggle("hidden", type !== "daily");
    els.deadlineOptions.classList.toggle("hidden", !isDeadline);
    els.deadlineInput.required = isDeadline;
    els.weekdaysPicker.classList.toggle("hidden", els.everyDayCheckbox.checked);
  }

  function switchTab(tab) {
    const isAdd = tab === "add";
    const isManage = tab === "manage";

    els.sectionTitle.textContent = TAB_TITLES[tab] || "Life Quests";
    els.addTab.classList.toggle("hidden", !isAdd);
    els.manageTab.classList.toggle("hidden", !isManage);
    els.questsView.classList.toggle("hidden", isAdd || isManage);

    els.tabButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
  }

  function formatDeadlineMeta(deadlineMs, nowMs) {
    if (!deadlineMs) {
      return { text: "Без терміну", className: "badge" };
    }

    const diffMs = deadlineMs - nowMs;
    const dateStr = new Date(deadlineMs).toLocaleString("uk-UA", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });

    if (diffMs < 0) {
      return { text: `Прострочено (${dateStr})`, className: "badge overdue" };
    }

    const hours = Math.floor(diffMs / 3600000);
    if (hours < 24) {
      return { text: `Залишилось ${hours} год (${dateStr})`, className: "badge urgent" };
    }

    const days = Math.ceil(diffMs / 86400000);
    return { text: `Залишилось ${days} дн. (${dateStr})`, className: "badge" };
  }

  function formatDaysList(days) {
    const order = [1, 2, 3, 4, 5, 6, 0];
    const set = new Set((Array.isArray(days) ? days : []).map(Number));
    const labels = order.filter((d) => set.has(d)).map((d) => DAY_LABELS[d]);
    return labels.length ? labels.join(", ") : "Дні не обрано";
  }

  const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];

  function getSortedDayLabels(days) {
    const set = new Set((Array.isArray(days) ? days : []).map(Number));
    return DAY_ORDER.filter((d) => set.has(d)).map((d) => DAY_LABELS[d]);
  }

  function renderBadges(q, nowMs) {
    const badges = [];

    if (q.type === "daily") {
      if (q.everyDay) {
        badges.push(`<span class="badge">Щоденний</span>`);
      } else {
        const dayLabels = getSortedDayLabels(q.days);
        if (dayLabels.length) {
          dayLabels.forEach((label) => {
            badges.push(`<span class="badge badge-day">${escapeHtml(label)}</span>`);
          });
        } else {
          badges.push(`<span class="badge">Дні не обрано</span>`);
        }
      }

      if (q.timeOfDay) {
        badges.push(`<span class="badge">Час: ${escapeHtml(q.timeOfDay)}</span>`);
      }
    } else if (q.type === "weekly") {
      badges.push(`<span class="badge">Щотижневий</span>`);
    } else {
      const meta = formatDeadlineMeta(q.deadline, nowMs);
      badges.push(`<span class="${meta.className}">${escapeHtml(meta.text)}</span>`);
    }

    return badges.join("");
  }

  function renderQuestsTab({ activeTab, points, items, completedItems, nowMs }) {
    els.pointsBadge.textContent = `${Number(points) || 0} балів`;

    const titles = {
      day: "Виконані сьогодні",
      week: "Виконані цього тижня",
      deadline: "Виконані з терміном"
    };
    els.completedTitle.textContent = titles[activeTab] || "Виконані";

    if (!items.length) {
      els.questsList.innerHTML =
        `<div class="empty">У цьому розділі поки немає активних квестів.</div>`;
    } else {
      els.questsList.innerHTML = items
        .map(
          (q) => `
            <div class="card">
              <div class="quest-top">
                <div>
                  <div class="quest-title">${escapeHtml(q.title)}</div>
                  <div class="quest-meta">${renderBadges(q, nowMs)}</div>
                  ${q.note ? `<div class="quest-note">${escapeHtml(q.note)}</div>` : ""}
                </div>
                <div class="reward">+${Number(q.reward)} балів</div>
              </div>
              <button class="complete-btn" type="button" data-quest-id="${escapeHtml(q.id)}">
                Виконати
              </button>
            </div>
          `
        )
        .join("");
    }

    if (!completedItems.length) {
      els.completedList.innerHTML =
        `<div class="history-item"><span>Поки порожньо</span><span>—</span></div>`;
    } else {
      els.completedList.innerHTML = completedItems
        .map(
          (item) => `
            <div class="history-item">
              <span>${escapeHtml(item.title)} (${escapeHtml(item.at)})</span>
              <span>+${Number(item.reward)}</span>
            </div>
          `
        )
        .join("");
    }
  }

  function renderManageTab({ quests, pendingDeleteId, nowMs }) {
    if (!quests.length) {
      els.manageList.innerHTML = `<div class="quest-meta">${renderBadges(q, nowMs)}</div>`;
      return;
    }

    els.manageList.innerHTML = quests
      .map((q) => {
        const isConfirming = pendingDeleteId === q.id;
        const actionsHtml = isConfirming
          ? `
            <div class="manage-actions">
              <button class="confirm-btn" type="button" data-confirm-delete="${escapeHtml(q.id)}">
                Підтвердити видалення
              </button>
              <button class="cancel-btn" type="button" data-cancel-delete="1">
                Скасувати
              </button>
            </div>
          `
          : `
            <div class="manage-actions">
              <button class="delete-btn" type="button" data-request-delete="${escapeHtml(q.id)}">
                Видалити
              </button>
            </div>
          `;

        return `
          <div class="card">
            <div class="quest-top">
              <div>
                <div class="quest-title">${escapeHtml(q.title)}</div>
                <div class="quest-meta">${renderBadges(q, nowMs)}</div>
                ${q.note ? `<div class="quest-note">${escapeHtml(q.note)}</div>` : ""}
              </div>
              <div class="reward">+${Number(q.reward)} балів</div>
            </div>
            ${actionsHtml}
          </div>
        `;
      })
      .join("");
  }

  function toggleDayButton(btn) {
    const nextActive = !btn.classList.contains("active");
    btn.classList.toggle("active", nextActive);
    btn.setAttribute("aria-pressed", String(nextActive));
  }

  function getSelectedDays() {
    return els.dayButtons
      .filter((btn) => btn.classList.contains("active"))
      .map((btn) => Number(btn.dataset.day));
  }

  function clearSelectedDays() {
    els.dayButtons.forEach((btn) => {
      btn.classList.remove("active");
      btn.setAttribute("aria-pressed", "false");
    });
  }

  function resetForm() {
    els.form.reset();
    els.typeSelect.value = "daily";
    els.everyDayCheckbox.checked = true;
    clearSelectedDays();
    els.timeOfDayInput.value = "";
    els.deadlineInput.value = "";
    els.rewardInput.value = "50";
    syncFormTypeUI();
  }

  return {
    els,
    setStatus,
    syncFormTypeUI,
    switchTab,
    renderQuestsTab,
    renderManageTab,
    resetForm,
    toggleDayButton, 
    getSelectedDays, 
    clearSelectedDays
  };
})();