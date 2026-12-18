/* Saved questions page: subject cards -> year-wise list -> viewer.
   Data comes from the same JSON files as the mocks (loaded on demand, cached by the browser). */
var OPT_KEYS = ["option_1","option_2","option_3","option_4","option_5"];
var OPT_LETTERS = ["A","B","C","D","E"];

/* ---- Maths (LaTeX) rendering: KaTeX if loaded, else readable plain-text fallback ---- */
var MATH_DELIMS = [
  {left:"$$", right:"$$", display:true},
  {left:"\\[", right:"\\]", display:true},
  {left:"\\(", right:"\\)", display:false}
];
function texToHtml(t){
  var s = t;
  s = s.replace(/\\\{/g, "\u0001").replace(/\\\}/g, "\u0002");
  s = s.replace(/\\left|\\right|\\displaystyle|\\!|\\,|\\;|\\:/g, "");
  s = s.replace(/\\text\{([^{}]*)\}|\\mathrm\{([^{}]*)\}|\\textbf\{([^{}]*)\}/g, function(m,a,b,c){ return a||b||c||""; });
  for(var i=0;i<4;i++){
    s = s.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1)/($2)");
    s = s.replace(/\\sqrt\[([^\]]*)\]\{([^{}]*)\}/g, "<sup>$1</sup>&radic;($2)");
    s = s.replace(/\\sqrt\{([^{}]*)\}/g, "&radic;($1)");
  }
  s = s.replace(/\\sqrt\s*([0-9a-zA-Z])/g, "&radic;$1");
  s = s.replace(/\^\{([^{}]*)\}/g, "<sup>$1</sup>").replace(/\^([0-9a-zA-Z])/g, "<sup>$1</sup>");
  s = s.replace(/_\{([^{}]*)\}/g, "<sub>$1</sub>").replace(/_([0-9a-zA-Z])/g, "<sub>$1</sub>");
  var map = {times:"×", div:"÷", pm:"±", mp:"∓", cdot:"·", le:"≤", leq:"≤", ge:"≥", geq:"≥", ne:"≠", neq:"≠",
    approx:"≈", circ:"°", pi:"π", theta:"θ", alpha:"α", beta:"β", gamma:"γ", delta:"δ", Delta:"Δ", sigma:"σ",
    lambda:"λ", mu:"μ", infty:"∞", therefore:"∴", because:"∵", rightarrow:"→", Rightarrow:"⇒", to:"→",
    angle:"∠", triangle:"△", perp:"⊥", parallel:"∥", degree:"°", ldots:"…", cdots:"…", dots:"…", quad:" ", qquad:"  "};
  s = s.replace(/\\([a-zA-Z]+)/g, function(m,n){ return map.hasOwnProperty(n) ? map[n] : n; });
  s = s.replace(/\\%/g, "%").replace(/\\&/g, "&").replace(/\\\\/g, "<br>").replace(/\\ /g, " ");
  s = s.replace(/[{}]/g, "");
  s = s.replace(/\u0001/g, "{").replace(/\u0002/g, "}");
  return s;
}
function mathFallback(root){
  var h = root.innerHTML;
  if(h.indexOf("\\(") === -1 && h.indexOf("\\[") === -1 && h.indexOf("$$") === -1) return;
  h = h.replace(/\\\(([\s\S]*?)\\\)/g, function(m,t){ return "<span class=\"mathfb\">" + texToHtml(t) + "</span>"; });
  h = h.replace(/\\\[([\s\S]*?)\\\]/g, function(m,t){ return "<span class=\"mathfb\">" + texToHtml(t) + "</span>"; });
  h = h.replace(/\$\$([\s\S]*?)\$\$/g, function(m,t){ return "<span class=\"mathfb\">" + texToHtml(t) + "</span>"; });
  root.innerHTML = h;
}
function renderMath(root){
  if(!root) return;
  if(typeof renderMathInElement === "function"){
    try{ renderMathInElement(root, {delimiters: MATH_DELIMS, throwOnError:false, strict:false}); }catch(e){ mathFallback(root); }
  } else {
    mathFallback(root);
  }
}


