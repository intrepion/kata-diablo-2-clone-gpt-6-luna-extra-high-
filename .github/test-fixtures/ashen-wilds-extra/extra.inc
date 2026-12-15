
test('directional input releases, panel guards and freshly found potions',()=>{
  const f=fixture(),{get,click,key,emit,step,state:s}=f;
  key('Escape'); key('KeyC'); key('KeyI');
  assert.equal(s.panel,false);
  click('start-button');step();s.enemies=[];
  for(const [code,axis,sign] of [['ArrowUp','y',-1],['KeyS','y',1],['ArrowDown','y',1],['KeyA','x',-1],['ArrowLeft','x',-1],['ArrowRight','x',1],['KeyW','y',-1]]){
    const before=s.player[axis];
    key(code);step(2);emit(f.doc,'keyup',{code});
    assert.ok((s.player[axis]-before)*sign>0,code);
    const after=s.player[axis];step(2);assert.equal(s.player[axis],after);
    key(code);key('Space');emit(f.doc,'keyup',{code});
    assert.ok((s.player[axis]-after)*sign>0,code+' evade');
  }
  key('KeyC');assert.equal(get('panel-title').textContent,'CHARACTER');
  click('panel-backdrop');assert.equal(s.panel,false);
  emit(f.doc,'keydown',{code:'KeyI',repeat:true});assert.equal(s.panel,false);
  click('mobile-inventory');assert.equal(s.panel,true);
  key('KeyR');assert.equal(s.health,s.maxHealth);
  key('Escape');s.potions=0;s.health=30;
  key('KeyR');assert.equal(get('toast').textContent,'YOUR BELT IS EMPTY');
  s.drops=[{id:2040,type:'potion',name:'Healing Potion',age:0,x:s.player.x,y:s.player.y}];
  key('KeyF');assert.equal(s.potions,1);assert.equal(s.inventory.length,0);
  key('KeyR');assert.ok(s.health>30);assert.equal(s.potions,0);
  f.receipt();
});


test('boss attacks, armor spoils and visible drops have distinct render commands',()=>{
  const f=fixture({trace:true}),{get,click,key,emit,step,state:s,canvasCalls}=f;
  f.roll(.9);
  click('start-button');
  const skeleton=s.enemies.find(enemy=>enemy.kind==='skeleton');
  assert.ok(skeleton);
  s.enemies=[skeleton];
  s.kills=11;
  s.player.x=1940;s.player.y=640;
  skeleton.x=1970;skeleton.y=640;skeleton.hp=4;skeleton.attackTimer=99;
  step();
  assert.ok(canvasCalls.some(c=>c.method==='fillRect'&&c.fill==='#c9b88d'),'skeleton health pigment');
  const pointAt=e=>emit(get('game'),'pointerdown',{button:0,clientX:e.x-s.camera.x,clientY:e.y-s.camera.y});
  pointAt(skeleton);
  assert.equal(skeleton.dead,true);
  const boss=s.enemies.find(e=>e.kind==='bloodhorn');
  assert.ok(boss);
  step();
  assert.ok(canvasCalls.some(c=>c.method==='fillText'&&c.args[0]==='THE BLOODHORN'));
  assert.ok(canvasCalls.some(c=>c.method==='ellipse'&&c.args[0]===1990&&c.args[1]===650),'boss ground marker');
  const before=s.health;
  boss.attackTimer=0;boss.x=s.player.x+40;boss.y=s.player.y;
  step();
  assert.ok(s.health<before);
  assert.equal(boss.attackTimer,1.15);

  const armorDrop=s.drops.find(d=>d.type==='armor');
  assert.equal(armorDrop.rarity,'magic');
  armorDrop.x=s.player.x;armorDrop.y=s.player.y;
  click('open-inventory');key('KeyF');
  assert.match(get('inventory-view').innerHTML,/Chest armor/);
  emit(get('inventory-view').querySelectorAll('[data-item]')[0],'click');
  assert.equal(s.equipment.armor,armorDrop);
  assert.match(get('armor-slot').title,/defense/);
  assert.equal(get('armor-slot').querySelector('i').style.background,'#8aa8d6');

  click('close-panel');s.target=null;s.player.attackTimer=0;
  boss.x=s.player.x+24;boss.y=s.player.y;boss.hp=1;
  pointAt(boss);
  assert.equal(s.complete,true);
  assert.equal(s.drops.filter(d=>d.rarity==='rare'&&d.type==='armor').length,3);

  const item=(id,rarity,x)=>({...armorDrop,id,rarity,name:rarity+' armor',x,y:s.player.y+10,age:0});
  s.drops.push(
    item(30001,'common',s.player.x+22),
    item(30002,'magic',s.player.x+160),
    {id:30003,type:'gold',name:'8 gold',amount:8,x:s.player.x+50,y:s.player.y,age:0},
    {id:30004,type:'potion',name:'Healing Potion',x:s.player.x+59,y:s.player.y,age:0},
    item(30005,'rare',80),
  );
  canvasCalls.length=0; step();
  for(const label of ['common armor  [F]','8 gold  [F]','Healing Potion  [F]']){
    assert.ok(canvasCalls.some(c=>c.method==='fillText'&&c.args[0]===label),label);
  }
  assert.ok(!canvasCalls.some(c=>c.method==='fillText'&&c.args[0]==='magic armor  [F]'),'distant drop has no pickup prompt');
  assert.ok(canvasCalls.some(c=>c.method==='fillRect'&&c.fill==='#d5bd6c'),'gold minimap indicator');
  assert.ok(canvasCalls.some(c=>c.method==='fillRect'&&c.fill==='#a5b5b8'),'gear minimap indicator');
  f.receipt();
});

