// ─── Types ────────────────────────────────────────────────────────────────────

type Priority = "low" | "medium" | "high";
type Status = "todo" | "in-progress" | "done";

interface Task {
  id: string;
  title: string;
  description: string;
  priority: Priority;
  status: Status;
  createdAt: Date;
  dueDate: string | null;
  tags: string[];
}

type TaskFormData = Omit<Task, "id" | "createdAt">;

// ─── Storage Service ──────────────────────────────────────────────────────────

class StorageService {
  private static KEY = "taskapp_tasks";

  static load(): Task[] {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as Task[];
      return parsed.map((t) => ({ ...t, createdAt: new Date(t.createdAt) }));
    } catch {
      return [];
    }
  }

  static save(tasks: Task[]): void {
    localStorage.setItem(this.KEY, JSON.stringify(tasks));
  }
}

// ─── Task Store (CRUD) ────────────────────────────────────────────────────────

class TaskStore {
  private tasks: Task[] = StorageService.load();
  private listeners: Array<(tasks: Task[]) => void> = [];

  subscribe(fn: (tasks: Task[]) => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private notify(): void {
    StorageService.save(this.tasks);
    this.listeners.forEach((fn) => fn([...this.tasks]));
  }

  getAll(): Task[] {
    return [...this.tasks];
  }

  create(data: TaskFormData): Task {
    const task: Task = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    this.tasks.unshift(task);
    this.notify();
    return task;
  }

  update(id: string, data: Partial<TaskFormData>): Task | null {
    const idx = this.tasks.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    this.tasks[idx] = { ...this.tasks[idx], ...data };
    this.notify();
    return this.tasks[idx];
  }

  delete(id: string): boolean {
    const prev = this.tasks.length;
    this.tasks = this.tasks.filter((t) => t.id !== id);
    if (this.tasks.length !== prev) {
      this.notify();
      return true;
    }
    return false;
  }

  getById(id: string): Task | undefined {
    return this.tasks.find((t) => t.id === id);
  }
}

// ─── Filter / Sort State ──────────────────────────────────────────────────────

interface FilterState {
  search: string;
  status: Status | "all";
  priority: Priority | "all";
  sort: "newest" | "oldest" | "due" | "priority";
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const PRIORITY_ORDER: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

function filterAndSort(tasks: Task[], f: FilterState): Task[] {
  let result = [...tasks];

  if (f.search.trim()) {
    const q = f.search.toLowerCase();
    result = result.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }
  if (f.status !== "all") result = result.filter((t) => t.status === f.status);
  if (f.priority !== "all") result = result.filter((t) => t.priority === f.priority);

  result.sort((a, b) => {
    switch (f.sort) {
      case "oldest":
        return a.createdAt.getTime() - b.createdAt.getTime();
      case "due":
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      case "priority":
        return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      default:
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });
  return result;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function isOverdue(task: Task): boolean {
  if (!task.dueDate || task.status === "done") return false;
  return new Date(task.dueDate) < new Date(new Date().toDateString());
}

function escape(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── Modal ────────────────────────────────────────────────────────────────────

class Modal {
  private el: HTMLElement;
  private onSave: ((data: TaskFormData) => void) | null = null;
  private editingId: string | null = null;

  constructor() {
    this.el = document.getElementById("modal")!;
    this.el.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).id === "modal") this.close();
    });
    document.getElementById("modal-close")!.addEventListener("click", () => this.close());
    document.getElementById("modal-cancel")!.addEventListener("click", () => this.close());
    document.getElementById("task-form")!.addEventListener("submit", (e) => {
      e.preventDefault();
      this.handleSubmit();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.close();
    });
  }

  open(onSave: (data: TaskFormData) => void, existing?: Task): void {
    this.onSave = onSave;
    this.editingId = existing?.id ?? null;

    const title = document.getElementById("modal-title")!;
    const btn = document.getElementById("save-btn")!;
    title.textContent = existing ? "Edit Task" : "New Task";
    btn.textContent = existing ? "Save Changes" : "Create Task";

    this.fillForm(existing);
    this.el.classList.add("open");
    (document.getElementById("f-title") as HTMLInputElement).focus();
  }

