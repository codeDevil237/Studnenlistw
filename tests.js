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

// 1.6.1: exakte 24-Stunden-Geometrie (left/width in Prozent, keine Mindestbreite)
const geoEq=(geo,left,width,label)=>{
  assert(geo, label+" fehlt");
  assert(Math.abs(geo.leftPct-left)<1e-9, label+" left "+geo.leftPct+" != "+left);
  assert(Math.abs(geo.widthPct-width)<1e-9, label+" width "+geo.widthPct+" != "+width);
};
// 21:00–09:00: Starttag 21–24 = 3 Std. = 12,5 %, Folgetag 00–09 = 9 Std. = 37,5 %
const night2109=e(1,"A","2026-12-03","21:00","09:00");
geoEq(L.entryDayGeometry(night2109,"2026-12-03"),87.5,12.5,"21–09 Starttag");
geoEq(L.entryDayGeometry(night2109,"2026-12-04"),0,37.5,"21–09 Folgetag");
assert.strictEqual(
  L.entryDayGeometry(night2109,"2026-12-03").widthPct+
  L.entryDayGeometry(night2109,"2026-12-04").widthPct,50);
// 19:30–06:00
const night1930=e(1,"A","2026-12-03","19:30","06:00");
geoEq(L.entryDayGeometry(night1930,"2026-12-03"),81.25,18.75,"19:30–06 Starttag");
geoEq(L.entryDayGeometry(night1930,"2026-12-04"),0,25,"19:30–06 Folgetag");
// Tagesschichten
geoEq(L.entryDayGeometry(e(1,"A","2026-12-05","02:30","08:00"),"2026-12-05"),
  150/1440*100,330/1440*100,"02:30–08:00"); // 10,4167 % / 22,9167 %
geoEq(L.entryDayGeometry(e(1,"A","2026-12-05","08:00","13:30"),"2026-12-05"),
  480/1440*100,330/1440*100,"08:00–13:30"); // 33,3333 % / 22,9167 %
// 12 Stunden am selben Tag = exakt 50 % der Leiste
geoEq(L.entryDayGeometry(e(1,"A","2026-12-05","06:00","18:00"),"2026-12-05"),25,50,"12 Std.");
// Sehr kurze Schicht wird nicht künstlich verbreitert (10 Min. = 0,6944 %)
geoEq(L.dayTimelineGeometry(600,610),600/1440*100,10/1440*100,"10 Min. ohne Mindestbreite");
// Kollisions-Intervall auf Kalendertage zugeschnitten (21:00–09:00 Überschneidung)
const ovGeo=L.overlapInfo(e(1,"A","2026-12-03","21:00","09:00"),
                          e(2,"B","2026-12-03","20:00","10:00"));
geoEq(L.intervalDayGeometry(ovGeo,"2026-12-03"),87.5,12.5,"Kollision Starttag");
geoEq(L.intervalDayGeometry(ovGeo,"2026-12-04"),0,37.5,"Kollision Folgetag");
assert.strictEqual(L.intervalDayGeometry(ovGeo,"2026-12-05"),null);
console.log("24-Stunden-Geometrie-Tests bestanden ✔");

// 1.6.1: Statistiken/Charts mit nachgerechneten Beispielen
const stats161=L.summarizeEntries([
  e(1,"Alex","2026-12-03","21:00","09:00"),   // 720 brutto, 45 Pause, 675 netto
  e(2,"Alex","2026-12-04","07:00","15:30"),   // 510 brutto, 30 Pause, 480 netto
  e(3,"Sam","2026-12-04","02:30","08:00"),    // 330 brutto, 0 Pause, 330 netto
  e(4,"Sam","2026-12-04","08:00","13:30")     // 330 brutto, 0 Pause, 330 netto
]);
assert.deepStrictEqual(
  [stats161.byPerson.Alex.grossMin,stats161.byPerson.Alex.breakMin,stats161.byPerson.Alex.netMin,stats161.byPerson.Alex.shifts],
  [1230,75,1155,2]);
assert.deepStrictEqual(
  [stats161.byPerson.Sam.grossMin,stats161.byPerson.Sam.breakMin,stats161.byPerson.Sam.netMin,stats161.byPerson.Sam.shifts],
  [660,0,660,2]);
assert.deepStrictEqual(
  [stats161.totals.grossMin,stats161.totals.breakMin,stats161.totals.netMin,stats161.totals.shifts],
  [1890,75,1815,4]);
assert.strictEqual(stats161.totals.grossMin-stats161.totals.breakMin,stats161.totals.netMin);
// Nachtschicht zählt genau einmal am Starttag, nicht zusätzlich am Folgetag
assert.strictEqual(stats161.byDay["2026-12-03"],675);
assert.strictEqual(stats161.byDay["2026-12-04"],1140);
assert.strictEqual(Object.values(stats161.byDay).reduce((a,b)=>a+b,0),stats161.totals.netMin);
// Balken exakt proportional zum Maximum, Anteil an der Gesamtsumme, keine Mindestbreite
const barAlex=L.proportionalBar(1155,1155,1815);
const barSam=L.proportionalBar(660,1155,1815);
assert(Math.abs(barAlex.widthPct-100)<1e-9 && Math.abs(barAlex.sharePct-1155/1815*100)<1e-9);
assert(Math.abs(barSam.widthPct-660/1155*100)<1e-9);   // 57,142857 %
assert(Math.abs(barSam.sharePct-660/1815*100)<1e-9);   // 36,363636 %
assert(Math.abs(barAlex.sharePct+barSam.sharePct-100)<1e-9);
assert.deepStrictEqual(L.proportionalBar(0,0,0),{widthPct:0,sharePct:0});
assert(Math.abs(L.proportionalBar(1,1000,1000).widthPct-0.1)<1e-9); // nicht künstlich verbreitert
// Offene Planzeit ohne Doppelzählung bei überlappenden Plan-Schichten
assert.strictEqual(L.planOpenMinutes([
  e(1,"Plan A","2026-12-03","07:00","15:00"),
  e(2,"Plan B","2026-12-03","10:00","18:00")
],[e(3,"Alex","2026-12-03","07:00","12:00")]),360); // offen 12:00–18:00, einmal
assert.strictEqual(L.unionMinutes([[0,60],[30,90],[120,150],[150,180]]),150);
// Plan-Ist über Mitternacht: Plan 21–09, Ist 21–03 und 06–09 -> offen 03–06
assert.strictEqual(L.planOpenMinutes(
  [e(1,"Plan","2026-12-03","21:00","09:00")],
  [e(2,"Alex","2026-12-03","21:00","03:00"),e(3,"Sam","2026-12-04","06:00","09:00")]),180);
// Unterbesetzung mit Nachtschicht-Fortsetzung am Folgetag
assert.deepStrictEqual(
  L.understaffed([e(1,"Alex","2026-12-03","22:00","06:00")],"2026-12-04",0,480,1),
  [[360,480,0]]);
console.log("Statistik-/Chart-Tests bestanden ✔");

// 1.7.0: LBH · Lebenshilfe – Lücken zwischen Team-Schichten, schwarz reserviert
// Nachtschicht 22–06 + Früh 06–13:30 + Nachtschicht ab 22:00
// => LBH 13:30–22:00 = 8,5 Std. = 510 Min. = 35,4167 % der 24h-Leiste
const lbhTeam=[
  e(1,"Alex","2026-12-03","22:00","06:00"),
  e(2,"Sam","2026-12-04","06:00","13:30"),
  e(3,"Alex","2026-12-04","22:00","06:00")
];
const lbh1=L.lbhGaps(lbhTeam,"2026-12-04");
assert.strictEqual(lbh1.length,1);
assert.deepStrictEqual([lbh1[0].startMin,lbh1[0].endMin,lbh1[0].durationMin],[810,1320,510]);
assert(Math.abs(lbh1[0].leftPct-56.25)<1e-9);
assert(Math.abs(lbh1[0].widthPct-510/1440*100)<1e-9); // 35,4167 %
// Lückenlose Abdeckung => keine LBH-Zeile
assert.deepStrictEqual(L.lbhGaps([
  e(1,"Alex","2026-12-03","22:00","06:00"),
  e(2,"Sam","2026-12-04","06:00","14:30"),
  e(3,"Kim","2026-12-04","14:30","22:00"),
  e(4,"Alex","2026-12-04","22:00","06:00")
],"2026-12-04"),[]);
// Leerer Tag und nur eine Schicht: kein LBH (nicht vor erster/nach letzter)
assert.deepStrictEqual(L.lbhGaps(lbhTeam,"2026-12-10"),[]);
assert.deepStrictEqual(L.lbhGaps([e(1,"Sam","2026-12-04","06:00","13:30")],"2026-12-04"),[]);
// Mehrere Lücken, Überlappungen zählen als Abdeckung
assert.deepStrictEqual(L.lbhGaps([
  e(1,"A","2026-12-04","06:00","10:00"),
  e(2,"B","2026-12-04","09:00","12:00"),
  e(3,"C","2026-12-04","14:00","18:00"),
  e(4,"D","2026-12-04","20:00","22:00")
],"2026-12-04").map(g=>[g.startMin,g.endMin]),[[720,840],[1080,1200]]);
// Chef-Plan deckt keine LBH-Lücke ab und erzeugt selbst kein LBH
assert.strictEqual(L.lbhGaps([...lbhTeam,
  {...e(9,"Plan","2026-12-04","13:30","22:00"),kind:"plan"}],"2026-12-04").length,1);
