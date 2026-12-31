{
const $ = s => document.querySelector(s), view = $("#view");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const ls = { get(k, d) { try { return JSON.parse(localStorage.getItem("psalter." + k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem("psalter." + k, JSON.stringify(v)) } catch {} } };
const slug = s => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const toast = t => { const e = $("#toast"); e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), 2200) };
const copy = async t => { try { await navigator.clipboard.writeText(t); toast("Copied") } catch { toast("Copying is blocked here. Select the text instead.") } };
const link = (u, t) => /^https:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);

/* ---------- data ---------- */
const files = {};
const load = f => files[f] ??= fetch("data/" + f).then(r => { if (!r.ok) throw Error(f); return r.json() }).catch(e => { delete files[f]; throw e });
// commentary comes five psalms to a file
const comments = n => load(`c/${Math.floor((n - 1) / 5)}.json`).then(o => o[n] || []);
const EDS = { KJV:["King James","1769"], ASV:["American Standard","1901"], BSB:["Berean Standard","2020s"], YLT:["Young's Literal","1898"], Webster:["Webster","1833"], Geneva1599:["Geneva","1599"], DRC:["Douay-Rheims","Challoner"], Wycliffe:["Wycliffite","c. 1395"], WLC:["Hebrew","Leningrad"], VulgClementine:["Latin Vulgate","1592"] };
const NAMES = { "Gregory the Dialogist":"Gregory the Great", "Lucius Caecilius Firmianus Lactantius":"Lactantius", "Tyrannius Rufinus":"Rufinus" };
const nm = p => NAMES[p] || p, yr = y => !y || y > 2100 ? "date unknown" : "c. " + y;
const SPANS = { a:["Before 325", 0, 325], b:["325 to 600", 326, 600], c:["600 to 1500", 601, 1500], d:["After 1500", 1501, 2100] };
let people = {};
const bookOf = n => n <= 41 ? 1 : n <= 72 ? 2 : n <= 89 ? 3 : n <= 106 ? 4 : 5;
const psChip = (n, v) => `<a class="chip" href="#psalm-${n}${v ? "-" + v : ""}">Psalm ${n}${v ? ":" + v : ""}</a>`;

/* ---------- what the reader saves: one document per note, highlight, shelf entry or reading mark ---------- */
const store = { items: ls.get("items", {}), pending: ls.get("pending", {}), col: null, state: "local", subs: new Set() };
const keep = () => { ls.set("items", store.items); ls.set("pending", store.pending) };
const val = id => store.items[id]?.v ?? null;
let timer, busy = false;
function put(id, v) { store.items[id] = { v, t: Date.now() }; store.pending[id] = 1; keep(); clearTimeout(timer); timer = setTimeout(flush, 700) }
async function flush() {
  if (!store.col || busy) return; busy = true;
  try {
    for (const id of Object.keys(store.pending)) {
      const it = store.items[id], ref = store.col.doc(id);
      if (!it || it.v === null) await ref.delete(); else await ref.set({ v: it.v, t: it.t });
      if (store.items[id]?.t === it?.t) { delete store.pending[id]; if (it && it.v === null) delete store.items[id]; }
    }
    store.state = "synced";
  } catch { store.state = "error" }
  busy = false; keep(); saveLine();
  if (store.state === "synced" && Object.keys(store.pending).length) { clearTimeout(timer); timer = setTimeout(flush, 700) }
}
const saveText = () => ({ local: "Saved in this browser only.", synced: "Saved privately to your account.", error: "Saved in this browser. Your account copy could not be updated yet." })[store.state];
const saveLine = () => document.querySelectorAll(".saveline").forEach(e => e.textContent = saveText());
(async () => {
  try {
    const db = await window.claude?.use?.("db"), user = await window.claude?.use?.("user"), id = await user?.id?.();
    if (!db || !id) return;
    store.col = db.collection("data/users/" + id);
    store.col.onSnapshot(s => {
      const next = {}; s.docs.forEach(d => { next[d.id] = { ...d.data() } });
      if (s.metadata?.fromCache && !s.docs.length) return;
      for (const k in store.pending) next[k] = store.items[k];
      const changed = JSON.stringify(next) !== JSON.stringify(store.items);
      store.items = next; if (store.state !== "error") store.state = "synced"; keep(); saveLine();
      if (changed && document.activeElement?.tagName !== "TEXTAREA") store.subs.forEach(f => f());
    }, () => { store.state = "error"; saveLine() });
    flush();
  } catch { store.state = "local" }
})();

/* ---------- navigation ---------- */
const ICON = { home:'<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>', psalms:'<path d="M12 6c-2-2-5-2-9-2v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zv14"/>', history:'<path d="M5 3v18M5 6h13l-3 3 3 3H5M5 17h8"/>', library:'<path d="M4 4h4v16H4zM8 4h4v16H8zM13 5l4-1 4 15-4 1z"/>', search:'<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 6 6"/>', notes:'<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h3"/>' };
const NAV = [["home","Home"],["psalms","Psalms"],["history","History"],["library","Library"],["search","Search"],["notes","Notes"]];
const drawNav = cur => $("#rail").innerHTML = NAV.map(([k, t]) => `<a href="#${k}" ${k === cur ? 'aria-current="page"' : ""}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${t}</a>`).join("");
const parseRef = s => { const m = s.trim().match(/^(?:ps(?:a|alm|alms)?\.?\s*)?(\d{1,3})(?:\s*[:.\s]\s*(\d{1,3}))?$/i); return m && +m[1] >= 1 && +m[1] <= 150 ? [+m[1], +m[2] || 0] : null };
$("#jump").addEventListener("submit", e => { e.preventDefault(); const s = $("#jumpbox").value.trim(), r = parseRef(s); if (!s) return;
  if (r) location.hash = `psalm-${r[0]}${r[1] ? "-" + r[1] : ""}`; else { find.q = s; keepFind(); location.hash === "#search" ? Search() : location.hash = "search" } $("#jumpbox").blur() });

