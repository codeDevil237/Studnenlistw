// Planen-Bereich (2.0.0): Wochenplan Mo–So, Früh/Spät/Nacht.
// Gleicher Gruppen-Code, gleiche Namen/Farben wie Stunden (StundenBridge).
// Daten: bestehende wochenplan_entries über wp_list/wp_upsert/wp_delete,
// lokale Schlüssel wp_* wie in der alten Wochenplan-App (gleiche Herkunft).
(function(){
'use strict';
var B=window.StundenBridge, WP=window.WP;
if(!B||!WP)return;
var t=B.t, esc=B.esc;
var store={
 get:function(k,d){try{var v=localStorage.getItem('wp_'+k);return v===null?d:JSON.parse(v);}catch(e){
   try{localStorage.setItem('wp_'+k+'_rettung',localStorage.getItem('wp_'+k)||'');}catch(_){}
   storageWarning=true;return d;}},
 set:function(k,v){try{localStorage.setItem('wp_'+k,JSON.stringify(v));}catch(e){}}
};
var storageWarning=false;
function cleanIds(v){return Array.isArray(v)?v.filter(function(x){return typeof x==='string'&&x;}):[];}
var rawEntries=store.get('entries',[]);
var cleanEntries=WP.sanitizeEntries(rawEntries);
if(cleanEntries===null){storageWarning=true;cleanEntries=[];}
else if(Array.isArray(rawEntries)&&cleanEntries.length!==rawEntries.length)storageWarning=true;
var state={
 weekOffset:1, entries:cleanEntries,
 myName:store.get('myName','')||localStorage.getItem('stundenliste_name')||'',
 myColor:store.get('myColor',''),
 sync:false, demo:false, undo:null,
 pendingIds:cleanIds(store.get('pendingIds',[])),
 pendingDeletes:cleanIds(store.get('pendingDeletes',[])),
 ownIds:cleanIds(store.get('ownIds',null))
};
if(store.get('ownIds',null)===null){
 var k0=WP.nameKey(state.myName);
 state.ownIds=state.entries.filter(function(e){return k0&&WP.nameKey(e.name)===k0;}).map(function(e){return e.id;});
}
// Alter Wochenplan-Code gilt weiter, falls Stunden-Code noch leer ist.
try{
 if(!B.groupCode()&&store.get('code',''))localStorage.setItem('stundenliste_code',store.get('code',''));
}catch(e){}
var $=function(id){return document.getElementById(id);};
function uid(){return crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c=='x'?r:(r&0x3|0x8)).toString(16);});}
function monday(){return WP.mondayOf(new Date(),state.weekOffset);}
function fmtDate(iso){var d=WP.parseISO(iso);return d.toLocaleDateString(B.locale(),{day:'2-digit',month:'2-digit'});}
function dayName(i){var d=WP.addDays(monday(),i);return d.toLocaleDateString(B.locale(),{weekday:'long'});}
function saveLocal(){store.set('pendingIds',state.pendingIds);store.set('pendingDeletes',state.pendingDeletes);
 store.set('ownIds',state.ownIds);store.set('entries',state.entries);store.set('myName',state.myName);store.set('myColor',state.myColor);
 try{if(state.myName)localStorage.setItem('stundenliste_name',state.myName);}catch(e){}}
function isOwn(e){return state.ownIds.indexOf(e.id)>=0;}
function myColor(){
 if(WP.nameKey(state.myName)==='boris')return '#ff00ff';
 return B.colorFor(state.myName)||state.myColor||WP.PALETTE[0];
}
function timeLabel(start,end,shift){
 var v=WP.validateTimes(start,end,shift);
 if(!v.ok)return start+'–'+end;
 var label=start+'–'+end+(v.overnight?' (+1)':'');
 if(WP.SHIFTS[shift]&&(start!==WP.SHIFTS[shift].start||end!==WP.SHIFTS[shift].end)){
   if(start===WP.SHIFTS[shift].start)label+=' · '+t('planOnlyUntil',{time:end});
   else if(end===WP.SHIFTS[shift].end)label+=' · '+t('planOnlyFrom',{time:start});
   else label+=' · '+t('planDeviating');
 }
 return label;
}
function shiftLabel(shift){return WP.SHIFTS[shift].icon+' '+t(shift==='frueh'?'earlyShift':shift==='spaet'?'lateShift':'nightShift');}

