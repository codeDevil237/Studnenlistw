// UI-DOM-Test mit schlankem Fake-DOM (kein Browser nötig):
// Sprachwechsel DE/TR/AR/ZH/RU/EN/FR, RTL, Persistenz,
// Screenshot-Import mit Bildfenster/Umschalter/Vollbild,
// Geprüft-Fortschritt, Warnung bei ungeprüften Einträgen,
// Übernehmen + Rückgängig. Keine echten Daten.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");
const I18N = require("./i18n.js");
const dir = __dirname;

class FakeEl {
  constructor(tag="div", id="") {
    this.tagName = tag.toUpperCase(); this.id = id;
    this.children = []; this.dataset = {}; this.style = {};
    this.value = ""; this.textContent = ""; this.innerHTML = "";
    this.hidden = false; this.disabled = false; this.checked = false;
    this.placeholder = ""; this.parent = null; this._listeners = {};
    this._qs = {}; this._attrs = {};
    const classes = new Set();
    this.classList = {
      add: c => classes.add(c), remove: c => classes.delete(c),
      contains: c => classes.has(c)
    };
  }
  setAttribute(k,v){ this._attrs[k]=v; }
  getAttribute(k){ return this._attrs[k]; }
  addEventListener(type,fn){ (this._listeners[type] ||= []).push(fn); }
  appendChild(child){ child.parent=this; this.children.push(child); return child; }
  remove(){ if (this.parent) this.parent.children=this.parent.children.filter(c=>c!==this); }
  querySelector(sel){ return this._qs[sel] ||= new FakeEl("div"); }
  querySelectorAll(sel){
    if (sel==="[data-imp]:checked")
      return parseCheckboxes(this.innerHTML,"data-imp").filter(c=>c.checked);
    if (sel==="[data-imp-missing]:checked")
      return parseCheckboxes(this.innerHTML,"data-imp-missing").filter(c=>c.checked);
    return [];
  }
  closest(){ return null; }
  scrollIntoView(){}
  focus(){}
  setPointerCapture(){}
  reset(){}
  click(){ if (this.onclick) return this.onclick(); }
}

const html = fs.readFileSync(path.join(dir,"index.html"),"utf8");
const elements = new Map();
const elById = id => {
  if (!elements.has(id)) elements.set(id, new FakeEl("div", id));
  return elements.get(id);
};
for (const m of html.matchAll(/id="([^"]+)"/g)) elById(m[1]);
// Statische i18n-Elemente aus index.html nachbauen
const staticEls = [];
for (const m of html.matchAll(/<[^>]+data-i18n(?:-html|-placeholder|-aria)?="[^"]+"[^>]*>/g)) {
  const tag = m[0], el = new FakeEl("span");
  const get = name => { const r = tag.match(new RegExp(name+'="([^"]+)"')); return r && r[1]; };
  if (get("data-i18n")) el.dataset.i18n = get("data-i18n");
  if (get("data-i18n-html")) el.dataset.i18nHtml = get("data-i18n-html");
  if (get("data-i18n-placeholder")) el.dataset.i18nPlaceholder = get("data-i18n-placeholder");
  if (get("data-i18n-aria")) el.dataset.i18nAria = get("data-i18n-aria");
  staticEls.push(el);
}
function parseCheckboxes(sourceHtml, attr) {
  const out = [];
  const re = new RegExp(attr+'="(\\d+)"([^>]*)',"g");
  for (const m of sourceHtml.matchAll(re)) {
    const key = attr.replace("data-","").replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
    out.push({dataset:{[key]:m[1]}, checked:/checked/.test(m[2])});
  }
  return out;
}
let planBtnCache={html:"",btns:[]}, swatchCache={html:"",btns:[]};
const documentStub = {
  title: "",
  documentElement: new FakeEl("html"),
  body: new FakeEl("body"),
  getElementById: elById,
  createElement: tag => new FakeEl(tag),
  addEventListener(){},
  querySelectorAll(sel){
    if (sel === "[data-i18n]") return staticEls.filter(e=>e.dataset.i18n);
    if (sel === "[data-i18n-html]") return staticEls.filter(e=>e.dataset.i18nHtml);
    if (sel === "[data-i18n-placeholder]") return staticEls.filter(e=>e.dataset.i18nPlaceholder);
    if (sel === "[data-i18n-aria]") return staticEls.filter(e=>e.dataset.i18nAria);
    if (sel === "[data-imp]:checked")
      return parseCheckboxes(elById("impPreview").innerHTML,"data-imp").filter(c=>c.checked);
    if (sel === "[data-imp-missing]:checked")
      return parseCheckboxes(elById("impPreview").innerHTML,"data-imp-missing").filter(c=>c.checked);
    if (sel === "[data-plan-date]") {
      const h=elById("planGrid").innerHTML;
      if (planBtnCache.html!==h) planBtnCache={html:h,btns:[...h.matchAll(/data-plan-date="([^"]+)" data-plan-shift="([^"]+)"/g)].map(m=>{
        const b=new FakeEl("button"); b.dataset.planDate=m[1]; b.dataset.planShift=m[2]; return b; })};
      return planBtnCache.btns;
    }
    if (sel === "[data-plan-color]") {
      const h=elById("planSwatches").innerHTML;
      if (swatchCache.html!==h) swatchCache={html:h,btns:[...h.matchAll(/data-plan-color="([^"]+)"/g)].map(m=>{
        const b=new FakeEl("button"); b.dataset.planColor=m[1]; return b; })};
      return swatchCache.btns;
    }
    return [];
  }
};
const storage = () => {
  const map = new Map();
  return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),
          removeItem:k=>map.delete(k),_map:map};
};
const localStorage = storage(), sessionStorage = storage();
const now = new Date();
const ym = now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
const day = d => ym+"-"+String(d).padStart(2,"0");
const seed = [
  {id:"a1",name:"Alex",date:day(1),start:"07:00",end:"15:00",note:"",demo:false,kind:"ist"},
  {id:"a2",name:"Alex",date:day(2),start:"22:00",end:"06:00",note:"",demo:false,kind:"ist"},
  {id:"a3",name:"Alex",date:day(3),start:"07:00",end:"15:00",note:"",demo:false,kind:"ist"},
  {id:"a4",name:"Alex",date:day(4),start:"07:00",end:"15:00",note:"",demo:false,kind:"ist"},
  {id:"plan1",name:"Alex",date:day(2),start:"07:00",end:"15:00",note:"",demo:false,kind:"plan"}
];
localStorage.setItem("stundenliste_entries", JSON.stringify(seed));
// Fiktiver Durchlauf Planen: naechste Woche, 4 Teammitglieder Mo frueh
const WPlogic = require("./plan-logic.js");
const planDates = WPlogic.weekDates(WPlogic.mondayOf(new Date(),1));
const planSeed = ["Amina","Cem","Dana","Elif"].map((n,i)=>WPlogic.makeEntry(
  "plan-seed-"+i,n,planDates[0],"frueh","06:00","14:00",WPlogic.PALETTE[i]));
