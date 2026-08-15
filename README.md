# IdeaSync 💡📅⚡

> **A Modern, Web & Mobile-Ready Planner with Real-Time GitHub Storage, Interactive Kanban Board, Full-Year Schedule Planner, Smart Checklists & Fullscreen Markdown Lightbox.**

---

## ✨ Key Features

### ⚡ Real-Time GitHub Synchronization
- **Automated Background Auto-Sync**: Every note edit, drag-and-drop status update, checklist completion, or schedule date change automatically synchronizes directly with your [Danvikas09/Ideasync](https://github.com/Danvikas09/Ideasync) repository without needing to click a manual sync button.
- **Bi-directional Storage**: Pulls latest data on app launch and keeps your local state perfectly mirrored with GitHub `ideas.json`.

---

### 🗂️ Multiple Interactive Views

1. **🎴 Cards View**:
   - Clean, modern grid layout of idea cards.
   - Live progress bars for checklists (`0/7 completed`).
   - Compact target date pills (`📅 2026-08-15`).
   - Relative timestamp tracking (*Just now*, *5m ago*, *Aug 6*).

2. **📋 Drag-and-Drop Kanban Board**:
   - Dynamic status columns: **New**, **In Progress**, **Completed**, **On Hold**.
   - Drag and drop cards between columns to update status instantly.
   - Built-in overflow line protection to prevent layout bugs.

3. **📅 Schedule Plan (Calendar View)**:
   - Interactive full-year calendar with month-by-month navigation and quick Year/Month pickers (supporting 2025–2030).
   - Date cell badges showing task counts and task title chips.
   - **Selected Date Side Panel**: Displays all tasks scheduled for the selected date with one-click completion checkboxes and status toggles.
   - **`+ Add Task for Date`**: Creates a new task automatically assigned to the selected target date.
   - **Quick Assign Unscheduled Tasks**: 1-click assignment of unscheduled tasks to any selected calendar day.

4. **💻 JSON Code View**:
   - Syntax-highlighted live JSON payload inspector.
   - One-click **Copy JSON Payload** and **Download File** capabilities.

---

### 📝 Smart Markdown Editor

- **Smart Enter Key List Continuation**:
  - Pressing `Enter` on a checklist line (`- [ ] `) automatically inserts `- [ ] ` on the next line.
  - Pressing `Enter` on a numbered line (`1. `) automatically inserts `2. ` on the next line.
  - Pressing `Enter` on a bullet line (`- `) automatically inserts `- ` on the next line.
  - Pressing `Enter` on an empty list item exits list mode cleanly.
- **Rich Formatting Toolbar**: Bold, Italic, Strikethrough, Headings, Bullet Lists, Numbered Lists, Checklists, Blockquotes, Code Blocks, and Image Uploads.
- **Split Write & Live Preview**: Real-time markdown rendering with solid dark bullet list indicators.

---

### 🖼️ Image Attachments & Full-Screen Lightbox

- **Compact Image Badges**: On cards and previews, images render as neat, compact badges (`[ 🖼️ Settings saved ]`) instead of large inline images, keeping cards clean and uniform.
- **Full-Screen Lightbox**: Clicking any image badge opens a high-resolution, full-screen lightbox preview with smooth zoom animation.
- **Automatic GitHub Raw Resolution**: Relative repository image paths (like `images/sample.jpg`) automatically resolve to `https://raw.githubusercontent.com/...`.
- **1-Click Image Replacement**: If an old image link is broken or deleted, Lightbox provides a **`📷 Replace Image`** button to upload a replacement photo from your phone or computer in 1 click.

---

### 🎨 Themes & Customization

- Built-in Theme Selector: **🎨 Light Grey**, **🌙 Slate Grey (Dark Mode)**, **☀️ Bright White**.
- Responsive layout tailored for mobile devices and desktop screens.

---

## 🛠️ Project Structure

```
planner/
├── src/
│   ├── components/
│   │   ├── EditIdeaModal.jsx          # Rich Markdown Editor Modal & Auto-List Continuation
│   │   ├── GitHubSettingsModal.jsx     # GitHub Storage Token & Repository Configuration
│   │   └── SchedulePlanView.jsx        # Full-Year Interactive Calendar & Task Scheduler
│   ├── services/
│   │   └── githubSync.js              # GitHub REST API Integration & Auto-Sync Engine
│   ├── App.jsx                        # Main Application State, Lightbox & Routing
│   ├── index.css                      # Complete Design System, Themes & Keyframe Animations
│   └── main.jsx                       # React Application Entrypoint
├── public/                            # Static Favicon & Icon Assets
├── index.html                         # App HTML Template
├── push_to_github.py                  # Direct GitHub Repository Uploader Script
└── package.json                       # Dependencies & Scripts
```

---

## 🚀 Getting Started

### 1. Installation
```bash
# Clone repository
git clone https://github.com/Danvikas09/Ideasync.git
cd planner

# Install dependencies
npm install
```

### 2. Run Locally
```bash
npm run dev
```
Open [http://localhost:8080](http://localhost:8080) in your browser.

### 3. Build for Production
```bash
npm run build
```

---

## ⚙️ GitHub Storage Configuration

To enable automatic background synchronization with your GitHub repository:

1. Click the **GitHub Sync Pill** or **GitHub Settings (cat icon)** in the top navigation bar.
2. Enter your **GitHub Personal Access Token (PAT)** with `repo` scope.
3. Set your Repository Details:
   - **Owner**: `Danvikas09`
   - **Repository**: `Ideasync`
   - **Branch**: `master` (or `main`)
   - **Path**: `ideas.json`
4. Click **Save Settings**. Any edits, drag-and-drop movements, or schedule updates will now automatically synchronize to your GitHub repository!

---

## 📜 License

Distributed under the MIT License. Built with ❤️ for productive planning.