(function () {
  var C = window.HUB_CONFIG, H = window.HubCommon;
  var P = new URLSearchParams(location.search);
  /* the same page runs "Saved" (saved.html) and "Important" (important.html) */
  var KIND = window.LIST_KIND === "imp" ? "imp" : "saved";
  var WORD = KIND === "imp" ? "Important" : "Saved";
  var WORD_LC = KIND === "imp" ? "important" : "saved";

  function defaultYear() {
    var want = P.get("y");
    if (C.years.indexOf(want) !== -1) return want;
    return C.years[C.years.length - 1];
  }
  var S = { year: defaultYear(), subject: "", chapter: "" };
  var V = { list: [], pos: 0, q: null, lang: "en", picked: null, sol: false, seq: 0 };
  var qcache = {};          /* CUID -> engine-shaped question */
  var loading = {};         /* category code -> true while its data file loads */
  var loadErr = {};         /* category code -> message */

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  var toastT;
  function toast(m) { var t = $("svToast"); t.textContent = m; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2200); }

  function cleanPreview(t) {
    return String(t || "").replace(/\\[()\[\]]/g, "").replace(/\$\$?/g, "").replace(/\\([a-zA-Z]+)/g, "$1").replace(/[{}]/g, " ").replace(/\s+/g, " ").trim();
  }
  function plainOf(html) {
    return String(html || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
  }
  function entries() { return H.readMarks(KIND); }
  function subjectLabel(key) { return H.subjectLabel(key); }
  function forYear(y) { return y === C.years[0] || C.years.indexOf(y) !== -1 ? entries() : []; }    /* ids carry no year: one year (2026) */
  function codeOf(e) { return H.codeOf(e.c); }
  function serial(e) { return parseInt(String(e.c).slice(5), 10) || 0; }
  var categoryLoaded = {};

  /* load one category file (all questions of it), then call back */
  function ensureCategory(code, done) {
    if (categoryLoaded[code]) { done(); return; }
    if (loading[code]) return;
    loading[code] = true; delete loadErr[code];
    H.loadCategory(code).then(function () { categoryLoaded[code] = true; }).catch(function (err) {
      loadErr[code] = err && err.status === 404 ? "data/vocab/" + code + ".js was not found on the site" : (err && err.message ? err.message : "error");
    }).then(function () { loading[code] = false; done(); });
  }
  function rawOf(e) { return H.rawByCuid(e.c); }

  /* ---------- year / category / exam pickers (same flow as the hub) ---------- */
  var SEL_KEY = "sscscholars_vocab_" + KIND + "_selection";
  function saveSel() { try { localStorage.setItem(SEL_KEY, JSON.stringify({ y: S.year, s: S.subject, c: S.chapter })); } catch (e) {} }
  function restoreSel() {
    try {
      var r = JSON.parse(localStorage.getItem(SEL_KEY) || "null");
      if (!r || P.get("y")) return;
      if (C.years.indexOf(r.y) === -1) return;
      S.year = r.y;
      if (C.subjects.some(function (x) { return x.key === r.s; })) { S.subject = r.s; S.chapter = r.c || ""; }
    } catch (e) {}
  }
  function examGroups(list) {
    var map = {}, order = [];
    list.forEach(function (e) {
      var r = rawOf(e), k = (r && r.exam) || "Other";
      if (!map[k]) { map[k] = 0; order.push(k); }
      map[k]++;
    });
    order.sort(function (a, b) { return a.localeCompare(b); });
    return order.map(function (k) { return { name: k, n: map[k] }; });
  }
  function opt(value, text, disabled) {
    var o = document.createElement("option"); o.value = value; o.textContent = text; if (disabled) o.disabled = true; return o;
  }

  function renderYears() {
    var seg = $("yearSeg"); clear(seg);
    C.years.forEach(function (y) {
      var n = forYear(y).length;
      var b = el("button", "", y + (n ? "  \u00B7 " + n : ""));
      b.type = "button"; b.setAttribute("aria-pressed", y === S.year ? "true" : "false");
      b.addEventListener("click", function () { S.year = y; S.subject = ""; S.chapter = ""; saveSel(); render(); });
      seg.appendChild(b);
    });
  }
  function renderPickers() {
    var yearList = forYear(S.year), counts = {};
    yearList.forEach(function (e) { var c = codeOf(e); counts[c] = (counts[c] || 0) + 1; });
    var selS = $("selSubject"), selC = $("selChapter");
    clear(selS); clear(selC);

    selS.appendChild(opt("", "Select category"));
    C.subjects.forEach(function (sub) {
      var n = counts[sub.key] || 0;
      selS.appendChild(opt(sub.key, (sub.label || sub.key) + " (" + n + ")", n === 0));
    });
    if (S.subject && !counts[S.subject]) { S.subject = ""; S.chapter = ""; }
    selS.value = S.subject;

    selC.appendChild(opt("", "Select exam"));
    if (S.subject && categoryLoaded[S.subject]) {
      var subList = yearList.filter(function (e) { return codeOf(e) === S.subject; });
      selC.appendChild(opt("__all__", "All exams (" + subList.length + ")"));
      var groups = examGroups(subList);
      groups.forEach(function (g) { selC.appendChild(opt(g.name, g.name + " (" + g.n + ")")); });
      if (S.chapter && S.chapter !== "__all__" && !groups.some(function (g) { return g.name === S.chapter; })) S.chapter = "";
      selC.disabled = false;
    } else { if (!S.subject) S.chapter = ""; selC.disabled = true; }
    selC.value = S.chapter;
  }

  /* ---------- list ---------- */
  function currentList() {
    return forYear(S.year).filter(function (e) {
      if (codeOf(e) !== S.subject) return false;
      if (S.chapter === "__all__") return true;
      var r = rawOf(e);
      return ((r && r.exam) || "Other") === S.chapter;
    }).sort(function (a, b) { return serial(a) - serial(b); });
  }
  function renderNote() {
    var note = $("svNote"), total = forYear(S.year).length;
    note.className = "note";
    if (!total) {
      note.innerHTML = KIND === "imp"
        ? "<b>Nothing marked Important for " + S.year + " yet.</b> During a mock, tap the green <b>IMP</b> button on any question and it will show up here."
        : "<b>Nothing saved for " + S.year + " yet.</b> During a mock, tap the Save button on any question and it will show up here.";
    } else if (!S.subject) {
      note.innerHTML = "<b>" + total + " " + WORD_LC + " question" + (total === 1 ? "" : "s") + " in " + S.year + ".</b> Choose a category, then an exam.";
    } else if (loadErr[S.subject]) {
      note.className = "note err"; note.innerHTML = "<b>Could not load " + subjectLabel(S.subject) + ".</b> " + loadErr[S.subject] + ".";
    } else if (!categoryLoaded[S.subject]) {
      note.innerHTML = "Loading <b>" + subjectLabel(S.subject) + "</b> questions...";
    } else if (!S.chapter) {
      note.innerHTML = "Now choose an <b>exam</b> to see its " + WORD_LC + " questions.";
    } else { note.hidden = true; return; }
    note.hidden = false;
  }
  function renderList() {
    var view = $("listView");
    if (!S.subject || !S.chapter || !categoryLoaded[S.subject]) { view.hidden = true; return; }
    var list = currentList();
    view.hidden = false;
    $("listTitle").textContent = (S.chapter === "__all__" ? "All exams" : S.chapter) + " \u00B7 " + subjectLabel(S.subject) + " \u00B7 " + S.year + " (" + list.length + ")";
    var host = $("qList"); clear(host);
    list.forEach(function (e, idx) {
      var r = rawOf(e);
      var row = el("div", "sv-row");
      row.appendChild(el("div", "sv-no", "#" + (idx + 1)));
      var main = el("div", "sv-main");
      var prev = r ? cleanPreview(plainOf(H.unescapeTags((r.question && (r.question.en || r.question.hi)) || ""))) : "";
      main.appendChild(el("div", "sv-prev", prev || "(question not found in the data file)"));
      var sub = el("div", "sv-sub");
      sub.appendChild(el("span", "", e.u + " \u00B7 " + e.c));
      if (r && r.exam && S.chapter === "__all__") sub.appendChild(el("span", "", r.exam));
      if (r && r.topic) sub.appendChild(el("span", "", H.decodeText(r.topic)));
      main.appendChild(sub);
      row.appendChild(main);
      var x = el("button", "sv-x", "\u2715"); x.type = "button"; x.title = "Remove from " + WORD;
      x.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (confirm("Remove this question from " + WORD + "?")) { H.removeMark(KIND, e.u); render(); toast("Removed"); }
      });
      row.appendChild(x);
      row.addEventListener("click", function () { openViewer(list, idx); });
      host.appendChild(row);
    });
    if (!list.length) host.appendChild(el("div", "sv-empty", "No " + WORD_LC + " questions here."));
  }

  /* ---------- TXT export (category-wise) ---------- */
  function htmlToText(h) {
    h = H.unescapeTags(String(h || ""));
    h = h.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<img\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\1[^>]*>/gi, function (m, q, u) { return /^data:/i.test(u) ? " [image] " : " [image: " + u + "] "; })
      .replace(/<u\b[^>]*>([\s\S]*?)<\/u>/gi, "_$1_")
      .replace(/<[^>]+>/g, "");
    h = H.decodeText(h).replace(/\u00a0/g, " ");
    return h.split("\n").map(function (l) { return l.replace(/[ \t]+/g, " ").trim(); }).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  }
  function stamp() {
    var d = new Date();
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) + ", " + d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  }
  var BAR = new Array(67).join("=");
  var LINE = new Array(67).join("-");
  function questionBlock(e, n) {
    var r = rawOf(e), out = [];
    if (!r) { return ["Q" + n + ".  [SUID " + e.u + " | CUID " + e.c + "]", "(question not found in the data file)", "", LINE, ""].join("\n"); }
    var qq = r.question || {};
    out.push("Q" + n + ".  [SUID " + e.u + " | CUID " + e.c + "]" + (r.exam ? "  (" + r.exam + ")" : ""));
    out.push(htmlToText(qq.en));
    if (qq.hi) { out.push(""); out.push("Hindi: " + htmlToText(qq.hi)); }
    out.push("");
    var letters = ["A", "B", "C", "D", "E"], ansTxt = "";
    ["1", "2", "3", "4", "5"].forEach(function (k, i) {
      var o = (r.options || {})[k]; if (!o) return;
      var t = htmlToText(typeof o === "string" ? o : (o.en || ""));
      out.push("(" + letters[i] + ") " + t);
      if (String(r.answer) === k) ansTxt = "(" + letters[i] + ") " + t;
    });
    out.push("");
    out.push("Answer  : " + (ansTxt || "-"));
    var sol = htmlToText((r.solution && r.solution.en) || "");
    if (sol) { out.push("Solution:"); out.push(sol); }
    out.push(""); out.push(LINE); out.push("");
    return out.join("\n");
  }
  /* single = true: a file of its own (has the file title + export time); false: a category block inside the all-categories file */
  function sectionText(code, list, single) {
    var sorted = list.slice().sort(function (a, b) { return serial(a) - serial(b); });
    var t = [BAR];
    if (single) t.push("SSC VOCAB " + S.year + "  |  " + WORD.toUpperCase() + " QUESTIONS");
    t.push("Category : " + subjectLabel(code) + " (" + code + ")", "Questions: " + sorted.length);
    if (single) t.push("Exported : " + stamp());
    t.push(BAR, "");
    sorted.forEach(function (e, i) { t.push(questionBlock(e, i + 1)); });
    return t.join("\n");
  }
  function download(name, text) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + text.replace(/\n/g, "\r\n")], { type: "text/plain;charset=utf-8" }));
    a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function fileDay() { return new Date().toISOString().slice(0, 10); }
  function safe(t) { return String(t).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
  function exportCategory() {
    if (!S.subject) return;
    var list = forYear(S.year).filter(function (e) { return codeOf(e) === S.subject; });
    if (!list.length) { toast("Nothing to export"); return; }
    ensureCategory(S.subject, function () {
      if (!categoryLoaded[S.subject]) { toast("Could not load the questions"); return; }
      download(WORD + "_" + safe(subjectLabel(S.subject)) + "_" + fileDay() + ".txt", sectionText(S.subject, list, true));
      toast("TXT downloaded: " + list.length + " question" + (list.length === 1 ? "" : "s"));
    });
  }
  function exportAll() {
    var all = forYear(S.year);
    if (!all.length) { toast("Nothing to export"); return; }
    var codes = C.subjects.map(function (x) { return x.key; }).filter(function (c) { return all.some(function (e) { return codeOf(e) === c; }); });
    var left = codes.length;
    if (!left) return;
    codes.forEach(function (c) {
      ensureCategory(c, function () {
        if (--left > 0) return;
        var ok = codes.every(function (k) { return categoryLoaded[k]; });
        if (!ok) { toast("Could not load all the questions"); return; }
        var t = [BAR, "SSC VOCAB " + S.year + "  |  " + WORD.toUpperCase() + " QUESTIONS (ALL CATEGORIES)", "Questions: " + all.length, "Exported : " + stamp(), BAR, ""];
        codes.forEach(function (c2) {
          t.push(sectionText(c2, all.filter(function (e) { return codeOf(e) === c2; }), false));
        });
        download(WORD + "_All-Categories_" + fileDay() + ".txt", t.join("\n"));
        toast("TXT downloaded: " + all.length + " question" + (all.length === 1 ? "" : "s"));
      });
    });
  }
  function renderExport() {
    var bar = $("svExport"), total = forYear(S.year).length;
    bar.hidden = !total;
    var n = S.subject ? forYear(S.year).filter(function (e) { return codeOf(e) === S.subject; }).length : 0;
    var b1 = $("expCat"), b2 = $("expAll");
    b1.hidden = !S.subject;
    b1.textContent = "Download TXT \u00B7 " + (S.subject ? subjectLabel(S.subject) + " (" + n + ")" : "");
    b2.textContent = "Download TXT \u00B7 All categories (" + total + ")";
  }

  function render() {
    renderYears();
    renderPickers();
    renderNote();
    renderList();
    renderExport();
  }
  /* a category was chosen: load its data file, then repaint */
  function afterPick() {
    saveSel(); render();
    if (S.subject && !categoryLoaded[S.subject]) {
      var code = S.subject;
      ensureCategory(code, function () { if (S.subject === code) render(); });
    }
  }

  /* ---------- viewer ---------- */
  function pick(en, hi, lang) {
    en = en || ""; hi = hi || "";
    if (lang === "hi" && hi) return '<div class="hi">' + hi + "</div>";
    if (lang === "bi" && hi && en) {
      if (hi.replace(/\s+/g, "") === en.replace(/\s+/g, "")) return en;
      return en + '<hr class="bi-sep"><div class="hi">' + hi + "</div>";
    }
    return en || hi;
  }
  function loadQuestion(e) {
    if (qcache[e.c]) return Promise.resolve(qcache[e.c]);
    return H.loadCategory(H.codeOf(e.c)).then(function () {
      categoryLoaded[H.codeOf(e.c)] = true;
      var raw = H.rawByCuid(e.c);
      if (!raw) throw new Error("This question is no longer in the data file.");
      qcache[e.c] = H.normQ(raw, 0, C.defaults.correct, C.defaults.negative);
      return qcache[e.c];
    });
  }
  function openViewer(list, pos) {
    V.list = list; V.pos = pos;
    $("viewer").hidden = false;
    document.body.style.overflow = "hidden";
    showQuestion();
  }
  function closeViewer() {
    $("viewer").hidden = true;
    document.body.style.overflow = "";
    V.seq++;
    render();
  }
  function showQuestion() {
    var e = V.list[V.pos], mySeq = ++V.seq;
    V.q = null; V.picked = null; V.sol = false;
    $("vCount").textContent = "Question " + (V.pos + 1) + " of " + V.list.length;
    $("vPrev").disabled = V.pos === 0;
    $("vNext").disabled = V.pos === V.list.length - 1;
    $("vMeta").textContent = subjectLabel(codeOf(e)) + " \u00B7 " + S.year + " \u00B7 " + e.u + " \u00B7 " + e.c;
    $("vMock").style.display = "none";
    $("vBody").hidden = true;
    var ld = $("vLoad"); ld.hidden = false; ld.className = "v-load"; ld.textContent = "Loading question...";
    loadQuestion(e).then(function (q) {
      if (mySeq !== V.seq) return;
      V.q = q;
      ld.hidden = true; $("vBody").hidden = false;
      var hasHi = !!(q.question && q.question.hi);
      $("vLang").hidden = !hasHi;
      if (!hasHi) V.lang = "en";
      $("vLang").value = V.lang;
      $("vMeta").textContent = subjectLabel(codeOf(e)) + " \u00B7 " + S.year + " \u00B7 " + e.u + " \u00B7 " + e.c + (q.exam ? " \u00B7 " + q.exam : "") + (q.topic ? " \u00B7 " + q.topic : "");
      paintQuestion();
    }).catch(function (err) {
      if (mySeq !== V.seq) return;
      ld.className = "v-load err";
      ld.textContent = "Could not load this question (" + (err && err.message ? err.message : "error") + "). Make sure data/vocab/" + codeOf(e) + ".js is on the site.";
    });
  }
  function paintQuestion() {
    var q = V.q;
    $("vQ").innerHTML = pick(q.question.en, q.question.hi, V.lang);
    var qi = $("vQImg");
    qi.innerHTML = q.question_image ? '<img src="' + q.question_image + '" alt="question image">' : "";
    var html = "";
    OPT_KEYS.forEach(function (key, idx) {
      var o = q.options[key]; if (!o) return;
      var val = String(idx + 1), cls = "v-opt";
      var tags = [];
      if (V.picked) {
        cls += " locked";
        if (val === q.answer) { cls += " right"; tags.push('<span class="tg">CORRECT</span>'); }
        else if (val === V.picked) { cls += " wrongpick"; tags.push('<span class="tg">YOUR PICK</span>'); }
      }
      if (V.sol && !V.picked && val === q.answer) { cls += " right"; tags.push('<span class="tg">CORRECT</span>'); }
      var img = o.image ? '<div><img src="' + o.image + '" alt="option image"></div>' : "";
      html += '<div class="' + cls + '" data-v="' + val + '"><div class="lt">' + OPT_LETTERS[idx] + '</div><div class="bd">' + pick(o.en, o.hi, V.lang) + img + "</div>" + tags.join("") + "</div>";
    });
    $("vOpts").innerHTML = html;
    Array.prototype.forEach.call($("vOpts").querySelectorAll(".v-opt"), function (n) {
      n.addEventListener("click", function () {
        if (V.picked) return;
        V.picked = n.getAttribute("data-v"); paintQuestion();
      });
    });
    var fb = $("vFb"); fb.className = "v-fb"; fb.textContent = "";
    if (V.picked) {
      var ok = V.picked === q.answer;
      fb.className = "v-fb " + (ok ? "ok" : "no");
      fb.textContent = ok ? "Correct!" : "Incorrect. The correct option is " + OPT_LETTERS[parseInt(q.answer, 10) - 1] + ".";
    }
    var ex = $("vExpl");
    if (V.sol) {
      var st = q.solution_text ? pick(q.solution_text.en, q.solution_text.hi, V.lang) : "";
      ex.hidden = false;
      ex.innerHTML = "<h4>Solution</h4><p><b>Correct answer:</b> Option " + OPT_LETTERS[parseInt(q.answer, 10) - 1] + "</p>" + (st || "<i>No solution text provided.</i>");
    } else { ex.hidden = true; ex.innerHTML = ""; }
    $("tSol").classList.toggle("on", V.sol);
    $("tSol").textContent = V.sol ? "Hide solution" : "Show solution";
    renderMath($("vQ")); renderMath($("vOpts")); renderMath(ex);
  }

  function init() {
    var oc = $("otherCount"), on = H.countMarks(KIND === "imp" ? "saved" : "imp");
    if (oc) oc.textContent = on ? " (" + on + ")" : "";
    render();
    if (S.subject) afterPick();
    $("selSubject").addEventListener("change", function () { S.subject = this.value; S.chapter = ""; afterPick(); });
    $("selChapter").addEventListener("change", function () { S.chapter = this.value; saveSel(); render(); });
    $("expCat").addEventListener("click", exportCategory);
    $("expAll").addEventListener("click", exportAll);
    $("vClose").addEventListener("click", closeViewer);
    $("vPrev").addEventListener("click", function () { if (V.pos > 0) { V.pos--; showQuestion(); $all0(); } });
    $("vNext").addEventListener("click", function () { if (V.pos < V.list.length - 1) { V.pos++; showQuestion(); $all0(); } });
    $("vLang").addEventListener("change", function () { V.lang = this.value; if (V.q) paintQuestion(); });
    $("tSol").addEventListener("click", function () { V.sol = !V.sol; if (V.q) paintQuestion(); });
    $("tReset").addEventListener("click", function () { V.picked = null; V.sol = false; if (V.q) paintQuestion(); });
    $("tRemove").addEventListener("click", function () {
      var e = V.list[V.pos];
      H.removeMark(KIND, e.u);
      V.list.splice(V.pos, 1);
      toast("Removed from " + WORD);
      if (!V.list.length) { closeViewer(); return; }
      if (V.pos >= V.list.length) V.pos = V.list.length - 1;
      showQuestion();
    });
    document.addEventListener("keydown", function (ev) {
      if ($("viewer").hidden) return;
      if (ev.key === "Escape") closeViewer();
      else if (ev.key === "ArrowRight") $("vNext").click();
      else if (ev.key === "ArrowLeft") $("vPrev").click();
    });
    window.addEventListener("storage", function (ev) { if (ev.key === H.KEYS[KIND] && $("viewer").hidden) render(); });
  }
  function $all0() { var s = document.querySelector(".v-scroll"); if (s) s.scrollTop = 0; }
  restoreSel();
  init();
})();
