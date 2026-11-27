/* ==========================================================================
   Multi-Engine Search Module
   ========================================================================== */

(() => {
  const ENGINES = {
    google: {
      label: "Google",
      url: "https://www.google.com/search?q=",
    },
    duckduckgo: {
      label: "DuckDuckGo",
      url: "https://duckduckgo.com/?q=",
    },
    youtube: {
      label: "YouTube",
      url: "https://www.youtube.com/results?search_query=",
    },
    bing: {
      label: "Bing",
      url: "https://www.bing.com/search?q=",
    },
    wikipedia: {
      label: "Wikipedia",
      url: "https://id.wikipedia.org/wiki/Special:Search?search=",
    },
  };

  function looksLikeUrl(value) {
    if (/\s/.test(value)) return false;
    if (/^https?:\/\//i.test(value)) return true;
    if (/^localhost(:\d+)?(\/|$)/i.test(value)) return true;
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+([:/?#].*)?$/i.test(value);
  }

  function init(settings) {
    const form = document.getElementById("searchForm");
    const input = document.getElementById("searchInput");
    const clearBtn = document.getElementById("searchClearBtn");
    const segmented = document.getElementById("engineSegmented");
    if (!form || !input || !segmented) return;

    let activeEngine = ENGINES[settings.searchEngine] ? settings.searchEngine : "google";

    function syncEngineUI() {
      const engine = ENGINES[activeEngine];
      input.placeholder = `Cari di ${engine.label} atau ketik URL... (Tekan /)`;
      segmented.querySelectorAll(".lg-tab").forEach((tab) => {
        const isCurrent = tab.dataset.engine === activeEngine;
        tab.setAttribute("aria-checked", String(isCurrent));
      });
      window.GlassUI?.updateSegmentedThumb(segmented);
    }

    function syncClearBtn() {
      if (clearBtn) clearBtn.hidden = input.value.length === 0;
    }

    segmented.addEventListener("click", async (event) => {
      const btn = event.target.closest(".lg-tab[data-engine]");
      if (!btn) return;
      activeEngine = btn.dataset.engine;
      syncEngineUI();
      input.focus();
      await window.AppStorage.saveSettings({ searchEngine: activeEngine });
    });

    input.addEventListener("input", syncClearBtn);

    clearBtn?.addEventListener("click", () => {
      input.value = "";
      syncClearBtn();
      input.focus();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const query = input.value.trim();
      if (!query) return;

      if (looksLikeUrl(query)) {
        const targetUrl = /^https?:\/\//i.test(query) ? query : `https://${query}`;
        window.location.href = targetUrl;
        return;
      }

      const engine = ENGINES[activeEngine] || ENGINES.google;
      window.location.href = `${engine.url}${encodeURIComponent(query)}`;
    });

    // Quick focus shortcut with "/"
    document.addEventListener("keydown", (event) => {
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        input.focus();
      }
    });

    syncEngineUI();
    syncClearBtn();
  }

  window.SearchModule = { init };
})();