test('attack and skill guards reject unavailable targets and keep the original facing',()=>{
  const f=fixture(),{get,click,key,step,state:s,actions}=f;
  actions.attack();assert.equal(s.target,null);
  click('start-button');step();
  s.enemies=[];actions.attack();
  assert.equal(get('toast').textContent,'NO HOSTILE IN SIGHT');
  s.player.facing=Math.PI/2;s.target=null;
  key('KeyQ');assert.ok(s.projectiles[0].vy>400);assert.ok(Math.abs(s.projectiles[0].vx)<1e-8);
  click('open-character');
  const mana=s.mana,pos=[s.player.x,s.player.y];
  key('KeyE');key('Space');
  assert.equal(s.mana,mana);assert.deepEqual([s.player.x,s.player.y],pos);
  key('Escape');key('Escape');key('Escape');assert.equal(s.paused,false);
  const original=fixture().state.enemies[0];
  const defeated={...original,dead:true};
  const distant={...original,x:s.player.x+120,y:s.player.y,dead:false,attackTimer:99};
  s.enemies=[defeated,distant];s.target=null;
  assert.equal(actions.nearestEnemy(s.player),distant);
  assert.equal(actions.onScreen(s.player.x,s.player.y),true);
  actions.attack();
  assert.equal(s.target,distant);assert.equal(s.moveTarget.x,distant.x);
  const kills=s.kills;
  actions.damageEnemy(defeated,500);actions.killEnemy(defeated);
  assert.equal(s.kills,kills);
  distant.dead=true;
  step();assert.equal(s.target,null);
  click('sound-toggle');actions.playSound(220,.1);
  assert.equal(s.sound,false);
  f.receipt();
});

test('visible packed potions keep their action and stale rows are harmless',()=>{
  const f=fixture(),{get,click,key,state:s,actions}=f;
  click('sound-toggle');
  click('start-button');click('open-inventory');
  s.potions=5;
  s.drops=[{id:50001,type:'potion',name:'Bottle',glyph:'+',
    description:'Adds a potion',rarity:'common',x:s.player.x,y:s.player.y,age:0}];
  key('KeyF');
  assert.match(get('inventory-view').innerHTML,/USE/);
  const stale=get('inventory-view').querySelectorAll('[data-item]')[0];
  assert.equal(stale.querySelector('.item-action').textContent,'USE');
  s.inventory.length=0;
  actions.renderUI();
  assert.equal(stale.querySelector('.item-action').textContent,'USE','stale DOM rows are ignored');
  key('KeyR'); // Panel blocks drinking.
  assert.equal(s.potions,5);
  key('KeyF');
  assert.equal(get('toast').textContent,'NO LOOT WITHIN REACH');
  f.receipt();
});


test('changing equipped armor updates the visible rarity and defense',()=>{
  const f=fixture(),{get,click,emit,state:s}=f;
  click('start-button');click('open-inventory');
  for(const [id,rarity,power,color] of [
    [1,'rare',10,'#d5ae57'], [2,'common',2,'#b9afa3'],
  ]){
    const item={id,type:'armor',rarity,name:rarity+' coat',power,glyph:'a',description:'A coat'};
    s.inventory=[item];
    click('open-inventory');
    emit(get('inventory-view').querySelectorAll('[data-item]')[0],'click');
    assert.equal(s.equipment.armor,item);
    assert.equal(get('armor-slot').querySelector('i').style.background,color);
    assert.equal(Number(get('defense-stat').textContent),3+power);
  }
  f.receipt();
});
