#!/usr/bin/env python3
"""
SSC VOCAB 2026 - data builder
Reads the vocab source JSON (2026_Vocab.json) and writes:
  data/index.js              -> small manifest the hub reads (categories + every test set as a list of CUIDs)
  data/vocab/<CODE>.js       -> one file per category (SN, AN, ID ...) holding that category's full questions
Usage:  python tools/build_data.py  path/to/2026_Vocab.json
Every question has two ids: SUID (serial over the whole JSON, e.g. S2601) and CUID (serial inside its category,
e.g. S26SN01). Saved / Important lists store ONLY these two ids; the question itself is always read from these files.
After rebuilding, bump `dataVersion` in assets/config.js so browsers drop the cached copy.
"""
import json, os, sys, random, datetime, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PER_SET = 25            # target questions per test set
SEC_PER_Q = 36          # 25 questions = 15 minutes
MIX_SEED = 2026         # fixed seed -> the mixed sets are always the same

CAT_NAMES = {
    "SN": "Synonym", "AN": "Antonym", "ID": "Idioms & Phrases", "OS": "One Word Substitution",
    "SP": "Spelling", "FP": "Fixed Preposition", "PV": "Phrasal Verb", "HM": "Homonym", "HP": "Homophone", "PR": "Proverb",
}
CAT_ORDER = ["SN", "AN", "OS", "ID", "SP", "FP", "PV", "HM", "HP", "PR"]


def split_even(items, per):
    """cut a list into ceil(n/per) parts of (almost) equal size"""
    n = len(items)
    if not n:
        return []
    parts = -(-n // per)
    base, extra = divmod(n, parts)
    out, i = [], 0
    for p in range(parts):
        size = base + (1 if p < extra else 0)
        out.append(items[i:i + size])
        i += size
    return out


def slim(q):
    qq = q["question"]
    o = {
        "suid": q["suid"], "cuid": q["category_suid"], "quid": qq.get("quid", ""),
        "exam": q.get("source_exam", ""), "tag": q.get("exam_tag", ""),
        "topic": q.get("original_topic") or qq.get("topic", ""),
        "cats": q.get("vocab_categories", []),
        "question": qq.get("question") or {}, "options": qq.get("options") or {},
        "answer": qq.get("answer"), "solution": qq.get("solution") or {},
        "marks": qq.get("marks") or {},
    }
    if qq.get("images"):
        o["images"] = qq["images"]
    return o


def main(src):
    data = json.load(open(src, encoding="utf-8"))
    qs = data["questions"]
    by_cat = {}
    for q in qs:
        by_cat.setdefault(q["category_code"], []).append(q)

    # sanity checks
    problems = []
    suids, cuids = set(), set()
    for q in qs:
        if q["suid"] in suids: problems.append("duplicate SUID " + q["suid"])
        if q["category_suid"] in cuids: problems.append("duplicate CUID " + q["category_suid"])
        suids.add(q["suid"]); cuids.add(q["category_suid"])
        qq = q["question"]
        if str(qq.get("answer")) not in (qq.get("options") or {}):
            problems.append(f"{q['suid']}: answer {qq.get('answer')!r} not in options")
        if not (qq.get("question") or {}).get("en"):
            problems.append(f"{q['suid']}: empty question")

    out_dir = os.path.join(ROOT, "data", "vocab")
    if os.path.isdir(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(out_dir)

    codes = [c for c in CAT_ORDER if c in by_cat] + [c for c in by_cat if c not in CAT_ORDER]
    cats, tests = [], []
    for code in codes:
        lst = sorted(by_cat[code], key=lambda q: int(q["category_suid"][len("S26") + len(code):]))
        body = {"code": code, "name": CAT_NAMES.get(code, code), "questions": [slim(q) for q in lst]}
        js = "window.VOCAB_DATA=window.VOCAB_DATA||{};window.VOCAB_DATA[%s]=%s;" % (
            json.dumps(code), json.dumps(body, ensure_ascii=False, separators=(",", ":")))
        open(os.path.join(out_dir, code + ".js"), "w", encoding="utf-8").write(js)
        cats.append({"code": code, "name": CAT_NAMES.get(code, code), "key": lst[0]["primary_category"], "count": len(lst),
                     "from": lst[0]["category_suid"], "to": lst[-1]["category_suid"]})
        for k, part in enumerate(split_even([q["category_suid"] for q in lst], PER_SET), 1):
            tests.append({"id": f"{code}-{k:02d}", "cat": code, "no": k,
                          "title": f"{CAT_NAMES.get(code, code)} Set {k:02d}",
                          "count": len(part), "seconds": len(part) * SEC_PER_Q, "from": part[0], "to": part[-1], "ids": part})

    # mixed sets: every question once, fixed shuffle, spread evenly
    allc = [q["category_suid"] for q in qs]
    random.Random(MIX_SEED).shuffle(allc)
    for k, part in enumerate(split_even(allc, PER_SET), 1):
        tests.append({"id": f"MIX-{k:02d}", "cat": "MIX", "no": k, "title": f"Mixed Vocab Set {k:02d}",
                      "count": len(part), "seconds": len(part) * SEC_PER_Q, "ids": part})

    idx = {"exam": "SSC Vocab 2026", "built": datetime.datetime.now().isoformat(timespec="seconds"),
           "total": len(qs), "marking": {"correct": 2, "negative": 0.5}, "secPerQ": SEC_PER_Q,
           "cats": cats, "tests": tests}
    open(os.path.join(ROOT, "data", "index.js"), "w", encoding="utf-8").write(
        "window.VOCAB_INDEX=" + json.dumps(idx, ensure_ascii=False, separators=(",", ":")) + ";")
    print(f"{len(qs)} questions, {len(cats)} categories, {len(tests)} test sets")
    for c in cats:
        print(f"  {c['code']}  {c['name']:<24} {c['count']:>4}  {c['from']}..{c['to']}")
    print("data problems:", len(problems))
    for p in problems[:30]:
        print("  -", p)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1])
