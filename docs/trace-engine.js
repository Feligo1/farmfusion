/* Research simulation: contacts based on recorded same-site, same-day visits. */
(function(root){
"use strict";
function rng(seed=42){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function sample(n=1200,seed=42){
 const random=rng(seed),sites=Array.from({length:40},(_,i)=>['Farm','Auction','Checkpoint'][i%3]+' '+(i+1));
 const animals=Array.from({length:n},(_,i)=>({id:'FF-'+String(i+1).padStart(5,'0'),owner:'Demo herd '+(i%60+1),tag:'TAG-'+(i+1),site:sites[i%sites.length]}));
 const events=[];let id=0;
 for(let day=1;day<=14;day++)for(let i=0;i<n;i++)if(random()<.25){
  events.push({id:'E-'+(++id),animal:animals[i].id,type:'movement',site:sites[Math.floor(random()*sites.length)],date:'2026-12-'+String(day).padStart(2,'0'),details:'Synthetic visit',tagPresent:random()>=.15,biometricAvailable:random()<.9});
 }
 return {animals,events,mode:'simulation'};
}
function buckets(events,start,end){
 const by=new Map();
 for(const e of events){if(e.type!=='movement'||e.date<start||e.date>end)continue;const k=e.date+'|'+e.site;if(!by.has(k))by.set(k,{date:e.date,site:e.site,animals:new Set()});by.get(k).animals.add(e.animal)}
 return [...by.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.site.localeCompare(b.site));
}
function trace(events,index,start,end){
 if(start>end)throw Error('Start date must precede end date.');
 const reached=new Map([[index,{animal:index,via:'',date:start,site:'',depth:0}]]);
 for(const group of buckets(events,start,end)){
  const upstream=[...group.animals].filter(a=>reached.has(a)&&(a===index||reached.get(a).date<group.date)).sort((a,b)=>reached.get(a).depth-reached.get(b).depth||a.localeCompare(b));
  if(!upstream.length)continue;
  const from=upstream[0];
  for(const a of group.animals)if(!reached.has(a))reached.set(a,{animal:a,via:from,date:group.date,site:group.site,depth:reached.get(from).depth+1});
 }
 return [...reached.values()].sort((a,b)=>a.depth-b.depth||a.date.localeCompare(b.date)||a.animal.localeCompare(b.animal));
}
function evaluate(events,index,start,end){
 const timed=e=>{const t=performance.now(),r=trace(e,index,start,end);return {rows:r,ms:performance.now()-t}};
 const truth=timed(events);
 const tag=timed(events.filter(e=>e.tagPresent!==false));
 const hybrid=timed(events.filter(e=>e.tagPresent!==false||e.biometricAvailable===true));
 const ref=new Set(truth.rows.slice(1).map(r=>r.animal));
 const result=x=>({contacts:x.rows.length-1,elapsedMs:x.ms,coverage:ref.size?100*x.rows.slice(1).filter(r=>ref.has(r.animal)).length/ref.size:null});
 return {reference:result(truth),tag:result(tag),hybrid:result(hybrid)};
}
function simulate(events,index,start,end,probability=.15,runs=100,seed=42){
 if(!Number.isFinite(probability)||probability<0||probability>1||!Number.isInteger(runs)||runs<1||runs>500)throw Error('Invalid simulation parameters.');
 const groups=buckets(events,start,end),random=rng(seed),totals=new Map(),sizes=[];
 for(let r=0;r<runs;r++){
  const exposed=new Map([[index,start]]);
  for(const group of groups){
   const upstream=[...group.animals].filter(a=>exposed.has(a)&&(a===index||exposed.get(a)<group.date));
   if(!upstream.length)continue;
   const chance=1-Math.pow(1-probability,upstream.length);
   for(const id of group.animals)if(!exposed.has(id)&&random()<chance)exposed.set(id,group.date);
  }
  sizes.push(exposed.size-1);
  for(const id of exposed.keys())if(id!==index)totals.set(id,(totals.get(id)||0)+1);
 }
 return {mean:sizes.reduce((a,b)=>a+b,0)/runs,max:Math.max(...sizes),contacts:[...totals].map(([animal,count])=>({animal,frequency:count/runs})).sort((a,b)=>b.frequency-a.frequency||a.animal.localeCompare(b.animal))};
}
const api={sample,buckets,trace,evaluate,simulate};if(typeof module!=='undefined')module.exports=api;else root.TraceEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