assert.deepStrictEqual(L.lbhGaps([
  {...e(9,"Plan","2026-12-04","07:00","15:00"),kind:"plan"}],"2026-12-04"),[]);
// Schwarz/Fast-Schwarz reserviert, nicht in der Palette, Anzeige fällt zurück
assert.strictEqual(L.LBH_COLOR,"#000000");
assert(!L.PALETTE.some(c=>L.isReservedColor(c)),"Palette enthält Schwarz");
for (const c of ["#000","#000000","black","#111827","rgb(0, 0, 0)","#0a0a0a"])
  assert(L.isReservedColor(c),c+" muss reserviert sein");
for (const c of ["#2563eb","#dc2626","#334155","#7c3aed"])
  assert(!L.isReservedColor(c),c+" darf wählbar bleiben");
assert.notStrictEqual(L.colorFor("Alex",{alex:"#000000"}),"#000000");
assert.strictEqual(L.colorFor("Alex",{alex:"#ff00aa"}),"#ff00aa");
// LBH wird nie als Team-Stunden gezählt
const lbhStats=L.summarizeEntries(lbhTeam.filter(x=>x.date==="2026-12-04"));
assert(!("LBH" in lbhStats.byPerson) && !("LBH · Lebenshilfe" in lbhStats.byPerson));
assert.strictEqual(lbhStats.totals.shifts,2);
assert.deepStrictEqual(
  L.lbhGapsForDates(lbhTeam,["2026-12-03","2026-12-04"]).map(g=>[g.date,g.startMin,g.endMin]),
  [["2026-12-04",810,1320]]);
for (const key of ["lbhName","lbhLegend","lbhExplain","help11","blackReserved","whatsNew170","cl170"])
  for (const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key],lang.code+" "+key);
assert.strictEqual(I18N.DICT.de.lbhName,"LBH · Lebenshilfe");
console.log("LBH-Tests bestanden ✔");

// 1.8.0: Personen-Register – Namen bleiben ohne Einträge erhalten
let registry180=L.registerPersonName([],"  Marta   Test ","#123456");
assert.deepStrictEqual(registry180,[{name:"Marta Test",color:"#123456"}]);
registry180=L.registerPersonName(registry180,"marta test","#654321");
assert.strictEqual(registry180.length,1,"Kein Doppeleintrag im Register");
assert.strictEqual(registry180[0].color,"#654321","Ausdrücklicher Farbwechsel aktualisiert Register (2.1.0)");
const merged180=L.mergePersonRegistry(registry180,[
  e(1,"Alex","2026-12-04","07:00","15:00"),
  {...e(2,"Plan Only","2026-12-04","07:00","15:00"),kind:"plan"}
],[]);
assert.deepStrictEqual(merged180.map(p=>[p.name,p.shifts,p.registered]),
  [["Marta Test",0,true],["Alex",1,false]],"0-Person bleibt, Plan-Name nicht registriert");
assert.deepStrictEqual(
  L.mergePersonRegistry(registry180,[],["marta test"]),[],
  "Aktiv gelöschter/ausgeblendeter Name erscheint nicht");
const stats180=L.summarizeEntries([e(1,"Alex","2026-12-04","07:00","15:00")]);
assert.strictEqual(stats180.totals.shifts,1);
assert.deepStrictEqual(L.proportionalBar(0,stats180.byPerson.Alex.netMin,stats180.totals.netMin),
  {widthPct:0,sharePct:0},"0-Person bekommt keinen Balken");
for (const key of ["personRegisterTitle","personRegisterHint","noEntries","deleteName",
  "personDeleteConfirm","personDeleteWithEntries","personDeleteSqlNeeded",
  "personKeptRegister","help12","whatsNew180","cl180"])
  for (const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key],lang.code+" "+key);
const app180=require("fs").readFileSync(__dirname+"/app.js","utf8");
assert(app180.includes('rpc("delete_person"'),"delete_person RPC wird genutzt");
assert(app180.includes("personDeleteSqlNeeded"),"RPC-fehlt-Fallback vorhanden");
assert(app180.includes("stundenliste_hidden_persons"),"Lokales Ausblenden als Rückfall");
const personsSql=require("fs").readFileSync(__dirname+"/persons.sql","utf8");
assert(personsSql.includes("create or replace function delete_person(p_code text, p_name text)"));
assert(personsSql.includes("security definer") && personsSql.includes("perform check_code(p_code)"));
assert(personsSql.includes("grant execute on function delete_person(text,text) to anon"));
console.log("Personen-Register-Tests bestanden ✔");

// 1.9.0: Namensauswahl alphabetisch + Live-Filter
const pickerPeople=[
  {name:"Zora",shifts:2},{name:"Anna",shifts:1},{name:"Abel",shifts:0},
  {name:"Alex",shifts:0},{name:"Sabine",shifts:3},{name:"Berta",shifts:1},
  {name:"Ömer",shifts:0},{name:"Omar",shifts:1},{name:"Weiß",shifts:1}
];
assert.deepStrictEqual(
  L.filterPersonNames(pickerPeople,"","de").prefix.map(p=>p.name),
  ["Abel","Alex","Anna","Berta","Omar","Ömer","Sabine","Weiß","Zora"],
  "Alle Namen alphabetisch");
const pickerA=L.filterPersonNames(pickerPeople,"A","de");
assert.deepStrictEqual(pickerA.prefix.map(p=>p.name),["Abel","Alex","Anna"],
  "A zeigt nur A-Namen");
assert.deepStrictEqual(pickerA.contains,[],"Bei einem Buchstaben keine Teiltreffer");
assert.strictEqual(pickerA.total,3);
const pickerAb=L.filterPersonNames(pickerPeople,"Ab","de");
assert.deepStrictEqual(pickerAb.prefix.map(p=>p.name),["Abel"]);
assert.deepStrictEqual(pickerAb.contains.map(p=>p.name),["Sabine"],
  "Teiltreffer getrennt nach Präfix");
assert.deepStrictEqual(
  L.filterPersonNames(pickerPeople,"o","de").prefix.map(p=>p.name),
  ["Omar","Ömer"],"Umlaut-Toleranz ö/o");
assert.deepStrictEqual(
  L.filterPersonNames(pickerPeople,"weiss","de").prefix.map(p=>p.name),
  ["Weiß"],"ß/ss-Toleranz");
assert.strictEqual(L.filterPersonNames(pickerPeople,"anna","de").exact.name,"Anna");
assert.strictEqual(L.filterPersonNames(pickerPeople,"Zora Neu","de").isNew,true);
assert.strictEqual(L.foldNameSearch("  Ömer   Weiß "),"omer weiss");
for (const key of ["namePickerCount_one","namePickerCount_other","namePickerPrefix",
  "namePickerContains","namePickerNoMatch","namePickerNew","help13",
  "whatsNew190","whatsNew190b","cl190"])
  for (const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key],lang.code+" "+key);
const index190=require("fs").readFileSync(__dirname+"/index.html","utf8");
assert(index190.includes('id="fNameOptions"') && index190.includes('role="combobox"'));
assert(index190.includes('id="impNameOptions"'),"Namensauswahl auch im Import");
assert(!index190.includes('list="nameList"'),"Keine reine Browser-Datalist mehr");
console.log("Namensauswahl-Tests bestanden ✔");

// 1.10.0: Datenschutz-Statistik ohne persönliche Stunden
const cov110=L.coverageStats([
  e(1,"Alex","2026-12-03","22:00","06:00"),
  e(2,"Sam","2026-12-04","06:00","13:30"),
  e(3,"Alex","2026-12-04","22:00","06:00"),
  {...e(4,"Plan","2026-12-04","13:30","22:00"),kind:"plan"}
],["2026-12-04","2026-12-05"]);
assert.deepStrictEqual(
  [cov110.activeDays,cov110.teamMin,cov110.lbhMin,cov110.restMin,cov110.totalMin,cov110.persons,cov110.longestMin],
  [2,1290,510,1080,2880,2,810],
  "Abdeckung exakt: Team/LBH/Rest ohne Doppelzählung, Plan ignoriert");
assert(Math.abs(cov110.teamPct-44.7916666667)<1e-9);
assert(Math.abs(cov110.lbhPct-17.7083333333)<1e-9);
assert(Math.abs(cov110.restPct-37.5)<1e-9);
assert(Math.abs(cov110.teamPct+cov110.lbhPct+cov110.restPct-100)<1e-9);
assert.deepStrictEqual(L.coverageStats([],["2026-12-04"]),
  {activeDays:0,teamMin:0,lbhMin:0,restMin:0,totalMin:0,teamPct:0,lbhPct:0,restPct:0,persons:0,longestMin:0});
