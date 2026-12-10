const STORAGE_KEY = "projectBoardTasks";
const STATUS_LABELS = { open: "Open", progress: "In Progress", done: "Done" };

let tasks = loadTasks();
let draftSubtasks = [];
let activeTaskId = null;

const newTaskModal = document.getElementById("newTaskModal");
const detailsModal = document.getElementById("detailsModal");
const taskTitleInput = document.getElementById("taskTitleInput");
const subtaskInput = document.getElementById("subtaskInput");
const newSubtaskList = document.getElementById("newSubtaskList");
const detailsTitle = document.getElementById("detailsTitle");
const detailsStatus = document.getElementById("detailsStatus");
const detailsPercent = document.getElementById("detailsPercent");
const detailsFill = document.getElementById("detailsFill");
const detailsSubtasks = document.getElementById("detailsSubtasks");
const detailsSubtaskInput = document.getElementById("detailsSubtaskInput");
const mainDoneRow = document.getElementById("mainDoneRow");
const mainDoneCheck = document.getElementById("mainDoneCheck");

function loadTasks() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function getTask(id) {
    return tasks.find(task => task.id === id);
}

function getProgress(task) {
    if (task.subtasks.length === 0) {
        return task.done ? 100 : 0;
    }
    const completed = task.subtasks.filter(subtask => subtask.done).length;
    return Math.round((completed / task.subtasks.length) * 100);
}

function syncStatus(task) {
    const progress = getProgress(task);
    if (progress === 100) {
        task.status = "done";
    } else if (task.status === "done") {
        task.status = progress > 0 ? "progress" : "open";
    } else if (progress > 0 && task.status === "open") {
        task.status = "progress";
    }
}

function moveTask(task, status) {
    if (task.status === status) {
        return;
    }
    task.status = status;
    if (status === "done") {
        task.done = true;
        task.subtasks.forEach(subtask => subtask.done = true);
    } else if (task.subtasks.length === 0) {
        task.done = false;
    }
}

function setFill(element, percent) {
    element.style.width = percent + "%";
    element.classList.toggle("complete", percent === 100);
}

function render() {
    const columns = { open: [], progress: [], done: [] };
    tasks.forEach(task => columns[task.status].push(task));

    Object.keys(columns).forEach(status => {
        const body = document.querySelector(`[data-drop="${status}"]`);
        body.innerHTML = "";
        document.querySelector(`[data-count="${status}"]`).textContent = columns[status].length;
        if (columns[status].length === 0) {
            const empty = document.createElement("div");
            empty.className = "empty";
            empty.textContent = "No tasks";
            body.appendChild(empty);
        }
        columns[status].forEach(task => body.appendChild(createCard(task)));
    });

    renderOverall();
}

function createCard(task) {
    const progress = getProgress(task);
    const card = document.createElement("div");
    card.className = "card";
    card.draggable = true;
    card.dataset.id = task.id;
    card.dataset.status = task.status;

    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = task.title;

    const bar = document.createElement("div");
    bar.className = "progress";
    const fill = document.createElement("div");
    fill.className = "progress-fill";
    setFill(fill, progress);
    bar.appendChild(fill);

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const statusLabel = document.createElement("span");
    statusLabel.className = "status-label";
    statusLabel.textContent = STATUS_LABELS[task.status];
    const info = document.createElement("span");
    if (task.subtasks.length > 0) {
        const completed = task.subtasks.filter(subtask => subtask.done).length;
        info.textContent = `${completed}/${task.subtasks.length} subtasks`;
    } else {
        info.textContent = "No subtasks";
    }
    const percent = document.createElement("span");
    percent.className = "percent";
    percent.textContent = progress + "%";
    meta.append(statusLabel, info, percent);

    card.append(title, bar, meta);

    card.addEventListener("dragstart", event => {
        event.dataTransfer.setData("text/plain", task.id);
        event.dataTransfer.effectAllowed = "move";
        card.classList.add("dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("dragging"));
    card.addEventListener("dblclick", () => openDetails(task.id));

    return card;
}

function renderOverall() {
    let percent = 0;
    if (tasks.length > 0) {
        const total = tasks.reduce((sum, task) => sum + (task.status === "done" ? 100 : getProgress(task)), 0);
        percent = Math.round(total / tasks.length);
    }
    document.getElementById("overallPercent").textContent = percent + "%";
    setFill(document.getElementById("overallFill"), percent);
}

document.querySelectorAll(".column-body").forEach(body => {
    body.addEventListener("dragover", event => {
        event.preventDefault();
        body.classList.add("drag-over");
    });
    body.addEventListener("dragleave", event => {
        if (!body.contains(event.relatedTarget)) {
            body.classList.remove("drag-over");
        }
    });
    body.addEventListener("drop", event => {
        event.preventDefault();
        body.classList.remove("drag-over");
        const task = getTask(event.dataTransfer.getData("text/plain"));
        if (!task) {
            return;
        }
        moveTask(task, body.dataset.drop);
        saveTasks();
        render();
    });
});

function openModal(modal) {
    modal.classList.remove("hidden");
}

function closeModal(modal) {
    modal.classList.add("hidden");
    if (modal === detailsModal) {
        activeTaskId = null;
    }
}

document.querySelectorAll("[data-close]").forEach(button => {
    button.addEventListener("click", () => closeModal(button.closest(".modal")));
});

document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("mousedown", event => {
        if (event.target === modal) {
            closeModal(modal);
        }
    });
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        document.querySelectorAll(".modal:not(.hidden)").forEach(closeModal);
    }
});