/* ---------- home ---------- */
const PLAN = "1-5,6-8,9-11,12-14,15-17,18,19-21,22-23,24-26,27-29,30-31,32-34,35-36,37,38-40,41-43,44-46,47-49,50-52,53-55,56-58,59-61,62-64,65-67,68,69-70,71-72,73-74,75-77,78,79-81,82-85,86-88,89,90-92,93-94,95-97,98-101,102-103,104,105,106,107,108-109,110-113,114-115,116-118,119:1-32,119:33-72,119:73-104,119:105-144,119:145-176,120-125,126-131,132-135,136-138,139-141,142-143,144-146,147-150".split(",");
const span = s => { if (s.includes(":")) return `<a class="chip" href="#psalm-119-${s.split(/[:-]/)[1]}">Psalm ${s.replace("-", " to ")}</a>`; const [a, b = a] = s.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => psChip(a + i)).join("") };
const INITIAL = `<svg viewBox="0 0 420 440" preserveAspectRatio="xMidYMid slice" role="img" aria-label="An illuminated letter B, the first letter of Beatus vir, which opens Psalm 1 in Latin">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#f8dc84"/><stop offset="1" stop-color="#d59a24"/></linearGradient><clipPath id="up"><path d="M168 82h56c54 0 78 26 78 62s-26 60-78 60h-56z"/></clipPath><clipPath id="lo"><path d="M168 238h64c60 0 88 26 88 64s-28 62-88 62h-64z"/></clipPath></defs>
<rect x="38" y="22" width="344" height="400" fill="url(#g)"/><rect x="50" y="34" width="320" height="376" fill="#1d3f8f"/><path d="M50 410 370 34v376z" fill="#19377e"/>
<g fill="none" stroke="#7f9ce6" stroke-width="3" opacity=".7"><path d="M62 70c30-30 60 0 36 18s-40-14-18-24M62 380c30 26 62-2 36-18s-42 12-18 22M356 60c-26-14-44 14-24 26s32-12 16-20M358 210c-24-6-30 22-10 26s18-22 6-20M356 384c-24 18-48-4-28-20s34 12 18 18"/></g>
<g clip-path="url(#up)"><rect x="160" y="74" width="160" height="140" fill="#bf2f1c"/><g fill="none" stroke="#f8dc84" stroke-width="6" stroke-linecap="round"><path d="M168 204c10-60 60-110 100-84 28 20 6 62-26 52-24-8-14-40 6-34"/><path d="M190 150c-14-22 0-46 18-50M232 112c4-16 18-26 34-26"/></g><g fill="#3f8f5a"><path d="M206 98c14-10 24 0 18 14-12 2-20-4-18-14zM186 152c-16 0-22 14-10 22 10-2 14-12 10-22zM272 178c14-2 20 12 10 20-12-2-16-12-10-20z"/></g></g>
<g clip-path="url(#lo)"><rect x="160" y="230" width="170" height="140" fill="#bf2f1c"/>
<g stroke="#f8dc84" stroke-width="7" fill="none" stroke-linecap="round"><path d="M206 256c-12 34-10 62 6 86M212 342c30 10 52 2 66-14M206 256c18-14 34 10 50 2s18-14 26-6M282 252c10 26 8 54-4 76"/></g><g stroke="#fff3c9" stroke-width="2.500"><path d="M218 258v82M231 261v84M244 262v84M257 259v82M269 254v80"/></g></g>
<path fill="url(#g)" fill-rule="evenodd" d="M100 58h132c70 0 102 34 102 82 0 38-20 64-58 74 48 8 76 38 76 86 0 58-40 90-114 90H100v-22l28-10V90l-28-10zM168 82v122h56c52 0 78-24 78-60s-24-62-78-62zm0 156v126h64c60 0 88-24 88-62s-28-64-88-64z"/>
<g fill="none" stroke="#9b6a12" stroke-width="2.500"><path d="M140 96v256M156 96v256"/></g><g fill="#fff3c9"><circle cx="148" cy="120" r="5"/><circle cx="148" cy="172" r="5"/><circle cx="148" cy="224" r="5"/><circle cx="148" cy="276" r="5"/><circle cx="148" cy="328" r="5"/></g></svg>`;
function Home() {
  drawNav("home");
  const day = Math.min(new Date().getDate(), 30), last = ls.get("last", 0), tot = Array(151).fill(0);
  for (const p in people) for (const n in people[p].ps) tot[n] += people[p].ps[n];
  const max = Math.max(...tot), top = tot.map((c, n) => [c, n]).sort((a, b) => b[0] - a[0]).slice(0, 5), sum = tot.reduce((a, b) => a + b, 0);
  view.innerHTML = `<div class="hero">${INITIAL}<div><h1>The Psalms in the life of the church</h1><p>Read any psalm beside the Christians who prayed, preached and sang it, from the apostles to today.</p>
  <div class="row"><a class="btn main" href="#psalm-${last || 1}">${last ? "Continue at Psalm " + last : "Start with Psalm 1"}</a><a class="btn" href="#history">Scroll the history</a><a class="btn" href="#library">Find books</a></div></div></div>
  <div class="pad in two"><section><h2>Today's psalms, day ${day}</h2><p class="soft">The prayer book's monthly round: the whole Psalter every 30 days.</p><div><b>Morning</b><div class="row">${span(PLAN[day * 2 - 2])}</div></div><div><b>Evening</b><div class="row">${span(PLAN[day * 2 - 1])}</div></div></section>
  <section><h2>Good places to begin</h2><ul class="list"><li><a href="#library-marcellinus">Athanasius on which psalm to pray when</a></li><li><a href="#psalm-22">Psalm 22, the psalm of the cross</a></li><li><a href="#psalm-46">Psalm 46, from Luther's hymn to the Scottish Psalter</a></li><li><a href="#writer-augustine-of-hippo">Augustine, who preached on every psalm</a></li></ul></section></div>
  <div class="pad in stack" style="padding-top:0"><h2>Psalm ${top[0][1]} drew the most comment in this library</h2><div class="bars" role="img" aria-label="Number of excerpts on each psalm">${tot.slice(1).map((c, i) => `<a href="#psalm-${i + 1}" tabindex="-1" class="${top.some(t => t[1] === i + 1) ? "top" : ""}" style="height:${c / max * 100}%" title="Psalm ${i + 1}: ${c} excerpts"></a>`).join("")}</div><div class="axis"><span>Psalm 1</span><span>50</span><span>100</span><span>150</span></div>
  <p class="soft">${sum.toLocaleString()} excerpts from ${Object.keys(people).length} writers and early church documents, from Clement of Rome to Alexander Maclaren, are in this library. The five highest are Psalms ${top.map(t => `${t[1]} (${t[0]})`).join(", ")}.</p></div>`;
}

/* ---------- list of psalms ---------- */
let kind = "";
function Psalms() {
  drawNav("psalms");
  const sec = [1, 2, 3, 4, 5].map(b => { const L = PSALMS.map((p, i) => [i + 1, ...p]).filter(p => bookOf(p[0]) === b && (!kind || p[2] === kind)); return L.length ? `<h2>Book ${["One","Two","Three","Four","Five"][b - 1]}</h2><div class="pgrid">${L.map(p => `<a href="#psalm-${p[0]}"><b>${p[0]}</b><span>${esc(p[1])}<br><span class="soft small">${p[2]}</span></span></a>`).join("")}</div>` : "" }).join("");
  view.innerHTML = `<div class="pad in"><h1>All 150 psalms</h1><div class="row" style="margin:16px 0">${["", ...Object.keys(KINDS)].map(k => `<button class="chip" data-k="${k}" aria-pressed="${k === kind}">${k || "All kinds"}</button>`).join("")}</div>${kind ? `<p style="margin-bottom:24px">${KINDS[kind]}</p>` : ""}${sec}</div>`;
  view.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { kind = b.dataset.k; Psalms() });
}