  close(): void {
    this.el.classList.remove("open");
    this.editingId = null;
    this.onSave = null;
  }

  private fillForm(task?: Task): void {
    const v = (id: string, val: string) =>
      ((document.getElementById(id) as HTMLInputElement).value = val);
    v("f-title", task?.title ?? "");
    v("f-desc", task?.description ?? "");
    v("f-priority", task?.priority ?? "medium");
    v("f-status", task?.status ?? "todo");
    v("f-due", task?.dueDate ?? "");
    v("f-tags", task?.tags.join(", ") ?? "");
  }

  private handleSubmit(): void {
    const gv = (id: string) => (document.getElementById(id) as HTMLInputElement).value.trim();
    const title = gv("f-title");
    if (!title) return;

    const rawTags = gv("f-tags");
    const tags = rawTags
      ? rawTags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const data: TaskFormData = {
      title,
      description: gv("f-desc"),
      priority: gv("f-priority") as Priority,
      status: gv("f-status") as Status,
      dueDate: gv("f-due") || null,
      tags,
    };

    this.onSave?.(data);
    this.close();
  }
}

// ─── Renderer ─────────────────────────────────────────────────────────────────

class Renderer {
  private listEl: HTMLElement;
  private statsEl: HTMLElement;
  private emptyEl: HTMLElement;

  constructor() {
    this.listEl = document.getElementById("task-list")!;
    this.statsEl = document.getElementById("stats")!;
    this.emptyEl = document.getElementById("empty-state")!;
  }

  render(tasks: Task[], all: Task[]): void {
    this.renderStats(all);
    if (tasks.length === 0) {
      this.listEl.innerHTML = "";
      this.emptyEl.style.display = "flex";
    } else {
      this.emptyEl.style.display = "none";
      this.listEl.innerHTML = tasks.map((t) => this.taskCard(t)).join("");
    }
  }

  private renderStats(tasks: Task[]): void {
    const todo = tasks.filter((t) => t.status === "todo").length;
    const inProgress = tasks.filter((t) => t.status === "in-progress").length;
    const done = tasks.filter((t) => t.status === "done").length;
    const overdue = tasks.filter(isOverdue).length;

    this.statsEl.innerHTML = `
      <div class="stat"><span class="stat-num">${tasks.length}</span><span class="stat-label">Total</span></div>
      <div class="stat"><span class="stat-num todo-col">${todo}</span><span class="stat-label">To Do</span></div>
      <div class="stat"><span class="stat-num prog-col">${inProgress}</span><span class="stat-label">In Progress</span></div>
      <div class="stat"><span class="stat-num done-col">${done}</span><span class="stat-label">Done</span></div>
      ${overdue > 0 ? `<div class="stat"><span class="stat-num over-col">${overdue}</span><span class="stat-label">Overdue</span></div>` : ""}
    `;
  }

  private taskCard(task: Task): string {
    const overdue = isOverdue(task);
    const tags = task.tags
      .map((t) => `<span class="tag">${escape(t)}</span>`)
      .join("");
    const due = task.dueDate
      ? `<span class="due ${overdue ? "overdue" : ""}">
           ${overdue ? "⚠ " : "📅 "}${task.dueDate}
         </span>`
      : "";

    return `
      <article class="card card--${task.status} card--pri-${task.priority}" data-id="${task.id}">
        <div class="card-header">
          <div class="card-badges">
            <span class="badge badge--${task.priority}">${task.priority}</span>
            <span class="badge badge--status badge--${task.status.replace("-", "")}">${task.status}</span>
          </div>
          <div class="card-actions">
            <button class="icon-btn edit-btn" data-id="${task.id}" title="Edit task" aria-label="Edit">✏️</button>
            <button class="icon-btn delete-btn" data-id="${task.id}" title="Delete task" aria-label="Delete">🗑️</button>
          </div>
        </div>
        <h3 class="card-title ${task.status === "done" ? "strikethrough" : ""}">${escape(task.title)}</h3>
        ${task.description ? `<p class="card-desc">${escape(task.description)}</p>` : ""}
        <div class="card-meta">
          ${due}
          <span class="created">Created ${formatDate(task.createdAt)}</span>
        </div>
        ${tags ? `<div class="card-tags">${tags}</div>` : ""}
        <div class="card-status-row">
          <label class="sr-only" for="status-${task.id}">Status</label>
          <select class="status-select" id="status-${task.id}" data-id="${task.id}">
            <option value="todo" ${task.status === "todo" ? "selected" : ""}>📋 To Do</option>
            <option value="in-progress" ${task.status === "in-progress" ? "selected" : ""}>⚡ In Progress</option>
            <option value="done" ${task.status === "done" ? "selected" : ""}>✅ Done</option>
          </select>
        </div>
      </article>`;
  }
}

// ─── App ──────────────────────────────────────────────────────────────────────

class App {
  private store = new TaskStore();
  private modal = new Modal();
  private renderer = new Renderer();
  private filters: FilterState = {
    search: "",
    status: "all",
    priority: "all",
    sort: "newest",
  };