/* Demo */
function demoEntries(){
 var dates=WP.weekDates(monday());
 var demo=[['Amina',0,'frueh','06:00','14:00'],['Boris',0,'frueh','06:00','12:00'],
  ['Cem',0,'frueh','07:00','14:00'],['Dana',0,'frueh','06:00','14:00'],
  ['Elif',0,'frueh','06:00','13:00'],['Boris',0,'nacht','22:00','06:00'],
  ['Cem',1,'spaet','14:00','22:00'],['Dana',2,'frueh','06:00','14:00'],
  ['Amina',2,'frueh','06:00','14:00'],['Boris',3,'spaet','14:00','22:00'],
  ['Elif',4,'nacht','22:00','06:00'],['Cem',5,'frueh','06:00','14:00'],['Dana',6,'spaet','14:00','22:00']];
 return demo.map(function(d,i){
  var color=d[0]==='Boris'?'#ff00ff':WP.PALETTE[i%WP.PALETTE.length];
  return WP.makeEntry('demo-'+i,d[0],dates[d[1]],d[2],d[3],d[4],color);});
}
function visibleEntries(){return state.demo?demoEntries():state.entries;}

/* Sync */
function banner(msg,ok){var b=$('planSyncBanner');if(!b)return;b.hidden=!msg;b.textContent=msg||'';
 b.className='banner'+(ok?' ok':'');}
var loadSeq=0;
function flushPending(){
 if(!state.sync)return;
 state.pendingDeletes.slice().forEach(function(id){
   B.rpc('wp_delete',{p_code:B.groupCode(),p_id:id}).then(function(){
     state.pendingDeletes=state.pendingDeletes.filter(function(x){return x!==id;});saveLocal();
   }).catch(function(){});
 });
 state.entries.filter(function(e){return state.pendingIds.indexOf(e.id)>=0;}).forEach(pushEntry);
}
function loadRemote(){
 if(!B.shared||!B.groupCode()){state.sync=false;banner(t('planSyncLocal'));return Promise.resolve();}
 var seq=++loadSeq, dates=WP.weekDates(monday());
 if(B.ensureChefWeek)B.ensureChefWeek(dates).then(function(){render();});
 return B.rpc('wp_list',{p_code:B.groupCode(),p_from:dates[0],p_to:WP.isoDate(WP.addDays(monday(),7))})
 .then(function(rows){
   if(seq!==loadSeq)return;
   state.sync=true;
   var remote=WP.sanitizeEntries((rows||[]).map(function(r){
     return {id:r.id,name:r.name,date:r.work_date,shift:r.shift,
       start:String(r.start_time).slice(0,5),end:String(r.end_time).slice(0,5),
       color:WP.nameKey(r.name)==='boris'?'#ff00ff':r.color};}))||[];
   var remoteIds={};remote.forEach(function(e){remoteIds[e.id]=true;});
   state.pendingDeletes=state.pendingDeletes.filter(function(id){return remoteIds[id];});
   state.pendingIds=state.pendingIds.filter(function(id){
     if(!remoteIds[id])return true;
     var local=state.entries.filter(function(e){return e.id===id;})[0];
     var srv=remote.filter(function(e){return e.id===id;})[0];
     return local&&srv&&(local.start!==srv.start||local.end!==srv.end||local.name!==srv.name||local.color!==srv.color);
   });
   state.entries=WP.mergeEntries(state.entries,remote,dates,state.pendingIds,state.pendingDeletes);
   saveLocal();render();flushPending();
   var offen=state.pendingIds.length+state.pendingDeletes.length;
   banner(offen?t('planSyncPending',{n:offen}):t('planSyncActive'),true);
 }).catch(function(e){
   if(seq!==loadSeq)return;
   state.sync=false;render();
   if(/wp_list|404|PGRST202/.test(e.message))banner(t('planSyncNotSetup'));
   else if(/falscher Gruppen-Code/.test(e.message))banner(t('planSyncWrong'));
   else banner(t('planSyncOffline'));
 });
}
function pushEntry(e){
 state.pendingDeletes=state.pendingDeletes.filter(function(id){return id!==e.id;});
 if(state.pendingIds.indexOf(e.id)<0)state.pendingIds.push(e.id);
 saveLocal();if(!state.sync)return;
 var snapshot=JSON.stringify(e);
 B.rpc('wp_upsert',{p_code:B.groupCode(),p_id:e.id,p_name:e.name,p_date:e.date,p_shift:e.shift,p_start:e.start,p_end:e.end,p_color:e.color})
 .then(function(){
   var cur=state.entries.filter(function(x){return x.id===e.id;})[0];
   if(cur&&JSON.stringify(cur)===snapshot){
     state.pendingIds=state.pendingIds.filter(function(id){return id!==e.id;});saveLocal();
   }else if(cur)pushEntry(cur);
 }).catch(function(){banner(t('planSendFailed'));});
}
function pushDelete(id){
 state.pendingIds=state.pendingIds.filter(function(x){return x!==id;});
 if(B.groupCode()&&state.pendingDeletes.indexOf(id)<0)state.pendingDeletes.push(id);
 saveLocal();if(!state.sync)return;
 B.rpc('wp_delete',{p_code:B.groupCode(),p_id:id}).then(function(){
   state.pendingDeletes=state.pendingDeletes.filter(function(x){return x!==id;});saveLocal();
 }).catch(function(){banner(t('planSendFailed'));});
}