/* ---------- the workspace: reader and study tools ---------- */
const W = { n: 1, v: 0, ed: ls.get("ed", "KJV"), tab: "com", who: "", when: "", sort: "verse", show: 30, side: "read", cmp: ls.get("cmp", ["KJV", "Geneva1599", "DRC", "WLC"]) };
if (!EDS[W.ed]) W.ed = "KJV";
document.documentElement.style.setProperty("--fs", ls.get("fs", 18) + "px");
const HEAD = /^(To the|For the|A (Psalm|Prayer|Song|Maschil|Michtam|psalm|Contemplation|song)|An? [Ii]nstruction|Maschil|Michtam|Shiggaion|Of |David|Upon|Al-|O?n |By David|To victorie|The (psalm|title|prayer))/i, MORE = /^(When |Upon|To |A |Of |Set |According|For |Maschil|Michtam|On |\()/;
// English editions keep the psalm's heading inside verse 1: set it apart in italics
function heading(ed, t) {
  if (["WLC", "DRC", "Wycliffe", "VulgClementine"].includes(ed)) return ["", t];
  const parts = t.split(/(?<=\.)\s+/); let i = 0;
  while (i < parts.length - 1 && (i ? MORE.test(parts[i]) && !/^When (the LORD|Israel|I )/i.test(parts[i]) : HEAD.test(parts[i]))) i++;
  return [parts.slice(0, i).join(" "), parts.slice(i).join(" ")];
}
const author = t => { const h = t.slice(0, 260); return /Moses/.test(h.slice(0, 40)) ? "Moses" : /Ethan the/.test(h) ? "Ethan the Ezrahite" : /Heman the/.test(h) ? "the sons of Korah, Heman" : /sons of Korah/.test(h) ? "the sons of Korah" : /(of|for) Asaph|Asaph\./.test(h) ? "Asaph" : /(of|for) Solomon/.test(h) ? "Solomon" : /^(.{0,120})(of|for|even a Psalm of) David\b/.test(h) && !/^Lord, remember/i.test(h) || /^David/.test(h) ? "David" : "" };

async function Psalm(n, v) {
  drawNav("psalms"); if (n !== W.n) { W.who = W.when = ""; } if (n !== W.n || v !== W.v) W.show = 30;
  W.n = n; W.v = v; ls.set("last", n);
  view.innerHTML = `<div class="work" data-side="${W.side}"><section class="pane read" aria-label="Psalm text"><div class="bar">
  <button class="btn sq" id="prev" aria-label="Previous psalm" ${n < 2 ? "disabled" : ""}>←</button><select id="pick" aria-label="Psalm">${PSALMS.map((_, i) => `<option value="${i + 1}" ${i + 1 === n ? "selected" : ""}>Psalm ${i + 1}</option>`).join("")}</select><button class="btn sq" id="next" aria-label="Next psalm" ${n > 149 ? "disabled" : ""}>→</button>
  <select id="ed" aria-label="Edition">${Object.entries(EDS).map(([k, e]) => `<option value="${k}" ${k === W.ed ? "selected" : ""}>${e[0]}, ${e[1]}</option>`).join("")}</select><button class="btn sq" id="less" aria-label="Smaller text">A−</button><button class="btn sq" id="more" aria-label="Larger text">A+</button></div><div class="body" id="text"><p class="soft">Loading…</p></div></section>
  <div class="grip" id="grip" role="separator" aria-orientation="vertical" aria-label="Resize panels" tabindex="0"></div>
  <section class="pane study" aria-label="Study tools"><div class="bar tabs" role="tablist">${[["com","Commentary"],["about","History and use"],["cmp","Compare"],["xref","Cross references"],["note","Notes"]].map(([k, t]) => `<button role="tab" data-tab="${k}">${t}</button>`).join("")}</div><div class="body" id="study"></div></section>
  <div class="flip"><button data-side="read">Read</button><button data-side="study">Study</button></div></div>`;
  const go = m => location.hash = "psalm-" + m;
  $("#prev").onclick = () => go(n - 1); $("#next").onclick = () => go(n + 1); $("#pick").onchange = e => go(e.target.value);
  $("#ed").onchange = e => { W.ed = e.target.value; ls.set("ed", W.ed); Text() };
  const size = d => { const s = Math.min(28, Math.max(15, ls.get("fs", 18) + d)); ls.set("fs", s); document.documentElement.style.setProperty("--fs", s + "px") };
  $("#less").onclick = () => size(-1.5); $("#more").onclick = () => size(1.5);
  view.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { W.tab = b.dataset.tab; Study() });
  view.querySelectorAll(".flip button").forEach(b => b.onclick = () => side(b.dataset.side)); side(W.side);
  const work = $(".work"), grip = $("#grip"), split = p => { p = Math.min(75, Math.max(25, p)); work.style.setProperty("--split", p + "%"); ls.set("split", p) };
  split(ls.get("split", 48));
  grip.onpointerdown = e => grip.setPointerCapture(e.pointerId);
  grip.onpointermove = e => { if (grip.hasPointerCapture(e.pointerId)) { const r = work.getBoundingClientRect(); split((e.clientX - r.left) / r.width * 100) } };
  grip.onkeydown = e => { const d = { ArrowLeft: -4, ArrowRight: 4 }[e.key]; if (d) split(ls.get("split", 48) + d) };
  await Promise.all([Text(true), Study()]);
}
function side(s) { W.side = s; const w = $(".work"); if (!w) return; w.dataset.side = s; w.querySelectorAll(".flip button").forEach(b => b.setAttribute("aria-pressed", b.dataset.side === s)) }