for (const key of ["coverageTitle","coverageHint","coverageTeam","coverageRest",
  "coverageActiveDays_one","coveragePersons_other","coverageCollisions_other",
  "coverageLongest","shiftsDay_other","continuationOnlyShort","masterSummaryTitle",
  "masterOnlyExport","privacyNote","help14","whatsNew1100","whatsNew1100b","cl1100"])
  for (const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key],lang.code+" "+key);
const app110=require("fs").readFileSync(__dirname+"/app.js","utf8");
const index110=require("fs").readFileSync(__dirname+"/index.html","utf8");
assert(!app110.includes('tp("shiftsNetDay"'),"Tageskopf ohne Netto-Stunden");
assert(app110.includes('tp("shiftsDay"'),"Tageskopf nur Schichtanzahl");
assert(index110.indexOf('id="exportCsv"')<index110.indexOf('id="summaryCard"'),
  "Export steht im Master-Bereich vor der öffentlichen Statistik");
assert(index110.indexOf('id="daySummary"')<index110.indexOf('id="summaryCard"'),
  "Stunden pro Tag nur im Master-Bereich");
assert(app110.includes('if (typeof adminCode !== "undefined" && adminCode){'),
  "Master-Summen nur mit Master-Code");
assert(app110.includes('alert(t("masterOnlyExport"))'),"Export-Guard ohne Master");
console.log("Datenschutz-/Abdeckungs-Tests bestanden ✔");

// 1.10.2: Version & Verlauf kompakt – kurze Stichpunkte in allen 7 Sprachen
const clKeys1102=["cl1102","cl1101","cl1100","cl190","cl180","cl170","cl161","cl160",
  "cl150","cl141","cl140","cl130","cl120","cl110","cl100"];
for (const key of [...clKeys1102,"whatsNew1102","versionShowAll","versionCollapseAll"])
  for (const lang of I18N.LANGS) {
    const text=I18N.DICT[lang.code][key];
    assert(text, lang.code+" "+key+" fehlt");
    if (key.startsWith("cl") || key==="whatsNew1102") {
      const bullets=text.split("\n").map(s=>s.trim()).filter(Boolean);
      assert(bullets.length>=1 && bullets.length<=5, lang.code+" "+key+": 1–5 Stichpunkte");
      for (const b of bullets)
        assert(b.length<=95, lang.code+" "+key+" Stichpunkt zu lang ("+b.length+"): "+b);
    }
  }
// Stichpunkt-Anzahl je Version in allen Sprachen gleich (keine Info nur in einer Sprache)
for (const key of clKeys1102) {
  const counts=I18N.LANGS.map(l=>I18N.DICT[l.code][key].split("\n").filter(Boolean).length);
  assert(counts.every(c=>c===counts[0]), key+" Stichpunkt-Anzahl je Sprache gleich: "+counts);
}
const app1102=require("fs").readFileSync(__dirname+"/app.js","utf8");
const index1102=require("fs").readFileSync(__dirname+"/index.html","utf8");
const sw1102=require("fs").readFileSync(__dirname+"/sw.js","utf8");
const versionen1102=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
assert(app1102.includes('const APP_VERSION = "2.4.1"'),"APP_VERSION 2.1.0");
assert(app1102.includes('["1.10.2","2026-12-27","cl1102"]'),"Changelog neueste zuerst mit Datum");
assert(app1102.includes("let openVersions = new Set([CHANGELOG[0][0]])"),"Neueste Version startet offen");
assert(app1102.includes('data-version-all="open"') && app1102.includes('data-version-all="close"'),
  "Alle anzeigen/einklappen vorhanden");
assert(index1102.includes("2.4.1") && !index1102.includes("?v=46") && index1102.includes("?v=47"),
  "index.html Version + Cache ?v=42");
assert(app1102.includes('register("sw.js?v=47")'),"Service Worker ?v=40");
assert(sw1102.includes('"stundenliste-v47"'),"Cache-Version v40");
assert(versionen1102.includes("## 1.10.2 — 2026-12-27 (Prüf-Link ?v=33)"),"VERSIONEN.md 1.10.2");
console.log("Versionsverlauf-Tests bestanden ✔");

// 1.11.0: Militärzeiten ohne Doppelpunkt (Bobbys Screenshot, 17 Zeilen)
const milLines=["05.12 0800-1330","07.12 2200-1000","08.12 2200-0600",
  "10.12 0700-1800","11.12 1800-0130","12.12 0915-2100","13.12 0615-1500",
  "14.12 1430-0600","15.12 2200-0630","16.12 2200-0600","19.12 1330-0130",
  "20.12 1800-0600","23.12 2200-0600","27.12 0600-1330","28.12 2200-0600",
  "29.12 2200-0600","30.12 2200-0600"];
const mil=L.parseImport(milLines.join("\n"),2026,"Boris");
assert.strictEqual(mil.entries.length,17,JSON.stringify(mil));
assert.strictEqual(mil.errors.length,0);
assert.deepStrictEqual([mil.entries[0].date,mil.entries[0].start,mil.entries[0].end],
  ["2026-12-05","08:00","13:30"]);
assert.deepStrictEqual([mil.entries[7].date,mil.entries[7].start,mil.entries[7].end],
  ["2026-12-14","14:30","06:00"],"14.12 lange Schicht über Mitternacht");
assert(mil.entries.every(e=>e.name==="Boris" && e.nameAssumed===true),
  "Name aus Namensfeld übernommen und markiert");
assert.strictEqual(L.interval(mil.entries[1]).durationMin,720,"2200-1000 = 12 Std.");
// Ohne Namen überall: gezielte Namensfrage statt „nicht erkannt“
const milNoName=L.parseImport(milLines.join("\n"),2026,"");
assert.strictEqual(milNoName.entries.length,0);
assert.strictEqual(milNoName.errors.length,0,JSON.stringify(milNoName));
assert.strictEqual(milNoName.missingName.length,17);
// Name als eigene Zeile: kein nameAssumed
const milNamed=L.parseImport("Boris\n05.12 0800-1330",2026,"");
assert.strictEqual(milNamed.entries.length,1);
assert(!milNamed.entries[0].nameAssumed);
// Ungültige Militärzeiten strikt ablehnen, nichts reparieren
for (const bad of ["05.12 2460-1330","05.12 2200-2360","05.12 9999-1000",
                   "05.12 08000-1330","05.12 0800-13300","05.12 2400-0600"]){
  const r=L.parseImport(bad,2026,"Boris");
  assert.strictEqual(r.entries.length,0,bad);
  assert.strictEqual(r.errors.length,1,bad+" sichtbar als Fehler");
}
// Alte Formate unverändert (Regression)
const reg=L.parseImport("Mario\nMontag 02.11/13.30-15.00\n01.11 22:00 - 06:30\n14.11 1900-0230",2026,"");
assert.strictEqual(reg.entries.length,3,JSON.stringify(reg));
assert.strictEqual(reg.entries[2].start,"19:00");
console.log("Militärzeiten-Tests bestanden ✔");

// 1.11.0: neue Texte in allen 7 Sprachen, Stichpunkte kompakt
for (const key of ["cl1110","whatsNew1110","impNameAssumed","impNameMissing","help15","demoIntro"])
  for (const lang of I18N.LANGS) {
    const text=I18N.DICT[lang.code][key];
    assert(text, lang.code+" "+key+" fehlt");
    if (key==="cl1110" || key==="whatsNew1110") {
      const bullets=text.split("\n").map(x=>x.trim()).filter(Boolean);
      assert(bullets.length===4, lang.code+" "+key+": 4 Stichpunkte");
      for (const b of bullets)
        assert(b.length<=110, lang.code+" "+key+" Stichpunkt zu lang ("+b.length+"): "+b);
    }
  }
const app1110=require("fs").readFileSync(__dirname+"/app.js","utf8");
assert(app1110.includes('["1.11.0","2026-12-31","cl1110"]'),"Changelog 1.11.0 neueste zuerst");
assert(app1110.includes('changelogBullets("whatsNew241")'),"Das ist neu aktuell");
assert(app1110.includes('t("help15")'),"Hilfe/Demo mit Militärzeiten");
assert(app1110.includes('id="whatsNewDemo"'),"Demo-Knopf in Das ist neu");
const versionen1110=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
assert(versionen1110.includes("## 1.11.0 — 2026-12-31 (Prüf-Link ?v=34)"),"VERSIONEN.md 1.11.0");
console.log("1.11.0-Tests bestanden ✔");

