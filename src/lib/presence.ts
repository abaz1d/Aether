import { useEffect, useRef, useState } from "react";

let supportsDisplayTransition: boolean | undefined;

export function canTransitionDisplay(): boolean {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}

export function supportsTopLayerExit(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

export function waitElementAnimations(
  el: Element,
  subtree = false,
  timeoutMs = 500,
): Promise<void> {
  if (typeof el.getAnimations !== "function") return Promise.resolve();
  const animations = el.getAnimations({ subtree });
  if (animations.length === 0) return Promise.resolve();
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    Promise.allSettled(animations.map((a) => a.finished)).then(() => undefined),
    new Promise<void>((resolve) => {
      timer = setTimeout(resolve, timeoutMs);
    }),
  ]).finally(() => {
    if (timer !== undefined) clearTimeout(timer);
  });
}

export function useAnimatedPresence<T extends HTMLElement>(open: boolean) {
  const [mounted, setMounted] = useState(open);
  const ref = useRef<T>(null);

  if (open && !mounted) {
    setMounted(true);
  }

  useEffect(() => {
    if (open || !mounted) return;
    const el = ref.current;
    if (!el) {
      setMounted(false);
      return;
    }
    let cancelled = false;
    void waitElementAnimations(el).then(() => {
      if (!cancelled) setMounted(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, mounted]);

  return {
    mounted: open || mounted,
    closing: !open && mounted,
    ref,
  };
}
