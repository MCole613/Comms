"""Rebuild psalms/data from two public source collections.
usage: python3 -I build_data.py <bible_databases clone> <commentaries-database clone> [folder of later commentaries as text]
"""
import json, re, sys, tomllib, collections, pathlib
B, C = map(pathlib.Path, sys.argv[1:3])
OUT = pathlib.Path(__file__).resolve().parent / "data"
(OUT / "c").mkdir(parents=True, exist_ok=True)
VERS = ["KJV", "ASV", "Webster", "YLT", "BSB", "Geneva1599", "DRC", "Wycliffe", "WLC", "VulgClementine"]
LXX = {"DRC", "Wycliffe", "VulgClementine"}
SCRIPTURE = set(json.load(open(C / "book_names.json"))) if (C / "book_names.json").exists() else set()

def dump(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")))

def psalms(v):
    d = json.load(open(B / f"formats/json/{v}.json"))
    b = next(x for x in d["books"] if x["name"] == "Psalms")
    return [[re.sub(r"\s+", " ", x["text"]).strip() for x in c["verses"]] for c in b["chapters"]]

KJV = psalms("KJV")

def lxx(src, n):
    """(their psalm label, [(their verse, text)]) for Hebrew/English psalm n in a Greek/Latin-numbered edition"""
    P = lambda k: [(i + 1, t) for i, t in enumerate(src[k - 1])]
    if n <= 8 or n >= 148: return n, P(n)
    if n == 9: return 9, P(9)[:21]
    if n == 10: return 9, P(9)[21:]
    if n == 114: return 113, P(113)[:8]
    if n == 115: return 113, P(113)[8:]
    if n == 116: return "114, 115", P(114) + P(115)
    if n == 147: return "146, 147", P(146) + P(147)
    return n - 1, P(n - 1)

def align(L, K):
    """KJV verse for each verse in L, by shared words: headings get 0, and a split verse repeats its number"""
    W = lambda t: {w[:5] for w in re.findall(r"[a-z]{3,}", t.lower())}
    A, Bk = [W(t) for _, t in L], [set()] + [W(t) for t in K]
    sim = lambda i, j: 0.02 if j == 0 else len(A[i] & Bk[j]) / (len(A[i] | Bk[j]) or 1)
    best = {j: (sim(0, j), [j]) for j in (0, 1)}
    for i in range(1, len(L)):
        nxt = {}
        for j, (sc, path) in best.items():
            for k in (j, j + 1, j + 2):
                if k < len(Bk):
                    v = sc + sim(i, k) - 0.05 * (k == j and k > 0) - 0.05 * (k == j + 2)
                    if k not in nxt or v > nxt[k][0]: nxt[k] = (v, path + [k])
        best = nxt
    return max(best.values(), key=lambda x: x[0])[1]

DR = psalms("DRC")
LXXMAP = [align(lxx(DR, n)[1], KJV[n - 1]) for n in range(1, 151)]

# each edition: per psalm [their number, [[their verse, KJV verse (0 = heading), text], ...]]
for v in VERS:
    src, out, odd = psalms(v), [], []
    for n in range(1, 151):
        lab, L = lxx(src, n) if v in LXX else (n, [(i + 1, t) for i, t in enumerate(src[n - 1])])
        off = 1 if (v, n) == ("WLC", 13) else len(L) - len(KJV[n - 1])
        m = [max(0, i + 1 - off) for i in range(len(L))]
        if v in LXX:
            m = LXXMAP[n - 1]
            if len(m) != len(L): odd.append(n); m = align(L, KJV[n - 1]) if v == "DRC" else (m + [m[-1]] * 9)[:len(L)]
        out.append([lab, [[a, m[i], t] for i, (a, t) in enumerate(L)]])
    dump(f"{v}.json", out)
    if odd: print(v, "different division from the Douay in", odd)

xr = collections.defaultdict(list)
for line in open(B / "sources/extras/cross_references.txt", encoding="utf8"):
    p = line.rstrip("\n").split("\t")
    if p[0].startswith("Ps.") and p[2].lstrip("-").isdigit() and int(p[2]) >= 5:
        _, ch, vs = p[0].split(".")
        xr[f"{ch}.{vs}"].append((int(p[2]), p[1]))
dump("xref.json", {k: [r for _, r in sorted(v, reverse=True)[:8]] for k, v in xr.items()})

chap, people, skip = collections.defaultdict(list), {}, collections.Counter()
seen = set()
for d in sorted(p for p in C.iterdir() if p.is_dir() and (p / "metadata.toml").exists()):
    files = sorted(d.glob("Psalms *.toml"))
    if not files: continue
    if d.name in SCRIPTURE or d.name == "Summary": skip["scripture"] += len(files); continue
    m = tomllib.loads((d / "metadata.toml").read_text(encoding="utf8"))
    if m.get("modern_author"): skip["modern"] += len(files); continue
    n = 0; ps = collections.Counter()
    for f in files:
        g = re.match(r"Psalms (\d+)_(\d+)(?:-(?:(\d+)_)?(\d+))?$", f.stem)
        if not g: skip["name"] += 1; continue
        ch, a, ch2, z = int(g[1]), int(g[2]), g[3], int(g[4] or g[2])
        if ch2 and int(ch2) != ch: z = 999
        for e in tomllib.loads(f.read_text(encoding="utf8")).get("commentary", []):
            q = e.get("quote", "").strip()
            # entries with no source link may still be in copyright, so they are left out
            if not e.get("source_url", "").startswith("https://"): skip["nosource"] += 1; continue
            if len(q) < 25: skip["short"] += 1; continue
            k = (d.name, ch, q)
            if k in seen: skip["dup"] += 1; continue
            seen.add(k)
            y = e.get("time") or m.get("default_year")
            chap[ch].append(dict(a=a, z=z, p=d.name, x=e.get("append_to_author_name", "").strip(), y=y,
                                 q=q, t=e.get("source_title", ""), u=e["source_url"]))
            n += 1; ps[ch] += 1
    if n: people[d.name] = dict(n=n, y=m.get("default_year"), c=m.get("father_category", ""), w=m.get("wiki", ""),
                               k=1 if m.get("condemned_by_council") else 0, ps=dict(sorted(ps.items())))
# ---------- later commentaries, from plain-text files ----------
ROMAN = lambda r: sum(v if v >= w else -v for v, w in zip(*(lambda x: (x, x[1:] + [0]))([dict(I=1, V=5, X=10, L=50, C=100)[c] for c in r])))
flat = lambda p: re.sub(r"\s+", " ", p).strip()
def add(name, ch, a, z, q, y, t, u):
    q = q.strip()
    if len(q) < 25: return
    last = len(KJV[ch - 1]); a = min(max(a, 1), last); z = max(a, min(z, last)) if z != 999 else 999
    chap[ch].append(dict(a=a, z=z, p=name, x="", y=y, q=q, t=t, u=u))
    P = people.setdefault(name, dict(n=0, y=y, c="Reformation & Modern", w="https://en.wikipedia.org/wiki/" + name.replace(" ", "_"), k=0, ps={}))
    P["n"] += 1; P["ps"][ch] = P["ps"].get(ch, 0) + 1
def by_verse(paras, first, last_v):
    """group paragraphs under the verse number that opens them; numbers may only move forward"""
    out = [[first, first, []]]
    for p in paras:
        m = re.match(r"_?(?:Verses? )?(\d{1,3})(?:\s?(?:[-–,&]|and)\s?(\d{1,3}))?\.\s", p)
        if m and out[-1][0] <= int(m[1]) <= last_v:
            v, w = int(m[1]), int(m[2] or m[1])
            if v > out[-1][0] or not out[-1][2]: out.append([v, max(v, min(w, last_v)), []])
        out[-1][2].append(p)
    out = [o for o in out if o[2]]
    for o, nx in zip(out, out[1:] + [[last_v + 1]]): o[1] = max(o[1], nx[0] - 1)   # a comment runs until the next one starts
    return [(a, z, "\n\n".join(ps)) for a, z, ps in out]

if len(sys.argv) > 3:
    S = pathlib.Path(sys.argv[3]); read = lambda f: (S / f).read_text(encoding="utf8", errors="replace").replace("\r", "")
    for vol, f in enumerate(("08", "09", "10", "11", "12"), 1):
        blocks = re.split(r"\n\s*_{20,}\s*\n", read(f"ca{f}.txt"))
        body = "\n\f\n".join(b for b in blocks if not re.match(r"\s*\[\d+\] ", b))
        parts = re.split(r"\n {3}Psalms? (\d+):(\d+)(?:-(\d+))?[ .]*\n", body)
        for i in range(1, len(parts), 4):
            ch, a, z, txt = int(parts[i]), int(parts[i + 1]), int(parts[i + 2] or parts[i + 1]), parts[i + 3]
            txt = re.split(r"\f|\n {3}PSALM \d+", txt)[0].strip("\n")   # stop before footnotes and indexes
            two = re.split(r"\n\s*\n\s*\n", txt, maxsplit=1)      # printed text of the verses, then the comment
            txt = re.sub(r"\s?\[\d+\]", "", two[1] if len(two) > 1 else txt)
            for v, w, q in by_verse([flat(p) for p in re.split(r"\n\s*\n", txt) if p.strip()], a, z):
                add("John Calvin", ch, v, w, q, 1557, f"Commentary on the Psalms, volume {vol}", f"https://www.ccel.org/ccel/calvin/calcom{f}.html")
    for vol, num in enumerate((42445, 42488, 44027), 1):
        t = re.split(r"\*\*\* (?:START|END) OF.*", read(f"ma{num}.txt"))[1]
        parts = re.split(r"\n {20,}PSALM +([IVXLC]+)\.?(?:\[\d\])? *\n", t)
        for i in range(1, len(parts), 2):
            ch, txt = ROMAN(parts[i]), re.split(r"\n *(?:FOOTNOTES?:|Transcriber)", parts[i + 1])[0]
            ps = [p for p in re.split(r"\n\s*\n", txt) if p.strip() and not p.startswith("  ") and not re.match(r"\s*\d+  ", p)]   # indented lines are his translation
            q = re.sub(r"\[\w{1,2}\]", "", "\n\n".join(flat(p) for p in ps)).replace("_", "")
            if 1 <= ch <= 150 and len(q) > 60: add("Alexander Maclaren", ch, 1, 999, q, 1893, f"The Expositor's Bible: The Psalms, volume {vol}", f"https://www.gutenberg.org/ebooks/{num}")
    parts = re.split(r"\n {20,}PSALM ([IVXL]+)\. *\n", read("sp.txt"))
    for i in range(1, len(parts), 2):
        ch = ROMAN(parts[i]); m = re.search(r"\n +EXPOSITION\.\s*\n(.*?)\n +EXPLANATORY NOTES", parts[i + 1], re.S)
        if not m or ch > 26: continue
        # indented verses mark which part of the psalm the comment after them is on
        a, z, hold, src = 1, len(KJV[ch - 1]), [], "The Treasury of David, volume 1"
        def flush(z):
            for v, w, q in by_verse(hold, a, z): add("Charles Spurgeon", ch, v, w, re.sub(r"\[\w{1,2}\]", "", q.replace("_", "")), 1869, src, "https://www.gutenberg.org/ebooks/79723")
        paras = [p.strip("\n") for p in re.split(r"\n\s*\n", m[1]) if p.strip()]
        fresh = True
        for i, p in enumerate(paras):
            g = re.match(r" {4}\s*(\d+)\D", p)
            if p.startswith("    ") and (g or i == 0):
                if g and not fresh: flush(max(a, int(g[1]) - 1)); hold = []; a = int(g[1]); fresh = True
            else: hold.append("\n".join(l.strip() for l in p.split("\n")) if p.startswith("    ") else flat(p)); fresh = False
        flush(z)
    t = re.split(r"\*\*\* (?:START|END) OF.*", read("watts.txt"))[1]
    parts = re.split(r"\nPsalm (\d+)(?::(\d+))?\.?([^\n]*)\n", t)
    for i in range(1, len(parts), 4):
        ch, body = int(parts[i]), parts[i + 3].strip("\n")
        if 1 <= ch <= 150 and re.search(r"^1 ", body, re.M):
            add("Isaac Watts", ch, 1, 999, re.sub(r"\n{3,}", "\n\n", body), 1719, "The Psalms of David Imitated", "https://www.gutenberg.org/ebooks/13166")

for g in range(30):  # five psalms to a file
    dump(f"c/{g}.json", {ch: sorted(chap[ch], key=lambda e: (e["a"], e["z"], int(e["y"] or 9999))) for ch in range(g * 5 + 1, g * 5 + 6)})
dump("people.json", people)
print(skip, sum(map(len, chap.values())), len(people))
