// UI renderer for Aether installation walkthrough (pure 2D HTML/CSS/SVG)
export const AETHER_ICON_SVG = `<svg width="48" height="48" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg3" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#090F1E"/>
      <stop offset="100%" stop-color="#172554"/>
    </linearGradient>
    <linearGradient id="waveA" x1="0" y1="0.5" x2="1" y2="0.2">
      <stop offset="0%" stop-color="#34D399"/>
      <stop offset="55%" stop-color="#38BDF8"/>
      <stop offset="100%" stop-color="#818CF8"/>
    </linearGradient>
    <clipPath id="clip3"><rect x="24" y="24" width="464" height="464" rx="112"/></clipPath>
  </defs>
  <rect x="24" y="24" width="464" height="464" rx="112" fill="url(#bg3)"/>
  <g clip-path="url(#clip3)">
    <path d="M-20 326 C 120 226, 220 376, 340 230 C 410 144, 470 144, 530 164 L530 512 L-20 512 Z" fill="url(#waveA)" opacity="0.28"/>
    <path d="M-20 326 C 120 226, 220 376, 340 230 C 410 144, 470 144, 530 164" fill="none" stroke="url(#waveA)" stroke-width="28" stroke-linecap="round"/>
    <circle cx="152" cy="156" r="32" fill="#F8FAFC" opacity="0.94"/>
  </g>
</svg>`;

export function desk(timeStr = "08:00") {
  return `
    <div id="wall"></div>
    <div id="menubar">
      <b>Chrome</b>
      <span>File</span><span>Edit</span><span>View</span><span>History</span><span>Bookmarks</span><span>Profiles</span><span>Window</span><span>Help</span>
      <span class="r"><span>Mon Nov 30</span><span>${timeStr}</span></span>
    </div>
  `;
}

