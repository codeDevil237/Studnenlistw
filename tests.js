const L = require("./logic.js");
const assert = require("assert");
const e = (id,name,date,start,end)=>({id,name,date,start,end});

// Echte Kollision
assert(L.overlaps(e(1,"A","2026-12-03","14:30","18:00"), e(2,"B","2026-12-03","15:00","18:00")));
// Ablösung zur gleichen Uhrzeit = keine Kollision
assert(!L.overlaps(e(1,"A","2026-12-03","02:00","07:00"), e(2,"B","2026-12-03","07:00","14:30")));
// Nachtschicht Dauer + Kollision am Folgetag früh
const night = e(1,"A","2026-12-03","22:00","06:00");
assert.strictEqual(L.interval(night).durationMin, 480);
assert(L.interval(night).overnight);
assert(L.overlaps(night, e(2,"B","2026-12-04","05:00","07:00")));
assert(!L.overlaps(night, e(2,"B","2026-12-04","06:00","14:30")));
// Lange Schicht 22:00–13:30 = 15,5 Std.
assert.strictEqual(L.interval(e(1,"A","2026-12-03","22:00","13:30")).durationMin, 930);
// conflictIds markiert beide, nicht den unbeteiligten
const ids = L.conflictIds([e("a","A","2026-12-03","14:30","18:00"),e("b","B","2026-12-03","15:00","18:00"),e("c","C","2026-12-03","22:00","06:00")]);
assert(ids.has("a") && ids.has("b") && !ids.has("c"));
// Farbe stabil pro Name
assert.strictEqual(L.colorFor("Alex"), L.colorFor(" alex "));
// Monatsbereich inkl. Puffer und Jahreswechsel
const r = L.monthRange("2026-12");
assert.strictEqual(r.start,"2026-12-01"); assert.strictEqual(r.end,"2027-01-01");
assert.strictEqual(r.loadStart,"2026-11-29");
console.log("Alle Tests bestanden ✔");

// Import-Parser mit Formaten aus der WhatsApp-Gruppe
const imp = L.parseImport([
  "Mario",
  "Montag 02.11/13.30-15.00",
  "Donnerstag 12.11/13.30-18.00",
  "Halil",
  "01.11 22:00 - 06:30",
  "14.11 1900-0230",
  "Jamil",
  "08.11",
  "Lh 2-7",
  "22.11 7-14:30"
].join("\n"), 2026, "");
assert.strictEqual(imp.entries.length, 6, JSON.stringify(imp));
assert.deepStrictEqual(imp.entries[0], {name:"Mario",date:"2026-11-02",start:"13:30",end:"15:00",note:""});
assert.deepStrictEqual(imp.entries[2], {name:"Halil",date:"2026-11-01",start:"22:00",end:"06:30",note:""});
assert.deepStrictEqual(imp.entries[3], {name:"Halil",date:"2026-11-14",start:"19:00",end:"02:30",note:""});
assert.deepStrictEqual(imp.entries[4], {name:"Jamil",date:"2026-11-08",start:"02:00",end:"07:00",note:"Lh"});
assert.deepStrictEqual(imp.entries[5], {name:"Jamil",date:"2026-11-22",start:"07:00",end:"14:30",note:""});
console.log("Import-Tests bestanden ✔");

// Offene Zeiten: Nachtschicht vom Vortag deckt bis 06:00, dann Lücke bis 14:30
const gaps = L.uncovered([
  e(1,"A","2026-12-02","22:00","06:00"),
  e(2,"B","2026-12-03","14:30","22:00")
], "2026-12-03", 0, 1440);
assert.deepStrictEqual(gaps, [[360,870],[1320,1440]]);
assert.strictEqual(L.PALETTE.length, 20);
console.log("Analyse-Tests bestanden ✔");

// Soll-Plan: 2 Personen nötig, nur 1 da -> unterbesetzt
const under = L.understaffed([
  e(1,"A","2026-12-03","07:00","15:00"),
  e(2,"B","2026-12-03","10:00","18:00")
], "2026-12-03", 420, 1080, 2);
assert.deepStrictEqual(under, [[420,600,1],[900,1080,1]]);
console.log("Soll-Plan-Tests bestanden ✔");

// Plan-Schicht 07-15, Ist nur 07-12 -> 12-15 offen
assert.deepStrictEqual(
  L.planGaps(e(9,"Chef-Plan","2026-12-03","07:00","15:00"), [e(1,"A","2026-12-03","07:00","12:00")]),
  [[720,900]]);
