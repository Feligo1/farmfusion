"use strict";
const $=id=>document.getElementById(id), page=document.body.dataset.page||"overview";
const moduleInfo={
 crop:{name:"Crop health",file:"crop.html",summary:"Monitor crop conditions and record field observations",key:"cropRisk",metrics:[["cropRisk","Simulated crop risk","%",100],["humidity","Air humidity","%",100],["air","Air temperature","°C",45]],fields:[["field","Field or plot","text"],["crop","Crop","select",["Maize","Soybean","Tomato","Groundnut","Wheat","Other"]],["symptom","Observed symptoms","select",["No visible symptoms","Leaf spots","Wilting","Pest damage","Discoloration","Other"]],["notes","Observation notes","textarea"]],recordTitle:"Crop inspection log",formTitle:"Record crop inspection",desc:"Record field observations and review the environmental risk simulation. Images are previewed locally, not classified by AI."},
 irrigation:{name:"Smart irrigation",file:"irrigation.html",summary:"Monitor soil moisture and operate the virtual pump",key:"moisture",metrics:[["moisture","Soil moisture","%",100],["air","Air temperature","°C",45],["humidity","Air humidity","%",100]],fields:[["field","Field or plot","text"],["duration","Planned irrigation (minutes)","number",1,1440],["notes","Notes","textarea"]],recordTitle:"Irrigation plans",formTitle:"Save an irrigation plan",desc:"Set virtual pump thresholds, test automation and save planned watering sessions. Run saved plans against the simulator. No real equipment is controlled."},
 livestock:{name:"Livestock",file:"livestock.html",summary:"Track animal observations and simulated anomaly alerts",key:"animalTemp",metrics:[["animalTemp","Sensor temperature","°C",43],["activity","Activity index","%",100]],fields:[["animal","Animal ID / tag","text"],["species","Species","select",["Cattle","Goat","Sheep","Pig","Chicken","Other"]],["observation","Observed condition","select",["No visible concern","Reduced activity","Reduced feeding","Unusual behavior","Other concern"]],["notes","Observation notes","textarea"]],recordTitle:"Animal observation register",formTitle:"Record animal observation",desc:"Register individual animal checks and track virtual sensor anomalies. The system does not diagnose animal illness."},
 soil:{name:"Soil & fertilizer",file:"soil.html",summary:"Record soil tests and review demonstration flags",key:"ph",metrics:[["ph","Soil pH","",14],["nitrogen","Simulated nitrogen index","",150],["moisture","Soil moisture","%",100]],fields:[["field","Field or plot","text"],["ph","Measured soil pH","number",0,14,.1],["nitrogen","Nitrogen index (demo units)","number",0,150,1],["crop","Intended crop","select",["Maize","Soybean","Tomato","Groundnut","Wheat","Other"]],["notes","Test notes","textarea"]],recordTitle:"Soil test records",formTitle:"Record soil test",desc:"Record soil measurements and identify demo ranges that deserve investigation. Confirm real fertilizer decisions with a calibrated test and local agronomist."},
 storage:{name:"Grain storage",file:"storage.html",summary:"Register stored grain lots and monitor storage risks",key:"grainMoisture",metrics:[["grainMoisture","Grain moisture","%",30],["grainTemp","Storage temperature","°C",50]],fields:[["lot","Lot / batch ID","text"],["grain","Grain type","select",["Maize","Wheat","Soya beans","Sorghum","Rice","Other"]],["quantity","Quantity (kg)","number",.1,1000000,.1],["moisture","Recorded moisture (%)","number",0,100,.1],["temp","Recorded temperature (°C)","number",-10,80,.1],["notes","Storage location / notes","textarea"]],recordTitle:"Grain lot register",formTitle:"Register or update grain batch",desc:"Record grain lots, quantities and storage observations. Risk flags are illustrative, not a food safety certification."}
};
const fmt=n=>Number(n).toFixed(1).replace(/\.0$/,"");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const storeKey="farmfusion-v2",simKey="farmfusion-sim-v2";
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback}}
let records=read(storeKey,[]);if(!Array.isArray(records))records=[];
const simulator=new FarmSimulator(), saved=read(simKey,null);
if(saved&&saved.values&&saved.target&&Array.isArray(saved.history)){
 Object.assign(simulator,{scenario:saved.scenario,values:saved.values,target:saved.target,history:saved.history,step:saved.step,pump:saved.pump,auto:saved.auto,running:saved.running,low:saved.low??25,high:saved.high??40,remaining:saved.remaining??0,last:Date.now()});
}
let state=simulator.state(), editID=null, photoURL=null, searchQuery="";
function save(){
 try{
  localStorage.setItem(storeKey,JSON.stringify(records));
  const {scenario,values,target,history,step,pump,auto,running,low,high,remaining}=simulator;
  localStorage.setItem(simKey,JSON.stringify({scenario,values,target,history,step,pump,auto,running,low,high,remaining}));return true;
 }catch{const notice=$("notice");if(notice)notice.textContent="Browser storage unavailable. Records are retained only until this page closes.";return false;}
}
function status(id){return state.alerts.some(a=>a.module===id)?'<span class="chip warning">Review</span>':'<span class="chip">Normal</span>'}
function alertsHTML(list){return list.length?list.map(a=>'<div class="alert"><strong>'+esc(a.title)+'</strong><p>'+esc(a.description)+'</p></div>').join(""):'<p class="empty">No active simulation alerts.</p>'}
function routeNav(){
 const list=[["overview",{name:"Overview",file:"index.html"}],...Object.entries(moduleInfo)];
 $("nav").innerHTML=list.map(([id,m])=>'<a class="nav-item '+(page===id?'active':'')+'" '+(page===id?'aria-current="page"':'')+' href="'+m.file+'">'+m.name+'</a>').join("")+'<a class="nav-item" href="traceability.html">Identity &amp; traceability</a>';
 $("subtitle").textContent=page==="overview"?"Farm operations and monitoring":moduleInfo[page].summary;
}
function chartPanel(title){return '<section class="panel"><div class="panel-title"><h2>'+title+'</h2><small>Latest readings</small></div><canvas class="chart" id="chart" role="img" aria-label="'+title+' over time"></canvas></section>'}
function metricHTML(m){return m.metrics.map(([k,label,unit,max])=>'<div class="metric"><small>'+label+'</small><strong id="metric-'+k+'"></strong><div class="bar"><span id="bar-'+k+'"></span></div></div>').join("")}
function overview(){
 return '<div class="grid" id="summary"></div><div class="section-head"><h2>Farm operations</h2><small class="description">Current readings</small></div><div id="modules" class="module-grid"></div><div class="split">'+chartPanel("Soil moisture trend")+'<section class="panel"><div class="panel-title"><h2>Active alerts</h2></div><div id="alerts"></div></section></div><section class="panel records-panel"><div class="panel-title"><h2>Recent activity</h2><button type="button" class="outline" id="export">Export all records</button></div><div class="record-tools"><input id="record-search" type="search" placeholder="Search records" aria-label="Search records"><p id="record-count" class="description"></p></div><div id="records"></div></section>';
}
function fieldHTML(f){
 const [name,label,type,a,b,c]=f;let field;
 if(type==="select")field='<select name="'+name+'" required>'+a.map(x=>'<option>'+esc(x)+'</option>').join("")+'</select>';
 else if(type==="textarea")field='<textarea name="'+name+'" rows="3" placeholder="Optional notes"></textarea>';
 else field='<input name="'+name+'" type="'+type+'" required '+(type==="number"?'min="'+a+'" max="'+b+'" step="'+(c||1)+'"':'maxlength="120"')+'>';
 return '<label class="field '+(type==="textarea"?'wide':'')+'"><span>'+label+'</span>'+field+'</label>';
}
function detail(){
 const m=moduleInfo[page];
 return (page==="livestock"?'<section class="records-panel" style="margin-top:0;padding-top:0;border-top:0"><div class="panel-title"><h2>Animal identity and records</h2><a class="primary" href="traceability.html">Open traceability</a></div><p class="description">Register animals, link biometric identities, record vaccination and movement events, and trace recorded contacts.</p></section>':'')+'<div class="detail-grid">'+metricHTML(m)+'</div><div class="split">'+chartPanel(m.metrics[0][1]+" trend")+'<section class="panel"><div class="panel-title"><h2>Monitoring alerts</h2><div id="module-status"></div></div><div id="alerts"></div><p class="description">'+m.desc+'</p></section></div>'+
 (page==="irrigation"?'<section class="panel records-panel"><div class="panel-title"><h2>Virtual pump and automation</h2><span id="pump-state" class="chip"></span></div><p class="sim-note">Each sensor step represents one simulated irrigation minute. Plans stop automatically when their duration ends.</p><p id="plan-state" role="status"></p><div class="control"><div><strong>Manual pump</strong><small>Overrides automatic mode</small></div><button class="switch" type="button" role="switch" aria-label="Manual pump" id="pump" aria-checked="false"></button></div><div class="control"><div><strong>Automatic irrigation</strong><small>Uses moisture thresholds below</small></div><button class="switch" type="button" role="switch" aria-label="Automatic irrigation" id="auto" aria-checked="false"></button></div><form id="thresholds" class="record-form"><label class="field"><span>Switch on below (%)</span><input id="low" type="number" min="1" max="95" required></label><label class="field"><span>Switch off at (%)</span><input id="high" type="number" min="2" max="100" required></label><div class="wide actions"><button class="primary" type="submit">Save thresholds</button><small id="rule-notice" role="status"></small></div></form></section>':'')+
 '<section class="panel records-panel"><div class="panel-title"><h2 id="form-title">'+m.formTitle+'</h2></div><form id="record-form" class="record-form">'+m.fields.map(fieldHTML).join("")+
 (page==="crop"?'<label class="field wide"><span>Crop photo (optional preview)</span><input id="photo" type="file" accept="image/*"><span class="description">Photo preview only. Images are not analyzed or stored.</span><div id="preview"></div></label>':'')+
 '<div class="wide actions"><button class="primary" type="submit" id="save-record">Save record</button><button class="outline" type="button" id="cancel-edit" hidden>Cancel edit</button><small id="notice" role="status"></small></div></form></section><section class="panel records-panel"><div class="panel-title"><h2>'+m.recordTitle+'</h2><button type="button" class="outline" id="export">Export records</button></div><div class="record-tools"><input id="record-search" type="search" placeholder="Search records" aria-label="Search records"><p id="record-count" class="description"></p></div><div id="records"></div></section>';
}
function stat(l,v,n){return '<div class="stat"><small>'+l+'</small><strong>'+v+'</strong><p>'+n+'</p></div>'}
function updateLive(){
 state=simulator.state();save();
 $("connection").innerHTML='<span class="dot"></span>'+(state.running?'Simulation active':'Simulation paused');
 $("pause").textContent=state.running?"Pause":"Resume";$("scenario").value=state.scenario;
 if(page==="overview"){
  $("summary").innerHTML=stat("Virtual sensors",10,"Across five modules")+stat("Active alerts",state.alerts.length,"Current simulation")+stat("Saved records",records.length,"This browser")+stat("Virtual pump",state.pump?"On":"Off",state.auto?"Automatic mode":"Manual mode");
  $("modules").innerHTML=Object.entries(moduleInfo).map(([id,m])=>'<a class="module" href="'+m.file+'"><div class="module-info"><h3>'+m.name+'</h3><p>'+m.summary+'</p></div><span class="val">'+fmt(state.values[m.key])+m.metrics[0][2]+'</span>'+status(id)+'<span class="link">Open module</span></a>').join("");
  $("alerts").innerHTML=alertsHTML(state.alerts);
 }else{
  const m=moduleInfo[page];
  for(const [key,label,unit,max] of m.metrics){$("metric-"+key).textContent=fmt(state.values[key])+unit;$("bar-"+key).style.width=Math.max(0,Math.min(100,state.values[key]/max*100))+"%";}
  $("alerts").innerHTML=alertsHTML(state.alerts.filter(a=>a.module===page));$("module-status").innerHTML=status(page);
  if(page==="irrigation"){$("pump").setAttribute("aria-checked",state.pump);$("auto").setAttribute("aria-checked",state.auto);$("pump-state").textContent=state.pump?"Pump running":"Pump stopped";$("plan-state").textContent=state.remaining>0?"Active plan: "+state.remaining+" simulated minutes remaining.":"No timed irrigation plan running.";}
 }
 chart();
}
function chart(){
 const c=$("chart");if(!c||!state.history.length)return;const rect=c.getBoundingClientRect();if(!rect.width)return;
 const dpr=devicePixelRatio||1,w=rect.width,h=rect.height;c.width=w*dpr;c.height=h*dpr;
 const ctx=c.getContext("2d");ctx.scale(dpr,dpr);const key=page==="overview"?"moisture":moduleInfo[page].key,values=state.history.map(x=>x[key]),unit=page==="overview"?"%":moduleInfo[page].metrics[0][2];
 let min=Math.max(0,Math.floor(Math.min(...values)-3)),max=Math.ceil(Math.max(...values)+3);
 if(key==="ph"){min=Math.max(0,Math.min(min,4));max=Math.max(max,8);}
 const l=38,r=w-12,t=12,b=h-28;ctx.font="11px Segoe UI, Arial";ctx.fillStyle="#656b67";ctx.strokeStyle="#e7e8e6";
 for(let i=0;i<=4;i++){const y=b-(b-t)*i/4;ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();ctx.fillText(fmt(min+(max-min)*i/4),3,y+4);}
 const pts=values.map((v,i)=>[l+(r-l)*(values.length===1?0:i/(values.length-1)),b-(v-min)/(max-min)*(b-t)]);
 ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle="#4b6456";ctx.lineWidth=2;ctx.stroke();
 const [x,y]=pts.at(-1);ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fillStyle="#4b6456";ctx.fill();
 ctx.fillStyle="#656b67";ctx.fillText("Sample "+state.history[0].step,l,h-7);ctx.textAlign="right";ctx.fillText("Latest "+fmt(values.at(-1))+unit,r,h-7);
}
function recordStatus(d){
 if(page==="crop")return d.symptom==="No visible symptoms"?"Observation saved":"Inspection recommended";
 if(page==="irrigation")return "Plan recorded";
 if(page==="livestock")return d.observation==="No visible concern"?"Observation saved":"Follow-up recommended";
 if(page==="soil")return +d.ph<5.5||+d.ph>7.5||+d.nitrogen<25?"Review soil test":"Within demo range";
 if(page==="storage")return +d.moisture>=16||+d.temp>=32?"Inspect storage":"Within demo range";
}
function primaryLabel(record){let first=moduleInfo[record.module].fields[0][0];return record.data[first];}
function recordDetails(record){const fields=moduleInfo[record.module].fields.slice(1);return fields.map(([name,label])=>record.data[name]?label+": "+record.data[name]:"").filter(Boolean).join(" · ");}
function renderRecords(){
 const scoped=page==="overview"?records:records.filter(r=>r.module===page);const filtered=scoped.filter(r=>JSON.stringify(r).toLowerCase().includes(searchQuery.toLowerCase()));const shown=page==="overview"&&!searchQuery?filtered.slice(0,8):filtered;$("record-count").textContent=shown.length+" of "+scoped.length+" records";
 if(!shown.length){$("records").innerHTML='<p class="empty">No records match. '+(page==="overview"?"Open a module to add one.":"Use the form above to add your first record.")+'</p>';return;}
 $("records").innerHTML='<div class="table-scroll"><table><thead><tr><th>'+(page==="overview"?"Module":"Record")+'</th><th>'+(page==="overview"?"Record":"Details")+'</th><th>Status</th><th>Updated</th>'+(page==="overview"?'':'<th>Actions</th>')+'</tr></thead><tbody>'+shown.map(r=>'<tr><td>'+(page==="overview"?esc(moduleInfo[r.module].name):esc(primaryLabel(r)))+'</td><td>'+(page==="overview"?esc(primaryLabel(r)):esc(recordDetails(r)))+'</td><td>'+esc(r.status)+'</td><td>'+esc(new Date(r.updated).toLocaleString())+'</td>'+(page==="overview"?'':'<td class="record-actions"><button type="button" class="text-button" data-edit="'+esc(r.id)+'">Edit</button>'+(page==='irrigation'?'<button type="button" class="text-button" data-run="'+esc(r.id)+'">Run plan</button>':'')+'<button type="button" class="text-button" data-remove="'+esc(r.id)+'">Remove</button></td>')+'</tr>').join("")+'</tbody></table></div>';
 document.querySelectorAll("[data-run]").forEach(b=>b.onclick=()=>{const r=records.find(x=>x.id===b.dataset.run);if(!r)return;simulator.control("runPlan",Number(r.data.duration));simulator.control("running",true);updateLive();$("plan-state").scrollIntoView({block:"center"});});
 document.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>editRecord(b.dataset.edit));
 document.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{if(!confirm("Remove this record from this browser?"))return;records=records.filter(r=>r.id!==b.dataset.remove);if(editID===b.dataset.remove)cancelEdit();save();renderRecords();updateLive();});
}
function editRecord(id){const r=records.find(r=>r.id===id&&r.module===page);if(!r)return;editID=id;const form=$("record-form");for(const [key,value] of Object.entries(r.data))if(form.elements[key])form.elements[key].value=value;$("form-title").textContent="Edit record";$("save-record").textContent="Update record";$("cancel-edit").hidden=false;form.scrollIntoView({behavior:"smooth",block:"center"});}
function cancelEdit(){editID=null;const form=$("record-form");form.reset();$("form-title").textContent=moduleInfo[page].formTitle;$("save-record").textContent="Save record";$("cancel-edit").hidden=true;if(photoURL){URL.revokeObjectURL(photoURL);photoURL=null;}if($("preview"))$("preview").replaceChildren();}
function exportRecords(){const chosen=page==="overview"?records:records.filter(r=>r.module===page);const csvCell=v=>'"'+String(v??"").replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';const rows=[["Module","Record","Details","Status","Updated"],...chosen.map(r=>[moduleInfo[r.module].name,primaryLabel(r),recordDetails(r),r.status,r.updated])];const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csvCell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="farmfusion-"+page+"-records.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
routeNav();$("content").innerHTML=page==="overview"?overview():detail();
$("export").onclick=exportRecords;$("record-search").oninput=e=>{searchQuery=e.target.value;renderRecords()};
$("pause").onclick=()=>{simulator.control("running",!state.running);updateLive()};
$("scenario").onchange=e=>{simulator.control("scenario",e.target.value);updateLive()};
$("reset").onclick=()=>{simulator.control("reset");updateLive()};
if(page!=="overview"){
 $("record-form").onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));const item={id:editID||crypto.randomUUID(),module:page,data,status:recordStatus(data),updated:new Date().toISOString()};records=[item,...records.filter(r=>r.id!==item.id)];const persisted=save();cancelEdit();$("notice").textContent=persisted?"Record saved.":"Record saved for this page session only.";renderRecords();updateLive();};
 $("cancel-edit").onclick=cancelEdit;
 if(page==="crop")$("photo").onchange=e=>{if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;$("preview").replaceChildren();const f=e.target.files[0];if(f&&f.type.startsWith("image/")){photoURL=URL.createObjectURL(f);const img=document.createElement("img");img.alt="Selected crop photo";img.src=photoURL;$("preview").append(img);}};
 if(page==="irrigation"){
  $("low").value=simulator.low??25;$("high").value=simulator.high??40;
  $("pump").onclick=()=>{simulator.control("pump",!state.pump);updateLive()};
  $("auto").onclick=()=>{simulator.control("auto",!state.auto);updateLive()};
  $("thresholds").onsubmit=e=>{e.preventDefault();const low=+$("low").value,high=+$("high").value;if(!Number.isFinite(low)||!Number.isFinite(high)||low<1||high>100||low>=high){$("rule-notice").textContent="The switch-off threshold must exceed the switch-on threshold.";return;}simulator.low=low;simulator.high=high;save();$("rule-notice").textContent="Automation thresholds saved.";updateLive();};
 }
}
renderRecords();updateLive();setInterval(updateLive,1800);window.addEventListener("resize",chart);

if("serviceWorker" in navigator && location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