async function Text(jump) {
  const n = W.n, ed = W.ed, box = $("#text"); let d;
  try { d = await load(ed + ".json") } catch { box.innerHTML = `<p>This edition did not load. <button class="lk" id="again">Try again</button></p>`; $("#again").onclick = () => Text(jump); return }
  if (n !== W.n || ed !== W.ed || !$("#text")) return;
  const [lab, L] = d[n - 1], rtl = ed === "WLC";
  box.innerHTML = `<h1>Psalm ${n}</h1><p>${esc(PSALMS[n - 1][0])}</p>${String(lab) !== String(n) ? `<p class="soft small">Numbered Psalm ${lab} in this edition.</p>` : ""}<div class="text" ${rtl ? 'dir="rtl" lang="he"' : ed === "VulgClementine" ? 'lang="la"' : ""}>${L.map(([a, k, t], i) => { const [h, r] = i ? ["", t] : heading(ed, t); const hl = val(`hl-${n}-${k}`); return `<div class="v ${hl ? "hl" + (+hl || 1) : ""}" role="button" tabindex="0" data-v="${k}">${h ? `<i>${esc(h)}</i><br>` : ""}<sup>${a}</sup><span>${esc(r)}</span>${k && val(`note-${n}-${k}`) ? ' <span class="mark">note</span>' : ""}</div>` }).join("")}</div><div id="act"></div>`;
  box.querySelectorAll(".v").forEach(e => { const f = () => { const k = +e.dataset.v; if (String(getSelection())) return; pick(k === W.v ? 0 : k) }; e.onclick = f; e.onkeydown = x => { if (x.key === "Enter" || x.key === " ") { x.preventDefault(); f() } } });
  mark(jump);
}
function pick(v) { W.v = v; W.show = 30; history.replaceState(null, "", `#psalm-${W.n}${v ? "-" + v : ""}`); mark(); Study() }
function mark(jump) {
  const box = $("#text"); if (!box) return; let first;
  box.querySelectorAll(".v").forEach(e => { const on = W.v && +e.dataset.v === W.v; e.classList.toggle("on", !!on); e.setAttribute("aria-pressed", !!on); if (on && !first) first = e });
  if (jump && first) first.scrollIntoView({ block: "center" });
  const a = $("#act"); if (!a) return; if (!W.v) { a.className = ""; a.innerHTML = ""; return }
  a.className = "act"; a.innerHTML = `<b>Verse ${W.v}</b>${[1, 2, 3, 4].map(i => `<button class="sw" style="background:var(--h${i})" data-h="${i}" aria-label="Highlight ${["yellow","green","blue","pink"][i - 1]}"></button>`).join("")}<button data-h="0">Clear</button><button id="cp">Copy</button><button id="nt">Note</button><button id="cm">Commentary</button>`;
  a.querySelectorAll("[data-h]").forEach(b => b.onclick = () => { const h = +b.dataset.h; put(`hl-${W.n}-${W.v}`, h || null); box.querySelectorAll(`.v[data-v="${W.v}"]`).forEach(e => { e.classList.remove("hl1", "hl2", "hl3", "hl4"); if (h) e.classList.add("hl" + h) }) });
  $("#cp").onclick = async () => { const d = await load(W.ed + ".json"); copy(d[W.n - 1][1].filter(x => x[1] === W.v).map((x, i) => i || W.v > 1 ? x[2] : heading(W.ed, x[2])[1]).join(" ") + ` (Psalm ${W.n}:${W.v}, ${EDS[W.ed][0]})`) };
  $("#nt").onclick = () => { W.tab = "note"; side("study"); Study() }; $("#cm").onclick = () => { W.tab = "com"; side("study"); Study() };
}

