/* ==========================================================================
   Productivity Widgets: Shortcuts, AI Tools & To-Do List
   ========================================================================== */

(() => {
  const AI_TOOLS = [
    { name: "ChatGPT", url: "https://chatgpt.com", tag: "OpenAI", abbr: "GP" },
    { name: "Gemini", url: "https://gemini.google.com", tag: "Google", abbr: "Ge" },
    { name: "Claude", url: "https://claude.ai", tag: "Anthropic", abbr: "Cl" },
    { name: "DeepSeek", url: "https://chat.deepseek.com", tag: "DeepSeek", abbr: "DS" },
    { name: "Perplexity", url: "https://www.perplexity.ai", tag: "Search AI", abbr: "Px" },
    { name: "Copilot", url: "https://copilot.microsoft.com", tag: "Microsoft", abbr: "Cp" },
    { name: "Grok", url: "https://grok.com", tag: "xAI", abbr: "Gk" },
    { name: "NotebookLM", url: "https://notebooklm.google.com", tag: "Research", abbr: "NL" },
  ];

  let shortcuts = [];
  let todos = [];
  let editingShortcutId = null;

  function normalizeUrl(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
      const parsed = new URL(candidate);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
    } catch {
      return "";
    }
  }

  function getFaviconUrl(url) {
    try {
      const host = new URL(url).hostname;
      return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
    } catch {
      return "";
    }
  }

  function renderShortcuts() {
    const grid = document.getElementById("shortcutsGrid");
    if (!grid) return;
    grid.replaceChildren();

    for (const item of shortcuts) {
      const card = document.createElement("a");
      card.className = "shortcut-card";
      card.href = item.url;

      const iconBox = document.createElement("div");
      iconBox.className = "shortcut-icon-box";
      const faviconUrl = getFaviconUrl(item.url);

      if (faviconUrl) {
        const img = document.createElement("img");
        img.src = faviconUrl;
        img.alt = "";
        img.width = 24;
        img.height = 24;
        img.addEventListener("error", () => {
          iconBox.textContent = (item.name || "?").charAt(0).toUpperCase();
        });
        iconBox.appendChild(img);
      } else {
        iconBox.textContent = (item.name || "?").charAt(0).toUpperCase();
      }

      const label = document.createElement("span");
      label.className = "shortcut-label";
      label.textContent = item.name;

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "shortcut-edit-btn";
      editBtn.setAttribute("aria-label", `Edit ${item.name}`);
      editBtn.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.5a1.5 1.5 0 0 1 2.12 2.12L5.5 12.75l-3 .75.75-3 8.25-8z"/></svg>';
      editBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        openShortcutDialog(item);
      });

      card.append(iconBox, label, editBtn);
      grid.appendChild(card);
    }

    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "shortcut-card shortcut-add-card";
    addBtn.innerHTML =
      '<div class="shortcut-icon-box" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M8 3v10M3 8h10"/></svg></div><span class="shortcut-label">Tambah</span>';
    addBtn.addEventListener("click", () => openShortcutDialog(null));
    grid.appendChild(addBtn);
  }

  function openShortcutDialog(item) {
    const dlg = document.getElementById("shortcutDialog");
    const title = document.getElementById("shortcutDialogTitle");
    const nameInput = document.getElementById("shortcutNameInput");
    const urlInput = document.getElementById("shortcutUrlInput");
    const deleteBtn = document.getElementById("deleteShortcutBtn");
    if (!dlg || !nameInput || !urlInput) return;

    editingShortcutId = item ? item.id : null;
    title.textContent = item ? "Edit Pintasan" : "Tambah Pintasan";
    nameInput.value = item ? item.name : "";
    urlInput.value = item ? item.url : "";
    deleteBtn.hidden = !item;
    dlg.showModal();
    nameInput.focus();
  }

  function renderAiTools() {
    const grid = document.getElementById("aiToolsGrid");
    if (!grid) return;
    grid.replaceChildren();

    for (const tool of AI_TOOLS) {
      const card = document.createElement("a");
      card.className = "ai-card";
      card.href = tool.url;

      const badge = document.createElement("div");
      badge.className = "ai-badge";
      const faviconUrl = getFaviconUrl(tool.url);
      if (faviconUrl) {
        const img = document.createElement("img");
        img.src = faviconUrl;
        img.alt = "";
        img.width = 20;
        img.height = 20;
        img.addEventListener("error", () => {
          badge.textContent = tool.abbr;
        });
        badge.appendChild(img);
      } else {
        badge.textContent = tool.abbr;
      }

      const meta = document.createElement("div");
      meta.className = "ai-meta";
      const strong = document.createElement("strong");
      strong.textContent = tool.name;
      const span = document.createElement("span");
      span.textContent = tool.tag;

      meta.append(strong, span);
      card.append(badge, meta);
      grid.appendChild(card);
    }
  }

  function renderTodos() {
    const list = document.getElementById("todoList");
    if (!list) return;
    list.replaceChildren();

    if (todos.length === 0) {
      const empty = document.createElement("p");
      empty.className = "todo-empty";
      empty.textContent = "Belum ada tugas. Tambahkan tugas atau pengingat harianmu di atas.";
      list.appendChild(empty);
      return;
    }

    const sorted = [...todos].sort((a, b) => Number(b.pinned) - Number(a.pinned));
    for (const todo of sorted) {
      const li = document.createElement("li");
      li.className = `todo-item${todo.done ? " is-done" : ""}`;

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "todo-checkbox";
      checkbox.checked = Boolean(todo.done);
      checkbox.setAttribute("aria-label", `Tandai ${todo.text}`);
      checkbox.addEventListener("change", async () => {
        todo.done = checkbox.checked;
        await window.AppStorage.setRaw("todos", todos);
        renderTodos();
      });

      const text = document.createElement("span");
      text.className = "todo-text";
      text.textContent = todo.text;

      const pinBtn = document.createElement("button");
      pinBtn.type = "button";
      pinBtn.className = `todo-action-btn${todo.pinned ? " is-pinned" : ""}`;
      pinBtn.title = todo.pinned ? "Lepas pin" : "Sematkan tugas";
      pinBtn.setAttribute("aria-label", todo.pinned ? "Lepas pin" : "Sematkan tugas");
      pinBtn.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><path d="M9.828.722a.5.5 0 0 1 .354.146l4.95 4.95a.5.5 0 0 1 0 .707c-.48.48-1.072.588-1.503.588-.177 0-.335-.018-.46-.039l-3.134 3.134a6 6 0 0 1 .16 1.013c.046.702-.032 1.687-.72 2.375a.5.5 0 0 1-.707 0l-2.829-2.828-3.182 3.182c-.195.195-1.219.902-1.414.707s.512-1.22.707-1.414l3.182-3.182-2.828-2.829a.5.5 0 0 1 0-.707c.688-.688 1.673-.767 2.375-.72a6 6 0 0 1 1.013.16l3.134-3.133a3 3 0 0 1-.04-.461c0-.43.108-1.022.589-1.503a.5.5 0 0 1 .353-.146z"/></svg>';
      pinBtn.addEventListener("click", async () => {
        todo.pinned = !todo.pinned;
        await window.AppStorage.setRaw("todos", todos);
        renderTodos();
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "todo-action-btn";
      delBtn.title = "Hapus tugas";
      delBtn.setAttribute("aria-label", "Hapus tugas");
      delBtn.innerHTML =
        '<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
      delBtn.addEventListener("click", async () => {
        todos = todos.filter((t) => t.id !== todo.id);
        await window.AppStorage.setRaw("todos", todos);
        renderTodos();
      });

      li.append(checkbox, text, pinBtn, delBtn);
      list.appendChild(li);
    }
  }

  async function loadDataAndRender() {
    shortcuts = await window.AppStorage.getRaw(
      "shortcuts",
      structuredClone(window.AppStorage.DEFAULT_SHORTCUTS)
    );

    const today = new Date().toISOString().slice(0, 10);
    const lastTodoDate = await window.AppStorage.getRaw("todoLastDate", today);
    let savedTodos = await window.AppStorage.getRaw("todos", []);

    // Daily cleanup for completed unpinned tasks (inspired by MaterialYouNewTab)
    if (lastTodoDate !== today) {
      savedTodos = savedTodos
        .filter((t) => t.pinned || !t.done)
        .map((t) => (t.pinned ? { ...t, done: false } : t));
      await window.AppStorage.setRaw("todos", savedTodos);
      await window.AppStorage.setRaw("todoLastDate", today);
    }
    todos = savedTodos;

    renderShortcuts();
    renderAiTools();
    renderTodos();
  }

  async function init(settings) {
    const segmented = document.getElementById("workspaceSegmented");
    const panels = {
      shortcuts: document.getElementById("panelShortcuts"),
      ai: document.getElementById("panelAiTools"),
      todo: document.getElementById("panelTodo"),
    };

    function switchTab(panelKey) {
      const targetKey = panels[panelKey] ? panelKey : "shortcuts";
      segmented?.querySelectorAll(".lg-tab").forEach((tab) => {
        tab.setAttribute("aria-selected", String(tab.dataset.panel === targetKey));
      });
      for (const [key, panel] of Object.entries(panels)) {
        if (panel) panel.hidden = key !== targetKey;
      }
      window.GlassUI?.updateSegmentedThumb(segmented);
    }

    segmented?.addEventListener("click", async (event) => {
      const btn = event.target.closest(".lg-tab[data-panel]");
      if (!btn) return;
      const key = btn.dataset.panel;
      switchTab(key);
      await window.AppStorage.saveSettings({ activeWorkspaceTab: key });
    });

    // Shortcut Form
    document.getElementById("shortcutForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const name = document.getElementById("shortcutNameInput").value.trim();
      const url = normalizeUrl(document.getElementById("shortcutUrlInput").value);
      if (!name || !url) return;

      if (editingShortcutId) {
        shortcuts = shortcuts.map((s) =>
          s.id === editingShortcutId ? { ...s, name, url } : s
        );
      } else {
        shortcuts.push({ id: `sc-${Date.now()}`, name, url });
      }
      await window.AppStorage.setRaw("shortcuts", shortcuts);
      renderShortcuts();
      document.getElementById("shortcutDialog")?.close();
    });

    document.getElementById("deleteShortcutBtn")?.addEventListener("click", async () => {
      if (!editingShortcutId) return;
      shortcuts = shortcuts.filter((s) => s.id !== editingShortcutId);
      await window.AppStorage.setRaw("shortcuts", shortcuts);
      renderShortcuts();
      document.getElementById("shortcutDialog")?.close();
    });

    // To-Do Form
    document.getElementById("todoForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = document.getElementById("todoInput");
      const text = input.value.trim();
      if (!text) return;
      todos.push({
        id: `td-${Date.now()}`,
        text,
        done: false,
        pinned: false,
      });
      input.value = "";
      await window.AppStorage.setRaw("todos", todos);
      renderTodos();
    });

    switchTab(settings.activeWorkspaceTab || "shortcuts");
    await loadDataAndRender();
  }

  window.WidgetsModule = { init, reload: loadDataAndRender };
})();