/* Aktionen */
var toastTimer=null;
function toast(msg,undoFn){
 var el=$('planToast');
 if(!el){el=document.createElement('div');el.id='planToast';el.className='undoToast';el.hidden=true;document.body.appendChild(el);}
 el.innerHTML='<span>'+esc(msg)+'</span>'+(undoFn?'<button type="button" id="planToastUndo">'+esc(t('planUndo'))+'</button>':'');
 el.hidden=false;state.undo=undoFn;
 var b=$('planToastUndo');if(b)b.onclick=function(){if(state.undo)state.undo();el.hidden=true;};
 clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.hidden=true;},7000);
}
function confirmAction(title,text,yesLabel,fn){
 B.showInfoModal('<button type="button" class="planSheetBack" data-close-info>'+esc(t('planBack'))+'</button>'+
  '<h2>'+esc(title)+'</h2><p>'+text+'</p>'+
  '<div class="row wrap"><button type="button" data-close-info>'+esc(t('cancel'))+'</button>'+
  '<button type="button" class="primary" id="planConfirmYes">'+esc(yesLabel)+'</button></div>');
 $('planConfirmYes').onclick=function(){B.closeInfoModal();fn();};
}
function guardedAdd(date,shift,start,end){
 var warnings=[];
 if(date<WP.isoDate(new Date()))warnings.push(t('planPastWarn',{date:fmtDate(date)}));
 var ov=WP.findOverlaps(state.entries,state.myName,date,shift,start,end,null);
 if(ov.length)warnings.push(t('planOverlapWarn',{list:ov.map(function(e){
   return fmtDate(e.date)+' '+shiftLabel(e.shift)+' '+timeLabel(e.start,e.end,e.shift);}).join(', ')}));
 if(!warnings.length){addEntry(date,shift,start,end);return;}
 confirmAction(t('planReallyAdd'),warnings.map(esc).join('<br>'),t('planYesAdd'),
   function(){addEntry(date,shift,start,end);});
}
function addEntry(date,shift,start,end){
 var e=WP.makeEntry(uid(),state.myName,date,shift,start,end,myColor());
 state.entries.push(e);state.ownIds.push(e.id);
 B.registerPerson(e.name);saveLocal();pushEntry(e);render();
 if(B.logAudit)B.logAudit('created',e.name+' '+fmtDate(e.date),'',e.start+'–'+e.end,e.name);
 var di=WP.weekDates(monday()).indexOf(date);
 toast(t('planAdded',{name:e.name,day:dayName(di),shift:shiftLabel(shift),times:timeLabel(start,end,shift)}),
  function(){state.entries=state.entries.filter(function(x){return x.id!==e.id;});saveLocal();pushDelete(e.id);render();});
}
function removeEntry(entry){
 if(B.logAudit)B.logAudit('deleted',entry.name+' '+fmtDate(entry.date),entry.start+'–'+entry.end,'',entry.name);
 state.entries=state.entries.filter(function(x){return x.id!==entry.id;});
 saveLocal();pushDelete(entry.id);render();
 toast(t('planRemoved',{name:entry.name}),function(){
   state.entries.push(entry);saveLocal();pushEntry(entry);render();});
}
function askTimes(date,shift,others){
 var names=others.map(function(o){return esc(o.name)+' ('+esc(timeLabel(o.start,o.end,shift))+')';}).join(', ');
 var std=WP.defaultTimes(shift);
 B.showInfoModal('<button type="button" class="planSheetBack" data-close-info>'+esc(t('planBack'))+'</button>'+
  '<h2>'+esc(t('planAskTimes'))+'</h2><p>'+t('planAskText',{names:names,times:esc(timeLabel(std.start,std.end,shift))})+'</p>'+
  '<button type="button" class="primary" id="planAskNo" style="width:100%">'+esc(t('planStandardAdd'))+'</button>'+
  '<div style="height:10px"></div><button type="button" id="planAskUntil" style="width:100%">'+esc(t('planOptionalUntil'))+'</button>'+
  '<div style="height:10px"></div><button type="button" id="planAskYes" style="width:100%">'+esc(t('planChangeTimes'))+'</button>');
 $('planAskNo').onclick=function(){B.closeInfoModal();guardedAdd(date,shift,std.start,std.end);};
 $('planAskUntil').onclick=function(){timeEditor(date,shift,null,'end');};
 $('planAskYes').onclick=function(){timeEditor(date,shift,null);};
}
function timeEditor(date,shift,existing,focusPart){
 var tt=existing?{start:existing.start,end:existing.end}:WP.defaultTimes(shift);
 var foreign=existing&&!isOwn(existing);
 var dupes=existing?state.entries.filter(function(e){return e.date===date&&e.shift===shift&&WP.nameKey(e.name)===WP.nameKey(existing.name);}).length:0;
 B.showInfoModal('<button type="button" class="planSheetBack" data-close-info>'+esc(t('planBack'))+'</button>'+
  '<h2>'+esc(t('planTimesTitle',{shift:shiftLabel(shift),date:fmtDate(date)}))+'</h2>'+
  (foreign?'<p class="banner">'+esc(t('planForeignWarn',{name:existing.name}))+'</p>':'')+
  (dupes>1?'<p class="banner">'+esc(t('planDuplicateWarn',{name:existing.name,n:dupes}))+'</p>':'')+
  '<p class="hint">'+esc(t('planOptionalHint'))+'</p>'+
  '<label>'+esc(t('planStart'))+': <span id="planStartLbl"></span></label>'+
  '<input type="range" class="planRange" id="planStartRange" min="0" max="1425" step="15">'+
  '<label>'+esc(t('planEnd'))+': <span id="planEndLbl"></span></label>'+
  '<input type="range" class="planRange" id="planEndRange" min="0" max="1425" step="15">'+
  '<div class="row"><label>'+esc(t('planStart'))+'<input type="time" id="planStartTime" step="900"></label>'+
  '<label>'+esc(t('planEnd'))+'<input type="time" id="planEndTime" step="900"></label></div>'+
  '<p class="err" id="planTimeErr"></p>'+
  '<button type="button" class="primary" id="planSaveTimes" style="width:100%">'+esc(t('planSaveTimes'))+'</button>'+
  '<div style="height:10px"></div><button type="button" id="planStandard" style="width:100%">'+esc(t('planStandardRestore'))+'</button>'+
  (existing?'<div style="height:10px"></div><button type="button" id="planRemove" style="width:100%">'+esc(t('planRemoveMe'))+'</button>':''));
 function sync(from){
   if(from==='range'){$('planStartTime').value=WP.minToTime(+$('planStartRange').value);
     $('planEndTime').value=WP.minToTime(+$('planEndRange').value);}
   else{var s=WP.timeToMin($('planStartTime').value),e=WP.timeToMin($('planEndTime').value);
     if(s!==null)$('planStartRange').value=s;if(e!==null)$('planEndRange').value=e;}
   var v=WP.validateTimes($('planStartTime').value,$('planEndTime').value,shift);
   $('planStartLbl').textContent=$('planStartTime').value||'–';
   $('planEndLbl').textContent=($('planEndTime').value||'–')+(v.ok&&v.overnight?' '+t('planNextDay'):'');
   $('planTimeErr').textContent=v.ok?'':v.error;
   $('planSaveTimes').disabled=!v.ok;
 }
 $('planStartRange').value=WP.timeToMin(tt.start);$('planEndRange').value=WP.timeToMin(tt.end);
 $('planStartTime').value=tt.start;$('planEndTime').value=tt.end;sync('range');
 ['planStartRange','planEndRange'].forEach(function(id){$(id).oninput=function(){sync('range');};});
 ['planStartTime','planEndTime'].forEach(function(id){$(id).oninput=function(){sync('time');};});
 $('planStandard').onclick=function(){var d=WP.defaultTimes(shift);
   $('planStartTime').value=d.start;$('planEndTime').value=d.end;sync('time');};
 if(focusPart==='end')setTimeout(function(){$('planEndTime').focus();},50);
 $('planSaveTimes').onclick=function(){
   var s=$('planStartTime').value,e=$('planEndTime').value,v=WP.validateTimes(s,e,shift);
   if(!v.ok){$('planTimeErr').textContent=v.error;return;}
   var doSave=function(){
     if(existing){existing.start=s;existing.end=e;saveLocal();pushEntry(existing);render();
       toast(t('planTimesChanged',{times:timeLabel(s,e,shift)}),null);}
     else guardedAdd(date,shift,s,e);
   };
   B.closeInfoModal();
   if(foreign)confirmAction(t('planForeignChange'),
     esc(t('planForeignChangeText',{name:existing.name,times:timeLabel(s,e,shift)})),t('planYesChange'),doSave);
   else if(existing){
     var ov=WP.findOverlaps(state.entries,existing.name,date,shift,s,e,existing.id);
     if(ov.length)confirmAction(t('planOverlapTitle'),
       esc(t('planOverlapWarn',{list:ov.map(function(x){return fmtDate(x.date)+' '+shiftLabel(x.shift)+' '+timeLabel(x.start,x.end,x.shift);}).join(', ')})),
       t('planSaveAnyway'),doSave);
     else doSave();
   }else doSave();
 };
 if(existing)$('planRemove').onclick=function(){
   B.closeInfoModal();
   if(foreign)confirmAction(t('planForeignRemove'),
     esc(t('planForeignRemoveText',{name:existing.name})),t('planYesRemove'),
     function(){removeEntry(existing);});
   else removeEntry(existing);
 };
}
function onFieldTap(date,shift){
 if(state.demo){toast(t('planDemoNoReal'),null);return;}
 var d=WP.tapDecision(state.entries,date,shift,state.myName);
 if(d.action==='need-name'){toast(t('planNeedName'),null);
   $('planName').focus();$('planName').scrollIntoView({behavior:'smooth',block:'center'});return;}
 if(d.action==='remove'){timeEditor(date,shift,d.entry);return;}
 if(d.action==='ask-times'){askTimes(date,shift,d.others);return;}
 guardedAdd(date,shift,d.times.start,d.times.end);
}