function quote(e, n, words) {
  const long = e.q.length > 900, t = long ? e.q.slice(0, 700).replace(/\s+\S*$/, "") + "…" : e.q;
  return `<article class="q"><header><a href="#writer-${slug(e.p)}">${esc(nm(e.p))}</a><span class="soft small">${yr(e.y)} ${esc(e.x)}</span><a class="small" href="#psalm-${n}-${e.a}">${n}:${e.a}${e.z !== e.a ? "–" + (e.z > 200 ? "end" : e.z) : ""}</a></header><blockquote>${words ? lit(t, words) : esc(t)}</blockquote><footer>${long ? '<button class="lk full">Read all</button>' : ""}<button class="lk cpy">Copy</button>${link(e.u, e.t || "Source")}</footer></article>`;
}
function wire(root, list, n) {
  root.querySelectorAll(".q").forEach((el, i) => { const e = list[i], f = el.querySelector(".full"); if (f) f.onclick = () => { el.querySelector("blockquote").textContent = e.q; f.remove() };
    el.querySelector(".cpy").onclick = () => copy(`${e.q}\n\n${nm(e.p)}${e.t ? ", " + e.t : ""}, on Psalm ${e.n || n}:${e.a}\n${e.u}`) });
}
async function Study() {
  const box = $("#study"); if (!box) return; const n = W.n, v = W.v, tab = W.tab, stale = () => n !== W.n || v !== W.v || tab !== W.tab || !box.isConnected;
  view.querySelectorAll("[data-tab]").forEach(b => { const on = b.dataset.tab === tab; b.setAttribute("aria-selected", on); if (on) { const p = b.parentElement; p.scrollLeft = Math.max(0, b.offsetLeft - p.offsetLeft - 60) } }); box.scrollTop = 0;
  const place = v ? `Psalm ${n}:${v}` : `Psalm ${n}`;
  try {
  if (tab === "com") {
    box.innerHTML = '<p class="soft">Loading commentary…</p>'; const all = await comments(n); if (stale()) return;
    const at = v ? all.filter(e => e.a <= v && e.z >= v) : all, whos = {}; at.forEach(e => whos[e.p] = (whos[e.p] || 0) + 1);
    if (W.who && !whos[W.who]) W.who = "";
    const inSpan = e => !W.when || (e.y >= SPANS[W.when][1] && e.y <= SPANS[W.when][2]);
    const L = at.filter(e => (!W.who || e.p === W.who) && inSpan(e)); if (v) L.sort((a, b) => (a.z - a.a) - (b.z - b.a) || a.y - b.y); if (W.sort === "date") L.sort((a, b) => a.y - b.y);
    box.innerHTML = `<div class="stack"><h2>${place}: ${L.length} ${L.length === 1 ? "excerpt" : "excerpts"}</h2>${v ? '<div><button class="lk" id="allv">Show the whole psalm</button></div>' : '<p class="soft">Select a verse to see only what was said about it.</p>'}<div class="row">
    <select id="who" aria-label="Writer"><option value="">All writers</option>${Object.entries(whos).sort((a, b) => b[1] - a[1]).map(([p, c]) => `<option value="${esc(p)}" ${p === W.who ? "selected" : ""}>${esc(nm(p))} (${c})</option>`).join("")}</select>
    <select id="when" aria-label="Period"><option value="">All dates</option>${Object.entries(SPANS).map(([k, s]) => `<option value="${k}" ${k === W.when ? "selected" : ""}>${s[0]}</option>`).join("")}</select>
    <select id="sort" aria-label="Order"><option value="verse">By verse</option><option value="date" ${W.sort === "date" ? "selected" : ""}>Oldest first</option></select></div></div><div style="margin-top:16px">${L.slice(0, W.show).map(e => quote(e, n)).join("") || "<p>Nothing here from these writers. Try all writers and dates, or the links under History and use.</p>"}</div>${L.length > W.show ? `<button class="btn" id="more2">Show ${Math.min(30, L.length - W.show)} more of ${L.length - W.show}</button>` : ""}`;
    wire(box, L, n); for (const k of ["who", "when", "sort"]) $("#" + k).onchange = e => { W[k] = e.target.value; W.show = 30; Study() };
    if ($("#allv")) $("#allv").onclick = () => pick(0);
    if ($("#more2")) $("#more2").onclick = async () => { const y = box.scrollTop; W.show += 30; await Study(); box.scrollTop = y };
  } else if (tab === "about") {
    const k = (await load("KJV.json"))[n - 1][1]; if (stale()) return;
    const [t, kd] = PSALMS[n - 1], who = author(k[0][2]), ev = EVENTS.filter(e => e[5].includes(n)), nt = NT.filter(x => x[0] === n), sg = SUNG.filter(x => x[0] === n);
    const calv = n <= 35 ? [1, "08"] : n <= 66 ? [2, "09"] : n <= 92 ? [3, "10"] : n <= 118 ? [4, "11"] : [5, "12"], mac = n <= 38 ? [1, 42445] : n <= 89 ? [2, 42488] : [3, 44027];
    const pad = String(n).padStart(3, "0"), full = [["Spurgeon, The Treasury of David", `https://www.sacred-texts.com/bib/cmt/tod/psa${pad}.htm`], [`Calvin, Commentary, volume ${calv[0]}`, `https://ccel.org/ccel/calvin/calcom${calv[1]}.html`], ["Neale and Littledale, medieval commentary", `https://www.studylight.org/commentaries/eng/nlp/psalms-${n}.html`], [`Maclaren, Expositor's Bible, volume ${mac[0]}`, `https://www.gutenberg.org/ebooks/${mac[1]}`], ["Watts, The Psalms of David Imitated", "https://www.gutenberg.org/ebooks/13166"]];
    box.innerHTML = `<div class="stack"><h2>${esc(t)}</h2><p><b>${kd}.</b> ${KINDS[kd]}</p><p>Book ${bookOf(n)} of the Psalter, ${k.length} verses. ${who ? `The heading names ${who}.` : "The heading names no author."}</p>${(LORE[n] || []).map(x => `<p>${x}</p>`).join("")}
    ${nt.length ? `<h3>In the New Testament</h3><ul class="list">${nt.map(x => `<li><b>${x[2]}</b> uses <a href="#psalm-${n}-${x[1]}">verse ${x[1]}</a>. ${x[3]}</li>`).join("")}</ul>` : ""}
    ${ev.length ? `<h3>In church history</h3><ul class="list">${ev.map(e => `<li><b>${e[1]}: ${e[3]}.</b> ${e[4]}</li>`).join("")}</ul>` : ""}
    ${sg.length ? `<h3>Sung as</h3><ul class="list">${sg.map(x => `<li><b>${x[1]}</b><br>${x[3]}${x[4] ? ", " + x[4] : ""}. ${x[2]}.</li>`).join("")}</ul>` : ""}
    <h3>Full commentaries online</h3><ul class="list">${full.map(f => `<li>${link(f[1], f[0])}</li>`).join("")}</ul></div>`;
  } else if (tab === "cmp") {
    const ds = await Promise.all(W.cmp.map(e => load(e + ".json"))), base = (await load("KJV.json"))[n - 1][1]; if (stale()) return;
    const vs = v ? [v] : base.map((_, i) => i + 1);
    box.innerHTML = `<div class="stack"><h2>${place} in ${W.cmp.length} ${W.cmp.length === 1 ? "edition" : "editions"}</h2><div class="row">${Object.entries(EDS).map(([k, e]) => `<button class="chip" data-e="${k}" aria-pressed="${W.cmp.includes(k)}">${e[0]}</button>`).join("")}</div>${v ? '<div><button class="lk" id="allv">Show every verse</button></div>' : ""}</div><div style="margin-top:16px">${vs.map(k => `<div class="cmp"><sup>${k}</sup>${W.cmp.map((e, i) => { const r = ds[i][n - 1][1].filter(x => x[1] === k || (k === 1 && x[1] === 0)); return `<div><small>${EDS[e][0]}</small><span ${e === "WLC" ? 'dir="rtl" lang="he"' : ""}>${r.map(x => esc(x[2])).join(" ") || '<span class="soft">joined to a neighboring verse</span>'}</span></div>` }).join("")}</div>`).join("")}</div>`;
    box.querySelectorAll("[data-e]").forEach(b => b.onclick = () => { const k = b.dataset.e, s = W.cmp.includes(k) ? W.cmp.filter(x => x !== k) : Object.keys(EDS).filter(x => x === k || W.cmp.includes(x)); if (!s.length) return toast("Keep at least one edition"); W.cmp = s; ls.set("cmp", s); Study() });
    if ($("#allv")) $("#allv").onclick = () => pick(0);
  } else if (tab === "xref") {
    const [x, d] = await Promise.all([load("xref.json"), load("KJV.json")]); if (stale()) return;
    const full = { Gen:"Genesis",Exod:"Exodus",Lev:"Leviticus",Num:"Numbers",Deut:"Deuteronomy",Josh:"Joshua",Judg:"Judges","1Sam":"1 Samuel","2Sam":"2 Samuel","1Kgs":"1 Kings","2Kgs":"2 Kings","1Chr":"1 Chronicles","2Chr":"2 Chronicles",Neh:"Nehemiah",Esth:"Esther",Ps:"Psalm",Prov:"Proverbs",Eccl:"Ecclesiastes",Song:"Song of Songs",Isa:"Isaiah",Jer:"Jeremiah",Lam:"Lamentations",Ezek:"Ezekiel",Dan:"Daniel",Hos:"Hosea",Obad:"Obadiah",Mic:"Micah",Nah:"Nahum",Hab:"Habakkuk",Zeph:"Zephaniah",Hag:"Haggai",Zech:"Zechariah",Mal:"Malachi",Matt:"Matthew",Rom:"Romans","1Cor":"1 Corinthians","2Cor":"2 Corinthians",Gal:"Galatians",Eph:"Ephesians",Phil:"Philippians",Col:"Colossians","1Thess":"1 Thessalonians","2Thess":"2 Thessalonians","1Tim":"1 Timothy","2Tim":"2 Timothy",Phlm:"Philemon",Heb:"Hebrews",Jas:"James","1Pet":"1 Peter","2Pet":"2 Peter","1John":"1 John","2John":"2 John","3John":"3 John",Rev:"Revelation" };
    const ref = r => { const [a, b] = r.split("-").map(p => p.split(".")), name = `${full[a[0]] || a[0]} ${a[1]}:${a[2]}${b ? "–" + (b[1] === a[1] ? b[2] : b[1] + ":" + b[2]) : ""}`; if (a[0] !== "Ps") return `<li>${esc(name)}</li>`; const t = d[a[1] - 1]?.[1][a[2] - 1]?.[2] || ""; return `<li><a href="#psalm-${+a[1]}-${+a[2]}">${esc(name)}</a> <span class="soft">${esc(t)}</span></li>` };
    const vs = (v ? [v] : d[n - 1][1].map((_, i) => i + 1)).filter(k => x[`${n}.${k}`]);
    box.innerHTML = `<div class="stack"><h2>Cross references for ${place}</h2>${vs.map(k => `<section><h3><a href="#psalm-${n}-${k}">Verse ${k}</a></h3><ul class="list">${x[`${n}.${k}`].map(ref).join("")}</ul></section>`).join("") || "<p>No strong cross references are listed for this verse.</p>"}<p class="soft small">From OpenBible.info, licensed CC BY. The strongest eight for each verse.</p></div>`;
  } else {
    const id = `note-${n}-${v}`, others = Object.keys(store.items).filter(k => k.startsWith(`note-${n}-`) && k !== id && val(k));
    box.innerHTML = `<div class="stack"><h2><label for="ta">Your note on ${place}</label></h2><textarea id="ta" placeholder="${v ? "What do you see in this verse?" : "Notes on the whole psalm. Select a verse to write about it alone."}"></textarea><p class="soft small saveline"></p>${others.length ? `<h3>Also on this psalm</h3><ul class="list">${others.map(noteRow).join("")}</ul>` : ""}</div>`;
    const ta = $("#ta"); ta.value = val(id) || ""; ta.oninput = () => put(id, ta.value.trim() ? ta.value : null); ta.onblur = flush; saveLine();
  }
  } catch { if (!stale()) { box.innerHTML = `<p>This part did not load. <button class="lk" id="again2">Try again</button></p>`; $("#again2").onclick = Study } }
}
const noteRow = k => { const [, n, v] = k.split("-").map(Number); return `<li><a href="#psalm-${n}${v ? "-" + v : ""}">Psalm ${n}${v ? ":" + v : ""}</a><br>${esc(val(k)).replace(/\n/g, "<br>")}</li>` };

