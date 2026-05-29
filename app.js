const USER_EMAIL = "2537021@grasset.qc.ca";
const STORAGE_KEY = "habit-tracker:v1";

const DEFAULT_HABITS = [
  {
    id: "h-water",
    name: "Boire de l'eau",
    type: "quantify",
    goal: 8,
    unit: "verres",
  },
  { id: "h-read", name: "Lire", type: "quantify", goal: 30, unit: "min" },
  { id: "h-meditate", name: "Méditer", type: "check" },
  { id: "h-exercise", name: "Faire du sport", type: "check" },
  { id: "h-sleep", name: "Dormir 8h", type: "check" },
];

const state = loadState();

const $ = (id) => document.getElementById(id);
const weekStrip = $("weekStrip");
const datePicker = $("datePicker");
const todayBtn = $("todayBtn");
const selectedDayLabel = $("selectedDayLabel");
const habitList = $("habitList");
const emptyState = $("emptyState");
const progressBadge = $("progressBadge");
const addForm = $("addHabitForm");
const habitName = $("habitName");
const habitType = $("habitType");
const habitGoal = $("habitGoal");
const habitUnit = $("habitUnit");
const emailBtn = $("emailBtn");
const resetDayBtn = $("resetDayBtn");

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        habits: parsed.habits ?? [...DEFAULT_HABITS],
        entries: parsed.entries ?? {},
        selectedDate: parsed.selectedDate ?? toISODate(new Date()),
      };
    }
  } catch (e) {
    console.warn("État corrompu, réinitialisation", e);
  }
  return {
    habits: [...DEFAULT_HABITS],
    entries: {},
    selectedDate: toISODate(new Date()),
  };
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fromISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function formatLongDate(iso) {
  const d = fromISODate(iso);
  return d.toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getEntry(dateIso, habitId) {
  return state.entries[dateIso]?.[habitId];
}

function setEntry(dateIso, habitId, value) {
  if (!state.entries[dateIso]) state.entries[dateIso] = {};
  state.entries[dateIso][habitId] = value;
  saveState();
}

function clearEntry(dateIso, habitId) {
  if (state.entries[dateIso]) {
    delete state.entries[dateIso][habitId];
    if (Object.keys(state.entries[dateIso]).length === 0) {
      delete state.entries[dateIso];
    }
    saveState();
  }
}

function getWeekDays(referenceIso) {
  const ref = fromISODate(referenceIso);
  const dow = (ref.getDay() + 6) % 7; // Monday = 0
  const monday = new Date(ref);
  monday.setDate(ref.getDate() - dow);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function renderWeekStrip() {
  const days = getWeekDays(state.selectedDate);
  const fmtDow = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
  weekStrip.innerHTML = "";
  days.forEach((d) => {
    const iso = toISODate(d);
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "day-cell" + (iso === state.selectedDate ? " active" : "");
    btn.innerHTML = `
      <span class="dow">${fmtDow.format(d).replace(".", "")}</span>
      <span class="dom">${d.getDate()}</span>
    `;
    btn.addEventListener("click", () => selectDate(iso));
    weekStrip.appendChild(btn);
  });
}

function isHabitComplete(habit, entry) {
  if (!entry) return false;
  if (habit.type === "check") return !!entry.done;
  return (entry.count ?? 0) >= (habit.goal ?? 1);
}

function renderHabits() {
  const dateIso = state.selectedDate;
  habitList.innerHTML = "";

  if (state.habits.length === 0) {
    emptyState.classList.remove("hidden");
    progressBadge.textContent = "0 / 0";
    return;
  }
  emptyState.classList.add("hidden");

  let completed = 0;

  state.habits.forEach((habit) => {
    const entry = getEntry(dateIso, habit.id);
    const complete = isHabitComplete(habit, entry);
    if (complete) completed++;

    const li = document.createElement("li");
    li.className = "habit-item" + (complete ? " done" : "");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "habit-checkbox";
    checkbox.checked = complete;
    checkbox.addEventListener("change", () => {
      if (habit.type === "check") {
        if (checkbox.checked) setEntry(dateIso, habit.id, { done: true });
        else clearEntry(dateIso, habit.id);
      } else {
        const target = checkbox.checked ? habit.goal : 0;
        setEntry(dateIso, habit.id, { count: target });
      }
      renderHabits();
    });

    const info = document.createElement("div");
    info.className = "habit-info";
    const nameEl = document.createElement("div");
    nameEl.className = "habit-name";
    nameEl.textContent = habit.name;
    info.appendChild(nameEl);

    if (habit.type === "quantify") {
      const count = entry?.count ?? 0;
      const progress = document.createElement("div");
      progress.className = "habit-progress";
      progress.textContent =
        `${count} / ${habit.goal} ${habit.unit ?? ""}`.trim();
      info.appendChild(progress);
    }

    li.appendChild(checkbox);
    li.appendChild(info);

    if (habit.type === "quantify") {
      const counter = document.createElement("div");
      counter.className = "habit-counter";

      const minus = document.createElement("button");
      minus.type = "button";
      minus.className = "counter-btn";
      minus.textContent = "−";
      minus.setAttribute("aria-label", "Diminuer");

      const value = document.createElement("span");
      value.className = "counter-value";
      value.textContent = entry?.count ?? 0;

      const plus = document.createElement("button");
      plus.type = "button";
      plus.className = "counter-btn";
      plus.textContent = "+";
      plus.setAttribute("aria-label", "Augmenter");

      minus.addEventListener("click", () => {
        const current = entry?.count ?? 0;
        const next = Math.max(0, current - 1);
        if (next === 0) clearEntry(dateIso, habit.id);
        else setEntry(dateIso, habit.id, { count: next });
        renderHabits();
      });

      plus.addEventListener("click", () => {
        const current = entry?.count ?? 0;
        setEntry(dateIso, habit.id, { count: current + 1 });
        renderHabits();
      });

      counter.appendChild(minus);
      counter.appendChild(value);
      counter.appendChild(plus);
      li.appendChild(counter);
    }

    const del = document.createElement("button");
    del.type = "button";
    del.className = "delete-btn";
    del.textContent = "✕";
    del.setAttribute("aria-label", `Supprimer ${habit.name}`);
    del.addEventListener("click", () => {
      if (confirm(`Supprimer l'habitude "${habit.name}" ?`)) {
        state.habits = state.habits.filter((h) => h.id !== habit.id);
        Object.keys(state.entries).forEach((d) => {
          delete state.entries[d][habit.id];
        });
        saveState();
        renderHabits();
      }
    });
    li.appendChild(del);

    habitList.appendChild(li);
  });

  progressBadge.textContent = `${completed} / ${state.habits.length}`;
}

function selectDate(iso) {
  state.selectedDate = iso;
  saveState();
  datePicker.value = iso;
  selectedDayLabel.textContent = formatLongDate(iso);
  renderWeekStrip();
  renderHabits();
}

function toggleQuantifyFields() {
  const isQuantify = habitType.value === "quantify";
  habitGoal.classList.toggle("hidden", !isQuantify);
  habitUnit.classList.toggle("hidden", !isQuantify);
  habitGoal.required = isQuantify;
}

addForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = habitName.value.trim();
  if (!name) return;
  const type = habitType.value;
  const habit = {
    id: `h-${Date.now()}`,
    name,
    type,
  };
  if (type === "quantify") {
    habit.goal = Math.max(1, parseInt(habitGoal.value, 10) || 1);
    habit.unit = habitUnit.value.trim();
  }
  state.habits.push(habit);
  saveState();
  addForm.reset();
  toggleQuantifyFields();
  renderHabits();
});