/* Demo-Intro */
function showDemo(){
 B.showInfoModal('<button type="button" class="planSheetBack" data-close-info>'+esc(t('planBack'))+'</button>'+
  '<h2>🎬 '+esc(t('planDemoHow'))+'</h2><p>'+esc(t('planDemoStep1'))+'</p><p>'+esc(t('planDemoStep2'))+'</p>'+
  '<p>'+esc(t('planDemoTry'))+'</p>'+
  '<button type="button" class="planField" id="planDemoField"><div class="flabel">'+esc(shiftLabel('frueh'))+'</div>'+
  '<span id="planDemoChips"><span class="planChip" style="background:#81d4fa;color:#141414">Amina<span class="times">🕐 06:00–14:00</span></span></span>'+
  '<span class="hint" id="planDemoHint">'+esc(t('planTapAdd'))+'</span></button>'+
  '<p class="hint">'+esc(t('planDemoHint'))+'</p>'+
  '<p>'+esc(t('planDemoChef'))+'</p>'+
  '<button type="button" class="primary" id="planDemoChefBtn" style="width:100%;min-height:56px">'+esc(t('planDemoChefBtn'))+'</button>'+
  '<p class="hint" id="planDemoChefHint"></p>'+
  '<p>'+esc(t('planDemoGrid'))+'</p><p>'+esc(t('planDemoOpen'))+'</p>'+
  '<div class="openShiftRow"><div class="openShiftMain"><strong>🟢 '+esc(t('openShift'))+'</strong>'+
  '<span>06:00–14:00</span></div>'+
  '<button type="button" class="primary openTakeBtn" id="planDemoTake">'+esc(t('takeShift'))+'</button></div>'+
  '<button type="button" class="primary" data-close-info style="width:100%">'+esc(t('understood'))+'</button>');
 var people=[[WP.normName(state.myName)||'Du',myColor(),'06:00–12:00 · '+t('planOnlyUntil',{time:'12:00'})],
   ['Cem','#a5d6a7','06:00–14:00'],['Dana','#f48fb1','07:00–14:00 · '+t('planOnlyFrom',{time:'07:00'})],
   ['Elif','#ce93d8','06:00–14:00']],idx=0;
 $('planDemoChefBtn').onclick=function(){
   $('planDemoChefHint').textContent=t('planDemoChefDone');
 };
 $('planDemoTake').onclick=function(){
   this.disabled=true;this.textContent='✅ '+t('takeShift');
 };
 $('planDemoField').onclick=function(){
   if(idx>=people.length)return;
   var p=people[idx++];
   $('planDemoChips').innerHTML+='<span class="planChip" style="background:'+p[1]+';color:'+WP.textOn(p[1])+'">'+
     esc(p[0])+'<span class="times">🕐 '+esc(p[2])+'</span></span>';
   $('planDemoHint').textContent=idx<people.length?t('planDemoMore',{n:idx+1}):t('planDemoFull');
 };
}

