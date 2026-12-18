/* test.html?y=2026&s=SN&id=SN-01     -> Synonym set 01   (s = category code: SN AN OS ID SP FP PV HM HP)
   test.html?y=2026&s=MIX&id=MIX-01   -> mixed vocab set 01
   Reads the set's question list from data/index.js, loads the category file(s) it needs from data/vocab/,
   builds the questions, then starts the engine. */
(function () {
  var H = window.HubCommon, C = window.HUB_CONFIG;
  var P = new URLSearchParams(location.search);
  var year = P.get("y") || C.year, subject = P.get("s"), id = P.get("id");
  function $(i) { return document.getElementById(i); }

  function fail(msg, sub) {
    $("loadingScreen").classList.add("err");
    $("loadMsg").textContent = msg;
    $("loadSub").textContent = sub || "";
    $("loadBack").style.display = "inline-block";
  }

  var valid = (C.mix && subject === C.mix.key) || (C.subjects || []).some(function (x) { return x.key === subject; });
  if (!id || !subject || !valid) {
    fail("This test link is incomplete.", "Open the Mock Hub, choose a test and press Start.");
    return;
  }
  $("loadSub").textContent = H.subjectLabel(subject) + " test";

  H.loadData(year, subject, id).then(function (json) {
    var found = H.findSet(json, id);
    if (!found) { fail("Test not found.", "\"" + id + "\" is not present in the data. Choose the test again from the Mock Hub."); return; }
    var t = H.buildTest(json, found, year, subject);
    if (!t.questions.length) { fail("This test has no questions.", id); return; }
    window.MOCK_CFG = t.cfg;
    window.MOCK_QUESTIONS = t.questions;
    var sc = document.createElement("script");
    sc.src = "assets/engine.js";
    sc.onload = function () { $("loadingScreen").style.display = "none"; };
    sc.onerror = function () { fail("The test engine could not be loaded.", "assets/engine.js is missing or unreachable."); };
    document.body.appendChild(sc);
  }).catch(function (e) {
    var d = H.describeError(e);
    fail(d.msg, d.sub);
  });
})();