document.getElementById("newTaskBtn").addEventListener("click", () => {
    taskTitleInput.value = "";
    subtaskInput.value = "";
    draftSubtasks = [];
    renderDraftSubtasks();
    openModal(newTaskModal);
    taskTitleInput.focus();
});

function renderDraftSubtasks() {
    newSubtaskList.innerHTML = "";
    draftSubtasks.forEach((name, index) => {
        const item = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = name;
        const remove = document.createElement("button");
        remove.className = "remove-btn";
        remove.innerHTML = "&times;";
        remove.addEventListener("click", () => {
            draftSubtasks.splice(index, 1);
            renderDraftSubtasks();
        });
        item.append(label, remove);
        newSubtaskList.appendChild(item);
    });
}

function addDraftSubtask() {
    const name = subtaskInput.value.trim();
    if (!name) {
        return;
    }
    draftSubtasks.push(name);
    subtaskInput.value = "";
    renderDraftSubtasks();
    subtaskInput.focus();
}

document.getElementById("addSubtaskBtn").addEventListener("click", addDraftSubtask);

subtaskInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        addDraftSubtask();
    }
});

taskTitleInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        subtaskInput.focus();
    }
});

document.getElementById("createTaskBtn").addEventListener("click", () => {
    const title = taskTitleInput.value.trim();
    if (!title) {
        taskTitleInput.focus();
        return;
    }
    const pending = subtaskInput.value.trim();
    if (pending) {
        draftSubtasks.push(pending);
    }
    tasks.push({
        id: generateId(),
        title,
        status: "open",
        done: false,
        subtasks: draftSubtasks.map(name => ({ id: generateId(), title: name, done: false }))
    });
    saveTasks();
    render();
    closeModal(newTaskModal);
});

function openDetails(id) {
    activeTaskId = id;
    detailsSubtaskInput.value = "";
    renderDetails();
    openModal(detailsModal);
}

function renderDetails() {
    const task = getTask(activeTaskId);
    if (!task) {
        return;
    }
    const progress = getProgress(task);
    detailsTitle.value = task.title;
    detailsStatus.textContent = STATUS_LABELS[task.status];
    detailsPercent.textContent = progress + "% complete";
    setFill(detailsFill, progress);

    mainDoneRow.classList.toggle("hidden", task.subtasks.length > 0);
    mainDoneCheck.checked = task.done;

    detailsSubtasks.innerHTML = "";
    task.subtasks.forEach(subtask => {
        const item = document.createElement("li");
        item.classList.toggle("completed", subtask.done);

        const label = document.createElement("label");
        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = subtask.done;
        checkbox.addEventListener("change", () => {
            subtask.done = checkbox.checked;
            updateTask(task);
        });
        const text = document.createElement("span");
        text.textContent = subtask.title;
        label.append(checkbox, text);

        const remove = document.createElement("button");
        remove.className = "remove-btn";
        remove.innerHTML = "&times;";
        remove.addEventListener("click", () => {
            task.subtasks = task.subtasks.filter(item => item.id !== subtask.id);
            if (task.subtasks.length === 0) {
                task.done = task.status === "done";
            }
            updateTask(task);
        });

        item.append(label, remove);
        detailsSubtasks.appendChild(item);
    });
}

function updateTask(task) {
    syncStatus(task);
    saveTasks();
    render();
    renderDetails();
}

mainDoneCheck.addEventListener("change", () => {
    const task = getTask(activeTaskId);
    if (!task) {
        return;
    }
    task.done = mainDoneCheck.checked;
    updateTask(task);
});

detailsTitle.addEventListener("change", () => {
    const task = getTask(activeTaskId);
    const title = detailsTitle.value.trim();
    if (!task) {
        return;
    }
    if (!title) {
        detailsTitle.value = task.title;
        return;
    }
    task.title = title;
    saveTasks();
    render();
});

detailsTitle.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        detailsTitle.blur();
    }
});

function addDetailsSubtask() {
    const task = getTask(activeTaskId);
    const name = detailsSubtaskInput.value.trim();
    if (!task || !name) {
        return;
    }
    task.subtasks.push({ id: generateId(), title: name, done: false });
    detailsSubtaskInput.value = "";
    updateTask(task);
    detailsSubtaskInput.focus();
}

document.getElementById("detailsAddSubtaskBtn").addEventListener("click", addDetailsSubtask);

detailsSubtaskInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
        event.preventDefault();
        addDetailsSubtask();
    }
});

document.getElementById("deleteTaskBtn").addEventListener("click", () => {
    const task = getTask(activeTaskId);
    if (!task || !confirm(`Delete "${task.title}"?`)) {
        return;
    }
    tasks = tasks.filter(item => item.id !== task.id);
    saveTasks();
    render();
    closeModal(detailsModal);
});

render();
