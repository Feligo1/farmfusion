/* Offline browser-side simulator for GitHub Pages. */
class FarmSimulator {
 constructor(now=()=>Date.now(),random=Math.random){
  this.now=now;this.random=random;this.low=25;this.high=40;
  this.sensors={moisture:[34,0,100,1.4],air:[27.5,10,45,.35],humidity:[64,0,100,1.1],ph:[6.5,3,9,.025],nitrogen:[48,0,150,1],animalTemp:[38.5,35,43,.06],activity:[72,0,100,1.8],grainMoisture:[12.8,5,30,.12],grainTemp:[24.5,5,50,.25],cropRisk:[12,0,100,1.3]};
  this.scenarios={normal:{},dry:{moisture:14,air:36,humidity:30},crop:{cropRisk:82,humidity:89},livestock:{animalTemp:40.5,activity:22},soil:{ph:4.7,nitrogen:19},storage:{grainMoisture:19.5,grainTemp:34}};
  this.reset("normal");
 }
 reset(scenario){this.scenario=scenario;this.remaining=0;this.pump=false;this.auto=false;this.running=true;this.values=Object.fromEntries(Object.entries(this.sensors).map(([k,v])=>[k,v[0]]));Object.assign(this.values,this.scenarios[scenario]);this.target={...this.values};this.history=[];this.step=0;this.last=this.now();this.record();}
 rounded(){return Object.fromEntries(Object.entries(this.values).map(([k,v])=>[k,Math.round(v*100)/100]));}
 record(){this.history.push({step:this.step,...this.rounded()});this.history=this.history.slice(-40);}
 tick(){
  if(!this.running||this.now()-this.last<1500)return;this.last=this.now();this.step++;
  if(this.auto){if(this.values.moisture<this.low)this.pump=true;else if(this.values.moisture>=this.high)this.pump=false;}
  for(const [key,[base,lo,hi,jitter]] of Object.entries(this.sensors)){
   let v=this.values[key];if(key==="moisture"){v+=this.pump?2.2:this.scenario==="dry"?-.45:-.18;v+=(this.random()-.5)*.6;}
   else v+=(this.target[key]-v)*.08+(this.random()-.5)*2*jitter;
   this.values[key]=Math.max(lo,Math.min(hi,v));
  }if(this.remaining>0){this.remaining--;if(this.remaining===0)this.pump=false;}if(this.auto&&this.values.moisture>=this.high)this.pump=false;this.record();
 }
 alerts(){
  const v=this.values,a=[];const check=(test,module,title,description)=>{if(test)a.push({module,title,description});};
  check(v.moisture<25,"irrigation","Low simulated soil moisture","Inspect irrigation; test the virtual pump.");
  check(v.cropRisk>=65,"crop","Elevated simulated crop risk","Inspect affected leaves and seek a qualified agronomist.");
  check(v.animalTemp>=40||v.activity<35,"livestock","Abnormal simulated livestock readings","Inspect the animal and consult a veterinarian if concerned.");
  check(v.ph<5.5||v.ph>7.5||v.nitrogen<25,"soil","Simulated soil readings outside demo range","Arrange a proper soil test before applying fertilizer.");
  check(v.grainMoisture>=16||v.grainTemp>=32,"storage","Elevated simulated storage risk","Inspect stored grain and ventilation; confirm with real measurements.");
  return a;
 }
 state(){this.tick();return {scenario:this.scenario,values:this.rounded(),history:this.history.map(x=>({...x})),alerts:this.alerts(),pump:this.pump,auto:this.auto,running:this.running,step:this.step,remaining:this.remaining};}
 control(action,value){
  if(action==="scenario"&&Object.hasOwn(this.scenarios,value))this.reset(value);
  else if(action==="reset")this.reset("normal");
  else if(action==="runPlan"&&Number.isInteger(value)&&value>0&&value<=1440){this.auto=false;this.pump=true;this.remaining=value;}
  else if(["pump","auto","running"].includes(action)&&typeof value==="boolean"){
   this[action]=value;if(action==="pump"){this.auto=false;this.remaining=0;}if(action==="auto"&&value){this.remaining=0;this.pump=this.values.moisture<this.low?true:this.values.moisture>=this.high?false:this.pump;}if(action==="running")this.last=this.now();
  }else throw new Error("Invalid control");
  return this.state();
 }
}
if(typeof module!=="undefined")module.exports=FarmSimulator;