console.log("Plan-Abgleich-Tests bestanden ✔");
assert.strictEqual(L.colorFor("Mario",{mario:"#ff00aa"}),"#ff00aa");
console.log("Farb-Tests bestanden ✔");
assert.strictEqual(L.breakDeduction(360),0);
assert.strictEqual(L.breakDeduction(361),30);
assert.strictEqual(L.breakDeduction(540),30);
assert.strictEqual(L.breakDeduction(541),45);
assert.strictEqual(L.breakDeduction(600),45);
assert.strictEqual(L.netMinutes(510),480); // 8,5 Std. brutto = 8 Std. netto
console.log("Pausen-Tests bestanden ✔");
const cls=L.classifyImport([
  {name:"Mario",date:"2026-12-05",start:"07:00",end:"15:00",kind:"ist"},
  {name:"Mario",date:"2026-12-05",start:"07:00",end:"15:00",kind:"ist"},
  {name:"Mario",date:"2026-12-06",start:"08:00",end:"16:00",kind:"ist"},
  {name:"Mario",date:"2026-12-07",start:"07:00",end:"15:00",kind:"ist"}
],[{name:"mario",date:"2026-12-05",start:"07:00",end:"15:00",kind:"ist"},
   {name:"Mario",date:"2026-12-06",start:"07:00",end:"15:00",kind:"ist"}]);
assert.deepStrictEqual(cls.map(x=>[x.dup,x.sameDay]),[[true,false],[true,false],[false,true],[false,false]]);
console.log("Import-Abgleich-Tests bestanden ✔");
const cls2=L.classifyImport([{name:"Bobby",date:"2026-12-05",start:"09:00",end:"14:00",kind:"ist"}],
  [{id:"alt1",name:"Bobby",date:"2026-12-05",start:"08:00",end:"13:30",kind:"ist"}]);
assert.strictEqual(cls2[0].sameDay,true); assert.strictEqual(cls2[0].replaceId,"alt1");
assert.strictEqual(cls2[0].oldStart,"08:00");
console.log("Abweichungs-Tests bestanden ✔");

// Exakte Kollisionsfenster: Zeit, Dauer, gleiche Person, Nachtschicht
const ov1=L.overlapInfo(e(1,"Alex","2026-12-03","12:00","18:00"),e(2,"Sam","2026-12-03","15:00","20:00"));
assert.deepStrictEqual([ov1.startDate,ov1.startTime,ov1.endDate,ov1.endTime,ov1.durationMin,ov1.samePerson],
  ["2026-12-03","15:00","2026-12-03","18:00",180,false]);
assert.strictEqual(L.overlapInfo(e(1,"Alex","2026-12-03","02:00","07:00"),e(2,"Sam","2026-12-03","07:00","14:30")),null);
const ovNight=L.overlapInfo(e(1,"Alex","2026-12-03","22:00","06:00"),e(2,"Sam","2026-12-03","23:30","01:30"));
assert.deepStrictEqual([ovNight.startDate,ovNight.startTime,ovNight.endDate,ovNight.endTime,ovNight.durationMin],
  ["2026-12-03","23:30","2026-12-04","01:30",120]);
const ovSame=L.overlapInfo(e(1,"Alex","2026-12-03","07:00","15:00"),e(2," alex ","2026-12-03","14:00","16:00"));
assert.strictEqual(ovSame.samePerson,true); assert.strictEqual(ovSame.durationMin,60);
const pairs=L.conflictPairs([
  e("a","Alex","2026-12-03","12:00","18:00"),e("b","Sam","2026-12-03","15:00","20:00"),
  e("c","Kim","2026-12-03","20:00","22:00")]);
assert.strictEqual(pairs.length,1); assert.strictEqual(pairs[0].durationMin,180);
const detailed=L.conflictsDetailedFor(e("x","Alex","2026-12-03","12:00","18:00"),
  [e("x","Alex","2026-12-03","12:00","18:00"),e("y","Sam","2026-12-03","17:30","19:00")]);
assert.strictEqual(detailed.length,1); assert.strictEqual(detailed[0].startTime,"17:30");
console.log("Kollisionsfenster-Tests bestanden ✔");

// Kompakte Tages-Timeline: Nachtschicht wird an beiden Tagen korrekt gezeigt
const segStart=L.daySegment(night,"2026-12-03");
const segNext=L.daySegment(night,"2026-12-04");
assert.deepStrictEqual([segStart.startMin,segStart.endMin,segStart.continuesBefore,segStart.continuesAfter],[1320,1440,false,true]);
assert.deepStrictEqual([segNext.startMin,segNext.endMin,segNext.continuesBefore,segNext.continuesAfter],[0,360,true,false]);
assert.strictEqual(L.daySegment(night,"2026-12-05"),null);
assert.strictEqual(L.shiftType(e(1,"A","2026-12-03","06:00","14:00")),"frueh");
assert.strictEqual(L.shiftType(e(1,"A","2026-12-03","14:00","22:00")),"spaet");
assert.strictEqual(L.shiftType(e(1,"A","2026-12-03","22:00","06:00")),"nacht");
console.log("Tages-Timeline-Tests bestanden ✔");

