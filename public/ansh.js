const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let state={items:[],accounts:[],catalog:[],tasks:[],drafts:[]},view='llm',messages=[],busy=false,filter='All',catalogRows=[],catalogSeq=0;
let listening=null,voiceMode='push',speakReplies=false;
async function api(op,data={}){
 const r=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,op})});
 const j=await r.json();if(!r.ok)throw new Error(j.error||'Request failed');return j;
}
function toast(text){const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),3500);}
async function refresh(){state=await api('workspace');render();}
const date=t=>{const d=new Date(t);return Number.isNaN(d.getTime())?'—':d.toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});};
const initials=n=>String(n||'A').split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase();
function rail(){
 const active=state.accounts.filter(a=>a.status==='ACTIVE');
 const suggested=['Gmail','LinkedIn','Instagram'].filter(n=>!active.some(a=>a.name===n));
 const direct=[['Telegram',state.connections?.telegramConfigured],['Zerodha Kite',state.connections?.kiteConfigured],['Mudrex',state.connections?.mudrexConfigured]].filter(x=>x[1]).map(([name])=>({name,active:true}));
 const names=[...active.map(a=>({name:a.name,active:true,alias:a.alias,attention:a.needsAttention})),...direct,...suggested.map(name=>({name,active:false}))];
 $('#connectors').innerHTML=names.map(a=>'<div class="source"><div class="row"><div class="source-name"><span class="source-mark">'+esc(initials(a.name))+'</span>'+esc(a.name)+'</div><i class="dot '+(a.active?'active':'')+'"></i></div><div class="meta">'+(a.attention?'Sync needs attention':a.active?'Connected':'Not connected')+(a.alias&&a.alias!==a.name?' · '+esc(a.alias):'')+'</div></div>').join('');
 $('#tasks').innerHTML=state.tasks.length?state.tasks.map(t=>'<div class="task"><div class="row"><h3>'+esc(t.title)+'</h3><button class="quiet" data-toggle="'+esc(t.id)+'">'+(t.enabled?'Pause':'Resume')+'</button></div><div class="meta">'+esc(t.repeat)+' · '+esc(date(t.runAt))+(t.enabled?'':' · Paused')+'</div></div>').join(''):'<p class="empty">No scheduled tasks yet.</p>';
 $('#model-status').textContent=state.modelReady?'Model configured':'Local mode';
}
function chatView(){
 return '<div class="workspace chat"><div class="welcome"><div class="kicker">Personal assistant</div><h1>How can I help, Ansh?</h1><p class="sub">Ask about your business activity, prepare a report or schedule a recurring briefing.</p>'+
 (!messages.length?'<div class="chips">'+['Summarize my recent activity','Draft a business briefing','Schedule a daily report'].map(q=>'<button class="chip" data-question="'+esc(q)+'">'+esc(q)+'</button>').join('')+'</div>':'')+'</div>'+
 '<div class="log">'+messages.map((m,i)=>'<div class="message '+(m.role==='user'?'user':'')+'"><span class="label">'+(m.role==='user'?'You':'Ansh')+'</span>'+esc(m.text)+(m.role==='assistant'?'<div class="message-actions">'+
 '<button class="quiet" data-report="'+i+'">Save as report</button>'+(m.proposal?'<button class="quiet" data-proposal="'+i+'">Review schedule</button>':'')+'</div>':'')+'</div>').join('')+(busy?'<div class="meta">Thinking…</div>':'')+'</div>'+
 '<form class="composer" id="chat-form"><textarea name="question" id="question" placeholder="Message Ansh Personal Assistant…" aria-label="Message" required></textarea><div class="toolbar"><button type="button" class="voice" data-action="voice">Voice</button><button class="primary" '+(busy?'disabled':'')+'>Send</button></div></form>'+
 (!state.modelReady?'<p class="hint">Local search mode. Configure an AI Gateway or OpenAI key for conversational responses.</p>':'')+'</div>';
}
function dashboard(){
 const items=state.items.filter(x=>filter==='All'||x.direction===filter);
 return '<div class="workspace"><div class="row"><div><div class="kicker">Workspace</div><h1>Dashboard</h1></div><button class="secondary" data-action="sync">Refresh data</button></div><p class="sub">A summary of your connected activity.</p>'+
 '<div class="metrics">'+[['Incoming',state.items.filter(x=>x.direction==='incoming').length],['Outgoing',state.items.filter(x=>x.direction==='outgoing').length],['Unread',state.items.filter(x=>x.unread).length],['Activity',state.items.length],['Connected apps',new Set(state.accounts.filter(a=>a.status==='ACTIVE').map(a=>a.slug)).size],['Reports & drafts',state.drafts.length]].map(([n,v])=>'<div class="metric"><span>'+esc(n)+'</span><strong>'+v+'</strong></div>').join('')+'</div>'+
 '<section class="panel"><h2>Recent activity</h2><div class="filters">'+['All','incoming','outgoing','update'].map(f=>'<button class="'+(f===filter?'active':'')+'" data-filter="'+f+'">'+esc(f[0].toUpperCase()+f.slice(1))+'</button>').join('')+'</div>'+
 (items.length?items.slice(0,50).map((x,i)=>'<div class="activity"><div class="row"><h3>'+esc(x.title)+'</h3><span class="meta">'+esc(date(x.stamp))+'</span></div><p>'+esc(x.source+' · '+x.body.slice(0,220))+'</p><button class="quiet" data-detail="'+esc(x.id)+'">View details</button></div>').join(''):'<p class="empty">Connect an app and refresh to see activity.</p>')+'</section>'+
 '<section class="panel"><h2>Reports & drafts</h2>'+(state.drafts.length?state.drafts.map(d=>'<div class="activity"><h3>'+esc(d.subject)+'</h3><p>'+esc(d.body.slice(0,180))+'</p><button class="quiet" data-draft="'+esc(d.id)+'">Read report</button></div>').join(''):'<p class="empty">Saved reports will appear here.</p>')+'</section></div>';
}
function render(){
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.view===view)));
 $('#view').innerHTML=view==='llm'?chatView():dashboard();rail();const log=$('.log');if(log)log.scrollTop=log.scrollHeight;
}
function modal(title,html){
 $('#dialog-body').innerHTML='<div class="dialog-head"><h2>'+esc(title)+'</h2><button class="quiet" data-action="close">Close</button></div>'+html;
 if(!$('#dialog').open)$('#dialog').showModal();
}
function close(){if($('#dialog').open)$('#dialog').close();}
function localInput(d){const t=new Date(d);return new Date(t.getTime()-t.getTimezoneOffset()*60000).toISOString().slice(0,16);}
function taskForm(p={}){
 const valid=p&&p.runAt&&!Number.isNaN(new Date(p.runAt).getTime());
 modal('Schedule a report','<form id="task-form"><label class="field">Task name<input name="title" required maxlength="120" value="'+esc(p?.title||'')+'"></label>'+
 '<label class="field">Report instructions<textarea name="prompt" required maxlength="2000">'+esc(p?.prompt||'')+'</textarea></label>'+
 '<label class="field">First run<input type="datetime-local" name="runAt" required value="'+localInput(valid?p.runAt:Date.now()+3600000)+'"></label>'+
 '<label class="field">Repeat<select name="repeat">'+['once','daily','weekly'].map(x=>'<option '+(x===(p?.repeat||'daily')?'selected':'')+' value="'+x+'">'+x+'</option>').join('')+'</select></label>'+
 '<p class="notice">Reports are saved in the workspace. Runs depend on the Vercel schedule.</p><div class="actions"><button class="primary">Schedule</button></div></form>');
}
function catalogModal(){
 modal('Manage connectors','<p class="meta">Search Composio’s catalog. Supported apps also sync activity into the dashboard.</p><button class="secondary" data-action="import">Import activity</button>'+
 (!state.composioReady?'<p class="notice">Add your Composio project key to enable live connections.</p>':'')+
 '<label class="field">Search apps<input id="catalog-search" placeholder="Search apps…" autocomplete="off"></label><div class="catalog-list" id="catalog-list"></div>');
 void searchCatalog('');
}
function importForm(){
 modal('Import activity','<form id="import-form"><label class="field">Source<select name="source">'+
 ['WhatsApp','Telegram','NoiseFit','Apple Fitness','SBI Securities','Zerodha Kite','Mudrex','Gmail','Messaging','LinkedIn','Instagram'].map(s=>'<option>'+esc(s)+'</option>').join('')+
 '</select></label><label class="field">Activity as JSON<textarea name="items" required placeholder=\'[{"title":"Client update","body":"Follow up tomorrow","direction":"incoming","stamp":"2026-12-25T10:00:00Z"}]\'></textarea></label>'+
 '<p class="notice">Use an array of items with title, body, optional stamp and direction. Directions can be incoming, outgoing or update.</p><div class="actions"><button class="primary">Import</button></div></form>');
}
async function searchCatalog(q){
 const seq=++catalogSeq;
 try{const rows=await api('catalog',{query:q});if(seq!==catalogSeq||!$('#catalog-list'))return;catalogRows=rows;
 $('#catalog-list').innerHTML=rows.map(a=>'<div class="catalog-row"><div><h3>'+esc(a.name)+'</h3><div class="meta">'+(a.readSync?'Activity sync available':'Connection only')+'</div></div>'+
 '<button class="secondary" data-connect="'+esc(a.slug)+'" '+(!state.composioReady?'disabled':'')+'>Connect</button></div>').join('')||'<p class="empty">No matching apps.</p>';
 }catch(e){toast(e.message);}
}
async function ask(q){
 if(!q.trim()||busy)return;
 const history=messages.map(({role,text})=>({role,text}));
 messages.push({role:'user',text:q.trim()});busy=true;view='llm';render();
 try{const r=await api('chat',{question:q,history,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});messages.push({role:'assistant',text:r.text,proposal:r.proposal});if(speakReplies&&'speechSynthesis' in window){window.speechSynthesis.cancel();window.speechSynthesis.speak(new SpeechSynthesisUtterance(r.text));}}
 catch(e){messages.push({role:'assistant',text:e.message});}
 finally{busy=false;render();$('#question')?.focus();}
}
function voice(){
 modal('Voice settings','<form id="voice-form"><label class="field">Listening mode<select name="mode">'+
 [['push','Push to talk'],['continuous','Continuous conversation'],['wake','Wake phrase “Hey Ansh”']].map(([v,n])=>'<option value="'+v+'" '+(voiceMode===v?'selected':'')+'>'+n+'</option>').join('')+
 '</select></label><label class="field"><span><input type="checkbox" name="speak" '+(speakReplies?'checked':'')+'> Speak replies</span></label><p class="notice">Listening requires microphone permission and an open browser tab.</p><div class="actions">'+
 (listening?'<button type="button" class="secondary" data-action="stop-voice">Stop listening</button>':'')+'<button class="primary">Start listening</button></div></form>');
}
function stopVoice(){
 const r=listening;listening=null;if(r){r.onend=null;r.stop();}
}
function startVoice(mode){
 const R=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!R)return toast('Speech recognition is unavailable in this browser.');
 stopVoice();voiceMode=mode;
 let armedUntil=0;const r=new R();listening=r;r.lang='en-US';r.continuous=mode!=='push';r.interimResults=false;
 r.onresult=e=>{
  if('speechSynthesis' in window&&window.speechSynthesis.speaking)return;
  for(let i=e.resultIndex;i<e.results.length;i++){
   if(!e.results[i].isFinal)continue;
   let q=e.results[i][0].transcript.trim();
   if(mode==='wake'){const m=q.match(/\bhey ansh\b[\s,.:]*(.*)/i);if(m){q=m[1].trim();if(!q){armedUntil=Date.now()+10000;toast('Ansh is listening');continue;}}else if(Date.now()>armedUntil)continue;armedUntil=0;}
   if(mode==='push'){const input=$('#question');if(input){input.value=q;input.focus();}}
   else if(q&&!busy){void ask(q);}
  }
 };
 r.onerror=e=>{if(['not-allowed','service-not-allowed','audio-capture'].includes(e.error)){stopVoice();toast('Microphone unavailable.');}};
 r.onend=()=>{if(listening!==r)return;if(mode==='push'){listening=null;return;}try{r.start();}catch{listening=null;}};
 try{r.start();toast('Listening…');}catch{listening=null;toast('Microphone unavailable.');}
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 try{
  if(d.view){view=d.view;render();return;}
  if(d.filter){filter=d.filter;render();return;}
  if(d.question){void ask(d.question);return;}
  if(d.action==='close'){close();return;}
  if(d.action==='catalog'){catalogModal();return;}
  if(d.action==='import'){importForm();return;}
  if(d.action==='new-task'){taskForm();return;}
  if(d.action==='voice'){voice();return;}
  if(d.action==='stop-voice'){stopVoice();close();toast('Listening stopped');return;}
  if(d.action==='sync'){b.disabled=true;toast('Refreshing activity…');await api('sync');await refresh();toast('Refresh complete');return;}
  if(d.connect){b.disabled=true;const r=await api('connect',{slug:d.connect});location.assign(r.url);return;}
  if(d.toggle){await api('toggle-task',{id:d.toggle});await refresh();return;}
  if(d.proposal){taskForm(messages[Number(d.proposal)].proposal);return;}
  if(d.report){const m=messages[Number(d.report)];modal('Save report','<form id="report-form"><label class="field">Title<input name="title" value="Business report" required></label><label class="field">Report<textarea name="body" required>'+esc(m.text)+'</textarea></label><div class="actions"><button class="primary">Save report</button></div></form>');return;}
  if(d.detail){const x=state.items.find(y=>y.id===d.detail);if(x)modal(x.title,'<p class="meta">'+esc(x.source+' · '+date(x.stamp))+'</p><div class="detail-text">'+esc(x.body)+'</div>');return;}
  if(d.draft){const x=state.drafts.find(y=>y.id===d.draft);if(x)modal(x.subject||'Report','<div class="detail-text">'+esc(x.body)+'</div>');return;}
 }catch(err){b.disabled=false;toast(err.message);}
});
document.addEventListener('input',e=>{if(e.target.id==='catalog-search'){clearTimeout(searchCatalog.timer);searchCatalog.timer=setTimeout(()=>void searchCatalog(e.target.value),250);}});
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));
 try{
  if(f.id==='chat-form'){void ask(d.question);return;}
  if(f.id==='task-form'){d.runAt=new Date(d.runAt).toISOString();await api('task',d);close();await refresh();toast('Task scheduled');return;}
  if(f.id==='report-form'){await api('report',d);close();await refresh();toast('Report saved');return;}
  if(f.id==='voice-form'){speakReplies=d.speak==='on';close();startVoice(d.mode);return;}
  if(f.id==='import-form'){const items=JSON.parse(d.items);const r=await api('import',{source:d.source,items});close();await refresh();toast('Imported '+r.count+' items');return;}
 }catch(err){toast(err.message);}
});
void refresh().catch(e=>{render();toast(e.message);});
if(new URLSearchParams(location.search).get('connected')==='1'){history.replaceState({},'',location.pathname);void api('sync').then(refresh).then(()=>toast('Connection refreshed')).catch(e=>toast(e.message));}

