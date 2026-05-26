const STORAGE_KEY = "logic-board.tasks.v1";

const state = {
  tasks: loadState().tasks,
  filter: loadState().filter,
  editingId: null,
  editDraft: "",
};

const form = document.getElementById("task-form");
const input = document.getElementById("task-input");
const list = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const clearCompletedButton = document.getElementById("clear-completed");
const taskCount = document.getElementById("task-count");
const activeCount = document.getElementById("active-count");
const completedCount = document.getElementById("completed-count");
const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));

form.addEventListener("submit", handleAddTask);
list.addEventListener("click", handleListClick);
list.addEventListener("input", handleListInput);
list.addEventListener("keydown", handleListKeydown);
clearCompletedButton.addEventListener("click", clearCompleted);
filterButtons.forEach((button) => {
  button.addEventListener("click", () => setFilter(button.dataset.filter));
});

render();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { tasks: [], filter: "all" };
    }

    const parsed = JSON.parse(raw);
    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks
          .filter((task) => task && typeof task.text === "string")
          .map((task) => ({
            id: String(task.id ?? crypto.randomUUID()),
            text: task.text.trim(),
            completed: Boolean(task.completed),
            createdAt: typeof task.createdAt === "string" ? task.createdAt : new Date().toISOString(),
          }))
          .filter((task) => task.text.length > 0)
      : [];

    return {
      tasks,
      filter: ["all", "active", "completed"].includes(parsed.filter) ? parsed.filter : "all",
    };
  } catch {
    return { tasks: [], filter: "all" };
  }
}

function persistState() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      tasks: state.tasks,
      filter: state.filter,
    })
  );
}

function setState(nextState) {
  Object.assign(state, nextState);
  persistState();
  render();
}

function handleAddTask(event) {
  event.preventDefault();
  const text = input.value.trim();

  if (!text) {
    input.focus();
    return;
  }

  const task = {
    id: crypto.randomUUID(),
    text,
    completed: false,
    createdAt: new Date().toISOString(),
  };

  input.value = "";
  setState({
    tasks: [task, ...state.tasks],
    editingId: null,
    editDraft: "",
  });
}

function setFilter(filter) {
  if (state.filter === filter) {
    return;
  }

  setState({ filter, editingId: null, editDraft: "" });
}

function handleListClick(event) {
  const actionButton = event.target.closest("[data-action]");
  const taskItem = event.target.closest("[data-task-id]");

  if (actionButton && taskItem) {
    const taskId = taskItem.dataset.taskId;
    const action = actionButton.dataset.action;

    if (action === "edit") {
      startEditing(taskId);
      return;
    }

    if (action === "save") {
      saveEdit(taskId);
      return;
    }

    if (action === "cancel") {
      cancelEditing();
      return;
    }

    if (action === "delete") {
      deleteTask(taskId);
      return;
    }
  }

  const toggle = event.target.closest("[data-toggle-task]");
  if (toggle && taskItem) {
    toggleTask(taskItem.dataset.taskId);
  }
}

function handleListInput(event) {
  if (event.target.matches("[data-edit-input]")) {
    state.editDraft = event.target.value;
    persistState();
  }
}

function handleListKeydown(event) {
  if (!event.target.matches("[data-edit-input]")) {
    return;
  }

  if (event.key === "Enter") {
    event.preventDefault();
    saveEdit(event.target.closest("[data-task-id]").dataset.taskId);
  }

  if (event.key === "Escape") {
    event.preventDefault();
    cancelEditing();
  }
}

function toggleTask(taskId) {
  const tasks = state.tasks.map((task) =>
    task.id === taskId ? { ...task, completed: !task.completed } : task
  );

  setState({ tasks });
}

function deleteTask(taskId) {
  const tasks = state.tasks.filter((task) => task.id !== taskId);
  setState({
    tasks,
    editingId: state.editingId === taskId ? null : state.editingId,
    editDraft: state.editingId === taskId ? "" : state.editDraft,
  });
}

function clearCompleted() {
  const tasks = state.tasks.filter((task) => !task.completed);
  setState({
    tasks,
    editingId: tasks.some((task) => task.id === state.editingId) ? state.editingId : null,
    editDraft: tasks.some((task) => task.id === state.editingId) ? state.editDraft : "",
  });
}

function startEditing(taskId) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) {
    return;
  }

  setState({ editingId: taskId, editDraft: task.text });
}

function saveEdit(taskId) {
  const nextText = state.editDraft.trim();
  if (!nextText) {
    return;
  }

  const tasks = state.tasks.map((task) =>
    task.id === taskId ? { ...task, text: nextText } : task
  );

  setState({ tasks, editingId: null, editDraft: "" });
}

function cancelEditing() {
  setState({ editingId: null, editDraft: "" });
}

function getVisibleTasks() {
  switch (state.filter) {
    case "active":
      return state.tasks.filter((task) => !task.completed);
    case "completed":
      return state.tasks.filter((task) => task.completed);
    default:
      return state.tasks;
  }
}

function render() {
  const visibleTasks = getVisibleTasks();
  const activeTasks = state.tasks.filter((task) => !task.completed).length;
  const completedTasks = state.tasks.length - activeTasks;

  taskCount.textContent = String(state.tasks.length);
  activeCount.textContent = String(activeTasks);
  completedCount.textContent = String(completedTasks);
  emptyState.hidden = visibleTasks.length !== 0;

  filterButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.filter === state.filter);
    button.setAttribute("aria-pressed", String(button.dataset.filter === state.filter));
  });

  list.innerHTML = "";

  if (visibleTasks.length === 0) {
    clearCompletedButton.disabled = completedTasks === 0;
    return;
  }

  const fragment = document.createDocumentFragment();

  visibleTasks.forEach((task) => {
    fragment.appendChild(renderTask(task));
  });

  list.appendChild(fragment);
  clearCompletedButton.disabled = completedTasks === 0;

  if (state.editingId) {
    const editInput = list.querySelector(`[data-task-id="${CSS.escape(state.editingId)}"] [data-edit-input]`);
    if (editInput) {
      requestAnimationFrame(() => {
        editInput.focus();
        editInput.setSelectionRange(editInput.value.length, editInput.value.length);
      });
    }
  }
}

function renderTask(task) {
  const item = document.createElement("li");
  item.className = `task-item${task.completed ? " is-completed" : ""}`;
  item.dataset.taskId = task.id;

  const createdLabel = new Date(task.createdAt).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });

  item.innerHTML = `
    <input class="task-toggle" type="checkbox" data-toggle-task ${task.completed ? "checked" : ""} aria-label="Mark task as ${task.completed ? "active" : "completed"}" />
    <div class="task-content">
      ${renderTaskContent(task)}
      <span class="task-meta">Added ${createdLabel}</span>
    </div>
    <div class="task-actions" aria-label="Task actions">
      <button type="button" class="task-action" data-action="edit">Edit</button>
      <button type="button" class="task-action" data-action="delete">Delete</button>
    </div>
  `;

  return item;
}

function renderTaskContent(task) {
  if (state.editingId === task.id) {
    return `
      <div class="task-editor">
        <label class="sr-only" for="edit-${task.id}">Edit task</label>
        <input
          id="edit-${task.id}"
          class="task-edit-input"
          data-edit-input
          type="text"
          maxlength="120"
          value="${escapeHtml(state.editDraft)}"
        />
        <button type="button" class="task-save" data-action="save">Save</button>
        <button type="button" class="task-cancel" data-action="cancel">Cancel</button>
      </div>
    `;
  }

  return `<p class="task-text">${escapeHtml(task.text)}</p>`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