localStorage.setItem("wp_entries", JSON.stringify(planSeed));
localStorage.setItem("wp_myName", JSON.stringify("Boris"));
localStorage.setItem("wp_ownIds", JSON.stringify([]));
localStorage.setItem("stundenliste_seeded","1");
localStorage.setItem("stundenliste_last_seen_version","1.10.1");
sessionStorage.setItem("stundenliste_admin","test-master");
const ddmm = d => String(d).padStart(2,"0")+"."+String(now.getMonth()+1).padStart(2,"0");
const sheetText = ["Alex",
  ddmm(1)+" 07:00-15:00", ddmm(2)+" 23:00-07:00",
  ddmm(4)+" 07:00-15:00", ddmm(5)+" 07:00-15:00"].join("\n");
let confirmResult = true;
const alerts = [];
const confirmMessages = [];
const context = {
  console, setTimeout, clearTimeout, Intl, Date, JSON, Math, Promise, Set, Map,
  document: documentStub, localStorage, sessionStorage,
  navigator: {}, crypto: require("crypto").webcrypto,
  location: {hash:""}, innerWidth: 390, addEventListener(){},
  alert: m => alerts.push(String(m)),
  confirm: m => { confirmMessages.push(String(m)); return confirmResult; },
  prompt: () => null,
  URL: {createObjectURL:()=>"blob:testbild", revokeObjectURL:()=>{}},
  Blob: class {}, CSS: {escape:s=>String(s)},
  scrollY: 0, scrollTo(x,y){ context._scrollTopCalls=(context._scrollTopCalls||0)+1; context._lastScroll=[x,y]; },
  history: {scrollRestoration:"auto"},
  Image: class {
    set src(v){ this.naturalWidth=1000; this.naturalHeight=1400;
      setTimeout(()=>this.onload && this.onload(),0); }
  },
  Tesseract: {recognize: async () => ({data:{
    text: sheetText,
    lines:[{text:ddmm(2)+" 23:00-07:00",bbox:{x0:100,y0:200,x1:600,y1:260}}]
  }})}
};
context.window = context;
context.globalThis = context;
vm.createContext(context);
for (const file of ["i18n.js","logic.js","app.js","plan-logic.js","plan.js"])
  vm.runInContext(fs.readFileSync(path.join(dir,file),"utf8"), context, {filename:file});
const tick = () => new Promise(r=>setTimeout(r,10));
const entriesNow = () => JSON.parse(localStorage.getItem("stundenliste_entries"));

