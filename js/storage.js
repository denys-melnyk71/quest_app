window.QuestStorage = (() => {
  const STORAGE_KEY_V2 = "life_quests_state_v2";
  const STORAGE_KEY_V1 = "life_quests_state_v1";

  function getTelegramApp() {
    return window.Telegram?.WebApp || null;
  }

  function hasCloudStorage() {
    const tg = getTelegramApp();
    return Boolean(tg?.CloudStorage && tg.initDataUnsafe?.user);
  }

  function normalizeQuest(q) {
    return {
      id: q.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: ["daily", "weekly", "deadline"].includes(q.type) ? q.type : "deadline",
      title: q.title || "Квест",
      note: q.note || "",
      reward: Number(q.reward) || 10,
      everyDay: q.everyDay !== false,
      days: Array.isArray(q.days) ? q.days : [],
      timeOfDay: typeof q.timeOfDay === "string" ? q.timeOfDay : "",
      deadline: q.deadline ? Number(q.deadline) : null,
      completedAt: q.completedAt || null
    };
  }

  function normalizeState(rawObj, fallbackState) {
    const base = {
      points: 0,
      quests: [],
      completedDaily: { dayKey: "", items: [] },
      completedWeekly: { weekKey: "", items: [] },
      completedDeadline: []
    };

    if (!rawObj || typeof rawObj !== "object") {
      return { ...base, ...fallbackState };
    }

    if (Array.isArray(rawObj.quests) && !rawObj.completedDaily) {
      return {
        ...base,
        points: Number(rawObj.points) || 0,
        quests: rawObj.quests.map(normalizeQuest)
      };
    }

    return {
      ...base,
      ...rawObj,
      points: Number(rawObj.points) || 0,
      quests: Array.isArray(rawObj.quests) ? rawObj.quests.map(normalizeQuest) : [],
      completedDaily: {
        dayKey: rawObj.completedDaily?.dayKey || "",
        items: Array.isArray(rawObj.completedDaily?.items) ? rawObj.completedDaily.items : []
      },
      completedWeekly: {
        weekKey: rawObj.completedWeekly?.weekKey || "",
        items: Array.isArray(rawObj.completedWeekly?.items) ? rawObj.completedWeekly.items : []
      },
      completedDeadline: Array.isArray(rawObj.completedDeadline) ? rawObj.completedDeadline : []
    };
  }

  function parseJsonSafe(raw) {
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (_) {
      return null;
    }
  }

  function load(fallbackState, onDone) {
    const tg = getTelegramApp();

    if (hasCloudStorage()) {
      tg.CloudStorage.getItem(STORAGE_KEY_V2, (err, rawV2) => {
        const parsedV2 = !err ? parseJsonSafe(rawV2) : null;
        if (parsedV2) {
          onDone(normalizeState(parsedV2, fallbackState), "Синхронізовано з Telegram CloudStorage");
          return;
        }

        tg.CloudStorage.getItem(STORAGE_KEY_V1, (_, rawV1) => {
          const parsedV1 = parseJsonSafe(rawV1);
          const localFallback = parseJsonSafe(localStorage.getItem(STORAGE_KEY_V2));
          const source = parsedV1 || localFallback;
          onDone(normalizeState(source, fallbackState), "Синхронізовано з Telegram CloudStorage");
        });
      });
      return;
    }

    const rawV2 = localStorage.getItem(STORAGE_KEY_V2);
    const rawV1 = localStorage.getItem(STORAGE_KEY_V1);
    const parsed = parseJsonSafe(rawV2) || parseJsonSafe(rawV1);
    onDone(normalizeState(parsed, fallbackState), "Локальний режим (localStorage)");
  }

  function save(state, onStatus) {
    const tg = getTelegramApp();
    const raw = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY_V2, raw);

    if (hasCloudStorage()) {
      tg.CloudStorage.setItem(STORAGE_KEY_V2, raw, (err) => {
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