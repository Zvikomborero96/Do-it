// Do It - app.js
// Handles adding, deleting, completing, and editing tasks with localStorage persistence

document.addEventListener("DOMContentLoaded", () => {
  const TASKS_KEY = "doit.tasks.v1";
  const form = document.getElementById("task-form");
  const input = document.getElementById("task-input");
  const datetimeInput = document.getElementById("task-datetime");
  const reminderCheckbox = document.getElementById("task-reminder");
  const list = document.getElementById("task-list");

  let tasks = loadTasks();
  renderTasks();

  // Add task
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    const dueAt = datetimeInput.value
      ? new Date(datetimeInput.value).getTime()
      : null;
    const remind = reminderCheckbox.checked && !!dueAt;

    const task = {
      id: String(Date.now()) + Math.random().toString(36).slice(2, 7),
      text,
      completed: false,
      createdAt: Date.now(),
      dueAt, // timestamp in ms or null
      reminder: !!remind, // whether user asked for a reminder
      reminded: false, // whether reminder has been fired
    };

    tasks.unshift(task); // newest first
    saveTasks();
    renderTasks();
    input.value = "";
    datetimeInput.value = "";
    reminderCheckbox.checked = false;
    input.focus();
  });

  // Event delegation for complete, edit, delete
  list.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    const checkbox = e.target.closest('input[type="checkbox"]');

    if (checkbox) {
      const id = checkbox.dataset.id;
      toggleComplete(id, checkbox.checked);
      return;
    }

    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;

    if (action === "delete") {
      deleteTask(id);
    } else if (action === "edit") {
      editTask(id);
    }
  });

  // Load tasks from localStorage (with simple validation)
  function loadTasks() {
    try {
      const raw = localStorage.getItem(TASKS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch (err) {
      console.error("Failed to load tasks from localStorage:", err);
      return [];
    }
  }

  function saveTasks() {
    try {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch (err) {
      console.error("Failed to save tasks to localStorage:", err);
    }
  }

  function renderTasks() {
    list.innerHTML = "";
    if (tasks.length === 0) {
      const empty = document.createElement("li");
      empty.className = "list-group-item text-center text-muted";
      empty.textContent = "No tasks yet — add one above.";
      list.appendChild(empty);
      return;
    }

    tasks.forEach((task) => {
      const li = document.createElement("li");
      li.className =
        "list-group-item d-flex align-items-center justify-content-between";
      li.dataset.id = task.id;

      // left: checkbox + text
      const left = document.createElement("div");
      left.className = "d-flex align-items-center gap-3";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "form-check-input";
      checkbox.checked = !!task.completed;
      checkbox.setAttribute("aria-label", "Mark task complete");
      checkbox.dataset.id = task.id;

      const text = document.createElement("span");
      text.className = "task-text";
      text.textContent = task.text;
      if (task.completed) {
        text.classList.add("text-decoration-line-through", "text-muted");
      }

      // show due date if present
      if (task.dueAt) {
        const due = document.createElement("small");
        due.className = "text-muted ms-2";
        const dt = new Date(task.dueAt);
        due.textContent = ` • ${dt.toLocaleString()}`;
        text.appendChild(due);
      }

      left.appendChild(checkbox);
      left.appendChild(text);

      // right: buttons
      const right = document.createElement("div");

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-sm btn-outline-primary me-2";
      editBtn.textContent = "Edit";
      editBtn.dataset.action = "edit";
      editBtn.dataset.id = task.id;

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-sm btn-outline-danger";
      delBtn.textContent = "Delete";
      delBtn.dataset.action = "delete";
      delBtn.dataset.id = task.id;

      right.appendChild(editBtn);
      right.appendChild(delBtn);

      li.appendChild(left);
      li.appendChild(right);

      list.appendChild(li);
    });
  }

  // ----------------------
  // Reminder / notification support
  // ----------------------
  // Keep in-memory timers so reminders fire while page is open. Timers are
  // re-registered on load and when new tasks are added.
  const reminderTimers = new Map();

  function scheduleReminders() {
    // clear existing timers
    for (const t of reminderTimers.values()) clearTimeout(t);
    reminderTimers.clear();

    const now = Date.now();
    tasks.forEach((task) => {
      if (task.reminder && task.dueAt && !task.reminded) {
        const delay = task.dueAt - now;
        if (delay <= 0) {
          // due in past — fire immediately
          fireReminder(task);
        } else {
          const timerId = setTimeout(() => fireReminder(task), delay);
          reminderTimers.set(task.id, timerId);
        }
      }
    });
  }

  async function fireReminder(task) {
    // guard: ensure task still exists and hasn't been reminded
    const idx = tasks.findIndex((t) => t.id === task.id);
    if (idx === -1 || tasks[idx].reminded) return;

    const title = "Do It — Task Reminder";
    const body = task.text;

    // Try Notification API first
    try {
      if (window.Notification && Notification.permission === "granted") {
        new Notification(title, { body });
      } else if (window.Notification && Notification.permission !== "denied") {
        const perm = await Notification.requestPermission();
        if (perm === "granted") new Notification(title, { body });
        else alert(`Reminder: ${body}`);
      } else {
        // fallback to alert
        alert(`Reminder: ${body}`);
      }
    } catch (err) {
      // final fallback
      alert(`Reminder: ${body}`);
    }

    tasks[idx].reminded = true;
    saveTasks();
    renderTasks();
  }

  // Request notification permission proactively (optional) — user can still
  // be prompted later when a reminder is about to fire.
  if (window.Notification && Notification.permission === "default") {
    try {
      Notification.requestPermission().catch(() => {});
    } catch (e) {}
  }

  // schedule reminders on initial load
  scheduleReminders();

  function toggleComplete(id, isComplete) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    tasks[idx].completed = !!isComplete;
    saveTasks();
    renderTasks();
  }

  function deleteTask(id) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    // simple confirm
    if (!confirm("Delete this task?")) return;
    tasks.splice(idx, 1);
    saveTasks();
    renderTasks();
  }

  function editTask(id) {
    const idx = tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const current = tasks[idx].text;
    const updated = prompt("Edit task:", current);
    if (updated === null) return; // cancelled
    const text = String(updated).trim();
    if (!text) {
      alert("Task cannot be empty.");
      return;
    }
    tasks[idx].text = text;
    saveTasks();
    renderTasks();
  }

  // Expose for debugging
  window.doit = {
    getTasks: () => tasks,
    clearAll: () => {
      tasks = [];
      saveTasks();
      renderTasks();
    },
  };
});