  init(): void {
    this.store.subscribe(() => this.renderAll());

    document.getElementById("new-task-btn")!.addEventListener("click", () => {
      this.modal.open((data) => this.store.create(data));
    });

    document.getElementById("search")!.addEventListener("input", (e) => {
      this.filters.search = (e.target as HTMLInputElement).value;
      this.renderAll();
    });

    ["filter-status", "filter-priority", "sort-by"].forEach((id) => {
      document.getElementById(id)!.addEventListener("change", (e) => {
        const val = (e.target as HTMLSelectElement).value;
        if (id === "filter-status") this.filters.status = val as FilterState["status"];
        if (id === "filter-priority") this.filters.priority = val as FilterState["priority"];
        if (id === "sort-by") this.filters.sort = val as FilterState["sort"];
        this.renderAll();
      });
    });

    document.getElementById("task-list")!.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const id = target.dataset.id;
      if (!id) return;

      if (target.classList.contains("delete-btn")) {
        if (confirm("Delete this task?")) this.store.delete(id);
      } else if (target.classList.contains("edit-btn")) {
        const task = this.store.getById(id);
        if (task) this.modal.open((data) => this.store.update(id, data), task);
      }
    });

    document.getElementById("task-list")!.addEventListener("change", (e) => {
      const target = e.target as HTMLSelectElement;
      if (target.classList.contains("status-select")) {
        this.store.update(target.dataset.id!, { status: target.value as Status });
      }
    });

    this.seedIfEmpty();
    this.renderAll();
  }

  private renderAll(): void {
    const all = this.store.getAll();
    const filtered = filterAndSort(all, this.filters);
    this.renderer.render(filtered, all);
  }

  private seedIfEmpty(): void {
    if (this.store.getAll().length > 0) return;
    const seeds: TaskFormData[] = [
      {
        title: "Refactor auth module to TypeScript",
        description: "Migrate JavaScript auth logic to TypeScript with strict typing.",
        priority: "high",
        status: "in-progress",
        dueDate: new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0],
        tags: ["typescript", "refactor"],
      },
      {
        title: "Design new dashboard layout",
        description: "Create wireframes and responsive layout for the analytics dashboard.",
        priority: "medium",
        status: "todo",
        dueDate: new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0],
        tags: ["design", "ui"],
      },
      {
        title: "Write unit tests for CRUD API",
        description: "Achieve 80% test coverage on all task-related endpoints.",
        priority: "high",
        status: "todo",
        dueDate: new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0],
        tags: ["testing"],
      },
      {
        title: "Set up CI/CD pipeline",
        description: "Configure GitHub Actions for automated testing and deployment.",
        priority: "medium",
        status: "done",
        dueDate: null,
        tags: ["devops"],
      },
      {
        title: "Update README documentation",
        description: "Document setup, usage, and contribution guidelines.",
        priority: "low",
        status: "todo",
        dueDate: null,
        tags: ["docs"],
      },
    ];
    seeds.forEach((s) => this.store.create(s));
  }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", () => new App().init());