/* ---------- history ---------- */
let theme = "";
function History() {
  drawNav("history"); const themes = [...new Set(EVENTS.map(e => e[2]))];
  view.innerHTML = `<div class="pad in stack"><h1>Three thousand years of the Psalms</h1><p>Scroll from David to today. Open any psalm to read it beside the writers of the time.</p><div class="row">${["", ...themes].map(t => `<button class="chip" data-t="${t}" aria-pressed="${t === theme}">${t || "Everything"}</button>`).join("")}</div></div>
  <nav class="eras scroll" aria-label="Periods">${ERAS.map(e => `<button class="chip" data-era="${e[0]}">${e[1]}</button>`).join("")}</nav>${ERAS.map(r => { const L = EVENTS.filter(e => e[0] === r[0] && (!theme || e[2] === theme)); return `<h2 class="era" id="era-${r[0]}">${r[1]} <span style="font:16px var(--ui)">${r[2]}</span></h2>${L.map(e => `<article class="ev"><time>${e[1]}</time><div><h3>${e[3]}</h3><p>${e[4]}</p></div><div class="row">${e[5].map(n => psChip(n)).join("")}</div></article>`).join("") || '<p class="ev soft">Nothing under this subject in this period.</p>'}` }).join("")}`;
  view.querySelectorAll("[data-t]").forEach(b => b.onclick = () => { const y = view.scrollTop; theme = b.dataset.t; History(); view.scrollTop = y });
  const chips = [...view.querySelectorAll("[data-era]")]; chips.forEach(b => b.onclick = () => $("#era-" + b.dataset.era).scrollIntoView());
  const now = () => { if (!chips[0].isConnected) return view.removeEventListener("scroll", now); let c = ""; for (const e of view.querySelectorAll(".era")) if (e.getBoundingClientRect().top < view.getBoundingClientRect().top + 90) c = e.id.slice(4); chips.forEach(b => { const on = b.dataset.era === c; if (on && b.getAttribute("aria-pressed") !== "true") b.parentElement.scrollLeft = b.offsetLeft - 40; b.setAttribute("aria-pressed", on) }) };
  view.addEventListener("scroll", now, { passive: true }); now();
}