// 1.12.0 Frischblick-Audit: Teamplan-Namen, OFFEN, unmögliche
// Daten, gleiche Zeiten, Jahreswechsel, Namensschreibweise.
const team=L.parseImport([
  "05.12 Sa","2-7 Jamil","7-13:30 Boris","22-2 Yousif Kaskous",
  "01.01 Fr","6-14:30 Siar","14:30-20:30 OFFEN"
].join("\n"),2026,"Boris");
assert.deepStrictEqual(team.entries.map(e=>[e.name,e.date,e.start,e.end]),[
  ["Jamil","2026-12-05","02:00","07:00"],
  ["Boris","2026-12-05","07:00","13:30"],
  ["Yousif Kaskous","2026-12-05","22:00","02:00"],
  ["Siar","2027-01-01","06:00","14:30"]],JSON.stringify(team));
assert.deepStrictEqual(team.openShifts,["14:30-20:30 OFFEN"],"OFFEN ist keine Person");
const inline=L.parseImport("Boris 05.12 08:00-12:00\nMario 05.12 12:00-16:00",2026,"");
assert.deepStrictEqual(inline.entries.map(e=>e.name),["Boris","Mario"],"Name in derselben Zeile");
for (const bad of ["31.02 08:00-12:00","29.02 08:00-12:00","31.04 08:00-12:00",
                   "05.12 0800-0800","05.12 00:00-24:00"]){
  const r=L.parseImport("Boris\n"+bad,2026,"");
  assert.strictEqual(r.entries.length,0,bad+" abgelehnt");
  assert.strictEqual(r.errors.length,1,bad+" sichtbar");
}
const leap=L.parseImport("Boris\n29.02 08:00-12:00",2028,"");
assert.strictEqual(leap.entries[0].date,"2028-02-29","Schaltjahr geht");
const newYear=L.parseImport("Boris\n30.12 22:00-06:00\n03.01 12:30-20:30\n04.01 16:00-2400",2026,"");
assert.deepStrictEqual(newYear.entries.map(e=>e.date),
  ["2026-12-30","2027-01-03","2027-01-04"],"Jahreswechsel richtiges Jahr");
assert.strictEqual(newYear.entries[2].end,"00:00","24:00 als Ende = Mitternacht");
const caseStats=L.summarizeEntries([
  {name:"Boris",date:"2026-12-05",start:"08:00",end:"12:00"},
  {name:"boris",date:"2026-12-06",start:"08:00",end:"12:00"}]);
assert.strictEqual(Object.keys(caseStats.byPerson).length,1,"Boris/boris eine Person");
assert.strictEqual(caseStats.byPerson.Boris.grossMin,480);
for (const key of ["cl1120","whatsNew1120","impOpenShifts","sameStartEnd","help16"])
  for (const lang of I18N.LANGS) {
    const text=I18N.DICT[lang.code][key];
    assert(text, lang.code+" "+key+" fehlt");
    if (key==="cl1120") assert(text.split("\n").filter(Boolean).length<=5);
    if (key==="whatsNew1120") assert(text.split("\n").filter(Boolean).length<=5);
  }
const app1120=require("fs").readFileSync(__dirname+"/app.js","utf8");
assert(app1120.includes('APP_VERSION = "2.4.1"'));
assert(app1120.includes('["1.12.0","2026-12-31","cl1120"]'));
assert(app1120.includes('t("help16")'),"Hilfe/Demo Teamplan");
assert(app1120.includes('t("sameStartEnd")'),"manuell gleiche Zeiten blockiert");
const versionen1120=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
assert(versionen1120.includes("## 1.12.0 — 2026-12-31 (Prüf-Link ?v=35)"),"VERSIONEN.md 1.12.0");
console.log("1.12.0-Audit-Tests bestanden ✔");

// Übersicht 1.14.1: Nur Fokus + vorheriger Monat (nie Folgemonat),
// vorheriger nur bis 20. mit Datum, kein leerer November,
// App startet oben (Scroll-Restauration aus)
const ov = L.overviewRange("2027-01","2027-01-01");
assert.deepStrictEqual(ov.months, ["2026-12","2027-01"]);
assert.deepStrictEqual(ov.displayMonths, ["2027-01","2026-12"]);
assert.strictEqual(ov.focus,"2027-01"); assert.strictEqual(ov.prevShown,true);
assert.strictEqual(ov.prevVisibleUntil,"2027-01-20");
assert.strictEqual(ov.start,"2026-12-01"); assert.strictEqual(ov.end,"2027-02-01");
assert.strictEqual(ov.dates[0],"2026-12-01");
assert.strictEqual(ov.dates[ov.dates.length-1],"2027-01-31");
assert.strictEqual(ov.dates.length, 31+31);
assert(!ov.dates.some(d=>d.startsWith("2027-02")),"kein Februar/Folgemonat");
assert.strictEqual(ov.loadStart,"2026-11-29"); assert.strictEqual(ov.loadEnd,"2027-02-02");
// 20.01.: Dezember noch sichtbar; 21.01.: nur noch Januar
assert.strictEqual(L.overviewRange("2027-01","2027-01-20").prevShown,true);
const ov16 = L.overviewRange("2027-01","2027-01-21");
assert.strictEqual(ov16.prevShown,false);
assert.deepStrictEqual(ov16.months,["2027-01"]);
assert.deepStrictEqual(ov16.displayMonths,["2027-01"]);
assert.strictEqual(ov16.start,"2027-01-01"); assert.strictEqual(ov16.end,"2027-02-01");
// Dezember über ◀ erreichbar: Fokus Dezember, kein November, kein Januar
const ovDec = L.overviewRange("2026-12","2027-01-21");
assert.deepStrictEqual(ovDec.months,["2026-12"]);
assert.deepStrictEqual(ovDec.displayMonths,["2026-12"]);
assert.strictEqual(ovDec.prevBeforeStart,true);
assert(!ovDec.dates.some(d=>d.startsWith("2026-11")),"kein leerer November");
assert(!ovDec.dates.some(d=>d.startsWith("2027-01")),"kein Folgemonat bei Fokus Dezember");
// Jahreswechsel allgemein: Fokus Dezember 2027, November bis 20.12.
const ovY = L.overviewRange("2027-12","2027-12-10");
assert.deepStrictEqual(ovY.displayMonths,["2027-12","2027-11"]);
assert.strictEqual(ovY.prevVisibleUntil,"2027-12-20");
assert.strictEqual(L.overviewRange("2027-12","2027-12-21").prevShown,false);
// Nachtschicht über Monatsgrenze zählt genau einmal (Starttag);
// Februar-Eintrag zählt nicht mehr in die Januar-Übersicht
const ovEntries=[e(1,"A","2026-12-31","22:00","06:00"),e(2,"A","2027-01-31","22:00","06:00"),e(3,"A","2027-02-01","08:00","12:00")];
const ovSum=L.summarizeEntries(ovEntries.filter(x=>x.date>=ov.start&&x.date<ov.end));
assert.strictEqual(ovSum.totals.shifts ?? ovSum.byPerson[Object.keys(ovSum.byPerson)[0]].shifts, 2);
// Nach 20.01. zählt die Dezember-Nachtschicht nicht in Januar-Summen,
// bleibt aber im Lade-Puffer für Fortsetzung/Kollision am 01.01.
assert(ov16.loadStart<="2026-12-31","Dezember-Puffer geladen");
const ov16Sum=L.summarizeEntries(ovEntries.filter(x=>x.date>=ov16.start&&x.date<ov16.end));
assert.strictEqual(ov16Sum.totals.shifts ?? ov16Sum.byPerson[Object.keys(ov16Sum.byPerson)[0]].shifts, 1);
// Neue Texte in allen 7 Sprachen, Beschriftung mit Datum-Platzhalter
for (const key of ["overviewHint","overviewHintPrev","overviewHintPrevHidden",
  "overviewFocusBadge","overviewPrevBadge","help17","cl1141","whatsNew1141"])
  for (const lang of I18N.LANGS) {
    const text=I18N.DICT[lang.code][key];
    assert(text, lang.code+" "+key+" fehlt");
    if (key==="cl1141") assert(text.split("\n").filter(Boolean).length<=5);
    if (key==="whatsNew1141") assert(text.split("\n").filter(Boolean).length<=5);
    if (key==="overviewPrevBadge"||key==="overviewHintPrev")
      assert(text.includes("{date}"), lang.code+" "+key+" ohne Datum");
  }
assert(I18N.DICT.de.overviewPrevBadge.includes("bis zum 20. des nächsten Monats einsichtbar"),
  "Beschriftung wörtlich vorhanden");
