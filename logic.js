// Reine Logik der Stundenliste – im Browser und in Tests nutzbar.
(function (root) {
  // Schwarz ist fest für LBH (Lebenshilfe) reserviert und steht
  // deshalb nicht in der Personen-Farbpalette.
  const LBH_COLOR = "#000000";
  const PALETTE = ["#2563eb","#dc2626","#059669","#d97706","#7c3aed","#db2777","#0891b2","#65a30d","#ea580c","#4f46e5","#0d9488","#b45309","#be185d","#15803d","#1d4ed8","#a21caf","#c2410c","#0369a1","#4d7c0f","#9333ea"];
  // Schwarz und Fast-Schwarz sind für LBH reserviert, keine Person
  // darf diese Farbe wählen (sonst wäre sie von LBH nicht zu trennen).
  function isReservedColor(color){
    const c=String(color||"").trim().toLowerCase();
    if (c==="black") return true;
    let rgb=null;
    const hex=c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (hex){
      const h=hex[1].length===3 ? hex[1].split("").map(x=>x+x).join("") : hex[1];
      rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16));
    } else {
      const m=c.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
      if (m) rgb=[+m[1],+m[2],+m[3]];
    }
    return !!rgb && Math.max(...rgb)<=48;
  }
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
  function dateTimeFromMinutes(absMin){
    const day=Math.floor(absMin/1440), minute=absMin-day*1440;
    return {date:fmtDate(day*dayMs), time:String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0"), minute};
  }
  // Exaktes Überschneidungsfenster zweier Schichten (absolute Minuten).
  // Ablösung Ende = Beginn ergibt null, Nachtschichten laufen über Mitternacht.
  function overlapInfo(a,b){
    const x=interval(a), y=interval(b);
    const start=Math.max(x.start,y.start), end=Math.min(x.end,y.end);
    if (end<=start) return null;
    const from=dateTimeFromMinutes(start), to=dateTimeFromMinutes(end);
    return {start,end,durationMin:end-start,
      startDate:from.date,startTime:from.time,endDate:to.date,endTime:to.time,
      samePerson:String(a.name||"").trim().toLowerCase()===String(b.name||"").trim().toLowerCase()};
  }
  // Sichtbares Stück einer Schicht an einem Kalendertag (Minuten 0–1440).
  // Nachtschichten werden am Starttag bis 24:00 und am Folgetag ab 00:00 gezeigt.
  function daySegment(entry, date){
    const iv=interval(entry), base=parseDate(date)/60000;
    const start=Math.max(iv.start,base), end=Math.min(iv.end,base+1440);
    if (end<=start) return null;
    return {startMin:start-base,endMin:end-base,
      continuesBefore:iv.start<base,continuesAfter:iv.end>base+1440};
  }
  // Exakte Geometrie einer 24-Stunden-Tagesleiste. Keine Mindestbreite:
  // left = Startminute/1440, width = Segmentdauer/1440 (jeweils in Prozent).
  function dayTimelineGeometry(startMin,endMin){
    const start=Math.max(0,Math.min(1440,startMin));
    const end=Math.max(start,Math.min(1440,endMin));
    return {startMin:start,endMin:end,durationMin:end-start,
      leftPct:start/1440*100,widthPct:(end-start)/1440*100};
  }
  function entryDayGeometry(entry,date){
    const seg=daySegment(entry,date);
    return seg ? {...seg,...dayTimelineGeometry(seg.startMin,seg.endMin)} : null;
  }
  // Absolutes Intervall auf einen Kalendertag zuschneiden (Kollisionsleiste).
  function intervalDayGeometry(iv,date){
    const base=parseDate(date)/60000;
    const start=Math.max(iv.start,base), end=Math.min(iv.end,base+1440);
    if (end<=start) return null;
    return dayTimelineGeometry(start-base,end-base);
  }
  function shiftType(entry){
    const start=minutes(entry.start);
    if (start>=240 && start<660) return "frueh";
    if (start>=660 && start<1080) return "spaet";
    return "nacht";
  }
  // Beschriftung des an einem Tag sichtbaren Schichtstücks. Wichtig:
  // Auf der Morgens-Fortsetzung steht die Endzeit, nie die Startzeit
  // des Vorabends; auf dem Abend-Startsegment steht die Startzeit.
  function segmentTimeLabel(entry, segment){
    if (segment.continuesBefore && segment.continuesAfter)
      return "↪ " + entry.start + "–" + entry.end + " ↦";
    if (segment.continuesBefore) return "↪ bis " + entry.end;
    if (segment.continuesAfter) return "ab " + entry.start + " ↦";
    return entry.start + "–" + entry.end;
  }
  // Segmente so auf Spuren verteilen, dass sich nichts überdeckt.
  // Ablösung Ende = Beginn darf dieselbe Spur teilen.
  function assignLanes(items){
    const lanes=[];
    for (const item of items){
      let lane=lanes.findIndex(l=>l.every(x=>x.seg.endMin<=item.seg.startMin));
      if (lane<0){ lanes.push([]); lane=lanes.length-1; }
      lanes[lane].push(item);
    }
    return lanes;
  }
  function conflictPairs(entries){
    const pairs=[];
    for (let i=0;i<entries.length;i++) for (let j=i+1;j<entries.length;j++){
      const info=overlapInfo(entries[i],entries[j]);
      if (info) pairs.push({a:entries[i],b:entries[j],...info});
    }
    return pairs.sort((p,q)=>p.start-q.start || String(p.a.name).localeCompare(String(q.a.name),"de"));
  }
  function conflictsFor(entry, entries){
    return entries.filter(e => e.id !== entry.id && overlaps(entry,e));
  }
  function conflictsDetailedFor(entry, entries){
    return entries.filter(e => e.id !== entry.id)
      .map(other=>{ const info=overlapInfo(entry,other); return info ? {a:entry,b:other,...info} : null; })
      .filter(Boolean)
      .sort((p,q)=>p.start-q.start);
  }
  // Schnell-Korrektur: nur Ist-Einträge einer Person im gewählten Monat,
  // chronologisch. Chef-Plan-Einträge kommen hier niemals hinein.
  function correctionEntries(entries, name, month){
    const key=String(name||"").trim().toLowerCase();
    return entries.filter(e=>(e.kind||"ist")==="ist" &&
      String(e.name||"").trim().toLowerCase()===key &&
      String(e.date||"").startsWith(month))
      .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  }
  // IDs der Einträge, die mit mindestens einer anderen Ist-Schicht kollidieren.
  function collidingIds(entries){
    return conflictIds(entries.filter(e=>(e.kind||"ist")==="ist"));
  }
  function conflictIds(entries){
    const ids = new Set();
    for (let i=0;i<entries.length;i++) for (let j=i+1;j<entries.length;j++)
      if (overlaps(entries[i],entries[j])) { ids.add(entries[i].id); ids.add(entries[j].id); }
    return ids;
  }
  function colorFor(name, custom){
    const key=name.trim().toLowerCase();
    // Früher gewähltes Schwarz wird nicht mehr angezeigt: Die Person
    // bekommt ihre feste Palettenfarbe, LBH bleibt allein schwarz.
    if (custom && custom[key] && !isReservedColor(custom[key])) return custom[key];
    let h=0; const s=key;
    for (let i=0;i<s.length;i++) h=(h*31 + s.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }
  function hours(min){ return (min/60).toLocaleString("de-DE",{minimumFractionDigits:0,maximumFractionDigits:2}); }
  function monthRange(ym){ // "2026-12" -> [start,end) als Datumsstrings, mit Puffer für Kollisionen
    const [y,m]=ym.split("-").map(Number);
    const start=Date.UTC(y,m-1,1), end=Date.UTC(y,m,1);
    return {start:fmtDate(start), end:fmtDate(end), loadStart:fmtDate(start-2*dayMs), loadEnd:fmtDate(end+dayMs)};
  }
  // Übersicht (1.14.1, Bobbys Korrektur): Nur Fokus-Monat plus
  // vorheriger Monat, niemals der Folgemonat (es wird nicht
  // vorgeplant). Fokus steht zuerst und prominent. Vorheriger
  // bleibt nur bis zum 20. des Fokus-Monats in der Standard-
  // Übersicht (z. B. Dezember bis 20.01.), danach ausgeblendet,
  // aber über ◀ erreichbar – Daten werden nie gelöscht. Vor
  // Dezember 2026 wird nichts gezeigt (App-Start, kein November).
  // months/dates chronologisch (Summen/Abdeckung), displayMonths
  // Anzeige-Reihenfolge: Fokus, vorheriger (falls sichtbar).
  const OVERVIEW_FIRST_MONTH = "2026-12";
  function overviewRange(ym, todayStr){
    const [y,m]=ym.split("-").map(Number);
    const fmt=(yy,mm)=>yy+"-"+String(mm).padStart(2,"0");
    const shift=off=>{const d=new Date(Date.UTC(y,m-1+off,1));return fmt(d.getUTCFullYear(),d.getUTCMonth()+1);};
    const prev=shift(-1), focus=ym;
    const today = todayStr || fmtDate(Date.now());
    const prevBeforeStart = prev < OVERVIEW_FIRST_MONTH;
    const prevVisibleUntil = focus+"-20";
    const prevShown = !prevBeforeStart && today <= prevVisibleUntil;
    const months = prevShown ? [prev,focus] : [focus];
    const displayMonths = prevShown ? [focus,prev] : [focus];
    const monthDates={};
    for (const mm of months){
      const [yy,mo]=mm.split("-").map(Number);
      const list=[];
      for(let t=Date.UTC(yy,mo-1,1);t<Date.UTC(yy,mo,1);t+=dayMs) list.push(fmtDate(t));
      monthDates[mm]=list;
    }
    const dates = months.flatMap(mm=>monthDates[mm]);
    const start=dates[0];
    const end=fmtDate(Date.UTC(y,m,1));
    return {months, displayMonths, monthDates, prev, focus,
      prevShown, prevBeforeStart, prevVisibleUntil, start, end,
      loadStart:fmtDate(parseDate(start)-2*dayMs),
      loadEnd:fmtDate(parseDate(end)+dayMs), dates};
  }
  // ---- Import aus kopiertem Text / OCR ----
  function normTime(t){
    t=t.trim();
    let h,m;
    if (/^\d{3,4}$/.test(t)){ const s=t.padStart(4,"0"); h=+s.slice(0,2); m=+s.slice(2); }
    else if (/[:.]/.test(t)){ const p=t.split(/[:.]/); h=+p[0]; m=+p[1]; }
    else { h=+t; m=0; }
    if (h>23||m>59) return null;
    return String(h).padStart(2,"0")+":"+String(m).padStart(2,"0");
  }
  const WEEKDAYS=/\b(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|mo|di|mi|do|fr|sa|so)\b\.?/gi;
  // Import-Parser (1.11.0): „militärische“ Uhrzeiten ohne Doppelpunkt
  // (0800-1330, 2200-1000) werden wie 08:00-13:30 gelesen. Ungültige
  // Zeiten (2460, 2360, 9999, fünfstellig) bleiben Fehler und werden
  // sichtbar gemeldet, nie still repariert. Zeilen ohne Namen nehmen
  // den Namen aus dem Namensfeld / zuletzt benutzten Namen und sind
  // mit nameAssumed markiert, damit die Vorschau ihn zeigen kann.
  // Fehlt auch der, landen die Zeilen in missingName statt pauschal
  // als „nicht erkannt“, damit die App gezielt nach dem Namen fragen
  // kann.
  function validCalendarDate(y,m,d){
    const dt=new Date(Date.UTC(y,m-1,d));
    return dt.getUTCFullYear()===y && dt.getUTCMonth()===m-1 && dt.getUTCDate()===d;
  }
  const OPEN_SHIFT_WORDS=new Set(["offen","open","unbesetzt","vakant","vacant"]);
  function cleanImportWords(text){
    return String(text||"").replace(WEEKDAYS," ")
      .replace(/[^\p{L}\p{M}'’.-]+/gu," ").replace(/\s+/g," ").trim();
  }
  function importNameFrom(text){
    const clean=cleanImportWords(text);
    if(!clean || clean.length>40) return "";
    if(OPEN_SHIFT_WORDS.has(clean.toLowerCase())) return "";
    return clean;
  }
  function isOpenShiftText(text){
    const clean=cleanImportWords(text).toLowerCase();
    return OPEN_SHIFT_WORDS.has(clean);
  }
  function hasOpenWord(text){
    return cleanImportWords(text).toLowerCase().split(" ")
      .some(w=>OPEN_SHIFT_WORDS.has(w));
  }
  function parseImport(text, defaultYear, defaultName){
    const entries=[], errors=[], missingName=[], openShifts=[], openEntries=[];
    let currentName=(defaultName||"").trim(), lastDate=null, lastDateParts=null;
    let nameAssumed=!!currentName;
    const rangeRe=/(?<!\d)(\d{3,4}|\d{1,2}(?::\d{2}|\.\d{2})?)\s*(?:-|–|—|bis)\s*(\d{3,4}|\d{1,2}(?::\d{2}|\.\d{2})?)(?!\d)/g;
    const resolveDate=(dd,mm,explicitYear)=>{
      let year=explicitYear;
      if(!year){
        year=defaultYear;
        // Zettel über den Jahreswechsel: Das Jahr wird so gewählt,
        // dass das Datum zeitlich am nächsten am vorherigen liegt
        // (30.12. -> 03.01. ist das Folgejahr, danach bleibt Januar
        // im Folgejahr). Erste Zeile: Jahr aus dem Formular.
        if(lastDateParts){
          const lastMs=Date.UTC(lastDateParts.y,lastDateParts.m-1,lastDateParts.d);
          let best=null;
          for(const cand of [lastDateParts.y-1,lastDateParts.y,lastDateParts.y+1]){
            if(!validCalendarDate(cand,mm,dd)) continue;
            const diff=Math.abs(Date.UTC(cand,mm-1,dd)-lastMs);
            if(best===null || diff<best.diff) best={year:cand,diff};
          }
          if(best) year=best.year;
        }
      }
      if(!validCalendarDate(year,mm,dd)) return null;
      return {date:year+"-"+String(mm).padStart(2,"0")+"-"+String(dd).padStart(2,"0"),
              parts:{y:year,m:mm,d:dd}};
    };
    for (const rawLine of String(text||"").split(/\n+/)){
      const line=rawLine.trim(); if(!line) continue;
      // WhatsApp-Chef-Plan (2.2.1): Kopfzeile „04.01- 10.01“ ist
      // nur der Wochen-Zeitraum, keine Schicht und kein Fehler.
      const header=line.match(/^(\d{1,2})\.(\d{1,2})\.?(?:(\d{4}|\d{2}))?\s*[-–—]\s*(\d{1,2})\.(\d{1,2})\.?(?:(\d{4}|\d{2}))?$/);
      if(header){
        const explicit=header[3] ? (+header[3]<100 ? 2000+ +header[3] : +header[3]) : null;
        const resolved=resolveDate(+header[1],+header[2],explicit);
        if(!resolved){ if(!errors.includes(line)) errors.push(line); continue; }
        lastDate=resolved.date; lastDateParts=resolved.parts;
        const endExplicit=header[6] ? (+header[6]<100 ? 2000+ +header[6] : +header[6]) : null;
        if(!resolveDate(+header[4],+header[5],endExplicit)){
          if(!errors.includes(line)) errors.push(line); continue;
        }
        // Startdatum bleibt Kontext für folgende Zeilen ohne Datum.
        lastDate=resolved.date; lastDateParts=resolved.parts;
        continue;
      }
      const matches=[...line.matchAll(rangeRe)];
      if(!matches.length){
        const dm=line.match(/(\d{1,2})\.(\d{1,2})\.?(?:(\d{4}|\d{2}))?(?!\d)/);
        if(dm && line.replace(WEEKDAYS,"").replace(dm[0],"").replace(/[.\/\s-]/g,"")===""){
          const explicit=dm[3] ? (+dm[3]<100 ? 2000+ +dm[3] : +dm[3]) : null;
          const resolved=resolveDate(+dm[1],+dm[2],explicit);
          if(!resolved){ if(!errors.includes(line)) errors.push(line); continue; }
          lastDate=resolved.date; lastDateParts=resolved.parts;
          continue;
        }
        if(/\d{3,}\s*[-–—]\s*\d|\d\s*[-–—]\s*\d{3,}/.test(line)){
          if(!errors.includes(line)) errors.push(line);
          continue;
        }
        const clean=line.replace(/^[-•·~]\s*/,"").trim();
        if(!/\d/.test(clean) && clean.length<=40 && !isOpenShiftText(clean)){
          currentName=clean; nameAssumed=false;
        }
        continue;
      }
      let pos=0, lineOk=false, lineOpen=false;
      matches.forEach((match,idx)=>{
        const prefix=line.slice(pos, match.index); pos=match.index+match[0].length;
        const next=matches[idx+1];
        const suffix=line.slice(pos, next?next.index:line.length);
        const dates=[...prefix.matchAll(/(\d{1,2})\.(\d{1,2})\.?(?:(\d{4}|\d{2}))?(?!\d)/g)];
        let date=lastDate, note="", inlineName="";
        if(dates.length){
          const d=dates[dates.length-1];
          const explicit=d[3] ? (+d[3]<100 ? 2000+ +d[3] : +d[3]) : null;
          const resolved=resolveDate(+d[1],+d[2],explicit);
          if(!resolved){ if(!errors.includes(line)) errors.push(line); return; }
          date=resolved.date; lastDate=date; lastDateParts=resolved.parts;
          const beforeDate=prefix.slice(0,d.index), afterDate=prefix.slice(d.index+d[0].length);
          inlineName=importNameFrom(beforeDate) || importNameFrom(afterDate);
          note=inlineName ? "" : cleanImportWords(afterDate);
        } else {
          inlineName=importNameFrom(prefix);
          note=inlineName ? "" : cleanImportWords(prefix);
        }
        // Teamplan-Format: „7-13:30 Boris“. Ein Name hinter der
        // Zeit gilt ausdrücklich für diese Zeile und schlägt den
        // übernommenen Namen. „OFFEN“ ist keine Person.
        // Namens-Überschrift schlägt ein Wort in der Zeile: Das ist
        // dann Bereich/Notiz („Lh 2-7“ unter „Jamil“), kein Name.
        if(inlineName && currentName && !nameAssumed){ note=inlineName; inlineName=""; }
        const suffixName=importNameFrom(suffix);
        const open=hasOpenWord(suffix) || hasOpenWord(prefix);
        // Steht der Name als Überschrift über den Zeilen, ist ein
        // Wort hinter der Zeit eine Notiz (z. B. „Lh“), kein Name.
        if(suffixName && !inlineName && (!currentName || nameAssumed)) inlineName=suffixName;
        else if(suffixName) note=(note+" "+suffixName).trim();
        const start=normTime(match[1]);
        let end=normTime(match[2]);
        // 24:00 ist als Schichtende üblich und bedeutet 00:00 am
        // Folgetag; als Start ist 24:00 dagegen kein gültiger Wert.
        if(!end && /^(?:24(?::00|\.00)?|2400)$/.test(match[2].trim())) end="00:00";
        if(!date||!start||!end||start===end){
          if(!errors.includes(line)) errors.push(line); return;
        }
        if(open){
          // Offene Schicht (2.2.0): strukturiert mit Datum/Zeiten,
          // OFFEN wird nie eine Person. Notiz = übrige Wörter.
          const noteWords=cleanImportWords(prefix+" "+suffix)
            .split(" ").filter(w=>/[\p{L}]/u.test(w)
              && !OPEN_SHIFT_WORDS.has(w.toLowerCase()));
          openEntries.push({date,start,end,note:noteWords.join(" "),open:true});
          if(!openShifts.includes(line)) openShifts.push(line);
          lineOpen=true; lineOk=true; return;
        }
        const name=inlineName || currentName;
        if(!name){ if(!missingName.includes(line)) missingName.push(line); return; }
        entries.push({name,date,start,end,note,
          ...(!inlineName && nameAssumed?{nameAssumed:true}:{})});
        lineOk=true;
      });
      if(!lineOk && !lineOpen && !errors.includes(line) && !missingName.includes(line)) errors.push(line);
    }
    return {entries, errors, missingName, openShifts, openEntries};
  }
  // Offene Zeiten an einem Tag innerhalb eines Fensters (Minuten, Ende darf 1440 sein)
  function uncovered(entries, date, winStart, winEnd){
    const base=parseDate(date)/60000, ws=base+winStart, we=base+winEnd;
    const ivs=entries.map(interval).filter(iv=>iv.end>ws&&iv.start<we)
      .map(iv=>[Math.max(iv.start,ws),Math.min(iv.end,we)]).sort((a,b)=>a[0]-b[0]);
    const gaps=[]; let cur=ws;
    for(const [a,b] of ivs){ if(a>cur) gaps.push([cur-base,a-base]); cur=Math.max(cur,b); }
    if(cur<we) gaps.push([cur-base,we-base]);
    return gaps; // [startMin,endMin] relativ zum Tag
  }
  // LBH-Lücken eines Tages: Zeiten zwischen der ersten und der
  // letzten Team-Schicht, die keine Team-Schicht abdeckt. Diese
  // Lücken füllt der Auftraggeber mit Mitarbeitern der Lebenshilfe
  // (LBH). Bewusst konservativ: Vor der ersten und nach der letzten
  // Team-Schicht wird nichts als LBH markiert, und ein Tag ganz ohne
  // Team-Schicht bekommt keine LBH-Zeile (er bleibt „frei“).
  // Nachtschicht-Fortsetzungen aus dem Vortag zählen als Abdeckung.
  // Nur Ist-Einträge zählen; Chef-Plan-Einträge werden ignoriert.
  function lbhGaps(entries, date){
    const ist=entries.filter(e=>(e.kind||"ist")==="ist");
    const segs=ist.map(e=>daySegment(e,date)).filter(Boolean)
      .sort((a,b)=>a.startMin-b.startMin || a.endMin-b.endMin);
    if (!segs.length) return [];
    const first=segs[0].startMin;
    const last=Math.max(...segs.map(x=>x.endMin));
    return uncovered(ist, date, first, last).map(([startMin,endMin])=>({
      date,startMin,endMin,durationMin:endMin-startMin,
      ...dayTimelineGeometry(startMin,endMin)}));
  }
  // LBH-Lücken für mehrere Tage, chronologisch. LBH ist keine
  // Team-Person und wird nirgends als Team-Stunden gezählt.
  function lbhGapsForDates(entries, dates){
    return dates.flatMap(date=>lbhGaps(entries,date));
  }
  // Zeiten, in denen weniger als minPersons gleichzeitig eingetragen sind
  function understaffed(entries, date, winStart, winEnd, minPersons){
    const base=parseDate(date)/60000, ws=base+winStart, we=base+winEnd;
    const events=[];
    for(const e of entries){ const iv=interval(e);
      const a=Math.max(iv.start,ws), b=Math.min(iv.end,we);
      if(b>a){ events.push([a,1]); events.push([b,-1]); } }
    events.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
    const gaps=[]; let count=0, cur=ws, i=0;
    const pts=[...new Set([ws,we,...events.map(e=>e[0])])].sort((a,b)=>a-b);
    for(let k=0;k<pts.length-1;k++){
      const t=pts[k];
      while(i<events.length && events[i][0]===t){ count+=events[i][1]; i++; }
      if(count<minPersons) gaps.push([t-base,pts[k+1]-base,count]);
    }
    // benachbarte Lücken mit gleicher Besetzung zusammenfassen
    const merged=[];
    for(const g of gaps){ const last=merged[merged.length-1];
      if(last && last[1]===g[0] && last[2]===g[2]) last[1]=g[1]; else merged.push([...g]); }
    return merged; // [startMin,endMin,personen]
  }
  // Welche Teile einer geplanten Schicht sind durch Ist-Einträge nicht abgedeckt?
  function planGaps(planEntry, istEntries){
    const iv=interval(planEntry), base=parseDate(planEntry.date)/60000;
    return uncovered(istEntries, planEntry.date, iv.start-base, iv.end-base);
  }
  // Pausenabzug nach § 4 Arbeitszeitgesetz:
  // mehr als 6 bis 9 Std. 30 Min., mehr als 9 Std. 45 Min.
  function breakDeduction(durationMin){
    if (durationMin > 540) return 45;
    if (durationMin > 360) return 30;
    return 0;
  }
  function netMinutes(durationMin){ return durationMin - breakDeduction(durationMin); }
  // Statistik aus exakten Minuten (keine gerundeten Zwischenwerte).
  // Nachtschichten zählen genau einmal, zugeordnet zum Starttag/-monat.
  function summarizeEntries(entries){
    const byPerson={}, byDay={};
    const totals={grossMin:0,breakMin:0,netMin:0,shifts:0};
    for (const e of entries){
      const gross=interval(e).durationMin, pause=breakDeduction(gross), net=gross-pause;
      // „Boris“ und „boris“ sind dieselbe Person, keine zwei Summen.
      let person=Object.values(byPerson).find(x=>normName(x.name)===normName(e.name));
      if(!person){ person={name:cleanPersonName(e.name),grossMin:0,breakMin:0,netMin:0,shifts:0}; byPerson[person.name]=person; }
      person.grossMin+=gross; person.breakMin+=pause; person.netMin+=net; person.shifts++;
      byDay[e.date]=(byDay[e.date]||0)+net;
      totals.grossMin+=gross; totals.breakMin+=pause; totals.netMin+=net; totals.shifts++;
    }
    return {byPerson,byDay,totals};
  }
  // Datenschutz-Statistik ohne persönliche Stunden (1.10.0):
  // Abdeckung der 24-Stunden-Tage, an denen das Team eingesetzt ist.
  // Team-Zeit ist die Vereinigung aller Ist-Segmente (Überlappungen
  // zählen einmal), LBH sind die Lücken zwischen erster und letzter
  // Team-Schicht, Rest ist die übrige Zeit dieser Tage. Keine Werte
  // je Person, damit niemand fremde Stundensummen ablesen kann.
  function coverageStats(entries, dates){
    const ist=entries.filter(e=>(e.kind||"ist")==="ist");
    let activeDays=0, teamMin=0, lbhMin=0;
    const persons=new Set();
    for (const date of dates){
      const segs=ist.map(e=>({e,seg:daySegment(e,date)})).filter(x=>x.seg);
      if (!segs.length) continue;
      activeDays++;
      for (const x of segs) persons.add(normName(x.e.name));
      teamMin+=unionMinutes(segs.map(x=>[x.seg.startMin,x.seg.endMin]));
      lbhMin+=lbhGaps(ist,date).reduce((sum,g)=>sum+g.durationMin,0);
    }
    const totalMin=activeDays*1440;
    const restMin=Math.max(0,totalMin-teamMin-lbhMin);
    const pct=v=>totalMin>0 ? v/totalMin*100 : 0;
    // Längste lückenlose Team-Abdeckung im Zeitraum (über Mitternacht
    // hinweg), als Vereinigung absoluter Intervalle.
    let longestMin=0;
    if (dates.length){
      const from=parseDate(dates[0])/60000, to=parseDate(dates[dates.length-1])/60000+1440;
      const ivs=ist.map(interval).filter(iv=>iv.end>from&&iv.start<to)
        .map(iv=>[Math.max(iv.start,from),Math.min(iv.end,to)])
        .sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
      let cur=null;
      for (const iv of ivs){
        if (!cur) cur=[...iv];
        else if (iv[0]<=cur[1]) cur[1]=Math.max(cur[1],iv[1]);
        else { longestMin=Math.max(longestMin,cur[1]-cur[0]); cur=[...iv]; }
      }
      if (cur) longestMin=Math.max(longestMin,cur[1]-cur[0]);
    }
    return {activeDays,teamMin,lbhMin,restMin,totalMin,
      teamPct:pct(teamMin),lbhPct:pct(lbhMin),restPct:pct(restMin),
      persons:persons.size,longestMin};
  }
  // Balken exakt proportional: Breite relativ zum Maximum, Anteil an der Summe.
  // Keine Mindestbreite, damit kleine Werte nicht größer wirken als sie sind.
  function proportionalBar(value,max,total){
    return {widthPct:max>0 ? value/max*100 : 0,
            sharePct:total>0 ? value/total*100 : 0};
  }
  // Vereinigung absoluter Intervalle [start,end] in Minuten, ohne Doppelzählung.
  function unionMinutes(intervals){
    const sorted=intervals.filter(iv=>iv[1]>iv[0]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    let total=0, cur=null;
    for (const iv of sorted){
      if (!cur) cur=[...iv];
      else if (iv[0]<=cur[1]) cur[1]=Math.max(cur[1],iv[1]);
      else { total+=cur[1]-cur[0]; cur=[...iv]; }
    }
    if (cur) total+=cur[1]-cur[0];
    return total;
  }
  // Offene Planzeit ohne Doppelzählung, auch wenn Plan-Schichten überlappen:
  // Vereinigung aller Plan-Intervalle minus Ist-Abdeckung.
  function planOpenMinutes(planEntries, istEntries){
    const gaps=[];
    for (const pe of planEntries){
      const base=parseDate(pe.date)/60000;
      for (const g of planGaps(pe,istEntries)) gaps.push([base+g[0],base+g[1]]);
    }
    return unionMinutes(gaps);
  }
  // Namen tolerant vergleichen: Groß-/Kleinschreibung und Leerzeichen
  // egal. Ähnliche, aber andere Schreibweisen werden NICHT geraten.
  function normName(s){ return String(s||"").trim().replace(/\s+/g," ").toLowerCase(); }
  // Import-Abgleich für korrigierte Stundenzettel. Jeder erkannte
  // Eintrag wird genau einer Gruppe zugeordnet:
  //   unchanged = schon vorhanden, wird übersprungen
  //   corrected = gleicher Tag, andere Uhrzeit (alt vs. neu)
  //   new       = noch nicht vorhanden
  // Abgeglichen wird immer nur innerhalb derselben Art (Ist mit Ist,
  // Chef-Plan mit Chef-Plan), damit ein Ist-Import nie Plan-Einträge
  // verändert oder löscht und umgekehrt. Jeder vorhandene Eintrag
  // kann nur einmal als Gegenstück dienen.
  function classifyImport(candidates, existing, knownExtra){
    const seen=new Set(), usedExisting=new Set(), warnedNames=new Set();
    // Bekannt = Register + alle vorhandenen Einträge (nicht nur das
    // Import-Zeitfenster), tolerant bei Schreibweise/Umlauten (2.4.0).
    const knownNames=new Set((existing||[]).map(e=>foldNameSearch(e.name)));
    for (const k of knownExtra||[])
      knownNames.add(foldNameSearch(typeof k==="string"?k:(k&&k.name)||""));
    return candidates.map(c0=>{
      let c=c0, mappedFrom="";
      if(!knownNames.has(foldNameSearch(c.name))){
        const sug=suggestPersonName(c.name,[...knownNames]);
        // Eindeutiger Treffer: automatisch vollen Namen nehmen.
        // knownNames sind gefaltet; echten Namen aus knownExtra holen.
        if(sug.suggestion){
          const real=(knownExtra||[]).map(k=>typeof k==="string"?k:(k&&k.name)||"")
            .concat((existing||[]).map(e=>e.name))
            .find(n=>foldNameSearch(n)===sug.suggestion);
          if(real){ mappedFrom=c.name; c={...c,name:real}; }
        } else if(sug.ambiguous.length){
          const real=sug.ambiguous.map(a=>(knownExtra||[])
            .map(k=>typeof k==="string"?k:(k&&k.name)||"")
            .concat((existing||[]).map(e=>e.name))
            .find(n=>foldNameSearch(n)===a)).filter(Boolean);
          c={...c,nameSuggestions:real};
        }
      }
      const kind=c.kind||"ist";
      const key=[kind,normName(c.name),c.date,c.start,c.end].join("|");
      const dupInImport=seen.has(key); seen.add(key);
      const pool=existing.map((e,i)=>({e,i})).filter(({e,i})=>
        !usedExisting.has(i) && (e.kind||"ist")===kind && normName(e.name)===normName(c.name));
      let exact=null, old=null;
      if (!dupInImport){
        exact=pool.find(({e})=>e.date===c.date&&e.start===c.start&&e.end===c.end) || null;
        if (exact) usedExisting.add(exact.i);
        else {
          old=pool.find(({e})=>e.date===c.date) || null;
          if (old) usedExisting.add(old.i);
        }
      }
      const dup=!!exact||dupInImport;
      const status=dup ? "unchanged" : old ? "corrected" : "new";
      return {...c, dup, status,
        sameDay: status==="corrected",
        replaceId: old?old.e.id:null,
        oldStart: old?old.e.start:null, oldEnd: old?old.e.end:null,
        oldNote: old?(old.e.note||""):null,
        nameKnown: knownNames.has(foldNameSearch(c.name)),
        nameMappedFrom: mappedFrom,
        nameWarn: !knownNames.has(foldNameSearch(c.name)) &&
          !warnedNames.has(foldNameSearch(c.name)) &&
          (warnedNames.add(foldNameSearch(c.name)), true)};
    });
  }
  // Vorhandene Einträge, die im korrigierten Zettel fehlen. Bewusst
  // konservativ: nur dieselbe Person und Art, nur innerhalb des
  // Zeitraums, den der Import für diese Person erkennbar abdeckt
  // (erster bis letzter importierter Tag), und nur wenn der Zettel
  // für diese Person mindestens 3 Einträge enthält – bei einem
  // einzelnen neuen Eintrag wird nichts als „fehlend“ vorgeschlagen.
  // Tage, die im Zettel vorkommen, zählen als abgedeckt.
  function importMissingEntries(candidates, existing){
    const byPerson=new Map();
    for (const c of candidates){
      const key=(c.kind||"ist")+"|"+normName(c.name);
      if (!byPerson.has(key)) byPerson.set(key,[]);
      byPerson.get(key).push(c);
    }
    const missing=[];
    for (const list of byPerson.values()){
      if (list.length<3) continue;
      const dates=list.map(c=>c.date).sort();
      const from=dates[0], to=dates[dates.length-1];
      const coveredDays=new Set(dates);
      const kind=list[0].kind||"ist", name=normName(list[0].name);
      for (const e of existing){
        if ((e.kind||"ist")!==kind || normName(e.name)!==name) continue;
        if (e.date<from || e.date>to || coveredDays.has(e.date)) continue;
        missing.push({...e, missing:true});
      }
    }
    return missing.sort((a,b)=>(a.date+a.start+normName(a.name)).localeCompare(b.date+b.start+normName(b.name)));
  }
  // Personen-Register (1.8.0): Namen bleiben erhalten, auch wenn alle
  // Einträge einer Person gelöscht werden. Nur aktives Löschen des
  // Namens entfernt ihn. Chef-Plan-Namen werden nicht registriert.
  function cleanPersonName(name){ return String(name||"").trim().replace(/\s+/g," "); }
  // Namen kommen aus registered + entries (gezeigter Zeitraum),
  // gezählt wird aber nur countEntries (Fokus-Monat), damit die
  // Register-Zahlen beim Monatswechsel nicht den Vormonat mitnehmen.
  function mergePersonRegistry(registered, entries, hidden, countEntries){
    const hiddenSet=new Set([...(hidden||[])].map(normName));
    const byKey=new Map();
    for (const person of registered||[]){
      const name=cleanPersonName(person && person.name);
      if (!name || hiddenSet.has(normName(name))) continue;
      byKey.set(normName(name),{name,color:(person&&person.color)||colorFor(name),registered:true,shifts:0});
    }
    for (const e of entries||[]){
      if ((e.kind||"ist")!=="ist") continue;
      const name=cleanPersonName(e.name), key=normName(name);
      if (!name || byKey.has(key)) continue;
      byKey.set(key,{name,color:colorFor(name),registered:false,shifts:0});
    }
    for (const e of countEntries===undefined ? (entries||[]) : (countEntries||[])){
      if ((e.kind||"ist")!=="ist") continue;
      const name=cleanPersonName(e.name), key=normName(name);
      if (!name) continue;
      if (!byKey.has(key)) byKey.set(key,{name,color:colorFor(name),registered:false,shifts:0});
      byKey.get(key).shifts++;
    }
    return [...byKey.values()];
  }
  const BORIS_COLOR = "#ff00ff";
  function normalizeColor(color){
    const c=String(color||"").trim().toLowerCase();
    const m=c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
    if (!m) return c;
    return "#"+(m[1].length===3 ? m[1].split("").map(x=>x+x).join("") : m[1]);
  }
  // Farbwechsel (2.1.0): nur auf eine freie Farbe. Wer eine Farbe
  // hat, behält sie, bis er selbst zu einer freien wechselt; niemand
  // kann die Farbe einer anderen Person übernehmen. Magenta ist
  // fest für Boris, Schwarz fest für LBH.
  function colorChangeCheck(persons, name, color){
    const clean=cleanPersonName(name), key=normName(clean), wanted=normalizeColor(color);
    if (!clean || !/^#[0-9a-f]{6}$/.test(wanted)) return {ok:false,reason:"invalid",color:wanted};
    if (isReservedColor(wanted)) return {ok:false,reason:"reserved",color:wanted};
    if (key==="boris" && wanted!==BORIS_COLOR) return {ok:false,reason:"boris",owner:"Boris",color:BORIS_COLOR};
    if (key!=="boris" && wanted===BORIS_COLOR) return {ok:false,reason:"taken",owner:"Boris",color:wanted};
    for (const person of persons||[]){
      const other=cleanPersonName(person && person.name);
      if (!other || normName(other)===key) continue;
      if (normalizeColor(person.color)===wanted)
        return {ok:false,reason:"taken",owner:other,color:wanted};
    }
    return {ok:true,reason:"free",color:wanted};
  }
  function registerPersonName(registered, name, color){
    const clean=cleanPersonName(name);
    if (!clean) return [...(registered||[])];
    const key=normName(clean), out=[];
    let found=false;
    for (const person of registered||[]){
      if (normName(person.name)===key){ found=true; out.push({name:cleanPersonName(person.name),color:color||person.color||colorFor(clean)}); }
      else out.push({name:cleanPersonName(person.name),color:person.color});
    }
    if (!found) out.push({name:clean,color:color||colorFor(clean)});
    return out;
  }

  // Namensauswahl (1.9.0): alphabetisch, Live-Filter nach Anfangs-
  // buchstaben. Groß-/Kleinschreibung und Umlaute sind tolerant
  // (ä/a, ö/o, ü/u, ß/ss), aber es wird nie ein ähnlicher Name
  // geraten oder ersetzt.
  function foldNameSearch(value){
    return cleanPersonName(value)
      .replace(/ß/g,"ss").replace(/ẞ/g,"ss")
      .replace(/æ/g,"ae").replace(/Æ/g,"ae")
      .replace(/œ/g,"oe").replace(/Œ/g,"oe")
      .replace(/ø/g,"o").replace(/Ø/g,"o")
      .replace(/đ/g,"d").replace(/Đ/g,"d")
      .replace(/ł/g,"l").replace(/Ł/g,"l")
      .replace(/ı/g,"i").replace(/İ/g,"i")
      .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .toLowerCase();
  }
  // Ähnliche Namen erkennen (2.4.0): Yusuf -> Yousif Kaskous.
  // Vergleich über gefaltete Form, Konsonanten-Gerüst und Edit-Distanz.
  function nameSkeleton(s){
    return foldNameSearch(s).replace(/[aeiouy]/g,"").replace(/\s+/g," ").trim();
  }
  function editDistance(a,b){
    const dp=Array.from({length:a.length+1},(_,i)=>[i,...Array(b.length).fill(0)]);
    for(let j=0;j<=b.length;j++)dp[0][j]=j;
    for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)
      dp[i][j]=Math.min(dp[i-1][j]+1,dp[i][j-1]+1,dp[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    return dp[a.length][b.length];
  }
  function suggestPersonName(name, people){
    const q=foldNameSearch(name), qFirst=q.split(" ")[0];
    if(!q) return {exact:null,suggestion:null,ambiguous:[]};
    const scored=[];
    for(const person of people||[]){
      const pname=typeof person==="string"?person:(person&&person.name)||"";
      const folded=foldNameSearch(pname);
      if(!folded) continue;
      if(folded===q) return {exact:pname,suggestion:pname,ambiguous:[]};
      const first=folded.split(" ")[0];
      let score=null;
      if(first===qFirst) score=0;
      else if(nameSkeleton(first)===nameSkeleton(qFirst)&&nameSkeleton(qFirst).length>=2) score=1;
      else if(editDistance(first,qFirst)<=2&&qFirst.length>=3) score=2+editDistance(first,qFirst);
      if(score!==null) scored.push({name:pname,score});
    }
    scored.sort((a,b)=>a.score-b.score||a.name.localeCompare(b.name));
    if(!scored.length) return {exact:null,suggestion:null,ambiguous:[]};
    const best=scored[0];
    const rivals=scored.filter(s=>s.score===best.score&&foldNameSearch(s.name)!==foldNameSearch(best.name));
    if(rivals.length) return {exact:null,suggestion:null,ambiguous:[best.name,...rivals.map(r=>r.name)]};
    return {exact:null,suggestion:best.name,ambiguous:[]};
  }
  function sortPersonNames(people, locale){
    return [...(people||[])].sort((a,b)=>{
      const an=typeof a==="string"?a:(a&&a.name)||"";
      const bn=typeof b==="string"?b:(b&&b.name)||"";
      return an.localeCompare(bn,locale||"de",{sensitivity:"base",numeric:true});
    });
  }
  function filterPersonNames(people, query, locale){
    const cleanQuery=cleanPersonName(query);
    const foldedQuery=foldNameSearch(cleanQuery);
    const sorted=sortPersonNames(people,locale);
    if (!foldedQuery)
      return {query:cleanQuery,prefix:sorted,contains:[],total:sorted.length,exact:null,isNew:false};
    const prefix=[], contains=[];
    let exact=null;
    for (const person of sorted){
      const name=typeof person==="string"?person:(person&&person.name)||"";
      const folded=foldNameSearch(name);
      if (!folded) continue;
      if (folded===foldedQuery) exact=person;
      const wordPrefix=folded.split(" ").some(word=>word.startsWith(foldedQuery));
      if (folded.startsWith(foldedQuery) || wordPrefix) prefix.push(person);
      // Teiltreffer erst ab zwei Zeichen: „A“ zeigt wirklich nur
      // Namen mit A am Anfang, „Ab“ darf danach auch Treffer im
      // Namen zeigen – getrennt und alphabetisch.
      else if (foldedQuery.length>=2 && folded.includes(foldedQuery)) contains.push(person);
      else if (foldedQuery.length>=2 &&
        suggestPersonName(cleanQuery,[person]).suggestion) contains.push(person);
    }
    return {query:cleanQuery,prefix,contains,total:prefix.length+contains.length,
      exact,isNew:!!cleanQuery && !exact};
  }

  // ---- Offene Schichten aus dem Chef-Plan (2.2.0) ----
  // Gespeichert als kind="plan" mit Name OFFEN und Marker-Notiz,
  // damit kein neues SQL nötig ist. OFFEN ist keine Person: kein
  // Register, keine Summen (Plan-Einträge zählen nirgends als Ist).
  const OPEN_SHIFT_NAME="OFFEN";
  const OPEN_SHIFT_NOTE="__open_shift__";
  function isOpenEntry(e){
    return !!e && (e.kind||"ist")==="plan" &&
      (normName(e.name)===normName(OPEN_SHIFT_NAME) || e.note===OPEN_SHIFT_NOTE);
  }
  function openEntryNote(e){
    return e && e.note && e.note!==OPEN_SHIFT_NOTE ? e.note : "";
  }
  // Re-Import-Abgleich offener Schichten: identisch = still
  // überspringen, gleiche Schichtart am selben Tag mit anderen
  // Zeiten = korrigiert (alt → neu), sonst neu.
  function classifyOpenShifts(candidates, existing){
    const pool=(existing||[]).filter(isOpenEntry);
    const used=new Set(), seen=new Set();
    return (candidates||[]).map(c=>{
      const key=[c.date,c.start,c.end].join("|");
      const dupInImport=seen.has(key); seen.add(key);
      let exact=null, old=null;
      if(!dupInImport){
        exact=pool.find((e,i)=>!used.has(i)&&e.date===c.date&&e.start===c.start&&e.end===c.end)||null;
        if(exact) used.add(pool.indexOf(exact));
        else{
          old=pool.find((e,i)=>!used.has(i)&&e.date===c.date&&shiftType(e)===shiftType(c))||null;
          if(old) used.add(pool.indexOf(old));
        }
      }
      const dup=!!exact||dupInImport;
      return {...c, open:true, dup,
        status:dup?"unchanged":old?"corrected":"new",
        replaceId:old?old.id:null,
        oldStart:old?old.start:null, oldEnd:old?old.end:null,
        nameKnown:true};
    });
  }
  // Offene Schichten, die im neuen Plan fehlen: nur melden,
  // niemals automatisch löschen.
  function missingOpenShifts(candidates, existing, rangeDates){
    const dates=(rangeDates&&rangeDates.length?rangeDates:(candidates||[]).map(c=>c.date)).sort();
    if(!dates.length) return [];
    const from=dates[0], to=dates[dates.length-1];
    const keys=new Set(candidates.map(c=>[c.date,c.start,c.end].join("|")));
    const types=new Set(candidates.map(c=>c.date+"|"+shiftType(c)));
    return (existing||[]).filter(isOpenEntry)
      .filter(e=>e.date>=from&&e.date<=to)
      .filter(e=>!keys.has([e.date,e.start,e.end].join("|"))
        && !types.has(e.date+"|"+shiftType(e)))
      .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  }
  // Sichtbare offene Schichten: ab heute, chronologisch. Besetzte
  // (übernommene) verschwinden, weil Übernehmen den OFFEN-Eintrag
  // durch den Ist-Eintrag der Person ersetzt.
  function openShiftList(entries, todayStr){
    const today=todayStr||fmtDate(Date.now());
    return (entries||[]).filter(isOpenEntry)
      .filter(e=>e.date>=today)
      .sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start));
  }
  // Kollisionen beim Übernehmen: eigene Ist-Schichten der Person.
  function takeoverCollisions(openEntry, name, entries){
    const key=normName(name);
    return (entries||[]).filter(e=>(e.kind||"ist")==="ist"
      && normName(e.name)===key && overlaps(openEntry,e));
  }
  // Chef-Plan-Einträge fürs Planen-Raster (2.4.0): besetzt + offen,
  // mit echten Zeiten, Feld aus der Startzeit.
  function chefGridEntries(entries, dates){
    const inWeek=dates?new Set(dates):null;
    return (entries||[]).filter(e=>((e.kind||"ist")==="plan" ||
        ((e.kind||"ist")==="ist" && String(e.note||"").startsWith("__taken_open__")))
        && (!inWeek||inWeek.has(e.date)))
      .map(e=>({id:e.id,name:e.name,date:e.date,start:e.start,end:e.end,
        shift:shiftType(e),open:isOpenEntry(e),
        taken:(e.kind||"ist")==="ist"}))
      .sort((a,b)=>(a.date+a.start+normName(a.name)).localeCompare(b.date+b.start+normName(b.name)));
  }
  const api={PALETTE,LBH_COLOR,isReservedColor,lbhGaps,lbhGapsForDates,parseDate,fmtDate,minutes,interval,daySegment,dayTimelineGeometry,entryDayGeometry,intervalDayGeometry,shiftType,segmentTimeLabel,assignLanes,overlaps,overlapInfo,conflictPairs,conflictsFor,conflictsDetailedFor,conflictIds,correctionEntries,collidingIds,colorFor,hours,monthRange,overviewRange,normTime,parseImport,uncovered,understaffed,planGaps,breakDeduction,netMinutes,summarizeEntries,coverageStats,proportionalBar,unionMinutes,planOpenMinutes,normName,cleanPersonName,mergePersonRegistry,registerPersonName,normalizeColor,colorChangeCheck,BORIS_COLOR,foldNameSearch,sortPersonNames,filterPersonNames,classifyImport,importMissingEntries,OPEN_SHIFT_NAME,OPEN_SHIFT_NOTE,isOpenEntry,openEntryNote,classifyOpenShifts,missingOpenShifts,openShiftList,takeoverCollisions,chefGridEntries,suggestPersonName};
  if (typeof module!=="undefined") module.exports=api; else root.StundenLogik=api;
})(typeof window!=="undefined"?window:globalThis);
