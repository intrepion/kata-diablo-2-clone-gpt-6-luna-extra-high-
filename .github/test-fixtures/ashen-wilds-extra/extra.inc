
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