/* ---------- library ---------- */
const L = { q: "", kind: "", era: "", only: "" };
const bookLinks = b => (b[7] || []).map(l => link(l[1], l[0])).join(" ") ;
function bookRow(b, hit) {
  const on = val("shelf-" + b[0]), q = encodeURIComponent(b[1] + " " + b[2].split(/,| and /)[0]);
  return `<article class="bk ${hit ? "hit" : ""}" id="book-${b[0]}"><div><b>${b[3]}</b><br><span class="soft">${b[5]}</span></div><div><h3>${b[1]}</h3><p class="soft">${b[2]}</p><p>${b[6]}</p><div class="row" style="gap:6px 18px;margin-top:8px">${b[7] ? `<b>Read online:</b> ${bookLinks(b)}` : ""}<span class="soft">Find a copy:</span> ${link("https://www.google.com/search?tbm=bks&q=" + q, "Google Books")} ${link("https://search.worldcat.org/search?q=" + q, "Libraries near you")} ${b[4] === "modern" ? "" : link("https://archive.org/search?query=" + q, "Internet Archive")}</div></div><div><button class="btn" data-shelf="${b[0]}" aria-pressed="${!!on}">${on ? "On my shelf" : "Add to shelf"}</button></div></article>`;
}
const shelfWire = redraw => view.querySelectorAll("[data-shelf]").forEach(x => x.onclick = () => { const id = "shelf-" + x.dataset.shelf, on = !val(id); put(id, on ? 1 : null); x.textContent = on ? "On my shelf" : "Add to shelf"; x.setAttribute("aria-pressed", on); if (redraw) redraw() });
const libTabs = c => `<div class="row"><a class="chip" href="#library" ${c === 1 ? 'aria-current="page"' : ""}>Books</a><a class="chip" href="#writers" ${c === 2 ? 'aria-current="page"' : ""}>Writers</a></div>`;
function Library(id) {
  drawNav("library"); if (id) L.q = L.kind = L.era = L.only = "";
  view.innerHTML = `<div class="pad in stack"><h1>Books and resources</h1>${libTabs(1)}<div class="row"><input id="lq" class="field" style="flex:1 1 220px" type="search" placeholder="Title, author or subject" aria-label="Filter books" value="${esc(L.q)}">
  <select id="lk" aria-label="Kind"><option value="">All kinds</option>${[...new Set(BOOKS.map(b => b[5]))].map(k => `<option ${k === L.kind ? "selected" : ""}>${k}</option>`).join("")}</select><select id="le" aria-label="Period"><option value="">All periods</option>${ERAS.slice(1).map(e => `<option value="${e[0]}" ${e[0] === L.era ? "selected" : ""}>${e[1]}</option>`).join("")}</select>
  <select id="lo" aria-label="Availability"><option value="">All books</option><option value="web" ${L.only === "web" ? "selected" : ""}>With a direct link</option><option value="shelf" ${L.only === "shelf" ? "selected" : ""}>My shelf</option></select></div><p class="soft" id="lc"></p><div id="ll"></div></div>`;
  const draw = () => { const w = L.q.toLowerCase().split(/\s+/).filter(Boolean), R = BOOKS.filter(b => (!L.kind || b[5] === L.kind) && (!L.era || b[4] === L.era) && (!L.only || (L.only === "web" ? b[7] : val("shelf-" + b[0]))) && w.every(x => b.join(" ").toLowerCase().includes(x)));
    $("#lc").textContent = `${R.length} of ${BOOKS.length} books, oldest first`; $("#ll").innerHTML = R.map(b => bookRow(b, b[0] === id)).join("") || `<p>${L.only === "shelf" ? "Your shelf is empty. Add books from the full list." : "No books match. Clear a filter to see more."}</p>`; shelfWire() };
  for (const [e, k] of [["lq", "q"], ["lk", "kind"], ["le", "era"], ["lo", "only"]]) $("#" + e).oninput = x => { L[k] = x.target.value; draw() };
  draw(); if (id) $("#book-" + id)?.scrollIntoView({ block: "center" });
}
function Writers() {
  drawNav("library"); const P = Object.entries(people).sort((a, b) => b[1].n - a[1].n), m = P[0][1].n;
  view.innerHTML = `<div class="pad in stack"><h1>Writers on the Psalms</h1>${libTabs(2)}<p>Each name opens the psalms that writer comments on. Dates are the collection's, and often mark a writer's death.</p><div><div class="wr soft small"><span>Writer</span><span>Date</span><span>Excerpts</span></div>${P.map(([p, d]) => `<a class="wr" href="#writer-${slug(p)}"><b>${esc(nm(p))}</b><span class="soft">${yr(d.y)}</span><span>${d.n}<i style="width:${d.n / m * 100}%"></i></span></a>`).join("")}</div></div>`;
}
function Writer(s) {
  drawNav("library"); const p = Object.keys(people).find(k => slug(k) === s); if (!p) return Writers(); const d = people[p], m = Math.max(...Object.values(d.ps)), key = nm(p).split(" ")[0], B = BOOKS.filter(b => b[2] === p || b[2] === nm(p));
  view.innerHTML = `<div class="pad in stack"><a href="#writers">All writers</a><h1>${esc(nm(p))}</h1><p class="soft">${yr(d.y)}. ${esc(d.c)}.</p>${BIOS[p] ? `<p style="max-width:66ch">${BIOS[p]}</p>` : ""}${d.k ? "<p>The collection marks this writer as condemned by a church council.</p>" : ""}${d.w ? `<p>${link(d.w, "Biography on Wikipedia")}</p>` : ""}<h2>${d.n} ${d.n === 1 ? "excerpt" : "excerpts"} on ${Object.keys(d.ps).length} ${Object.keys(d.ps).length === 1 ? "psalm" : "psalms"}</h2><p class="soft">Darker squares hold more. Choose a psalm to read them.</p>
  <div class="heat">${PSALMS.map((_, i) => { const c = d.ps[i + 1]; return c ? `<a href="#psalm-${i + 1}" data-n="${i + 1}" title="${c} on Psalm ${i + 1}" style="background:color-mix(in srgb,#1d3f8f ${62 + 38 * Math.sqrt(c / m)}%,#a9bdf0);color:#fff;font-weight:600">${i + 1}</a>` : `<span>${i + 1}</span>` }).join("")}</div>${B.length ? `<h2>Books</h2><div>${B.map(b => bookRow(b)).join("")}</div>` : ""}</div>`;
  view.querySelectorAll("[data-n]").forEach(a => a.onclick = () => { W.n = +a.dataset.n; W.v = 0; W.who = p; W.when = ""; W.tab = "com"; W.side = "study" }); shelfWire();
}

