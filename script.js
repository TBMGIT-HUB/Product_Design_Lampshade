/* ---------- CONFIG: where your folders live ---------- */
const FOLDERS = [
  { id: "cad",        icon: "📐", title: "CAD models",        desc: "SolidWorks parts and assemblies",     path: "files/cad" },
  { id: "sketches",   icon: "✏️", title: "Sketches & ideas",  desc: "D20, symbols, runes, mountains",      path: "files/sketches" },
  { id: "cut-files",  icon: "✂️", title: "Cut files",         desc: "SVG / DXF for Cricut and laser",      path: "files/cut-files" },
  { id: "prototypes", icon: "🗻", title: "Prototypes",        desc: "Paper models and test cuts",          path: "files/prototypes" },
  { id: "final",      icon: "💡", title: "Final result",      desc: "Photos, renders and documentation",   path: "files/final" }
];
/* Fallback if the GitHub API is unavailable: list files by hand in files.json */

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* lamp */
const hero = $("#hero"), lamp = $("#lamp"), hint = $("#hint");
lamp.addEventListener("click", () => {
  const on = hero.classList.toggle("on");
  lamp.setAttribute("aria-pressed", on);
  hint.textContent = on ? "Click again to switch it off" : "Click the lamp to switch it on";
});
addEventListener("scroll", () => {
  const y = Math.min(scrollY, innerHeight);
  $$(".ridge").forEach((r, i) => r.style.transform = `translateY(${-y * (0.05 + i * 0.05)}px)`);
}, { passive: true });

/* images: show dashed placeholder if file missing */
$$(".shot img").forEach(img => {
  const fail = () => img.closest(".shot").classList.add("empty");
  img.addEventListener("error", fail);
  if (img.complete && img.naturalWidth === 0) fail();
});

/* reveal on scroll */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
const observe = () => $$(".panel.active .reveal:not(.in)").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });

/* tabs */
function openTab(name, push = true) {
  if (!$("#" + name)) name = "story";
  $$(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  $$(".panel").forEach(p => p.classList.toggle("active", p.id === name));
  if (push) history.replaceState(null, "", "#" + name);
  observe();
}
$$(".tabs button").forEach(b => b.addEventListener("click", () => {
  openTab(b.dataset.tab);
  const t = $(".tabs").getBoundingClientRect().top + scrollY;
  if (scrollY < t) scrollTo({ top: t, behavior: "smooth" });
}));
addEventListener("hashchange", () => openTab(location.hash.slice(1), false));

/* folders */
const IGNORE = /^(\.gitkeep|\.DS_Store|Thumbs\.db)$/;
const fmt = n => n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : n > 1e3 ? Math.round(n / 1e3) + " KB" : n + " B";

async function ghList(path) {
  const m = location.hostname.match(/^(.+)\.github\.io$/);
  if (!m) throw 0;
  const repo = location.pathname.split("/")[1] || m[1] + ".github.io";
  const r = await fetch(`https://api.github.com/repos/${m[1]}/${repo}/contents/${path}`);
  if (!r.ok) throw 0;
  return (await r.json()).filter(f => f.type === "file").map(f => ({ name: f.name, size: f.size, url: path + "/" + encodeURI(f.name) }));
}
async function manifest() {
  try { const r = await fetch("files.json"); return r.ok ? await r.json() : {}; } catch { return {}; }
}
async function build() {
  const box = $("#folders"), man = await manifest();
  for (const f of FOLDERS) {
    let items;
    try { items = await ghList(f.path); }
    catch { items = (man[f.id] || []).map(x => typeof x === "string" ? { name: x, url: f.path + "/" + encodeURI(x) } : x); }
    items = items.filter(i => !IGNORE.test(i.name));
    const el = document.createElement("div");
    el.className = "folder reveal";
    el.innerHTML = `<button class="fhead" aria-expanded="false"><span class="ficon">${f.icon}</span>
      <span class="ftitle"><h3>${f.title}</h3><span>${f.desc}</span></span>
      <span class="count">${items.length} file${items.length === 1 ? "" : "s"}</span></button>
      <div class="fbody"><div>${items.length
        ? `<ul class="flist">${items.map(i => `<li><a href="${i.url}" target="_blank" rel="noopener" download><span>${i.name}</span><small>${i.size ? fmt(i.size) : "↓"}</small></a></li>`).join("")}</ul>`
        : `<p class="empty-note">Empty for now. Drop files in <code>${f.path}/</code> and push.</p>`}</div></div>`;
    const head = $(".fhead", el);
    head.addEventListener("click", () => {
      const open = el.classList.toggle("open");
      head.setAttribute("aria-expanded", open);
    });
    box.appendChild(el);
  }
  observe();
}
build();
openTab(location.hash.slice(1) || "story", false);