// 1.4.1: Nachtschicht-Beschriftung und Spuren ohne Verdeckung
assert.strictEqual(L.segmentTimeLabel(night, segStart), "ab 22:00 ↦");
assert.strictEqual(L.segmentTimeLabel(night, segNext), "↪ bis 06:00");
assert(!L.segmentTimeLabel(night, segNext).includes("22:00"));
assert.strictEqual(
  L.segmentTimeLabel(e(1,"A","2026-12-03","07:00","15:00"),
    L.daySegment(e(1,"A","2026-12-03","07:00","15:00"),"2026-12-03")),
  "07:00–15:00");
const laneItems=[
  {id:"a",seg:{startMin:0,endMin:360}},
  {id:"b",seg:{startMin:120,endMin:420}},   // überlappt a -> eigene Spur
  {id:"c",seg:{startMin:420,endMin:900}},   // Ablösung an b -> darf Spur teilen
  {id:"d",seg:{startMin:1320,endMin:1440}}
];
const lanes=L.assignLanes(laneItems);
assert.strictEqual(lanes.length,2);
for (const lane of lanes)
  for (let i=0;i<lane.length;i++) for (let j=i+1;j<lane.length;j++)
    assert(lane[i].seg.endMin<=lane[j].seg.startMin || lane[j].seg.endMin<=lane[i].seg.startMin,
      "Spur überdeckt sich");
assert(!lanes.some(l=>l.some(x=>x.id==="a") && l.some(x=>x.id==="b"))); // Überlappung getrennt
assert(lanes.some(l=>l.some(x=>x.id==="c") && l.length>1)); // Ablösung darf Spur teilen
console.log("Lesbarkeits-/Spuren-Tests bestanden ✔");

// 1.5.0: Schnell-Korrektur nur Ist-Einträge der Person im Monat, nie Chef-Plan
const corrData=[
  {...e("p1","Alex","2026-12-03","07:00","15:00"),kind:"ist"},
  {...e("p2","Alex","2026-12-03","14:00","16:00"),kind:"ist"}, // kollidiert mit p1
  {...e("p3","Alex","2026-12-04","22:00","06:00"),kind:"ist"},
  {...e("plan1","Alex","2026-12-03","07:00","15:00"),kind:"plan"},
  {...e("other","Sam","2026-12-03","07:00","15:00"),kind:"ist"},
  {...e("next","Alex","2027-01-03","07:00","15:00"),kind:"ist"}
];
const corr=L.correctionEntries(corrData," alex ","2026-12");
assert.deepStrictEqual(corr.map(x=>x.id),["p1","p2","p3"]);
assert(!corr.some(x=>x.kind==="plan"));
const coll=L.collidingIds(corrData);
assert(coll.has("p1") && coll.has("p2") && coll.has("other"));
assert(!coll.has("plan1") && !coll.has("p3"));
assert.deepStrictEqual(corr.filter(x=>coll.has(x.id)).map(x=>x.id),["p1","p2"]);
console.log("Schnell-Korrektur-Tests bestanden ✔");

// 1.6.0: Korrektur-Erkennung beim Import eines korrigierten Stundenzettels
const existing160=[
  {...e("a1","Alex","2026-12-01","07:00","15:00"),kind:"ist",note:""},
  {...e("a2","Alex","2026-12-02","22:00","06:00"),kind:"ist",note:""},
  {...e("a3","Alex","2026-12-03","07:00","15:00"),kind:"ist",note:""}, // fehlt im neuen Zettel
  {...e("a4","Alex","2026-12-04","07:00","15:00"),kind:"ist",note:""},
  {...e("planA","Alex","2026-12-02","07:00","15:00"),kind:"plan",note:""}, // Chef-Plan: nie anfassen
  {...e("b1","Sam","2026-12-02","07:00","15:00"),kind:"ist",note:""}
];
const cand160=[
  {name:" alex ",date:"2026-12-01",start:"07:00",end:"15:00",kind:"ist"},  // unverändert (Name tolerant)
  {name:"Alex",date:"2026-12-02",start:"23:00",end:"07:00",kind:"ist"},    // korrigiert
  {name:"Alex",date:"2026-12-04",start:"07:00",end:"15:00",kind:"ist"},    // unverändert
  {name:"Alex",date:"2026-12-05",start:"07:00",end:"15:00",kind:"ist"},    // neu
  {name:"Alexandra",date:"2026-12-05",start:"07:00",end:"15:00",kind:"ist"} // unbekannter Name: neu, nicht geraten
];
const cls160=L.classifyImport(cand160, existing160);
assert.deepStrictEqual(cls160.map(x=>x.status),
  ["unchanged","corrected","unchanged","new","new"]);
