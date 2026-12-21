"use strict";

const API = String(window.__POLARIS_PUBLIC_API__ || "").replace(/\/+$/, "");
const POLL_MS = API ? 2000 : 30000;
const $ = (id) => document.getElementById(id);
let etag = "";
let lastSequence = 0;
let stopped = false;
let timer = 0;

const fallback = {
  eyebrow: "Polaris Client",
  headline: "Schneller unterwegs in Kirka.",
  intro: "Ein fokussierter Desktop-Client mit den Werkzeugen, dem Aussehen und den Leistungsoptionen, die an einen Ort gehören.",
  downloadNote: "Lade den Normal Client für dein System herunter. Windows- und Linux-Builds sind verfügbar; die macOS-Builds sind nicht signiert.",
  footerNote: "Polaris Client ist ein unabhängiges Projekt und steht in keiner Verbindung zu Kirka.io.",
  showChangelog: true,
  downloads: {
    linuxAppImage: "https://github.com/ItzAriez/polaris-client-download/releases/latest/download/PolarisClient-3.1.0-linux-x86_64.AppImage",
    linuxDeb: "https://github.com/ItzAriez/polaris-client-download/releases/latest/download/PolarisClient-3.1.0-linux-amd64.deb",
    windowsSetup: "https://github.com/ItzAriez/polaris-client-download/releases/latest/download/PolarisClient-Portable-3.1.0-win-x64.exe",
    windowsPortable: "https://github.com/ItzAriez/polaris-client-download/releases/latest/download/PolarisClient-Portable-3.1.0-win-x64.exe",
    macArm: "https://github.com/ItzAriez/polaris-client-download/releases/latest/download/PolarisClient-3.1.0-mac-arm64.zip",
    macIntel: "https://github.com/ItzAriez/polaris-client-download/releases/latest/download/PolarisClient-3.1.0-mac-x64.zip",
  },
};

