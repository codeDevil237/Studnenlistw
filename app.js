// Scroll-Start (1.14.1): Beim Öffnen/Aktualisieren immer oben
// starten. Ohne das stellt der Browser die alte Scroll-Position
// wieder her, während die Liste erst nach dem Laden wächst –
// Bobby landete dadurch in der Seitenmitte. Navigation innerhalb
// der App (scrollIntoView) bleibt unverändert.
try{ if ("scrollRestoration" in history) history.scrollRestoration="manual"; }catch{}
const scrollToTopOnStart = () => { try{ window.scrollTo(0,0); }catch{} };
scrollToTopOnStart();
// Start-Schutz (1.13.0): Fehlt eine Datei (z. B. logic.js im
// Update-/Cache-Mix), nicht kryptisch abstürzen („L.monthRange“),
// sondern einmal automatisch neu laden, danach klar melden.
if (!window.StundenLogik || !window.StundenI18n){
  let tried=false;
  try{ tried=sessionStorage.getItem("stundenliste_boot_retry")==="1";
       sessionStorage.setItem("stundenliste_boot_retry","1"); }catch{}
  if (!tried){ location.reload(); }
  else document.body.innerHTML='<main style="max-width:560px;margin:40px auto;padding:20px;font-family:system-ui,sans-serif">'
    +'<h1>Stundenliste</h1><p>Die App konnte nicht vollständig geladen werden. '
    +'Bitte Internet prüfen und neu laden.</p>'
    +'<p>The app could not load completely. Please check your connection and reload.</p>'
    +'<button type="button" onclick="location.reload()" style="min-height:52px;padding:12px 20px;font-size:17px">↻ Neu laden / Reload</button></main>';
  throw new Error("boot-incomplete");
}
try{ sessionStorage.removeItem("stundenliste_boot_retry"); }catch{}
const L = window.StundenLogik;
const cfg = window.STUNDEN_CONFIG || {};
const shared = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
const today = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };

let month = today().slice(0,7);
let entries = [];
let customColors = JSON.parse(localStorage.getItem("stundenliste_colors")||"{}");
// Personen-Register (1.8.0): Namen bleiben, auch wenn alle Einträge
// gelöscht werden. Serverseitig ist person_colors das Register,
// lokal ist es der Rückfall, falls die Datenbank nicht erreichbar ist.
let registeredPersons = [];
try{ registeredPersons = JSON.parse(localStorage.getItem("stundenliste_persons")||"[]"); }catch{}
let hiddenPersons = new Set();
try{ hiddenPersons = new Set(JSON.parse(localStorage.getItem("stundenliste_hidden_persons")||"[]")); }catch{}
const serverPersons = new Set();
let currentRegisterList = [];
let openPersonMenu = "";
let editingId = null;
let pendingConfirm = "";
const APP_VERSION = "2.4.1";
// Version & Verlauf (1.14.2): je Version [Nummer, Datum, i18n-Schlüssel].
// Der Text ist eine kurze Stichpunktliste (Zeilen mit \n getrennt,
// max. 5, erste Zeile = Kurzzeile für die eingeklappte Zeile).
// Ausführliche Historie bleibt in VERSIONEN.md.
const CHANGELOG = [
  ["2.4.1","2027-01-02","cl241"],["2.4.0","2027-01-02","cl240"],["2.3.0","2027-01-02","cl230"],["2.2.1","2027-01-02","cl221"],["2.2.0","2027-01-02","cl220"],["2.1.0","2027-01-01","cl210"],["2.0.0","2027-01-01","cl200"],["1.14.2","2027-01-01","cl1142"],["1.14.1","2027-01-01","cl1141"],["1.14.0","2027-01-01","cl1140"],["1.13.0","2027-01-01","cl1130"],["1.12.0","2026-12-31","cl1120"],["1.11.0","2026-12-31","cl1110"],["1.10.2","2026-12-27","cl1102"],["1.10.1","2026-12-27","cl1101"],["1.10.0","2026-12-20","cl1100"],
  ["1.9.0","2026-12-20","cl190"],["1.8.0","2026-12-20","cl180"],["1.7.0","2026-12-20","cl170"],
  ["1.6.1","2026-12-20","cl161"],["1.6.0","2026-12-20","cl160"],["1.5.0","2026-12-20","cl150"],
  ["1.4.1","2026-12-20","cl141"],["1.4.0","2026-12-20","cl140"],["1.3.0","2026-12-20","cl130"],
  ["1.2.0","2026-12-19","cl120"],["1.1.0","2026-12-16/17","cl110"],["1.0.0","2026-12-16","cl100"]
];
// Neueste Version startet offen, ältere eingeklappt; Auswahl bleibt
// beim Sprachwechsel erhalten.
let openVersions = new Set([CHANGELOG[0][0]]);

