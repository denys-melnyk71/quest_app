window.QuestUI = (() => {
  const els = {
    pointsBadge: document.getElementById("pointsBadge"),
    questsList: document.getElementById("questsList"),
    historyList: document.getElementById("historyList"),
    statusText: document.getElementById("statusText"),
    viewTab: document.getElementById("viewTab"),
    addTab: document.getElementById("addTab"),
    tabButtons: Array.from(document.querySelectorAll(".tab-btn")),
    form: document.getElementById("questForm"),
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

  function switchTab(tab) {
    const isView = tab === "view";
    els.viewTab.classList.toggle("hidden", !isView);
    els.addTab.classList.toggle("hidden", isView);

    els.tabButtons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
  }

  function render(state) {
    els.pointsBadge.textContent = `${Number(state.points) || 0} балів`;

    if (!state.quests.length) {
      els.questsList.innerHTML =
        `<div class="empty">Активних квестів немає. Додай новий у вкладці «Додати».</div>`;
    } else {
      els.questsList.innerHTML = state.quests
        .map(
          (q) => `
            <div class="card">
              <div class="quest-top">
                <div>
                  <div class="quest-title">${escapeHtml(q.title)}</div>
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

    if (!state.history.length) {
      els.historyList.innerHTML =
        `<div class="history-item"><span>Поки порожньо</span><span>—</span></div>`;
    } else {
      els.historyList.innerHTML = state.history
        .map(
          (h) => `
            <div class="history-item">
              <span>${escapeHtml(h.title)} (${escapeHtml(h.at)})</span>
              <span>+${Number(h.reward)}</span>
            </div>
          `
        )
        .join("");
    }
  }

  function resetForm() {
    els.form.reset();
    els.rewardInput.value = "50";
  }

  return { els, setStatus, switchTab, render, resetForm };
})();