export function browserWin(state) {
  const { scene } = state;
  let bodyHtml = "";

  if (scene === "github") {
    bodyHtml = `
      <div class="gh-head">
        <span class="repo">abaz1d / Aether</span>
        <span class="tag">v2.2.0</span>
        <span style="margin-left:auto;color:#64748B;font-size:13.5px">Releases • Free &amp; Open Source</span>
      </div>
      <div class="gh-body">
        <div class="gh-title">Aether v2.2.0 — Atmospheric Glass New Tab</div>
        <div class="gh-sub">Liquid glass new tab dashboard for Chrome, Brave, Edge, and Firefox.</div>
        <div class="gh-assets">
          <div class="gh-assets-hd"><span>Assets</span><span>2 files</span></div>
          <div class="asset-row ${state.zipHot ? "hot" : ""}" data-a="zip-btn">
            <span class="name">aether-chromium.zip</span>
            <span class="badge">Chrome / Edge / Brave</span>
            <span class="sz">1.7 MB</span>
          </div>
          <div class="asset-row">
            <span class="name">aether-firefox.zip</span>
            <span class="badge">Firefox MV3</span>
            <span class="sz">1.7 MB</span>
          </div>
        </div>
      </div>
      ${
        state.dlPct !== null
          ? `<div class="dl-shelf" data-a="dl-bar">
              <div class="dl-top"><span>${state.dlPct >= 1 ? "Downloaded aether-chromium.zip" : "Downloading aether-chromium.zip..."}</span><span>${Math.round(state.dlPct * 100)}%</span></div>
              <div class="dl-track"><div class="dl-fill" style="width:${Math.round(state.dlPct * 100)}%"></div></div>
            </div>`
          : ""
      }
      ${
        state.folderOpen
          ? `<div class="finder-card" data-a="folder-card">
              <div class="finder-hd"><span>📁</span><span>~/Extensions/aether-chromium</span></div>
              <div class="finder-grid">
                <div class="fitem hi">manifest.json</div>
                <div class="fitem">index.html</div>
                <div class="fitem">service-worker.js</div>
                <div class="fitem">assets/</div>
              </div>
            </div>`
          : ""
      }
    `;
  } else if (scene === "extensions") {
    bodyHtml = `
      <div class="ext-hd">
        <h2>Extensions</h2>
        <div class="ext-search">Search extensions</div>
        <div class="dev-wrap">
          <span>Developer mode</span>
          <div class="toggle ${state.devOn ? "on" : ""}" data-a="dev-toggle"><i></i></div>
        </div>
      </div>
      ${
        state.devOn
          ? `<div class="ext-bar">
              <div class="cbtn ${state.loadHot ? "hot" : ""}" data-a="load-btn">Load unpacked</div>
              <div class="cbtn">Pack extension</div>
              <div class="cbtn">Update</div>
            </div>`
          : ""
      }
      <div class="ext-area">
        ${
          state.installed
            ? `<div class="ext-card" data-a="ext-card">
                <div class="ext-card-top">
                  <div class="ext-icon">${AETHER_ICON_SVG}</div>
                  <div>
                    <div class="ext-name">Aether • Atmospheric Glass New Tab</div>
                    <div class="ext-ver">2.2.0</div>
                    <div class="ext-desc">Liquid glass new tab dashboard with atmospheric clock, dev commit tracker, localhost monitor, weather, and prayer times.</div>
                  </div>
                </div>
                <div class="ext-foot">
                  <div class="ext-btns"><span>Details</span><span>Remove</span></div>
                  <div class="toggle on"><i></i></div>
                </div>
              </div>`
            : `<div style="color:#64748B;font-size:15px;padding:12px 0">Turn on Developer mode and click Load unpacked to add Aether.</div>`
        }
      </div>
      ${
        state.pickerOpen
          ? `<div class="modal-scrim">
              <div class="picker" data-a="picker">
                <div class="picker-hd">Select the extension directory</div>
                <div class="picker-list">
                  <div class="prow"><span>📁</span><span>Documents</span></div>
                  <div class="prow"><span>📁</span><span>Downloads</span></div>
                  <div class="prow ${state.folderSelected ? "sel" : ""}" data-a="picker-row"><span>📁</span><span>aether-chromium</span></div>
                </div>
                <div class="picker-ft">
                  <div class="pbtn">Cancel</div>
                  <div class="pbtn prim ${state.selectHot ? "hot" : ""}" data-a="select-btn">Select</div>
                </div>
              </div>
            </div>`
          : ""
      }
    `;
  } else if (scene === "newtab") {
    bodyHtml = `
      ${
        state.aetherLive
          ? `<div class="aether-nt">
              <div class="aether-omni"><span>🔍</span><span>Search Google or type a dev command...</span></div>
              <div class="aether-grid">
                <div class="glass-card" data-a="dev-card">
                  <div class="gc-hd">Dev Work Cockpit</div>
                  <div class="gc-row"><span>GitHub Commits Today</span><span class="gc-badge">12 commits</span></div>
                  <div class="gc-row"><span>GitLab Merge Requests</span><span>2 open</span></div>
                  <div class="gc-row"><span>localhost:5173 (Vite)</span><span class="gc-badge">Active</span></div>
                </div>
                <div class="glass-card clock-card" data-a="clock-card">
                  <div class="clock-time">08:00</div>
                  <div class="clock-date">Monday, November 30</div>
                  <div class="clock-pill">Atmospheric Glass • Active</div>
                </div>
                <div class="glass-card">
                  <div class="gc-hd">Weather &amp; Prayer</div>
                  <div class="gc-row"><span>Jakarta • Clear Sky</span><span>28°C</span></div>
                  <div class="gc-row"><span>Next Prayer: Dzuhur</span><span class="gc-badge">11:48</span></div>
                  <div class="gc-row"><span>CVE Security Watch</span><span>0 critical</span></div>
                </div>
              </div>
              ${
                state.showFooter
                  ? `<div class="store-foot" data-a="store-foot"><span>★</span> Also free on Microsoft Edge Add-ons &amp; Firefox Add-ons (AMO)</div>`
                  : ""
              }
            </div>`
          : `<div style="height:100%;display:grid;place-items:center;background:#FFFFFF;color:#94A3B8;font-size:22px">New Tab</div>`
      }
      ${
        state.keepPrompt
          ? `<div class="keep-bar" data-a="keep-bar">
              <div class="keep-title">Is this the New Tab page you expected?</div>
              <div class="keep-sub">The extension "Aether • Atmospheric Glass New Tab" changed your New Tab page.</div>
              <div class="keep-actions">
                <div class="kbtn">Change back</div>
                <div class="kbtn prim ${state.keepHot ? "hot" : ""}" data-a="keep-btn">Keep it</div>
              </div>
            </div>`
          : ""
      }
    `;
  }

  return `
    <div class="win" data-a="win">
      <div class="tabbar">
        <div class="lights"><i></i><i></i><i></i></div>
        <div class="tab"><span class="dot"></span><span>${state.tabTitle}</span></div>
        <div class="tab dim"><span>+ New Tab</span></div>
        <div class="newtab-plus">+</div>
      </div>
      <div class="omnibar-row">
        <div class="navbtns"><span>←</span><span>→</span><span>↻</span></div>
        <div class="urlbar ${state.urlFocus ? "focus" : ""}" data-a="urlbar">
          <span class="lock">🔒</span>
          <span>${state.url}</span>
        </div>
        <div class="ext-btn">🧩</div>
      </div>
      <div class="vp">${bodyHtml}</div>
    </div>
  `;
}