// ---------- Sprache (1.6.0) ----------
// Deutsch ist Standard. Auswahl wird auf dem Gerät gemerkt.
// Personennamen, Notizen/Bereiche und importierte Inhalte bleiben
// unverändert. Arabisch wird als RTL dargestellt.
const I18N = window.StundenI18n;
let lang = localStorage.getItem("stundenliste_lang") || "de";
if (!I18N.LANGS.some(l=>l.code===lang)) lang = "de";
const langInfo = () => I18N.LANGS.find(l=>l.code===lang) || I18N.LANGS[0];
const locale = () => langInfo().locale;
const t = (key, params) => I18N.t(lang, key, params);
const tp = (key, n, params) => t(key + (n===1 ? "_one" : "_other"), {n, ...(params||{})});
const fmtNum = (v, max=2) => new Intl.NumberFormat(locale(),{minimumFractionDigits:0,maximumFractionDigits:max}).format(v);
const fmtHours = min => fmtNum(min/60, 2);
const clockRange = range => t("clockRange",{range});
function applyStaticTranslations(){
  document.querySelectorAll("[data-i18n]").forEach(el=>{ el.textContent=t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-html]").forEach(el=>{ el.innerHTML=t(el.dataset.i18nHtml); });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el=>{ el.placeholder=t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll("[data-i18n-aria]").forEach(el=>{ el.setAttribute("aria-label",t(el.dataset.i18nAria)); });
  document.title=t("appTitle");
  const btn=$("langBtn");
  if (btn){ btn.textContent="🌐 "+langInfo().label; btn.setAttribute("aria-label",t("language")+": "+langInfo().name); }
}
function refreshFormLabels(){
  $("formTitle").textContent = editingId ? t("editShift") : t("manualTitle");
  $("submitBtn").textContent = pendingConfirm ? t("saveAnyway") : editingId ? t("saveChange") : t("addEntry");
  $("manualHint").textContent = $("manualBody").hidden ? t("tapOpen") : t("tapClose");
}
function setLanguage(code, rerender=true){
  if (!I18N.LANGS.some(l=>l.code===code)) code="de";
  lang=code;
  try{ localStorage.setItem("stundenliste_lang",lang); }catch{}
  document.documentElement.lang=lang;
  document.documentElement.dir=langInfo().dir;
  applyStaticTranslations();
  refreshFormLabels();
  if (!rerender) return;
  if (!$("modeBanner").hidden) $("modeBanner").textContent=t("demoModeBanner");
  showAdmin();
  render();
  renderVersion();
  if (window.Planen) window.Planen.render();
  if (importCandidates.length || importMissing.length || importImageUrl)
    renderImportPreview(importSelectionFromDom());
}
function showLanguagePicker(){
  showInfoModal(`<h2>🌐 ${esc(t("chooseLanguage"))}</h2>
    <div class="langList">${I18N.LANGS.map(l=>
      `<button type="button" class="langChoice ${l.code===lang?"isCurrent":""}" data-lang-choice="${l.code}" dir="${l.dir}">
        <span class="langName">${esc(l.name)}</span>
        <span class="langCode">${l.label}${l.code===lang?" ✓":""}</span>
      </button>`).join("")}</div>`);
}
document.addEventListener("click",ev=>{
  const choice=ev.target.closest && ev.target.closest("[data-lang-choice]");
  if (choice){ closeInfoModal(); setLanguage(choice.dataset.langChoice); }
});
$("langBtn").addEventListener("click", showLanguagePicker);
setLanguage(lang, false);

function groupCode(){ return localStorage.getItem("stundenliste_code") || ""; }

// ---------- Einzel-Eintrag auf-/zuklappen ----------
// Nur der Kopf mit dem Hebel schaltet um. Tippen/Schreiben im Formular
// klappt nichts zu, und eingetippte Werte bleiben beim Zu-/Aufklappen erhalten.
function setManualOpen(open, scroll){
  const body=$("manualBody"), btn=$("manualToggle");
  if (!body || !btn) return;
  body.hidden=!open;
  btn.setAttribute("aria-expanded", String(open));
  $("manualHint").textContent=open ? t("tapClose") : t("tapOpen");
  try{ localStorage.setItem("stundenliste_manual_open", open ? "1" : "0"); }catch{}
  if (open && scroll) $("manualCard").scrollIntoView({behavior:"smooth", block:"start"});
}
$("manualToggle").addEventListener("click", ()=>setManualOpen($("manualBody").hidden));
setManualOpen(localStorage.getItem("stundenliste_manual_open")==="1");

// ---------- Daten ----------
async function rpc(fn, body){
  const r = await fetch(cfg.supabaseUrl.replace(/\/$/,"") + "/rest/v1/rpc/" + fn, {
    method:"POST",
    headers:{apikey:cfg.supabaseAnonKey, Authorization:"Bearer "+cfg.supabaseAnonKey, "Content-Type":"application/json"},
    body: JSON.stringify(body)
  });
  if (!r.ok) throw new Error(t("serverError",{status:r.status,msg:(await r.text()).slice(0,200)}));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const fromDb = e => ({id:e.id,name:e.name,date:e.work_date,start:String(e.start_time).slice(0,5),end:String(e.end_time).slice(0,5),note:e.note||"",demo:!!e.is_demo,kind:e.kind||"ist",createdAt:e.created_at,updatedAt:e.updated_at});
function localAll(){ try{return JSON.parse(localStorage.getItem("stundenliste_entries")||"[]")}catch{return[]} }
function localSave(all){ localStorage.setItem("stundenliste_entries", JSON.stringify(all)); }

function savePersonRegister(){
  try{
    localStorage.setItem("stundenliste_persons",JSON.stringify(registeredPersons));
    localStorage.setItem("stundenliste_hidden_persons",JSON.stringify([...hiddenPersons]));
    localStorage.setItem("stundenliste_colors",JSON.stringify(customColors));
  }catch{}
}
async function registerPerson(name){
  const clean=L.cleanPersonName(name), key=L.normName(clean);
  if (!clean) return;
  hiddenPersons.delete(key);
  const known=registeredPersons.some(p=>L.normName(p.name)===key);
  const color=(customColors[key] && !L.isReservedColor(customColors[key])) ? customColors[key] : L.colorFor(clean,customColors);
  registeredPersons=L.registerPersonName(registeredPersons,clean,color);
  if (!customColors[key] || L.isReservedColor(customColors[key])) customColors[key]=color;
  savePersonRegister();
  if (shared && !serverPersons.has(key)){
    try{
      await rpc("set_color",{p_code:groupCode(),p_name:clean,p_color:color});
      serverPersons.add(key);
    }catch{ /* lokales Register bleibt als Rückfall */ }
  }
  return known;
}
async function registerEntryPerson(entry){
  if (!entry || (entry.kind||"ist")!=="ist" || entry.demo) return;
  await registerPerson(entry.name);
}
function personRegisterList(shownEntries, focusEntries){
  return L.mergePersonRegistry(registeredPersons,shownEntries,hiddenPersons,focusEntries)
    .sort((a,b)=>a.name.localeCompare(b.name,locale()));
}

// ---------- Namensauswahl (1.9.0) ----------
// Antippen zeigt alle Register-/Eintrags-Namen alphabetisch.
// Tippen filtert sofort nach Anfangsbuchstaben; Teiltreffer kommen
// ab zwei Zeichen getrennt danach. Ein neuer Name bleibt möglich
// und wird nie automatisch durch einen ähnlichen ersetzt.
const namePickers = new Map();
function namePickerPeople(){
  if (currentRegisterList.length) return currentRegisterList;
  const shown=overviewEntries();
  return personRegisterList(shown, monthEntries());
}
function closeNamePicker(input){
  const state=namePickers.get(input && input.id);
  if (!state) return;
  state.open=false; state.active=-1; state.items=[];
  state.box.hidden=true;
  input.setAttribute("aria-expanded","false");
  if (input.removeAttribute) input.removeAttribute("aria-activedescendant");
}
function closeAllNamePickers(exceptId){
  for (const [id,state] of namePickers) if (id!==exceptId) closeNamePicker(state.input);
}
function renderNamePicker(input){
  const state=namePickers.get(input.id);
  if (!state) return;
  const result=L.filterPersonNames(namePickerPeople(),input.value,locale());
  const items=[];
  const optionHtml=(person,index)=>{
    const name=typeof person==="string"?person:person.name;
    const shifts=typeof person==="string"?null:person.shifts;
    return `<button type="button" class="nameOption ${index===state.active?"isActive":""}" id="${input.id}Option${index}" role="option" aria-selected="${index===state.active}" data-name-option="${index}">
      <span class="dot" style="background:${L.colorFor(name,customColors)}"></span>
      <span class="nameOptionName">${esc(name)}</span>
      ${shifts===0?`<small>${esc(t("noEntriesInMonth",{month:monthLabel(month)}))}</small>`:shifts?`<small>${esc(tp("shiftCountInMonth",shifts,{month:monthLabel(month)}))}</small>`:""}
    </button>`;
  };
  let html=`<span class="nameOptionsHead">${esc(tp("namePickerCount",result.total))}</span>`;
  if (result.prefix.length){
    if (result.query) html+=`<span class="nameOptionsGroup">${esc(t("namePickerPrefix"))}</span>`;
    for (const person of result.prefix){ items.push({name:person.name||person}); html+=optionHtml(person,items.length-1); }
  }
  if (result.contains.length){
    html+=`<span class="nameOptionsGroup">${esc(t("namePickerContains"))}</span>`;
    for (const person of result.contains){ items.push({name:person.name||person}); html+=optionHtml(person,items.length-1); }
  }
  if (!result.total)
    html+=`<span class="nameOptionsEmpty">${esc(t("namePickerNoMatch"))}</span>`;
  const showNew=result.isNew && (!result.total || result.query.length>=3 || result.query.includes(" "));
  if (showNew){
    const index=items.length;
    items.push({name:result.query,isNew:true});
    html+=`<button type="button" class="nameOption nameOptionNew ${index===state.active?"isActive":""}" id="${input.id}Option${index}" role="option" aria-selected="${index===state.active}" data-name-option="${index}">
      <span class="nameOptionPlus" aria-hidden="true">➕</span>
      <span class="nameOptionName">${esc(t("namePickerNew",{name:result.query}))}</span>
    </button>`;
  }
  state.items=items;
  if (state.active>=items.length) state.active=items.length-1;
  state.box.innerHTML=html;
  state.box.hidden=false;
  state.open=true;
  input.setAttribute("aria-expanded","true");
  if (state.active>=0) input.setAttribute("aria-activedescendant",input.id+"Option"+state.active);
  else if (input.removeAttribute) input.removeAttribute("aria-activedescendant");
  state.box.querySelectorAll("[data-name-option]").forEach(btn=>{
    btn.addEventListener("pointerdown",ev=>ev.preventDefault());
    btn.addEventListener("click",ev=>{
      ev.preventDefault(); ev.stopPropagation();
      chooseNamePicker(input,Number(btn.dataset.nameOption));
    });
  });
}
function chooseNamePicker(input,index){
  const state=namePickers.get(input.id);
  const item=state && state.items[index];
  if (!item) return false;
  input.value=item.name;
  closeNamePicker(input);
  if (input.focus) input.focus();
  return true;
}
function moveNamePicker(input,delta){
  const state=namePickers.get(input.id);
  if (!state) return;
  if (!state.open){ renderNamePicker(input); }
  if (!state.items.length) return;
  state.active=state.active<0
    ? (delta>0?0:state.items.length-1)
    : (state.active+delta+state.items.length)%state.items.length;
  renderNamePicker(input);
  const active=state.box.querySelector(".nameOption.isActive");
  if (active && active.scrollIntoView) active.scrollIntoView({block:"nearest"});
}
function setupNamePicker(inputId,boxId){
  const input=$(inputId), box=$(boxId);
  if (!input || !box || namePickers.has(inputId)) return;
  const state={input,box,open:false,active:-1,items:[]};
  namePickers.set(inputId,state);
  input.addEventListener("focus",()=>{ closeAllNamePickers(inputId); renderNamePicker(input); });
  input.addEventListener("click",()=>{ closeAllNamePickers(inputId); renderNamePicker(input); });
  input.addEventListener("input",()=>{ state.active=-1; renderNamePicker(input); });
  input.addEventListener("keydown",ev=>{
    if (ev.key==="ArrowDown"){ ev.preventDefault(); moveNamePicker(input,1); }
    else if (ev.key==="ArrowUp"){ ev.preventDefault(); moveNamePicker(input,-1); }
    else if (ev.key==="Enter" && state.open && state.active>=0){
      ev.preventDefault(); chooseNamePicker(input,state.active);
    }
    else if (ev.key==="Escape" && state.open){ ev.preventDefault(); closeNamePicker(input); }
    else if (ev.key==="Tab") closeNamePicker(input);
  });
}
setupNamePicker("fName","fNameOptions");
setupNamePicker("impName","impNameOptions");
setupNamePicker("planName","planNameOptions");
document.addEventListener("click",ev=>{
  const inside=ev.target.closest && ev.target.closest(".namePicker");
  if (!inside) closeAllNamePickers();
});
function refreshOpenNamePickers(){
  for (const state of namePickers.values()) if (state.open) renderNamePicker(state.input);
}
function personColorOwners(){
  const byKey=new Map();
  const add=(name,color)=>{
    const clean=L.cleanPersonName(name), key=L.normName(clean);
    if (!clean || !color) return;
    byKey.set(key,{name:clean,color:L.normalizeColor(color)});
  };
  add("Boris",L.BORIS_COLOR);
  for (const p of registeredPersons) add(p.name,p.color);
  for (const p of currentRegisterList) add(p.name,L.colorFor(p.name,customColors));
  try{
    for (const e of JSON.parse(localStorage.getItem("wp_entries")||"[]")) add(e.name,e.color);
  }catch{}
  for (const [key,color] of Object.entries(customColors)){
    const known=byKey.get(L.normName(key));
    add(known ? known.name : key,color);
  }
  return [...byKey.values()];
}
async function changePersonColor(name,color,opts={}){
  const clean=L.cleanPersonName(name), key=L.normName(clean);
  const check=L.colorChangeCheck(personColorOwners(),clean,color);
  if (!check.ok){
    if (opts.alerts!==false){
      if (check.reason==="reserved") alert(t("blackReserved"));
      else if (check.reason==="boris") alert(t("colorBorisFixed"));
      else if (check.reason==="taken") alert(t("colorTaken",{owner:check.owner}));
      else alert(t("colorTaken",{owner:check.owner||clean}));
    }
    return {...check,ok:false,color:L.colorFor(clean,customColors)};
  }
  if (L.normalizeColor(L.colorFor(clean,customColors))===check.color)
    return {ok:true,color:check.color,unchanged:true};
  customColors[key]=check.color;
  registeredPersons=L.registerPersonName(registeredPersons,clean,check.color);
  hiddenPersons.delete(key);
  markColorChosen(clean);
  savePersonRegister();
  logAudit("color",clean,"",check.color,clean);
  openPersonMenu="";
  render();
  if (window.Planen && window.Planen.applyPersonColor)
    window.Planen.applyPersonColor(clean,check.color);
  else if (window.Planen) window.Planen.render();
  let serverOk=true;
  if (shared){
    try{ await rpc("set_color",{p_code:groupCode(),p_name:clean,p_color:check.color}); serverPersons.add(key); }
    catch{ serverOk=false; }
  }
  if (opts.alerts!==false) alert(serverOk ? t("colorChanged",{name:clean}) : t("colorSavedDevice"));
  return {ok:true,color:check.color,serverOk};
}
async function restoreDeletedPerson(snapshot){
  const {clean,key,person,color,wasHidden,wasChosen}=snapshot;
  if (person) registeredPersons=L.registerPersonName(registeredPersons,clean,color||person.color);
  else if (color) registeredPersons=L.registerPersonName(registeredPersons,clean,color);
  if (color) customColors[key]=color; else delete customColors[key];
  if (wasHidden) hiddenPersons.add(key); else hiddenPersons.delete(key);
  const chosen=chosenColors();
  if (wasChosen) chosen[key]=true; else delete chosen[key];
  try{ localStorage.setItem("stundenliste_color_chosen",JSON.stringify(chosen)); }catch{}
  savePersonRegister(); render();
  if (window.Planen) window.Planen.render();
  if (shared && color){
    await rpc("set_color",{p_code:groupCode(),p_name:clean,p_color:color});
    serverPersons.add(key);
  }
}
async function deletePersonName(name,alreadyConfirmed=false){
  const clean=L.cleanPersonName(name), key=L.normName(clean);
  if (!clean) return false;
  const entryCount=entries.filter(e=>(e.kind||"ist")==="ist" && L.normName(e.name)===key).length;
  const question=entryCount ? t("personDeleteWithEntries",{name:clean,n:entryCount}) : t("personDeleteConfirm",{name:clean});
  if (!alreadyConfirmed && !confirm(question)) return false;
  const snapshot={
    clean,key,
    person:registeredPersons.find(p=>L.normName(p.name)===key) || null,
    color:customColors[key] || null,
    wasHidden:hiddenPersons.has(key),
    wasChosen:!!chosenColors()[key]
  };
  registeredPersons=registeredPersons.filter(p=>L.normName(p.name)!==key);
  delete customColors[key];
  hiddenPersons.add(key);
  openPersonMenu="";
  savePersonRegister();
  const showUndo=()=>showUndoToast(t("personDeleteUndo",{name:clean}),
    {onUndo:()=>restoreDeletedPerson(snapshot)},{personRegister:true});
  if (!shared){ render(); if (window.Planen) window.Planen.render(); showUndo(); return true; }
  try{
    await rpc("delete_person",{p_code:groupCode(),p_name:clean});
    serverPersons.delete(key);
    hiddenPersons.delete(key);
    savePersonRegister();
    render(); if (window.Planen) window.Planen.render();
    showUndo();
    return true;
  }catch(err){
    render(); if (window.Planen) window.Planen.render();
    showUndo();
    alert(t("personDeleteSqlNeeded",{name:clean,msg:err.message}));
    return false;
  }
}
function showDeletePersonConfirm(name){
  const clean=L.cleanPersonName(name), key=L.normName(clean);
  const entryCount=entries.filter(e=>(e.kind||"ist")==="ist" && L.normName(e.name)===key).length;
  const text=entryCount ? t("personDeleteWithEntries",{name:clean,n:entryCount}) : t("personDeleteConfirm",{name:clean});
  showInfoModal(`<h2>${esc(t("deleteName"))}</h2><p>${esc(text)}</p>
    <div class="row wrap">
      <button type="button" data-close-info>${esc(t("cancel"))}</button>
      <button type="button" class="dangerBtn" id="deletePersonYes">${esc(t("deleteName"))}</button>
    </div>`);
  $("deletePersonYes").onclick=async()=>{ closeInfoModal(); await deletePersonName(clean,true); };
}
function openColorPalette(name){
  const clean=L.cleanPersonName(name);
  const owners=personColorOwners();
  const own=L.normalizeColor(L.colorFor(clean,customColors));
  const palette=[...new Set([...L.PALETTE,L.BORIS_COLOR])];
  $("colorPalette").innerHTML = `<div class="card colorPaletteCard"><strong>${esc(t("colorFor",{name:clean}))}</strong>
    <p class="hint">${esc(t("colorFreeHint"))}</p><div class="row wrap colorSwatches">` +
    palette.map(c=>{
      const check=L.colorChangeCheck(owners,clean,c);
      const taken=!check.ok && own!==L.normalizeColor(c);
      const label=taken ? t("colorTaken",{owner:check.owner||""}) : c;
      return `<button type="button" data-swatch="${c}" ${taken?"disabled":""}
        class="colorSwatch${taken?" isTaken":""}${own===L.normalizeColor(c)?" isOwn":""}"
        style="background:${c}" aria-label="${esc(label)}" title="${esc(label)}">${taken?"✕":""}</button>`;
    }).join("") +
    `</div><label>${esc(t("ownColor"))} <input type="color" id="customColorPick" value="${own}"></label>
    <p class="hint">${esc(t("blackReservedHint"))}</p>
    <button type="button" id="colorPaletteClose">${esc(t("close"))}</button></div>`;
  $("colorPalette").scrollIntoView({behavior:"smooth",block:"center"});
  const save=async color=>{
    const res=await changePersonColor(clean,color);
    if (res.ok) $("colorPalette").innerHTML="";
    else openColorPalette(clean);
  };
  $("colorPalette").querySelectorAll("[data-swatch]").forEach(sw=>sw.onclick=()=>save(sw.dataset.swatch));
  $("customColorPick").onchange=e=>save(e.target.value);
  $("colorPaletteClose").onclick=()=>{ $("colorPalette").innerHTML=""; };
}
function openPersonRegister(){
  const el=$("legend");
  if (el) el.scrollIntoView({behavior:"smooth",block:"center"});
}
async function load(){
  const r = L.overviewRange(month);
  // Offene Schichten der nächsten Wochen mitladen (2.2.0), auch
  // wenn sie im Folgemonat liegen; Übersicht filtert wie bisher.
  const openUntil=L.fmtDate(L.parseDate(today())+62*86400000);
  const loadEnd=r.loadEnd>openUntil?r.loadEnd:openUntil;
  if (shared){
    const rows = await rpc("list_entries",{p_code:groupCode(),p_from:r.loadStart,p_to:loadEnd});
    entries = (rows||[]).map(fromDb);
    try{ const cols = await rpc("list_colors",{p_code:groupCode()})||[];
      for (const c of cols){
        const clean=L.cleanPersonName(c.name), key=L.normName(clean);
        if (!clean) continue;
        customColors[key]=c.color;
        serverPersons.add(key);
        if (!hiddenPersons.has(key))
          registeredPersons=L.registerPersonName(registeredPersons,clean,c.color);
      }
      savePersonRegister();
    }catch{}
  } else {
    entries = localAll().filter(e => e.date >= r.loadStart && e.date < loadEnd);
  }
  persist._seen=new Set(entries.map(e=>e.id));
  for (const name of [...new Set(entries.filter(e=>(e.kind||"ist")==="ist" && !e.demo).map(e=>e.name))])
    await registerPerson(name);
  render();
  if (window.Planen) window.Planen.render();
  if (typeof adminCode !== "undefined" && adminCode) renderPlanAdmin();
}
// Änderungs-Verlauf (2.4.0): als kind="audit" in bestehender
// entries-Struktur, kein neues SQL. Name selbst eingetragen.
let auditSuppress=0;
function auditWho(){
  return (($("planName")&&$("planName").value.trim())||($("fName")&&$("fName").value.trim())
    ||localStorage.getItem("stundenliste_name")||"—");
}
async function logAudit(action,target,oldVal,newVal,who){
  if(auditSuppress>0) return;
  const now=new Date();
  const entry={id:uid(),name:who||auditWho(),date:today(),start:"00:00",end:"00:01",
    note:JSON.stringify({a:action,target:target||"",old:oldVal||"",new:newVal||"",ts:now.toISOString()}),
    demo:false,kind:"audit",createdAt:now.toISOString(),updatedAt:now.toISOString()};
  try{
    if(shared) await rpc("upsert_entry",{p_code:groupCode(),p_id:entry.id,p_name:entry.name,
      p_date:entry.date,p_start:entry.start,p_end:entry.end,p_note:entry.note,p_demo:false,p_kind:"audit"});
    else { const all=localAll(); all.push(entry); localSave(all); }
    entries.push(entry); renderAudit();
  }catch{}
}
function firstDateLabel(chosen,deletions){
  const d=(chosen[0]||deletions[0]||{}).date; return d?fmtShortDay(d):"";
}
function auditEntries(){
  const src=shared?entries:localAll();
  return src.filter(e=>e.kind==="audit").map(e=>{
    let d={}; try{d=JSON.parse(e.note||"{}");}catch{}
    return {who:e.name,...d};
  }).sort((a,b)=>(b.ts||"").localeCompare(a.ts||"")).slice(0,60);
}
function renderAudit(){
  const el=$("auditList"); if(!el) return;
  const list=auditEntries();
  el.innerHTML=list.length?list.map(a=>{
    const when=a.ts?new Date(a.ts).toLocaleString(locale(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
    const change=a.old&&a.new?` ${esc(a.old)} → ${esc(a.new)}`:"";
    return `<div class="auditRow"><strong>${esc(a.who)}</strong> ${esc(t("audit_"+(a.a||"changed")))}
      ${esc(a.target||"")}${change} <span class="hint">${esc(when)}</span></div>`;
  }).join(""):`<p class="empty">${esc(t("auditEmpty"))}</p>`;
}
async function persist(entry){
  if (shared){
    const args={p_code:groupCode(),p_id:entry.id,p_name:entry.name,p_date:entry.date,p_start:entry.start,p_end:entry.end,p_note:entry.note,p_demo:entry.demo};
    try{ await rpc("upsert_entry",{...args,p_kind:entry.kind||"ist"}); }
    catch(err){ if ((entry.kind||"ist")==="plan") throw new Error(t("planImportNotSetup")); await rpc("upsert_entry",args); }
  } else {
    const all = localAll(); const i = all.findIndex(e=>e.id===entry.id);
    if (i>=0) all[i]=entry; else all.push(entry); localSave(all);
  }
  await registerEntryPerson(entry);
  if(entry.kind!=="audit"&&auditSuppress===0){
    const isNew=!persist._seen.has(entry.id); persist._seen.add(entry.id);
    logAudit(isNew?"created":"changed",
      `${entry.name} ${fmtShortDay(entry.date)}`, "", entry.start+"–"+entry.end);
  }
}
persist._seen=new Set();
async function removeEntry(id){
  const gone=(shared?entries:localAll()).find(e=>e.id===id);
  if (shared) await rpc("delete_entry",{p_code:groupCode(),p_id:id});
  else localSave(localAll().filter(e=>e.id!==id));
  if(gone&&gone.kind!=="audit") logAudit("deleted",
    `${gone.name} ${fmtShortDay(gone.date)}`, gone.start+"–"+gone.end, "");
}
async function removeDemo(){
  if (shared) await rpc("delete_demo",{p_code:groupCode()});
  else localSave(localAll().filter(e=>!e.demo));
}
function demoEntries(){
  const d = n => month + "-" + String(n).padStart(2,"0");
  const now = new Date().toISOString();
  return [
    {id:uid(),name:"Alex (Demo)",date:d(3),start:"14:30",end:"18:00",note:t("demo"),demo:true,createdAt:now,updatedAt:now},
    {id:uid(),name:"Sam (Demo)",date:d(3),start:"15:00",end:"18:00",note:t("demoCollision"),demo:true,createdAt:now,updatedAt:now},
    {id:uid(),name:"Kim (Demo)",date:d(3),start:"22:00",end:"06:00",note:t("demoNight"),demo:true,createdAt:now,updatedAt:now},
    {id:uid(),name:"Alex (Demo)",date:d(4),start:"06:00",end:"14:30",note:t("demo"),demo:true,createdAt:now,updatedAt:now}
  ];
}

// ---------- Anzeige ----------
const monthEntries = () => entries.filter(e => e.date.startsWith(month) && (e.kind||"ist")==="ist");
// Übersicht (1.14.1): Nur Fokus-Monat (zuerst/prominent) plus
// vorheriger Monat bis zum 20. – nie der Folgemonat.
const overview = () => L.overviewRange(month, today());
const overviewEntries = () => { const r=overview();
  return entries.filter(e => e.date>=r.start && e.date<r.end && (e.kind||"ist")==="ist"); };
const monthLabel = ym => { const [y,m]=ym.split("-").map(Number);
  return new Date(y,m-1,1).toLocaleDateString(locale(),{month:"long",year:"numeric"}); };
// Konkretes Datum für „bis … einsichtbar“, sprachlich formatiert.
const fmtShortDate = s => new Date(s+"T12:00:00").toLocaleDateString(locale(),
  {day:"2-digit",month:"2-digit",year:"numeric"});
const badIds = list => new Set([...L.conflictIds(list.filter(e=>(e.kind||"ist")==="ist")),
                                ...L.conflictIds(list.filter(e=>e.kind==="plan"))]);
function fmtDay(s){
  return new Date(s+"T12:00:00").toLocaleDateString(locale(),{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"});
}

function fmtShortDay(s){
  return new Date(s+"T12:00:00").toLocaleDateString(locale(),{weekday:"short",day:"2-digit",month:"2-digit",year:"numeric"});
}
function durationLabel(min){
  if (min < 60) return t("durationM",{m:min});
  const h=Math.floor(min/60), m=min%60;
  return m ? t("durationHM",{h,m}) : t("durationH",{h});
}
function shiftLabel(e){
  const iv=L.interval(e);
  return e.start+"–"+e.end+(iv.overnight?" "+t("plusOneDay"):"");
}
function noteChip(e){
  let note=L.openEntryNote ? L.openEntryNote(e) : e.note;
  if(note&&note.startsWith("__taken_open__")) note=note.slice(14).trim();
  return note ? `<span class="areaChip">📍 ${esc(note)}</span>` : "";
}
const OPEN_COLOR="#16a34a";
function shiftTypeLabel(e){
  return {frueh:"🌅 "+t("earlyShift"),spaet:"🌇 "+t("lateShift"),nacht:"🌙 "+t("nightShift")}[L.shiftType(e)];
}
function overlapLabel(pair){
  return pair.startDate===pair.endDate
    ? `${fmtShortDay(pair.startDate)} · ${clockRange(pair.startTime+"–"+pair.endTime)}`
    : `${fmtShortDay(pair.startDate)} ${clockRange(pair.startTime)} – ${fmtShortDay(pair.endDate)} ${clockRange(pair.endTime)}`;
}
const timelineScaleHTML = () => `<span class="timelineScale" aria-hidden="true"><i style="left:0%">00</i><i style="left:25%">06</i><i style="left:50%">12</i><i style="left:75%">18</i><i style="left:100%">24</i></span>`;
const pctStyle = geo => `left:${geo.leftPct.toFixed(4)}%;width:${geo.widthPct.toFixed(4)}%`;
// Minuten eines Tages als Uhrzeit; Tagesende bleibt 24:00 (nicht 00:00).
const fmtDayMin = m => String(Math.floor(m/60)).padStart(2,"0") + ":" + String(m%60).padStart(2,"0");
// LBH-Zeile: Lücke zwischen Team-Schichten, schwarz, exakt proportional.
// LBH = Lebenshilfe; der Auftraggeber füllt die Lücke mit deren
// Mitarbeitern. Kein Team-Eintrag, wird nirgends als Stunden gezählt.
function lbhRowHTML(gap, date){
  const range = fmtDayMin(gap.startMin)+"–"+fmtDayMin(gap.endMin);
  return `<div class="shiftRow lbhRow" style="--person:${L.LBH_COLOR}">
    <button type="button" class="shiftRowMain lbhRowMain" data-lbh-info
      aria-label="${esc(fmtDay(date))}: ${esc(t("lbhLegend"))}, ${esc(clockRange(range))}, ${esc(durationLabel(gap.durationMin))}">
      <span class="shiftRowText"><span class="dot" style="background:${L.LBH_COLOR}"></span><strong class="shiftRowName">${esc(t("lbhName"))}</strong></span>
      <span class="shiftRowTime">${range}</span>
    </button>
    <button type="button" class="shiftTrackBtn" data-lbh-info aria-label="${esc(t("lbhLegend"))}: ${esc(clockRange(range))}">
      <span class="shiftTrack" aria-hidden="true"><span class="shiftBar lbhBar" style="${pctStyle(gap)}"></span></span>
    </button>
  </div>`;
}
// Alle LBH-Lücken des gewählten Monats (Ist-Schichten inkl.
// Nachtschicht-Fortsetzung aus dem Vormonat als Abdeckung).
function monthLbhGaps(){
  const [yy,mm] = month.split("-").map(Number);
  const days = new Date(yy,mm,0).getDate();
  const dates = Array.from({length:days},(_,i)=>month+"-"+String(i+1).padStart(2,"0"));
  return L.lbhGapsForDates(entries.filter(e=>(e.kind||"ist")==="ist"), dates);
}
function showLbhInfo(){
  showInfoModal(`<h2>${esc(t("lbhExplainTitle"))}</h2><p>${t("lbhExplain")}</p>
    <button type="button" class="primary modalOk" data-close-info>${esc(t("understood"))}</button>`);
}
document.addEventListener("click",ev=>{
  if (ev.target.closest && ev.target.closest("[data-lbh-info]")) showLbhInfo();
});
function conflictTimeline(pair){
  const ia=L.interval(pair.a), ib=L.interval(pair.b);
  const firstDay=Math.floor(pair.start/1440), lastDay=Math.floor((pair.end-1)/1440);
  const days=[];
  for (let day=firstDay; day<=lastDay; day++){
    const date=L.fmtDate(day*86400000);
    const row=(e,iv)=>{
      const geo=L.intervalDayGeometry(iv,date);
      const overlap=L.intervalDayGeometry(pair,date);
      return `<div class="timelineRow">
        <div class="timelineName"><span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span><span>${esc(e.name)}</span><small>${shiftLabel(e)}</small></div>
        <div class="timelineTrack" aria-hidden="true">
          ${geo?`<span class="timelineShift" style="${pctStyle(geo)};background:${L.colorFor(e.name,customColors)}"></span>`:""}
          ${overlap?`<span class="timelineOverlap" style="${pctStyle(overlap)}"></span>`:""}
        </div>
      </div>`;
    };
    days.push(`<div class="conflictDayTimeline">
      <div class="timelineScaleRow"><span></span>${timelineScaleHTML()}</div>
      ${row(pair.a,ia)}${row(pair.b,ib)}
      <div class="timelineAxis"><span>${esc(fmtShortDay(date))}</span><strong>🔴 ${pair.startTime}–${pair.endTime}</strong><span>${durationLabel(pair.durationMin)}</span></div>
    </div>`);
  }
  return `<div class="conflictTimeline" role="img" aria-label="${esc(t("timelineAria",{label:overlapLabel(pair),dur:durationLabel(pair.durationMin)}))}">${days.join("")}</div>`;
}
function conflictCard(pair, opts={}){
  const type=pair.samePerson ? t("samePerson") : t("twoPersons");
  const plan=pair.a.kind==="plan" || pair.b.kind==="plan";
  const entryLine=e=>`<div class="conflictPerson">
      <span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span>
      <span><strong>${esc(e.name)}</strong>${e.kind==="plan"?' <span class="badge plan">${esc(t("planBadge"))}</span>':""}<br>
      <span class="conflictShift">${esc(fmtShortDay(e.date))} · ${clockRange(shiftLabel(e))}</span> ${noteChip(e)}</span>
    </div>`;
  const focusIds=[pair.a.id,pair.b.id].filter(Boolean).join(",");
  return `<article class="conflictCard">
    <div class="conflictHead"><span class="conflictIcon" aria-hidden="true">⚠️</span><div>
      <strong>${esc(t("overlap",{label:overlapLabel(pair)}))}</strong>
      <div class="conflictSub">${esc(type)} · <strong>${esc(t("doubleBooked",{dur:durationLabel(pair.durationMin)}))}</strong>${plan?" · "+esc(t("inBossPlan")):""}</div>
    </div></div>
    <div class="conflictPeople">${entryLine(pair.a)}<div class="conflictVs" aria-hidden="true">×</div>${entryLine(pair.b)}</div>
    ${conflictTimeline(pair)}
    ${opts.focus!==false && focusIds ? `<button type="button" class="conflictJump" data-focus-ids="${esc(focusIds)}">${esc(t("jumpEntries"))}</button>` : ""}
  </article>`;
}
const conflictPairByKey = new Map();
function conflictKey(pair){ return [pair.a.id,pair.b.id,pair.start].join("|"); }
function registerConflict(pair){ const key=conflictKey(pair); conflictPairByKey.set(key,pair); return key; }
function conflictMini(pair,currentId){
  const other=pair.a.id===currentId ? pair.b : pair.a;
  return `<button type="button" class="entryConflict" data-open-conflict="${esc(registerConflict(pair))}">
    <span>🔴 <strong>${clockRange(pair.startTime+"–"+pair.endTime)}</strong> (${durationLabel(pair.durationMin)}) ${esc(t("conflictWith",{name:other.name}))} · ${shiftLabel(other)}</span>
    <span aria-hidden="true">›</span></button>`;
}
function conflictCompact(pair){
  return `<button type="button" class="conflictCompact" data-open-conflict="${esc(registerConflict(pair))}">
    <span class="conflictCompactIcon" aria-hidden="true">⚠️</span>
    <span class="conflictCompactMain"><strong>${esc(fmtShortDay(pair.startDate))} · ${clockRange(pair.startTime+"–"+pair.endTime)}</strong>
    <small>${esc(pair.a.name)} × ${esc(pair.b.name)} · ${esc(t("doubleBooked",{dur:durationLabel(pair.durationMin)}))}</small></span>
    <span aria-hidden="true">›</span></button>`;
}
function focusEntries(ids){
  const list=String(ids||"").split(",").filter(Boolean);
  if (!list.length) return;
  const findAll=id=>[...document.querySelectorAll(`[data-entry-segment="${CSS.escape(String(id))}"]`)];
  if (!list.some(id=>findAll(id).length)){
    $("search").value=""; $("personFilter").value=""; render();
  }
  const els=list.flatMap(findAll);
  if (!els.length) return;
  els[0].scrollIntoView({behavior:"smooth",block:"center"});
  els.forEach(el=>{ el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); });
  setTimeout(()=>els.forEach(el=>el.classList.remove("flash")),2600);
}
document.addEventListener("click",ev=>{
  const open=ev.target.closest && ev.target.closest("[data-open-conflict]");
  if (open){
    const pair=conflictPairByKey.get(open.dataset.openConflict);
    if (pair) showInfoModal(`<h2>${esc(t("collisionExplained"))}</h2>${conflictCard(pair)}<button type="button" class="primary modalOk" data-close-info>${esc(t("understood"))}</button>`);
    return;
  }
  const btn=ev.target.closest && ev.target.closest("[data-focus-ids]");
  if (btn){ closeInfoModal(); focusEntries(btn.dataset.focusIds); }
});

function render(){
  renderOpenShifts(); renderAudit();
  const ov = overview();
  $("monthTitle").textContent = monthLabel(ov.focus);
  const hintEl=$("overviewHint");
  if (hintEl){
    let hint = t("overviewHint",{focus:monthLabel(ov.focus)});
    if (ov.prevShown) hint += t("overviewHintPrev",{prev:monthLabel(ov.prev),date:fmtShortDate(ov.prevVisibleUntil)});
    else if (!ov.prevBeforeStart) hint += t("overviewHintPrevHidden",{prev:monthLabel(ov.prev)});
    hintEl.textContent = hint;
  }
  const all = overviewEntries();
  const focusAll = monthEntries();
  const periodLabel = ov.prevShown ? monthLabel(ov.prev)+" – "+monthLabel(ov.focus) : monthLabel(ov.focus);
  const bad = badIds(entries);
  // Register-Zahlen zählen nur den Fokus-Monat (1.14.2), Namen
  // bleiben aus dem gezeigten Zeitraum erhalten.
  const registerList = personRegisterList(all, focusAll);
  currentRegisterList = registerList;
  const persons = registerList.map(p=>p.name);
  const pf = $("personFilter"), cur = pf.value;
  pf.innerHTML = `<option value="">${esc(t("allPersons"))}</option>` + persons.map(p=>`<option ${p===cur?"selected":""}>${esc(p)}</option>`).join("");
  $("legend").innerHTML = `<span class="personRegisterTitle">${esc(t("personRegisterTitle"))}</span>` +
    `<span class="personRegisterPeriod">${esc(t("personRegisterPeriod",{month:monthLabel(ov.focus)}))}</span>` +
    registerList.map(p=>{
      const key=L.normName(p.name), open=openPersonMenu===key;
      return `<span class="chip personChip ${p.shifts?"":"personZero"}">
        <span class="dot" style="background:${L.colorFor(p.name,customColors)}"></span>
        <strong>${esc(p.name)}</strong>
        <small>${esc(p.shifts?tp("shiftCountInMonth",p.shifts,{month:monthLabel(ov.focus)}):t("noEntriesInMonth",{month:monthLabel(ov.focus)}))}</small>
        <button type="button" class="personMenuBtn" data-person-menu="${esc(p.name)}"
          aria-haspopup="menu" aria-expanded="${open}"
          aria-label="${esc(t("personMenu",{name:p.name}))}" title="${esc(t("personMenu",{name:p.name}))}">⋯</button>
        ${open?`<span class="personMenu" role="menu" aria-label="${esc(t("personMenu",{name:p.name}))}">
          <button type="button" role="menuitem" data-color-btn="${esc(p.name)}">${esc(t("changeColor"))}</button>
          <button type="button" role="menuitem" class="deletePersonBtn" data-delete-person="${esc(p.name)}">${esc(t("deleteName"))}</button>
        </span>`:""}
      </span>`;
    }).join("") +
    `<span class="chip lbhChip"><span class="dot" style="background:${L.LBH_COLOR}"></span><strong>${esc(t("lbhLegend"))}</strong></span>
     <span class="personRegisterHint">${esc(t("personRegisterHint"))}</span>`;
  $("legend").querySelectorAll("[data-person-menu]").forEach(btn=>btn.onclick=ev=>{
    ev.stopPropagation();
    const key=L.normName(btn.dataset.personMenu);
    openPersonMenu=openPersonMenu===key ? "" : key;
    render();
  });
  $("legend").querySelectorAll("[data-delete-person]").forEach(btn=>btn.onclick=ev=>{
    ev.stopPropagation(); openPersonMenu=""; render(); showDeletePersonConfirm(btn.dataset.deletePerson);
  });
  $("legend").querySelectorAll("[data-color-btn]").forEach(btn=>btn.onclick=ev=>{
    ev.stopPropagation(); openPersonMenu=""; render(); openColorPalette(btn.dataset.colorBtn);
  });

  refreshOpenNamePickers();
  const inOverview = d => d>=ov.start && d<ov.end;
  const istPairs = L.conflictPairs(entries.filter(e=>(e.kind||"ist")==="ist"))
    .filter(pair=>inOverview(pair.a.date) || inOverview(pair.b.date) ||
      inOverview(pair.startDate) || inOverview(pair.endDate));
  const pairsByEntry = new Map();
  for (const pair of istPairs) for (const e of [pair.a,pair.b]){
    if (!pairsByEntry.has(e.id)) pairsByEntry.set(e.id,[]);
    pairsByEntry.get(e.id).push(pair);
  }
  $("conflicts").hidden = !istPairs.length;
  if (istPairs.length){
    const involved=[...new Set(istPairs.flatMap(pair=>[pair.a.name,pair.b.name]))]
      .sort((a,b)=>a.localeCompare(b,locale()));
    $("conflicts").innerHTML =
    `<div class="conflictsTitle"><strong>${esc(tp("collisionsPeriod",istPairs.length,{period:periodLabel}))}</strong>
     <span>${esc(t("collisionsMonthHint"))}</span></div>` +
    `<div class="correctBtnRow">` + involved.map(name=>
      `<button type="button" class="correctPersonBtn" data-correct-person="${esc(name)}">
        <span class="dot" style="background:${L.colorFor(name,customColors)}"></span>
        ${esc(t("correctEntriesOf",{name}))}</button>`).join("") + `</div>` +
    istPairs.map(pair=>conflictCompact(pair)).join("");
  }

  const q = $("search").value.trim().toLowerCase();
  const filtered = entries.filter(e => (e.kind||"ist")==="ist" &&
    (!pf.value || e.name===pf.value) && (!q || (e.name+" "+e.note).toLowerCase().includes(q)));
  const allDates = ov.dates; // chronologisch für Statistik/Abdeckung
  const displayDates = ov.displayMonths.flatMap(mm=>ov.monthDates[mm]);
  const segmentDates = new Set();
  for (const date of allDates)
    if (filtered.some(e=>L.daySegment(e,date))) segmentDates.add(date);
  const datesToShow = (!q && !pf.value) ? displayDates : displayDates.filter(d=>segmentDates.has(d));
  const typeName = {frueh:t("earlyShift"),spaet:t("lateShift"),nacht:t("nightShift")};
  let html = `<div class="timelineHead" aria-hidden="true"><span></span><span class="timelineScaleWrap">${timelineScaleHTML()}</span></div>`;
  let lastMonthShown = "";
  for (const date of datesToShow){
    if (date.slice(0,7) !== lastMonthShown){
      lastMonthShown = date.slice(0,7);
      const role = lastMonthShown===ov.focus ? "focus" : "prev";
      const badge = role==="focus" ? t("overviewFocusBadge")
        : t("overviewPrevBadge",{date:fmtShortDate(ov.prevVisibleUntil)});
      html += `<h3 class="monthSeparator monthSeparator-${role}" data-month="${lastMonthShown}" data-month-role="${role}"><span>${esc(monthLabel(lastMonthShown))}</span><span class="monthBadge">${esc(badge)}</span></h3>`;
    }
    const segments = filtered.map(e=>({e,seg:L.daySegment(e,date)})).filter(x=>x.seg)
      .sort((a,b)=>a.seg.startMin-b.seg.startMin || a.e.name.localeCompare(b.e.name,"de"));
    const starting = segments.filter(x=>x.e.date===date);
    const dayPairs = istPairs.filter(pair=>pair.startDate<=date && pair.endDate>=date &&
      segments.some(x=>x.e.id===pair.a.id || x.e.id===pair.b.id));
    const dObj = new Date(date+"T12:00:00");
    const dayNum = fmtNum(dObj.getDate(),0)+(lang==="de"?".":"");
    const monthShort = dObj.toLocaleDateString(locale(),{month:"short"}).replace(".","");
    const weekday = dObj.toLocaleDateString(locale(),{weekday:"short"}).replace(".","");
    // Jede Schicht ist eine eigene ruhige Zeile: Name + normale Uhrzeiten
    // als Text, darunter nur ein dünner Farbbalken ohne Text/Emoji.
    // So wird nichts abgeschnitten und nichts verdeckt sich.
    const lbh = L.lbhGaps(entries, date);
    const shiftRowsHTML = segments.map(({e,seg})=>{
      const geo=L.dayTimelineGeometry(seg.startMin,seg.endMin);
      const myPairs=(pairsByEntry.get(e.id)||[]).filter(pair=>{
        const base=L.parseDate(date)/60000;
        return Math.min(pair.end,base+seg.endMin)>Math.max(pair.start,base+seg.startMin);
      });
      const base=L.parseDate(date)/60000;
      const segDur=Math.max(1,seg.endMin-seg.startMin);
      const overlaps=myPairs.map(pair=>{
        const a=Math.max(pair.start,base+seg.startMin), b=Math.min(pair.end,base+seg.endMin);
        if (b<=a) return "";
        return `<span class="barOverlap" style="left:${(((a-base)-seg.startMin)/segDur*100).toFixed(4)}%;width:${((b-a)/segDur*100).toFixed(4)}%"></span>`;
      }).join("");
      const timeLabel = seg.continuesBefore
        ? esc(t("nightUntil",{end:e.end,start:e.start}))
        : `${e.start}–${e.end}${seg.continuesAfter?' <small>'+esc(t("plusOneDay"))+' ↦</small>':""}`;
      const plainTime = seg.continuesBefore ? t("plainUntil",{end:e.end,start:e.start}) : t("plainRange",{start:e.start,end:e.end})+(seg.continuesAfter?", "+t("nextDay"):"");
      const conflictAttr = myPairs.length ? ` data-open-conflict="${esc(registerConflict(myPairs[0]))}"` : "";
      return {startMin:seg.startMin, html:`<div class="shiftRow ${myPairs.length?"hasConflict":""}" data-entry-segment="${esc(e.id)}" style="--person:${L.colorFor(e.name,customColors)}">
        <button type="button" class="shiftRowMain" data-entry-detail="${esc(e.id)}"
          aria-label="${esc(fmtDay(date))}: ${esc(e.name)}, ${esc(plainTime)}, ${typeName[L.shiftType(e)]}${myPairs.length?", "+t("withCollision"):""}. ${t("detailsShow")}">
          <span class="shiftRowText"><span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span><strong class="shiftRowName">${esc(e.name)}</strong>${myPairs.length?' <span class="barWarn" aria-hidden="true">⚠️</span>':""}</span>
          <span class="shiftRowTime">${timeLabel}</span>
        </button>
        <button type="button" class="shiftTrackBtn" ${myPairs.length?conflictAttr:`data-entry-detail="${esc(e.id)}"`}
          aria-label="${myPairs.length?t("collisionExplain"):t("detailsShow")}: ${esc(e.name)}, ${esc(plainTime)}">
          <span class="shiftTrack" aria-hidden="true"><span class="shiftBar ${myPairs.length?"hasConflict":""} ${seg.continuesAfter?"contAfter":""} ${seg.continuesBefore?"contBefore":""}" style="${pctStyle(geo)}">${overlaps}</span></span>
        </button>
      </div>`};
    });
    const rowsHTML = [...shiftRowsHTML,
      ...lbh.map(gap=>({startMin:gap.startMin, html:lbhRowHTML(gap, date)}))]
      .sort((a,b)=>a.startMin-b.startMin).map(x=>x.html).join("");
    html += `<section class="dayTimeline ${date.slice(0,7)===ov.focus?"monthFocusDay":"monthSideDay"} ${dayPairs.length?"hasConflict":""} ${segments.length?"":"isEmpty"}" data-day="${date}">
      <div class="dateRail" aria-label="${esc(fmtDay(date))}"><strong>${esc(dayNum)}</strong><small>${esc(monthShort)} · ${esc(weekday)}</small></div>
      <div class="dayContent">
        <div class="dayTimelineMeta">${segments.length?esc(starting.length?tp("shiftsDay",starting.length):t("continuationOnlyShort")):esc(t("free"))}
          ${dayPairs.length?`<button type="button" class="dayConflictBtn" data-open-conflict="${esc(registerConflict(dayPairs[0]))}">${esc(tp("collisionCount",dayPairs.length))}</button>`:""}</div>
        ${segments.length?`<div class="shiftRows">${rowsHTML}</div>`:""}
      </div>
    </section>`;
  }
  $("list").innerHTML = datesToShow.length ? html : `<p class="empty">${esc(t("noEntriesFound"))}</p>`;


  // Öffentliche Statistik ohne persönliche Stunden (1.10.0):
  // Abdeckung der Tage mit Team-Einsatz (Team/LBH/übrige Zeit als
  // exakte Anteile der 24-Stunden-Tage), eingesetzte Personen,
  // offene Kollisionen, längste Abdeckung am Stück.
  const cov = L.coverageStats(entries, allDates);
  const covSeg = (cls,pct,label)=>pct>0?`<span class="coverageSeg ${cls}" style="width:${pct.toFixed(4)}%" title="${esc(label)}"></span>`:"";
  $("summary").innerHTML = cov.activeDays ?
    `<p class="hint">${esc(t("coveragePeriod",{period:periodLabel}))}<br>${esc(t("coverageHint"))}</p>
     <div class="coverageBar" role="img" aria-label="${esc(t("coverageTitle"))}: ${esc(t("coverageTeam"))} ${fmtNum(cov.teamPct,1)} %, LBH ${fmtNum(cov.lbhPct,1)} %, ${esc(t("coverageRest"))} ${fmtNum(cov.restPct,1)} %">
       ${covSeg("coverageTeam",cov.teamPct,t("coverageTeam"))}${covSeg("coverageLbh",cov.lbhPct,"LBH")}${covSeg("coverageRest",cov.restPct,t("coverageRest"))}
     </div>
     <div class="coverageLegend">
       <span><span class="dot" style="background:#2563eb"></span>${esc(t("coverageTeam"))} <strong>${fmtNum(cov.teamPct,1)} %</strong></span>
       <span><span class="dot" style="background:#000000"></span>LBH <strong>${fmtNum(cov.lbhPct,1)} %</strong></span>
       <span><span class="dot" style="background:#cbd5e1"></span>${esc(t("coverageRest"))} <strong>${fmtNum(cov.restPct,1)} %</strong></span>
     </div>
     <div class="coverageFacts">
       <span>🗓️ ${esc(tp("coverageActiveDays",cov.activeDays))}</span>
       <span>👥 ${esc(tp("coveragePersons",cov.persons))}</span>
       <span>${istPairs.length?"⚠️":"✅"} ${esc(tp("coverageCollisions",istPairs.length))}</span>
       <span>🧩 ${esc(t("coverageLongest",{duration:durationLabel(cov.longestMin)}))}</span>
     </div>
     <p class="hint">${esc(t("privacyNote"))}</p>`
    : `<p class="empty">${esc(t("noData"))}</p><p class="hint">${esc(t("privacyNote"))}</p>`;

  if (typeof adminCode !== "undefined" && adminCode){
  // Stunden-Auswertung nur im Master-Bereich (Datenschutz 1.10.0):
  // Ohne Master-Code wird sie gar nicht erst ins DOM geschrieben.
  // Nachtschichten zählen genau einmal am Starttag.
  const stats = L.summarizeEntries(focusAll);
  const byPerson = stats.byPerson, byDay = stats.byDay;
  const personStats = p => Object.values(byPerson).find(x=>L.normName(x.name)===L.normName(p));
  const maxNet = Math.max(0,...persons.map(p=>personStats(p) ? personStats(p).netMin : 0));
  const chartHTML = persons.map(p=>{
    const netMin=personStats(p) ? personStats(p).netMin : 0;
    const bar=L.proportionalBar(netMin,maxNet,stats.totals.netMin);
    return `<div class="netChartRow">
      <span class="netChartName"><span class="dot" style="background:${L.colorFor(p,customColors)}"></span><strong>${esc(p)}</strong></span>
      <span class="netChartTrack" aria-hidden="true"><span class="netChartBar" style="width:${bar.widthPct.toFixed(4)}%;background:${L.colorFor(p,customColors)}"></span></span>
      <span class="netChartValue">${esc(t("netHours",{hours:fmtHours(netMin)}))} · ${fmtNum(bar.sharePct,1)} %</span>
    </div>`;
  }).join("");
  $("masterSummary").innerHTML = persons.length ?
    `<p class="hint">${esc(t("summaryPeriod",{month:monthLabel(ov.focus)}))}<br>${esc(t("summaryHint"))}<br>${esc(t("lbhNotCounted"))}</p>
     <table><tr><th>${esc(t("person"))}</th><th>${esc(t("shifts"))}</th><th>${esc(t("gross"))}</th><th>${esc(t("break"))}</th><th>${esc(t("net"))}</th></tr>` +
    persons.map(p=>{const st=personStats(p)||{shifts:0,grossMin:0,breakMin:0,netMin:0};
      return `<tr class="${st.shifts?"":"personZeroRow"}"><td style="white-space:nowrap"><span class="dot" style="background:${L.colorFor(p,customColors)}"></span> <strong>${esc(p)}</strong>${st.shifts?"":` <small>${esc(t("noEntriesInMonth",{month:monthLabel(ov.focus)}))}</small>`} ${st.shifts?`<button type="button" data-info-person="${esc(p)}" title="${esc(t("infoTitle",{name:p}))}" aria-label="${esc(t("infoAria",{name:p}))}" style="width:26px;height:26px;min-height:26px;padding:0;border-radius:50%;font-size:14px;line-height:1;vertical-align:middle">ℹ️</button> <button type="button" class="summaryCorrectBtn" data-correct-person="${esc(p)}">${esc(t("correct"))}</button>`:""}</td><td>${st.shifts}</td><td>${fmtHours(st.grossMin)}</td><td>−${fmtHours(st.breakMin)}</td><td><strong>${esc(t("durationH",{h:fmtHours(st.netMin)}))}</strong></td></tr>`;}).join("") + `</table>
     <div class="netChart" role="img" aria-label="${esc(t("netChartTitle"))}">
       <strong>${esc(t("netChartTitle"))}</strong>
       ${chartHTML}
       <div class="netChartScale"><span></span><span>0 – ${esc(t("netChartScale",{hours:fmtHours(maxNet)}))}</span><span></span></div>
     </div>
     <div id="personInfo"></div>`
    : `<p class="empty">${esc(t("noData"))}</p>`;
  $("masterSummary").querySelectorAll("[data-info-person]").forEach(btn=>btn.onclick=()=>{
    const name=btn.dataset.infoPerson, box=$("personInfo");
    if (box.dataset.open===name){ box.innerHTML=""; box.dataset.open=""; return; }
    box.dataset.open=name;
    const rows=focusAll.filter(e=>L.normName(e.name)===L.normName(name)).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
      .map(e=>{const d=L.interval(e).durationMin;
        return `<tr><td>${esc(fmtDay(e.date))}</td><td>${e.start}–${e.end}</td><td>${esc(t("durationH",{h:fmtHours(d)}))}</td><td>${L.breakDeduction(d)?"−"+t("durationM",{m:L.breakDeduction(d)}):"–"}</td><td><strong>${esc(t("durationH",{h:fmtHours(L.netMinutes(d))}))}</strong></td></tr>`;}).join("");
    box.innerHTML=`<div class="card" style="margin:8px 0"><strong>${esc(t("recheck",{name}))}</strong>
      <table><tr><th>${esc(t("day"))}</th><th>${esc(t("time"))}</th><th>${esc(t("gross"))}</th><th>${esc(t("break"))}</th><th>${esc(t("net"))}</th></tr>${rows}
      <tr><td colspan="2"><strong>${esc(t("sum"))}</strong></td><td><strong>${esc(t("durationH",{h:fmtHours(personStats(name).grossMin)}))}</strong></td><td>−${fmtHours(personStats(name).breakMin)}</td><td><strong>${esc(t("durationH",{h:fmtHours(personStats(name).netMin)}))}</strong></td></tr></table></div>`;
  });
  $("daySummary").innerHTML = Object.keys(byDay).sort().map(d=>
    `<div class="daySummaryRow"><span>${esc(fmtShortDay(d))}</span><strong>${esc(t("netHours",{hours:fmtHours(byDay[d])}))}</strong></div>`).join("") || `<p class="empty">${esc(t("noData"))}</p>`;
  } else {
    $("masterSummary").innerHTML = "";
    $("daySummary").innerHTML = "";
  }

}

// ---------- Aktionen ----------
function resetForm(){
  editingId = null; pendingConfirm = "";
  $("entryForm").reset(); $("fDate").value = today();
  $("fName").value = localStorage.getItem("stundenliste_name") || "";
  refreshFormLabels();
  $("cancelEdit").hidden = true; $("formWarn").hidden = true;
}
$("entryForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const now = new Date().toISOString();
  const old = entries.find(e=>e.id===editingId);
  const entry = {id: editingId || uid(), name:$("fName").value.trim(), date:$("fDate").value,
    start:$("fStart").value, end:$("fEnd").value, note:$("fNote").value.trim(),
    demo: old ? old.demo : false, kind: old ? (old.kind||"ist") : "ist", createdAt: old ? old.createdAt : now, updatedAt: now};
  if (entry.start && entry.start===entry.end){
    alert(t("sameStartEnd"));
    $("fEnd").focus();
    return;
  }
  const conf = L.conflictsDetailedFor(entry,
    entries.filter(e=>(e.kind||"ist")===(entry.kind||"ist")));
  const dur = L.interval(entry).durationMin;
  const warnings = [];
  if (dur > 960) warnings.push(t("longShift16"));
  else if (dur > 720) warnings.push(t("longShift12"));
  const sig = JSON.stringify(entry);
  if ((conf.length || warnings.length) && pendingConfirm !== sig){
    pendingConfirm = sig;
    $("formWarn").hidden = false;
    $("formWarn").innerHTML =
      (conf.length ? `<strong>${esc(t("overlapWarnTitle"))}</strong>` +
        conf.map(pair=>conflictCard(pair)).join("") : "") +
      warnings.map(w=>`<p>${esc(w)}</p>`).join("") +
      `<p><strong>${esc(t("checkSaveAnyway"))}</strong></p>`;
    refreshFormLabels();
    $("formWarn").scrollIntoView({behavior:"smooth",block:"center"});
    return;
  }
  try{
    await persist(entry);
    localStorage.setItem("stundenliste_name", entry.name);
    month = entry.date.slice(0,7);
    resetForm(); await load();
  }catch(err){ alert(err.message); }
});
$("cancelEdit").onclick = resetForm;
$("list").addEventListener("click", async ev => {
  const detailBtn = ev.target.closest && ev.target.closest("[data-entry-detail]");
  if (detailBtn){ showEntryDetail(detailBtn.dataset.entryDetail); return; }
  const edit = ev.target.dataset.edit, del = ev.target.dataset.del;
  if (edit){
    const e = entries.find(x=>x.id===edit); if(!e) return;
    editingId = e.id; $("fName").value=e.name; $("fDate").value=e.date; $("fStart").value=e.start; $("fEnd").value=e.end; $("fNote").value=e.note;
    refreshFormLabels(); $("cancelEdit").hidden=false;
    setManualOpen(true, true);
  }
  if (del && confirm(t("deleteEntryConfirm"))){
    try{ await removeEntry(del); await load(); }catch(err){ alert(err.message); }
  }
});
function shiftMonth(n){
  const [y,m]=month.split("-").map(Number); const d=new Date(y,m-1+n,1);
  month = d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0"); load().catch(e=>alert(e.message));
}
$("prevMonth").onclick = ()=>shiftMonth(-1);
$("nextMonth").onclick = ()=>shiftMonth(1);
$("search").oninput = render; $("personFilter").onchange = render;
[["22:00","06:00"],["06:00","14:30"],["14:30","22:00"],["07:00","15:30"]].forEach(([s,e])=>{
  const b=document.createElement("button"); b.type="button"; b.textContent=`${s}–${e}`;
  b.onclick=()=>{$("fStart").value=s;$("fEnd").value=e;}; $("presets").appendChild(b);
});
function exportGuard(){
  if (typeof adminCode === "undefined" || !adminCode){ alert(t("masterOnlyExport")); return false; }
  const bad = badIds(entries);
  const n = monthEntries().filter(e=>bad.has(e.id)).length;
  return !n || confirm(t("exportCollisionConfirm",{n}));
}
$("exportCsv").onclick = () => {
  if (!exportGuard()) return;
  const rows = [[t("name"),t("date"),t("start"),t("end"),t("csvGross"),t("csvBreak"),t("csvNet"),t("noteArea")]];
  monthEntries().sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
    .forEach(e=>{const d=L.interval(e).durationMin;rows.push([e.name,e.date,e.start,e.end,fmtNum(d/60,4),L.breakDeduction(d),fmtNum(L.netMinutes(d)/60,4),e.note]);});
  // LBH-Lücken getrennt ausweisen, ohne Brutto/Pause/Netto-Werte,
  // damit sie in keiner Summe als Team-Stunden landen.
  for (const gap of monthLbhGaps())
    rows.push([t("lbhName"),gap.date,fmtDayMin(gap.startMin),fmtDayMin(gap.endMin),"","","",
      t("lbhExportNote",{hours:fmtHours(gap.durationMin)})]);
  const csv = "\ufeff" + rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(";")).join("\n");
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download="stundenliste-"+month+".csv"; a.click(); URL.revokeObjectURL(a.href);
};
$("copyText").onclick = async () => {
  if (!exportGuard()) return;
  const all = monthEntries().sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  let text = t("appTitle") + " " + monthLabel(month) + "\n", last="";
  const totals={};
  for (const e of all){
    if (e.date!==last){ text += "\n" + fmtDay(e.date) + "\n"; last=e.date; }
    const d=L.interval(e).durationMin;
    text += t("copyLineGross",{range:e.start+"–"+e.end,name:e.name,hours:fmtHours(d)}) + (L.breakDeduction(d)?t("copyLineBreak",{min:L.breakDeduction(d),hours:fmtHours(L.netMinutes(d))}):"") + ")\n";
    const totalKey=Object.keys(totals).find(n=>L.normName(n)===L.normName(e.name)) || e.name;
    totals[totalKey]=(totals[totalKey]||0)+L.netMinutes(d);
  }
  text += "\n" + t("sumsNet") + "\n" + Object.entries(totals).map(([n,m])=>`${n}: ${t("netHours",{hours:fmtHours(m)})}`).join("\n");
  const lbhGaps = monthLbhGaps();
  if (lbhGaps.length){
    text += "\n\n" + t("lbhCopyTitle");
    let lbhDay = "";
    for (const gap of lbhGaps){
      if (gap.date!==lbhDay){ text += "\n" + fmtDay(gap.date) + "\n"; lbhDay = gap.date; }
      text += `${fmtDayMin(gap.startMin)}–${fmtDayMin(gap.endMin)} LBH (${fmtHours(gap.durationMin)} Std.)\n`;
    }
  }
  try{ await navigator.clipboard.writeText(text); alert(t("copiedWhatsapp")); }
  catch{ prompt(t("copyTextPrompt"), text); }
};
$("printBtn").onclick = () => { if (exportGuard()) window.print(); };
$("loadDemo").onclick = async () => {
  if (!confirm(t("loadDemoConfirm"))) return;
  try{ for (const e of demoEntries()) await persist(e); await load(); }catch(err){ alert(err.message); }
};
$("deleteDemo").onclick = async () => {
  if (!confirm(t("deleteDemoConfirm"))) return;
  try{ await removeDemo(); await load(); }catch(err){ alert(err.message); }
};
$("saveCode").onclick = () => {
  const c = $("groupCode").value.trim(); if(!c) return;
  localStorage.setItem("stundenliste_code", c); start();
};

// ---------- Import mit Korrektur-Erkennung (1.6.0) ----------
// Korrigierten Stundenzettel hochladen: Die App erkennt selbst, was
// unverändert, korrigiert (alt vs. neu), neu oder im neuen Zettel
// fehlend ist. Nichts wird ohne Bestätigung gelöscht; fehlende
// Einträge sind standardmäßig NICHT zum Löschen ausgewählt.
let importCandidates = [];
let importMissing = [];
let importCheck = [];
let importErrors = [];
let importMissingName = [];
let importOpenShifts = [];
let importMissingOpen = [];
let importAssumedName = "";
let importKindSel = "ist";
let importImageUrl = "";
let importImageBoxes = [];
let importViewMode = "split";
let importChecked = new Set();
function clearImportImage(){
  if (importImageUrl) URL.revokeObjectURL(importImageUrl);
  importImageUrl=""; importImageBoxes=[]; importChecked=new Set(); importViewMode="split";
}
// Import gibt es an zwei Stellen (2.3.0): Stunden (Ist oder Chef-Plan)
// und Planen (nur Chef-Plan, großer Einstieg oben). importCtx sagt,
// welche Felder gerade benutzt werden; der Ablauf ist derselbe.
let importCtx = "hours";
const IMP_IDS = {
  hours:{text:"impText",year:"impYear",name:"impName",kind:"impKind",
    preview:"impPreview",doBtn:"impDoBtn",status:"impStatus",
    previewBtn:"impPreviewBtn",image:"impImage"},
  plan:{text:"planImpText",year:"planImpYear",name:null,kind:null,
    preview:"planImpPreview",doBtn:"planImpDoBtn",status:"planImpStatus",
    previewBtn:"planImpPreviewBtn",image:"planImpImage"}
};
const impEl = key => { const id=IMP_IDS[importCtx][key]; return id ? $(id) : null; };
impEl("year").value = new Date().getFullYear();
if ($("planImpYear")) $("planImpYear").value = new Date().getFullYear();
// Großer Chef-Plan-Knopf in Planen klappt den Block auf/zu.
if ($("planImpToggle")) $("planImpToggle").onclick = () => {
  const body=$("planImpBody"), open=body.hidden;
  body.hidden=!open;
  $("planImpToggle").setAttribute("aria-expanded",String(open));
};

function defaultImportSelection(){
  return {
    chosen:new Set(importCandidates.map((c,i)=>c.status==="unchanged"?null:i).filter(i=>i!==null)),
    missing:new Set()
  };
}
function importSelectionFromDom(){
  return {
    chosen:new Set([...impEl("preview").querySelectorAll("[data-imp]:checked")].map(cb=>+cb.dataset.imp)),
    missing:new Set([...impEl("preview").querySelectorAll("[data-imp-missing]:checked")].map(cb=>+cb.dataset.impMissing))
  };
}
// Kollisionen, die es nach dem Übernehmen der aktuellen Auswahl gäbe.
function importCollisionInfo(selection){
  const removedIds=new Set();
  selection.chosen.forEach(i=>{ const c=importCandidates[i];
    if (c && c.status==="corrected" && c.replaceId) removedIds.add(c.replaceId); });
  selection.missing.forEach(i=>{ if (importMissing[i]) removedIds.add(importMissing[i].id); });
  const base=importCheck.filter(e=>(e.kind||"ist")===importKindSel && !removedIds.has(e.id));
  const chosen=[...selection.chosen].sort((a,b)=>a-b)
    .map(i=>({...importCandidates[i],id:importCandidates[i].replaceId||importCandidates[i].id,_impIndex:i}));
  const all=[...base,...chosen];
  const byIndex=new Map(), seenPair=new Set(); let total=0;
  for (const c of chosen){
    for (const pair of L.conflictsDetailedFor(c,all)){
      const key=[pair.a.id,pair.b.id].sort().join("|")+"|"+pair.start;
      if (seenPair.has(key)) continue;
      seenPair.add(key); total++;
      if (!byIndex.has(c._impIndex)) byIndex.set(c._impIndex,[]);
      byIndex.get(c._impIndex).push(pair);
      if (pair.b._impIndex!==undefined && pair.b._impIndex!==c._impIndex){
        if (!byIndex.has(pair.b._impIndex)) byIndex.set(pair.b._impIndex,[]);
        byIndex.get(pair.b._impIndex).push(null); // nur Badge, Karte steht beim ersten Eintrag
      }
    }
  }
  return {byIndex,total};
}
function importImageHtml(){
  if (!importImageUrl) return "";
  const modes=[["split",t("imgModeSplit")],["list",t("imgModeList")],["big",t("imgModeBig")]];
  const toolbar=`<div class="imgModeBar" role="group" aria-label="${esc(t("imgCompareTitle"))}">`+
    modes.map(([mode,label])=>`<button type="button" data-img-mode="${mode}" class="${importViewMode===mode?"isActive":""}" aria-pressed="${importViewMode===mode}">${esc(label)}</button>`).join("")+
    `</div>`;
  if (importViewMode==="list")
    return `<div class="imgCompare">${toolbar}<p class="imgLocalNote">🔒 ${esc(t("imgLocalNote"))}</p></div>`;
  const boxes=importImageBoxes.map(b=>
    `<span class="imgOcrBox" style="left:${b.x0}%;top:${b.y0}%;width:${b.x1-b.x0}%;height:${b.y1-b.y0}%"></span>`).join("");
  return `<div class="imgCompare">
    <div class="imgSticky">
      <div class="imgCompareHead"><strong>${esc(t("imgCompareTitle"))}</strong>
      <span class="impProgress">${esc(t("imgProgress",{done:importChecked.size,total:importCandidates.length}))}</span></div>
      ${toolbar}
      <button type="button" class="imgThumbBtn" data-img-open aria-label="${esc(t("imgModeBig"))}">
        <span class="imgFrame"><img src="${importImageUrl}" alt="${esc(t("imgOriginalAlt"))}">${boxes}</span>
      </button>
      <p class="imgLocalNote">🔒 ${esc(t("imgLocalNote"))}</p>
    </div></div>`;
}
let imageViewerEl=null;
function openImageViewer(){
  if (!importImageUrl) return;
  closeImageViewer();
  const ov=document.createElement("div");
  imageViewerEl=ov;
  ov.id="imageViewer"; ov.className="imageViewer"; ov.setAttribute("role","dialog");
  ov.setAttribute("aria-modal","true"); ov.setAttribute("aria-label",t("imgCompareTitle"));
  ov.innerHTML=`<button type="button" class="imageViewerClose" data-img-close aria-label="${esc(t("close"))}">✖ ${esc(t("close"))}</button>
    <div class="imageViewerStage"><img src="${importImageUrl}" alt="${esc(t("imgOriginalAlt"))}" draggable="false"></div>
    <p class="imageViewerHint">${esc(t("imgZoomHint"))}</p>`;
  document.body.appendChild(ov);
  const img=ov.querySelector("img"), stage=ov.querySelector(".imageViewerStage");
  let scale=1, tx=0, ty=0;
  const apply=()=>{ img.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`; };
  const pointers=new Map(); let pinchDist=0, moved=0, downAt=0;
  stage.addEventListener("pointerdown",ev=>{
    stage.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    moved=0; downAt=Date.now();
    if (pointers.size===2){ const [a,b]=[...pointers.values()]; pinchDist=Math.hypot(a.x-b.x,a.y-b.y); }
  });
  stage.addEventListener("pointermove",ev=>{
    if (!pointers.has(ev.pointerId)) return;
    const prev=pointers.get(ev.pointerId);
    pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
    if (pointers.size===2){
      const [a,b]=[...pointers.values()];
      const dist=Math.hypot(a.x-b.x,a.y-b.y);
      if (pinchDist>0) scale=Math.min(5,Math.max(1,scale*dist/pinchDist));
      pinchDist=dist; moved+=10; apply(); return;
    }
    const dx=ev.clientX-prev.x, dy=ev.clientY-prev.y;
    moved+=Math.abs(dx)+Math.abs(dy);
    if (scale>1){ tx+=dx; ty+=dy; apply(); }
  });
  const endPointer=ev=>{
    const wasTap=pointers.size===1 && moved<8 && Date.now()-downAt<400;
    pointers.delete(ev.pointerId);
    if (wasTap){ scale=scale>1?1:2.5; if (scale===1){tx=0;ty=0;} apply(); }
  };
  stage.addEventListener("pointerup",endPointer);
  stage.addEventListener("pointercancel",endPointer);
  stage.addEventListener("wheel",ev=>{
    ev.preventDefault();
    scale=Math.min(5,Math.max(1,scale*(ev.deltaY<0?1.15:0.87)));
    if (scale===1){tx=0;ty=0;} apply();
  },{passive:false});
  ov.querySelector("[data-img-close]").onclick=closeImageViewer;
  apply();
}
function closeImageViewer(){ if (imageViewerEl) imageViewerEl.remove(); imageViewerEl=null; }
function askUncheckedEntries(){
  return new Promise(resolve=>{
    showInfoModal(`<h2>📷 ${esc(t("imgCompareTitle"))}</h2>
      <p>${esc(t("imgUncheckedWarn"))}</p>
      <p class="impProgress">${esc(t("imgProgress",{done:importChecked.size,total:importCandidates.length}))}</p>
      <div class="correctActions">
        <button type="button" class="primary" id="imgKeepCheckingBtn">${esc(t("imgKeepChecking"))}</button>
        <button type="button" id="imgConfirmAnywayBtn">${esc(t("imgConfirmAnyway"))}</button>
      </div>`);
    $("imgKeepCheckingBtn").onclick=()=>{ closeInfoModal(); resolve(false); };
    $("imgConfirmAnywayBtn").onclick=()=>{ closeInfoModal(); resolve(true); };
  });
}
function renderImportPreview(selection){
  selection=selection||defaultImportSelection();
  const counts={unchanged:0,corrected:0,new:0};
  importCandidates.forEach(c=>counts[c.status]++);
  const collisions=importCollisionInfo(selection);
  const head=c=>c.open
    ? `<span class="entryHead"><span class="dot" style="background:${OPEN_COLOR}"></span><strong>🟢 ${esc(t("openShift"))}</strong>${noteChip(c)}</span>
    <span class="impWhen">${esc(fmtShortDay(c.date))} · ${esc(shiftTypeLabel(c))}</span>`
    : `<span class="entryHead"><span class="dot" style="background:${L.colorFor(c.name,customColors)}"></span><strong>${esc(c.name)}</strong>${noteChip(c)}</span>
    <span class="impWhen">${esc(fmtShortDay(c.date))}</span>`;
  const candColor=c=>c.open?OPEN_COLOR:L.colorFor(c.name,customColors);
  const collisionHtml=i=>{
    const pairs=collisions.byIndex.get(i)||[];
    if (!pairs.length) return "";
    return `<span class="badge red">${esc(t("impCollisionAfter"))}</span>`+
      pairs.filter(Boolean).map(pair=>conflictCard(pair,{focus:false})).join("");
  };
  const checkedHtml=i=>importImageUrl?`<label class="impCheckedToggle"><input type="checkbox" data-imp-checked="${i}" ${importChecked.has(i)?"checked":""}> <span>✓ ${esc(t("imgChecked"))}</span></label>`:"";
  const itemHtml=(c,i)=>{
    const conf=(collisions.byIndex.get(i)||[]).length>0;
    if (c.status==="unchanged") return `<div class="impItem impUnchanged" style="--person:${candColor(c)}">
      <div class="impMain">${head(c)}
      <span class="impTime">${clockRange(shiftLabel(c))}</span>
      <span class="impNote">${esc(t("impUnchangedNote"))}</span></div>${checkedHtml(i)}</div>`;
    if (c.status==="corrected") return `<div class="impItem impCorrected ${conf?"conflict":""}" style="--person:${candColor(c)}">
      <label class="impRow"><input type="checkbox" class="impCheck" data-imp="${i}" ${selection.chosen.has(i)?"checked":""}>
      <span class="impMain">${head(c)}
      <span class="impChange"><span class="impOld">${esc(t("impOld",{range:c.oldStart+"–"+c.oldEnd}))}</span><span class="impArrow" aria-hidden="true">→</span><span class="impNew">${esc(t("impNew",{range:c.start+"–"+c.end}))}</span></span>
      <span class="impNote">${esc(t("impCorrectedNote"))}</span>
      ${collisionHtml(i)}</span></label>${checkedHtml(i)}</div>`;
    return `<div class="impItem impNew ${conf?"conflict":""}" style="--person:${candColor(c)}">
      <label class="impRow"><input type="checkbox" class="impCheck" data-imp="${i}" ${selection.chosen.has(i)?"checked":""}>
      <span class="impMain">${head(c)}
      <span class="impTime">${esc(clockRange(shiftLabel(c)))}</span>
      <span class="impNote">${esc(t("impNewNote"))}</span>
      ${c.nameMappedFrom?`<span class="impNote">${esc(t("impNameMapped",{from:c.nameMappedFrom,to:c.name}))}</span>`:""}
      ${c.nameWarn?`<span class="impWarn">${esc(t("impUnknownName"))}</span>`:""}
      ${c.nameWarn&&c.nameSuggestions&&c.nameSuggestions.length?c.nameSuggestions.map(n=>
        `<button type="button" class="primary" data-imp-suggest="${esc(c.name)}" data-imp-suggest-to="${esc(n)}">${esc(t("impNameSuggest",{name:n}))}</button>`).join(""):""}
      ${collisionHtml(i)}</span></label>${checkedHtml(i)}</div>`;
  };
  const group=(status,title,explain)=>{
    const items=importCandidates.map((c,i)=>[c,i]).filter(([c])=>c.status===status);
    if (!items.length) return "";
    return `<section class="impGroup impGroup-${status}"><h3>${title} (${items.length})</h3>
      <p class="impGroupExplain">${explain}</p>${items.map(([c,i])=>itemHtml(c,i)).join("")}</section>`;
  };
  const missingHtml=importMissing.length?`<section class="impGroup impGroup-missing">
    <h3>${esc(t("impGroupMissing"))} (${importMissing.length})</h3>
    <p class="impGroupExplain">${t("impGroupMissingExplain")}</p>
    ${importMissing.map((e,i)=>`<div class="impItem impMissing" style="--person:${L.colorFor(e.name,customColors)}">
      <label class="impRow"><input type="checkbox" class="impCheck impCheckDanger" data-imp-missing="${i}" ${selection.missing.has(i)?"checked":""}>
      <span class="impMain">${head(e)}
      <span class="impTime">${clockRange(shiftLabel(e))}</span>
      <span class="impNote">${esc(t("impDeleteOld"))}</span></span></label></div>`).join("")}
    </section>`:"";
  impEl("preview").innerHTML = (importCandidates.length||importMissing.length) ? `
    ${importImageHtml()}
    <div class="impSummary" role="status">
      <strong>${esc(t("impSummary",{u:counts.unchanged,c:counts.corrected,n:counts.new,m:importMissing.length}))}</strong>
      ${importImageUrl?`<span class="impProgress">📷 ${esc(t("imgProgress",{done:importChecked.size,total:importCandidates.length}))}</span>`:""}
      <span>${collisions.total?esc(tp("impSummaryCollisions",collisions.total)):esc(t("impSummaryNoCollisions"))}
      ${esc(t("impSummaryExplain"))}</span>
      ${importAssumedName?`<span class="impAssumedName">${esc(t("impNameAssumed",{name:importAssumedName}))}</span>`:""}
    </div>
    <div class="impToolbar">
      <button type="button" class="primary" data-imp-action="all">${esc(t("impAllCorrections"))}</button>
      <button type="button" data-imp-action="newOnly">${esc(t("impOnlyNew"))}</button>
      <button type="button" data-imp-action="cancel">${esc(t("cancel"))}</button>
    </div>
    ${group("corrected",t("impGroupCorrected"),t("impGroupCorrectedExplain"))}
    ${group("new",t("impGroupNew"),t("impGroupNewExplain"))}
    ${missingHtml}
    ${group("unchanged",t("impGroupUnchanged"),t("impGroupUnchangedExplain"))}
    ` : (importImageUrl?importImageHtml():"")+(importOpenShifts.length && !importMissingName.length && !importErrors.length
      ? `<p class="warn" role="alert">${esc(t("impOpenShifts",{list:importOpenShifts.join(" | ")}))}</p>`
      : importMissingName.length
      ? `<p class="warn" role="alert">${esc(t("impNameMissing"))}</p>`
      : `<p class="empty">${esc(t("impNoneRecognized"))}</p>`);
  if (importMissingName.length && (importCandidates.length||importMissing.length))
    impEl("preview").innerHTML += `<p class="warn" role="alert">${esc(t("impNameMissing"))}</p>`;
  if (importErrors.length)
    impEl("preview").innerHTML += `<p class="warn">${esc(t("impNotRecognized",{list:importErrors.join(" | ")}))}</p>`;
  if (importMissingOpen.length)
    impEl("preview").innerHTML += `<p class="warn">${esc(t("impMissingOpen",{list:importMissingOpen.map(e=>fmtShortDay(e.date)+" "+e.start+"–"+e.end).join(" | ")}))}</p>`;
  const nSelected=selection.chosen.size+selection.missing.size;
  impEl("doBtn").hidden=!(importCandidates.length||importMissing.length);
  impEl("doBtn").disabled=!nSelected;
  impEl("doBtn").textContent=nSelected?t("impDoSelected",{n:nSelected}):t("impNoneSelected");
  impEl("status").textContent=(importCandidates.length||importMissing.length)
    ? t("impStatusSummary",{summary:t("impSummary",{u:counts.unchanged,c:counts.corrected,n:counts.new,m:importMissing.length})})
    : (importMissingName.length ? t("impNameMissing") : "");
}
async function showImportPreview(){
  const year = +impEl("year").value || new Date().getFullYear();
  const fallbackName = (impEl("name")?impEl("name").value.trim():"") || (importCtx==="plan"&&$("planName")?$("planName").value.trim():"") || $("fName").value.trim() || localStorage.getItem("stundenliste_name") || "";
  const {entries:found, errors, missingName, openShifts, openEntries} = L.parseImport(impEl("text").value, year, fallbackName);
  importKindSel=impEl("kind")?impEl("kind").value:"plan";
  importErrors=errors;
  importMissingName=missingName||[];
  importOpenShifts=openShifts||[];
  importAssumedName=(found.find(e=>e.nameAssumed)||{}).name||"";
  const raw = found.map(e => ({...e, id:uid(), demo:false, kind:importKindSel}));
  // Offene Schichten aus dem Chef-Plan (2.2.0): eigene Kandidaten,
  // OFFEN wird nie als Person angelegt.
  const rawOpen=(openEntries||[]).map(e=>({...e,id:uid(),demo:false,kind:"plan",
    name:L.OPEN_SHIFT_NAME,note:e.note||L.OPEN_SHIFT_NOTE}));
  importCheck = entries;
  if (raw.length || rawOpen.length){
    const ds = [...raw,...rawOpen].map(c=>c.date).sort();
    const from = L.fmtDate(L.parseDate(ds[0]) - 2*86400000), to = L.fmtDate(L.parseDate(ds[ds.length-1]) + 2*86400000);
    try{ importCheck = shared ? (await rpc("list_entries",{p_code:groupCode(),p_from:from,p_to:to})||[]).map(fromDb)
                        : localAll().filter(e=>e.date>=from && e.date<to); }catch{}
  }
  importChecked = new Set();
  const knownNames=[...registeredPersons, ...entries.map(e=>e.name),
    ...[...serverPersons], localStorage.getItem("stundenliste_name")||""];
  try{ for (const e of JSON.parse(localStorage.getItem("wp_entries")||"[]")) knownNames.push(e.name); }catch{}
  importCandidates = [...L.classifyImport(raw, importCheck, knownNames),
                      ...L.classifyOpenShifts(rawOpen, importCheck)]
    .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  importMissing = L.importMissingEntries(raw, importCheck);
  importMissingOpen = L.missingOpenShifts(rawOpen, importCheck, [...raw,...rawOpen].map(c=>c.date));
  renderImportPreview();
  // Name fehlt komplett: direkt ins Namensfeld führen, statt den
  // Nutzer mit „nicht erkannt“ allein zu lassen.
  if (importMissingName.length && !importCandidates.length){
    const nameField=impEl("name")||$("planName");
    if (nameField){ nameField.scrollIntoView({behavior:"smooth",block:"center"});
      if (nameField.focus) nameField.focus({preventScroll:true}); }
  }
}
for (const ctx of ["hours","plan"]){
  const ids=IMP_IDS[ctx];
  if ($(ids.previewBtn)) $(ids.previewBtn).onclick=()=>{ importCtx=ctx; showImportPreview(); };
}
for (const ctx of ["hours","plan"]) if ($(IMP_IDS[ctx].preview)) $(IMP_IDS[ctx].preview).addEventListener("change",ev=>{ importCtx=ctx;
  if (ev.target.matches("[data-imp-checked]")){
    const i=+ev.target.dataset.impChecked;
    if (ev.target.checked) importChecked.add(i); else importChecked.delete(i);
    const selection=importSelectionFromDom(), y=window.scrollY;
    renderImportPreview(selection);
    window.scrollTo(0,y);
    return;
  }
  if (!ev.target.matches("[data-imp],[data-imp-missing]")) return;
  const selection=importSelectionFromDom(), y=window.scrollY;
  renderImportPreview(selection);
  window.scrollTo(0,y);
});
for (const ctx of ["hours","plan"]) if ($(IMP_IDS[ctx].preview)) $(IMP_IDS[ctx].preview).addEventListener("click",ev=>{ importCtx=ctx;
  const modeBtn=ev.target.closest && ev.target.closest("[data-img-mode]");
  if (modeBtn){
    if (modeBtn.dataset.imgMode==="big"){ openImageViewer(); return; }
    importViewMode=modeBtn.dataset.imgMode;
    const selection=importSelectionFromDom(), y=window.scrollY;
    renderImportPreview(selection);
    window.scrollTo(0,y);
    return;
  }
  if (ev.target.closest && ev.target.closest("[data-img-open]")){ openImageViewer(); return; }
  const sugBtn=ev.target.closest && ev.target.closest("[data-imp-suggest]");
  if (sugBtn){
    const from=sugBtn.dataset.impSuggest, to=sugBtn.dataset.impSuggestTo;
    importCandidates=importCandidates.map(c=>L.normName(c.name)===L.normName(from)
      ? {...c,name:to,nameKnown:true,nameWarn:false,nameSuggestions:[],nameMappedFrom:from} : c);
    renderImportPreview(importSelectionFromDom());
    return;
  }
  const btn=ev.target.closest && ev.target.closest("[data-imp-action]");
  if (!btn) return;
  if (btn.dataset.impAction==="cancel"){
    importCandidates=[]; importMissing=[]; importErrors=[]; importMissingName=[]; importOpenShifts=[]; importMissingOpen=[]; importAssumedName=""; clearImportImage();
    impEl("preview").innerHTML=""; impEl("doBtn").hidden=true;
    impEl("status").textContent=t("impCancelled");
    return;
  }
  const selection={chosen:new Set(),missing:new Set()};
  importCandidates.forEach((c,i)=>{
    if (btn.dataset.impAction==="all" && c.status!=="unchanged") selection.chosen.add(i);
    if (btn.dataset.impAction==="newOnly" && c.status==="new") selection.chosen.add(i);
  });
  renderImportPreview(selection);
});
async function doImport(){
  const ctx=importCtx;
  const selection=importSelectionFromDom();
  const chosen=[...selection.chosen].sort((a,b)=>a-b).map(i=>importCandidates[i])
    .filter(c=>c && c.status!=="unchanged");
  const deletions=[...selection.missing].sort((a,b)=>a-b).map(i=>importMissing[i]).filter(Boolean);
  if (!chosen.length && !deletions.length)
    return alert(t("impNothingChosen"));
  if (importImageUrl && importChecked.size < importCandidates.length){
    if (!await askUncheckedEntries()) return;
  }
  const corrected=chosen.filter(c=>c.status==="corrected");
  const fresh=chosen.filter(c=>c.status==="new");
  const lines=[t("impConfirmIntro"),"",
    tp("impConfirmCorrections",corrected.length),
    tp("impConfirmNew",fresh.length),
    tp("impConfirmDeletions",deletions.length)];
  if (corrected.length) lines.push("", t("impCorrectedList"),
    ...corrected.map(c=>`${c.open?t("openShift"):c.name} ${fmtShortDay(c.date)}: ${t("impOld",{range:c.oldStart+"–"+c.oldEnd})} → ${t("impNew",{range:c.start+"–"+c.end})}`));
  if (deletions.length) lines.push("", t("impWillDelete"),
    ...deletions.map(e=>`${e.name} ${fmtShortDay(e.date)} ${clockRange(shiftLabel(e))}`));
  lines.push("", t("impConfirmUndoHint"), "", t("impConfirmNow"));
  if (!confirm(lines.join("\n"))) return;
  const now = new Date().toISOString();
  auditSuppress++;
  const restore=[], deleteOnUndo=[];
  let applied=0;
  try{
    for (const c of corrected){
      const old=importCheck.find(e=>e.id===c.replaceId);
      await persist({...c, id:c.replaceId, createdAt:old?old.createdAt:now, updatedAt:now});
      if (old) restore.push({...old});
      applied++;
    }
    for (const c of fresh){
      await persist({...c, createdAt:now, updatedAt:now});
      deleteOnUndo.push(c.id);
      applied++;
    }
    for (const e of deletions){
      await removeEntry(e.id);
      restore.push({...e});
      applied++;
    }
  }catch(err){
    auditSuppress--;
    alert(t("impApplyFailed",{msg:err.message})+(applied?t("impApplyPartialHint"):""));
    if (applied) showUndoToast(t("impPartial"),{restore,deleteIds:deleteOnUndo});
    await load();
    return;
  }
  auditSuppress--;
  logAudit("import",firstDateLabel(chosen,deletions),"",
    `${fresh.length+corrected.length} / ${deletions.length}`);
  if ((chosen[0]||deletions[0]||importCandidates[0])?.kind!=="plan")
    for (const name of [...new Set(importCandidates.filter(c=>!c.open).map(c=>c.name))]) await registerPerson(name);
  const firstDate=(chosen[0]||deletions[0]).date;
  month = firstDate.slice(0,7);
  importCandidates=[]; importMissing=[]; importErrors=[]; importMissingName=[]; importOpenShifts=[]; importMissingOpen=[]; importAssumedName=""; clearImportImage();
  impEl("text").value=""; impEl("preview").innerHTML=""; impEl("doBtn").hidden=true;
  impEl("status").textContent=t("impDone",{c:corrected.length,n:fresh.length,d:deletions.length});
  await load();
  showUndoToast(t("impDoneToast",{c:corrected.length,n:fresh.length,d:deletions.length}),
    {restore,deleteIds:deleteOnUndo});
  if (ctx==="plan"){ const el=$("planOpenShiftsList");
    if (el && el.scrollIntoView) el.scrollIntoView({behavior:"smooth",block:"start"}); }
}
for (const ctx of ["hours","plan"])
  if ($(IMP_IDS[ctx].doBtn)) $(IMP_IDS[ctx].doBtn).onclick=()=>{ importCtx=ctx; return doImport(); };
for (const ctx of ["hours","plan"]) if ($(IMP_IDS[ctx].image)) $(IMP_IDS[ctx].image).addEventListener("change", async ev => { importCtx=ctx;
  const file = ev.target.files[0]; if (!file) return;
  // Originalbild nur lokal zum Abgleichen halten, nie hochladen.
  clearImportImage();
  importImageUrl = URL.createObjectURL(file);
  importViewMode = "split";
  if (!window.Tesseract){
    importCandidates=[]; importMissing=[]; importErrors=[]; importMissingName=[]; importOpenShifts=[]; importMissingOpen=[]; importAssumedName="";
    renderImportPreview();
    impEl("status").textContent = t("ocrUnavailable");
    ev.target.value = "";
    return;
  }
  impEl("status").textContent = t("ocrReading");
  try{
    const {data} = await Tesseract.recognize(file, "deu+eng", {
      logger: m => { if (m.status === "recognizing text") impEl("status").textContent = t("ocrProgress",{p:Math.round(m.progress*100)}); }
    });
    // Erkannte Zeilen nur markieren, wenn die OCR echte Positionen liefert.
    importImageBoxes = [];
    const lines=(data && data.lines) || [];
    if (lines.length){
      const dims=await new Promise(resolve=>{
        const img=new Image();
        img.onload=()=>resolve({w:img.naturalWidth,h:img.naturalHeight});
        img.onerror=()=>resolve(null);
        img.src=importImageUrl;
      });
      if (dims && dims.w && dims.h)
        importImageBoxes=lines
          .filter(l=>l && l.bbox && /\d/.test(l.text||""))
          .map(l=>({x0:l.bbox.x0/dims.w*100,y0:l.bbox.y0/dims.h*100,
                    x1:l.bbox.x1/dims.w*100,y1:l.bbox.y1/dims.h*100}));
    }
    impEl("text").value = data.text.trim();
    await showImportPreview();
    if (!importCandidates.length && !importMissingName.length) impEl("status").textContent = t("ocrNoTimes");
  }catch(err){
    importCandidates=[]; importMissing=[]; importErrors=[]; importMissingName=[]; importOpenShifts=[]; importMissingOpen=[]; importAssumedName="";
    renderImportPreview();
    impEl("status").textContent = t("ocrFailed");
  }
  ev.target.value = "";
});

// ---------- Admin / Analyse ----------
let adminCode = sessionStorage.getItem("stundenliste_admin") || "";
function renderPlanAdmin(){
  const el = $("planAdminList"); if (!el) return;
  const plan = entries.filter(e=>e.kind==="plan" && e.date.startsWith(month))
                      .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  el.innerHTML = plan.length ? plan.map(e=>
    `<div class="impRow planRow" style="--person:${L.colorFor(e.name,customColors)}"><span style="flex:1">
      <span class="entryHead"><span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span><strong>${esc(e.name)}</strong><span class="badge plan">${esc(t("planBadge"))}</span>${noteChip(e)}</span>
      <span class="impWhen">${esc(fmtShortDay(e.date))}</span><span class="impTime">${clockRange(shiftLabel(e))}</span></span>
      <button data-plandel="${e.id}">${esc(t("delete"))}</button></div>`
  ).join("") : `<p class="empty">${esc(t("noPlanMonth"))}</p>`;
  el.querySelectorAll("[data-plandel]").forEach(b=>b.onclick=async()=>{
    if (!confirm(t("deletePlanConfirm"))) return;
    try{ await removeEntry(b.dataset.plandel); await load(); }catch(err){ alert(err.message); }
  });
}
function showAdmin(){
  $("adminArea").hidden = !adminCode;
  if (adminCode) renderPlanAdmin();
  if (typeof render === "function" && entries.length) render();
  $("adminBtn").textContent = adminCode ? t("masterLock") : t("masterEnter");
}
$("adminBtn").onclick = async () => {
  if (adminCode){ adminCode=""; sessionStorage.removeItem("stundenliste_admin"); showAdmin(); return; }
  const code = prompt(t("masterPrompt")); if (!code) return;
  if (!shared){ alert(t("masterOnlyDb")); return; }
  try{
    const ok = await rpc("admin_check",{p_admin:code});
    if (!ok) return alert(t("masterWrong"));
    adminCode = code; sessionStorage.setItem("stundenliste_admin", code); showAdmin();
  }catch(err){ alert(t("masterNotSetup",{msg:err.message})); }
};
const fmtMin = m => String(Math.floor(m/60)%24).padStart(2,"0") + ":" + String(m%60).padStart(2,"0");
$("anaBtn").onclick = () => {
  const from = L.minutes($("anaFrom").value || "00:00");
  let to = L.minutes($("anaTo").value || "23:59"); if (to <= from) to += 1440;
  const [y,m] = month.split("-").map(Number);
  const days = new Date(y,m,0).getDate();
  const bad = badIds(entries);
  const ist = entries.filter(e=>(e.kind||"ist")==="ist");
  const plan = entries.filter(e=>e.kind==="plan");
  let totalGap = 0, html = "";
  for (let d=1; d<=days; d++){
    const date = month + "-" + String(d).padStart(2,"0");
    const dayPlan = plan.filter(e=>e.date===date);
    const dayIst = ist.filter(e=>e.date===date);
    const hasPlanSegment = plan.some(e=>L.daySegment(e,date));
    const hasIstSegment = ist.some(e=>L.daySegment(e,date));
    if (!hasPlanSegment && !hasIstSegment) continue;
    const lines = [];
    if (dayPlan.length){
      for (const pe of dayPlan){
        const gaps = L.planGaps(pe, ist);
        if (gaps.length) lines.push(esc(t("lbhOpenPlan",{name:pe.name,range:pe.start+"–"+pe.end,gaps:gaps.map(g=>fmtDayMin(g[0])+"–"+fmtDayMin(g[1])).join(", ")})));
      }
      // Offene Planzeit als Vereinigung: überlappende Plan-Schichten
      // zählen dieselbe offene Zeit nicht doppelt.
      totalGap += L.planOpenMinutes(dayPlan, ist);
      for (const ie of dayIst)
        if (!dayPlan.some(pe=>L.overlaps(ie,pe)))
          lines.push(esc(t("istWithoutPlan",{name:ie.name,range:ie.start+"–"+ie.end})));
    } else if (!hasPlanSegment) {
      const winEnd = Math.min(to,1440);
      const gaps = L.lbhGaps(ist, date)
        .map(g=>[Math.max(g.startMin,from),Math.min(g.endMin,winEnd)])
        .filter(g=>g[1]>g[0]);
      totalGap += gaps.reduce((s,g)=>s+g[1]-g[0],0);
      if (gaps.length) lines.push(esc(t("lbhOpenTimes",{gaps:gaps.map(g=>fmtDayMin(g[0])+"–"+fmtDayMin(g[1])).join(", ")})));
    }
    html += `<div class="anaDay ${lines.length?"hasOpen":""}"><strong>${esc(fmtDay(date))}</strong>` +
      (lines.length ? `<div>${lines.join("<br>")}</div>` : `<div>${esc(t("noOpenPlanDay"))}</div>`) + `</div>`;
  }
  const all = monthEntries();
  const totalMin = all.reduce((s,e)=>s+L.interval(e).durationMin,0);
  const inMonth=pair=>pair.a.date.startsWith(month)||pair.b.date.startsWith(month)||
    pair.startDate.startsWith(month)||pair.endDate.startsWith(month);
  const istPairs=L.conflictPairs(ist).filter(inMonth);
  const planPairs=L.conflictPairs(plan).filter(inMonth);
  $("anaResult").innerHTML =
    `<p><strong>${esc(t("anaSummaryLbh",{ist:all.length,hours:fmtHours(totalMin),plan:plan.filter(e=>e.date.startsWith(month)).length,open:fmtHours(totalGap)}))}</strong></p>` +
    (istPairs.length?`<h3>${esc(t("collisionsIst",{n:istPairs.length}))}</h3>`+istPairs.map(pair=>conflictCard(pair)).join(""):"") +
    (planPairs.length?`<h3>${esc(t("collisionsBoss",{n:planPairs.length}))}</h3>`+planPairs.map(pair=>conflictCard(pair,{focus:false})).join(""):"") +
    (!istPairs.length&&!planPairs.length?`<p class="okBox">${esc(t("noCollisionsMonth"))}</p>`:"") +
    (html || `<p class="empty">${esc(t("noEntriesMonth"))}</p>`);
};
$("setGroupCodeBtn").onclick = async () => {
  const nc = $("newGroupCode").value.trim();
  if (nc.length < 4) return alert(t("newCodeShort"));
  if (!confirm(t("changeGroupConfirm"))) return;
  try{
    await rpc("admin_set_group_code",{p_admin:adminCode,p_new_code:nc});
    localStorage.setItem("stundenliste_code", nc); $("newGroupCode").value="";
    alert(t("groupCodeChanged"));
  }catch(err){ alert(err.message); }
};
showAdmin();


// ---------- Schnell-Korrektur pro Person (1.5.0) ----------
// Fehler schnell wegmachen: alle Ist-Einträge einer Person im Monat,
// Auswahl, Vorschau + Bestätigung vor dem Löschen, danach Rückgängig.
// Chef-Plan-Einträge werden hier niemals angezeigt oder gelöscht.
// Rückgängig für Schnell-Korrektur und Import: Snapshot der
// betroffenen Einträge wiederherstellen und neu angelegte entfernen.
// Die Art (Ist/Chef-Plan) jedes Eintrags bleibt dabei erhalten.
let undoAction = null;
let undoTimer = null;
function showUndoToast(message, action, extra={}){
  let toast=$("undoToast");
  if (!toast){ toast=document.createElement("div"); toast.id="undoToast"; document.body.appendChild(toast); }
  toast.className="undoToast"; toast.hidden=false;
  toast.innerHTML=`<span>${esc(message)}</span>
    ${extra.personRegister?`<button type="button" id="undoPersonRegisterBtn">${esc(t("showPersonRegister"))}</button>`:""}
    <button type="button" id="undoDeleteBtn">${esc(t("undo"))}</button>
    <button type="button" id="undoCloseBtn" aria-label="${esc(t("close"))}">✖</button>`;
  undoAction=action;
  clearTimeout(undoTimer);
  undoTimer=setTimeout(()=>{ toast.hidden=true; undoAction=null; },15000);
  $("undoCloseBtn").onclick=()=>{ toast.hidden=true; undoAction=null; clearTimeout(undoTimer); };
  const registerBtn=$("undoPersonRegisterBtn");
  if (registerBtn) registerBtn.onclick=()=>{ toast.hidden=true; clearTimeout(undoTimer); openPersonRegister(); };
  $("undoDeleteBtn").onclick=async()=>{
    const act=undoAction; if (!act) return;
    undoAction=null; clearTimeout(undoTimer); toast.hidden=true;
    try{
      if (act.onUndo) await act.onUndo();
      for (const id of (act.deleteIds||[])) await removeEntry(id);
      for (const e of (act.restore||[])) await persist({...e});
      await load();
      alert(t("restored"));
    }catch(err){ alert(t("restoreFailed",{msg:err.message})); }
  };
}
function openEditForm(e){
  closeInfoModal(); editingId=e.id;
  $("fName").value=e.name; $("fDate").value=e.date; $("fStart").value=e.start; $("fEnd").value=e.end; $("fNote").value=e.note||"";
  refreshFormLabels(); $("cancelEdit").hidden=false;
  setManualOpen(true,true);
}
function showPersonCorrection(name){
  const list=L.correctionEntries(entries,name,month);
  const colliding=L.collidingIds(entries);
  const monthLabel=new Date(month+"-15T12:00:00").toLocaleDateString(locale(),{month:"long",year:"numeric"});
  const nColl=list.filter(e=>colliding.has(e.id)).length;
  const rows=list.map(e=>{
    const isColl=colliding.has(e.id);
    return `<div class="correctRow ${isColl?"hasConflict":""}" style="--person:${L.colorFor(e.name,customColors)}">
      <label class="correctRowMain">
        <input type="checkbox" data-correct-check="${esc(e.id)}" data-colliding="${isColl?"1":"0"}">
        <span class="correctRowText"><strong>${esc(fmtShortDay(e.date))}</strong>
          <span>${clockRange(shiftLabel(e))}</span>${e.note?`<small>${esc(e.note)}</small>`:""}
          ${isColl?'<span class="badge red">'+esc(t("collisionBadge"))+'</span>':""}</span>
      </label>
      <button type="button" class="correctEditBtn" data-correct-edit="${esc(e.id)}">${esc(t("edit"))}</button>
    </div>`;
  }).join("");
  showInfoModal(`<h2>${esc(t("correctTitle",{name}))}</h2>
    <p class="hint">${esc(t("correctHint",{month:monthLabel,entries:tp("entryCount",list.length),coll:nColl?t("correctHintColl",{n:nColl}):""}))}</p>
    ${list.length?`
    <div class="correctToolbar">
      <button type="button" id="correctSelectColliding" ${nColl?"":"disabled"}>${esc(t("selectColliding",{n:nColl}))}</button>
      <button type="button" id="correctSelectAll">${esc(t("selectAll"))}</button>
      <button type="button" id="correctSelectNone">${esc(t("selectNone"))}</button>
    </div>
    <div class="correctList">${rows}</div>
    <div id="correctConfirm" hidden></div>
    <div class="correctActions">
      <button type="button" class="dangerBtn" id="correctDeleteSelected" disabled>${esc(t("deleteSelected"))}</button>
      <button type="button" class="dangerBtn dangerOutline" id="correctDeleteAll">${esc(t("deleteAllMonth",{name}))}</button>
      <button type="button" data-close-info>${esc(t("cancel"))}</button>
    </div>`:`<p class="empty">${esc(t("noEntriesPersonMonth",{name}))}</p>
    <button type="button" class="primary modalOk" data-close-info>${esc(t("understood"))}</button>`}`);
  if (!list.length) return;
  const checks=()=>[...document.querySelectorAll("[data-correct-check]")];
  const selected=()=>checks().filter(cb=>cb.checked)
    .map(cb=>list.find(e=>e.id===cb.dataset.correctCheck)).filter(Boolean);
  const refresh=()=>{
    const n=selected().length;
    const btn=$("correctDeleteSelected");
    btn.disabled=!n;
    btn.textContent=n?t("deleteSelectedN",{n}):t("deleteSelected");
  };
  checks().forEach(cb=>cb.onchange=()=>{ $("correctConfirm").hidden=true; refresh(); });
  $("correctSelectColliding").onclick=()=>{ checks().forEach(cb=>cb.checked=cb.dataset.colliding==="1"); $("correctConfirm").hidden=true; refresh(); };
  $("correctSelectAll").onclick=()=>{ checks().forEach(cb=>cb.checked=true); $("correctConfirm").hidden=true; refresh(); };
  $("correctSelectNone").onclick=()=>{ checks().forEach(cb=>cb.checked=false); $("correctConfirm").hidden=true; refresh(); };
  document.querySelectorAll("[data-correct-edit]").forEach(btn=>btn.onclick=()=>{
    const e=list.find(x=>x.id===btn.dataset.correctEdit); if (e) openEditForm(e);
  });
  const askDelete=targets=>{
    if (!targets.length) return;
    const box=$("correctConfirm");
    box.hidden=false;
    box.innerHTML=`<div class="correctConfirmBox" role="alert">
      <strong>${esc(t("reallyDelete",{entries:tp("entryCount",targets.length),name}))}</strong>
      <ul>${targets.map(e=>`<li>${esc(fmtShortDay(e.date))} · ${clockRange(shiftLabel(e))}${e.note?" · "+esc(e.note):""}</li>`).join("")}</ul>
      <p>${esc(t("undoHintDelete"))}</p>
      <div class="row wrap">
        <button type="button" class="dangerBtn" id="correctDeleteYes">${esc(t("yesDelete",{n:targets.length}))}</button>
        <button type="button" id="correctDeleteNo">${esc(t("noKeep"))}</button>
      </div></div>`;
    box.scrollIntoView({behavior:"smooth",block:"center"});
    $("correctDeleteNo").onclick=()=>{ box.hidden=true; };
    $("correctDeleteYes").onclick=async()=>{
      const snapshot=targets.map(e=>({...e,kind:"ist"}));
      try{
        for (const e of targets) await removeEntry(e.id);
        closeInfoModal();
        await load();
        const deletedNames=[...new Set(snapshot.map(e=>e.name))].join(", ");
        showUndoToast(tp("deletedCount",snapshot.length)+" "+t("personKeptRegister",{name:deletedNames}),
          {restore:snapshot,deleteIds:[]},{personRegister:true});
      }catch(err){ alert(t("deleteFailed",{msg:err.message})); }
    };
  };
  $("correctDeleteSelected").onclick=()=>askDelete(selected());
  $("correctDeleteAll").onclick=()=>askDelete([...list]);
  refresh();
}
document.addEventListener("click",ev=>{
  const btn=ev.target.closest && ev.target.closest("[data-correct-person]");
  if (btn) showPersonCorrection(btn.dataset.correctPerson);
});


// ---------- Offene Schichten (2.2.0) ----------
function openShiftRowHTML(e){
  return `<div class="openShiftRow" style="--person:${OPEN_COLOR}">
    <div class="openShiftMain">
      <strong>🟢 ${esc(t("openShift"))} · ${esc(shiftTypeLabel(e))}</strong>
      <span>${esc(fmtDay(e.date))}</span>
      <span class="openShiftTime">${clockRange(shiftLabel(e))}</span>
      ${noteChip(e)}
    </div>
    <button type="button" class="primary openTakeBtn" data-take-open="${esc(e.id)}">${esc(t("takeShift"))}</button>
  </div>`;
}
function renderOpenShifts(){
  const list=L.openShiftList(entries,today());
  for (const id of ["openShiftsList","planOpenShiftsList"]){
    const el=$(id); if(!el) continue;
    el.innerHTML=list.length?list.map(openShiftRowHTML).join("")
      :`<p class="empty">${esc(t("noOpenShifts"))}</p>`;
  }
  for (const id of ["openShiftsCount","planOpenShiftsCount"]){
    const el=$(id); if(el) el.textContent=list.length?" ("+list.length+")":"";
  }
}
function showTakeOpenShift(id){
  const e=entries.find(x=>x.id===id && L.isOpenEntry(x)); if(!e) return;
  const preset=($("planName")&&$("planName").value.trim())
    ||$("fName").value.trim()||localStorage.getItem("stundenliste_name")||"";
  showInfoModal(`<h2>🟢 ${esc(t("takeShiftTitle"))}</h2>
    <p><strong>${esc(fmtDay(e.date))}</strong><br>${esc(shiftTypeLabel(e))} · ${clockRange(shiftLabel(e))}</p>
    <label><span>${esc(t("yourName"))}</span>
      <input id="takeName" maxlength="40" autocomplete="off" list="takeNameList" value="${esc(preset)}"></label>
    <datalist id="takeNameList">${namePickerPeople().map(p=>`<option value="${esc(p.name||p)}">`).join("")}</datalist>
    <div id="takeWarn" class="warn" hidden></div>
    <div class="row wrap">
      <button type="button" class="primary" id="takeYes">${esc(t("takeShift"))}</button>
      <button type="button" data-close-info>${esc(t("cancel"))}</button>
    </div>`);
  const nameEl=$("takeName"), warn=$("takeWarn");
  const check=()=>{
    const name=L.cleanPersonName(nameEl.value);
    const coll=name?L.takeoverCollisions(e,name,entries):[];
    warn.hidden=!coll.length;
    if(coll.length) warn.textContent=t("takeCollision",{list:coll.map(c=>fmtShortDay(c.date)+" "+c.start+"–"+c.end).join(" | ")});
    return {name,coll};
  };
  nameEl.oninput=check; check();
  if(nameEl.focus) nameEl.focus();
  $("takeYes").onclick=async()=>{
    const {name,coll}=check();
    if(!name){ alert(t("takeNameMissing")); nameEl.focus(); return; }
    if(L.normName(name)===L.normName(L.OPEN_SHIFT_NAME)){ alert(t("takeNameMissing")); return; }
    if(coll.length && !confirm(t("takeCollisionConfirm"))) return;
    const now=new Date().toISOString();
    const taken={id:uid(),name,date:e.date,start:e.start,end:e.end,
      note:"__taken_open__"+(L.openEntryNote(e)?" "+L.openEntryNote(e):""),
      demo:false,kind:"ist",createdAt:now,updatedAt:now};
    try{
      auditSuppress++;
      await persist(taken);
      await removeEntry(e.id);
      auditSuppress--;
      logAudit("takeover",`${name} ${fmtShortDay(e.date)}`,"",e.start+"–"+e.end,name);
      try{ localStorage.setItem("stundenliste_name",name); }catch{}
      closeInfoModal();
      await load();
      showUndoToast(t("takeDone",{name,date:fmtShortDay(e.date),range:e.start+"–"+e.end}),
        {restore:[{...e}],deleteIds:[taken.id]});
    }catch(err){ alert(err.message); }
  };
}
document.addEventListener("click",ev=>{
  const btn=ev.target.closest && ev.target.closest("[data-take-open]");
  if(btn) showTakeOpenShift(btn.dataset.takeOpen);
});

// ---------- Version, Hilfe, „Das ist neu“ ----------
function exampleConflictCard(){
  const a={id:"demo-a",name:"Alex",date:today(),start:"12:00",end:"18:00",note:"LH",kind:"ist"};
  const b={id:"demo-b",name:"Sam",date:today(),start:"15:00",end:"20:00",note:"LH",kind:"ist"};
  return conflictCard({a,b,...L.overlapInfo(a,b)},{focus:false});
}
function showInfoModal(html){
  let ov=$("infoModal");
  if (!ov){ ov=document.createElement("div"); ov.id="infoModal"; document.body.appendChild(ov); }
  ov.className="modalBg"; ov.hidden=false;
  ov.innerHTML=`<div class="modalCard" role="dialog" aria-modal="true">
    <button type="button" class="modalClose" data-close-info aria-label="${esc(t("close"))}">✖</button>${html}</div>`;
  ov.onclick=ev=>{ if (ev.target===ov || ev.target.closest("[data-close-info]")) closeInfoModal(); };
}
function closeInfoModal(){ const ov=$("infoModal"); if (ov) ov.hidden=true; }
function showEntryDetail(id){
  const e=entries.find(x=>x.id===id); if(!e) return;
  const iv=L.interval(e);
  const typeIcon={frueh:"🌅 "+t("earlyShift"),spaet:"🌇 "+t("lateShift"),nacht:"🌙 "+t("nightShift")};
  const pairs=L.conflictsDetailedFor(e,entries.filter(x=>(x.kind||"ist")===(e.kind||"ist")));
  const created=e.createdAt?new Date(e.createdAt).toLocaleString(locale(),{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
  const edited=e.updatedAt&&e.createdAt&&e.updatedAt!==e.createdAt?t("edited"):"";
  showInfoModal(`<div class="entryDetailHead"><span class="dot entryDot" style="background:${L.colorFor(e.name,customColors)}"></span>
      <div><h2>${esc(e.name)}</h2><p class="hint">${esc(fmtDay(e.date))} · ${typeIcon[L.shiftType(e)]}</p></div></div>
    <div class="entryTime">${e.start}<span aria-hidden="true">–</span>${e.end}${iv.overnight?' <span class="overnight">'+esc(t("plusOneDay"))+'</span>':""}</div>
    ${e.note?`<p>${noteChip(e)}</p>`:""}
    ${(typeof adminCode !== "undefined" && adminCode) ? `<div class="metricGrid" aria-label="${esc(t("hoursPerDay"))}">
      <span><small>${esc(t("gross"))}</small><strong>${esc(t("durationH",{h:fmtHours(iv.durationMin)}))}</strong></span>
      <span><small>${esc(t("break"))}</small><strong>${L.breakDeduction(iv.durationMin)?"−"+t("durationM",{m:L.breakDeduction(iv.durationMin)}):"–"}</strong></span>
      <span class="metricNet"><small>${esc(t("net"))}</small><strong>${esc(t("durationH",{h:fmtHours(L.netMinutes(iv.durationMin))}))}</strong></span>
    </div>
    ${iv.durationMin>540?`<p class="meta">${esc(t("breakSplitHint"))}</p>`:""}` : `<p class="hint">${esc(t("privacyNote"))}</p>`}
    ${pairs.length?`<div class="entryConflicts"><strong>${esc(tp("overlapsTitle",pairs.length))}</strong>${pairs.map(pair=>conflictMini(pair,e.id)).join("")}</div>`:""}
    <p class="meta">${esc(t("enteredAt",{date:created}))}${esc(edited)}</p>
    <div class="row wrap">
      <button type="button" class="primary" id="detailEditBtn">${esc(t("edit"))}</button>
      <button type="button" id="detailDeleteBtn">${esc(t("delete"))}</button>
    </div>`);
  $("detailEditBtn").onclick=()=>{
    closeInfoModal(); editingId=e.id;
    $("fName").value=e.name; $("fDate").value=e.date; $("fStart").value=e.start; $("fEnd").value=e.end; $("fNote").value=e.note;
    refreshFormLabels(); $("cancelEdit").hidden=false;
    setManualOpen(true,true);
  };
  $("detailDeleteBtn").onclick=async()=>{
    if (!confirm(t("deleteEntryConfirm"))) return;
    try{ await removeEntry(e.id); closeInfoModal(); await load(); }catch(err){ alert(err.message); }
  };
}
function showCollisionHelp(){
  showInfoModal(`<h2>${esc(t("helpTitle"))}</h2>
    <p>${t("helpIntro")}</p>
    ${exampleConflictCard()}
    <ul class="helpList">
      <li>${t("help1")}</li><li>${t("help2")}</li><li>${t("help3")}</li>
      <li>${t("help4")}</li><li>${t("help5")}</li><li>${t("help6")}</li>
      <li>${t("help7")}</li><li>${t("help15")}</li><li>${t("help16")}</li><li>${t("help17")}</li><li>${t("help18")}</li><li>${t("help19")}</li><li>${t("help20")}</li><li>${t("help21")}</li><li>${t("help22")}</li><li>${t("help23")}</li><li>${t("help24")}</li><li>${t("help25")}</li><li>${t("help10")}</li><li>${t("help11")}</li><li>${t("help12")}</li><li>${t("help13")}</li><li>${t("help14")}</li><li>${t("help8")}</li><li>${t("help9")}</li>
    </ul>
    <button type="button" class="primary modalOk" data-close-info>${esc(t("understood"))}</button>`);
}
const changelogBullets = key => t(key).split("\n").map(s=>s.trim()).filter(Boolean).slice(0,5);
function showWhatsNew(){
  showInfoModal(`<div class="whatsNewBadge">${esc(t("whatsNewBadge"))}</div>
    <h2>${esc(t("appTitle"))} ${APP_VERSION}</h2>
    <ul class="helpList">
      ${changelogBullets("whatsNew241").map(b=>`<li>${esc(b)}</li>`).join("")}
    </ul>
    <div class="row wrap">
      <button type="button" id="whatsNewDemo">${esc(t("demoIntro"))}</button>
      <button type="button" id="whatsNewHistory">${esc(t("versionHistory"))}</button>
      <button type="button" class="primary" data-close-info>✅ ${esc(t("understood"))}</button>
    </div>`);
  const demoBtn=$("whatsNewDemo");
  if (demoBtn) demoBtn.onclick=()=>{ closeInfoModal(); if (window.Planen){ window.Planen.setArea("plan"); window.Planen.showDemo(); } else showCollisionHelp(); };
  const btn=$("whatsNewHistory");
  if (btn) btn.onclick=()=>{ closeInfoModal(); const card=$("versionCard"); if (card) card.scrollIntoView({behavior:"smooth",block:"start"}); };
}
function maybeShowWhatsNew(){
  try{
    if (localStorage.getItem("stundenliste_last_seen_version")===APP_VERSION) return;
    localStorage.setItem("stundenliste_last_seen_version",APP_VERSION);
  }catch{}
  setTimeout(showWhatsNew,450);
}
function renderVersion(){
  const el=$("versionInfo"); if (!el) return;
  const allOpen = CHANGELOG.every(([v])=>openVersions.has(v));
  el.innerHTML=`<div class="versionHead"><strong>🏷️ ${esc(t("appTitle"))} ${APP_VERSION}</strong>
    <span>${esc(t("versionHeadSub"))}</span></div>
    <div class="row wrap versionControls">
      <button type="button" data-version-all="open" ${allOpen?"disabled":""}>${esc(t("versionShowAll"))}</button>
      <button type="button" data-version-all="close" ${openVersions.size?"":"disabled"}>${esc(t("versionCollapseAll"))}</button>
    </div>`+
    CHANGELOG.map(([v,date,key])=>{
      const bullets=changelogBullets(key), open=openVersions.has(v);
      const bodyId="versionBody-"+v.replace(/\./g,"-");
      return `<div class="versionItem${open?" isOpen":""}">
        <button type="button" class="versionRow" data-version-toggle="${v}"
          aria-expanded="${open}" aria-controls="${bodyId}"
          aria-label="${esc(v+" · "+date+" · "+(bullets[0]||"")+" · "+(open?t("tapClose"):t("tapOpen")))}">
          <strong>${v}</strong><span class="versionDate">${esc(date)}</span>
          <span class="versionShort">${esc(bullets[0]||"")}</span>
          <span class="versionChevron" aria-hidden="true">⌄</span>
        </button>
        <div class="versionBody" id="${bodyId}" ${open?"":"hidden"}>
          <ul class="versionBullets">${bullets.map(b=>`<li>${esc(b)}</li>`).join("")}</ul>
        </div>
      </div>`;
    }).join("");
  el.onclick=ev=>{
    const target=ev.target; if (!target || !target.closest) return;
    const all=target.closest("[data-version-all]");
    if (all){
      openVersions = all.dataset.versionAll==="open"
        ? new Set(CHANGELOG.map(([v])=>v)) : new Set();
      renderVersion();
      // Geklickter Knopf ist danach deaktiviert: Fokus auf den anderen.
      const other=all.dataset.versionAll==="open" ? "close" : "open";
      const btn=el.querySelector(`[data-version-all="${other}"]`);
      if (btn && typeof btn.focus==="function") btn.focus();
      return;
    }
    const toggle=target.closest("[data-version-toggle]");
    if (!toggle) return;
    const v=toggle.dataset.versionToggle;
    if (openVersions.has(v)) openVersions.delete(v); else openVersions.add(v);
    renderVersion();
    const btn=el.querySelector(`[data-version-toggle="${v}"]`);
    if (btn && typeof btn.focus==="function") btn.focus();
  };
  const help=$("collisionHelpBtn"); if (help) help.onclick=showCollisionHelp;
  const neu=$("whatsNewBtn"); if (neu) neu.onclick=showWhatsNew;
}
renderVersion();

// ---------- Schwebender Nach-oben-Knopf (1.10.1) ----------
// Erscheint erst nach ~600px Scrollen; Dialoge (z-index 120) und
// Bildansicht liegen darüber. Unten hat die Seite Extra-Platz,
// damit der Knopf am Seitenende nichts Auswählbares verdeckt.
(function initToTop(){
  const btn=$("toTopBtn"); if(!btn || !window.addEventListener) return;
  let ticking=false;
  const update=()=>{ ticking=false; btn.hidden = window.scrollY <= 600; };
  window.addEventListener("scroll",()=>{ if(!ticking){ ticking=true; requestAnimationFrame(update); } },{passive:true});
  btn.onclick=()=>{
    const reduce=window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({top:0,behavior:reduce?"auto":"smooth"});
  };
  update();
})();

// ---------- Farben: erste Wahl bleibt, Boris Magenta (2.0.0) ----------
function chosenColors(){
  try{ return JSON.parse(localStorage.getItem("stundenliste_color_chosen")||"{}"); }catch{ return {}; }
}
function markColorChosen(name){
  const c=chosenColors(); c[L.normName(name)]=true;
  try{ localStorage.setItem("stundenliste_color_chosen",JSON.stringify(c)); }catch{}
}
async function claimColor(name,color){
  // Farbwechsel nur auf freie Farbe (2.1.0); vergebene Farbe und
  // Boris-Magenta werden nie überschrieben.
  return changePersonColor(name,color,{alerts:false});
}
async function ensureBorisMagenta(){
  // Bobbys Wunsch (01.01.2027): Boris = Magenta, in Planen + Stunden.
  try{ if (localStorage.getItem("stundenliste_boris_magenta")==="1") return; }catch{}
  customColors["boris"]="#ff00ff"; markColorChosen("Boris");
  registeredPersons=L.registerPersonName(registeredPersons,"Boris","#ff00ff");
  savePersonRegister();
  try{ localStorage.setItem("stundenliste_boris_magenta","1"); }catch{}
  if (shared){ try{ await rpc("set_color",{p_code:groupCode(),p_name:"Boris",p_color:"#ff00ff"}); serverPersons.add("boris"); }catch{} }
  render();
}
// Brücke für den Planen-Bereich (plan.js): gleicher Code, Namen, Farben.
window.StundenBridge={
  t, tp, esc, locale, groupCode, rpc,
  get shared(){ return shared; },
  colorFor:name=>L.colorFor(name,customColors),
  registeredColor:name=>customColors[L.normName(name)]||null,
  hasChosenColor:name=>!!chosenColors()[L.normName(name)],
  claimColor, changeColor:changePersonColor, personColorOwners, registerPerson, showInfoModal, closeInfoModal,
  chefEntries:dates=>L.chefGridEntries(shared?entries:localAll(),dates),
  takeOpenShift:showTakeOpenShift,
  logAudit:(a,target,oldV,newV,who)=>logAudit(a,target,oldV,newV,who),
  chefWeekEntries:dates=>(shared?entries:localAll())
    .filter(e=>dates.includes(e.date)&&(e.kind==="plan"||
      (e.kind==="ist"&&String(e.note||"").startsWith("__taken_open__")))),
  deleteChefWeek:async dates=>{
    const targets=(shared?entries:localAll())
      .filter(e=>dates.includes(e.date)&&(e.kind==="plan"||
        (e.kind==="ist"&&String(e.note||"").startsWith("__taken_open__"))));
    auditSuppress++;
    for(const e of targets) await removeEntry(e.id);
    auditSuppress--;
    await load();
    return targets;
  },
  restoreChefWeek:async list=>{
    auditSuppress++;
    for(const e of list) await persist({...e});
    auditSuppress--;
    await load();
  },
  ensureChefWeek:async dates=>{
    if(!shared||!groupCode()||!dates||!dates.length) return;
    try{
      const to=L.fmtDate(L.parseDate(dates[dates.length-1])+86400000);
      const rows=(await rpc("list_entries",{p_code:groupCode(),p_from:dates[0],p_to:to})||[]).map(fromDb);
      const ids=new Set(rows.map(e=>e.id));
      entries=[...entries.filter(e=>!(dates.includes(e.date)&&e.kind==="plan"&&!ids.has(e.id))),
               ...rows.filter(e=>!entries.some(x=>x.id===e.id))];
      renderOpenShifts();
    }catch{}
  },
  get lang(){ return lang; }
};

document.addEventListener("click",ev=>{
  if (!openPersonMenu) return;
  const inside=ev.target.closest && ev.target.closest(".personChip");
  if (!inside){ openPersonMenu=""; render(); }
});
document.addEventListener("keydown",ev=>{
  if (ev.key==="Escape" && openPersonMenu){ openPersonMenu=""; render(); }
});

// ---------- Start ----------
async function start(){
  if (shared && !groupCode()){ $("codeBox").hidden=false; $("app").hidden=true; return; }
  $("codeBox").hidden=true; $("app").hidden=false;
  if (!shared){
    $("modeBanner").hidden=false;
    $("modeBanner").textContent=t("demoModeBanner");
    if (!localStorage.getItem("stundenliste_seeded")){
      localSave([...localAll(), ...demoEntries()]); localStorage.setItem("stundenliste_seeded","1");
    }
  }
  resetForm();
  scrollToTopOnStart();
  try{ await load(); await ensureBorisMagenta(); if (window.Planen) window.Planen.onReady(); scrollToTopOnStart(); maybeShowWhatsNew(); }
  catch(err){
    if (shared && /falscher Gruppen-Code|401|403/.test(err.message)){
      localStorage.removeItem("stundenliste_code"); alert(t("groupCodeWrong")); start();
    } else alert(err.message);
  }
}
start();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js?v=47").catch(()=>{});
