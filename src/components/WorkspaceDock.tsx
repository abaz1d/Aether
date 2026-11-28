import { memo, useMemo, useState, type FormEvent } from "react";
import { Button, Input, TabBar, type TabBarItem } from "glisse";
import { getFaviconUrl } from "../lib/search";
import type { ShortcutItem, TodoItem, WorkspaceTabId } from "../types";
import {
  CloseIcon,
  EditIcon,
  PinIcon,
  PlusIcon,
  ShortcutsTabIcon,
  SparklesTabIcon,
  TodoTabIcon,
} from "./Icons";

interface WorkspaceDockProps {
  activeTab: WorkspaceTabId;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
  onTabChange: (tab: WorkspaceTabId) => void;
  onEditShortcut: (item: ShortcutItem | null) => void;
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onPinTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
}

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

const TAB_ITEMS: TabBarItem[] = [
  { value: "shortcuts", label: "Pintasan", icon: <ShortcutsTabIcon /> },
  { value: "ai", label: "AI Tools", icon: <SparklesTabIcon /> },
  { value: "todo", label: "To-Do", icon: <TodoTabIcon /> },
];

function FaviconBadge({ url, fallback }: { url: string; fallback: string }) {
  const [failed, setFailed] = useState(false);
  const faviconUrl = getFaviconUrl(url);

  if (!faviconUrl || failed) {
    return <span>{fallback}</span>;
  }

  return (
    <img
      src={faviconUrl}
      alt=""
      width={24}
      height={24}
      loading="lazy"
      decoding="async"
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth === 0) setFailed(true);
      }}
      onError={() => setFailed(true)}
    />
  );
}

const TodoForm = memo(function TodoForm({ onAdd }: { onAdd: (text: string) => void }) {
  const [draft, setDraft] = useState("");

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAdd(trimmed);
    setDraft("");
  };

  return (
    <form className="todo-form" onSubmit={handleSubmit}>
      <Input
        className="todo-input"
        value={draft}
        onValueChange={setDraft}
        placeholder="Tambah tugas hari ini..."
        maxLength={140}
        aria-label="Tugas baru"
      />
      <Button type="submit" variant="filled">
        Tambah
      </Button>
    </form>
  );
});

export const WorkspaceDock = memo(function WorkspaceDock({
  activeTab,
  shortcuts,
  todos,
  onTabChange,
  onEditShortcut,
  onAddTodo,
  onToggleTodo,
  onPinTodo,
  onDeleteTodo,
}: WorkspaceDockProps) {
  const sortedTodos = useMemo(
    () => [...todos].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    [todos],
  );

  return (
    <section className="workspace-section" aria-label="Pintasan dan Produktivitas">
      <div className="lg-panel workspace-panel" role="tabpanel" aria-label={activeTab}>
        {activeTab === "shortcuts" ? (
          <div className="shortcuts-grid">
            {shortcuts.map((item) => (
              <a key={item.id} className="shortcut-card" href={item.url}>
                <div className="shortcut-icon-box">
                  <FaviconBadge
                    url={item.url}
                    fallback={(item.name || "?").charAt(0).toUpperCase()}
                  />
                </div>
                <span className="shortcut-label">{item.name}</span>
                <button
                  type="button"
                  className="shortcut-edit-btn"
                  aria-label={`Edit ${item.name}`}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    onEditShortcut(item);
                  }}
                >
                  <EditIcon />
                </button>
              </a>
            ))}

            <button
              type="button"
              className="shortcut-card shortcut-add-card"
              onClick={() => onEditShortcut(null)}
            >
              <div className="shortcut-icon-box" aria-hidden="true">
                <PlusIcon />
              </div>
              <span className="shortcut-label">Tambah</span>
            </button>
          </div>
        ) : null}

        {activeTab === "ai" ? (
          <div className="ai-tools-grid">
            {AI_TOOLS.map((tool) => (
              <a key={tool.name} className="ai-card" href={tool.url}>
                <div className="ai-badge">
                  <FaviconBadge url={tool.url} fallback={tool.abbr} />
                </div>
                <div className="ai-meta">
                  <strong>{tool.name}</strong>
                  <span>{tool.tag}</span>
                </div>
              </a>
            ))}
          </div>
        ) : null}

        {activeTab === "todo" ? (
          <div className="todo-panel">
            <TodoForm onAdd={onAddTodo} />

            <ul className="todo-list" aria-live="polite">
              {sortedTodos.length === 0 ? (
                <p className="todo-empty">
                  Belum ada tugas. Tambahkan tugas atau pengingat harianmu di atas.
                </p>
              ) : (
                sortedTodos.map((todo) => (
                  <li key={todo.id} className={`todo-item${todo.done ? " is-done" : ""}`}>
                    <input
                      type="checkbox"
                      className="todo-checkbox"
                      checked={Boolean(todo.done)}
                      aria-label={`Tandai ${todo.text}`}
                      onChange={() => onToggleTodo(todo.id)}
                    />
                    <span className="todo-text">{todo.text}</span>
                    <button
                      type="button"
                      className={`todo-action-btn${todo.pinned ? " is-pinned" : ""}`}
                      title={todo.pinned ? "Lepas pin" : "Sematkan tugas"}
                      aria-label={todo.pinned ? "Lepas pin" : "Sematkan tugas"}
                      onClick={() => onPinTodo(todo.id)}
                    >
                      <PinIcon />
                    </button>
                    <button
                      type="button"
                      className="todo-action-btn"
                      title="Hapus tugas"
                      aria-label="Hapus tugas"
                      onClick={() => onDeleteTodo(todo.id)}
                    >
                      <CloseIcon />
                    </button>
                  </li>
                ))
              )}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="workspace-dock-bar">
        <TabBar
          className="workspace-tab-bar"
          aria-label="Panel Produktivitas"
          items={TAB_ITEMS}
          value={activeTab}
          onValueChange={(val) => onTabChange(val as WorkspaceTabId)}
        />
      </div>
    </section>
  );
});