assert(!I18N.DICT.de.help17.includes("nächste Monat steht"),"Demo ohne Folgemonat");
assert(!I18N.DICT.de.whatsNew1141.includes("Februar"),"Das ist neu ohne Februar");
const app1140=require("fs").readFileSync(__dirname+"/app.js","utf8");
assert(app1140.includes('["1.14.1","2027-01-01","cl1141"]'),"Changelog 1.14.1");
assert(app1140.includes('t("help17")'),"Hilfe/Demo Fokus-Monat");
assert(app1140.includes('history.scrollRestoration="manual"'),"Scroll-Restauration aus");
assert(app1140.includes("scrollToTopOnStart"),"Start oben");
assert(!app1140.includes("ov.next"),"kein Folgemonat im Code");
const versionen1140=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
assert(versionen1140.includes("## 1.14.1 — 2027-01-01 (Prüf-Link ?v=39)"),"VERSIONEN.md 1.14.1");
console.log("Übersicht-Tests 1.14.1 bestanden ✔");

// 1.14.2: Register-Zahlen nur Fokus-Monat, Beschriftung mit Monat,
// Monatswechsel zählt neu (Dezember-Zahlen nicht in Januar mitnehmen)
const regShown=[
  e(11,"Boris","2026-12-05","08:00","13:30"),e(12,"Boris","2026-12-07","22:00","10:00"),
  e(13,"Jamil","2026-12-06","07:00","15:00"),e(14,"Boris","2026-12-31","22:00","06:00"),
  e(15,"Boris","2027-01-03","12:30","20:30"),e(16,"Malek","2027-01-04","06:00","14:00")];
const regDec=L.mergePersonRegistry([{name:"Yousif Kaskous",color:"#7c3aed"}],regShown,[],
  regShown.filter(x=>x.date.startsWith("2026-12")));
const regJan=L.mergePersonRegistry([{name:"Yousif Kaskous",color:"#7c3aed"}],regShown,[],
  regShown.filter(x=>x.date.startsWith("2027-01")));
const regCount=(list,name)=>list.find(p=>p.name===name).shifts;
assert.strictEqual(regCount(regDec,"Boris"),3,"Dezember Boris 3 inkl. Nachtschicht 31.12.");
assert.strictEqual(regCount(regDec,"Jamil"),1); assert.strictEqual(regCount(regDec,"Malek"),0);
assert.strictEqual(regCount(regJan,"Boris"),1,"Januar Boris neu gezählt, nicht Dezember mitgenommen");
assert.strictEqual(regCount(regJan,"Jamil"),0,"Jamil im Januar 0, Name bleibt im Register");
assert.strictEqual(regCount(regJan,"Malek"),1);
assert.strictEqual(regCount(regJan,"Yousif Kaskous"),0);
assert.strictEqual(regJan.find(p=>p.name==="Yousif Kaskous").color,"#7c3aed","Farbe unverändert");
// Master-Summen Fokus-Monat: Dezember-Nachtschicht nicht in Januar
assert.strictEqual(L.summarizeEntries(regShown.filter(x=>x.date.startsWith("2027-01"))).totals.shifts,2);
for (const key of ["shiftCountInMonth_one","shiftCountInMonth_other","noEntriesInMonth",
  "personRegisterPeriod","collisionsPeriod_one","collisionsPeriod_other","coveragePeriod",
  "summaryPeriod","help18","cl1142","whatsNew1142"])
  for (const lang of I18N.LANGS) {
    const text=I18N.DICT[lang.code][key];
    assert(text, lang.code+" "+key+" fehlt");
    if (key.startsWith("shiftCountInMonth")||key==="noEntriesInMonth"||key==="personRegisterPeriod"||key==="summaryPeriod")
      assert(text.includes("{month}"), lang.code+" "+key+" ohne Monat");
    if (key.startsWith("collisionsPeriod")||key==="coveragePeriod")
      assert(text.includes("{period}"), lang.code+" "+key+" ohne Zeitraum");
    if (key==="cl1142"||key==="whatsNew1142")
      assert(text.split("\n").filter(Boolean).length<=5);
  }
assert(I18N.DICT.de.shiftCountInMonth_other.includes("Schichten im {month}"));
const app1142=require("fs").readFileSync(__dirname+"/app.js","utf8");
assert(app1142.includes('["1.14.2","2027-01-01","cl1142"]'),"Changelog 1.14.2");
assert(app1142.includes('personRegisterList(all, focusAll)'),"Register zählt Fokus-Monat");
assert(app1142.includes('L.summarizeEntries(focusAll)'),"Master-Summen Fokus-Monat");
assert(app1142.includes('t("help18")'),"Hilfe/Demo Register-Zahlen");
const versionen1142=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
assert(versionen1142.includes("## 1.14.2 — 2027-01-01 (Prüf-Link ?v=40)"),"VERSIONEN.md 1.14.2");
console.log("Register-Tests 1.14.2 bestanden ✔");

// 2.0.0 Integration Planen + Stunden, erste Farbe bleibt, Boris Magenta
const WP=require("./plan-logic.js");
assert.strictEqual(WP.entriesInField([WP.makeEntry("p1","Boris","2027-01-04","frueh","06:00","12:00","#ff00ff")],"2027-01-04","frueh")[0].color,"#ff00ff");
assert.strictEqual(WP.textOn("#ff00ff"),"#ffffff","Magenta mit weißer Schrift lesbar");
for (const key of ["areaHours","areaPlan","colorFirstWins","colorKept","planAskTimes","planOptionalUntil","help19","cl200","whatsNew200"])
  for (const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key], lang.code+" "+key+" fehlt");
const app200=require("fs").readFileSync(__dirname+"/app.js","utf8");
const index200=require("fs").readFileSync(__dirname+"/index.html","utf8");
const plan200=require("fs").readFileSync(__dirname+"/plan.js","utf8");
assert(app200.includes('["2.0.0","2027-01-01","cl200"]'),"Changelog 2.0.0");
assert(app200.includes('t("help19")'),"Hilfe Planen");
assert(app200.includes("#ff00ff")&&app200.includes("ensureBorisMagenta"),"Boris Magenta");
assert(app200.includes("colorTaken"),"Vergebene Farbe wird abgelehnt");
assert(index200.includes('id="areaPlan"')&&index200.includes('id="planArea"')&&index200.includes('id="hoursArea"'),"Bereiche Planen/Stunden");
assert(index200.includes("plan.js?v=47")&&index200.includes("plan-logic.js?v=47"),"Plan-Skripte Cache v41");
assert(plan200.includes("wp_list")&&plan200.includes("wp_upsert")&&plan200.includes("pendingDeletes"),"Planen Sync bestehende Tabellen");
assert(plan200.includes("claimColor"),"Planen Farbe über Register");
const versionen200=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
assert(versionen200.includes("## 2.0.0 — 2027-01-01 (Prüf-Link ?v=41)"),"VERSIONEN.md 2.0.0");
console.log("Integrations-Tests 2.0.0 bestanden ✔");