habitType.addEventListener("change", toggleQuantifyFields);

datePicker.addEventListener("change", () => {
  if (datePicker.value) selectDate(datePicker.value);
});

todayBtn.addEventListener("click", () => selectDate(toISODate(new Date())));

resetDayBtn.addEventListener("click", () => {
  if (confirm("Réinitialiser toutes les coches de ce jour ?")) {
    delete state.entries[state.selectedDate];
    saveState();
    renderHabits();
  }
});

emailBtn.addEventListener("click", () => {
  const dateIso = state.selectedDate;
  const lines = [
    `Récapitulatif des habitudes — ${formatLongDate(dateIso)}`,
    "",
  ];
  if (state.habits.length === 0) {
    lines.push("(aucune habitude définie)");
  } else {
    state.habits.forEach((h) => {
      const entry = getEntry(dateIso, h.id);
      if (h.type === "check") {
        lines.push(`${entry?.done ? "☑" : "☐"} ${h.name}`);
      } else {
        const count = entry?.count ?? 0;
        const done = count >= (h.goal ?? 1);
        lines.push(
          `${done ? "☑" : "☐"} ${h.name} — ${count} / ${h.goal} ${h.unit ?? ""}`.trim(),
        );
      }
    });
    const completed = state.habits.filter((h) =>
      isHabitComplete(h, getEntry(dateIso, h.id)),
    ).length;
    lines.push("");
    lines.push(`Progression : ${completed} / ${state.habits.length}`);
  }

  const subject = encodeURIComponent(
    `Habit Tracker — ${formatLongDate(dateIso)}`,
  );
  const body = encodeURIComponent(lines.join("\n"));
  const outlookUrl =
    `https://outlook.office.com/mail/deeplink/compose` +
    `?to=${encodeURIComponent(USER_EMAIL)}` +
    `&subject=${subject}` +
    `&body=${body}`;
  window.open(outlookUrl, "_blank", "noopener");
});

toggleQuantifyFields();
selectDate(state.selectedDate);
