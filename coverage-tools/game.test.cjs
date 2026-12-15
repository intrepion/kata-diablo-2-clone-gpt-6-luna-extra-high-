const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm'),test=require('node:test'),ts=require('typescript');
const {createInstrumenter}=require('istanbul-lib-instrument'),{createCoverageMap}=require('istanbul-lib-coverage');
const src='game.ts',inst=createInstrumenter({esModules:false,parserPlugins:['typescript']});
const js=ts.transpileModule(inst.instrumentSync(fs.readFileSync(require('node:path').join(__dirname,'..',src),'utf8'),src),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const original=JSON.parse(JSON.stringify(inst.lastFileCoverage()));
const combined=createCoverageMap({});
function fixture({trace=false}={}){
  const frames=[],getList=new Map(),gradient={addColorStop(){}};
  let primitives=0,forcedRoll;const canvasCalls=[];
  const ctx=new Proxy({}, {get(a,k){return a[k] ?? (String(k).includes('Gradient')?()=>gradient:(...args)=>{primitives++;if(trace && (k==='fillText'||k==='fillRect'||k==='ellipse'))canvasCalls.push({method:k,args,fill:a.fillStyle});});}});
  class Node extends EventTarget{
    width=960;height=540;style={};dataset={};attrs={};classes=new Set();children=new Map();
    classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k),toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};
    querySelectorAll(k){
      if(k!=='[data-item]'||!this.innerHTML)return [];
      if(this.lastHtml!==this.innerHTML){this.lastHtml=this.innerHTML;this.items=Array.from(this.innerHTML.matchAll(/data-item="(\d+)"/g),x=>{const n=new Node();n.dataset.item=x[1];return n;});}
      return this.items;
    } querySelector(k){if(!this.children.has(k))this.children.set(k,new Node());return this.children.get(k)}
    setAttribute(k,v){this.attrs[k]=v} getContext(){return ctx} getBoundingClientRect(){return {left:0,top:0,width:this.width,height:this.height}}
    remove(){}
  }
  const get=id=>{if(!getList.has(id))getList.set(id,new Node());return getList.get(id);};
  const doc=new Node(),win=new Node();doc.getElementById=get;doc.createElement=()=>new Node();
  doc.querySelectorAll=selector=>selector==='[data-item]'?get('inventory-view').querySelectorAll(selector):[];
  let seed=135;const math=Object.create(Math);math.random=()=>forcedRoll??((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const sandbox=vm.createContext({Math:math,window:win,document:doc,requestAnimationFrame:cb=>frames.push(cb),setTimeout:()=>1,clearTimeout(){},performance:{now:()=>0}});
  const anchor=js.lastIndexOf("})();"); assert.ok(anchor>0);
  vm.runInContext(js.slice(0,anchor)+"globalThis.fixtureState=state;globalThis.fixtureActions={attack,nearestEnemy,damageEnemy,killEnemy,onScreen,playSound,renderUI};" /* fixture handoff after instrumenting exact source */+js.slice(anchor),sandbox);
  const emit=(who,n,p={})=>{const e=Object.assign(new Event(n,{cancelable:true}),p);who.dispatchEvent(e);return e;};
  let t=100;
  return {get,doc,win,emit,state:sandbox.fixtureState,actions:sandbox.fixtureActions,canvasCalls,roll:value=>{forcedRoll=value;},click:id=>emit(get(id),'click'),key:code=>emit(doc,'keydown',{code}),draws:()=>primitives,
    step(n=1){for(let i=0;i<n;i++){t+=40;const queued=frames.splice(0);assert.equal(queued.length,2);for(const cb of queued)cb(t);}},
    receipt(){const raw=JSON.parse(JSON.stringify(sandbox.__coverage__));assert.deepEqual(Object.keys(raw),[src]);for(const k of ['statementMap','fnMap','branchMap'])assert.deepEqual(raw[src][k],original[k]);combined.merge(raw);}
  };
}
test('real combat and panel handlers lock actions appropriately and render the HUD',()=>{
  const f=fixture(),{get,click,key,emit,step}=f;
  const mana=()=>Number(get('mana-value').textContent);
  const initial=mana();
  key('KeyQ');assert.equal(mana(),initial);
  click('start-button');click('start-button');assert.ok(get('intro-screen').classes.has('dismissed'));
  step();assert.ok(f.draws()>0);
  key('KeyI');assert.equal(get('panel-title').textContent,'INVENTORY');assert.match(get('inventory-view').innerHTML,/pack is empty/i);
  key('KeyQ');assert.equal(mana(),initial);
  click('open-character');assert.equal(get('panel-title').textContent,'CHARACTER');
  key('Escape');assert.equal(get('game-panel').attrs['aria-hidden'],'true');
  key('KeyQ');assert.equal(mana(),initial-8);
  click('skill-bolt');assert.equal(get('toast').textContent,'EMBER BOLT IS NOT READY');assert.equal(mana(),initial-8);
  key('KeyE');assert.equal(mana(),initial-24);
  click('skill-spin');assert.equal(get('toast').textContent,'WHIRLWIND IS NOT READY');
  key('KeyR');assert.equal(get('toast').textContent,'YOU ARE ALREADY AT FULL HEALTH');
  key('Escape');assert.equal(get('pause-overlay').hidden,false);const paused=mana();step(20);assert.equal(mana(),paused);
  click('resume-button');assert.equal(get('pause-overlay').hidden,true);step(20);assert.ok(mana()>paused);
  assert.ok(emit(f.doc,'keydown',{code:'Space'}).defaultPrevented);key('KeyD');step(30);emit(f.win,'blur');
  const pos=get('coordinates').textContent;step(10);assert.equal(get('coordinates').textContent,pos);
  click('help-button');assert.ok(get('controls-hint').classes.has('visible'));
  click('sound-toggle');assert.match(get('sound-toggle').innerHTML,/Sound off/);
  click('sound-toggle');assert.match(get('sound-toggle').innerHTML,/Sound on/);
  f.receipt();
});

test('earned loot equips and swaps gear; killing twelve foes unlocks and completing Bloodhorn closes the quest',()=>{
  const f=fixture(),{get,click,key,emit,step,state:s}=f;
  click('start-button');step();
  const hit=(e)=>{
    s.enemies.filter(other=>other!==e&&!other.dead).forEach((other,i)=>{other.x=1000+i*20;other.y=800;});
    e.x=s.player.x+28;e.y=s.player.y;e.hp=1;s.player.attackTimer=0;
    emit(get('game'),'pointerdown',{button:0,clientX:e.x-s.camera.x,clientY:e.y-s.camera.y});
    assert.equal(e.dead,true);
  };
  const enemies=s.enemies.slice(0,12);
  for(const e of enemies)hit(e);
  assert.equal(get('quest-progress').textContent,'ELITE');assert.ok(get('boss-banner').classes.has('visible'));
  assert.ok(Number(get('level-label').textContent)>1);
  assert.ok(s.drops.length>0);
  const grab=(drop)=>{s.drops=[];s.drops.push(drop);drop.x=s.player.x;drop.y=s.player.y;key('KeyF');};
  const droppedGear=s.drops.filter(d=>d.type==='weapon'||d.type==='armor');
  const first=droppedGear[0];assert.ok(first);
  grab(first);assert.match(get('toast').textContent,/ FOUND$/);
  click('open-inventory');assert.match(get('inventory-view').innerHTML,/EQUIP/);
  let slot=get('inventory-view').querySelectorAll('[data-item]')[0];
  emit(slot,'click');assert.equal(s.equipment[first.type],first);
  const second={...first,id:9999,name:'Replacement',power:first.power+5};
  click('close-panel');grab(second);click('open-inventory');
  slot=get('inventory-view').querySelectorAll('[data-item]')[0];emit(slot,'click');
  assert.equal(s.equipment[first.type],second);assert.equal(s.inventory[0],first);
  click('close-panel');
  const boss=s.enemies.find(e=>e.kind==='bloodhorn');assert.ok(boss);hit(boss);
  assert.equal(get('quest-progress').textContent,'COMPLETE');assert.equal(get('quest-complete-note').hidden,false);
  assert.equal(get('boss-banner').classes.has('visible'),false);
  const mana=s.mana;key('KeyQ');assert.equal(s.mana,mana);
  f.receipt();
});

test('shaman curse, combat defeat, revival and excess potion management use real handlers',()=>{
  const f=fixture(),{get,click,key,emit,step,state:s}=f;
  click('start-button');step();
  const mage=s.enemies.find(e=>e.kind==='shaman'), attacker=s.enemies.find(e=>e.kind==='fallen');
  s.enemies=[mage]; mage.x=s.player.x+100;mage.y=s.player.y;mage.attackTimer=0;
  step();assert.ok(s.projectiles.some(p=>p.kind==='curse'));
  step(20);assert.ok(s.health<100);assert.equal(get('health-value').textContent,String(s.health));
  s.enemies=[attacker];attacker.x=s.player.x+18;attacker.y=s.player.y;attacker.attackTimer=0;
  s.player.invulnerable=0;s.health=1;s.gold=105;
  step();assert.equal(s.dead,true);assert.equal(get('pause-overlay').querySelector('h2').textContent,'FALLEN');
  key('Escape');assert.equal(get('pause-overlay').hidden,false);
  click('resume-button');assert.equal(s.dead,false);assert.equal(get('pause-overlay').hidden,true);
  assert.deepEqual([s.player.x,s.player.y,s.health,s.mana,s.gold],[220,730,Math.ceil(s.maxHealth*.55),30,94]);
  assert.ok(s.player.invulnerable>0);
  key('KeyR');assert.equal(s.health,100);assert.equal(s.potions,1);
  const pot={id:2081,type:'potion',rarity:'common',name:'Belt refill',description:'Potion',glyph:'P',x:s.player.x,y:s.player.y,age:0};
  s.potions=5;s.drops=[pot];
  key('KeyF');assert.equal(s.inventory[0],pot);assert.equal(s.potions,5);
  click('open-inventory');
  emit(get('inventory-view').querySelectorAll('[data-item]')[0],'click');
  assert.equal(get('toast').textContent,'YOUR BELT IS FULL');
  click('close-panel');s.health=60;key('KeyR');assert.equal(s.potions,4);
  click('open-inventory');emit(get('inventory-view').querySelectorAll('[data-item]')[0],'click');
  assert.equal(s.inventory.length,0);assert.equal(s.potions,5);
  click('close-panel');key('KeyF');assert.equal(get('toast').textContent,'NO LOOT WITHIN REACH');
  f.receipt();
});

test('pointer pursuit, projectile hit, gold pickup and full pack preserve their contracts',()=>{
  const f=fixture(),{get,click,key,emit,step,state:s,win}=f;
  const sounds=[];const channel=()=>({setValueAtTime(){},exponentialRampToValueAtTime(){}});
  win.webkitAudioContext=class{
    state='suspended';currentTime=0;resume(){this.state='running';sounds.push('resume');}
    createOscillator(){return {frequency:channel(),connect(){},start(){sounds.push('oscillator');},stop(){}}}
    createGain(){return {gain:channel(),connect(){}}}
  };
  click('start-button');step();assert.deepEqual(sounds,['resume','oscillator']);
  const game=get('game'), pointer=(x,y,button=0)=>emit(game,'pointerdown',{button,clientX:x-s.camera.x,clientY:y-s.camera.y});
  const e=s.enemies[0];s.enemies=[e];e.x=s.player.x+130;e.y=s.player.y;e.speed=0;e.attackTimer=99;
  let px=s.player.x;pointer(e.x,e.y,2);assert.equal(s.target,null);
  pointer(e.x,e.y);assert.equal(s.target,e);step(4);assert.ok(s.player.x>px);
  const hp=e.hp;key('KeyQ');step(9);assert.ok(e.hp<hp);assert.equal(s.projectiles.some(p=>p.kind==='ember'),false);
  s.enemies=[];s.target=null;const goal=s.player.x-35;pointer(goal,s.player.y);step(8);assert.equal(s.moveTarget,null);assert.ok(Math.abs(s.player.x-goal)<7);
  const gold={id:1000,type:'gold',name:'Gold',amount:37,age:0,x:s.player.x+6,y:s.player.y};
  s.drops=[gold];pointer(gold.x,gold.y);assert.equal(s.gold,37);assert.equal(s.drops.length,0);
  const gear={id:2000,type:'weapon',rarity:'rare',name:'Test blade',power:1,glyph:'T',description:'fixture',x:s.player.x+6,y:s.player.y,age:0};
  s.inventory=Array.from({length:12},(_,i)=>({...gear,id:i+1}));
  s.drops=[gear];key('KeyF');assert.equal(get('toast').textContent,'YOUR PACK IS FULL');assert.equal(s.drops[0],gear);
  s.mana=0;s.cooldowns={bolt:0,spin:0};key('KeyQ');assert.equal(get('toast').textContent,'NOT ENOUGH SPIRIT');key('KeyE');assert.equal(get('toast').textContent,'NOT ENOUGH SPIRIT');
  f.receipt();
});


test.after(()=>{const {lines,branches}=combined.getCoverageSummary().toJSON();console.log('Whole authored game: '+lines.covered+'/'+lines.total+' lines, '+branches.covered+'/'+branches.total+' branches.');});