function applyPersonColor(name,color){
 var key=WP.nameKey(name),changed=false;
 state.entries.forEach(function(e){
   if(WP.nameKey(e.name)===key&&e.color!==color){e.color=color;changed=true;pushEntry(e);}
 });
 if(WP.nameKey(state.myName)===key)state.myColor=color;
 saveLocal();render();
 return changed;
}

/* Rendern */
function render(){
 var grid=$('planGrid');if(!grid)return;
 var dates=WP.weekDates(monday()),today=WP.isoDate(new Date());
 $('planWeekRange').textContent=fmtDate(dates[0])+' – '+fmtDate(dates[6])+WP.parseISO(dates[6]).getFullYear();
 $('planWeekWhich').textContent=state.weekOffset===0?t('planThisWeek').replace('📍 ',''):
   state.weekOffset===1?t('planNextWeek'):state.weekOffset===-1?t('planLastWeek'):
   state.weekOffset>0?t('planInWeeks',{n:state.weekOffset}):t('planWeeksAgo',{n:-state.weekOffset});
 $('planThisWeek').textContent=t('planThisWeek');
 $('planDemoBanner').hidden=!state.demo;
 $('planDemoBanner').textContent=t('planDemoBanner');
 $('planDemoBtn').textContent=t('planDemoBtn');
 $('planSettingsSummary').textContent=t('planSettings');
 $('planDemoToggleLabel').textContent=t('planDemoToggle');
 $('planClearMine').textContent=t('planClearMine');
 var nameInput=$('planName');
 if(document.activeElement!==nameInput)nameInput.value=state.myName;
 $('planColorHint').textContent=t('colorFirstWins',{name:state.myName||'–'});
 var cur=myColor();
 var palette=WP.PALETTE.concat(['#ff00ff']);
 var owners=B.personColorOwners?B.personColorOwners():[];
 $('planSwatches').innerHTML=palette.map(function(c){
   var owner=owners.filter(function(o){return o.color===c&&WP.nameKey(o.name)!==WP.nameKey(state.myName);})[0];
   var taken=!!owner||(c==='#ff00ff'&&WP.nameKey(state.myName)!=='boris');
   var label=taken?t('colorTaken',{owner:owner?owner.name:'Boris'}):c;
   return '<button type="button" class="planSwatch'+(c===cur?' sel':'')+(taken?' isTaken':'')+'" data-plan-color="'+c+'" style="background:'+c+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"'+(taken?' disabled':'')+'>'+(taken?'✕':'')+'</button>';
 }).join('');
 Array.prototype.forEach.call(document.querySelectorAll('[data-plan-color]'),function(b){
   b.onclick=function(){
     if(!WP.normName(state.myName)){toast(t('planNeedName'),null);$('planName').focus();return;}
     B.claimColor(state.myName,b.dataset.planColor).then(function(res){
       if(!res.ok)toast(res.reason==='boris'?t('colorBorisFixed'):t('colorTaken',{owner:res.owner||''}),null);
       else{applyPersonColor(state.myName,res.color);toast(t('colorChanged',{name:state.myName}),null);}
       render();
     });
   };
 });
 var entries=visibleEntries(),myKey=WP.nameKey(state.myName);
 var chef=state.demo?[]:(B.chefEntries?B.chefEntries(dates):[]);
 function mins(x){return WP.timeToMin(x);}
 function overlapsChef(c){
   var cs=mins(c.start),ce=mins(c.end);if(ce<=cs)ce+=1440;
   return entries.some(function(e){
     if(e.date!==c.date)return false;
     if(!c.open&&WP.nameKey(e.name)!==WP.nameKey(c.name))return false;
     if(c.open&&WP.nameKey(e.name)!==myKey)return false;
     var s=mins(e.start),en=mins(e.end);if(en<=s)en+=1440;
     return cs<en&&s<ce;});
 }
 grid.innerHTML=dates.map(function(date,di){
   var fields=WP.SHIFT_KEYS.map(function(shift){
     var list=WP.entriesInField(entries,date,shift);
     var chips=list.map(function(e){
       var color=WP.nameKey(e.name)==='boris'?'#ff00ff':((B.registeredColor&&B.registeredColor(e.name))||e.color);
       return '<span class="planChip'+(WP.nameKey(e.name)===myKey&&myKey?' me':'')+'" style="background:'+esc(color)+';color:'+WP.textOn(color)+'">'+
        esc(e.name)+(isOwn(e)&&!state.demo?' <span class="ownDelete" data-del-own="'+esc(e.id)+'" role="button" tabindex="0" aria-label="'+esc(t('delete'))+'">✕</span>':'')+
        '<span class="times">🕐 '+esc(timeLabel(e.start,e.end,e.shift))+'</span></span>';
     }).join('');
     var chefList=chef.filter(function(c){return c.date===date&&c.shift===shift;});
     var chefChips=chefList.map(function(c){
       var warn=overlapsChef(c)?' ⚠️':'';
       var times='🕐 '+esc(c.start+'–'+c.end+(mins(c.end)<=mins(c.start)?' (+1)':''));
       if(c.open)return '<span class="planChip chefOpen" data-chef-open="'+esc(c.id)+'" role="button" tabindex="0">'+
         esc(t('chefOpenTap'))+warn+'<span class="times">'+times+'</span></span>';
       var color=WP.nameKey(c.name)==='boris'?'#ff00ff':((B.registeredColor&&B.registeredColor(c.name))||B.colorFor(c.name));
       if(c.taken)return '<span class="planChip takenChip" style="background:'+esc(color)+';color:'+WP.textOn(color)+'">'+
         esc(c.name)+' <span class="chefBadge">'+esc(t('takenBadge'))+'</span>'+warn+
         '<span class="times">'+times+'</span></span>';
       return '<span class="planChip chefChip" style="background:#ffffff;color:#000000;border-left:10px solid '+esc(color)+'">'+
         '<span class="chefDot" style="background:'+esc(color)+'"></span>'+esc(c.name)+
         ' <span class="chefBadge">'+esc(t('chefPlanBadge'))+'</span>'+warn+
         '<span class="times">'+times+'</span></span>';
     }).join('');
     var total=list.length+chefList.filter(function(c){return !c.open;}).length;
     return '<button type="button" class="planField" data-plan-date="'+date+'" data-plan-shift="'+shift+'">'+
      '<div class="flabel"><span>'+esc(shiftLabel(shift))+'</span>'+
      (total?'<span class="count">'+esc(B.tp('planPerson',total))+'</span>':'')+'</div>'+
      (chips+chefChips||'<span class="hint">'+esc(t('planTapAdd'))+'</span>')+'</button>';
   }).join('');
   return '<section class="planDay'+(date===today?' today':'')+'"><h2>'+esc(dayName(di))+
     ' <span class="hint">'+fmtDate(date)+'</span></h2>'+fields+'</section>';
 }).join('');
 Array.prototype.forEach.call(document.querySelectorAll('[data-plan-date]'),function(b){
   b.onclick=function(){onFieldTap(b.dataset.planDate,b.dataset.planShift);};
 });
 Array.prototype.forEach.call(document.querySelectorAll('[data-del-own]'),function(el){
   el.onclick=function(ev){
     ev.stopPropagation();
     var entry=state.entries.filter(function(x){return x.id===el.dataset.delOwn;})[0];
     if(!entry)return;
     confirmAction(t('deleteOwnTitle'),
       esc(entry.name+' · '+fmtDate(entry.date)+' '+shiftLabel(entry.shift)+' '+timeLabel(entry.start,entry.end,entry.shift)),
       t('delete'),function(){removeEntry(entry);});
   };
 });
 Array.prototype.forEach.call(document.querySelectorAll('[data-chef-open]'),function(el){
   el.onclick=function(ev){ev.stopPropagation();if(B.takeOpenShift)B.takeOpenShift(el.dataset.chefOpen);};
 });
}

