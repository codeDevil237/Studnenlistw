const L = window.StundenLogik;
const cfg = window.STUNDEN_CONFIG || {};
const shared = !!(cfg.supabaseUrl && cfg.supabaseAnonKey);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
const today = () => { const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };

let month = today().slice(0,7);
let entries = [];
let customColors = JSON.parse(localStorage.getItem("stundenliste_colors")||"{}");       // geladener Bereich inkl. Puffer für Kollisionen
let editingId = null;
let pendingConfirm = "";
const APP_VERSION = "1.5.0";
const CHANGELOG = [
  ["1.5.0","Schnell-Korrektur pro Person: alle Einträge einer Person im Monat ansehen, nur kollidierende oder alle auswählen, mit Vorschau und Bestätigung löschen und per Rückgängig wiederherstellen. Dazu schmale Datumsleiste links und Farb-Fortsetzung der Nachtschicht über Mitternacht."],
  ["1.4.1","Tagesansicht lesbar gemacht: ruhige Liste fast volle Breite, je Schicht voller Name und normale Uhrzeiten als Text, darunter nur ein dünner Farbbalken ohne Emoji. Nichts wird abgeschnitten, Nachtschicht-Fortsetzung klar beschriftet, freie Tage schlank."],
  ["1.4.0","Kompakte Tages-Timeline: Jeder Tag als schlanke Zeile mit farbigen Schichtbalken von 00 bis 24 Uhr. Antippen zeigt Details; Kollisionen bleiben rot markiert und exakt erklärt."],
  ["1.3.0","Kollisionen zeigen jetzt exakt, wer sich wann und wie lange überschneidet – mit Zeitstrahl. Tages- und Schichtkarten sind übersichtlicher."],
  ["1.2.0","Re-Upload: Identisches wird still übersprungen, nur Abweichungen werden nachgefragt. Metall-Look mit SecuriTeam-Logo, Einzel-Eintrag aufklappbar."],
  ["1.1.0","Personenfarben wählbar, Import aus Text und Screenshots, Chef-Wochenplan nur in der Master-Analyse."],
  ["1.0.0","Erste Version: Schichten eintragen/importieren, Kollisionen, Pausenabzug und Auswertung."]
];

function groupCode(){ return localStorage.getItem("stundenliste_code") || ""; }

