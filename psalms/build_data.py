"""Rebuild psalms/data from two public source collections.
usage: python3 -I build_data.py <bible_databases clone> <commentaries-database clone>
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
for g in range(30):  # five psalms to a file
    dump(f"c/{g}.json", {ch: sorted(chap[ch], key=lambda e: (e["a"], e["z"], int(e["y"] or 9999))) for ch in range(g * 5 + 1, g * 5 + 6)})
dump("people.json", people)
print(skip, sum(map(len, chap.values())), len(people))
