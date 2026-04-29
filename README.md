# TaskFlow — Task Management App

A responsive task management application built with TypeScript, featuring full CRUD functionality and persistent local storage.

🔗 **Live Demo:** [winnieokwiri.github.io/task-manager/task-manager.html](https://winnieokwiri.github.io/task-manager/task-manager.html)

---

## Features

- **Create, Read, Update, Delete** tasks with a clean modal form
- **Priority levels** — High, Medium, Low with colour-coded indicators
- **Status tracking** — To Do, In Progress, Done with inline dropdown updates
- **Due date support** with overdue detection and visual warnings
- **Tags** for organising and filtering tasks
- **Search** across task titles, descriptions, and tags
- **Filter** by status and priority
- **Sort** by newest, oldest, due date, or priority
- **Persistent storage** — tasks survive page refreshes via localStorage
- **Responsive design** — works on desktop and mobile

---

## Tech Stack

| Technology | Purpose |
|---|---|
| TypeScript | Type-safe application logic |
| JavaScript (compiled) | Runtime execution in the browser |
| HTML5 | Structure and markup |
| CSS3 | Styling, animations, responsive layout |
| localStorage API | Client-side data persistence |

---

## TypeScript Highlights

This project was written in TypeScript from the ground up, demonstrating:

- **Interfaces** — `Task` and `TaskFormData` define strict data contracts
- **Union types** — `Priority` and `Status` restrict values to valid options only
- **Utility types** — `Omit<Task, "id" | "createdAt">` derives form types from existing interfaces
- **Access modifiers** — `private` properties on classes enforce encapsulation
- **Typed class methods** — all parameters and return types are explicitly declared
- **Observer pattern** — typed `subscribe()`/`notify()` system for reactive UI updates

---

## Project Structure

```
task-manager/
├── task-manager.html   # Main application (self-contained)
├── app.ts              # TypeScript source code
└── README.md
```

---

## Running Locally

No build tools or dependencies required. Simply open `task-manager.html` in any modern browser.

```bash
git clone https://github.com/winnieokwiri/task-manager.git
cd task-manager
open task-manager.html
```

To compile the TypeScript source:

```bash
npm install typescript --save-dev
npx tsc --ignoreConfig --target ES2020 --module ES2020 --outDir dist --strict --lib ES2020,DOM --moduleResolution bundler --ignoreDeprecations 6.0 app.ts
```

---

## Architecture

The app is structured in four layers:

- **Types** — `interface Task`, union types define the shape of all data
- **Data layer** — `StorageService` handles persistence, `TaskStore` handles CRUD with an observer pattern
- **View layer** — `Renderer` builds task cards, `Modal` manages the form
- **Controller** — `App.init()` wires events and bridges the data and view layers

---

## Author

**Winnie Okwiri**  
[github.com/winnieokwiri](https://github.com/winnieokwiri)