// ---------- Einzel-Eintrag auf-/zuklappen ----------
// Nur der Kopf mit dem Hebel schaltet um. Tippen/Schreiben im Formular
// klappt nichts zu, und eingetippte Werte bleiben beim Zu-/Aufklappen erhalten.
function setManualOpen(open, scroll){
  const body=$("manualBody"), btn=$("manualToggle");
  if (!body || !btn) return;
  body.hidden=!open;
  btn.setAttribute("aria-expanded", String(open));
  $("manualHint").textContent=open ? "Tippen zum Zuklappen" : "Tippen zum Aufklappen";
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
  if (!r.ok) throw new Error("Serverfehler " + r.status + ": " + (await r.text()).slice(0,200));
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const fromDb = e => ({id:e.id,name:e.name,date:e.work_date,start:String(e.start_time).slice(0,5),end:String(e.end_time).slice(0,5),note:e.note||"",demo:!!e.is_demo,kind:e.kind||"ist",createdAt:e.created_at,updatedAt:e.updated_at});
function localAll(){ try{return JSON.parse(localStorage.getItem("stundenliste_entries")||"[]")}catch{return[]} }
function localSave(all){ localStorage.setItem("stundenliste_entries", JSON.stringify(all)); }

async function load(){
  const r = L.monthRange(month);
  if (shared){
    const rows = await rpc("list_entries",{p_code:groupCode(),p_from:r.loadStart,p_to:r.loadEnd});
    entries = (rows||[]).map(fromDb);
    try{ const cols = await rpc("list_colors",{p_code:groupCode()})||[];
      for (const c of cols) customColors[c.name.trim().toLowerCase()]=c.color;
    }catch{}
  } else {
    entries = localAll().filter(e => e.date >= r.loadStart && e.date < r.loadEnd);
  }
  render();
  if (typeof adminCode !== "undefined" && adminCode) renderPlanAdmin();
}
async function persist(entry){
  if (shared){
    const args={p_code:groupCode(),p_id:entry.id,p_name:entry.name,p_date:entry.date,p_start:entry.start,p_end:entry.end,p_note:entry.note,p_demo:entry.demo};
    try{ await rpc("upsert_entry",{...args,p_kind:entry.kind||"ist"}); }
    catch(err){ if ((entry.kind||"ist")==="plan") throw new Error("Plan-Import noch nicht eingerichtet: plan-entries.sql in Supabase ausführen."); await rpc("upsert_entry",args); }
  } else {
    const all = localAll(); const i = all.findIndex(e=>e.id===entry.id);
    if (i>=0) all[i]=entry; else all.push(entry); localSave(all);
  }
}
async function removeEntry(id){
  if (shared) await rpc("delete_entry",{p_code:groupCode(),p_id:id});
  else localSave(localAll().filter(e=>e.id!==id));
}
async function removeDemo(){
  if (shared) await rpc("delete_demo",{p_code:groupCode()});
  else localSave(localAll().filter(e=>!e.demo));
}
function demoEntries(){
  const d = n => month + "-" + String(n).padStart(2,"0");
  const now = new Date().toISOString();
  return [
    {id:uid(),name:"Alex (Demo)",date:d(3),start:"14:30",end:"18:00",note:"Demo",demo:true,createdAt:now,updatedAt:now},
    {id:uid(),name:"Sam (Demo)",date:d(3),start:"15:00",end:"18:00",note:"Demo – Kollision",demo:true,createdAt:now,updatedAt:now},
    {id:uid(),name:"Kim (Demo)",date:d(3),start:"22:00",end:"06:00",note:"Demo – Nachtschicht",demo:true,createdAt:now,updatedAt:now},
    {id:uid(),name:"Alex (Demo)",date:d(4),start:"06:00",end:"14:30",note:"Demo",demo:true,createdAt:now,updatedAt:now}
  ];
}

// ---------- Anzeige ----------
const monthEntries = () => entries.filter(e => e.date.startsWith(month) && (e.kind||"ist")==="ist");
const badIds = list => new Set([...L.conflictIds(list.filter(e=>(e.kind||"ist")==="ist")),
                                ...L.conflictIds(list.filter(e=>e.kind==="plan"))]);
function fmtDay(s){
  return new Date(s+"T12:00:00").toLocaleDateString("de-DE",{weekday:"long",day:"2-digit",month:"2-digit",year:"numeric"});
}

function fmtShortDay(s){
  return new Date(s+"T12:00:00").toLocaleDateString("de-DE",{weekday:"short",day:"2-digit",month:"2-digit",year:"numeric"});
}
function durationLabel(min){
  if (min < 60) return min + " Min.";
  const h=Math.floor(min/60), m=min%60;
  return m ? h + " Std. " + m + " Min." : h + " Std.";
}
function shiftLabel(e){
  const iv=L.interval(e);
  return e.start+"–"+e.end+(iv.overnight?" (+1 Tag)":"");
}
function noteChip(e){
  return e.note ? `<span class="areaChip">📍 ${esc(e.note)}</span>` : "";
}
function overlapLabel(pair){
  return pair.startDate===pair.endDate
    ? `${fmtShortDay(pair.startDate)} · ${pair.startTime}–${pair.endTime} Uhr`
    : `${fmtShortDay(pair.startDate)} ${pair.startTime} Uhr – ${fmtShortDay(pair.endDate)} ${pair.endTime} Uhr`;
}
function conflictTimeline(pair){
  const ia=L.interval(pair.a), ib=L.interval(pair.b);
  let min=Math.min(ia.start,ib.start), max=Math.max(ia.end,ib.end);
  min=Math.floor((min-30)/60)*60; max=Math.ceil((max+30)/60)*60;
  const span=Math.max(60,max-min);
  const pct=v=>Math.max(0,Math.min(100,(v-min)/span*100)).toFixed(2)+"%";
  const width=(a,b)=>Math.max(1.5,(b-a)/span*100).toFixed(2)+"%";
  const row=(e,iv)=>`<div class="timelineRow">
      <div class="timelineName"><span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span><span>${esc(e.name)}</span><small>${shiftLabel(e)}</small></div>
      <div class="timelineTrack" aria-hidden="true">
        <span class="timelineShift" style="left:${pct(iv.start)};width:${width(iv.start,iv.end)};background:${L.colorFor(e.name,customColors)}"></span>
        <span class="timelineOverlap" style="left:${pct(pair.start)};width:${width(pair.start,pair.end)}"></span>
      </div>
    </div>`;
  return `<div class="conflictTimeline" role="img" aria-label="Zeitstrahl: Überschneidung ${esc(overlapLabel(pair))}, ${durationLabel(pair.durationMin)}">
    ${row(pair.a,ia)}${row(pair.b,ib)}
    <div class="timelineAxis"><span>${esc(L.fmtDate(min*60000).slice(8,10)+"."+L.fmtDate(min*60000).slice(5,7)+".")}</span><strong>🔴 ${pair.startTime}–${pair.endTime}</strong><span>${durationLabel(pair.durationMin)}</span></div>
  </div>`;
}
function conflictCard(pair, opts={}){
  const type=pair.samePerson ? "Gleiche Person / Doppeleintrag" : "Zwei Personen gleichzeitig";
  const plan=pair.a.kind==="plan" || pair.b.kind==="plan";
  const entryLine=e=>`<div class="conflictPerson">
      <span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span>
      <span><strong>${esc(e.name)}</strong>${e.kind==="plan"?' <span class="badge plan">PLAN</span>':""}<br>
      <span class="conflictShift">${esc(fmtShortDay(e.date))} · ${shiftLabel(e)} Uhr</span> ${noteChip(e)}</span>
    </div>`;
  const focusIds=[pair.a.id,pair.b.id].filter(Boolean).join(",");
  return `<article class="conflictCard">
    <div class="conflictHead"><span class="conflictIcon" aria-hidden="true">⚠️</span><div>
      <strong>Überschneidung: ${esc(overlapLabel(pair))}</strong>
      <div class="conflictSub">${type} · <strong>${durationLabel(pair.durationMin)} doppelt belegt</strong>${plan?" · im Chef-Plan":""}</div>
    </div></div>
    <div class="conflictPeople">${entryLine(pair.a)}<div class="conflictVs" aria-hidden="true">×</div>${entryLine(pair.b)}</div>
    ${conflictTimeline(pair)}
    ${opts.focus!==false && focusIds ? `<button type="button" class="conflictJump" data-focus-ids="${esc(focusIds)}">👇 Zu den Einträgen springen</button>` : ""}
  </article>`;
}
const conflictPairByKey = new Map();
function conflictKey(pair){ return [pair.a.id,pair.b.id,pair.start].join("|"); }
function registerConflict(pair){ const key=conflictKey(pair); conflictPairByKey.set(key,pair); return key; }
function conflictMini(pair,currentId){
  const other=pair.a.id===currentId ? pair.b : pair.a;
  return `<button type="button" class="entryConflict" data-open-conflict="${esc(registerConflict(pair))}">
    <span>🔴 <strong>${pair.startTime}–${pair.endTime} Uhr</strong> (${durationLabel(pair.durationMin)}) mit <strong>${esc(other.name)}</strong> · ${shiftLabel(other)}</span>
    <span aria-hidden="true">›</span></button>`;
}
function conflictCompact(pair){
  return `<button type="button" class="conflictCompact" data-open-conflict="${esc(registerConflict(pair))}">
    <span class="conflictCompactIcon" aria-hidden="true">⚠️</span>
    <span class="conflictCompactMain"><strong>${esc(fmtShortDay(pair.startDate))} · ${pair.startTime}–${pair.endTime} Uhr</strong>
    <small>${esc(pair.a.name)} × ${esc(pair.b.name)} · ${durationLabel(pair.durationMin)} doppelt belegt</small></span>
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
    if (pair) showInfoModal(`<h2>⚠️ Kollision genau erklärt</h2>${conflictCard(pair)}<button type="button" class="primary modalOk" data-close-info>Verstanden</button>`);
    return;
  }
  const btn=ev.target.closest && ev.target.closest("[data-focus-ids]");
  if (btn){ closeInfoModal(); focusEntries(btn.dataset.focusIds); }
});

function render(){
  const [y,m] = month.split("-").map(Number);
  $("monthTitle").textContent = new Date(y,m-1,1).toLocaleDateString("de-DE",{month:"long",year:"numeric"});
  const all = monthEntries();
  const bad = badIds(entries);
  const monthAll = entries.filter(e=>e.date.startsWith(month) && (e.kind||"ist")==="ist"); // Chef-Plan nur in der Master-Analyse
  const persons = [...new Set(monthAll.map(e=>e.name))].sort((a,b)=>a.localeCompare(b,"de"));
  $("nameList").innerHTML = persons.map(p=>`<option value="${esc(p)}">`).join("");
  const pf = $("personFilter"), cur = pf.value;
  pf.innerHTML = `<option value="">Alle Personen</option>` + persons.map(p=>`<option ${p===cur?"selected":""}>${esc(p)}</option>`).join("");
  $("legend").innerHTML = persons.map(p=>`<span class="chip personChip"><span class="dot" style="background:${L.colorFor(p,customColors)}"></span><strong>${esc(p)}</strong> <button type="button" data-color-btn="${esc(p)}">🎨 Farbe</button></span>`).join("");
  $("legend").querySelectorAll("[data-color-btn]").forEach(btn=>btn.onclick=()=>{
    const name=btn.dataset.colorBtn;
    $("colorPalette").innerHTML = `<div class="card" style="margin:8px 0"><strong>Farbe für ${esc(name)}:</strong><div class="row wrap" style="margin-top:8px">` +
      L.PALETTE.map(c=>`<button type="button" data-swatch="${c}" style="background:${c};width:44px;height:44px;border-radius:50%;border:3px solid ${L.colorFor(name,customColors)===c?"#111":"#fff"};box-shadow:0 1px 4px rgba(0,0,0,.3)" aria-label="${c}"></button>`).join("") +
      `</div><label style="margin-top:10px">Eigene Farbe: <input type="color" id="customColorPick" value="${L.colorFor(name,customColors)}"></label></div>`;
    const save=async color=>{
      customColors[name.trim().toLowerCase()]=color;
      localStorage.setItem("stundenliste_colors",JSON.stringify(customColors));
      $("colorPalette").innerHTML="";
      render();
      if (shared){ try{ await rpc("set_color",{p_code:groupCode(),p_name:name,p_color:color}); }
        catch{ alert("Farbe nur auf diesem Gerät gespeichert."); } }
    };
    $("colorPalette").querySelectorAll("[data-swatch]").forEach(sw=>sw.onclick=()=>save(sw.dataset.swatch));
    $("customColorPick").onchange=e=>save(e.target.value);
  });

  const istPairs = L.conflictPairs(entries.filter(e=>(e.kind||"ist")==="ist"))
    .filter(pair=>pair.a.date.startsWith(month) || pair.b.date.startsWith(month) ||
      pair.startDate.startsWith(month) || pair.endDate.startsWith(month));
  const pairsByEntry = new Map();
  for (const pair of istPairs) for (const e of [pair.a,pair.b]){
    if (!pairsByEntry.has(e.id)) pairsByEntry.set(e.id,[]);
    pairsByEntry.get(e.id).push(pair);
  }
  $("conflicts").hidden = !istPairs.length;
  if (istPairs.length){
    const involved=[...new Set(istPairs.flatMap(pair=>[pair.a.name,pair.b.name]))]
      .sort((a,b)=>a.localeCompare(b,"de"));
    $("conflicts").innerHTML =
    `<div class="conflictsTitle"><strong>⚠️ ${istPairs.length} ${istPairs.length===1?"Kollision":"Kollisionen"} in diesem Monat</strong>
     <span>Rot markiert ist genau die doppelt belegte Zeit. Antippen zeigt die genaue Erklärung. Fehler gemacht? Hier kannst du die Einträge einer Person schnell korrigieren oder entfernen.</span></div>` +
    `<div class="correctBtnRow">` + involved.map(name=>
      `<button type="button" class="correctPersonBtn" data-correct-person="${esc(name)}">
        <span class="dot" style="background:${L.colorFor(name,customColors)}"></span>
        Einträge von ${esc(name)} korrigieren</button>`).join("") + `</div>` +
    istPairs.map(pair=>conflictCompact(pair)).join("");
  }

  const q = $("search").value.trim().toLowerCase();
  const filtered = entries.filter(e => (e.kind||"ist")==="ist" &&
    (!pf.value || e.name===pf.value) && (!q || (e.name+" "+e.note).toLowerCase().includes(q)));
  const [yy,mm] = month.split("-").map(Number);
  const daysInMonth = new Date(yy,mm,0).getDate();
  const allDates = Array.from({length:daysInMonth},(_,i)=>month+"-"+String(i+1).padStart(2,"0"));
  const segmentDates = new Set();
  for (const date of allDates)
    if (filtered.some(e=>L.daySegment(e,date))) segmentDates.add(date);
  const datesToShow = (!q && !pf.value) ? allDates : allDates.filter(d=>segmentDates.has(d));
  const typeName = {frueh:"Frühschicht",spaet:"Spätschicht",nacht:"Nachtschicht"};
  let html = `<div class="timelineHead" aria-hidden="true">
    <span class="timelineScale"><i style="left:0">00</i><i style="left:25%">06</i><i style="left:50%">12</i><i style="left:75%">18</i><i style="left:100%">24</i></span></div>`;
  for (const date of datesToShow){
    const segments = filtered.map(e=>({e,seg:L.daySegment(e,date)})).filter(x=>x.seg)
      .sort((a,b)=>a.seg.startMin-b.seg.startMin || a.e.name.localeCompare(b.e.name,"de"));
    const starting = segments.filter(x=>x.e.date===date);
    const dayNet = starting.reduce((sum,x)=>sum+L.netMinutes(L.interval(x.e).durationMin),0);
    const dayPairs = istPairs.filter(pair=>pair.startDate<=date && pair.endDate>=date &&
      segments.some(x=>x.e.id===pair.a.id || x.e.id===pair.b.id));
    const dObj = new Date(date+"T12:00:00");
    const dayNum = dObj.getDate()+".";
    const monthShort = dObj.toLocaleDateString("de-DE",{month:"short"}).replace(".","");
    const weekday = dObj.toLocaleDateString("de-DE",{weekday:"short"}).replace(".","");
    // Jede Schicht ist eine eigene ruhige Zeile: Name + normale Uhrzeiten
    // als Text, darunter nur ein dünner Farbbalken ohne Text/Emoji.
    // So wird nichts abgeschnitten und nichts verdeckt sich.
    const rowsHTML = segments.map(({e,seg})=>{
      const left=(seg.startMin/1440*100).toFixed(2), width=((seg.endMin-seg.startMin)/1440*100).toFixed(2);
      const myPairs=(pairsByEntry.get(e.id)||[]).filter(pair=>{
        const base=L.parseDate(date)/60000;
        return Math.min(pair.end,base+seg.endMin)>Math.max(pair.start,base+seg.startMin);
      });
      const base=L.parseDate(date)/60000;
      const segDur=Math.max(1,seg.endMin-seg.startMin);
      const overlaps=myPairs.map(pair=>{
        const a=Math.max(pair.start,base+seg.startMin), b=Math.min(pair.end,base+seg.endMin);
        if (b<=a) return "";
        return `<span class="barOverlap" style="left:${(((a-base)-seg.startMin)/segDur*100).toFixed(2)}%;width:${((b-a)/segDur*100).toFixed(2)}%"></span>`;
      }).join("");
      const timeLabel = seg.continuesBefore
        ? `↪ bis ${e.end} <small>(Nachtschicht ab ${e.start})</small>`
        : `${e.start}–${e.end}${seg.continuesAfter?' <small>+1 Tag ↦</small>':""}`;
      const plainTime = seg.continuesBefore ? `bis ${e.end}, Nachtschicht ab ${e.start}` : `${e.start} bis ${e.end}${seg.continuesAfter?", Folgetag":""}`;
      const conflictAttr = myPairs.length ? ` data-open-conflict="${esc(registerConflict(myPairs[0]))}"` : "";
      return `<div class="shiftRow ${myPairs.length?"hasConflict":""}" data-entry-segment="${esc(e.id)}" style="--person:${L.colorFor(e.name,customColors)}">
        <button type="button" class="shiftRowMain" data-entry-detail="${esc(e.id)}"
          aria-label="${esc(fmtDay(date))}: ${esc(e.name)}, ${esc(plainTime)}, ${typeName[L.shiftType(e)]}${myPairs.length?", mit Kollision":""}. Details anzeigen">
          <span class="shiftRowText"><span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span><strong class="shiftRowName">${esc(e.name)}</strong>${myPairs.length?' <span class="barWarn" aria-hidden="true">⚠️</span>':""}</span>
          <span class="shiftRowTime">${timeLabel}</span>
        </button>
        <button type="button" class="shiftTrackBtn" ${myPairs.length?conflictAttr:`data-entry-detail="${esc(e.id)}"`}
          aria-label="${myPairs.length?"Kollision genau erklären":"Details anzeigen"}: ${esc(e.name)}, ${esc(plainTime)}">
          <span class="shiftTrack" aria-hidden="true"><span class="shiftBar ${myPairs.length?"hasConflict":""} ${seg.continuesAfter?"contAfter":""} ${seg.continuesBefore?"contBefore":""}" style="left:${left}%;width:${width}%">${overlaps}</span>${seg.continuesBefore?'<span class="contArrow contArrowBefore">↪</span>':""}${seg.continuesAfter?'<span class="contArrow contArrowAfter">↦</span>':""}</span>
        </button>
      </div>`;
    }).join("");
    html += `<section class="dayTimeline ${dayPairs.length?"hasConflict":""} ${segments.length?"":"isEmpty"}" data-day="${date}">
      <div class="dateRail" aria-label="${esc(fmtDay(date))}"><strong>${esc(dayNum)}</strong><small>${esc(monthShort)} · ${esc(weekday)}</small></div>
      <div class="dayContent">
        <div class="dayTimelineMeta">${segments.length?`${starting.length} ${starting.length===1?"Schicht":"Schichten"} · ${L.hours(dayNet)} Std. netto`:"— frei —"}
          ${dayPairs.length?`<button type="button" class="dayConflictBtn" data-open-conflict="${esc(registerConflict(dayPairs[0]))}">⚠️ ${dayPairs.length===1?"Kollision":dayPairs.length+" Kollisionen"}</button>`:""}</div>
        ${segments.length?`<div class="shiftRows">${rowsHTML}</div>`:""}
      </div>
    </section>`;
  }
  $("list").innerHTML = datesToShow.length ? html : `<p class="empty">Keine Einträge gefunden.</p>`;


  // Zusammenfassung (ungefiltert)
  const byPerson = {}, byDay = {};
  for (const e of all){
    const min = L.interval(e).durationMin;
    byPerson[e.name] = byPerson[e.name] || {min:0,pause:0,net:0,n:0};
    byPerson[e.name].min+=min; byPerson[e.name].pause+=L.breakDeduction(min);
    byPerson[e.name].net+=L.netMinutes(min); byPerson[e.name].n++;
    byDay[e.date] = (byDay[e.date]||0) + L.netMinutes(min);
  }
  $("summary").innerHTML = persons.length ?
    `<p class="hint">ℹ️ Auf das Info-Symbol bei einer Person tippen für die Tages-Nachkontrolle: jeder gearbeitete Tag mit Brutto- und Netto-Stunden.</p>
     <table><tr><th>Person</th><th>Schichten</th><th>Brutto</th><th>Pause</th><th>Netto</th></tr>` +
    persons.filter(p=>byPerson[p]).map(p=>`<tr><td style="white-space:nowrap"><span class="dot" style="background:${L.colorFor(p,customColors)}"></span> <strong>${esc(p)}</strong> <button type="button" data-info-person="${esc(p)}" title="Tage von ${esc(p)} anzeigen" aria-label="Info zu ${esc(p)}" style="width:26px;height:26px;min-height:26px;padding:0;border-radius:50%;font-size:14px;line-height:1;vertical-align:middle">ℹ️</button> <button type="button" class="summaryCorrectBtn" data-correct-person="${esc(p)}">Korrigieren</button></td><td>${byPerson[p].n}</td><td>${L.hours(byPerson[p].min)}</td><td>−${L.hours(byPerson[p].pause)}</td><td><strong>${L.hours(byPerson[p].net)} Std.</strong></td></tr>`).join("") + `</table>
     <div id="personInfo"></div>`
    : `<p class="empty">Keine Daten.</p>`;
  $("summary").querySelectorAll("[data-info-person]").forEach(btn=>btn.onclick=()=>{
    const name=btn.dataset.infoPerson, box=$("personInfo");
    if (box.dataset.open===name){ box.innerHTML=""; box.dataset.open=""; return; }
    box.dataset.open=name;
    const rows=all.filter(e=>e.name===name).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
      .map(e=>{const d=L.interval(e).durationMin;
        return `<tr><td>${esc(fmtDay(e.date))}</td><td>${e.start}–${e.end}</td><td>${L.hours(d)} Std.</td><td>${L.breakDeduction(d)?"−"+L.breakDeduction(d)+" Min.":"–"}</td><td><strong>${L.hours(L.netMinutes(d))} Std.</strong></td></tr>`;}).join("");
    box.innerHTML=`<div class="card" style="margin:8px 0"><strong>Nachkontrolle: ${esc(name)}</strong>
      <table><tr><th>Tag</th><th>Zeit</th><th>Brutto</th><th>Pause</th><th>Netto</th></tr>${rows}
      <tr><td colspan="2"><strong>Summe</strong></td><td><strong>${L.hours(byPerson[name].min)} Std.</strong></td><td>−${L.hours(byPerson[name].pause)}</td><td><strong>${L.hours(byPerson[name].net)} Std.</strong></td></tr></table></div>`;
  });
  $("daySummary").innerHTML = Object.keys(byDay).sort().map(d=>
    `<div class="daySummaryRow"><span>${esc(fmtShortDay(d))}</span><strong>${L.hours(byDay[d])} Std. netto</strong></div>`).join("") || `<p class="empty">Keine Daten.</p>`;
}

