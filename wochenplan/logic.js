// Wochenplan – reine Logik (im Browser und in Node-Tests nutzbar).
(function (root) {
  'use strict';
  var SHIFTS = {
    frueh: { key: 'frueh', label: 'Früh', icon: '🌅', start: '06:00', end: '14:00' },
    spaet: { key: 'spaet', label: 'Spät', icon: '🌇', start: '14:00', end: '22:00' },
    nacht: { key: 'nacht', label: 'Nacht', icon: '🌙', start: '22:00', end: '06:00' }
  };
  var SHIFT_KEYS = ['frueh', 'spaet', 'nacht'];
  var PALETTE = ['#ffd54d','#81d4fa','#a5d6a7','#f48fb1','#ce93d8','#ffab91','#80cbc4','#fff59d','#90caf9','#c5e1a5','#ef9a9a','#b39ddb'];

  function pad(n){return (n<10?'0':'')+n;}
  function isoDate(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
  function parseISO(s){var p=String(s).split('-');return new Date(+p[0],+p[1]-1,+p[2]);}
  function addDays(d,n){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x;}
  // Montag der Woche, in der d liegt (offsetWeeks verschiebt ganze Wochen).
  function mondayOf(d, offsetWeeks){
    var x=new Date(d.getFullYear(),d.getMonth(),d.getDate());
    var dow=(x.getDay()+6)%7; // Mo=0
    x.setDate(x.getDate()-dow+(offsetWeeks||0)*7);
    return x;
  }
  function weekDates(monday){var out=[];for(var i=0;i<7;i++)out.push(isoDate(addDays(monday,i)));return out;}
  function normName(n){return String(n||'').trim().replace(/\s+/g,' ');}
  function nameKey(n){return normName(n).toLowerCase();}

  function timeToMin(t){
    var m=/^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(t||''));
    if(!m)return null;
    return (+m[1])*60+(+m[2]);
  }
  function minToTime(min){
    min=((Math.round(min)%1440)+1440)%1440;
    return pad(Math.floor(min/60))+':'+pad(min%60);
  }
  // Gültig: beide Zeiten echt, Start != Ende. Nur Nacht darf über Mitternacht gehen.
  function validateTimes(start,end,shift){
    var s=timeToMin(start), e=timeToMin(end);
    if(s===null||e===null)return {ok:false,error:'Bitte gültige Zeiten eingeben (z. B. 06:00).'};
    if(s===e)return {ok:false,error:'Start und Ende sind gleich – das wäre eine 24-Stunden-Schicht. Bitte Zeiten prüfen.'};
    if(e<s&&shift&&shift!=='nacht')return {ok:false,error:'Ende liegt vor dem Start. Nur die Nachtschicht darf über Mitternacht gehen.'};
    return {ok:true, overnight:e<s, minutes:(e-s+1440)%1440};
  }
  function timeLabel(start,end,shift){
    var v=validateTimes(start,end,shift);
    if(!v.ok)return start+'–'+end;
    var label=start+'–'+end+(v.overnight?' (+1 Tag)':'');
    if(shift&&SHIFTS[shift]&&(start!==SHIFTS[shift].start||end!==SHIFTS[shift].end)){
      if(start===SHIFTS[shift].start)label+=' · nur bis '+end;
      else if(end===SHIFTS[shift].end)label+=' · erst ab '+start;
      else label+=' · abweichende Zeit';
    }
    return label;
  }
  function defaultTimes(shift){var s=SHIFTS[shift];return {start:s.start,end:s.end};}

  function entriesInField(entries,date,shift){
    return entries.filter(function(e){return e.date===date&&e.shift===shift;})
      .sort(function(a,b){return (timeToMin(a.start)-timeToMin(b.start))||nameKey(a.name).localeCompare(nameKey(b.name));});
  }
  function findMine(entries,date,shift,name){
    var k=nameKey(name);
    return entries.filter(function(e){return e.date===date&&e.shift===shift&&nameKey(e.name)===k;})[0]||null;
  }
  // Entscheidung beim Tippen auf ein Feld.
  function tapDecision(entries,date,shift,name){
    if(!normName(name))return {action:'need-name'};
    var mine=findMine(entries,date,shift,name);
    if(mine)return {action:'remove',entry:mine};
    var others=entriesInField(entries,date,shift);
    if(others.length)return {action:'ask-times',others:others};
    return {action:'add',times:defaultTimes(shift)};
  }
  function makeEntry(id,name,date,shift,start,end,color){
    var v=validateTimes(start,end,shift);
    if(!v.ok)throw new Error(v.error);
    if(!SHIFT_KEYS.includes(shift))throw new Error('Unbekannte Schicht: '+shift);
    if(!normName(name))throw new Error('Name fehlt.');
    return {id:id,name:normName(name),date:date,shift:shift,start:start,end:end,color:color||PALETTE[0]};
  }
  // Team-Abgleich: Serverstand plus eigene, noch nicht bestätigte Einträge.
  // So löschen gleichzeitige Einträge verschiedener Personen einander nicht.
  function mergeEntries(local,remote,dates,pendingIds){
    var pending={}; (pendingIds||[]).forEach(function(id){pending[id]=true;});
    var remoteIds={}; (remote||[]).forEach(function(e){remoteIds[e.id]=true;});
    var outside=(local||[]).filter(function(e){return dates.indexOf(e.date)<0;});
    var ownPending=(local||[]).filter(function(e){
      return dates.indexOf(e.date)>=0&&pending[e.id]&&!remoteIds[e.id];
    });
    return outside.concat(remote||[],ownPending);
  }
  // Lesbare Textfarbe auf Personenfarbe (Kontrast, WCAG-nah).
  function textOn(hex){
    var m=/^#([0-9a-f]{6})$/i.exec(hex||''); if(!m)return '#111';
    var c=[0,2,4].map(function(i){var v=parseInt(m[1].substr(i,2),16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});
    var L=0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
    return L>0.35?'#141414':'#ffffff';
  }
  function colorForName(name,persons){
    var k=nameKey(name);
    var p=(persons||[]).filter(function(x){return nameKey(x.name)===k;})[0];
    if(p)return p.color;
    var h=0; for(var i=0;i<k.length;i++)h=(h*31+k.charCodeAt(i))>>>0;
    return PALETTE[h%PALETTE.length];
  }
  var api={SHIFTS:SHIFTS,SHIFT_KEYS:SHIFT_KEYS,PALETTE:PALETTE,isoDate:isoDate,parseISO:parseISO,
    addDays:addDays,mondayOf:mondayOf,weekDates:weekDates,normName:normName,nameKey:nameKey,
    timeToMin:timeToMin,minToTime:minToTime,validateTimes:validateTimes,timeLabel:timeLabel,
    defaultTimes:defaultTimes,entriesInField:entriesInField,findMine:findMine,tapDecision:tapDecision,
    makeEntry:makeEntry,mergeEntries:mergeEntries,textOn:textOn,colorForName:colorForName};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.WP=api;
})(typeof window!=='undefined'?window:globalThis);