assert.strictEqual(cls160[1].replaceId,"a2"); // nicht der Plan-Eintrag planA
assert.deepStrictEqual([cls160[1].oldStart,cls160[1].oldEnd],["22:00","06:00"]);
assert.strictEqual(cls160[0].nameKnown,true);
assert.strictEqual(cls160[4].nameKnown,false); // Schreibweise prüfen lassen
assert.strictEqual(L.normName("  Alex   Neu "),"alex neu");
// Fehlend im Zettel: nur a3, nie Plan, nie andere Person, nie außerhalb
const missing160=L.importMissingEntries(cand160, existing160);
assert.deepStrictEqual(missing160.map(x=>x.id),["a3"]);
// Konservativ: einzelner neuer Eintrag schlägt keine Löschungen vor
assert.deepStrictEqual(
  L.importMissingEntries([{name:"Alex",date:"2026-12-05",start:"07:00",end:"15:00",kind:"ist"}], existing160),[]);
// Plan-Import gleicht nur mit Plan ab, Ist bleibt unberührt (und umgekehrt)
const clsPlan=L.classifyImport(
  [{name:"Alex",date:"2026-12-02",start:"08:00",end:"16:00",kind:"plan"}], existing160);
assert.strictEqual(clsPlan[0].status,"corrected");
assert.strictEqual(clsPlan[0].replaceId,"planA");
const missingPlan=L.importMissingEntries([
  {name:"Alex",date:"2026-12-01",start:"07:00",end:"15:00",kind:"plan"},
  {name:"Alex",date:"2026-12-02",start:"07:00",end:"15:00",kind:"plan"},
  {name:"Alex",date:"2026-12-04",start:"07:00",end:"15:00",kind:"plan"}], existing160);
assert.deepStrictEqual(missingPlan,[]); // Ist-Einträge werden nie als fehlend vorgeschlagen
// Zwei Schichten am selben Tag: jede bekommt ihr eigenes Gegenstück
const clsTwo=L.classifyImport([
  {name:"Alex",date:"2026-12-06",start:"07:00",end:"12:00",kind:"ist"},
  {name:"Alex",date:"2026-12-06",start:"13:00",end:"18:00",kind:"ist"}],
  [{...e("t1","Alex","2026-12-06","07:00","12:00"),kind:"ist"},
   {...e("t2","Alex","2026-12-06","12:00","17:00"),kind:"ist"}]);
assert.deepStrictEqual(clsTwo.map(x=>[x.status,x.replaceId]),
  [["unchanged",null],["corrected","t2"]]);
console.log("Korrektur-Erkennungs-Tests bestanden ✔");

// 1.6.0: Sprachen vollständig, keine fehlenden Schlüssel
const I18N = require("./i18n.js");
assert.deepStrictEqual(I18N.LANGS.map(l=>l.code),["de","tr","ar","zh","ru","en","fr"]);
assert.deepStrictEqual(I18N.LANGS.map(l=>l.name),
  ["Deutsch","Türkçe","العربية","中文","Русский","English","Français"]);
assert.strictEqual(I18N.LANGS.find(l=>l.code==="ar").dir,"rtl");
const deKeys=Object.keys(I18N.DICT.de).sort();
for (const lang of I18N.LANGS){
  assert.deepStrictEqual(Object.keys(I18N.DICT[lang.code]).sort(),deKeys,
    "Schlüssel fehlen in "+lang.code);
  for (const key of deKeys)
    assert(I18N.DICT[lang.code][key].trim().length>0, lang.code+" leer: "+key);
}
assert.strictEqual(new Set(I18N.ROWS.map(r=>r[0])).size,I18N.ROWS.length);
for (const key of ["impGroupCorrected","impOld","impNew","imgModeSplit","imgModeList",
                   "imgModeBig","imgChecked","imgProgress","imgUncheckedWarn"])
  for (const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key], lang.code+" "+key);
console.log("Sprach-Tests bestanden ✔ ("+deKeys.length+" Schlüssel × 7 Sprachen)");