// Fiktiver Komplett-Durchlauf 2.0.0 (Bobbys Wunsch 01.01.2027):
// Team-Woche planen + Stunden importieren/korrigieren, nur Testdaten.
(function fictionalRun(){
  const dates=WP.weekDates(WP.mondayOf(new Date(2027,0,1),1));
  assert.strictEqual(dates[0],"2027-01-04","Planen startet nächste Woche (Mo 04.01.2027)");
  assert.strictEqual(dates[6],"2027-01-10","Woche Mo–So");
  const plan=[
    WP.makeEntry("f1","Amina",dates[0],"frueh","06:00","14:00","#81d4fa"),
    WP.makeEntry("f2","Cem",dates[0],"frueh","06:00","14:00","#a5d6a7"),
    WP.makeEntry("f3","Dana",dates[0],"frueh","07:00","14:00","#f48fb1"),
    WP.makeEntry("f4","Elif",dates[0],"frueh","06:00","13:00","#ce93d8"),
    WP.makeEntry("f5","Boris",dates[0],"frueh","06:00","12:00","#ff00ff"),
    WP.makeEntry("f6","Boris",dates[2],"spaet","14:00","22:00","#ff00ff"),
    WP.makeEntry("f7","Elif",dates[4],"nacht","22:00","06:00","#ce93d8"),
    WP.makeEntry("f8","Cem",dates[6],"nacht","22:00","06:00","#a5d6a7")];
  assert.strictEqual(WP.entriesInField(plan,dates[0],"frueh").length,5,"5 Personen in einem Feld");
  assert.strictEqual(WP.timeLabel("06:00","12:00","frueh"),"06:00–12:00 · nur bis 12:00","nur-bis lesbar");
  assert.strictEqual(WP.findOverlaps(plan,"Boris",dates[0],"spaet","11:00","19:00",null).length,1,"Überschneidung erkannt");
  assert.strictEqual(WP.findOverlaps(plan,"Cem",dates[0],"nacht","22:00","06:00",null).length,0,"keine falsche Überschneidung");
  // Stunden: Militärzeiten + Teamplan/OFFEN + Korrektur alt→neu
  const imp=L.parseImport("Boris\n04.01 0600-1200\n05.01 0600-1200\n06.01 1400-2200\n07.01 Sa\n7-13:30 Amina\n14:30-20:30 OFFEN",2027,"");
  assert.strictEqual(imp.entries.length,4,"Import fiktiv: 4 Einträge");
  assert.deepStrictEqual(imp.openShifts,["14:30-20:30 OFFEN"],"OFFEN keine Person");
  const existing=imp.entries.map((e,i)=>({...e,id:"h"+i,kind:"ist"}));
  const corrected=L.parseImport("Boris\n04.01 0600-1300\n06.01 1400-2200\n07.01 0600-1200",2027,"").entries
    .map(e=>({...e,kind:"ist"}));
  const cls=L.classifyImport(corrected,existing);
  assert.strictEqual(cls[0].status,"corrected","Korrektur erkannt");
  assert.strictEqual(cls[0].oldEnd,"12:00","alt→neu: alt 12:00");
  assert.strictEqual(cls[1].status,"unchanged","Identisches still überspringen");
  const missing=L.importMissingEntries(corrected,existing);
  assert.strictEqual(missing.length,1,"Fehlender Eintrag gemeldet, nicht gelöscht");
  // Kollision + Pausen + Master-Summen + Monatsgrenze Nacht
  const hours=[
    {name:"Boris",date:"2027-01-31",start:"22:00",end:"06:00",kind:"ist"},
    {name:"boris",date:"2027-01-04",start:"06:00",end:"12:00",kind:"ist"},
    {name:"Amina",date:"2027-01-04",start:"07:00",end:"13:30",kind:"ist"}];
  assert.strictEqual(L.conflictPairs(hours).length,1,"Kollision Boris/Amina genau einmal");
  assert.strictEqual(L.breakDeduction(360),0,"6 Std. keine Pause");
  assert.strictEqual(L.breakDeduction(361),30,"über 6 Std. 30 Min.");
  assert.strictEqual(L.breakDeduction(541),45,"über 9 Std. 45 Min.");
  const sum=L.summarizeEntries(hours);
  assert.strictEqual(Object.keys(sum.byPerson).length,2,"Boris/boris eine Summe");
  assert.strictEqual(sum.byPerson.Boris.grossMin,840,"Boris brutto 14 Std.");
  assert.strictEqual(sum.byPerson.Boris.breakMin,30,"Boris Pause nur Nacht 30 (8 Std.)");
  assert.strictEqual(sum.byPerson.Boris.netMin,810,"Boris netto exakt");
  assert.strictEqual(sum.byDay["2027-01-31"],450,"Nachtschicht Monatsgrenze zählt am Starttag");
  assert.strictEqual(sum.totals.shifts,3,"Keine doppelten Einträge in Summe");
  console.log("Fiktiver Komplett-Durchlauf 2.0.0 bestanden ✔");
})();


// 2.1.0: ⋯-Menü, Löschen mit Bestätigung+Rückgängig,
// Farbwechsel nur auf freie Farbe, Boris Magenta geschützt.
(function personMenu210(){
  const owners=[{name:"Amina",color:"#81d4fa"},{name:"Cem",color:"#a5d6a7"}];
  assert.strictEqual(L.colorChangeCheck(owners,"Dana","#123456").ok,true,"Freie Farbe geht");
  const taken=L.colorChangeCheck(owners,"Dana","#81D4FA");
  assert.strictEqual(taken.ok,false,"Vergebene Farbe abgelehnt");
  assert.strictEqual(taken.owner,"Amina","Besitzer der Farbe genannt");
  assert.strictEqual(L.colorChangeCheck(owners,"Amina","#81d4fa").ok,true,"Eigene Farbe bleibt erlaubt");
  assert.strictEqual(L.colorChangeCheck(owners,"Dana","#ff00ff").owner,"Boris","Magenta gehört Boris");
  assert.strictEqual(L.colorChangeCheck(owners,"Boris","#81d4fa").reason,"boris","Boris verliert Magenta nicht");
  assert.strictEqual(L.colorChangeCheck(owners,"Boris","#f0f").ok,true,"Boris Magenta ok");
  assert.strictEqual(L.colorChangeCheck(owners,"Dana","#000000").reason,"reserved","Schwarz bleibt LBH");
  assert.strictEqual(L.normalizeColor("#F0F"),"#ff00ff");
  for (const key of ["personMenu","changeColor","colorTaken","colorBorisFixed",
    "colorChanged","colorFreeHint","personDeleteUndo","help20","cl210","whatsNew210"])
    for (const lang of I18N.LANGS) {
      const text=I18N.DICT[lang.code][key];
      assert(text,lang.code+" "+key+" fehlt");
      if (key==="cl210"||key==="whatsNew210")
        assert(text.split("\n").filter(Boolean).length<=5,lang.code+" "+key+" max 5");
    }
  const app210=require("fs").readFileSync(__dirname+"/app.js","utf8");
  const plan210=require("fs").readFileSync(__dirname+"/plan.js","utf8");
  const css210=require("fs").readFileSync(__dirname+"/styles.css","utf8");
  assert(app210.includes('["2.1.0","2027-01-01","cl210"]'),"Changelog 2.1.0");
  assert(app210.includes('data-person-menu='),"Drei-Punkte-Menü im Register");
  assert(app210.includes('role="menu"')&&app210.includes('data-color-btn='),"Farbe nur im Menü");
  assert.strictEqual((app210.match(/data-delete-person=/g)||[]).length,1,
    "Löschen nur einmal: im ⋯-Menü, nicht direkt/Master");
  assert(app210.includes("showDeletePersonConfirm"),"Löschen mit deutlicher Bestätigung");
  assert(app210.includes("restoreDeletedPerson")&&app210.includes("personDeleteUndo"),
    "Löschen mit Rückgängig");
  assert(app210.includes("changePersonColor")&&app210.includes("colorChangeCheck"),
    "Farbwechsel prüft freie Farbe");
  assert(app210.includes("applyPersonColor"),"Farbe wirkt auch in Planen");
  assert(plan210.includes("applyPersonColor")&&plan210.includes("registeredColor"),
    "Planen übernimmt Register-Farbe");
  assert(css210.includes(".personMenuBtn")&&css210.includes("min-height:52px"),
    "Große Tippfläche für ⋯");
  const versionen210=require("fs").readFileSync(__dirname+"/VERSIONEN.md","utf8");
  assert(versionen210.includes("## 2.1.0 — 2027-01-01 (Prüf-Link ?v=42)"),"VERSIONEN.md 2.1.0");
  console.log("Personen-Menü-Tests 2.1.0 bestanden ✔");
})();

// 2.2.0: Chef-Plan mit offenen Schichten, Übernehmen, Re-Import.
(function openShifts220(){
  const chefPlan=[
    "Mo 05.01.2027 06:00-14:00 Boris",
    "Di 06.01.2027 14:00-22:00 OFFEN",
    "Mi 07.01.2027 OFFEN 22:00-06:00 LH",
    "Do 08.01.2027 06:00-14:00 Amina"].join("\n");
  const parsed=L.parseImport(chefPlan,2027,"");
  assert.strictEqual(parsed.entries.length,2,"Besetzte Schichten erkannt");
  assert.strictEqual(parsed.openEntries.length,2,"Offene Schichten strukturiert erkannt");
  assert(!parsed.entries.some(e=>/offen/i.test(e.name)),"OFFEN nie Person");
  assert.strictEqual(parsed.openEntries[1].note,"LH","Bereich-Notiz an offener Schicht");
  // Simuliertes OCR-Ergebnis (militärische Zeiten, OFFEN vorn/hinten)
  const ocr=L.parseImport("09.01.2027 0600-1400 OFFEN\n10.01.2027 OFFEN 1400-2200",2027,"");
  assert.strictEqual(ocr.openEntries.length,2,"OCR-offene Schichten erkannt");
  assert.strictEqual(ocr.openEntries[0].start,"06:00","OCR-Zeit normalisiert");
  const rawOpen=parsed.openEntries.map((e,i)=>({...e,id:"open-"+i,kind:"plan",
    name:L.OPEN_SHIFT_NAME,note:e.note||L.OPEN_SHIFT_NOTE}));
  const first=L.classifyOpenShifts(rawOpen,[]);
  assert(first.every(c=>c.status==="new"),"Erstimport: offen neu");
  const again=L.classifyOpenShifts(rawOpen,rawOpen);
  assert(again.every(c=>c.status==="unchanged"),"Re-Import identisch still übersprungen");
  const changed=L.classifyOpenShifts(
    [{date:"2027-01-06",start:"15:00",end:"22:00",open:true}],rawOpen);
  assert.strictEqual(changed[0].status,"corrected","Abweichung alt→neu");
  assert.strictEqual(changed[0].oldStart,"14:00","Alte Zeit gezeigt");
  const missing=L.missingOpenShifts([rawOpen[0]],rawOpen,["2027-01-05","2027-01-08"]);
  assert.strictEqual(missing.length,1,"Fehlende offene Schicht nur gemeldet");
  const list=L.openShiftList([...rawOpen,
    {id:"ist1",name:"Boris",date:"2027-01-06",start:"06:00",end:"14:00",kind:"ist"}],
    "2027-01-05");
  assert.strictEqual(list.length,2,"Offene Liste chronologisch");
  const coll=L.takeoverCollisions(rawOpen[0],"Boris",
    [{id:"x",name:"boris",date:"2027-01-06",start:"12:00",end:"20:00",kind:"ist"},
     {id:"y",name:"Amina",date:"2027-01-06",start:"14:00",end:"22:00",kind:"ist"}]);
  assert.strictEqual(coll.length,1,"Nur eigene Kollision warnt");
  assert(L.isOpenEntry(rawOpen[0]),"OFFEN-Eintrag erkannt");
  assert.strictEqual(L.openEntryNote(rawOpen[0]),"","Marker-Notiz unsichtbar");
  for (const key of ["openShiftsTitle","openShift","takeShift","takeDone",
    "impMissingOpen","help21","cl220","whatsNew220","planDemoOpen"])
    for (const lang of I18N.LANGS) {
      const text=I18N.DICT[lang.code][key];
      assert(text,lang.code+" "+key+" fehlt");
      if (key==="cl220"||key==="whatsNew220")
        assert(text.split("\n").filter(Boolean).length<=5,lang.code+" "+key+" max 5");
    }
  const app220=require("fs").readFileSync(__dirname+"/app.js","utf8");
  assert(app220.includes('const APP_VERSION = "2.4.1"'),"Version 2.2.0");
  assert(app220.includes("data-take-open")&&app220.includes("showTakeOpenShift"),
    "Übernehmen-Knopf vorhanden");
  assert(app220.includes("classifyOpenShifts"),"Re-Import-Abgleich verdrahtet");
  console.log("Offene-Schichten-Tests 2.2.0 bestanden ✔");
})();