// ---------- Aktionen ----------
function resetForm(){
  editingId = null; pendingConfirm = "";
  $("entryForm").reset(); $("fDate").value = today();
  $("fName").value = localStorage.getItem("stundenliste_name") || "";
  $("formTitle").textContent = "Oder Schicht einzeln eintragen"; $("submitBtn").textContent = "Eintragen";
  $("cancelEdit").hidden = true; $("formWarn").hidden = true;
}
$("entryForm").addEventListener("submit", async ev => {
  ev.preventDefault();
  const now = new Date().toISOString();
  const old = entries.find(e=>e.id===editingId);
  const entry = {id: editingId || uid(), name:$("fName").value.trim(), date:$("fDate").value,
    start:$("fStart").value, end:$("fEnd").value, note:$("fNote").value.trim(),
    demo: old ? old.demo : false, kind: old ? (old.kind||"ist") : "ist", createdAt: old ? old.createdAt : now, updatedAt: now};
  const conf = L.conflictsDetailedFor(entry,
    entries.filter(e=>(e.kind||"ist")===(entry.kind||"ist")));
  const dur = L.interval(entry).durationMin;
  const warnings = [];
  if (dur > 960) warnings.push("⚠️ Schicht über 16 Stunden – stimmt das?");
  else if (dur > 720) warnings.push("Schicht über 12 Stunden.");
  const sig = JSON.stringify(entry);
  if ((conf.length || warnings.length) && pendingConfirm !== sig){
    pendingConfirm = sig;
    $("formWarn").hidden = false;
    $("formWarn").innerHTML =
      (conf.length ? `<strong>⚠️ Diese Schicht überschneidet sich:</strong>` +
        conf.map(pair=>conflictCard(pair)).join("") : "") +
      warnings.map(w=>`<p>${esc(w)}</p>`).join("") +
      `<p><strong>Bitte prüfen.</strong> Nochmal tippen zum Trotzdem-Speichern.</p>`;
    $("submitBtn").textContent = "Trotzdem speichern";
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
    $("formTitle").textContent="Schicht ändern"; $("submitBtn").textContent="Änderung speichern"; $("cancelEdit").hidden=false;
    setManualOpen(true, true);
  }
  if (del && confirm("Eintrag wirklich löschen?")){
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
  const bad = badIds(entries);
  const n = monthEntries().filter(e=>bad.has(e.id)).length;
  return !n || confirm(`Achtung: ${n} Einträge mit Kollision in diesem Monat. Trotzdem exportieren?`);
}
$("exportCsv").onclick = () => {
  if (!exportGuard()) return;
  const rows = [["Name","Datum","Beginn","Ende","Brutto-Std.","Pause-Min.","Netto-Std.","Notiz"]];
  monthEntries().sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))
    .forEach(e=>{const d=L.interval(e).durationMin;rows.push([e.name,e.date,e.start,e.end,(d/60).toFixed(2).replace(".",","),L.breakDeduction(d),(L.netMinutes(d)/60).toFixed(2).replace(".",","),e.note]);});
  const csv = "\ufeff" + rows.map(r=>r.map(c=>`"${String(c).replace(/"/g,'""')}"`).join(";")).join("\n");
  const a=document.createElement("a"); a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));
  a.download="stundenliste-"+month+".csv"; a.click(); URL.revokeObjectURL(a.href);
};
$("copyText").onclick = async () => {
  if (!exportGuard()) return;
  const all = monthEntries().sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  let text = "Stundenliste " + $("monthTitle").textContent + "\n", last="";
  const totals={};
  for (const e of all){
    if (e.date!==last){ text += "\n" + fmtDay(e.date) + "\n"; last=e.date; }
    const d=L.interval(e).durationMin;
    text += `${e.start}–${e.end} ${e.name} (${L.hours(d)} Std. brutto${L.breakDeduction(d)?`, −${L.breakDeduction(d)} Min. Pause, ${L.hours(L.netMinutes(d))} Std. netto`:""})\n`;
    totals[e.name]=(totals[e.name]||0)+L.netMinutes(d);
  }
  text += "\nSummen (netto, nach Pausenabzug):\n" + Object.entries(totals).map(([n,m])=>`${n}: ${L.hours(m)} Std. netto`).join("\n");
  try{ await navigator.clipboard.writeText(text); alert("Text kopiert – jetzt in WhatsApp einfügen."); }
  catch{ prompt("Text kopieren:", text); }
};
$("printBtn").onclick = () => { if (exportGuard()) window.print(); };
$("loadDemo").onclick = async () => {
  if (!confirm("Demo-Einträge für diesen Monat laden?")) return;
  try{ for (const e of demoEntries()) await persist(e); await load(); }catch(err){ alert(err.message); }
};
$("deleteDemo").onclick = async () => {
  if (!confirm("Alle Demo-Einträge löschen?")) return;
  try{ await removeDemo(); await load(); }catch(err){ alert(err.message); }
};
$("saveCode").onclick = () => {
  const c = $("groupCode").value.trim(); if(!c) return;
  localStorage.setItem("stundenliste_code", c); start();
};

