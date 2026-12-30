// node checks/verify.cjs — run the same vehicle, solids and fixed ticks as the browser.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');global.window=global;global.THREE=require(path.join(root,'vendor/three.min.js'));
for(const file of ['data/stages','vendor/obb','vendor/plperson','driver','data/operator','operator','truck','vehicle','cargo','layout','scoring','simulation','autodrive'])vm.runInThisContext(fs.readFileSync(path.join(root,file+'.js'),'utf8'),{filename:file});
const T=THREE,scene=new T.Scene(),material=new T.MeshStandardMaterial(),cube=new T.BoxGeometry(1,1,1);
global.document={createElement:()=>({getContext:()=>({fillText(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}})})};
const world={scene,material:()=>material,steel:()=>material,finish:()=>material,box:(parent)=>{const m=new T.Mesh(cube,material);parent.add(m);return m;},mergeRigid(){},instance(){},sign(){}};
const rig=WorksVehicle(world);
const base={steer:0,drive:0,raise:0,tilt:0,level:false,brake:false},R=WorksRules;
function newSim(stage,onSound=()=>{}){return WorksSimulation(stage,stage.loads.map(d=>WorksCargo.create(stage,d,world)),rig,WorksLayout(stage),onSound);}
function driver(sim){
  const d=WorksAutoDrive(sim),controls={};
  for(const name of ['hold','lane','levelAt','transport','pick','put','withdraw']){
    controls[name]=(...args)=>runInputs(sim,d[name](...args));
  }
  return controls;
}
function runInputs(sim,inputs){
  for(const input of inputs)sim.tick(1/60,input);
}
function checkTransport(sim,inputs){
  let fastSteps=0;
  for(const input of inputs){
    const carried=sim.s.held?.c,previousY=carried?.y;
    sim.tick(1/60,input);
    const s=sim.s;
    if(carried&&!s.held){
      assert(Math.abs(carried.y-previousY)*60<.05,'gentle touchdown on floor, shelf or stack');
    }
    if(s.held && Math.abs(s.speed)>.48){
      fastSteps++;
      const h=sim.loadClearance();
      assert(h>=.10 && h<=.15 && s.tilt>5,`travel with load: ${s.held.c.id}, ${h} m, ${s.tilt}°`);
    }
  }
  assert(fastSteps>0,'transport exercised');
}
function inbound(sim,stage){
  checkTransport(sim,WorksAutoDrive(sim).inbound(c=>{
    assert.equal(sim.s.cargoEvent?.c,c);assert.equal(sim.s.cargoEvent.type,'drop');
    assert.equal(R.cargoPosition(stage,sim.cargo,sim.s,c).kind,'ok','per-load placement feedback');
  }));
}
function outbound(sim,stage){
  checkTransport(sim,WorksAutoDrive(sim).outbound(c=>{
    assert.equal(R.cargoPosition(stage,sim.cargo,sim.s,c).label,'出庫済み');
  }));
}
function scoringTests(){
  const approachSim=newSim(WorksData.stages[0]),testPallet=approachSim.cargo[0];
  testPallet.angle=.65;
  for(const heading of [testPallet.angle,testPallet.angle+Math.PI]){
    for(const shift of [-.23,0,.23]){
      const co=Math.cos(heading),si=Math.sin(heading);
      Object.assign(approachSim.s,{x:testPallet.x-3.1*si+shift*co,z:testPallet.z-3.1*co-shift*si,yaw:heading,lift:0,tilt:0});
      approachSim.probe();const guide=approachSim.forkGuide(testPallet);
      assert(Math.abs(guide.side+shift)<.00001,'driver-relative mouth offset');
      assert(Math.abs(guide.gap-(3.1-testPallet.d/2-rig.tineEnd))<.00001,'tip to near opening from either end');
      assert.equal(guide.clear,shift===0);
    }
  }
  for(const stage of WorksData.stages){
    const sim=newSim(stage),s=sim.s;assert(!sim.submit().ok);
    const c=sim.cargo[0],hint=R.placement(stage,sim.cargo,s);
    assert.equal(hint.c,c);assert.equal(hint.x,stage.example[0].x);
    const next=sim.cargo[1],original={x:next.x,z:next.z};
    Object.assign(next,{x:hint.x,z:hint.z});
    const alternative=R.placement(stage,sim.cargo,s);
    assert(alternative.exact && !R.overlap({...c,...alternative},next,.014),'occupied hint '+stage.id);
    Object.assign(next,original);
    // Evaluate the supplied design solution independently of the driving run.
    sim.cargo.forEach((c,i)=>Object.assign(c,stage.example[i]));
    let r=sim.submit();assert(r.ok,stage.id+r.errors);assert(!r.warnings.length,stage.id+r.warnings);
    if(stage.mode==='A'&&stage.order.length>1){
      const a=sim.cargo.find(c=>c.dest==='A'),last=sim.cargo.find(c=>c.dest==='C');[a.z,last.z]=[last.z,a.z];
      const bad=sim.inspect();assert(bad.rows[1].score<25,'delivery route '+stage.id);
    }
    if(stage.mode==='B'){
      assert(r.next);assert(!sim.submit().ok);
      const outbound=R.placement(stage,sim.cargo,s);
      assert.equal(outbound.label,'出庫枠');assert(R.inside(outbound,stage.exit));
      const shelf=sim.cargo.find(c=>c.dest==='棚');
      if(shelf){
        const hint=R.placement(stage,sim.cargo,{...s,phase:'store',held:{c:shelf}});
        assert.equal(hint.y,.40);assert.equal(hint.label,'低層棚');
      }
      const c=sim.cargo[0];c.x=0;c.z=stage.area.z;assert(sim.inspect().errors.length);
    }
  }
  const a={x:0,z:0,w:4.8,d:5};const target={x:-1.34,z:1.3,w:1,d:1,h:1,y:0,angle:0,id:'t'};
  const block={...target,id:'b',z:-.28};assert(R.accessible(target,[target,block],a),'side bypass');
  block.w=4.8;block.x=0;assert(!R.accessible(target,[target,block],a),'sealed path');
}
function handlingTests(){
  const st=WorksData.stages[0],badLane={...st,spawn:[st.spawn[0]+.26,st.spawn[1],0]},sim=newSim(badLane),c=sim.cargo[0],ctrl=driver(sim);
  ctrl.lane(c.z-2.85,sim.s.x);ctrl.levelAt(0);ctrl.hold(300,{drive:1});
  assert(!sim.s.insert&&sim.s.contact.includes('接触'),'misaligned pallet blocks');
  ctrl.hold(80,{raise:1});assert(!sim.s.held,'outside pockets');
  const testStage={...st,loads:st.loads.slice(0,2),example:st.example.slice(0,2).map(p=>({...p}))};
  Object.assign(testStage.example[1],{x:testStage.example[0].x,z:testStage.example[0].z,y:WorksData.kinds.carton.h+.166});
  const stacking=newSim(testStage);inbound(stacking,testStage);
  assert(R.onTop(stacking.cargo[1],stacking.cargo[0]));assert(stacking.submit().ok,'stacked support');
  stacking.cargo[0].top=false;assert(!stacking.inspect().ok,'no-stack error');stacking.cargo[0].top=true;
  stacking.cargo[0].damage=1.1;assert(!stacking.inspect().ok,'major damage');
  assert.equal(stacking.repair(),0);Object.assign(stacking.cargo[0],st.staging,{w:1.08,d:1.08});
  assert.equal(stacking.repair(),1);assert.equal(stacking.cargo[0].damage,0);assert.equal(R.condition(stacking.cargo[0]),'補修済み');
}
function cargoFeedbackTests(){
  const st=WorksData.stages.find(stage=>stage.id==='B3'),sim=newSim(st),s=sim.s;
  const c=sim.cargo.find(load=>load.id===st.order[1]),status=()=>R.cargoPosition(st,sim.cargo,s,c);
  assert.equal(status().label,'未搬送');c.handled=true;
  Object.assign(c,{x:st.staging.x,z:st.staging.z});assert.equal(status().label,'仮置き中');
  Object.assign(c,{x:st.aisle.x,z:st.aisle.z});assert.equal(status().kind,'issue');
  Object.assign(c,{x:st.exit.x,z:st.exit.z});s.phase='out';assert.equal(status().label,'出庫順が違います');
  s.sent.push(st.order[0]);assert.equal(status().label,'出庫未受付');
  s.sent.push(c.id);assert.equal(status().label,'出庫済み');
  s.sent.splice(0,1);assert.equal(R.nextOutbound(st,s.sent),st.order[0]);
  c.damage=1;assert.equal(R.condition(c),'重大な破損');s.held={c};assert.equal(status().label,'運搬中');
  const [first,second]=st.loads;
  const retryStage={...st,order:[first.id,second.id],exit:{x:(first.x+second.x)/2,z:first.z,w:3.7,d:2}};
  const retry=newSim(retryStage),ctrl=driver(retry);
  retry.s.phase='out';retry.s.sent.push(first.id,second.id);
  ctrl.pick(retry.cargo[0]);assert.deepEqual(retry.s.sent,[second.id]);
  ctrl.put(first.z,first.x,0);assert.deepEqual(retry.s.sent,retryStage.order);

  const sounds=[],level=WorksData.stages[0],open=newSim(level,k=>sounds.push(k)),item=open.cargo[0],d=driver(open);
  d.pick(item);sounds.length=0;d.put(item.z,item.x,0);
  assert.deepEqual(sounds,['drop'],'stop lowering when the pallet is supported');
  assert.equal(open.s.cargoEvent?.type,'drop');assert.equal(R.cargoPosition(level,open.cargo,open.s,item).kind,'issue');
  d.hold(85,{raise:1});assert.equal(open.s.held?.c,item);assert.equal(open.s.cargoEvent,null);
  const collision=newSim(level),target=collision.cargo[0],hit=driver(collision);
  hit.hold(120,{drive:1});assert.equal(collision.s.cargoEvent?.c,target);
  assert.equal(collision.s.cargoEvent.type,'damage');assert.equal(R.condition(target),'傷あり');
  hit.hold(330,{brake:true});assert.equal(collision.s.cargoEvent,null);assert.equal(R.condition(target),'傷あり');
}
function repeatability(){
  const st=WorksData.stages[0];
  function trial(){
    const sim=newSim(st),ctrl=driver(sim),c=sim.cargo[0];
    ctrl.pick(c);ctrl.lane(-3.93,c.x);
    const previous=c.g.position.clone();
    for(let i=0;i<140;i++){
      sim.tick(1/60,{...base,drive:i<90?1:0,steer:i<45?.47:-.32});
      assert(sim.s.held?.c===c && c.g.parent && c.g.position.distanceTo(previous)<.09,'continuous carried pose');
      previous.copy(c.g.position);
    }
    return [sim.s.x,sim.s.z,sim.s.yaw,c.x,c.y,c.z,c.damage];
  }
  assert.deepEqual(trial(),trial(),'same fixed input and result');
  const sim=newSim(st),c=sim.cargo[0],z=c.z;
  driver(sim).hold(120,{drive:1});
  assert(c.damage>0 && c.z>z && sim.s.stats.hits>0,'impact affects load position and score');
}
function freeControlTests(){
  const st=WorksData.stages[0];
  const floorTest=newSim(st),floorDriver=driver(floorTest);
  Object.assign(floorTest.s,{lift:0,tilt:0});
  floorDriver.hold(60,{tilt:-1,drive:1});
  assert(floorTest.s.tilt>-3 && floorTest.s.contact.includes('床面') && floorTest.s.stats.distance>.2,
    'ground stops downward tilt while the wheels can still roll');
  for(const direction of [-1,1]){
    for(const tilt of [-3,0,6]){
      const sim=newSim(st),s=sim.s,d=driver(sim),z=s.z;
      Object.assign(s,{lift:tilt<0?.08:0,tilt});
      const lift=s.lift;
      d.hold(20,{drive:direction,steer:.55,assist:true});
      assert((s.z-z)*direction>.06 && Math.abs(s.steer)>.4,'travel and steering at selected mast angle');
      assert.equal(s.lift,lift);assert.equal(s.tilt,tilt);
    }
  }
  const sim=newSim(st),s=sim.s,d=driver(sim);
  d.hold(65,{tilt:-1,drive:-1,raise:1});
  assert.equal(s.tilt,-3);assert(s.lift>.9 && s.speed<0,'drive, lift and cross level together');
  d.hold(56,{tilt:1,raise:-1});assert.equal(s.tilt,6);assert(s.lift<.4);
  for(const dir of [-1,1]){
    const sim=newSim(st),s=sim.s,d=driver(sim),c=sim.cargo[0];
    d.lane(c.z-2.83,c.x);d.levelAt(.02);d.hold(4,{tilt:dir});
    d.lane(c.z-1.71,c.x,.36);d.hold(32,{raise:1});
    assert.equal(s.held?.c,c,'pick from fitting pockets at a slight angle');
    d.hold(6,{tilt:dir});const tilt=s.tilt,lift=s.lift,z=s.z;
    d.hold(10,{drive:-1,raise:-1});
    assert(s.held && s.z<z && s.lift<lift-.1 && s.tilt===tilt,'lower and reverse while tilted and loaded');
    for(let i=0;i<180&&s.held;i++){
      const y=c.y;d.hold(1,{raise:-1});
      assert(c.y>=-.001 && Math.abs(c.y-y)<.020,'gradual set-down onto support');
    }
    assert(!s.held && c.y===0 && s.tilt===tilt,'transfer weight without a compulsory level command');
    const placed=c.z;d.hold(20,{drive:-1});
    assert.equal(c.z,placed,'withdraw without moving the resting cargo');
  }
}
function floorSoundTests(){
  for(const tilt of [-3,0,6]){
    const sounds=[],sim=newSim(WorksData.stages[0],kind=>sounds.push(kind)),d=driver(sim);
    sim.s.tilt=tilt;
    d.hold(150,{raise:-1});d.hold(10);d.hold(60,{raise:-1});
    assert.deepEqual(sounds,['forkFloor'],'single impact at '+tilt+' degrees');
    assert(Math.abs(sim.s.lift-sim.floorLift(tilt))<.00005);
    d.hold(3,{raise:1});d.hold(90,{raise:-1});
    assert.deepEqual(sounds,['forkFloor','forkFloor']);assert.equal(sim.s.stats.hits,0);
  }
  const sounds=[],sim=newSim(WorksData.stages[0],kind=>sounds.push(kind)),d=driver(sim),c=sim.cargo[0];
  Object.assign(sim.s,{x:c.x,z:c.z-1.65,lift:c.h+.24,tilt:0});d.hold(200,{raise:-1});
  assert(sim.s.lift>sim.floorLift(0)+.05 && sim.s.contact.includes(c.id));
  assert(!sounds.includes('forkFloor'),'lowering onto cargo does not strike the floor');
}
function instrumentsAndLampsTest(){
  const part=name=>rig.truck.getObjectByName(YARD_TRUCK.find(b=>b.name.startsWith(name)).name);
  const rim=part('ハンドル輪').geometry.attributes.position;
  for(let i=0;i<rim.count;i++){
    const radius=Math.hypot(rim.getX(i),rim.getZ(i)-.272);
    assert(Math.abs(Math.hypot(radius-.146,rim.getY(i)-1.362)-.021)<.0014,'round steering grip');
  }
  const display=rig.truck.getObjectByName('速度・前後進表示').material.map;
  const version=(speed,gear)=>{rig.updateGauge({speed,gear});return display.version;};
  const stopped=version(0,1),moving=version(1,1);
  assert(moving>stopped && version(1,1)===moving && version(-1,-1)>moving);
  rig.truck.position.set(0,0,0);rig.truck.rotation.y=0;rig.truck.updateMatrixWorld(true);
  const guards=YARD_TRUCK.filter(b=>b.group==='ヘッドガード・灯火').map(b=>rig.truck.getObjectByName(b.name));
  const lamps=guards.filter(o=>/^(作業灯レンズ|方向指示器)/.test(o.name));
  assert.equal(lamps.length,4);
  for(const lamp of lamps){
    const b=lamp.geometry.boundingBox,center=b.getCenter(new T.Vector3());center.z=b.max.z;
    const housing=guards.find(o=>o.name.startsWith('前照灯ハウジング')&&Math.sign(o.geometry.boundingBox.min.x)===Math.sign(b.min.x));
    assert(housing.geometry.boundingBox.distanceToPoint(b.getCenter(new T.Vector3()))<.020,'lamp on housing');
    for(const side of [-1,0,1])for(const x of [b.min.x+.008,center.x,b.max.x-.008])for(const y of [b.min.y+.008,b.max.y-.008]){
      const point=new T.Vector3(x,y,b.max.z),dir=new T.Vector3(side*.58,.12,1).normalize();
      const ray=new T.Raycaster(point.clone().addScaledVector(dir,2),dir.negate(),0,2.005);
      assert.equal(ray.intersectObjects(guards)[0]?.object,lamp,'lens obscured by guard');
    }
  }
}
function controlPoseTests(){
  const sim=newSim(WorksData.stages[0]),s=sim.s,person=rig.driver.person;
  const tick=k=>sim.tick(1/60,{...base,...k});
  const pedals=['ブレーキペダル','アクセルペダル'].map(name=>rig.truck.getObjectByName(name));
  const rim=rig.truck.getObjectByName(YARD_TRUCK.find(b=>b.name.startsWith('ハンドル輪')).name);
  function check(){
    rig.draw(s,false);rig.truck.updateMatrixWorld(true);
    for(const [i,arm] of person.arms.entries()){
      const grip=rig.truck.worldToLocal(arm.hand.localToWorld(new T.Vector3(0,-.07,0)));
      const rimPoint=rig.truck.worldToLocal(rim.localToWorld(new T.Vector3(i?-.139:.139,1.393,.272-.058)));
      const hand=rig.truck.getObjectByName(i?'右手の握り':'左手の握り');
      const neutralGrip=new T.Vector3(i?-.139:.139,.031,-.058);
      const visibleGrip=rig.truck.worldToLocal(hand.localToWorld(neutralGrip));
      assert(visibleGrip.distanceTo(grip)<.001 && grip.distanceTo(rimPoint)<.001,'visible grip and wrist follow rim');
      const foot=person.legs[i].foot, plate=pedals[i];
      const sole=plate.worldToLocal(foot.localToWorld(new T.Vector3(.15,0,0)));
      assert(Math.abs(sole.y)<.001 && sole.z>0 && sole.z<.15 && Math.abs(sole.x)<.055,'toe contacts pedal');
      assert(Math.abs(plate.rotation.x+.18*(1-(i?s.accelerator:s.brakePedal)))<1e-6);
    }
    const suit=rig.truck.getObjectByName('作業着とズボン');
    assert(suit.isSkinnedMesh && suit.skeleton.bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)));
  }
  function checkSeatedFit(){
    const suit=rig.truck.getObjectByName('作業着とズボン'),point=new T.Vector3(),ankle=new T.Vector3();
    const footFrames=person.legs.map(leg=>leg.foot.matrixWorld.clone().invert().multiply(suit.matrixWorld));
    let seat=Infinity;const overlaps=[false,false];
    for(let i=0;i<suit.geometry.attributes.position.count;i++){
      suit.getVertexPosition(i,point);
      if(Math.abs(point.x)<.18 && point.z>-.388 && point.z<-.05)seat=Math.min(seat,point.y);
      if(point.y>.78)continue;
      const side=point.x<0?1:0;
      ankle.copy(point).applyMatrix4(footFrames[side]);
      const x=(ankle.x-.05)/.135,k=(x+1)/2,z=ankle.z/(.06+.006*k);
      const shoeTop=(.095-.04*k*k)*Math.sqrt(Math.max(0,1-x*x-z*z));
      if(ankle.y>=0 && ankle.y<shoeTop)overlaps[side]=true;
    }
    assert(Math.abs(seat-1.140)<.015 && overlaps.every(Boolean),'pelvis meets cushion and both trouser hems overlap shoes');
    const shell=person.head.getObjectByName('作業用ヘルメット');
    const helmet=new T.Box3().setFromObject(shell,true),crown=helmet.getCenter(new T.Vector3());crown.y=helmet.max.y;
    const overhead=new T.Raycaster(crown,new T.Vector3(0,1,0));
    const slats=[];rig.truck.traverse(o=>{if(o.name.startsWith('ガードの天井桟'))slats.push(o);});
    const hit=overhead.intersectObjects(slats,false)[0];
    assert(hit && hit.distance>.15,'seated helmet needs headroom under the actual overhead slat');
  }
  check();checkSeatedFit();
  for(const drive of [1,-1])for(const steer of [-1,1]){
    const turn=newSim(WorksData.stages[0]);
    driver(turn).hold(32,{drive,steer});
    rig.draw(turn.s,false);rig.truck.updateMatrixWorld(true);
    // +X is left from the seat. Track the 12 o'clock point on the visible rim.
    const far=rig.truck.worldToLocal(rim.localToWorld(new T.Vector3(0,1.362,.272+.146)));
    assert(far.x*steer<-.05,'wheel turns toward selected side in either gear');
    assert(turn.s.yaw*drive*steer<0,'heading changes in the correct direction for selected gear');
    for(const body of YARD_TRUCK.filter(b=>/^(前|後)ハブ/.test(b.name))){
      const hub=rig.truck.getObjectByName(body.name);
      const intoTruck=p=>rig.truck.worldToLocal(hub.localToWorld(p));
      const axle=intoTruck(new T.Vector3(1,0,0)).sub(intoTruck(new T.Vector3()));
      assert(body.name.startsWith('後')?axle.z*steer<-.2:Math.abs(axle.z)<1e-6,'only rear tyres countersteer');
    }
  }
  // Include moving/rotated vehicle transforms and partial press/release at 60 Hz.
  s.yaw=.68;
  for(const k of [{drive:1,steer:-1},{drive:-1,steer:1},{drive:1,brake:true},{}]){
    for(let i=0;i<27;i++){tick(k);check();}
    assert.equal(s.accelerator,k.drive && !k.brake?1:0);
    assert.equal(s.brakePedal,k.brake?1:0);
    checkSeatedFit();
  }
}
function hydraulicControlsAndLightsTest(){
  const sim=newSim(WorksData.stages[0]),s=sim.s,d=driver(sim);
  const part=prefix=>rig.truck.getObjectByName(YARD_TRUCK.find(b=>b.name.startsWith(prefix)).name);
  const grips=['昇降レバーグリップ','傾斜レバーグリップ'].map(part);
  const palm=rig.truck.getObjectByName('右手の握り');
  function inTruck(mesh,v){return rig.truck.worldToLocal(mesh.localToWorld(v));}
  for(const input of [{raise:1},{raise:-1},{tilt:1},{tilt:-1},{raise:1,tilt:-1},{level:true},{}]){
    if(input.level)s.tilt=6;
    d.hold(16,{...input,steer:1});rig.draw(s,false);rig.truck.updateMatrixWorld(true);
    const visible=inTruck(palm,new T.Vector3(-.139,.031,-.058));
    const fingers=inTruck(rig.driver.person.arms[1].hand,new T.Vector3(0,-.07,0));
    assert(fingers.distanceTo(visible)<.001,'arm reaches visible right hand');
    if(input.raise||input.tilt||input.level){
      const centers=grips.map(mesh=>inTruck(mesh,mesh.geometry.boundingBox.getCenter(new T.Vector3())));
      const expected=input.raise&&input.tilt?centers[0].lerp(centers[1],.5):centers[input.raise?0:1];
      expected.y+=.031;
      assert(visible.distanceTo(expected)<.001,'right hand follows active knob');
      const direction=input.raise||input.tilt||-1;
      assert((grips[input.raise?0:1].parent.rotation.x)*direction<0,'lever deflects with hydraulic command');
    }else assert(s.handReach===0 && !s.tiltLever && !s.liftLever,'release centers controls');
  }
  for(const headlights of [false,true])for(const gear of [-1,1])for(const brake of [false,true]){
    s.gear=gear;d.hold(10,{brake});rig.draw(s,false,0,headlights);
    const tail=part('尾灯レンズ').material.emissiveIntensity;
    assert.equal(tail>1,brake);assert.equal(part('後退灯レンズ').material.emissiveIntensity>1,gear<0);
    assert.equal(part('作業灯レンズ').material.emissiveIntensity>1,headlights);
    assert.equal(rig.truck.children.filter(o=>o.isSpotLight&&o.visible).length,headlights?2:0);
  }
}
function mastSightTest(){
  const sim=newSim(WorksData.stages[0]),c=sim.cargo[0];
  const part=name=>rig.truck.getObjectByProperty('name',YARD_TRUCK.find(b=>b.name.startsWith(name)).name);
  const beam=part('アウター上クロスメンバー'),rail=part('アウターマスト');
  assert(Math.abs(beam.geometry.boundingBox.max.y-rail.geometry.boundingBox.max.y)<.010,'upper beam meets rail tops');
  rig.draw(sim.s,true);rig.truck.updateMatrixWorld(true);
  const eye=rig.truck.localToWorld(rig.driver.eye.clone());
  for(const z of [c.z-c.d/2,c.z,c.z+c.d/2]){
    const top=new T.Vector3(c.x,c.h,z),dir=top.clone().sub(eye).normalize();
    const ray=new T.Raycaster(eye,dir,0,eye.distanceTo(top));
    assert.equal(ray.intersectObject(beam,false).length,0,'upper mast beam obscures carton top from the seat');
  }
}
function mirrorMountTest(){
  const sim=newSim(WorksData.stages[0]);rig.draw(sim.s,true);rig.truck.updateMatrixWorld(true);
  const guards=YARD_TRUCK.filter(b=>b.group==='ヘッドガード・灯火').map(b=>rig.truck.getObjectByName(b.name));
  for(const side of [-1,1]){
    const name=side<0?'右':'左',part=label=>rig.truck.getObjectByName(YARD_TRUCK.filter(b=>b.name.startsWith(label)).map(b=>rig.truck.getObjectByName(b.name)).find(o=>Math.sign(o.geometry.boundingBox.min.x)===side).name);
    const arm=part('ミラーアーム先端'),housing=part('後写鏡ケース'),glass=part('後写鏡面');
    const pane=rig.truck.children.find(m=>m.geometry?.type==='PlaneGeometry'&&Math.sign(m.position.x)===side);
    const {width,height}=pane.geometry.parameters;
    const obstacles=guards.filter(o=>o!==housing&&o!==glass);
    for(const yaw of [0,.64,1.05,1.35]){
      rig.draw(sim.s,true,side*yaw);
      const eye=rig.truck.localToWorld(rig.driver.eye.clone());
      for(let x=-10;x<=10;x++)for(let y=-7;y<=7;y++){
        const point=pane.localToWorld(new T.Vector3(x*width/20,y*height/14,0));
        const ray=new T.Raycaster(eye,point.clone().sub(eye).normalize(),0,point.distanceTo(eye));
        assert.equal(ray.intersectObjects(obstacles,false).length,0,name+' mirror obscured from the seat');
      }
    }
    const normal=pane.getWorldDirection(new T.Vector3()),face=pane.getWorldPosition(new T.Vector3());
    const backRay=new T.Raycaster(face.clone().addScaledVector(normal,-.1),normal);
    const back=backRay.intersectObject(housing,false)[0].point;
    const intoCase=new T.Raycaster(face,normal.clone().negate());
    const foot=intoCase.intersectObject(arm,false)[0];
    assert(foot && Math.abs(foot.distance-face.distanceTo(back))<.006,name+' arm must meet the back of the housing');
  }
}
function boardingHeightTest(){
  const person=createPLPersonLibrary(T).create({bodyVersion:ForkliftDriver.bodyVersion});
  const feet=person.legs.map(l=>l.mesh.position.clone().add(new T.Vector3(0,-l.L,0)).multiplyScalar(person.up.parent.scale.y));
  person.pose({feet,snap:true});person.g.updateMatrixWorld(true);
  const box=o=>new T.Box3().setFromObject(o,true);
  const sole=Math.min(...person.legs.map(l=>box(l.foot).min.y));
  const top=name=>box(person.head.getObjectByName(name)).max.y-sole;
  const stature=top('顔と髪'),withHelmet=top('作業用ヘルメット');
  // Measure from the tread underneath the outer roof slat on each side.
  const slats=[],treads=[];
  rig.truck.traverse(o=>{
    if(o.name.startsWith('ガードの天井桟'))slats.push(o);
    if(o.name.startsWith('下段ステップ滑り止め'))treads.push(o);
  });
  rig.truck.position.set(0,0,0);rig.truck.rotation.y=0;rig.truck.updateMatrixWorld(true);
  for(const side of [-1,1]){
    const outer=slats.map(box).sort((a,b)=>side*(b.max.x-a.max.x))[0];
    const tread=treads.map(box).find(b=>side*b.getCenter(new T.Vector3()).x>.50 && b.min.z>=outer.min.z && b.max.z<=outer.max.z);
    const opening=outer.min.y-tread.max.y;
    assert(opening-withHelmet>.07,'headroom over the boarding step');
    if(side===1)console.log('Standing from soles (m):',stature.toFixed(3),'with helmet',withHelmet.toFixed(3),'step clearance',(opening-withHelmet).toFixed(3));
  }
}
function engineAndMastTests(){
  const stage=WorksData.stages[0];
  function raise(kind){
    const scene={...stage,loads:[{...stage.loads[0],kind}]};
    const sim=newSim(scene),d=driver(sim);
    if(kind==='machine')d.pick(sim.cargo[0]);
    d.hold(360);assert(Math.abs(sim.s.engineRpm-790)<1);
    const start=sim.s.lift;d.hold(72,{raise:1});
    assert(sim.s.lift>start+.8 && sim.s.hydraulicMotion>.98);
    const rpm=sim.s.engineRpm;
    rig.draw(sim.s,false);rig.truck.updateMatrixWorld(true);
    const pin=rig.truck.getObjectByName(YARD_TRUCK.find(b=>b.name.startsWith('シーブ軸')).name);
    const chain=rig.truck.getObjectByName(YARD_TRUCK.find(b=>b.name.startsWith('チェーン積層板台車側')).name);
    const center=pin.localToWorld(pin.geometry.boundingBox.getCenter(new T.Vector3()));
    const end=chain.localToWorld(new T.Vector3(chain.geometry.boundingBox.getCenter(new T.Vector3()).x,1.884,.965));
    assert(Math.abs(end.distanceTo(center)-.053)<.002,'chain meets raised sheave');
    d.hold(360);assert(Math.abs(sim.s.engineRpm-790)<1 && sim.s.hydraulicMotion===0);
    return Math.round(rpm);
  }
  const empty=raise('carton'),loaded=raise('machine');
  assert(empty>1100 && loaded>empty+500);
  const lip=rig.truck.getObjectByName(YARD_TRUCK.find(b=>b.outlet).name).geometry.boundingBox;
  const outlet=new T.Vector3(...rig.outlet.position);
  assert(lip.containsPoint(outlet) && outlet.y<1 && rig.outlet.direction[2]<-.95);
  const ray=new T.Raycaster(outlet,new T.Vector3(...rig.outlet.direction),.001,.4);
  assert.equal(ray.intersectObject(rig.truck,true).length,0,'tailpipe exits the rear bodywork');
  console.log('Engine RPM, idle / empty lift / 720 kg lift:',790,empty,loaded);
}
engineAndMastTests();hydraulicControlsAndLightsTest();
instrumentsAndLampsTest();floorSoundTests();boardingHeightTest();mirrorMountTest();mastSightTest();controlPoseTests();freeControlTests();cargoFeedbackTests();
scoringTests();handlingTests();repeatability();
for(const st of WorksData.stages.filter(s=>process.argv.length<3||process.argv.slice(2).includes(s.id))){
  const sim=newSim(st),ctrl=driver(sim);
  inbound(sim,st);const result=sim.submit();assert(result.ok,st.id+' '+JSON.stringify(result));
  let final=result;
  if(st.mode==='B'){
    outbound(sim,st);
    final=sim.submit();assert(final.ok&&!final.next,st.id+' final '+JSON.stringify(final));
  }
  console.log(st.id,'complete via controls',Utime(sim.s.stats.time),'hits',sim.s.stats.hits,'score',final.score);
}
function Utime(t){return Math.round(t)+' s';}