/* Bereichswechsel */
function setArea(area){
 var plan=area==='plan';
 $('hoursArea').hidden=plan;$('planArea').hidden=!plan;
 $('areaHours').setAttribute('aria-pressed',String(!plan));
 $('areaPlan').setAttribute('aria-pressed',String(plan));
 try{localStorage.setItem('stundenliste_bereich',area);}catch(e){}
 if(plan){render();loadRemote();}
 window.scrollTo(0,0);
}
$('areaHours').onclick=function(){setArea('hours');};
$('areaPlan').onclick=function(){setArea('plan');};
$('planPrevWeek').onclick=function(){state.weekOffset--;render();if(state.sync)loadRemote();};
$('planNextWeek').onclick=function(){state.weekOffset++;render();if(state.sync)loadRemote();};
$('planThisWeek').onclick=function(){state.weekOffset=0;render();if(state.sync)loadRemote();};
$('planName').oninput=function(){state.myName=this.value;saveLocal();render();};
$('planDemoBtn').onclick=showDemo;
$('planDemoToggle').onchange=function(){state.demo=this.checked;render();};
$('planClearMine').onclick=function(){
 var dates=WP.weekDates(monday()),k=WP.nameKey(state.myName);
 if(!k){toast(t('planNeedName'),null);return;}
 var mine=state.entries.filter(function(e){return dates.indexOf(e.date)>=0&&WP.nameKey(e.name)===k&&isOwn(e);});
 var foreign=state.entries.filter(function(e){return dates.indexOf(e.date)>=0&&WP.nameKey(e.name)===k&&!isOwn(e);}).length;
 if(!mine.length){toast(foreign?t('planClearForeign'):t('planClearNone'),null);return;}
 confirmAction(t('planClearTitle'),
   esc(t('planClearText',{n:mine.length,name:state.myName}))+'<br>'+
   mine.map(function(e){return esc(fmtDate(e.date)+' '+shiftLabel(e.shift)+' '+timeLabel(e.start,e.end,e.shift));}).join('<br>'),
   t('planClearYes'),function(){
     var ids=mine.map(function(e){return e.id;});
     state.entries=state.entries.filter(function(e){return ids.indexOf(e.id)<0;});
     saveLocal();ids.forEach(pushDelete);render();
     toast(t('planCleared',{n:mine.length}),function(){
       state.entries=state.entries.concat(mine);saveLocal();mine.forEach(pushEntry);render();});
   });
};
window.addEventListener('offline',function(){state.sync=false;banner(t('planSyncOffline'));});
window.addEventListener('online',function(){if(!$('planArea').hidden)loadRemote();});
document.addEventListener('visibilitychange',function(){
 if(!document.hidden&&!$('planArea').hidden){render();if(!state.sync)loadRemote();}});
