// ============================================================
//  Hangul Phoneme Converter 2.0.1
//  SynthV Studio 1.11+ (needs Note.setLanguageOverride, 1.9.0b2+)
//
//  - Whole-word lyrics with "+" notes ("아끼지" "+" "+"): each
//    syllable is spread onto its own note.
//  - Per-note language: Japanese by default, another language
//    only where the syllable needs something Japanese lacks.
//  - No duration/strength attributes, except 180% on both [l]s of a ㄹ-ㄹ geminate.
//
//  "Dry run" reports current vs proposed per note and changes nothing.
// ============================================================
function getClientInfo() {
  return {
    name:             "Hangul Phoneme Converter 2.0.1",
    category:         "",
    author:           "",
    versionNumber:    2.0,
    minEditorVersion: 0x010B00
  };
}

// Only these exact strings are ever passed to setLanguageOverride.
// Anything else (e.g. a capital letter) crashes SynthV after the script.
var VALID_LANG = { "japanese": 1, "english": 1, "mandarin": 1 };

// ─── Hangul tables ───────────────────────────────────────────
var CHO  = ["ㄱ","ㄲ","ㄴ","ㄷ","ㄸ","ㄹ","ㅁ","ㅂ","ㅃ","ㅅ","ㅆ","ㅇ","ㅈ","ㅉ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];
var JUNG = ["ㅏ","ㅐ","ㅑ","ㅒ","ㅓ","ㅔ","ㅕ","ㅖ","ㅗ","ㅘ","ㅙ","ㅚ","ㅛ","ㅜ","ㅝ","ㅞ","ㅟ","ㅠ","ㅡ","ㅢ","ㅣ"];
var JONG = ["","ㄱ","ㄲ","ㄳ","ㄴ","ㄵ","ㄶ","ㄷ","ㄹ","ㄺ","ㄻ","ㄼ","ㄽ","ㄾ","ㄿ","ㅀ","ㅁ","ㅂ","ㅄ","ㅅ","ㅆ","ㅇ","ㅈ","ㅊ","ㅋ","ㅌ","ㅍ","ㅎ"];

function isHangul(ch) { var c = ch.charCodeAt(0); return c >= 0xAC00 && c <= 0xD7A3; }
function decompose(ch) {
  var c = ch.charCodeAt(0) - 0xAC00;
  return { cho: CHO[Math.floor(c / 588)], jung: JUNG[Math.floor((c % 588) / 28)], jong: JONG[c % 28] };
}

// Complex codas: [stays, moves on liaison]
var COMPLEX = { "ㄳ":["ㄱ","ㅅ"], "ㄵ":["ㄴ","ㅈ"], "ㄶ":["ㄴ","ㅎ"], "ㄺ":["ㄹ","ㄱ"], "ㄻ":["ㄹ","ㅁ"],
                "ㄼ":["ㄹ","ㅂ"], "ㄽ":["ㄹ","ㅅ"], "ㄾ":["ㄹ","ㅌ"], "ㄿ":["ㄹ","ㅍ"], "ㅀ":["ㄹ","ㅎ"], "ㅄ":["ㅂ","ㅅ"] };
// Complex coda reduction when nothing follows / before a consonant
var COMPLEX_REDUCE = { "ㄳ":"ㄱ","ㄵ":"ㄴ","ㄶ":"ㄴ","ㄺ":"ㄱ","ㄻ":"ㅁ","ㄼ":"ㄹ","ㄽ":"ㄹ","ㄾ":"ㄹ","ㄿ":"ㅂ","ㅀ":"ㄹ","ㅄ":"ㅂ" };
// Coda neutralisation (7 representative codas)
var NEUTRAL = { "ㄱ":"ㄱ","ㄲ":"ㄱ","ㅋ":"ㄱ","ㄷ":"ㄷ","ㅅ":"ㄷ","ㅆ":"ㄷ","ㅈ":"ㄷ","ㅊ":"ㄷ","ㅌ":"ㄷ","ㅎ":"ㄷ",
                "ㅂ":"ㅂ","ㅍ":"ㅂ","ㄴ":"ㄴ","ㄹ":"ㄹ","ㅁ":"ㅁ","ㅇ":"ㅇ" };
var NASALISE = { "ㄱ":"ㅇ","ㄷ":"ㄴ","ㅂ":"ㅁ" };
var ASPIRATE = { "ㄱ":"ㅋ","ㄷ":"ㅌ","ㅂ":"ㅍ","ㅈ":"ㅊ" };
var GLIDE_V  = { "ㅑ":1,"ㅒ":1,"ㅕ":1,"ㅖ":1,"ㅘ":1,"ㅙ":1,"ㅛ":1,"ㅝ":1,"ㅞ":1,"ㅠ":1 };

// ─── Vowels per language ─────────────────────────────────────
var EN_VOWEL = { "ㅓ":"ao", "ㅕ":"y ao", "ㅝ":"w ao" };                 // ㅓ family needs English
var ZH_VOWEL = { "ㅜ":"u", "ㅡ":"i\\", "ㅠ":"j u", "ㅟ":"y :\\i" };     // Japanese u is fronted; no ㅡ in Japanese
var JP_VOWEL = { "ㅏ":"a","ㅐ":"e","ㅑ":"y a","ㅒ":"y e","ㅔ":"e","ㅖ":"y e","ㅗ":"o","ㅘ":"w a",
                 "ㅙ":"w e","ㅚ":"w e","ㅛ":"y o","ㅞ":"w e","ㅢ":"e","ㅣ":"i" };
// Mandarin vowels for a syllable with a ㄹ coda (Mandarin [z`] coda)
var ZH_BEFORE_L = { "ㅏ":"a","ㅐ":"e","ㅑ":"j a","ㅒ":"j e","ㅓ":"o","ㅔ":"e","ㅕ":"j A","ㅖ":"j e","ㅗ":"o",
                    "ㅘ":"ua","ㅙ":"w yE","ㅚ":"ue","ㅛ":"j o","ㅜ":"u","ㅝ":"w A","ㅞ":"w yE","ㅟ":"y :\\i",
                    "ㅠ":"j u","ㅡ":"i\\","ㅢ":"ie","ㅣ":"i" };
// Mandarin equivalents used when a Japanese-vowel syllable switches to Mandarin for its stop
var ZH_FOR_JP_VOWEL = { "ㅏ":"a", "ㅣ":"i", "ㅗ":"o" };

// Mandarin onset+vowel pairs that exist (stop onsets only).
// No velar before i; bare o only after labials.
function zhPairOK(place, jung) {
  if (jung === "ㅏ") return true;
  if (jung === "ㅣ") return place !== "k";
  if (jung === "ㅗ") return place === "p";
  return false;
}

var STOP_PLACE = { "ㄱ":"k","ㄲ":"k","ㅋ":"k","ㄷ":"t","ㄸ":"t","ㅌ":"t","ㅂ":"p","ㅃ":"p","ㅍ":"p" };
var LENIS = { "ㄱ":1,"ㄷ":1,"ㅂ":1 }, TENSE = { "ㄲ":1,"ㄸ":1,"ㅃ":1 }, ASP = { "ㅋ":1,"ㅌ":1,"ㅍ":1 };
var VOICED = { "k":"g", "t":"d", "p":"b" };
// Japanese palatalised onsets available for borrowing (ㅕ)
var JP_PALATAL = { "k":"ky", "g":"gy", "n":"ny", "h":"hy", "b":"by", "p":"py", "m":"my", "r":"ry",
                   "j":"j", "sh":"sh", "ch":"ch" };

// Stop onset by language and position (P = phrase-initial, W = word-initial in phrase, M = word-medial)
function stopOnset(cho, lang, pos) {
  var pl = STOP_PLACE[cho];
  if (lang === "mandarin") {
    if (ASP[cho] || (LENIS[cho] && pos === "P")) return pl + "h";
    return pl;                                       // unaspirated
  }
  if (lang === "english") {
    if (ASP[cho] || TENSE[cho] || (LENIS[cho] && pos === "P")) return pl;   // aspirated word-initially
    return VOICED[pl];
  }
  // japanese
  if (LENIS[cho] && pos === "M") return VOICED[pl];
  return pl;                                         // fallback voiceless
}

// Does this stop want Mandarin (aspirated phrase-initially, unaspirated word-initially, tense/aspirated anywhere)?
function stopWantsMandarin(cho, pos) {
  if (!STOP_PLACE[cho]) return false;
  if (LENIS[cho]) return pos === "P" || pos === "W";
  return true;
}

function otherOnset(cho, lang, jung) {
  var front = (jung === "ㅣ" || jung === "ㅟ" || GLIDE_V[jung] && /^[ㅑㅒㅕㅖㅛㅠ]$/.test(jung));
  switch (cho) {
    case "ㅇ": return "";
    case "ㄴ": return "n";
    case "ㅁ": return "m";
    case "ㄹ": return lang === "english" ? "dx" : (lang === "mandarin" ? "l" : "r");
    case "ㅎ": return lang === "english" ? "hh" : (lang === "mandarin" ? "x" : "h");
    case "ㅅ": case "ㅆ":
      if (lang === "mandarin") return front ? "s\\" : "s";
      return (front && lang === "japanese") ? "sh" : "s";
    case "ㅈ": case "ㅉ":
      return lang === "mandarin" ? "ts\\" : (lang === "english" ? "jh" : "j");
    case "ㅊ":
      return lang === "mandarin" ? "ts\\h" : "ch";
  }
  return "";
}

function codaPhoneme(jong, lang) {
  switch (jong) {
    case "":  return "";
    case "ㄱ": return "k";
    case "ㄷ": return "t";
    case "ㅂ": return "p";
    case "ㄴ": return "n";
    case "ㅁ": return "m";
    case "ㅇ": return lang === "english" ? "ng" : "N";
    case "ㄹ": return lang === "mandarin" ? "z`" : (lang === "english" ? "l" : "r");
  }
  return "";
}

// ─── Selection → syllable units ──────────────────────────────
function getSelectedNotes() {
  var sel = SV.getMainEditor().getSelection();
  var notes = [];
  var a = sel.getSelectedNotes();
  for (var i = 0; i < a.length; i++) notes.push(a[i]);
  notes.sort(function (x, y) { return x.getOnset() - y.getOnset(); });
  return notes;
}

// Returns { units: [...], errors: [...] }.
// unit = { note, syl, phrase, word, pos }  pos ∈ P/W/M
function buildUnits(notes) {
  var units = [], errors = [];
  var phrase = 0, word = 0, inPhrase = false, lastEnd = null;
  var i = 0;
  while (i < notes.length) {
    var n = notes[i], lyr = n.getLyrics().replace(/\s+/g, "");
    var gap = (lastEnd !== null && n.getOnset() > lastEnd);
    if (gap) inPhrase = false;
    var sylls = [];
    for (var c = 0; c < lyr.length; c++) if (isHangul(lyr.charAt(c))) sylls.push(lyr.charAt(c));

    if (sylls.length === 0) {
      // "-" extends the previous note; "+" without a word, br, ', English: phrase break
      if (lyr !== "-") inPhrase = false;
      lastEnd = n.getOnset() + n.getDuration();
      i++;
      continue;
    }

    // collect this word's notes: first note + following "+" notes, skipping "-"
    var wordNotes = [n];
    var j = i + 1, end = n.getOnset() + n.getDuration();
    while (j < notes.length) {
      var l2 = notes[j].getLyrics().replace(/\s+/g, "");
      if (notes[j].getOnset() > end) break;
      if (l2 === "+") wordNotes.push(notes[j]);
      else if (l2 !== "-") break;
      end = notes[j].getOnset() + notes[j].getDuration();
      j++;
    }
    if (wordNotes.length !== sylls.length) {
      errors.push("\"" + lyr + "\": " + sylls.length + " syllables but " + wordNotes.length + " notes, skipped");
      inPhrase = false;
    } else {
      if (!inPhrase) { phrase++; inPhrase = true; var first = true; } else { var first = false; }
      word++;
      for (var k = 0; k < sylls.length; k++) {
        units.push({ note: wordNotes[k], syl: sylls[k], phrase: phrase, word: word, wlen: sylls.length,
                     wordText: sylls.join(""), k: k,
                     pos: (k > 0) ? "M" : (first ? "P" : "W") });
      }
    }
    lastEnd = end;
    i = j;
  }
  return { units: units, errors: errors };
}

// Words whose ㅎ is never deleted, even where ㅎ deletion applies (matched as word starts,
// so 함께해, 함께라면 are covered too)
var HIEUT_KEEP = ["함께"];
function keepsHieut(wordText, sylIndex) {
  for (var k = 0; k < HIEUT_KEEP.length; k++)
    if (wordText.indexOf(HIEUT_KEEP[k]) === 0 && sylIndex < HIEUT_KEEP[k].length) return true;
  return false;
}

// ─── Korean-level rules across adjacent units in a phrase ───
function applyKorean(units, hieutDeletion) {
  for (var i = 0; i < units.length; i++) {
    var d = decompose(units[i].syl);
    units[i].cho = d.cho; units[i].jung = d.jung; units[i].jong = d.jong;
  }
  function next(i) { return (i + 1 < units.length && units[i + 1].phrase === units[i].phrase) ? units[i + 1] : null; }
  function prev(i) { return (i > 0 && units[i - 1].phrase === units[i].phrase) ? units[i - 1] : null; }

  // 1. ㅎ deletion after a sonorant
  if (hieutDeletion) {
    for (var i = 0; i < units.length; i++) {
      var p = prev(i);
      if (units[i].cho === "ㅎ" && p && !keepsHieut(units[i].wordText, units[i].k)) {
        var pj = p.jong;
        if (pj === "" || pj === "ㄴ" || pj === "ㅁ" || pj === "ㅇ" || pj === "ㄹ") units[i].cho = "ㅇ";
        else if (pj === "ㄶ") { p.jong = "ㄴ"; units[i].cho = "ㅇ"; }
        else if (pj === "ㅀ") { p.jong = "ㄹ"; units[i].cho = "ㅇ"; }
      }
    }
  }
  for (var i = 0; i < units.length; i++) {
    var u = units[i], nx = next(i);
    if (!u.jong) continue;
    if (nx && nx.cho === "ㅇ") {
      // liaison (not into glide vowels, as in v1.8; ㅇ coda never moves; ㅎ coda drops)
      if (u.jong === "ㅇ") continue;
      if (u.jong === "ㅎ") { u.jong = ""; continue; }
      if (GLIDE_V[nx.jung]) { u.jong = NEUTRAL[COMPLEX_REDUCE[u.jong] || u.jong]; continue; }
      if (u.jong === "ㄶ" || u.jong === "ㅀ") { nx.cho = COMPLEX[u.jong][0]; u.jong = ""; continue; }
      // across a word boundary the coda neutralises first (못 이겨 → 모디겨, 옷 안 → 오단).
      // Lyrics must be entered word by word, with "+" for the following syllables, so a new
      // lyric entry is a real word boundary (particles and endings stay inside their word).
      if (nx.word !== u.word) { nx.cho = NEUTRAL[COMPLEX_REDUCE[u.jong] || u.jong]; u.jong = ""; continue; }
      if (COMPLEX[u.jong]) { var c = COMPLEX[u.jong]; u.jong = c[0]; nx.cho = c[1]; continue; }
      nx.cho = u.jong; u.jong = "";
      continue;
    }
    // aspiration: coda ㅎ + stop, coda stop + ㅎ
    if (nx && u.jong === "ㅎ" && ASPIRATE[nx.cho]) { nx.cho = ASPIRATE[nx.cho]; u.jong = ""; continue; }
    var red = NEUTRAL[COMPLEX_REDUCE[u.jong] || u.jong] || "";
    if (nx && nx.cho === "ㅎ" && ASPIRATE[red]) { nx.cho = ASPIRATE[red]; u.jong = ""; continue; }
    // ㄹ after any coda but ㄴ/ㄹ becomes ㄴ (독립 → 동닙, 심리 → 심니)
    if (nx && nx.cho === "ㄹ" && red !== "ㄹ" && red !== "ㄴ") nx.cho = "ㄴ";
    // nasalisation
    if (nx && (nx.cho === "ㄴ" || nx.cho === "ㅁ") && NASALISE[red]) red = NASALISE[red];
    // lateralisation ㄹ+ㄴ, ㄴ+ㄹ
    if (nx && red === "ㄹ" && nx.cho === "ㄴ") nx.cho = "ㄹ";
    if (nx && red === "ㄴ" && nx.cho === "ㄹ") red = "ㄹ";
    u.jong = red;
  }
}

// ─── Language + phonemes per unit ────────────────────────────
function assignPhonemes(units, nunEnglish, ehEnglish) {
  for (var i = 0; i < units.length; i++) {
    var u = units[i], lang, vowel, onset;
    // intervocalic: a word-initial syllable after an open syllable in the same phrase
    // behaves like word-medial (Japanese [b/d/g])
    if (u.pos === "W" && i > 0 && units[i - 1].phrase === u.phrase && !units[i - 1].jong) u.pos = "M";

    if (u.syl === "는" && nunEnglish && u.cho === "ㄴ" && u.jong === "ㄴ") {
      u.lang = "english"; u.parts = ["n", "ih", "n"]; u.borrow = ""; continue;
    }
    if (EN_VOWEL[u.jung])      { lang = "english";  vowel = EN_VOWEL[u.jung]; }
    else if (ehEnglish && (u.jung === "ㅐ" || u.jung === "ㅔ")) { lang = "english"; vowel = "eh"; }
    else if (ZH_VOWEL[u.jung]) { lang = "mandarin"; vowel = ZH_VOWEL[u.jung]; }
    else {
      lang = "japanese"; vowel = JP_VOWEL[u.jung];
      // switch to Mandarin only for a stop Japanese can't give, where Mandarin has the pair
      if (stopWantsMandarin(u.cho, u.pos) && ZH_FOR_JP_VOWEL[u.jung] &&
          zhPairOK(STOP_PLACE[u.cho], u.jung)) {
        lang = "mandarin"; vowel = ZH_FOR_JP_VOWEL[u.jung];
      }
    }
    // ㄹ coda after ㅏ/ㅓ/ㅗ: English [l] doesn't work here.
    //   ㅓ/ㅗ + ㄹ with another note following in the phrase → English [oy] (no coda)
    //   otherwise → Mandarin [a/o z`]
    // ㄹ-ㄹ geminate (말라, 잘 나오는 → 잘라): [l] on both notes at 180% duration.
    var nx = (i + 1 < units.length && units[i + 1].phrase === u.phrase) ? units[i + 1] : null;
    var pr = (i > 0 && units[i - 1].phrase === u.phrase) ? units[i - 1] : null;
    u.gemCoda  = (u.jong === "ㄹ" && nx !== null && nx.cho === "ㄹ");
    u.gemOnset = (u.cho === "ㄹ" && pr !== null && pr.gemCoda === true);
    var dropCoda = false;
    if (u.jong === "ㄹ" && !u.gemCoda) {
      // [z`] is the priority for a ㄹ coda: the note goes Mandarin whatever its vowel,
      // except these, when another note follows in the phrase:
      if ((u.jung === "ㅓ" || u.jung === "ㅗ") && nx) { lang = "english"; vowel = "oy"; dropCoda = true; }
      // same for ㅏ + ㄹ, but only after ㅈ/ㅊ → English [ay] (잘 가 → [jh ay])
      else if (u.jung === "ㅏ" && (u.cho === "ㅈ" || u.cho === "ㅊ") && nx) { lang = "english"; vowel = "ay"; dropCoda = true; }
      else { lang = "mandarin"; vowel = ZH_BEFORE_L[u.jung]; }
    }
    if ((u.gemCoda || u.gemOnset) && lang === "japanese") {
      if (ZH_FOR_JP_VOWEL[u.jung]) { lang = "mandarin"; vowel = ZH_FOR_JP_VOWEL[u.jung]; }
      else if (u.jung === "ㅐ" || u.jung === "ㅔ") { lang = "english"; vowel = "eh"; }
    }

    onset = STOP_PLACE[u.cho] ? stopOnset(u.cho, lang, u.pos) : otherOnset(u.cho, lang, u.jung);
    if (u.gemOnset && lang !== "japanese") onset = "l";

    // tapped ㄹ is only ever English [dx] or Japanese [r]. On a Mandarin note it moves onto
    // the previous open note in that note's language; if the previous note is Mandarin or
    // missing, a ㅡ syllable goes English [dx ih] instead (as in your 다른 → [dx ih n]).
    u.flag = "";
    if (lang === "mandarin" && u.cho === "ㄹ" && !u.gemOnset) {
      var pp = (i > 0 && units[i - 1].phrase === u.phrase) ? units[i - 1] : null;
      if (pp && !pp.jong && pp.lang === "english")       { pp.parts.push("dx"); onset = ""; }
      else if (pp && !pp.jong && pp.lang === "japanese") { pp.parts.push("r");  onset = ""; }
      else if (u.jung === "ㅡ") {
        lang = "english"; onset = "dx";
        if (u.jong === "ㄹ") { vowel = "er"; dropCoda = true; }   // 날들을 → 을 [dx er]
        else vowel = "ih";
      }
      else { u.flag = " (no tap available: Mandarin [l])"; }
    }

    // borrowing onto the previous note when it is Japanese and ends open
    var p = (i > 0 && units[i - 1].phrase === u.phrase) ? units[i - 1] : null;
    var pOpenJP = p && p.lang === "japanese" && !p.jong;
    if (lang === "english" && pOpenJP) {
      // English has no Japanese [j]
      if ((u.cho === "ㅈ" || u.cho === "ㅉ") && u.jung !== "ㅕ") {
        p.parts.push("j"); onset = "";
      }
      // ㅕ after a consonant: the palatalised onset goes on the Japanese note, English keeps [ao]
      else if (u.jung === "ㅕ" && u.cho !== "ㅇ") {
        var jpOn = STOP_PLACE[u.cho] ? stopOnset(u.cho, "japanese", u.pos) : otherOnset(u.cho, "japanese", u.jung);
        if (JP_PALATAL[jpOn]) { p.parts.push(JP_PALATAL[jpOn]); onset = ""; vowel = "ao"; }
      }
    }
    u.lang = lang;
    u.parts = [];
    if (onset) u.parts.push(onset);
    var vs = vowel.split(" ");
    for (var v = 0; v < vs.length; v++) u.parts.push(vs[v]);
    var cd = dropCoda ? "" : codaPhoneme(u.jong, lang);
    if (u.gemCoda && lang !== "japanese") cd = "l";
    if (cd) u.parts.push(cd);

    // duration only for the geminate [l]s; everything else keeps the engine default
    u.dur = null;
    if ((u.gemOnset && onset === "l") || (u.gemCoda && cd === "l")) {
      u.dur = [];
      for (var d = 0; d < u.parts.length; d++) u.dur.push(1.0);
      if (u.gemOnset && onset === "l") u.dur[0] = 1.8;
      if (u.gemCoda && cd === "l") u.dur[u.parts.length - 1] = 1.8;
    }
  }
}

// ─── Entry point ─────────────────────────────────────────────
function main() {
  var notes = getSelectedNotes();
  if (notes.length === 0) {
    SV.showMessageBoxAsync("Hangul Converter 2.0", "No notes selected.", function () { SV.finish(); });
    return;
  }
  if (typeof notes[0].setLanguageOverride !== "function") {
    SV.showMessageBoxAsync("Hangul Converter 2.0", "setLanguageOverride is missing (needs 1.9.0b2+).", function () { SV.finish(); });
    return;
  }
  SV.showCustomDialogAsync({
    title: "Hangul Converter 2.0",
    message: "Lyrics must be entered word by word: the first note holds the whole word, \"+\" notes hold the rest.",
    buttons: "OkCancel",
    widgets: [
      { name: "dry",    type: "CheckBox", text: "Dry run (report only, change nothing)", default: false },
      { name: "hieut",  type: "CheckBox", text: "ㅎ deletion after sonorants", default: true },
      { name: "nunEn",  type: "CheckBox", text: "는 as English [n ih n] instead of Mandarin [n i\\ n]", default: false },
      { name: "ehEn",   type: "CheckBox", text: "ㅐ/ㅔ as English [eh] instead of Japanese [e]", default: false }
    ]
  }, function (result) {
    if (!result || result.status === false) { SV.finish(); return; }
    var built = buildUnits(notes);
    var units = built.units;
    applyKorean(units, result.answers.hieut);
    assignPhonemes(units, result.answers.nunEn, result.answers.ehEn);

    var lines = [], same = 0;
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      var curLang = u.note.getLanguageOverride() || "(default)";
      var cur = curLang + " [" + u.note.getPhonemes() + "]";
      var neu = u.lang + " [" + u.parts.join(" ") + "]" + (u.dur ? " dur " + u.dur.join("/") : "") + (u.flag || "");
      var match = (u.note.getPhonemes() === u.parts.join(" ") &&
                   (u.note.getLanguageOverride() || "japanese") === u.lang);
      if (match) same++;
      lines.push((match ? "  " : "≠ ") + u.syl + " " + u.pos + "   " + cur + "  →  " + neu);
    }
    var apply = !result.answers.dry;
    if (apply) {
      for (var i = 0; i < units.length; i++) {
        if (!VALID_LANG[units[i].lang]) continue;     // never pass an unlisted string
        units[i].note.setLanguageOverride(units[i].lang);
        units[i].note.setPhonemes(units[i].parts.join(" "));
        if (units[i].dur) {
          var at = units[i].note.getAttributes();
          at.dur = units[i].dur;
          units[i].note.setAttributes(at);
        }
      }
    }
    var head = (apply ? "APPLIED. " : "DRY RUN. ") + units.length + " syllable notes, " +
               same + " already match.\n";
    if (built.errors.length) head += "Skipped: " + built.errors.join("; ") + "\n";
    SV.showMessageBoxAsync("Hangul Converter 2.0", head + "\n" + lines.join("\n"), function () { SV.finish(); });
  });
}