// 2.2.1: Amars WhatsApp-Textplan exakt wie von Bobby geschickt.
(function whatsappTextPlan221(){
  const text=`04.01- 10.01

04.01 Mo
6-14:30 Boris
14:30-21 Boris
21-6 Yousif Kaskous 

05.01 Di
6-14:30 Boris
14:30-21 *OFFEN* 
21-6 Yousif Kaskous 

06.01 Mi
6-14:30 Boris
14:30-21 Siar 
21-6 *OFFEN* 

07.01 Do
6-14:30 Boris
14:30-20:30 Boris
20:30 -6 Jamil

08.01 Fr
6-14:30 Boris
14:30-21 Siar 
21-1:30 Yousif Kaskous 

09.01 Sa
1:30-7 Jamil
7-12:30 Malek
12:30-22 *OFFEN* 
22-1:30 Yousif Kaskous 

10.01 So
1:30-7 Jamil
7-12:30 Malek
12:30-21 *OFFEN*
21-6 Siar`;
  const r=L.parseImport(text,2027,"");
  assert.deepStrictEqual(r.errors,[],"Kopf-/Datumszeilen ohne Fehler");
  assert.deepStrictEqual(r.missingName,[],"Keine fehlenden Namen");
  assert.strictEqual(r.entries.length,19,"19 besetzte Einträge");
  assert.strictEqual(r.openEntries.length,4,"4 offene Schichten");
  assert.strictEqual(r.entries.length+r.openEntries.length,23,"23 Einträge gesamt");
  assert.deepStrictEqual(r.openEntries.map(e=>[e.date,e.start,e.end]),[
    ["2027-01-05","14:30","21:00"],
    ["2027-01-06","21:00","06:00"],
    ["2027-01-09","12:30","22:00"],
    ["2027-01-10","12:30","21:00"]],"Offene Schichten exakt");
  assert(!r.entries.some(e=>/offen/i.test(e.name)),"*OFFEN* nie Person");
  assert(r.entries.some(e=>e.date==="2027-01-07"&&e.name==="Jamil"&&e.start==="20:30"&&e.end==="06:00"),
    "20:30 -6 mit Leerzeichen/Nacht");
  for (const key of ["help22","cl221","whatsNew221"])
    for (const lang of I18N.LANGS) {
      const txt=I18N.DICT[lang.code][key];
      assert(txt,lang.code+" "+key+" fehlt");
      if(key!=="help22") assert(txt.split("\n").filter(Boolean).length<=5,lang.code+" "+key+" max 5");
    }
  const app221=require("fs").readFileSync(__dirname+"/app.js","utf8");
  assert(app221.includes('const APP_VERSION = "2.4.1"'),"Version 2.2.1");
  assert(app221.includes('["2.2.1","2027-01-02","cl221"]'),"Changelog 2.2.1");
  console.log("WhatsApp-Textplan-Tests 2.2.1 bestanden ✔");
})();

// 2.3.0: Chef-Plan-Import groß oben in Planen (Bobby fand ihn in Stunden nicht).
(function chefPlanInPlanen230(){
  const fs=require("fs");
  const index=fs.readFileSync(__dirname+"/index.html","utf8");
  const app=fs.readFileSync(__dirname+"/app.js","utf8");
  const plan=fs.readFileSync(__dirname+"/plan.js","utf8");
  const planArea=index.split('id="planArea"')[1];
  assert(planArea.includes('id="planImpToggle"'),"Großer Chef-Plan-Knopf in Planen");
  assert(planArea.includes('id="planImpText"')&&planArea.includes('id="planImpImage"')
    &&planArea.includes('id="planImpPreview"')&&planArea.includes('id="planImpDoBtn"'),
    "Text/Foto/Vorschau/Übernehmen in Planen");
  assert(planArea.indexOf('id="planImpToggle"')<planArea.indexOf('id="planOpenShiftsList"'),
    "Chef-Plan-Knopf steht vor den offenen Schichten in Planen");
  assert(planArea.indexOf('id="planImpToggle"')<planArea.indexOf('id="planGrid"'),
    "Chef-Plan-Knopf ganz oben in Planen, vor dem Wochenraster");
  // Alter Import in Stunden bleibt funktionsfähig.
  assert(index.includes('id="impText"')&&index.includes('id="impKind"'),"Stunden-Import bleibt");
  assert(app.includes('let importCtx = "hours"')&&app.includes('plan:{text:"planImpText"'),
    "Import-Kontext Planen verdrahtet");
  assert(app.includes('importKindSel=impEl("kind")?impEl("kind").value:"plan"'),
    "Planen-Import ist immer Chef-Plan (Soll)");
  assert(plan.includes("planDemoChefBtn"),"Demo zeigt Chef-Plan-Knopf");
  for (const key of ["chefPlanInsertTitle","chefPlanInsertHint","chefPlanTextLabel",
      "chefPlanTextPlaceholder","help23","cl230","whatsNew230",
      "planDemoChef","planDemoChefBtn","planDemoChefDone"])
    for (const lang of I18N.LANGS) {
      const txt=I18N.DICT[lang.code][key];
      assert(txt,lang.code+" "+key+" fehlt");
      if(key==="cl230"||key==="whatsNew230")
        assert(txt.split("\n").filter(Boolean).length<=5,lang.code+" "+key+" max 5");
    }
  assert(app.includes('const APP_VERSION = "2.4.1"'),"Version 2.3.0");
  assert(app.includes('["2.3.0","2027-01-02","cl230"]'),"Changelog 2.3.0");
  assert(index.includes("2.4.1")&&index.includes("?v=47")&&!index.includes("?v=46"),
    "Index 2.4.0 Cache v46");
  console.log("Chef-Plan-in-Planen-Tests 2.3.0 bestanden ✔");
})();

