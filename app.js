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
  $("legend").innerHTML = persons.map(p=>`<span class="chip"><span class="dot" style="background:${L.colorFor(p,customColors)}"></span>${esc(p)} <button type="button" data-color-btn="${esc(p)}">🎨 Farbe</button></span>`).join("");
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

  const monthBad = monthAll.filter(e=>bad.has(e.id));
  $("conflicts").hidden = !monthBad.length;
  if (monthBad.length) $("conflicts").innerHTML = `<strong>⚠️ ${monthBad.length} Einträge mit Kollision</strong> – bitte vor dem Abgeben klären:<br>` +
    monthBad.map(e=>`${esc(fmtDay(e.date))}: ${esc(e.name)} ${e.start}–${e.end}`).join("<br>");

  const q = $("search").value.trim().toLowerCase();
  const shown = monthAll.filter(e => (!pf.value || e.name===pf.value) && (!q || (e.name+" "+e.note).toLowerCase().includes(q)))
                   .sort((a,b)=> (a.date+a.start).localeCompare(b.date+b.start));
  let html = "", lastDay = "";
  for (const e of shown){
    if (e.date !== lastDay){ html += `<h3 class="day">${esc(fmtDay(e.date))}</h3>`; lastDay = e.date; }
    const iv = L.interval(e);
    const badges = [
      bad.has(e.id) ? `<span class="badge red">Kollision</span>` : "",
      iv.durationMin > 960 ? `<span class="badge red">über 16 Std.</span>` : iv.durationMin > 720 ? `<span class="badge yellow">über 12 Std.</span>` : "",
      (e.kind==="plan" ? `<span class="badge plan">PLAN</span>` : "") + (e.demo ? `<span class="badge demo">Demo</span>` : "")
    ].join(" ");
    const created = e.createdAt ? new Date(e.createdAt).toLocaleString("de-DE",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}) : "";
    const edited = e.updatedAt && e.createdAt && e.updatedAt !== e.createdAt ? " · bearbeitet" : "";
    html += `<div class="entry ${bad.has(e.id)?"conflict":""}" style="border-left-color:${L.colorFor(e.name,customColors)}">
      <div><strong>${esc(e.name)}</strong> ${badges}<br>
      ${e.start}–${e.end}${iv.overnight?" (+1 Tag)":""} · ${L.hours(iv.durationMin)} Std. brutto${L.breakDeduction(iv.durationMin)?` − ${L.breakDeduction(iv.durationMin)} Min. Pause = <strong>${L.hours(L.netMinutes(iv.durationMin))} Std. netto</strong>${iv.durationMin>540?` <span class="meta">(Pause darf z. B. 15 + 30 Min. aufgeteilt werden)</span>`:""}`:""}
      ${e.note?`<br>${esc(e.note)}`:""}
      <div class="meta">eingetragen ${esc(created)}${edited}</div></div>
      <div class="actions"><button data-edit="${e.id}">Ändern</button><button data-del="${e.id}">Löschen</button></div>
    </div>`;
  }
  $("list").innerHTML = html || `<p class="empty">Noch keine Einträge in diesem Monat.</p>`;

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
    persons.filter(p=>byPerson[p]).map(p=>`<tr><td style="white-space:nowrap"><span class="dot" style="background:${L.colorFor(p,customColors)}"></span> <strong>${esc(p)}</strong> <button type="button" data-info-person="${esc(p)}" title="Tage von ${esc(p)} anzeigen" aria-label="Info zu ${esc(p)}" style="width:26px;height:26px;min-height:26px;padding:0;border-radius:50%;font-size:14px;line-height:1;vertical-align:middle">ℹ️</button></td><td>${byPerson[p].n}</td><td>${L.hours(byPerson[p].min)}</td><td>−${L.hours(byPerson[p].pause)}</td><td><strong>${L.hours(byPerson[p].net)} Std.</strong></td></tr>`).join("") + `</table>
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
  $("daySummary").innerHTML = Object.keys(byDay).sort().map(d=>`${esc(fmtDay(d))}: <strong>${L.hours(byDay[d])} Std. netto</strong>`).join("<br>") || `<p class="empty">Keine Daten.</p>`;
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
  const conf = L.conflictsFor(entry, entries);
  const dur = L.interval(entry).durationMin;
  const warnings = [];
  if (conf.length) warnings.push("⚠️ Kollision mit " + conf.map(c=>`${c.name} (${fmtDay(c.date)} ${c.start}–${c.end})`).join(", "));
  if (dur > 960) warnings.push("⚠️ Schicht über 16 Stunden – stimmt das?");
  else if (dur > 720) warnings.push("Schicht über 12 Stunden.");
  const sig = JSON.stringify(entry);
  if (warnings.length && pendingConfirm !== sig){
    pendingConfirm = sig;
    $("formWarn").hidden = false;
    $("formWarn").textContent = warnings.join(" ") + " Nochmal tippen zum Trotzdem-Speichern.";
    $("submitBtn").textContent = "Trotzdem speichern";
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
      const conf = !c.dup && L.conflictsFor(c, allForConf).length > 0;
      const dup = c.dup;
      return `<label class="impRow ${conf?"conflict":""}" style="border-left-color:${L.colorFor(c.name,customColors)}">
        <input type="checkbox" data-imp="${i}" ${dup?"":"checked"}>
        <span><strong>${esc(c.name)}</strong> · ${esc(fmtDay(c.date))}<br>${c.start}–${c.end} · ${L.hours(L.interval(c).durationMin)} Std.${c.note?" · "+esc(c.note):""}
        ${conf?` <span class="badge red">Kollision</span>`:""}${dup?` <span class="badge yellow">schon vorhanden – wird übersprungen</span>`:""}${c.sameDay?` <span class="badge yellow">Abweichung: vorher ${c.oldStart}–${c.oldEnd}, neu ${c.start}–${c.end}</span>`:""}</span></label>`;
    }).join("") : `<p class="empty">Keine Einträge erkannt. Prüfe Name, Datum und Zeiten im Text.</p>`) +
    (errors.length ? `<p class="warn">Nicht erkannt: ${errors.map(esc).join(" | ")}</p>` : "");
  $("impDoBtn").hidden = !importCandidates.length;
  const nDup=importCandidates.filter(c=>c.dup).length, nSame=importCandidates.filter(c=>c.sameDay).length;
  $("impStatus").textContent = importCandidates.length ?
    importCandidates.length + " Einträge erkannt" + (nDup?`, ${nDup} schon vorhanden und werden übersprungen`:"") + (nSame?`, ${nSame} Abweichungen zu vorhandenen Tagen`:"") + " – bitte prüfen." : "";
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
    `<div class="impRow" style="border-left-color:${L.colorFor(e.name,customColors)}"><span style="flex:1"><strong>${esc(e.name)}</strong> · ${esc(fmtDay(e.date))}<br>${e.start}–${e.end}${e.note?" · "+esc(e.note):""}</span><button data-plandel="${e.id}">Löschen</button></div>`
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
    for (const e of [...dayPlan, ...dayIst]) if (bad.has(e.id))
      lines.push(`⚠️ Kollision: ${esc(e.name)} ${e.start}–${e.end}${e.kind==="plan"?" (Plan)":""}`);
    if (dayPlan.length){
      for (const pe of dayPlan){
        const gaps = L.planGaps(pe, ist);
        totalGap += gaps.reduce((s,g)=>s+g[1]-g[0],0);
        if (gaps.length) lines.push(`Offen laut Plan (${esc(pe.name)} ${pe.start}–${pe.end}): ` +
          gaps.map(g=>fmtMin(g[0])+"–"+fmtMin(g[1])).join(", "));
      }
      for (const ie of dayIst)
        if (!dayPlan.some(pe=>L.overlaps(L.interval(ie),L.interval(pe))))
          lines.push(`Ist ohne Plan: ${esc(ie.name)} ${ie.start}–${ie.end}`);
    } else {
      const gaps = L.uncovered(ist, date, from, to);
      totalGap += gaps.reduce((s,g)=>s+g[1]-g[0],0);
      if (gaps.length) lines.push("Offen: " + gaps.map(g=>fmtMin(g[0])+"–"+fmtMin(g[1])).join(", "));
    }
    html += `<div class="impRow ${lines.length?"conflict":""}"><span><strong>${esc(fmtDay(date))}</strong><br>` +
      (lines.length ? lines.join("<br>") : "✅ Plan erfüllt, keine Kollision") + `</span></div>`;
  }
  const all = monthEntries();
  const totalMin = all.reduce((s,e)=>s+L.interval(e).durationMin,0);
  $("anaResult").innerHTML =
    `<p><strong>${all.length} Ist-Schichten · ${L.hours(totalMin)} Std. · ${plan.filter(e=>e.date.startsWith(month)).length} Plan-Schichten · ${L.hours(totalGap)} Std. offen</strong></p>` +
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
  try{ await load(); }
  catch(err){
    if (shared && /falscher Gruppen-Code|401|403/.test(err.message)){
      localStorage.removeItem("stundenliste_code"); alert("Gruppen-Code falsch. Bitte erneut eingeben."); start();
    } else alert(err.message);
  }
}
start();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(()=>{});
