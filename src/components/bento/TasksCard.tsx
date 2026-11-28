import { memo, useMemo, useState, type FormEvent } from "react";
import { Button, Input } from "glisse";
import type { TodoItem } from "../../types";
import { CloseIcon, PinIcon, TodoTabIcon } from "../Icons";

interface TasksCardProps {
  todos: TodoItem[];
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onPinTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
}

export const TasksCard = memo(function TasksCard({
  todos,
  onAddTodo,
  onToggleTodo,
  onPinTodo,
  onDeleteTodo,
}: TasksCardProps) {
  const [draft, setDraft] = useState("");

  const sortedTodos = useMemo(
    () => [...todos].sort((a, b) => Number(b.pinned) - Number(a.pinned)),
    [todos],
  );
  const pendingCount = todos.filter((t) => !t.done).length;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAddTodo(trimmed);
    setDraft("");
  };

  return (
    <article className="lg-panel bento-tile tile-tasks" aria-label="Task Harian">
      <div className="bento-header">
        <div className="bento-title-group">
          <span className="bento-icon-badge" aria-hidden="true">
            <TodoTabIcon />
          </span>
          <div>
            <h2 className="section-title">Task Harian</h2>
            <p className="bento-sub-info">
              {pendingCount} aktif • {todos.length} total
            </p>
          </div>
        </div>
      </div>

      <form className="todo-form compact" onSubmit={handleSubmit}>
        <Input
          className="todo-input"
          value={draft}
          onValueChange={setDraft}
          placeholder="Tambah task..."
          maxLength={140}
          aria-label="Tugas baru"
        />
        <Button type="submit" variant="filled" className="bento-chip-btn">
          Tambah
        </Button>
      </form>

      <ul className="todo-list mosaic-scroll-list" aria-live="polite">
        {sortedTodos.length === 0 ? (
          <p className="todo-empty">Belum ada task hari ini.</p>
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
    </article>
  );
});