// ---------- Import ----------
let importCandidates = [];
$("impYear").value = new Date().getFullYear();
async function showImportPreview(){
  const year = +$("impYear").value || new Date().getFullYear();
  const fallbackName = $("impName").value.trim() || $("fName").value.trim() || localStorage.getItem("stundenliste_name") || "";
  const {entries:found, errors} = L.parseImport($("impText").value, year, fallbackName);
  importCandidates = found.map(e => ({...e, id:uid(), demo:false, kind:$("impKind").value}));
  let check = entries;
  if (importCandidates.length){
    const ds = importCandidates.map(c=>c.date).sort();
    const from = L.fmtDate(L.parseDate(ds[0]) - 2*86400000), to = L.fmtDate(L.parseDate(ds[ds.length-1]) + 2*86400000);
    try{ check = shared ? (await rpc("list_entries",{p_code:groupCode(),p_from:from,p_to:to})||[]).map(fromDb)
                        : localAll().filter(e=>e.date>=from && e.date<to); }catch{}
  }
  importCandidates = L.classifyImport(importCandidates, check);
  const allForConf = [...check.filter(e=>(e.kind||"ist")===$("impKind").value), ...importCandidates.filter(c=>!c.dup)];
  $("impPreview").innerHTML =
    (importCandidates.length ? importCandidates.map((c,i)=>{
      const confPairs = c.dup ? [] : L.conflictsDetailedFor(c,
        allForConf.filter(e=>e.id!==c.replaceId));
      const conf = confPairs.length > 0;
      const dup = c.dup;
      return `<div class="impItem ${conf?"conflict":""}" style="--person:${L.colorFor(c.name,customColors)}">
        <label class="impRow">
        <input type="checkbox" data-imp="${i}" ${dup?"":"checked"}>
        <span class="impMain"><span class="entryHead"><span class="dot" style="background:${L.colorFor(c.name,customColors)}"></span><strong>${esc(c.name)}</strong>${noteChip(c)}</span>
        <span class="impWhen">${esc(fmtShortDay(c.date))}</span>
        <span class="impTime">${shiftLabel(c)} Uhr · ${L.hours(L.interval(c).durationMin)} Std. brutto · ${L.hours(L.netMinutes(L.interval(c).durationMin))} Std. netto</span>
        ${conf?` <span class="badge red">⚠️ Kollision</span>`:""}${dup?` <span class="badge yellow">schon vorhanden – wird übersprungen</span>`:""}${c.sameDay?` <span class="badge yellow">Abweichung: vorher ${c.oldStart}–${c.oldEnd}, neu ${c.start}–${c.end}</span>`:""}</span></label>
        ${confPairs.map(pair=>conflictCard(pair,{focus:false})).join("")}
      </div>`;
    }).join("") : `<p class="empty">Keine Einträge erkannt. Prüfe Name, Datum und Zeiten im Text.</p>`) +
    (errors.length ? `<p class="warn">Nicht erkannt: ${errors.map(esc).join(" | ")}</p>` : "");
  $("impDoBtn").hidden = !importCandidates.length;
  const nDup=importCandidates.filter(c=>c.dup).length, nSame=importCandidates.filter(c=>c.sameDay).length;
  const nConf = importCandidates.filter(c=>!c.dup &&
    L.conflictsDetailedFor(c, allForConf.filter(e=>e.id!==c.replaceId)).length).length;
  $("impStatus").textContent = importCandidates.length ?
    importCandidates.length + " Einträge erkannt" + (nConf?`, ${nConf} mit Kollision (rot markiert)`:"") + (nDup?`, ${nDup} schon vorhanden und werden übersprungen`:"") + (nSame?`, ${nSame} Abweichungen zu vorhandenen Tagen`:"") + " – bitte prüfen." : "";
}
$("impPreviewBtn").onclick = showImportPreview;
$("impDoBtn").onclick = async () => {
  const chosenAll = [...document.querySelectorAll("[data-imp]:checked")].map(cb => importCandidates[+cb.dataset.imp]);
  const chosen = chosenAll.filter(c=>!c.dup);
  const skipped = chosenAll.length - chosen.length;
  if (!chosen.length) return alert(skipped ? "Alle ausgewählten Einträge sind schon vorhanden – nichts doppelt übernommen." : "Nichts ausgewählt.");
  const deviations = chosen.filter(c=>c.sameDay && c.replaceId);
  let overwrite = true;
  if (deviations.length){
    const list = deviations.map(c=>`${c.name} ${fmtDay(c.date)}: vorher ${c.oldStart}–${c.oldEnd}, neu ${c.start}–${c.end}`).join("\n");
    overwrite = confirm("Achtung, Abweichungen zu schon eingetragenen Tagen:\n\n" + list + "\n\nMit den neuen Zeiten überschreiben?\nOK = überschreiben, Abbrechen = alte Zeiten behalten.");
  }
  const finalChosen = overwrite ? chosen : chosen.filter(c=>!c.sameDay);
  const now = new Date().toISOString();
  try{
    for (const c of finalChosen) await persist({...c, id: c.replaceId || c.id, createdAt:now, updatedAt:now});
    month = (finalChosen[0]||chosen[0]).date.slice(0,7);
    $("impText").value=""; $("impPreview").innerHTML=""; $("impDoBtn").hidden=true;
    $("impStatus").textContent = finalChosen.length + " Einträge übernommen ✔" + (deviations.length&&overwrite?` ${deviations.length} Abweichungen überschrieben.`:"") + (deviations.length&&!overwrite?` ${deviations.length} Abweichungen nicht übernommen, alte Zeiten bleiben.`:"") + (skipped?` ${skipped} Duplikate übersprungen.`:"");
    await load();
  }catch(err){ alert(err.message); }
};
$("impImage").addEventListener("change", async ev => {
  const file = ev.target.files[0]; if (!file) return;
  if (!window.Tesseract){ $("impStatus").textContent = "Texterkennung konnte nicht geladen werden. Tipp: In der Fotos-App Text markieren, kopieren und oben einfügen."; return; }
  $("impStatus").textContent = "Screenshot wird gelesen … das kann auf dem Handy etwas dauern.";
  try{
    const {data} = await Tesseract.recognize(file, "deu+eng", {
      logger: m => { if (m.status === "recognizing text") $("impStatus").textContent = "Screenshot wird gelesen … " + Math.round(m.progress*100) + "%"; }
    });
    $("impText").value = data.text.trim();
    showImportPreview();
    if (!importCandidates.length) $("impStatus").textContent = "Text gelesen, aber keine Zeiten erkannt. Du kannst den Text oben korrigieren und erneut Vorschau tippen.";
  }catch(err){
    $("impStatus").textContent = "Bild konnte nicht gelesen werden. Tipp: In der Fotos-App Text markieren, kopieren und oben einfügen.";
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
      <span class="entryHead"><span class="dot" style="background:${L.colorFor(e.name,customColors)}"></span><strong>${esc(e.name)}</strong><span class="badge plan">PLAN</span>${noteChip(e)}</span>
      <span class="impWhen">${esc(fmtShortDay(e.date))}</span><span class="impTime">${shiftLabel(e)} Uhr</span></span>
      <button data-plandel="${e.id}">🗑️ Löschen</button></div>`
  ).join("") : `<p class="empty">Keine Plan-Einträge in diesem Monat.</p>`;
  el.querySelectorAll("[data-plandel]").forEach(b=>b.onclick=async()=>{
    if (!confirm("Plan-Eintrag löschen?")) return;
    try{ await removeEntry(b.dataset.plandel); await load(); }catch(err){ alert(err.message); }
  });
}
function showAdmin(){
  $("adminArea").hidden = !adminCode;
  if (adminCode) renderPlanAdmin();
  $("adminBtn").textContent = adminCode ? "Master aktiv – sperren" : "Master-Code eingeben";
}
$("adminBtn").onclick = async () => {
  if (adminCode){ adminCode=""; sessionStorage.removeItem("stundenliste_admin"); showAdmin(); return; }
  const code = prompt("Master-Code eingeben:"); if (!code) return;
  if (!shared){ alert("Master-Bereich geht nur mit Supabase-Datenbank."); return; }
  try{
    const ok = await rpc("admin_check",{p_admin:code});
    if (!ok) return alert("Falscher Master-Code oder Master-Code noch nicht eingerichtet (admin.sql ausführen).");
    adminCode = code; sessionStorage.setItem("stundenliste_admin", code); showAdmin();
  }catch(err){ alert("Master-Code noch nicht eingerichtet? admin.sql in Supabase ausführen. (" + err.message + ")"); }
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
    if (!dayPlan.length && !dayIst.length) continue;
    const lines = [];
    if (dayPlan.length){
      for (const pe of dayPlan){
        const gaps = L.planGaps(pe, ist);
        totalGap += gaps.reduce((s,g)=>s+g[1]-g[0],0);
        if (gaps.length) lines.push(`Offen laut Plan (${esc(pe.name)} ${pe.start}–${pe.end}): ` +
          gaps.map(g=>fmtMin(g[0])+"–"+fmtMin(g[1])).join(", "));
      }
      for (const ie of dayIst)
        if (!dayPlan.some(pe=>L.overlaps(ie,pe)))
          lines.push(`Ist ohne Plan: ${esc(ie.name)} ${ie.start}–${ie.end}`);
    } else {
      const gaps = L.uncovered(ist, date, from, to);
      totalGap += gaps.reduce((s,g)=>s+g[1]-g[0],0);
      if (gaps.length) lines.push("Offen: " + gaps.map(g=>fmtMin(g[0])+"–"+fmtMin(g[1])).join(", "));
    }
      html += `<div class="anaDay ${lines.length?"hasOpen":""}"><strong>${esc(fmtDay(date))}</strong>` +
      (lines.length ? `<div>${lines.join("<br>")}</div>` : `<div>✅ Keine offenen Plan-Zeiten an diesem Tag</div>`) + `</div>`;
  }
  const all = monthEntries();
  const totalMin = all.reduce((s,e)=>s+L.interval(e).durationMin,0);
  const inMonth=pair=>pair.a.date.startsWith(month)||pair.b.date.startsWith(month)||
    pair.startDate.startsWith(month)||pair.endDate.startsWith(month);
  const istPairs=L.conflictPairs(ist).filter(inMonth);
  const planPairs=L.conflictPairs(plan).filter(inMonth);
  $("anaResult").innerHTML =
    `<p><strong>${all.length} Ist-Schichten · ${L.hours(totalMin)} Std. · ${plan.filter(e=>e.date.startsWith(month)).length} Plan-Schichten · ${L.hours(totalGap)} Std. offen</strong></p>` +
    (istPairs.length?`<h3>⚠️ Kollisionen Ist (${istPairs.length})</h3>`+istPairs.map(pair=>conflictCard(pair)).join(""):"") +
    (planPairs.length?`<h3>⚠️ Kollisionen im Chef-Plan (${planPairs.length})</h3>`+planPairs.map(pair=>conflictCard(pair,{focus:false})).join(""):"") +
    (!istPairs.length&&!planPairs.length?`<p class="okBox">✅ Keine Kollisionen in Ist oder Chef-Plan in diesem Monat.</p>`:"") +
    (html || `<p class="empty">Keine Einträge in diesem Monat.</p>`);
};
$("setGroupCodeBtn").onclick = async () => {
  const nc = $("newGroupCode").value.trim();
  if (nc.length < 4) return alert("Neuer Code ist zu kurz.");
  if (!confirm("Gruppen-Code wirklich ändern? Alle Kollegen brauchen danach den neuen Code.")) return;
  try{
    await rpc("admin_set_group_code",{p_admin:adminCode,p_new_code:nc});
    localStorage.setItem("stundenliste_code", nc); $("newGroupCode").value="";
    alert("Gruppen-Code geändert ✔ Neuen Code an die Gruppe geben.");
  }catch(err){ alert(err.message); }
};
showAdmin();


// ---------- Schnell-Korrektur pro Person (1.5.0) ----------
// Fehler schnell wegmachen: alle Ist-Einträge einer Person im Monat,
// Auswahl, Vorschau + Bestätigung vor dem Löschen, danach Rückgängig.
// Chef-Plan-Einträge werden hier niemals angezeigt oder gelöscht.
let undoSnapshot = null;
let undoTimer = null;
function showUndoToast(count){
  let toast=$("undoToast");
  if (!toast){ toast=document.createElement("div"); toast.id="undoToast"; document.body.appendChild(toast); }
  toast.className="undoToast"; toast.hidden=false;
  toast.innerHTML=`<span>${count} ${count===1?"Eintrag":"Einträge"} gelöscht.</span>
    <button type="button" id="undoDeleteBtn">↩ Rückgängig</button>
    <button type="button" id="undoCloseBtn" aria-label="Hinweis schließen">✖</button>`;
  clearTimeout(undoTimer);
  undoTimer=setTimeout(()=>{ toast.hidden=true; undoSnapshot=null; },15000);
  $("undoCloseBtn").onclick=()=>{ toast.hidden=true; undoSnapshot=null; clearTimeout(undoTimer); };
  $("undoDeleteBtn").onclick=async()=>{
    const restore=undoSnapshot; if (!restore || !restore.length) return;
    undoSnapshot=null; clearTimeout(undoTimer); toast.hidden=true;
    try{
      for (const e of restore) await persist({...e,kind:"ist"});
      await load();
      alert(restore.length+" "+(restore.length===1?"Eintrag":"Einträge")+" wiederhergestellt ✔");
    }catch(err){ alert("Wiederherstellen nicht möglich: "+err.message); }
  };
}
function openEditForm(e){
  closeInfoModal(); editingId=e.id;
  $("fName").value=e.name; $("fDate").value=e.date; $("fStart").value=e.start; $("fEnd").value=e.end; $("fNote").value=e.note||"";
  $("formTitle").textContent="Schicht ändern"; $("submitBtn").textContent="Änderung speichern"; $("cancelEdit").hidden=false;
  setManualOpen(true,true);
}
function showPersonCorrection(name){
  const list=L.correctionEntries(entries,name,month);
  const colliding=L.collidingIds(entries);
  const monthLabel=new Date(month+"-15T12:00:00").toLocaleDateString("de-DE",{month:"long",year:"numeric"});
  const nColl=list.filter(e=>colliding.has(e.id)).length;
  const rows=list.map(e=>{
    const isColl=colliding.has(e.id);
    return `<div class="correctRow ${isColl?"hasConflict":""}" style="--person:${L.colorFor(e.name,customColors)}">
      <label class="correctRowMain">
        <input type="checkbox" data-correct-check="${esc(e.id)}" data-colliding="${isColl?"1":"0"}">
        <span class="correctRowText"><strong>${esc(fmtShortDay(e.date))}</strong>
          <span>${shiftLabel(e)} Uhr</span>${e.note?`<small>${esc(e.note)}</small>`:""}
          ${isColl?'<span class="badge red">⚠️ Kollision</span>':""}</span>
      </label>
      <button type="button" class="correctEditBtn" data-correct-edit="${esc(e.id)}">✏️ Ändern</button>
    </div>`;
  }).join("");
  showInfoModal(`<h2>Einträge von ${esc(name)} korrigieren</h2>
    <p class="hint">${esc(monthLabel)} · ${list.length} ${list.length===1?"Eintrag":"Einträge"}${nColl?` · davon ${nColl} mit Kollision`:""}. Chef-Plan-Einträge werden hier nicht angefasst.</p>
    ${list.length?`
    <div class="correctToolbar">
      <button type="button" id="correctSelectColliding" ${nColl?"":"disabled"}>Nur kollidierende auswählen (${nColl})</button>
      <button type="button" id="correctSelectAll">Alle auswählen</button>
      <button type="button" id="correctSelectNone">Auswahl aufheben</button>
    </div>
    <div class="correctList">${rows}</div>
    <div id="correctConfirm" hidden></div>
    <div class="correctActions">
      <button type="button" class="dangerBtn" id="correctDeleteSelected" disabled>Ausgewählte löschen</button>
      <button type="button" class="dangerBtn dangerOutline" id="correctDeleteAll">Alle Einträge von ${esc(name)} in diesem Monat löschen</button>
      <button type="button" data-close-info>Abbrechen</button>
    </div>`:`<p class="empty">Keine Einträge von ${esc(name)} in diesem Monat.</p>
    <button type="button" class="primary modalOk" data-close-info>Verstanden</button>`}`);
  if (!list.length) return;
  const checks=()=>[...document.querySelectorAll("[data-correct-check]")];
  const selected=()=>checks().filter(cb=>cb.checked)
    .map(cb=>list.find(e=>e.id===cb.dataset.correctCheck)).filter(Boolean);
  const refresh=()=>{
    const n=selected().length;
    const btn=$("correctDeleteSelected");
    btn.disabled=!n;
    btn.textContent=n?`Ausgewählte löschen (${n})`:"Ausgewählte löschen";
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
      <strong>⚠️ Wirklich ${targets.length} ${targets.length===1?"Eintrag":"Einträge"} von ${esc(name)} löschen?</strong>
      <ul>${targets.map(e=>`<li>${esc(fmtShortDay(e.date))} · ${shiftLabel(e)} Uhr${e.note?" · "+esc(e.note):""}</li>`).join("")}</ul>
      <p>Danach kannst du das Löschen noch kurz per „Rückgängig“ zurückholen.</p>
      <div class="row wrap">
        <button type="button" class="dangerBtn" id="correctDeleteYes">Ja, ${targets.length} löschen</button>
        <button type="button" id="correctDeleteNo">Nein, behalten</button>
      </div></div>`;
    box.scrollIntoView({behavior:"smooth",block:"center"});
    $("correctDeleteNo").onclick=()=>{ box.hidden=true; };
    $("correctDeleteYes").onclick=async()=>{
      const snapshot=targets.map(e=>({...e,kind:"ist"}));
      try{
        for (const e of targets) await removeEntry(e.id);
        undoSnapshot=snapshot;
        closeInfoModal();
        await load();
        showUndoToast(snapshot.length);
      }catch(err){ alert("Löschen nicht möglich: "+err.message); }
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
    <button type="button" class="modalClose" data-close-info aria-label="Schließen">✖</button>${html}</div>`;
  ov.onclick=ev=>{ if (ev.target===ov || ev.target.closest("[data-close-info]")) closeInfoModal(); };
}
function closeInfoModal(){ const ov=$("infoModal"); if (ov) ov.hidden=true; }
function showEntryDetail(id){
  const e=entries.find(x=>x.id===id); if(!e) return;
  const iv=L.interval(e);
  const typeIcon={frueh:"🌅 Frühschicht",spaet:"🌇 Spätschicht",nacht:"🌙 Nachtschicht"};
  const pairs=L.conflictsDetailedFor(e,entries.filter(x=>(x.kind||"ist")===(e.kind||"ist")));
  const created=e.createdAt?new Date(e.createdAt).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}):"";
  const edited=e.updatedAt&&e.createdAt&&e.updatedAt!==e.createdAt?" · bearbeitet":"";
  showInfoModal(`<div class="entryDetailHead"><span class="dot entryDot" style="background:${L.colorFor(e.name,customColors)}"></span>
      <div><h2>${esc(e.name)}</h2><p class="hint">${esc(fmtDay(e.date))} · ${typeIcon[L.shiftType(e)]}</p></div></div>
    <div class="entryTime">${e.start}<span aria-hidden="true">–</span>${e.end}${iv.overnight?' <span class="overnight">+1 Tag</span>':""}</div>
    ${e.note?`<p>${noteChip(e)}</p>`:""}
    <div class="metricGrid" aria-label="Stunden">
      <span><small>Brutto</small><strong>${L.hours(iv.durationMin)} Std.</strong></span>
      <span><small>Pause</small><strong>${L.breakDeduction(iv.durationMin)?"−"+L.breakDeduction(iv.durationMin)+" Min.":"–"}</strong></span>
      <span class="metricNet"><small>Netto</small><strong>${L.hours(L.netMinutes(iv.durationMin))} Std.</strong></span>
    </div>
    ${iv.durationMin>540?`<p class="meta">Pause darf z. B. 15 + 30 Min. aufgeteilt werden.</p>`:""}
    ${pairs.length?`<div class="entryConflicts"><strong>⚠️ Überschneidung${pairs.length>1?"en":""}:</strong>${pairs.map(pair=>conflictMini(pair,e.id)).join("")}</div>`:""}
    <p class="meta">eingetragen ${esc(created)}${edited}</p>
    <div class="row wrap">
      <button type="button" class="primary" id="detailEditBtn">✏️ Ändern</button>
      <button type="button" id="detailDeleteBtn">🗑️ Löschen</button>
    </div>`);
  $("detailEditBtn").onclick=()=>{
    closeInfoModal(); editingId=e.id;
    $("fName").value=e.name; $("fDate").value=e.date; $("fStart").value=e.start; $("fEnd").value=e.end; $("fNote").value=e.note;
    $("formTitle").textContent="Schicht ändern"; $("submitBtn").textContent="Änderung speichern"; $("cancelEdit").hidden=false;
    setManualOpen(true,true);
  };
  $("detailDeleteBtn").onclick=async()=>{
    if (!confirm("Eintrag wirklich löschen?")) return;
    try{ await removeEntry(e.id); closeInfoModal(); await load(); }catch(err){ alert(err.message); }
  };
}
function showCollisionHelp(){
  showInfoModal(`<h2>⚠️ Kollisionen verstehen</h2>
    <p>Eine Kollision heißt: Zwei Schichten überschneiden sich. Die App zeigt jetzt genau, <strong>wer</strong> betroffen ist, <strong>wann</strong> die Überschneidung beginnt und endet und <strong>wie lange</strong> sie dauert.</p>
    ${exampleConflictCard()}
    <ul class="helpList">
      <li>🔴 Das rote Stück im Zeitstrahl ist die doppelt belegte Zeit.</li>
      <li>👇 „Zu den Einträgen springen“ bringt dich direkt zu den beiden Schichten.</li>
      <li>🗓️ In der Tagesliste steht jede Schicht als eigene Zeile mit vollem Namen und Uhrzeiten; darunter zeigt ein dünner Farbbalken von 00 bis 24 Uhr die Lage. Antippen zeigt alle Details.</li>
      <li>🌙 Nachtschicht: Abends steht z. B. „22:00–06:00 +1 Tag ↦“, am Folgetag morgens „↪ bis 06:00“.</li>
      <li>✅ Ablösung zur gleichen Uhrzeit, z. B. 07:00 Ende und 07:00 Beginn, ist keine Kollision.</li>
      <li>🌙 Nachtschichten über Mitternacht werden mit beiden Daten gezeigt. Die Farbe läuft mit ↦ am Abend und ↪ am Folgetag weiter.</li>
      <li>🧹 <strong>Fehler schnell wegmachen:</strong> In der Kollisionsliste oder Zusammenfassung auf „Einträge von … korrigieren“ tippen. Dort nur kollidierende oder alle Einträge der Person auswählen, Vorschau prüfen, löschen – und bei Bedarf per „Rückgängig“ zurückholen. Chef-Plan-Einträge bleiben unberührt.</li>
    </ul>
    <button type="button" class="primary modalOk" data-close-info>Verstanden</button>`);
}
function showWhatsNew(){
  showInfoModal(`<div class="whatsNewBadge">✨ Das ist neu</div>
    <h2>Stundenliste ${APP_VERSION}</h2>
    <ul class="helpList">
      <li>🧹 <strong>Schnell-Korrektur pro Person:</strong> Hat jemand viele falsche Einträge oder Kollisionen? In der Kollisionsliste oder Zusammenfassung auf „Einträge von … korrigieren“ tippen, nur kollidierende oder alle auswählen, Vorschau prüfen und löschen. Danach gibt es kurz einen <strong>Rückgängig</strong>-Knopf.</li>
      <li>🗓️ <strong>Schmale Datumsleiste links:</strong> Tag, Monat und Wochentag stehen kompakt am Rand, die Schichten behalten fast die volle Breite.</li>
      <li>🌙 <strong>Farb-Fortsetzung über Mitternacht:</strong> Die Nachtschicht-Farbe läuft mit ↦ am Abend und ↪ am Folgetag weiter, z. B. 22:00–06:00.</li>
      <li>⚠️ <strong>Kollisionen bleiben rot markiert</strong> und lassen sich weiterhin exakt erklären. Chef-Plan-Einträge werden bei der Korrektur nie angefasst.</li>
    </ul>
    ${exampleConflictCard()}
    <div class="row wrap">
      <button type="button" class="primary" id="whatsNewHelp">▶ Kollisionen kurz erklären</button>
      <button type="button" data-close-info>✅ Verstanden</button>
    </div>`);
  const btn=$("whatsNewHelp"); if (btn) btn.onclick=showCollisionHelp;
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
  el.innerHTML=`<div class="versionHead"><strong>🏷️ Stundenliste ${APP_VERSION}</strong>
    <span>Große Zahl = Umbruch · mittlere = neue Funktion · kleine = Fix/Verbesserung</span></div>`+
    CHANGELOG.map(([v,text])=>`<div class="versionRow"><strong>${v}</strong><span>${esc(text)}</span></div>`).join("");
  const help=$("collisionHelpBtn"); if (help) help.onclick=showCollisionHelp;
  const neu=$("whatsNewBtn"); if (neu) neu.onclick=showWhatsNew;
}
renderVersion();

// ---------- Start ----------
async function start(){
  if (shared && !groupCode()){ $("codeBox").hidden=false; $("app").hidden=true; return; }
  $("codeBox").hidden=true; $("app").hidden=false;
  if (!shared){
    $("modeBanner").hidden=false;
    $("modeBanner").textContent="Demo-Modus: Einträge bleiben nur auf diesem Gerät. Für den gemeinsamen Team-Link Supabase einrichten (README).";
    if (!localStorage.getItem("stundenliste_seeded")){
      localSave([...localAll(), ...demoEntries()]); localStorage.setItem("stundenliste_seeded","1");
    }
  }
  resetForm();
  try{ await load(); maybeShowWhatsNew(); }
  catch(err){
    if (shared && /falscher Gruppen-Code|401|403/.test(err.message)){
      localStorage.removeItem("stundenliste_code"); alert("Gruppen-Code falsch. Bitte erneut eingeben."); start();
    } else alert(err.message);
  }
}
start();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js?v=25").catch(()=>{});
