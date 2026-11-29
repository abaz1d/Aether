import { useEffect, useRef, useState, type ReactNode } from "react";
import { supportsTopLayerExit, waitElementAnimations } from "../lib/presence";

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  className?: string;
  ariaLabelledBy: string;
  children: ReactNode;
}

export function NativeDialog({
  open,
  onClose,
  className,
  ariaLabelledBy,
  children,
}: NativeDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const [mounted, setMounted] = useState(open);
  if (open && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      dialog.removeAttribute("data-closing");
      if (!dialog.open) {
        dialog.showModal();
      }
      return;
    }

    if (!mounted) return;

    let cancelled = false;
    const finishClose = async () => {
      if (dialog.open) {
        if (supportsTopLayerExit()) {
          dialog.close();
        } else {
          dialog.setAttribute("data-closing", "");
          await waitElementAnimations(dialog, true);
          if (cancelled || !dialog.hasAttribute("data-closing")) return;
          dialog.removeAttribute("data-closing");
          if (dialog.open) dialog.close();
          setMounted(false);
          return;
        }
      }
      await waitElementAnimations(dialog, true);
      if (!cancelled) {
        setMounted(false);
      }
    };

    void finishClose();
    return () => {
      cancelled = true;
    };
  }, [open, mounted]);

  // Intercept native cancel (Esc / closedby) when top-layer discrete exit isn't supported
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      if (!supportsTopLayerExit() && e.cancelable) {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    dialog.addEventListener("cancel", onCancel);
    return () => dialog.removeEventListener("cancel", onCancel);
  }, []);

  // Fallback light-dismiss only when native `closedby` isn't supported
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        if (supportsTopLayerExit()) {
          dialog.close();
        } else {
          onCloseRef.current();
        }
      }
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const shouldRender = open || mounted;

  return (
    <dialog
      ref={ref}
      className={className}
      closedby="any"
      aria-labelledby={ariaLabelledBy}
      onClose={onClose}
    >
      {shouldRender ? children : null}
    </dialog>
  );
}
