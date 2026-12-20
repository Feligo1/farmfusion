const assert=require('node:assert/strict');
const FarmSimulator=require('./docs/virtual-sensors.js');
let now=0;const s=new FarmSimulator(()=>now,()=>.5);const tick=()=>{now+=1800;return s.state()};
for(const [scenario,module] of [['dry','irrigation'],['crop','crop'],['livestock','livestock'],['soil','soil'],['storage','storage']]){
 assert(s.control('scenario',scenario).alerts.some(a=>a.module===module),scenario);
}
s.control('scenario','dry');s.control('auto',true);assert.equal(s.state().pump,true);for(let i=0;i<20&&s.state().pump;i++)tick();assert(s.state().values.moisture>=40);assert.equal(s.state().pump,false);
s.control('reset');s.control('runPlan',3);assert(s.state().pump);assert.equal(tick().remaining,2);s.control('running',false);assert.equal(tick().remaining,2);s.control('running',true);tick();assert.equal(tick().remaining,0);assert.equal(s.state().pump,false);
s.control('runPlan',4);s.control('pump',false);assert.equal(s.state().remaining,0);
assert.throws(()=>s.control('runPlan',0));
console.log('Five scenarios, automation, timed plan, pause, manual cancellation passed.');
