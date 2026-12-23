window.QuestStorage = (() => {
  const STORAGE_KEY = "life_quests_state_v1";

  function getTelegramApp() {
    return window.Telegram?.WebApp || null;
  }

  function hasCloudStorage() {
    const tg = getTelegramApp();
    return Boolean(tg?.CloudStorage && tg.initDataUnsafe?.user);
  }

  function load(fallbackState, onDone) {
    const tg = getTelegramApp();

    if (hasCloudStorage()) {
      tg.CloudStorage.getItem(STORAGE_KEY, (err, raw) => {
        let nextState = { ...fallbackState };
        if (!err && raw) {
          try {
            nextState = { ...nextState, ...JSON.parse(raw) };
          } catch (_) {}
        }
        onDone(nextState, "Синхронізовано з Telegram CloudStorage");
      });
      return;
    }

    let nextState = { ...fallbackState };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        nextState = { ...nextState, ...JSON.parse(raw) };
      } catch (_) {}
    }
    onDone(nextState, "Локальний режим (localStorage)");
  }

  function save(state, onStatus) {
    const tg = getTelegramApp();
    const raw = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, raw);

    if (hasCloudStorage()) {
      tg.CloudStorage.setItem(STORAGE_KEY, raw, (err) => {
        onStatus(
          err
            ? "Помилка CloudStorage (збережено локально)"
            : "Збережено в Telegram CloudStorage"
        );
      });
    } else {
      onStatus("Збережено локально");
    }
  }

  return { load, save, getTelegramApp };
})();