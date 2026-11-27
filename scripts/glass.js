/* ==========================================================================
   Liquid Glass Micro-Interactions (Zero-Dependency)
   ========================================================================== */

(() => {
  /**
   * Track pointer position over glass controls (.lg-glass:not(.lg-dialog)) for specular reflection.
   */
  function initGlassSheen() {
    let pendingRaf = 0;
    let lastEvent = null;

    document.addEventListener(
      "pointermove",
      (event) => {
        lastEvent = event;
        if (pendingRaf) return;
        pendingRaf = requestAnimationFrame(() => {
          pendingRaf = 0;
          const ev = lastEvent;
          if (!ev || !(ev.target instanceof Element)) return;
          const glass = ev.target.closest(".lg-glass:not(.lg-dialog)");
          if (!glass) return;
          const rect = glass.getBoundingClientRect();
          const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100;
          const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 100;
          glass.style.setProperty("--lg-x", `${x.toFixed(1)}%`);
          glass.style.setProperty("--lg-y", `${y.toFixed(1)}%`);
        });
      },
      { passive: true }
    );

    document.addEventListener("pointerdown", (event) => {
      if (!(event.target instanceof Element)) return;
      const glass = event.target.closest(".lg-glass:not(.lg-dialog)");
      if (glass) glass.setAttribute("data-pressed", "true");
    });

    const clearPressed = () => {
      document
        .querySelectorAll(".lg-glass[data-pressed]")
        .forEach((el) => el.removeAttribute("data-pressed"));
    };

    window.addEventListener("pointerup", clearPressed, { passive: true });
    window.addEventListener("pointercancel", clearPressed, { passive: true });
  }

  /**
   * Measure and position the sliding thumb inside a .lg-segmented control.
   */
  function updateSegmentedThumb(container) {
    if (!container) return;
    const activeTab = container.querySelector(
      '.lg-tab[aria-checked="true"], .lg-tab[aria-selected="true"]'
    );
    if (!activeTab) return;
    const x = activeTab.offsetLeft - 3;
    const w = activeTab.offsetWidth;
    container.style.setProperty("--thumb-x", `${Math.max(0, x)}px`);
    container.style.setProperty("--thumb-w", `${Math.max(32, w)}px`);
  }

  function initSegmentedControls() {
    const refreshAll = () => {
      document.querySelectorAll(".lg-segmented").forEach(updateSegmentedThumb);
    };

    requestAnimationFrame(refreshAll);
    window.addEventListener("resize", refreshAll, { passive: true });

    // Re-position thumbs whenever a dialog opens
    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.attributeName === "open" && m.target.hasAttribute("open")) {
          requestAnimationFrame(() => {
            m.target.querySelectorAll(".lg-segmented").forEach(updateSegmentedThumb);
          });
        }
      }
    });
    document.querySelectorAll("dialog").forEach((dlg) => {
      observer.observe(dlg, { attributes: true });
    });
  }

  /**
   * Light-dismiss fallback for native <dialog> across Chromium versions
   * plus close button delegation.
   */
  function initDialogs() {
    document.addEventListener("click", (event) => {
      const closeBtn = event.target.closest("[data-close-dialog]");
      if (closeBtn) {
        const dlg = document.getElementById(closeBtn.dataset.closeDialog);
        if (dlg && dlg.open) dlg.close();
        return;
      }

      const dlg = event.target;
      if (dlg instanceof HTMLDialogElement && dlg.open && dlg.getAttribute("closedby") === "any") {
        // Click landed on dialog backdrop outside its inner box
        const rect = dlg.getBoundingClientRect();
        const clickedInDialog =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        if (!clickedInDialog || dlg.classList.contains("prayer-alert-dialog")) {
          if (!event.target.closest(".prayer-alert-card")) {
            dlg.close();
          }
        }
      }
    });
  }

  window.GlassUI = {
    init() {
      initGlassSheen();
      initSegmentedControls();
      initDialogs();
    },
    updateSegmentedThumb,
  };
})();