function luminance(hex) {
  const m = /^#?([a-f0-9]{6})$/i.exec(String(hex || ""));
  if (!m) return 0;
  const value = m[1];
  const parts = [0, 2, 4].map((i) => {
    const c = parseInt(value.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
}

function contrastInk(hex) {
  const l = luminance(hex);
  return (l + 0.05) / 0.05 > 1.05 / (l + 0.05) ? "#09070f" : "#ffffff";
}

function safeHttps(value) {
  try { const u = new URL(String(value)); return u.protocol === "https:" ? u.href : ""; } catch { return ""; }
}

function setText(id, value) {
  const el = $(id);
  if (el && typeof value === "string" && value.trim()) el.textContent = value;
}

function applyTheme(payload) {
  const root = document.documentElement;
  const c = payload.colors || {};
  const map = {
    "--bg": c.background, "--surface": c.surface, "--surface-alt": c.surfaceAlt,
    "--text": c.text, "--muted": c.textMuted, "--border": c.border,
    "--accent": c.accent, "--success": c.success, "--danger": c.danger,
  };
  for (const [name, value] of Object.entries(map)) {
    if (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)) root.style.setProperty(name, value);
  }
  if (typeof c.accent === "string" && /^#[0-9a-f]{6}$/i.test(c.accent)) root.style.setProperty("--accent-ink", contrastInk(c.accent));
  if (payload.layout && Number.isInteger(payload.layout.radiusPx)) root.style.setProperty("--radius", `${Math.max(0, Math.min(24, payload.layout.radiusPx))}px`);
  if (payload.layout && Number.isInteger(payload.layout.borderPx)) root.style.setProperty("--border-width", `${Math.max(0, Math.min(3, payload.layout.borderPx))}px`);
  const font = payload.typography && typeof payload.typography.font === "string" ? payload.typography.font.replace(/[^a-zA-Z0-9 -]/g, "") : "";
  if (font) root.style.setProperty("--font-body", `"${font}", "Segoe UI", system-ui, -apple-system, sans-serif`);
  const bgLum = typeof c.background === "string" ? luminance(c.background) : 0;
  const dark = bgLum < 0.35;
  root.style.colorScheme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && typeof c.background === "string") meta.setAttribute("content", c.background);
}

function applyBranding(payload) {
  const b = payload.branding || {};
  const name = typeof b.name === "string" && b.name.trim() ? b.name.trim() : "Polaris Client";
  setText("brand-name", name);
  setText("footer-name", name);
  if (typeof b.tagline === "string" && b.tagline.trim()) setText("brand-tagline", b.tagline);
  document.title = `${name} – Download`;
  const mark = $("brand-mark");
  if (mark) {
    const letter = name.replace(/[^A-Za-z0-9]/g, "").slice(0, 1).toUpperCase() || "P";
    if (payload.logoUrl) {
      const url = safeHttps(new URL(payload.logoUrl, `${API}/`).href);
      if (url) {
        mark.textContent = "";
        const img = document.createElement("img");
        img.src = url;
        img.alt = `${name} logo`;
        mark.appendChild(img);
        const footerMark = document.querySelector(".footer .mark");
        if (footerMark) { footerMark.textContent = ""; footerMark.appendChild(img.cloneNode(true)); }
      }
    } else mark.textContent = letter;
  }
}

function applyWebsite(payload) {
  const site = payload.site && typeof payload.site === "object" ? payload.site : fallback;
  const s = { ...fallback, ...site, downloads: { ...fallback.downloads, ...(site.downloads || {}) } };
  setText("site-eyebrow", s.eyebrow);
  setText("hero-title", s.headline);
  setText("hero-intro", s.intro);
  setText("download-note", s.downloadNote);
  setText("footer-note", s.footerNote);

  for (const a of document.querySelectorAll("[data-download]")) {
    const url = safeHttps(s.downloads[a.dataset.download]);
    if (url) { a.href = url; a.hidden = false; } else a.hidden = true;
  }

  const platform = /Mac/i.test(navigator.platform) ? "mac" : /Linux/i.test(navigator.platform) ? "linux" : "windows";
  const primary = $("primary-download");
  if (primary) {
    if (platform === "mac") { primary.href = safeHttps(s.downloads.macArm) || "#downloads"; primary.textContent = "Für macOS herunterladen"; }
    else if (platform === "linux") { primary.href = safeHttps(s.downloads.linuxAppImage) || "#downloads"; primary.textContent = "Für Linux herunterladen"; }
    else { primary.href = safeHttps(s.downloads.windowsSetup) || "#downloads"; primary.textContent = "Für Windows herunterladen"; }
  }

  const showChanges = s.showChangelog !== false;
  $("changes").hidden = !showChanges;
  $("nav-changes").hidden = !showChanges;

  renderChangelog(payload.changelog || []);
  renderLinks(payload.links || []);
}

function renderChangelog(entries) {
  const box = $("changelog");
  if (!box) return;
  box.textContent = "";
  if (!Array.isArray(entries) || !entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "Noch keine Änderungen veröffentlicht.";
    box.appendChild(empty);
    return;
  }
  for (const entry of [...entries].reverse()) {
    if (!entry || typeof entry !== "object") continue;
    const article = document.createElement("article");
    article.className = "release";
    const meta = document.createElement("div");
    meta.className = "release-meta";
    const seq = document.createElement("strong");
    seq.textContent = `Update #${Number(entry.sequence) || "–"}`;
    const date = document.createElement("span");
    const d = new Date(entry.at);
    date.textContent = Number.isNaN(d.getTime()) ? "" : new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "short", year: "numeric" }).format(d);
    meta.append(seq, date);
    const body = document.createElement("div");
    const h3 = document.createElement("h3");
    h3.textContent = String(entry.title || "Client update");
    body.appendChild(h3);
    if (Array.isArray(entry.changes) && entry.changes.length) {
      const ul = document.createElement("ul");
      for (const change of entry.changes.slice(0, 12)) {
        const li = document.createElement("li");
        li.textContent = String(change);
        ul.appendChild(li);
      }
      body.appendChild(ul);
    }
    article.append(meta, body);
    box.appendChild(article);
  }
}