// 2.4.0: keine falschen Namens-Warnungen + Chef-Plan im Raster.
(function chefGrid240(){
  const text=`04.01- 10.01\n04.01 Mo\n6-14:30 Boris\n14:30-21 Boris\n21-6 Yousif Kaskous\n05.01 Di\n6-14:30 Boris\n14:30-21 *OFFEN*\n21-6 Yousif Kaskous\n06.01 Mi\n6-14:30 Boris\n14:30-21 Siar\n21-6 *OFFEN*\n07.01 Do\n6-14:30 Boris\n14:30-20:30 Boris\n20:30 -6 Jamil\n08.01 Fr\n6-14:30 Boris\n14:30-21 Siar\n21-1:30 Yousif Kaskous\n09.01 Sa\n1:30-7 Jamil\n7-12:30 Malek\n12:30-22 *OFFEN*\n22-1:30 Yousif Kaskous\n10.01 So\n1:30-7 Jamil\n7-12:30 Malek\n12:30-21 *OFFEN*\n21-6 Siar`;
  const parsed=L.parseImport(text,2027,"");
  const raw=parsed.entries.map((e,i)=>({...e,id:"c"+i,kind:"plan"}));
  const known=[{name:"Boris"},{name:"Yousif Kaskous"},{name:"Siar"},{name:"Malek"},{name:"Jamil"}];
  const cls=L.classifyImport(raw,[],known);
  assert.strictEqual(cls.filter(c=>c.nameWarn).length,0,"Bekannte Namen: keine Warnung");
  assert(cls.every(c=>c.nameKnown),"Bekannte Namen als bekannt erkannt");
  const unknown=L.classifyImport(
    [{name:"Neu Person",date:"2027-01-04",start:"06:00",end:"14:00",kind:"plan"},
     {name:"neu  person",date:"2027-01-05",start:"06:00",end:"14:00",kind:"plan"}],[],known);
  assert.strictEqual(unknown.filter(c=>c.nameWarn).length,1,"Neuer Name warnt nur einmal");
  const open=parsed.openEntries.map((e,i)=>({...e,id:"o"+i,kind:"plan",name:L.OPEN_SHIFT_NAME,note:L.OPEN_SHIFT_NOTE}));
  const grid=L.chefGridEntries([...raw,...open],
    ["2027-01-04","2027-01-05","2027-01-06","2027-01-07","2027-01-08","2027-01-09","2027-01-10"]);
  const has=(d,shift,name,start,end)=>grid.some(g=>g.date===d&&g.shift===shift&&g.name===name&&g.start===start&&g.end===end);
  assert(has("2027-01-04","frueh","Boris","06:00","14:30"),"Raster Mo Boris früh echte Zeit");
  assert(has("2027-01-04","spaet","Boris","14:30","21:00"),"Raster Mo Boris spät");
  assert(has("2027-01-04","nacht","Yousif Kaskous","21:00","06:00"),"Raster Mo Yousif Nacht");
  assert(has("2027-01-06","spaet","Siar","14:30","21:00"),"Raster Mi Siar");
  for(const [d,shift,start,end] of [["2027-01-05","spaet","14:30","21:00"],
      ["2027-01-06","nacht","21:00","06:00"],["2027-01-09","spaet","12:30","22:00"],
      ["2027-01-10","spaet","12:30","21:00"]])
    assert(grid.some(g=>g.open&&g.date===d&&g.shift===shift&&g.start===start&&g.end===end),
      "Raster offen "+d+" "+start);
  const fs=require("fs");
  const app=fs.readFileSync(__dirname+"/app.js","utf8");
  const plan=fs.readFileSync(__dirname+"/plan.js","utf8");
  const index=fs.readFileSync(__dirname+"/index.html","utf8");
  assert(app.includes('["2.4.0","2027-01-02","cl240"]'),"Changelog 2.4.0");
  assert(plan.includes("chefEntries")&&plan.includes("data-chef-open"),"Raster verdrahtet");
  assert(index.includes("2.4.1")&&index.includes("?v=47"),"Index 2.4.0 v46");
  for(const key of ["chefPlanBadge","chefOpenTap","planDemoGrid","help24","cl240","whatsNew240"])
    for(const lang of I18N.LANGS){
      const txt=I18N.DICT[lang.code][key];
      assert(txt,lang.code+" "+key+" fehlt");
      if(key==="cl240"||key==="whatsNew240")
        assert(txt.split("\n").filter(Boolean).length<=5,lang.code+" "+key+" max 5");
    }
  console.log("Chef-Plan-Raster-Tests 2.4.0 bestanden ✔");
})();

// 2.4.0 Ergänzung: Namens-Zuordnung + Farb-Logik.
(function nameSuggest240(){
  const people=[{name:"Boris"},{name:"Yousif Kaskous"},{name:"Siar"},{name:"Malek"},{name:"Jamil"}];
  assert.strictEqual(L.suggestPersonName("Yusuf",people).suggestion,"Yousif Kaskous","Yusuf -> Yousif Kaskous");
  assert.strictEqual(L.suggestPersonName("Yousif",people).suggestion,"Yousif Kaskous","Vorname -> voller Name");
  const mapped=L.classifyImport([{name:"Yusuf",date:"2027-01-04",start:"21:00",end:"06:00",kind:"plan"}],[],people);
  assert.strictEqual(mapped[0].name,"Yousif Kaskous","Import ordnet eindeutig zu");
  assert.strictEqual(mapped[0].nameMappedFrom,"Yusuf");
  assert.strictEqual(mapped[0].nameWarn,false,"Keine Warnung nach Zuordnung");
  const typed=L.filterPersonNames(people,"Yusuf","de");
  assert([...typed.prefix,...typed.contains].some(p=>p.name==="Yousif Kaskous"),"Tippen Yusuf schlägt Yousif Kaskous vor");
  const bNames=L.filterPersonNames(people,"B","de");
  assert(bNames.prefix.some(p=>p.name==="Boris"),"B schlägt Boris vor");
  const fs=require("fs");
  const plan=fs.readFileSync(__dirname+"/plan.js","utf8");
  const css=fs.readFileSync(__dirname+"/styles.css","utf8");
  const app=fs.readFileSync(__dirname+"/app.js","utf8");
  assert(css.includes(".planChip.chefChip{background:#ffffff!important;color:#000000!important"),"Chef-Plan weiß/schwarz");
  assert(plan.includes("chefDot")&&plan.includes("takenChip")&&plan.includes("chefOpen"),"Farb-Logik Raster");
  assert(app.includes('setupNamePicker("planName","planNameOptions")'),"Planen-Namensfeld Autovervollständigung");
  assert(app.includes("__taken_open__"),"Nachträglich übernommen markiert");
  for(const key of ["impNameMapped","impNameSuggest","takenBadge"])
    for(const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key],lang.code+" "+key+" fehlt");
  console.log("Namens-Zuordnung/Farb-Tests 2.4.0 bestanden ✔");
})();

// 2.4.0 Ergänzung 2: Woche löschen, eigenes ✕, Verlauf.
(function auditWeek240(){
  const fs=require("fs");
  const app=fs.readFileSync(__dirname+"/app.js","utf8");
  const plan=fs.readFileSync(__dirname+"/plan.js","utf8");
  const index=fs.readFileSync(__dirname+"/index.html","utf8");
  assert(index.includes('id="planDeleteWeek"')&&index.includes('id="auditList"'),"Woche löschen + Verlauf in Planen");
  assert(plan.includes("data-del-own")&&plan.includes("deleteWeekText"),"Eigenes ✕ + Wochen-Vorschau");
  assert(app.includes('kind:"audit"')&&app.includes("logAudit"),"Verlauf ohne neues SQL");
  for(const a of ["created","changed","deleted","import","takeover","weekDeleted","color"])
    assert(app.includes('"'+a+'"')||plan.includes("'"+a+"'"),"Audit-Aktion "+a);
  for(const key of ["auditTitle","auditHint","deleteWeek","deleteWeekText","deleteOwnTitle",
      "audit_created","audit_import","audit_takeover","audit_weekDeleted","audit_color"])
    for(const lang of I18N.LANGS) assert(I18N.DICT[lang.code][key],lang.code+" "+key+" fehlt");
  console.log("Woche/Verlauf-Tests 2.4.0 bestanden ✔");
})();

// 2.4.1: Chef-Plan-Karten wirklich weiß (Browser-Dunkelmodus-Fix).
(function chefWhite241(){
  const fs=require("fs");
  const css=fs.readFileSync(__dirname+"/styles.css","utf8");
  const index=fs.readFileSync(__dirname+"/index.html","utf8");
  const plan=fs.readFileSync(__dirname+"/plan.js","utf8");
  const app=fs.readFileSync(__dirname+"/app.js","utf8");
  assert(index.includes('<meta name="color-scheme" content="only light">'),"Nur-hell-Meta gegen Browser-Dunkelmodus");
  assert(css.includes(":root{color-scheme:only light}"),"color-scheme only light");
  assert(css.includes(".planChip.chefChip{background:#ffffff!important;color:#000000!important"),"Chef-Karte hart weiß/schwarz");
  assert(css.includes(".planChip.chefChip .times{color:#000000!important"),"Chef-Zeiten schwarz");
  assert(css.includes("forced-color-adjust:none"),"Keine erzwungene Farbumkehr");
  assert(css.includes(".chefBadge{font-size:.72rem;font-weight:800;background:#111827;color:#ffffff"),"Chef-Schild schwarz/weiß lesbar");
  assert(css.includes(".planChip.chefOpen{background:#16a34a"),"Offen bleibt grün");
  assert(plan.includes('style="background:#ffffff;color:#000000;border-left:10px solid'),"Chef-Karte inline weiß");
  assert(app.includes('["2.4.1","2027-01-02","cl241"]'),"Changelog 2.4.1");
  assert(app.includes('changelogBullets("whatsNew241")'),"Das ist neu 2.4.1");
  assert(app.includes('t("help25")'),"Hilfe Farb-Erklärung");
  for(const key of ["cl241","whatsNew241","help25"])
    for(const lang of I18N.LANGS){
      assert(I18N.DICT[lang.code][key],lang.code+" "+key+" fehlt");
      if(key==="cl241") assert(I18N.DICT[lang.code][key].split("\n").filter(Boolean).length<=5,lang.code+" cl241 max 5");
    }
  console.log("Chef-Plan-weiß-Tests 2.4.1 bestanden ✔");
})();