/* ---------- search ---------- */
let find = { q: "", in: "text" }; try { find = { ...find, ...JSON.parse(sessionStorage.getItem("psalter.find")) } } catch {}
const keepFind = () => { try { sessionStorage.setItem("psalter.find", JSON.stringify(find)) } catch {} };
const terms = q => (q.match(/"[^"]+"|\S+/g) || []).map(t => t.replace(/"/g, "").toLowerCase().trim()).filter(Boolean);
const plain = s => s.toLowerCase().replace(/[’‘]/g, "'"), has = (t, w) => { t = plain(t); return w.every(x => t.includes(plain(x))) };
function lit(t, w) { const re = new RegExp("(" + w.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’‘]")).join("|") + ")", "gi"); return t.split(re).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join("") }
function around(q, w) { if (q.length < 900) return q; const i = Math.max(0, plain(q).indexOf(plain(w[0])) - 250), s = q.slice(i, i + 700); return (i ? "…" + s.replace(/^\S*\s/, "") : s).replace(/\s+\S*$/, "") + "…" }
let run = 0;
function Search() {
  drawNav("search");
  view.innerHTML = `<div class="pad in stack"><h1>Search everything</h1><form id="sf" class="row"><input id="sq" class="field" style="flex:1 1 220px" type="search" aria-label="Search words" placeholder="shepherd, or &quot;living water&quot;" value="${esc(find.q)}"><button class="btn main">Search</button></form><div class="row">${[["text","Psalm text"],["com","Commentary"],["rest","History, books and hymns"]].map(([k, t]) => `<button class="chip" data-in="${k}" aria-pressed="${find.in === k}">${t}</button>`).join("")}</div><div id="res"></div></div>`;
  $("#sf").onsubmit = e => { e.preventDefault(); find.q = $("#sq").value; keepFind(); results() };
  view.querySelectorAll("[data-in]").forEach(b => b.onclick = () => { find.in = b.dataset.in; find.q = $("#sq").value; keepFind(); view.querySelectorAll("[data-in]").forEach(x => x.setAttribute("aria-pressed", x === b)); results() });
  results();
}
async function results() {
  const me = ++run, res = $("#res"), w = terms(find.q), dead = () => me !== run || !res.isConnected;
  if (!w.length) { res.innerHTML = '<p class="soft">All words must appear. Put a phrase in quotation marks to match it exactly.</p>'; return }
  try {
  if (find.in === "text") {
    const d = await load(W.ed + ".json"); if (dead()) return; const R = []; d.forEach(([, L], i) => L.forEach(x => has(x[2], w) && R.push([i + 1, x])));
    let show = 100; const draw = () => { res.innerHTML = `<p class="soft">${R.length} ${R.length === 1 ? "verse" : "verses"} in the ${EDS[W.ed][0]} edition</p><ul class="list">${R.slice(0, show).map(([n, x]) => `<li ${W.ed === "WLC" ? 'dir="rtl"' : ""}><a href="#psalm-${n}${x[1] ? "-" + x[1] : ""}"><bdi>Psalm ${n}${x[1] ? ":" + x[1] : ""}</bdi></a> ${lit(x[2], w)}</li>`).join("")}</ul>${R.length > show ? '<button class="btn" id="sm">Show more</button>' : ""}`; if ($("#sm")) $("#sm").onclick = () => { show += 200; draw() } }; draw();
  } else if (find.in === "com") {
    let done = 0; res.innerHTML = '<p>Opening all the commentary. The first search takes the longest.</p><progress max="150" value="0" aria-label="Psalms loaded"></progress>';
    const all = Array(150); let next = 0; const work = async () => { while (next < 150) { const i = next++; all[i] = await comments(i + 1); done++; if (!dead()) res.querySelector("progress").value = done; else return } };
    await Promise.all(Array.from({ length: 8 }, work)); if (dead()) return;
    const R = []; all.forEach((c, i) => c.forEach(e => has(e.q + " " + nm(e.p) + " " + e.t, w) && R.push({ ...e, n: i + 1 }))); let show = 30;
    const draw = () => { res.innerHTML = `<p class="soft">${R.length} ${R.length === 1 ? "excerpt" : "excerpts"}, in psalm order</p>${R.slice(0, show).map(e => quote({ ...e, q: around(e.q, w) }, e.n, w)).join("")}${R.length > show ? '<button class="btn" id="sm">Show more</button>' : ""}`; wire(res, R, 0);
      res.querySelectorAll(".q").forEach((el, i) => { const e = R[i]; if (e.q.length >= 900 && !el.querySelector(".full")) { const b = document.createElement("button"); b.className = "lk"; b.textContent = "Read all"; b.onclick = () => { el.querySelector("blockquote").innerHTML = lit(e.q, w); b.remove() }; el.querySelector("footer").prepend(b) } });
      if ($("#sm")) $("#sm").onclick = () => { show += 30; draw() } }; draw();
  } else {
    const ev = EVENTS.filter(e => has(e.slice(1).join(" "), w)), bk = BOOKS.filter(b => has(b.slice(1).join(" "), w)), sg = SUNG.filter(s => has(s.join(" "), w)), wr = Object.keys(people).filter(p => has(nm(p) + " " + (BIOS[p] || ""), w)), pt = PSALMS.map((p, i) => [i + 1, p, (LORE[i + 1] || []).join(" ")]).filter(p => has(p[1].join(" ") + " " + p[2], w));
    const sec = (t, L, f) => L.length ? `<h2 style="margin:24px 0 8px">${t} (${L.length})</h2><ul class="list">${L.map(f).join("")}</ul>` : "";
    res.innerHTML = sec("Psalms", pt, p => `<li><a href="#psalm-${p[0]}">Psalm ${p[0]}</a> ${lit(p[1][0], w)}. ${lit(p[2], w)}</li>`) + sec("History", ev, e => `<li><b>${e[1]}: ${lit(e[3], w)}.</b> ${lit(e[4], w)}<div class="row" style="margin-top:6px">${e[5].map(n => psChip(n)).join("")}</div></li>`) + sec("Books", bk, b => `<li><a href="#library-${b[0]}">${lit(b[1], w)}</a>, ${lit(b[2], w)}. ${lit(b[6], w)}</li>`) + sec("Writers", wr, p => `<li><a href="#writer-${slug(p)}">${esc(nm(p))}</a> ${lit(BIOS[p] || "", w)}</li>`) + sec("Hymns and music", sg, s => `<li><b>${lit(s[1], w)}</b>, ${lit(s[3], w)}${s[4] ? ", " + s[4] : ""} <a href="#psalm-${s[0]}">Psalm ${s[0]}</a></li>`) || "<p>Nothing found here. Try the commentary, or fewer words.</p>";
  }
  } catch { if (!dead()) { res.innerHTML = '<p>The search could not finish loading. <button class="lk" id="sa">Try again</button></p>'; $("#sa").onclick = results } }
}

/* ---------- notebook ---------- */
async function Notes() {
  drawNav("notes"); const K = Object.keys(store.items).filter(k => val(k) !== null), ord = (a, b) => { const x = a.split("-").map(Number), y = b.split("-").map(Number); return x[1] - y[1] || x[2] - y[2] };
  const nt = K.filter(k => k.startsWith("note-")).sort(ord), hl = K.filter(k => k.startsWith("hl-")).sort(ord), sh = BOOKS.filter(b => val("shelf-" + b[0]));
  let d; try { d = await load("KJV.json") } catch { d = null } if (location.hash !== "#notes") return;
  view.innerHTML = `<div class="pad in stack"><h1>Your notebook</h1><p class="soft saveline"></p>${nt.length ? `<div><button class="btn" id="cn">Copy all notes</button></div>` : ""}<h2>Notes (${nt.length})</h2>${nt.length ? `<ul class="list">${nt.map(noteRow).join("")}</ul>` : '<p>Open a psalm, select a verse and choose Note. It will be listed here.</p>'}<h2>Highlights (${hl.length})</h2>${hl.length ? `<ul class="list">${hl.map(k => { const [, n, v] = k.split("-").map(Number); return `<li class="hl${+val(k) || 1}"><a href="#psalm-${n}-${v}">Psalm ${n}:${v}</a> <span>${esc(d?.[n - 1]?.[1][v - 1]?.[2] || "")}</span></li>` }).join("")}</ul>` : "<p>Select a verse and pick a color to highlight it.</p>"}<h2>My shelf (${sh.length})</h2>${sh.length ? `<div>${sh.map(b => bookRow(b)).join("")}</div>` : '<p>Add books from the <a href="#library">library</a>.</p>'}</div>`;
  saveLine(); shelfWire(Notes); if ($("#cn")) $("#cn").onclick = () => copy(nt.map(k => { const [, n, v] = k.split("-"); return `Psalm ${n}${+v ? ":" + v : ""}\n${val(k)}` }).join("\n\n"));
}

/* ---------- routes ---------- */
let shown = "";
function route() {
  const h = location.hash.slice(1) || "home", m = h.match(/^psalm-(\d+)(?:-(\d+))?$/), key = m ? "psalm" : h;
  if (m && +m[1] >= 1 && +m[1] <= 150) { if (shown === "psalm" && +m[1] === W.n && $(".work")) { pick(+m[2] || 0); mark(true) } else Psalm(+m[1], +m[2] || 0) }
  else if (h.startsWith("library-")) Library(h.slice(8)); else if (h.startsWith("writer-")) Writer(h.slice(7));
  else ({ psalms: Psalms, history: History, library: () => Library(), writers: Writers, search: Search, notes: Notes }[h] || Home)();
  if (key !== shown && !h.startsWith("library-")) view.scrollTop = 0; shown = key;
}
store.subs.add(() => { if (shown === "psalm") Text(); else if (shown === "notes") Notes() });
addEventListener("hashchange", route);
load("people.json").then(p => people = p).catch(() => toast("The list of writers did not load. Reload to try again.")).then(route);
}