// Nicht-Rand-Swipe wechselt im Planen-Bereich die Woche.
var touchX=null,touchY=null;
document.addEventListener('touchstart',function(e){
 if($('planArea').hidden)return;
 var tt=e.changedTouches[0];
 touchX=(tt.clientX>28&&tt.clientX<innerWidth-28)?tt.clientX:null;touchY=tt.clientY;
},{passive:true});
document.addEventListener('touchend',function(e){
 if(touchX===null||$('planArea').hidden||!$('infoModal').hidden)return;
 var tt=e.changedTouches[0],dx=tt.clientX-touchX,dy=tt.clientY-touchY;
 if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6){
   state.weekOffset+=dx<0?1:-1;render();if(state.sync)loadRemote();
 }
 touchX=null;
},{passive:true});

var delWeekBtn=$('planDeleteWeek');
if(delWeekBtn)delWeekBtn.onclick=function(){
 if(state.demo){toast(t('planDemoNoReal'),null);return;}
 var dates=WP.weekDates(monday());
 var avail=state.entries.filter(function(e){return dates.indexOf(e.date)>=0;});
 var chef=B.chefWeekEntries?B.chefWeekEntries(dates):[];
 var open=chef.filter(function(e){return WP.nameKey(e.name)==='offen';}).length;
 if(!avail.length&&!chef.length){toast(t('deleteWeekEmpty'),null);return;}
 confirmAction(t('deleteWeekTitle'),
   esc(t('deleteWeekText',{from:fmtDate(dates[0]),to:fmtDate(dates[6]),
     avail:avail.length,chef:chef.length,open:open})),
   t('deleteWeekYes'),function(){
     var availCopy=avail.slice();
     state.entries=state.entries.filter(function(e){return dates.indexOf(e.date)<0;});
     saveLocal();availCopy.forEach(function(e){pushDelete(e.id);});
     var done=function(chefCopy){
       if(B.logAudit)B.logAudit('weekDeleted',fmtDate(dates[0])+'–'+fmtDate(dates[6]),
         String(availCopy.length+chefCopy.length),'',state.myName||undefined);
       render();
       toast(t('deleteWeekDone',{n:availCopy.length+chefCopy.length}),function(){
         state.entries=state.entries.concat(availCopy);saveLocal();
         availCopy.forEach(pushEntry);
         if(B.restoreChefWeek)B.restoreChefWeek(chefCopy).then(render);else render();
       });
     };
     if(B.deleteChefWeek)B.deleteChefWeek(dates).then(done);else done([]);
   });
};
window.Planen={render:render,setArea:setArea,showDemo:showDemo,applyPersonColor:applyPersonColor,
 onReady:function(){
   if(storageWarning)banner(t('planStorageWarn'));
   var startArea=location.hash==='#planen'?'plan':
     (localStorage.getItem('stundenliste_bereich')==='plan'?'plan':'hours');
   setArea(startArea);
 }};
render();
})();
