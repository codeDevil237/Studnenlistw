// Reine Logik der Stundenliste – im Browser und in Tests nutzbar.
(function (root) {
  const PALETTE = ["#2563eb","#dc2626","#059669","#d97706","#7c3aed","#db2777","#0891b2","#65a30d","#ea580c","#4f46e5","#0d9488","#b45309"];
  const dayMs = 86400000;
  function parseDate(s){ const [y,m,d]=s.split("-").map(Number); return Date.UTC(y,m-1,d); }
  function fmtDate(ms){ const d=new Date(ms); return d.toISOString().slice(0,10); }
  function minutes(t){ const [h,m]=t.split(":").map(Number); return h*60+m; }
  // Absolute Minuten ab Epoche; Nachtschicht endet am Folgetag.
  function interval(e){
    const base = parseDate(e.date)/60000;
    const start = base + minutes(e.start);
    let end = base + minutes(e.end);
    if (minutes(e.end) <= minutes(e.start)) end += 1440;
    return {start, end, durationMin: end-start, overnight: minutes(e.end) <= minutes(e.start)};
  }
  function overlaps(a,b){ const x=interval(a), y=interval(b); return x.start < y.end && y.start < x.end; }
  function conflictsFor(entry, entries){
    return entries.filter(e => e.id !== entry.id && overlaps(entry,e));
  }
  function conflictIds(entries){
    const ids = new Set();
    for (let i=0;i<entries.length;i++) for (let j=i+1;j<entries.length;j++)
      if (overlaps(entries[i],entries[j])) { ids.add(entries[i].id); ids.add(entries[j].id); }
    return ids;
  }
  function colorFor(name){
    let h=0; const s=name.trim().toLowerCase();
    for (let i=0;i<s.length;i++) h=(h*31 + s.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }
  function hours(min){ return (min/60).toLocaleString("de-DE",{minimumFractionDigits:0,maximumFractionDigits:2}); }
  function monthRange(ym){ // "2026-12" -> [start,end) als Datumsstrings, mit Puffer für Kollisionen
    const [y,m]=ym.split("-").map(Number);
    const start=Date.UTC(y,m-1,1), end=Date.UTC(y,m,1);
    return {start:fmtDate(start), end:fmtDate(end), loadStart:fmtDate(start-2*dayMs), loadEnd:fmtDate(end+dayMs)};
  }
  const api={PALETTE,parseDate,fmtDate,minutes,interval,overlaps,conflictsFor,conflictIds,colorFor,hours,monthRange};
  if (typeof module!=="undefined") module.exports=api; else root.StundenLogik=api;
})(typeof window!=="undefined"?window:globalThis);
