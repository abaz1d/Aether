import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Input } from "glisse";
import { normalizeShortcutUrl } from "../lib/search";
import type { ShortcutItem } from "../types";
import { CloseIcon } from "./Icons";
import { NativeDialog } from "./NativeDialog";

interface ShortcutDialogProps {
  open: boolean;
  editingItem: ShortcutItem | null;
  onClose: () => void;
  onSave: (name: string, url: string, existingId: string | null) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

function ShortcutDialogBody({
  editingItem,
  onClose,
  onSave,
  onDelete,
}: Omit<ShortcutDialogProps, "open">) {
  const [name, setName] = useState(editingItem?.name ?? "");
  const [url, setUrl] = useState(editingItem?.url ?? "");
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => nameRef.current?.focus());
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const validUrl = normalizeShortcutUrl(url);
    if (!trimmedName || !validUrl) return;
    await onSave(trimmedName, validUrl, editingItem?.id ?? null);
    onClose();
  };

  return (
    <>
      <div className="dialog-header">
        <h2 id="shortcutDialogTitle">{editingItem ? "Edit Pintasan" : "Tambah Pintasan"}</h2>
        <Button icon={<CloseIcon />} aria-label="Tutup modal pintasan" onClick={onClose} />
      </div>

      <form className="dialog-body shortcut-form" onSubmit={handleSubmit}>
        <label className="form-field">
          <span>Nama Situs</span>
          <Input
            ref={nameRef}
            value={name}
            onValueChange={setName}
            placeholder="Contoh: GitHub"
            required
            maxLength={30}
          />
        </label>

        <label className="form-field">
          <span>URL</span>
          <Input
            value={url}
            onValueChange={setUrl}
            placeholder="https://github.com"
            required
          />
        </label>

        <div className="dialog-footer">
          {editingItem ? (
            <Button
              destructive
              onClick={async () => {
                await onDelete(editingItem.id);
                onClose();
              }}
            >
              Hapus
            </Button>
          ) : (
            <span />
          )}
          <div className="inline-actions">
            <Button onClick={onClose}>Batal</Button>
            <Button type="submit" variant="filled">
              Simpan
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}

export const ShortcutDialog = memo(function ShortcutDialog({
  open,
  onClose,
  ...rest
}: ShortcutDialogProps) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      className="lg-dialog shortcut-dialog"
      ariaLabelledBy="shortcutDialogTitle"
    >
      {open ? <ShortcutDialogBody onClose={onClose} {...rest} /> : null}
    </NativeDialog>
  );
});