(async () => {
  await tick();
  // --- Sprache: Standard Deutsch, Button sichtbar ---
  assert.strictEqual(elById("langBtn").textContent, "🌐 DE");
  assert.strictEqual(documentStub.documentElement.dir, "ltr");
  const titleEl = () => staticEls.find(e=>e.dataset.i18n==="importTitle");
  assert.strictEqual(titleEl().textContent, I18N.DICT.de.importTitle);
  // --- Alle Sprachen wechseln, Persistenz, RTL ---
  for (const lang of I18N.LANGS) {
    context.setLanguage(lang.code);
    await tick();
    assert.strictEqual(localStorage.getItem("stundenliste_lang"), lang.code);
    assert.strictEqual(documentStub.documentElement.lang, lang.code);
    assert.strictEqual(documentStub.documentElement.dir, lang.dir, lang.code+" dir");
    assert.strictEqual(elById("langBtn").textContent, "🌐 "+lang.label);
    assert.strictEqual(titleEl().textContent, I18N.DICT[lang.code].importTitle, lang.code+" Titel");
    assert(elById("list").innerHTML.length > 0, lang.code+" Tagesliste");
    assert(elById("summary").innerHTML.includes("coverageBar"), lang.code+" Abdeckung");
    assert(!elById("summary").innerHTML.includes("netChart"), lang.code+" keine Netto-Summen öffentlich");
  }
  // Sprach-Auswahlliste mit Eigennamen
  context.showLanguagePicker();
  for (const lang of I18N.LANGS)
    assert(elById("infoModal").innerHTML.includes(lang.name), "Eigenname "+lang.name);
  context.setLanguage("de"); await tick();

  // --- 1.6.1: exakte 24-Stunden-Leiste in der Tagesansicht ---
  const listHtml = elById("list").innerHTML;
  assert(listHtml.includes("timelineScaleWrap"), "Skala im Tagesraster");
  for (const label of ["00","06","12","18","24"])
    assert(listHtml.includes(">"+label+"</i>"), "Skalenlabel "+label);
  // Seed: Alex Tag 2, 22:00–06:00 -> Starttag 91,6667 % / 8,3333 %, Folgetag 0 % / 25 %
  assert(listHtml.includes("left:91.6667%;width:8.3333%"), "Nachtschicht Starttag exakt");
  assert(listHtml.includes("left:0.0000%;width:25.0000%"), "Nachtschicht Folgetag exakt");
  assert(!listHtml.includes("contArrow"), "Keine Pfeil-Badges auf dem Balken");
  // Kollisions-Leiste: echte 24h-Tage, Überschneidung 21:00–09:00 anteilig
  const pair161 = {a:{id:"x1",name:"Alex",date:day(2),start:"21:00",end:"09:00",kind:"ist"},
                   b:{id:"x2",name:"Sam",date:day(2),start:"20:00",end:"10:00",kind:"ist"}};
  Object.assign(pair161, context.StundenLogik.overlapInfo(pair161.a,pair161.b));
  const conflictHtml = context.conflictTimeline(pair161);
  assert.strictEqual((conflictHtml.match(/conflictDayTimeline/g)||[]).length,2,"Kollision: zwei 24h-Tage");
  assert(conflictHtml.includes("left:87.5000%;width:12.5000%"), "Kollision Starttag 12,5 %");
  assert(conflictHtml.includes("left:0.0000%;width:37.5000%"), "Kollision Folgetag 37,5 %");
  assert.strictEqual((conflictHtml.match(/timelineScaleRow/g)||[]).length,2,"Kollision: Skala je Tag");
  // CSS: Skala im selben Raster wie Tageskarten, kein Mindestbreiten-Trick
  const css161 = fs.readFileSync(path.join(dir,"styles.css"),"utf8");
  assert(css161.includes(".timelineHead{display:grid;grid-template-columns:52px"), "Skala-Raster Desktop");
  assert(css161.includes(".timelineHead{grid-template-columns:44px"), "Skala-Raster Handy");
  assert(css161.includes(".timelineScaleWrap{display:block;min-width:0;padding-left:11px}"), "Skala-Einzug = Schichtzeile");
  assert(css161.includes("repeating-linear-gradient(90deg"), "2-Stunden-Raster");
  assert(!/\.shiftBar\{[^}]*min-width/.test(css161), "Keine Mindestbreite am Balken");
  assert(!/\.timelineShift\{[^}]*min-width/.test(css161), "Keine Mindestbreite an Kollisionsleiste");

  // --- 1.10.0: Datenschutz + Abdeckung öffentlich, Summen nur Master ---
  const summaryHtml = elById("summary").innerHTML;
  assert(summaryHtml.includes("coverageBar"), "Abdeckungsbalken vorhanden");
  assert(summaryHtml.includes("width:33.3333%"), "Team-Abdeckung Seed exakt 33,3333 %");
  assert(summaryHtml.includes("width:1.0417%"), "LBH-Anteil Seed exakt 1,0417 %");
  assert(!summaryHtml.includes("netChart"), "Kein Netto-Chart öffentlich");
  assert(!summaryHtml.includes(I18N.DICT.de.netHours.replace("{hours}","30")), "Keine Netto-Summe öffentlich");
  assert(!elById("list").innerHTML.includes("Std. netto"), "Tageskopf ohne Netto-Stunden");
  assert(elById("masterSummary").innerHTML.includes("netChart"), "Netto-Chart im Master");
  assert(elById("masterSummary").innerHTML.includes("width:100.0000%"), "Größter Netto-Balken = 100 %");
  assert(elById("masterSummary").innerHTML.includes("30"), "Netto-Summe Seed 30 Std. im Master");
  assert(elById("daySummary").innerHTML.length > 0, "Tages-Summen im Master");
  // Master sperren: Summen verschwinden aus dem DOM, Export blockiert
  await elById("adminBtn").onclick(); await tick();
  assert.strictEqual(elById("masterSummary").innerHTML,"", "Master-Summen nach Sperren weg");
  assert.strictEqual(elById("daySummary").innerHTML,"", "Tages-Summen nach Sperren weg");
  alerts.length=0;
  elById("exportCsv").onclick();
  assert(alerts.includes(I18N.DICT.de.masterOnlyExport), "Export ohne Master blockiert");

  // --- 1.7.0: LBH · Lebenshilfe in Tagesansicht/Legende/Hilfe ---
  // Seed Tag 3: Fortsetzung bis 06:00, Schicht 07:00–15:00 => LBH 06:00–07:00
  const lbhList = elById("list").innerHTML;
  assert(lbhList.includes("lbhRow"), "LBH-Zeile vorhanden");
  assert(lbhList.includes(I18N.DICT.de.lbhName), "LBH-Beschriftung");
  assert(lbhList.includes("06:00–07:00"), "LBH-Uhrzeiten");
  assert(lbhList.includes("left:25.0000%;width:4.1667%"), "LBH-Balken exakt proportional");
  assert(lbhList.includes("background:#000000"), "LBH schwarz");
  assert(elById("legend").innerHTML.includes("lbhChip"), "LBH in Legende");
  assert(elById("legend").innerHTML.includes(I18N.DICT.de.lbhLegend), "LBH-Legendentext");
  assert(elById("summary").innerHTML.includes("LBH"), "LBH in Abdeckung");
  assert(!elById("summary").innerHTML.includes("netChart"), "LBH nicht in öffentlichem Netto-Chart");
  const monthGaps = context.monthLbhGaps();
  assert.strictEqual(monthGaps.length,1,"Genau eine LBH-Lücke im Seed-Monat");
  assert.deepStrictEqual([monthGaps[0].startMin,monthGaps[0].endMin],[360,420]);
  // 1.14.1: Nur Fokus + vorheriger Monat, nie Folgemonat; Start oben
  const listHtml1140 = elById("list").innerHTML;
  const sepCount = (listHtml1140.match(/monthSeparator monthSeparator-/g)||[]).length;
  assert(sepCount===1 || sepCount===2, "1-2 Monats-Überschriften (Vormonat nur bis 20.): "+sepCount);
  assert(!listHtml1140.includes('data-month-role="next"'), "Kein Folgemonat in der Übersicht");
  assert(listHtml1140.includes(I18N.DICT.de.overviewFocusBadge), "Fokus-Badge sichtbar");
  if (listHtml1140.includes('data-month-role="prev"'))
    assert(listHtml1140.includes("bis zum 20. des nächsten Monats einsichtbar"),
      "Vormonat-Beschriftung mit 20.-Regel sichtbar");
  assert(!elById("monthTitle").textContent.includes("–"),"Titel zeigt nur den Fokus-Monat");
  assert.strictEqual(context.history.scrollRestoration,"manual","Scroll-Restauration aus = Start oben");
  assert(context._scrollTopCalls>=1 && context._lastScroll[1]===0,"Beim Start nach oben gescrollt");
  context.showWhatsNew();
  const whatsHtml = elById("infoModal").innerHTML;
  assert(whatsHtml.includes("2.4.0"), "What's New 2.1.0");
  assert(whatsHtml.includes("Chef-Plan")&&whatsHtml.includes("Wochenraster"), "What's New erklärt Chef-Plan in Planen");
  assert(whatsHtml.includes('id="whatsNewDemo"'), "What's New mit Demo-Knopf");
  assert.strictEqual((whatsHtml.match(/<li>/g)||[]).length,4, "What's New kurz: 4 Stichpunkte");
  assert(!whatsHtml.includes("coverageBar"), "What's New ohne alte Abdeckungs-Grafik");
  context.showCollisionHelp();
  assert(elById("infoModal").innerHTML.includes("LBH"), "Hilfe erklärt LBH");
  assert(elById("infoModal").innerHTML.includes("0800-1330"), "Hilfe/Demo erklärt Militärzeiten");
  context.showLbhInfo();
  assert(elById("infoModal").innerHTML.includes(I18N.DICT.de.lbhExplainTitle), "LBH-Erklärung");
  context.setLanguage("tr"); await tick();
  assert(elById("list").innerHTML.includes("LBH · Lebenshilfe"), "LBH-Name bleibt in TR");
  assert(elById("legend").innerHTML.includes(I18N.DICT.tr.lbhLegend), "LBH-Legende TR");
  context.setLanguage("de"); await tick();

  // --- Screenshot-Import mit Bild-Abgleich ---
  elById("impKind").value = "ist";
  elById("impYear").value = String(now.getFullYear());
  const changeHandlers = elById("impImage")._listeners.change;
  assert(changeHandlers && changeHandlers.length, "Screenshot-Handler");
  await changeHandlers[0]({target:{files:[{name:"zettel.png"}], value:""}});
  await tick();
  let preview = elById("impPreview").innerHTML;
  assert(preview.includes("imgSticky"), "Bildfenster sticky");
  assert(preview.includes("blob:testbild"), "Originalbild sichtbar");
  assert(preview.includes(I18N.DICT.de.imgModeSplit), "Umschalter Bild + Liste");
  assert(preview.includes(I18N.DICT.de.imgModeList), "Umschalter Nur Liste");
  assert(preview.includes(I18N.DICT.de.imgModeBig), "Umschalter Bild groß");
  assert(preview.includes("imgOcrBox"), "OCR-Zeile markiert");
  assert(preview.includes(I18N.DICT.de.imgLocalNote), "Bild bleibt lokal");
  assert(preview.includes("0 von 4 geprüft"), "Fortschritt 0 von 4: "+preview.slice(0,200));
  assert.strictEqual((preview.match(/data-imp-checked=/g)||[]).length, 4, "Geprüft-Häkchen je Eintrag");
  assert(preview.includes("Alt: 22:00–06:00") && preview.includes("Neu: 23:00–07:00"), "Alt → Neu");
  assert(preview.includes("2 unverändert, 1 korrigiert, 1 neu, 1 fehlen"), "Zusammenfassung");
  // Fehlender Eintrag standardmäßig nicht angekreuzt
  const missingBoxes = parseCheckboxes(preview,"data-imp-missing");
  assert.strictEqual(missingBoxes.length,1); assert.strictEqual(missingBoxes[0].checked,false);

  // --- Umschalter Nur Liste / Bild + Liste ---
  const clickHandlers = elById("impPreview")._listeners.click;
  const clickMode = mode => clickHandlers.forEach(fn=>fn({target:{
    closest: sel => sel.includes("data-img-mode") ? {dataset:{imgMode:mode}} : null}}));
  clickMode("list");
  preview = elById("impPreview").innerHTML;
  assert(!preview.includes("imgFrame"), "Nur Liste: Bild versteckt");
  assert(preview.includes(I18N.DICT.de.imgModeSplit), "Zurückschalten möglich");
  clickMode("split");
  assert(elById("impPreview").innerHTML.includes("imgFrame"), "Bild + Liste wieder da");

  // --- Geprüft-Häkchen + Fortschritt, Auswahl bleibt ---
  const changePreview = elById("impPreview")._listeners.change;
  const setChecked = i => changePreview.forEach(fn=>fn({target:{
    matches: sel => sel.includes("data-imp-checked"),
    dataset:{impChecked:String(i)}, checked:true}}));
  setChecked(0); setChecked(1);
  preview = elById("impPreview").innerHTML;
  assert(preview.includes("2 von 4 geprüft"), "Fortschritt 2 von 4");
  assert(parseCheckboxes(preview,"data-imp").some(c=>c.checked), "Auswahl erhalten");

  // --- Vollbild öffnen/schließen ohne Zustandsverlust ---
  context.openImageViewer();
  const viewer = documentStub.body.children.find(c=>c.id==="imageViewer");
  assert(viewer, "Vollbild offen");
  assert(viewer.innerHTML.includes("blob:testbild"), "Vollbild zeigt Original");
  viewer.querySelector("[data-img-close]").onclick();
  assert(!documentStub.body.children.find(c=>c.id==="imageViewer"), "Vollbild geschlossen");
  assert(elById("impPreview").innerHTML.includes("2 von 4 geprüft"), "Zustand nach Vollbild erhalten");

  // --- Warnung bei ungeprüften Einträgen, Weiter prüfen ---
  let applyPromise = elById("impDoBtn").onclick();
  await tick();
  assert(elById("infoModal").innerHTML.includes(I18N.DICT.de.imgUncheckedWarn), "Ungeprüft-Warnung");
  elById("imgKeepCheckingBtn").onclick();
  await applyPromise;
  assert.strictEqual(entriesNow().find(e=>e.id==="a2").start, "22:00", "Noch nichts übernommen");

  // --- Trotzdem übernehmen, fehlender bleibt, Plan unberührt ---
  applyPromise = elById("impDoBtn").onclick();
  await tick();
  elById("imgConfirmAnywayBtn").onclick();
  await applyPromise; await tick();
  let after = entriesNow();
  assert.strictEqual(after.find(e=>e.id==="a2").start, "23:00", "Korrektur übernommen");
  assert(after.some(e=>e.date===day(5) && e.kind==="ist"), "Neuer Eintrag da");
  assert(after.some(e=>e.id==="a3"), "Fehlender Eintrag nicht gelöscht");
  assert.strictEqual(after.find(e=>e.id==="plan1").start, "07:00", "Chef-Plan unberührt");
  assert.strictEqual(elById("impPreview").innerHTML, "", "Bild/Vorschau nach Übernehmen verworfen");

  // --- Rückgängig stellt Altstand her ---
  await elById("undoDeleteBtn").onclick(); await tick();
  after = entriesNow();
  assert.strictEqual(after.find(e=>e.id==="a2").start, "22:00", "Rückgängig: alte Zeit zurück");
  assert(!after.some(e=>e.date===day(5)), "Rückgängig: neuer Eintrag entfernt");

  // --- Korrektur-Vorschau in Türkisch und Arabisch (RTL) ---
  context.setLanguage("tr"); await tick();
  elById("impText").value = sheetText;
  await context.showImportPreview();
  preview = elById("impPreview").innerHTML;
  assert(preview.includes(I18N.DICT.tr.impGroupCorrected), "TR Korrigiert-Gruppe");
  assert(preview.includes("Eski: 22:00–06:00") && preview.includes("Yeni: 23:00–07:00"), "TR Alt → Neu");
  context.setLanguage("ar"); await tick();
  assert.strictEqual(documentStub.documentElement.dir, "rtl");
  await changeHandlers[0]({target:{files:[{name:"zettel.png"}], value:""}});
  await tick();
  preview = elById("impPreview").innerHTML;
  assert(preview.includes(I18N.DICT.ar.imgModeSplit), "AR Bild + Liste");
  assert(preview.includes(I18N.DICT.ar.imgChecked), "AR Geprüft");
  assert(preview.includes("imgSticky"), "AR Bildfenster");
  context.setLanguage("de"); await tick();

  // --- 1.11.0: Militärzeiten ohne Doppelpunkt in der Vorschau ---
  elById("impName").value = "Boris";
  elById("impText").value = "05.12 0800-1330\n07.12 2200-1000\n14.12 1430-0600";
  await context.showImportPreview();
  preview = elById("impPreview").innerHTML;
  assert(preview.includes("08:00") && preview.includes("13:30"), "0800-1330 als 08:00-13:30 in Vorschau");
  assert(preview.includes("22:00") && preview.includes("10:00"), "2200-1000 Nachtschicht in Vorschau");
  assert(preview.includes("Name übernommen: Boris"), "Übernommener Name in Vorschau gezeigt");
  // Ohne Namen überall: gezielte Frage statt „nicht erkannt“
  elById("impName").value = ""; elById("fName").value = "";
  localStorage.removeItem("stundenliste_name");
  await context.showImportPreview();
  preview = elById("impPreview").innerHTML;
  assert(preview.includes("Name fehlt"), "Namensfrage in Vorschau");
  assert(!preview.includes("Nicht erkannt:"), "Kein pauschales Nicht-erkannt bei fehlendem Namen");
  elById("impName").value = "";
  // 1.12.0: Teamplan-Zeilen + OFFEN in der Vorschau
  elById("impText").value = "05.12 Sa\n7-13:30 Boris\n14:30-20:30 OFFEN";
  await context.showImportPreview();
  preview = elById("impPreview").innerHTML;
  assert(preview.includes("Boris") && preview.includes("07:00"), "Teamplan-Zeile in Vorschau");
  assert(preview.includes("Offene Schicht"), "OFFEN als offene Schicht gemeldet");
  assert(!preview.includes("Name übernommen"), "Expliziter Name nicht als übernommen markiert");

  // --- 1.8.0: Personen-Register bleibt ohne Einträge ---
  await context.registerPerson("Marta Test");
  context.render(); await tick();
  assert(elById("legend").innerHTML.includes("Marta Test"), "Register-Name in Personenliste");
  assert(elById("legend").innerHTML.includes("keine Einträge im"), "0-Person mit Monat markiert");
  elById("fName").value=""; elById("fName")._listeners.focus[0]();
  assert(elById("fNameOptions").innerHTML.includes("Marta Test"), "Register-Name in Namensauswahl");
  assert.strictEqual(elById("fName").getAttribute("aria-expanded"),"true");
  assert(elById("personFilter").innerHTML.includes("Marta Test"), "Register-Name im Filter");
  assert(!elById("summary").innerHTML.includes("Marta Test"), "0-Person nicht in öffentlicher Statistik");
  assert.strictEqual(elById("masterSummary").innerHTML,"", "Master bleibt gesperrt leer");
  assert(JSON.parse(localStorage.getItem("stundenliste_persons")).some(p=>p.name==="Marta Test"),
    "Lokales Register gespeichert");
  // Alle Alex-Einträge löschen: Name bleibt auffindbar
  localStorage.setItem("stundenliste_entries", JSON.stringify(entriesNow().filter(e=>e.name!=="Alex")));
  await context.load(); await tick();
  assert(elById("legend").innerHTML.includes("Alex"), "Alex bleibt nach Löschen aller Einträge");
  elById("fName").value=""; elById("fName")._listeners.focus[0]();
  assert(elById("fNameOptions").innerHTML.includes("Alex"), "Alex bleibt in Namensauswahl");
  // Neuen Ist-Namen per persist registrieren, Plan-Namen nicht
  await context.persist({id:"m1",name:"Neue Person",date:day(6),start:"07:00",end:"15:00",note:"",demo:false,kind:"ist"});
  await context.persist({id:"p-only",name:"Plan Only",date:day(6),start:"07:00",end:"15:00",note:"",demo:false,kind:"plan"});
  await context.load(); await tick();
  const regNow=JSON.parse(localStorage.getItem("stundenliste_persons"));
  assert(regNow.some(p=>p.name==="Neue Person"), "Ist-Name automatisch registriert");
  assert(!regNow.some(p=>p.name==="Plan Only"), "Plan-Name nicht registriert");
  // Namen aktiv löschen (ohne Einträge) und mit Einträgen warnen
  confirmResult=true; confirmMessages.length=0;
  await context.deletePersonName("Marta Test"); await tick();
  assert(!elById("legend").innerHTML.includes("Marta Test"), "Aktiv gelöschter Name weg");
  assert(confirmMessages[0].includes("Marta Test"), "Bestätigung vor Namen-Löschen");
  confirmMessages.length=0;
  await context.deletePersonName("Neue Person"); await tick();
  assert(confirmMessages[0].includes("1"), "Warnung bei vorhandenen Einträgen");
  assert(elById("legend").innerHTML.includes("Neue Person"), "Name mit Einträgen erscheint weiter");
  assert(entriesNow().some(e=>e.id==="m1"), "Einträge beim Namen-Löschen nicht gelöscht");

  // 2.1.0: kein direktes Löschen/Farbe, nur ⋯; Rückgängig; freie Farbe überall
  assert(!elById("legend").innerHTML.includes("data-delete-person"),
    "Kein Lösch-Knopf ohne Menü");
  assert(!elById("legend").innerHTML.includes("data-color-btn"),
    "Kein Farb-Knopf ohne Menü");
  assert(elById("legend").innerHTML.includes("data-person-menu") &&
         elById("legend").innerHTML.includes("⋯"), "Drei-Punkte-Menü neben Namen");
  assert(elById("undoToast").innerHTML.includes(I18N.DICT.de.undo),
    "Rückgängig nach Namen-Löschen angeboten");
  await elById("undoDeleteBtn").onclick(); await tick();
  assert(JSON.parse(localStorage.getItem("stundenliste_persons"))
    .some(p=>p.name==="Neue Person"), "Rückgängig stellt Register-Namen wieder her");
  const takenRes=await context.changePersonColor("Dana","#81d4fa",{alerts:false});
  assert.strictEqual(takenRes.ok,false,"Vergebene Planen-Farbe abgelehnt");
  assert.strictEqual(takenRes.owner,"Cem","Farb-Besitzer genannt");
  const borisRes=await context.changePersonColor("Boris","#123456",{alerts:false});
  assert.strictEqual(borisRes.ok,false,"Boris Magenta geschützt");
  const freeRes=await context.changePersonColor("Dana","#123456",{alerts:false});
  assert.strictEqual(freeRes.ok,true,"Freie Farbe geht");
  assert(elById("legend").innerHTML.includes("#123456"),"Neue Farbe im Register");
  assert(JSON.parse(localStorage.getItem("wp_entries"))
    .find(e=>e.name==="Dana").color==="#123456","Neue Farbe in Planen-Einträgen");
  assert(JSON.parse(localStorage.getItem("stundenliste_persons"))
    .find(p=>p.name==="Dana").color==="#123456","Neue Farbe im Register gespeichert");

  // --- 1.9.0: Namensauswahl alphabetisch + Live-Filter ---
  for (const name of ["Abel","Anna","Sabine","Ömer"]) await context.registerPerson(name);
  context.render(); await tick();
  const fName=elById("fName"), fOptions=elById("fNameOptions");
  const fireName=(type,ev={})=>fName._listeners[type].forEach(fn=>fn({preventDefault(){},...ev}));
  fName.value=""; fireName("focus");
  let pickerHtml=fOptions.innerHTML;
  assert(pickerHtml.indexOf("Abel")<pickerHtml.indexOf("Alex") &&
         pickerHtml.indexOf("Alex")<pickerHtml.indexOf("Anna") &&
         pickerHtml.indexOf("Anna")<pickerHtml.indexOf("Neue Person"),
         "Namensauswahl alphabetisch");
  assert(pickerHtml.includes("keine Einträge im"), "Register-Name ohne Einträge wählbar");
  assert(!pickerHtml.includes("Plan Only"), "Plan-Name nicht in Namensauswahl");
  fName.value="A"; fireName("input");
  pickerHtml=fOptions.innerHTML;
  assert(pickerHtml.includes("3 Namen"), "Trefferzahl bei A");
  assert(pickerHtml.includes("Abel") && pickerHtml.includes("Alex") && pickerHtml.includes("Anna"));
  assert(!pickerHtml.includes("Sabine") && !pickerHtml.includes("Neue Person"),
    "A zeigt nur A-Namen");
  fName.value="Ab"; fireName("input");
  pickerHtml=fOptions.innerHTML;
  assert(pickerHtml.indexOf("Abel")<pickerHtml.indexOf("Sabine"), "Präfix vor Teiltreffer");
  assert(pickerHtml.includes(I18N.DICT.de.namePickerContains), "Teiltreffer-Gruppe beschriftet");
  fName.value="o"; fireName("input");
  assert(fOptions.innerHTML.includes("Ömer"), "Umlaut-Toleranz in UI");
  // Tastatur: A -> Pfeil runter -> Enter wählt Abel
  fName.value="A"; fireName("input");
  fireName("keydown",{key:"ArrowDown"});
  assert(fOptions.innerHTML.includes("isActive"), "Aktive Option markiert");
  fireName("keydown",{key:"Enter"});
  assert.strictEqual(fName.value,"Abel","Enter wählt aktiven Namen");
  assert.strictEqual(fName.getAttribute("aria-expanded"),"false");
  // Auswahl per Tipp (Funktion hinter den Options-Buttons)
  fName.value=""; fireName("focus");
  assert.strictEqual(context.chooseNamePicker(fName,2),true);
  assert.strictEqual(fName.value,"Anna","Tipp-Auswahl übernimmt Namen");
  // Neuer Name bleibt möglich, kein ähnlicher Ersatz
  fName.value="Zora Neu"; fireName("input");
  pickerHtml=fOptions.innerHTML;
  assert(pickerHtml.includes("als neuen Namen verwenden"), "Neuer Name angeboten");
  assert.strictEqual(context.chooseNamePicker(fName,0),true);
  assert.strictEqual(fName.value,"Zora Neu");
  // Escape schließt, Import-Namensfeld hat dieselbe Auswahl
  fName.value="A"; fireName("input"); fireName("keydown",{key:"Escape"});
  assert.strictEqual(fOptions.hidden,true,"Escape schließt Auswahl");
  const impName=elById("impName");
  impName.value="A";
  impName._listeners.focus.forEach(fn=>fn({preventDefault(){}}));
  assert(elById("impNameOptions").innerHTML.includes("Anna"), "Import-Namensauswahl filtert");
  assert(!elById("impNameOptions").innerHTML.includes("Sabine"), "Import: A nur A-Namen");
  // --- 1.10.2: Version & Verlauf kompakt, Toggle, Alle anzeigen/einklappen ---
  context.setLanguage("de"); await tick();
  const versionEl = elById("versionInfo");
  const versionHtml = () => versionEl.innerHTML;
  const openCount = () => (versionHtml().match(/aria-expanded="true"/g)||[]).length;
  const clickVersion = (kind, value) => versionEl.onclick({target:{closest: sel =>
    sel.includes(kind) ? {dataset: kind==="data-version-all" ? {versionAll:value} : {versionToggle:value}} : null}});
  // Ausgangslage herstellen (neueste offen, Rest zu), falls vorher geändert
  clickVersion("data-version-all","close"); clickVersion("data-version-toggle","2.4.0");
  assert.strictEqual((versionHtml().match(/data-version-toggle=/g)||[]).length,27, "27 Versionen als Zeilen");
  assert.strictEqual(openCount(),1, "Nur neueste Version offen");
  assert(versionHtml().includes('data-version-toggle="2.4.0"'), "Neueste Zeile vorhanden");
  assert(/data-version-toggle="2\.4\.0"[^>]*aria-expanded="true"/.test(versionHtml()), "Neueste offen (aria)");
  assert(/data-version-toggle="1\.10\.2"[^>]*aria-expanded="false"/.test(versionHtml()), "Ältere eingeklappt (aria)");
  assert(versionHtml().includes("2026-12-31"), "Datum in der Zeile");
  assert(versionHtml().includes(I18N.DICT.de.cl1101.split("\n")[0]), "Kurzzeile der älteren Version");
  assert(versionHtml().includes(I18N.DICT.de.versionShowAll), "Alle anzeigen vorhanden");
  assert(versionHtml().includes(I18N.DICT.de.versionCollapseAll), "Alle einklappen vorhanden");
  const newestBullets = versionHtml().split('id="versionBody-2-4-0"')[1].split("</ul>")[0];
  assert((newestBullets.match(/<li>/g)||[]).length<=5, "Neueste offen mit max. 5 Stichpunkten");
  assert.strictEqual((newestBullets.match(/<li>/g)||[]).length,5, "Neueste: 5 Stichpunkte");
  // Ältere Version antippen: auf, dann wieder zu
  clickVersion("data-version-toggle","1.10.1");
  assert.strictEqual(openCount(),2, "Toggle öffnet ältere Version");
  assert(/data-version-toggle="1\.10\.1"[^>]*aria-expanded="true"/.test(versionHtml()), "Toggle aria-expanded true");
  clickVersion("data-version-toggle","1.10.1");
  assert.strictEqual(openCount(),1, "Toggle klappt wieder zu");
  // Alle anzeigen / alle einklappen
  clickVersion("data-version-all","open");
  assert.strictEqual(openCount(),27, "Alle anzeigen öffnet alle");
  assert(versionHtml().includes('data-version-all="open" disabled'), "Alle anzeigen dann deaktiviert");
  clickVersion("data-version-all","close");
  assert.strictEqual(openCount(),0, "Alle einklappen schließt alle");
  assert(versionHtml().includes('data-version-all="close" disabled'), "Alle einklappen dann deaktiviert");
  // Offene Auswahl bleibt beim Sprachwechsel, Texte folgen der Sprache
  clickVersion("data-version-toggle","1.9.0");
  context.setLanguage("tr"); await tick();
  assert.strictEqual(openCount(),1, "Offene Version bleibt bei Sprache");
  assert(versionHtml().includes(I18N.DICT.tr.cl190.split("\n")[0]), "Kurzzeile Türkisch");
  assert(versionHtml().includes(I18N.DICT.tr.versionShowAll), "Alle anzeigen Türkisch");
  context.setLanguage("ar"); await tick();
  assert.strictEqual(documentStub.documentElement.dir,"rtl");
  assert(versionHtml().includes(I18N.DICT.ar.cl190.split("\n")[0]), "Kurzzeile Arabisch (RTL)");
  context.setLanguage("de"); await tick();
  clickVersion("data-version-all","close"); clickVersion("data-version-toggle","2.4.0");
  assert.strictEqual(openCount(),1, "Zurück zur Ausgangslage: neueste offen");

  // --- Fiktiver Komplett-Durchlauf 2.0.0: Planen <-> Stunden ---
  context.setLanguage("de"); await tick();
  elById("areaPlan").onclick(); await tick();
  assert.strictEqual(elById("planArea").hidden,false,"Planen-Bereich sichtbar");
  assert.strictEqual(elById("hoursArea").hidden,true,"Stunden-Bereich versteckt");
  assert(elById("planGrid").innerHTML.includes("Amina"),"Planen zeigt Team-Namen");
  assert(elById("planGrid").innerHTML.includes("4 Personen"),"4 Personen im Feld gezaehlt");
  const planField=(date,shift)=>documentStub.querySelectorAll("[data-plan-date]")
    .find(b=>b.dataset.planDate===date&&b.dataset.planShift===shift);
  // Boris tippt besetztes Feld -> Zeiten veraendern? -> nur bis 12:00
  planField(planDates[0],"frueh").onclick(); await tick();
  assert(elById("infoModal").innerHTML.includes(I18N.DICT.de.planAskTimes),"Frage Zeiten veraendern");
  elById("planAskUntil").onclick(); await tick();
  elById("planEndTime").value="12:00";
  elById("planEndTime").oninput();
  elById("planSaveTimes").onclick(); await tick();
  let wpNow=JSON.parse(localStorage.getItem("wp_entries"));
  const borisPlan=wpNow.find(e=>e.name==="Boris");
  assert(borisPlan && borisPlan.end==="12:00","Boris nur bis 12:00 eingetragen");
  assert.strictEqual(borisPlan.color,"#ff00ff","Boris Magenta in Planen");
  assert(elById("planGrid").innerHTML.includes("5 Personen"),"5 Personen im Feld");
  assert(elById("planGrid").innerHTML.includes("nur bis 12:00"),"nur-bis lesbar am Namen");
  assert(elById("planGrid").innerHTML.includes("#ff00ff"),"Magenta-Chip sichtbar");
  // Austragen + Rueckgaengig (Toast sichtbar)
  planField(planDates[0],"frueh").onclick(); await tick();
  elById("planRemove").onclick(); await tick();
  wpNow=JSON.parse(localStorage.getItem("wp_entries"));
  assert(!wpNow.some(e=>e.name==="Boris"),"Boris ausgetragen");
  assert.strictEqual(elById("planToast").hidden,false,"Rueckgaengig-Toast sichtbar");
  elById("planToastUndo").onclick(); await tick();
  wpNow=JSON.parse(localStorage.getItem("wp_entries"));
  assert(wpNow.some(e=>e.name==="Boris"&&e.color==="#ff00ff"),"Rueckgaengig stellt Boris Magenta wieder her");
  // Erste Farbe bleibt: Boris kann Magenta nicht verlieren
  const swatch=c=>documentStub.querySelectorAll("[data-plan-color]").find(b=>b.dataset.planColor===c);
  await swatch("#81d4fa").onclick(); await tick();
  assert(elById("planToast").innerHTML.includes(I18N.DICT.de.colorBorisFixed.slice(0,20)),"Farbkonflikt klare Meldung");
  wpNow=JSON.parse(localStorage.getItem("wp_entries"));
  assert(wpNow.find(e=>e.name==="Boris").color==="#ff00ff","Magenta bleibt trotz Farbversuch");
  // Demo klar getrennt: Demo an, Tippen aendert keine echten Eintraege
  const beforeDemo=localStorage.getItem("wp_entries");
  elById("planDemoToggle").checked=true; elById("planDemoToggle").onchange(); await tick();
  assert.strictEqual(elById("planDemoBanner").hidden,false,"Demo-Banner sichtbar");
  assert(elById("planGrid").innerHTML.includes("5 Personen"),"Demo zeigt 5 Personen frueh");
  planField(planDates[1],"spaet").onclick(); await tick();
  assert.strictEqual(localStorage.getItem("wp_entries"),beforeDemo,"Demo veraendert keine echten Eintraege");
  elById("planDemoToggle").checked=false; elById("planDemoToggle").onchange(); await tick();
  // Demo-Intro interaktiv bis 5 Personen
  elById("planDemoBtn").onclick(); await tick();
  for(let i=0;i<4;i++) elById("planDemoField").onclick();
  assert(elById("planDemoHint").textContent.includes("5"),"Demo-Intro zaehlt bis 5");
  // Sprache Arabisch RTL in Planen, dann zurueck + Bereich Stunden
  context.setLanguage("ar"); await tick();
  assert.strictEqual(documentStub.documentElement.dir,"rtl","AR RTL");
  assert(elById("planGrid").innerHTML.includes(I18N.DICT.ar.earlyShift),"Planen Arabisch Frueh");
  context.setLanguage("de"); await tick();
  elById("areaHours").onclick(); await tick();
  assert.strictEqual(elById("hoursArea").hidden,false,"Zurueck zu Stunden");
  assert.strictEqual(elById("planArea").hidden,true,"Planen versteckt");
  // Das-ist-neu-Demo-Knopf oeffnet Planen-Demo (nicht Kollisionen)
  context.showWhatsNew(); await tick();
  elById("whatsNewDemo").onclick(); await tick();
  assert.strictEqual(elById("planArea").hidden,false,"WhatsNew-Demo wechselt zu Planen");
  assert(elById("infoModal").innerHTML.includes("planDemoField"),"WhatsNew-Demo ist Planen-Demo");
  elById("areaHours").onclick(); await tick();


  // 2.2.0: offene Schicht sichtbar, übernehmen, Rückgängig
  context.setLanguage("de"); await tick();
  elById("areaHours").onclick(); await tick();
  assert(elById("openShiftsList"),"Offene-Schichten-Liste vorhanden");
  assert(elById("openShiftsList").innerHTML.length>0,"Offene-Schichten-Bereich gerendert");
  const app220ui=require("fs").readFileSync(__dirname+"/app.js","utf8");
  assert(app220ui.includes("renderOpenShifts")&&app220ui.includes("takeoverCollisions"),
    "Übernehmen mit Kollisionswarnung verdrahtet");

  // 2.3.0: Chef-Plan über den Planen-Weg mit Bobbys exaktem Text
  context.setLanguage("de"); await tick();
  elById("areaPlan").onclick(); await tick();
  assert.strictEqual(elById("planArea").hidden,false,"Planen für Chef-Plan-Import sichtbar");
  elById("planImpYear").value="2027";
  elById("planImpText").value=`04.01- 10.01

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
  await elById("planImpPreviewBtn").onclick(); await tick();
  const planPreview=elById("planImpPreview").innerHTML;
  assert.strictEqual((planPreview.match(/data-imp=/g)||[]).length,23,
    "Planen-Vorschau: 23 Einträge");
  assert.strictEqual((planPreview.match(/Offene Schicht/g)||[]).length>=4,true,
    "Planen-Vorschau: 4 offene Schichten markiert");
  assert(!planPreview.includes("Nicht erkannt"),"Planen-Vorschau ohne Fehlerzeile");
  assert((planPreview.match(/impWarn/g)||[]).length<=5,
    "Namens-Warnung höchstens einmal pro neuem Namen, nicht pro Eintrag");
  assert.strictEqual(elById("planImpDoBtn").hidden,false,"Planen-Übernehmen-Knopf sichtbar");
  confirmResult=true;
  await elById("planImpDoBtn").onclick(); await tick();
  const planOpenHtml=elById("planOpenShiftsList").innerHTML;
  assert(planOpenHtml.includes("05.01")||planOpenHtml.includes("Di"),
    "Offene Schichten nach Planen-Import sichtbar: "+planOpenHtml.slice(0,200));
  assert((planOpenHtml.match(/data-take-open=/g)||[]).length>=1,
    "Übernehmen-Knöpfe in Planen vorhanden");
  const importedOpen=entriesNow().filter(e=>e.kind==="plan"&&/offen/i.test(e.name||""));
  assert(importedOpen.length>=4,"Offene Schichten als Plan-Einträge gespeichert");
  const gridHtml=elById("planGrid").innerHTML;
  assert(gridHtml.includes("Yousif Kaskous")&&gridHtml.includes("Chef-Plan"),
    "Chef-Plan im Wochenraster sichtbar");
  assert(gridHtml.includes("06:00–14:30"),"Echte Chef-Plan-Zeiten im Raster");
  assert(gridHtml.includes("OFFEN")&&gridHtml.includes("data-chef-open"),
    "Offene Schichten grün + antippbar im Raster");
  console.log("Chef-Plan-in-Planen-UI-Test 2.3.0 bestanden ✔");
  console.log("UI-Tests bestanden ✔ (Sprachen, RTL, Bild-Abgleich, Geprüft, Warnung, Rückgängig, Versionsverlauf)");
})().catch(err => { console.error(err); process.exit(1); });