function renderLinks(links) {
  const box = $("quick-links");
  if (!box) return;
  box.textContent = "";
  const valid = links.filter((l) => l && typeof l.label === "string" && safeHttps(l.url));
  $("links").hidden = valid.length === 0;
  $("nav-links").hidden = valid.length === 0;
  if (!valid.length) return;
  for (const link of valid) {
    const a = document.createElement("a");
    a.className = "link-card";
    a.href = safeHttps(link.url);
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    const strong = document.createElement("strong");
    strong.textContent = link.label;
    const host = document.createElement("span");
    try { host.textContent = new URL(a.href).hostname.replace(/^www\./, ""); } catch { host.textContent = "Öffnen"; }
    a.append(strong, host);
    box.appendChild(a);
  }
}

function setLive(online, payload) {
  const status = $("live-status");
  const label = $("live-label");
  const state = $("sync-state");
  if (status) status.classList.toggle("is-offline", !online);
  if (label) label.textContent = online ? "Live" : "Offline";
  if (state) {
    if (online && payload) {
      const time = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit" }).format(new Date());
      state.textContent = `Synchronisiert · Update #${payload.sequence} · ${time}`;
    } else state.textContent = "Verbindung wird wiederhergestellt";
  }
}

function apply(payload) {
  if (!payload || typeof payload !== "object") return;
  applyTheme(payload);
  applyBranding(payload);
  applyWebsite(payload);
  lastSequence = Number(payload.sequence) || 0;
  document.body.dataset.sequence = String(lastSequence);
}

async function load() {
  if (stopped) return;
  if (!API) {
    // No live site service: show the state of the signed client updates in this repository.
    try {
      const r = await fetch(`updates/v1/bundle?t=${Date.now()}`, { cache: "no-store" });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const env = await r.json();
      const bytes = Uint8Array.from(atob(env.payload), (c) => c.charCodeAt(0));
      const bundle = JSON.parse(new TextDecoder().decode(bytes));
      if (bundle.theme) applyTheme(bundle.theme);
      applyWebsite({});
      lastSequence = Number(bundle.sequence) || 0;
      document.body.dataset.sequence = String(lastSequence);
      setLive(true, bundle);
    } catch {
      setLive(false);
    }
    return;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const headers = { accept: "application/json" };
    if (etag) headers["if-none-match"] = etag;
    const response = await fetch(`${API}/v1/public/site`, { headers, cache: "no-store", signal: controller.signal, mode: "cors" });
    if (response.status === 304) { setLive(true, { sequence: lastSequence }); return; }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const nextEtag = response.headers.get("etag");
    if (nextEtag) etag = nextEtag;
    const payload = await response.json();
    apply(payload);
    setLive(true, payload);
  } catch {
    setLive(false);
  } finally {
    clearTimeout(timeout);
  }
}

async function loop() {
  await load();
  if (!stopped) timer = setTimeout(loop, POLL_MS);
}

for (const item of document.querySelectorAll(".nav-item")) {
  item.addEventListener("click", () => {
    for (const other of document.querySelectorAll(".nav-item")) other.classList.remove("is-active");
    item.classList.add("is-active");
  });
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    const id = entry.target.id;
    for (const item of document.querySelectorAll(".nav-item")) item.classList.toggle("is-active", item.getAttribute("href") === `#${id}`);
  }
}, { rootMargin: "-30% 0px -60% 0px" });
for (const id of ["download", "changes", "links"]) {
  const section = $(id);
  if (section) observer.observe(section);
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !stopped) {
    clearTimeout(timer);
    void loop();
  }
});

window.addEventListener("pagehide", () => { stopped = true; clearTimeout(timer); }, { once: true });

void loop();
