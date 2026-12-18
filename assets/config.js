/* ===== SSC VOCAB 2026 mock settings ===== */
window.HUB_CONFIG = {
  brand: "THE SSC SCHOLARS OFFICIAL",
  year: "2026",

  /* data/index.js (manifest) and data/vocab/<CODE>.js (one file per category) are made by:
       python tools/build_data.py <2026_Vocab.json>
     Change dataVersion (1 -> 2 -> 3) whenever you rebuild the data, so browsers do not keep an old cached copy. */
  dataDir: "data",
  dataVersion: "1",

  /* Marking comes from the JSON itself (+2 / -0.5). These are only the fall-backs. */
  defaults: { correct: 2, negative: 0.5, sectionSeconds: 900 },

  /* Every vocab test is ONE section. */
  sections: {
    VOCAB: { name: "Vocabulary", short: "Vocab", sub: "Synonyms, antonyms, idioms, one word substitution, spelling and more" }
  },

  /* "subjects" = test groups AND saved / important groups. key = category code (the 2 letters inside the CUID, S26<CODE>01).
     MIX = mixed sets that take questions from every category (these are never a saved/important category: a question
     is always filed under its own category). */
  subjects: [
    { key: "SN", label: "Synonym",               sub: "Closest meaning of the given word" },
    { key: "AN", label: "Antonym",               sub: "Opposite meaning of the given word" },
    { key: "OS", label: "One Word Substitution", sub: "One word for a long phrase" },
    { key: "ID", label: "Idioms & Phrases",      sub: "Meaning and use of idioms and phrases" },
    { key: "SP", label: "Spelling",              sub: "Correctly / incorrectly spelt word" },
    { key: "FP", label: "Fixed Preposition",     sub: "Words that go with fixed prepositions" },
    { key: "PV", label: "Phrasal Verb",          sub: "Verb + particle combinations" },
    { key: "HM", label: "Homonym",               sub: "Same spelling, different meanings" },
    { key: "HP", label: "Homophone",             sub: "Same sound, different spelling" }
  ],
  mix: { key: "MIX", label: "Mixed Vocab" },
  years: ["2026"]
};
/* test.html?y=2026&s=<CODE or MIX>&id=<set id>   e.g.  test.html?y=2026&s=SN&id=SN-01
   Loads the set's question list from data/index.js, fetches the category file(s) it needs, then starts the engine. */
