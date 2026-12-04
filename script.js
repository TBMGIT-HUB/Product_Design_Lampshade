const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const IGNORE = /^(\.gitkeep|\.DS_Store|Thumbs\.db)$/i;
const IMG = /\.(jpe?g|png|webp|gif|avif)$/i;
const norm = s => s.normalize("NFC").toLowerCase();
const fmt = n => n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : n > 1e3 ? Math.round(n / 1e3) + " KB" : n + " B";
const pretty = n => n.replace(/[-_]+/g, " ").replace(/([a-z])(\d)/gi, "$1 $2").replace(/^./, c => c.toUpperCase());

/* ---------- lamp ---------- */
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

/* ---------- lightbox ---------- */
const lb = $("#lb");
document.addEventListener("click", e => {
  const img = e.target.closest(".shot img, .thumbs img");
  if (img && img.src && !img.closest(".empty")) { $("img", lb).src = img.src; lb.classList.add("show"); }
  else if (e.target.closest("#lb")) lb.classList.remove("show");
});
addEventListener("keydown", e => e.key === "Escape" && lb.classList.remove("show"));

/* ---------- reveal & tabs ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .1 });
const observe = () => $$(".panel.active .reveal:not(.in)").forEach((el, i) => { el.style.transitionDelay = (i % 4) * 70 + "ms"; io.observe(el); });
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

/* ---------- GitHub listing (auto) with files.json fallback ---------- */
const gh = (() => {
  const m = location.hostname.match(/^(.+)\.github\.io$/);
  if (!m) return null;
  return { owner: m[1], repo: location.pathname.split("/")[1] || m[1] + ".github.io" };
})();
async function ghDir(path) {
  if (!gh) throw 0;
  const r = await fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${path}`);
  if (!r.ok) throw 0;
  return (await r.json()).map(f => ({ name: f.name, type: f.type, size: f.size, url: path + "/" + encodeURI(f.name) }));
}
let MAN = {};
const manifest = fetch("files.json").then(r => r.ok ? r.json() : {}).then(j => MAN = j).catch(() => {});

/* ---------- images/ : fill slots by base name (any extension) ---------- */
async function fillImages() {
  await manifest;
  let list = [];
  try { list = (await ghDir("images")).filter(f => IMG.test(f.name)); }
  catch { list = (MAN.images || []).map(n => ({ name: n, url: "images/" + encodeURI(n) })); }
  $$("[data-base]").forEach(fig => {
    const base = fig.dataset.base, img = $("img", fig);
    fig.dataset.name = base;
    const hit = list.find(f => norm(f.name.replace(/\.[^.]+$/, "")) === norm(base));
    const tries = hit ? [hit.url] : ["jpg", "jpeg", "png", "JPG", "PNG", "webp"].map(e => "images/" + encodeURI(base) + "." + e);
    let i = 0;
    const next = () => { if (i < tries.length) img.src = tries[i++]; else fig.classList.add("empty"); };
    img.addEventListener("error", next);
    next();
  });
}

/* ---------- files/ : folders ---------- */
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });
async function build() {
  await manifest;
  let names;
  try { names = (await ghDir("files")).filter(f => f.type === "dir").map(f => f.name); }
  catch { names = Object.keys(MAN).filter(k => k !== "images"); }
  if (!names.length) names = ["prototype1", "prototype2", "prototype3", "prototype4"];
  names.sort(natural);

  const box = $("#folders"), pg = $("#protoGallery");
  let anyProtoImg = false;
  for (const name of names) {
    const path = "files/" + name;
    let items;
    try { items = (await ghDir(path)).filter(f => f.type === "file"); }
    catch { items = (MAN[name] || []).map(x => typeof x === "string" ? { name: x, url: path + "/" + encodeURI(x) } : x); }
    items = items.filter(i => !IGNORE.test(i.name));
    const imgs = items.filter(i => IMG.test(i.name)), others = items.filter(i => !IMG.test(i.name));

    const el = document.createElement("div");
    el.className = "folder reveal";
    el.innerHTML = `<button class="fhead" aria-expanded="false"><span class="ficon">📁</span>
      <span class="ftitle"><h3>${pretty(name)}</h3><span>files/${name}</span></span>
      <span class="count">${items.length} file${items.length === 1 ? "" : "s"}</span></button>
      <div class="fbody"><div>
        ${imgs.length ? `<div class="thumbs">${imgs.map(i => `<img src="${i.url}" alt="${i.name}" loading="lazy">`).join("")}</div>` : ""}
        ${others.length ? `<ul class="flist">${others.map(i => `<li><a href="${i.url}" target="_blank" rel="noopener" download><span>${i.name}</span><small>${i.size ? fmt(i.size) : "↓"}</small></a></li>`).join("")}</ul>` : ""}
        ${items.length ? "" : `<p class="empty-note">Empty for now. Drop files in <code>${path}/</code> and push.</p>`}
      </div></div>`;
    const head = $(".fhead", el);
    head.addEventListener("click", () => head.setAttribute("aria-expanded", el.classList.toggle("open")));
    box.appendChild(el);

    if (/^prototype/i.test(name) && imgs.length) {
      anyProtoImg = true;
      const g = document.createElement("div");
      g.className = "pgroup reveal";
      g.innerHTML = `<h4>${pretty(name)}</h4><div class="thumbs" style="padding:0">${imgs.map(i => `<img src="${i.url}" alt="${i.name}" loading="lazy">`).join("")}</div>`;
      pg.appendChild(g);
    }
  }
  if (!anyProtoImg) pg.innerHTML = `<p class="empty-note" style="padding:0">Photos of each prototype appear here automatically once you add images to <code>files/prototype1</code>…<code>prototype4</code>.</p>`;
  observe();
}
fillImages();
build();
openTab(location.hash.slice(1) || "story", false);
