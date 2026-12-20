const $=id=>document.getElementById(id);
const modules={
 crop:{name:"Crop health",icon:"◉",summary:"Virtual crop risk and environmental readings",key:"cropRisk",unit:"%",metrics:[["cropRisk","Simulated crop risk","%",100],["humidity","Air humidity","%",100],["air","Air temperature","°C",45]],desc:"This module demonstrates risk monitoring. No trained image classifier is connected; a photo can be previewed locally, but it is not analyzed."},
 irrigation:{name:"Smart irrigation",icon:"◒",summary:"Soil moisture and virtual pump",key:"moisture",unit:"%",metrics:[["moisture","Soil moisture","%",100],["air","Air temperature","°C",45],["humidity","Air humidity","%",100]],desc:"Test manual and automatic control of a virtual pump. Demo automation switches on below 25% soil moisture and off at 40%."},
 livestock:{name:"Livestock",icon:"◇",summary:"Animal temperature and activity",key:"animalTemp",unit:"°C",metrics:[["animalTemp","Animal temperature","°C",43],["activity","Activity index","%",100]],desc:"Simulated temperature and activity readings demonstrate an anomaly alert workflow. These demo readings cannot diagnose illness."},
 soil:{name:"Soil & fertilizer",icon:"▥",summary:"Soil pH and nitrogen index",key:"ph",unit:" pH",metrics:[["ph","Soil pH","",14],["nitrogen","Nitrogen index","",150],["moisture","Soil moisture","%",100]],desc:"Demo threshold flags identify readings to investigate. Actual fertilizer decisions require calibrated soil tests and local agronomic guidance."},
 storage:{name:"Grain storage",icon:"▤",summary:"Stored grain moisture and temperature",key:"grainMoisture",unit:"%",metrics:[["grainMoisture","Grain moisture","%",30],["grainTemp","Storage temperature","°C",50]],desc:"Virtual grain readings illustrate a storage alert workflow. Thresholds are illustrative and do not certify grain safety."}
};
let state=null, page="overview", busy=false, photoURL=null, loadError=false;
const fmt=n=>Number(n).toFixed(1).replace(/\.0$/,"");
const activeAlerts=(id)=>state.alerts.filter(a=>a.module===id);
const statusChip=id=>activeAlerts(id).length?'<span class="chip warning">Needs attention</span>':'<span class="chip">Normal</span>';
function route(){const hash=location.hash.slice(1);page=modules[hash]?hash:"overview";render(true);}
function nav(){
 $("nav").innerHTML=[["overview","Overview","▦"],...Object.entries(modules).map(([k,m])=>[k,m.name,m.icon])].map(([id,name,icon])=>'<a class="nav-item '+(page===id?"active":"")+'" href="#'+id+'"><span class="nav-icon">'+icon+'</span>'+name+'</a>').join("");
}
function stat(label,value,note){return '<div class="stat"><small>'+label+'</small><strong>'+value+'</strong><p>'+note+'</p></div>'}
function alertsHTML(alerts){return alerts.length?alerts.map(a=>'<div class="alert"><strong>'+a.title+'</strong><p>'+a.description+'</p></div>').join(""):'<div class="empty">No active alerts in this simulation.</div>'}
function chartPanel(title){return '<section class="panel"><div class="panel-title"><h2>'+title+'</h2><small>Recent virtual readings</small></div><canvas class="chart" id="chart" role="img" aria-label="'+title+' over time"></canvas></section>'}
function overview(){
 const v=state.values;
 return '<div class="grid">'+stat("Virtual sensors","10","Across five modules")+stat("Active alerts",state.alerts.length,state.alerts.length?"Review flagged modules":"All demo checks normal")+stat("Soil moisture",fmt(v.moisture)+"%","Field A · simulated")+stat("Virtual pump",state.pump?"On":"Off",state.auto?"Automatic mode":"Manual mode")+'</div><div class="section-head"><h2>Farm modules</h2><small class="description">5 connected simulations</small></div><div class="module-grid">'+Object.entries(modules).map(([id,m])=>'<a class="module" href="#'+id+'"><div class="module-top"><h3>'+m.name+'</h3>'+statusChip(id)+'</div><span class="val">'+fmt(v[m.key])+m.unit+'</span><p>'+m.summary+'</p><div class="link">View module →</div></a>').join("")+'</div><div class="split">'+chartPanel("Soil moisture trend")+'<section class="panel"><div class="panel-title"><h2>Alerts</h2><small>'+state.alerts.length+' active</small></div>'+alertsHTML(state.alerts)+'</section></div>';
}
function detail(){
 const m=modules[page],v=state.values;
 const metrics=m.metrics.map(([key,label,unit,max])=>'<div class="metric"><small>'+label+'</small><strong>'+fmt(v[key])+unit+'</strong><small>Virtual sensor</small><div class="bar"><span style="width:'+Math.max(0,Math.min(100,v[key]/max*100))+'%"></span></div></div>').join("");
 let extra="";
 if(page==="irrigation")extra='<section class="panel" style="margin-top:16px"><div class="panel-title"><h2>Virtual pump controls</h2></div>'+toggle("pump","Manual pump","Turn the simulated motor on or off",state.pump)+toggle("auto","Automatic irrigation","Use demonstration moisture thresholds",state.auto)+'</section>';
 if(page==="crop")extra='<section class="panel" style="margin-top:16px"><h2>Crop photo preview</h2><p class="description">Select an image to preview it on this device. Disease classification has not been implemented.</p><div class="upload"><input type="file" id="photo" accept="image/*"><div id="preview"></div><p>Image remains in this browser. The crop risk score comes from the simulator, not this image.</p></div></section>';
 return '<div class="section-head" style="margin-top:0"><h2>Sensor readings</h2>'+statusChip(page)+'</div><div class="detail-grid">'+metrics+'</div><div class="split">'+chartPanel(m.metrics[0][1]+" trend")+'<section class="panel"><div class="panel-title"><h2>Module alerts</h2></div>'+alertsHTML(activeAlerts(page))+'<p class="description">'+m.desc+'</p></section></div>'+extra;
}
function toggle(id,label,desc,value){return '<div class="control"><div><strong>'+label+'</strong><small>'+desc+'</small></div><button class="switch" role="switch" aria-label="'+label+'" aria-checked="'+value+'" data-toggle="'+id+'"></button></div>'}
function render(full=false){
 nav(); $("heading").textContent=page==="overview"?"Farm overview":modules[page].name;
 if(!state){$("content").innerHTML='<div class="panel">Connecting to the local simulator…</div>';return;}
 $("connection").innerHTML='<span class="dot"></span> '+(loadError?"Disconnected":state.running?"Simulation active":"Simulation paused");
 $("pause").textContent=state.running?"Pause":"Resume";$("scenario").value=state.scenario;
 const oldPhoto=$("photo");
 if(page==="crop"&&!full&&oldPhoto){
  // Preserve selected image/file input while updating readings.
  const oldUpload=oldPhoto.closest(".panel");
  const wrapper=document.createElement("div");wrapper.innerHTML=detail();wrapper.lastElementChild.replaceWith(oldUpload);$("content").replaceChildren(...wrapper.children);
 }else {$("content").innerHTML=page==="overview"?overview():detail();}
 if($("photo")&&!$("photo").onchange)$("photo").onchange=e=>{
  if(photoURL)URL.revokeObjectURL(photoURL);photoURL=null;let file=e.target.files[0];$("preview").replaceChildren();
  if(file&&file.type.startsWith("image/")){photoURL=URL.createObjectURL(file);const img=document.createElement("img");img.src=photoURL;img.alt="Selected crop image preview";$("preview").append(img);}
 };
 document.querySelectorAll("[data-toggle]").forEach(b=>b.onclick=()=>control(b.dataset.toggle,!state[b.dataset.toggle]));
 chart();
}
function chart(){
 const c=$("chart");if(!c||!state)return;const rect=c.getBoundingClientRect();if(!rect.width)return;
 const dpr=window.devicePixelRatio||1,w=rect.width,h=rect.height;c.width=w*dpr;c.height=h*dpr;
 const ctx=c.getContext("2d");ctx.scale(dpr,dpr);const key=page==="overview"?"moisture":modules[page].key;
 const values=state.history.map(x=>x[key]),unit=page==="overview"?"%":modules[page].unit;
 let min=Math.floor(Math.min(...values)-3),max=Math.ceil(Math.max(...values)+3);
 if(key==="ph"){min=Math.max(0,Math.min(min,4));max=Math.max(max,8)}
 else min=Math.max(0,min);
 const l=44,r=w-13,t=12,b=h-29;
 ctx.font="11px system-ui";ctx.fillStyle="#67796a";ctx.strokeStyle="#e2e9e0";
 for(let i=0;i<=4;i++){let y=b-(b-t)*i/4;ctx.beginPath();ctx.moveTo(l,y);ctx.lineTo(r,y);ctx.stroke();ctx.fillText(fmt(min+(max-min)*i/4),4,y+4);}
 const points=values.map((v,i)=>[l+(r-l)*(values.length===1?0:i/(values.length-1)),b-(v-min)/(max-min)*(b-t)]);
 ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle="#287447";ctx.lineWidth=2.5;ctx.stroke();
 const [x,y]=points[points.length-1];ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fillStyle="#287447";ctx.fill();
 ctx.fillStyle="#67796a";ctx.fillText("Sample "+state.history[0].step,l,h-7);ctx.textAlign="right";ctx.fillText("Latest "+fmt(values.at(-1))+unit,r,h-7);
}
async function fetchState(){if(busy)return;busy=true;try{const r=await fetch("/api/state",{cache:"no-store"});if(!r.ok)throw Error();state=await r.json();loadError=false;render();}catch(e){loadError=true;$("connection").textContent="Simulator disconnected";if(!state)$("content").innerHTML='<div class="panel">Start the Python server and refresh this page.</div>';}finally{busy=false;}}
async function control(action,value){if(busy){setTimeout(()=>control(action,value),150);return;}busy=true;try{const r=await fetch("/api/control",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action,value})});if(!r.ok)throw Error();state=await r.json();render();}catch(e){$("connection").textContent="Control failed — check connection";}finally{busy=false;}}
$("scenario").onchange=e=>control("scenario",e.target.value);$("reset").onclick=()=>control("reset");$("pause").onclick=()=>state&&control("running",!state.running);window.addEventListener("hashchange",route);window.addEventListener("resize",chart);route();fetchState();setInterval(fetchState,1800);
