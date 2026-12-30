window.WorksSimulation=function(stage,cargo,rig,layout,onSound){
  const T=THREE,R=WorksRules,C=YardChassis,rad=Math.PI/180;
  const s={x:stage.spawn[0],z:stage.spawn[1],yaw:stage.spawn[2],speed:0,steer:0,engineRpm:790,engineLoad:0,hydraulicMotion:0,accelerator:0,brakePedal:0,lift:.18,tilt:6,gear:1,held:null,
    liftLever:0,tiltLever:0,handReach:0,leverSelect:0,
    nearest:null,insert:null,contact:'',notice:'',cargoEvent:null,phase:'store',accepted:0,sent:[],storage:null,mark:[],spin:{}};
  for(const side of [-1,1])for(const rear of [true,false])s.spin[side+'/'+rear]=0;
  const stats=s.stats={time:0,distance:0,hits:0,picks:0,repairs:0,instability:0};
  const truck=new T.Matrix4(),fork=new T.Matrix4(),temp=new T.Matrix4(),load=new T.Matrix4(),box=new YardOBB();
  const up=new T.Vector3(0,1,0),position=new T.Vector3(),rotation=new T.Quaternion(),landed=new T.Quaternion();
  const angles=new T.Euler(0,0,0,'YXZ'),roll=new T.Matrix4();
  const obstacle=(x,y,z,w,h,d)=>new YardOBB(new T.Vector3(x,y,z),new T.Vector3(w/2,h/2,d/2));
  const body=obstacle(0,.55,(C.stern+.82)/2,1.155,1.04,.82-C.stern);
  const mast=new YardOBB().fromBox3(rig.outerBounds),innerBox=new YardOBB().fromBox3(rig.innerBounds);
  const cab=rig.cabBounds.clone();cab.min.y=1.15;
  const cabBox=new YardOBB().fromBox3(cab);
  const barriers=layout.solids.map(o=>({...o,box:obstacle(o.x,(o.bottom+o.top)/2,o.z,o.w,o.top-o.bottom,o.d)}));

  const approach=(x,t,n)=>x+Math.max(-n,Math.min(n,t-x));
  let nextImpact=0,displayContactUntil=0,swaying=null,floorSoundReady=true;
  function floorLift(tilt){
    const sin=Math.sin(tilt*rad),cos=Math.cos(tilt*rad);
    let limit=-Infinity;
    for(const b of rig.forkBoxes){
      const bottom=b.center.y-b.halfSize.y-.00015;
      const end=b.center.z-Math.sign(sin)*(b.halfSize.z+.00015);
      limit=Math.max(limit,C.pivotY-bottom-(C.pivotY+(end-C.pivotZ)*sin)/cos);
    }
    return limit;
  }
  function touchFloor(){
    markContact('爪が床面に接触');
    if(floorSoundReady){onSound('forkFloor');floorSoundReady=false;}
  }
  function matrices(x,z,a,lift,tilt){
    truck.makeRotationY(a).setPosition(x,0,z);
    fork.copy(truck).multiply(temp.makeTranslation(0,C.pivotY,C.pivotZ)).multiply(temp.makeRotationX(-tilt*rad)).multiply(temp.makeTranslation(0,lift-C.pivotY,-C.pivotZ));
  }
  function transformed(b,m,out){
    out.center.copy(b.center).applyMatrix4(m);out.rotation.setFromMatrix4(m);out.halfSize.copy(b.halfSize);return out;
  }
  function updateCargo(c,m){
    for(const p of c.parts)transformed(p.local,m,p.world);
    m.decompose(c.g.position,c.g.quaternion,c.g.scale);
    c.x=c.g.position.x;c.y=c.g.position.y;c.z=c.g.position.z;
  }
  function resting(c){temp.makeRotationFromEuler(angles.set(c.rock,c.angle,0,'YXZ')).setPosition(c.x,c.y,c.z);updateCargo(c,temp);}
  cargo.forEach(resting);
  function offset(c){
    const dx=c.x-s.x,dz=c.z-s.z,si=Math.sin(s.yaw),co=Math.cos(s.yaw);
    return {side:dx*co-dz*si,ahead:dx*si+dz*co};
  }
  const approachReach=c=>rig.tineEnd+c.d/2+.99;
  // Carriage heights at which the two ends of the overlapping tines meet the
  // pallet's upper boards. The mast pivot is the one used by the rendered forks.
  function pocket(c,tilt,y=c.y){
    const a=tilt*rad,co=Math.cos(a),si=Math.sin(a),ahead=offset(c).ahead;
    const near=WorksClamp(ahead-c.d/2,rig.tineStart,rig.tineEnd);
    const far=WorksClamp(ahead+c.d/2,near,rig.tineEnd);
    const at=(height,face,z)=>C.pivotY-face+(y+height-C.pivotY)*co-(z-C.pivotZ)*si;
    return {top:Math.min(at(.134,rig.tineTop,near),at(.134,rig.tineTop,far)),
      bottom:Math.max(at(0,rig.tineBottom,near),at(0,rig.tineBottom,far))};
  }
  function probe(){
    s.nearest=null;s.insert=null;s.approach=null;s.depth=0;let best=3.75,laneBest=Infinity;s.aligned=false;
    for(const c of cargo){
      if(c===s.held?.c)continue;
      const {side,ahead}=offset(c);
      if(ahead<.25)continue;
      const dist=Math.hypot(side,ahead-.85);
      if(dist<best){s.nearest=c;best=dist;}
      if(ahead>.6&&ahead<approachReach(c)&&Math.abs(side)<.36&&Math.abs(Math.sin(c.angle-s.yaw))<.23){
        const laneDistance=Math.abs(side)+Math.abs(ahead-1.71)*.48+Math.abs(c.y-s.lift);
        if(laneDistance<laneBest){laneBest=laneDistance;s.approach=c;}
      }
      if(Math.abs(side)>.125||Math.abs(Math.sin(c.angle-s.yaw))>.12)continue;
      const slot=pocket(c,s.tilt),fits=s.lift>=slot.bottom-.002 && s.lift<=slot.top+.002;
      if(fits&&ahead>=rig.tineStart+c.d/2-.055)
        s.depth=Math.max(s.depth,WorksClamp((rig.tineEnd-ahead+c.d/2)/c.d,0,1));
      if(fits&&ahead>rig.tineStart+c.d/2-.035&&ahead<rig.tineEnd+c.d/2-.75*c.d){
        s.insert=c;s.aligned=true;break;
      }
    }
    s.nearest=s.insert||s.approach||s.nearest;
  }
  function forkGuide(c=s.held?.c||s.nearest){
    if(!c)return {c:null,far:2.75,status:'',clear:false};
    const o=offset(c),far=WorksClamp(o.ahead+c.d/2+.16,2.68,4.68);
    if(s.held)return {c,far,status:'保持中',clear:true};
    const yaw=s.yaw-c.angle,co=Math.cos(yaw),si=Math.sin(yaw);
    const dx=s.x-c.x,dz=s.z-c.z,cc=Math.cos(c.angle),ss=Math.sin(c.angle);
    const x0=dx*cc-dz*ss,z0=dx*ss+dz*cc;
    // Near mouth of this pallet, projected onto the driver's left/forward axes.
    const mouthZ=(z0<=0?-1:1)*c.d/2;
    const side=o.side-mouthZ*si,forward=o.ahead+mouthZ*co;
    const tilt=s.tilt*rad;
    const nose=C.pivotZ+(rig.tineEnd-C.pivotZ)*Math.cos(tilt)-(s.lift+rig.tineTop-C.pivotY)*Math.sin(tilt);
    const gap=forward-nose,angle=Math.atan2(Math.abs(si),Math.abs(co));
    let status='',clear=false;
    if(c!==s.nearest)status='荷物の正面へ';
    else if(Math.abs(co)<.988)status='入口に正対';
    else{
      // Sweep the width of BOTH tines through both ends of the actual pallet pockets.
      const tineHalf=rig.tineHalf/Math.abs(co),inner=.054+tineHalf,outer=c.w*.43-.054-tineHalf;
      let sideOK=true;
      for(const x of rig.tineCenters)for(const end of [-c.d/2,c.d/2]){
        const crossing=x0+x*co+(end-z0+x*si)*si/co;
        if(Math.abs(crossing)<inner||Math.abs(crossing)>outer)sideOK=false;
      }
      const slot=pocket(c,s.tilt);
      if(!sideOK||Math.abs(o.side)>.125)status=Math.abs(side)<.035?'入口に正対':side>0?'入口は左':'入口は右';
      else if(slot.bottom>slot.top)status='角度を開口に合わせる';
      else if(s.lift>slot.top+.001)status='高すぎる ↓ '+Math.ceil((s.lift-slot.top)*100)+' cm';
      else if(s.lift<slot.bottom-.001)status='低すぎる ↑ '+Math.ceil((slot.bottom-s.lift)*100)+' cm';
      else{clear=true;status=s.insert===c?'差込完了':s.nearest===c&&s.depth>.01?'差込 '+Math.round(s.depth*100)+'%':'そのまま直進';}
    }
    return {c,far,status,clear,side,forward,gap,angle,mouthZ,offset:o};
  }
  function markContact(str){
    s.contact=str;displayContactUntil=stats.time+.55;
  }
  function hit(b,skip,ground=true){
    const n=b.rotation.elements,h=b.halfSize;
    const span=(i)=>Math.abs(n[i])*h.x+Math.abs(n[i+3])*h.y+Math.abs(n[i+6])*h.z;
    if(Math.abs(b.center.x)+span(0)>8.48||Math.abs(b.center.z)+span(2)>14.65)return {msg:'作業場の境界'};
    if(ground&&b.center.y-span(1)<-.001)return {msg:'床面'};
    for(const o of barriers)if(b.intersectsOBB(o.box))return {msg:o.name};
    for(const c of cargo){
      if(c===skip||Math.abs(b.center.x-c.x)>2.75||Math.abs(b.center.z-c.z)>2.75)continue;
      for(const p of c.parts)if(b.intersectsOBB(p.world))return {msg:c.id+' の'+p.name,c};
    }
    return null;
  }
  function collision(x,z,yaw,lift,tilt,held){
    matrices(x,z,yaw,lift,tilt);
    let h=hit(transformed(body,truck,box),held?.c);if(h)return h;
    h=hit(transformed(cabBox,truck,box),held?.c);if(h)return h;
    temp.copy(fork).multiply(load.makeTranslation(0,-lift*.5,0));
    h=hit(transformed(innerBox,temp,box),held?.c);if(h)return h;
    temp.copy(fork).multiply(load.makeTranslation(0,-lift,0));
    h=hit(transformed(mast,temp,box),held?.c);if(h)return h;
    for(const b of rig.forkBoxes){h=hit(transformed(b,fork,box),held?.c);if(h)return h;}
    if(held){load.multiplyMatrices(fork,held.relative).multiply(roll.makeRotationZ(held.roll));return hit(transformed(held.c.bounds,load,box),held.c);}
    return null;
  }
  function surface(c){
    let y=0;
    for(const b of stage.bays||[])if(b.y>0 && R.inside(c,b))y=Math.max(y,b.y);
    for(const other of cargo){
      if(other!==c&&other.y+other.h<=c.y+.018&&R.supports(c,other))y=Math.max(y,other.y+other.h);
    }
    return y;
  }
  function moveFree(c,dt){
    if(c===s.held?.c)return;
    if(Math.abs(c.rock)<.0001&&!c.pushX&&!c.pushZ)return;
    const x=c.x,z=c.z,rock=c.rock;
    c.x+=c.pushX*dt;c.z+=c.pushZ*dt;c.rock=approach(rock,0,dt*.12);
    const can=surface(c)>=c.y-.012 && !cargo.some(o=>o!==c&&Math.abs(o.y-c.y)<Math.min(c.h,o.h)&&R.overlap(c,o,.007))
      && !barriers.some(o=>o.top>c.y+.01&&R.overlap(c,o)) && Math.abs(c.x)+R.extent(c).x<8.47 && Math.abs(c.z)+R.extent(c).z<14.64;
    if(!can){c.x=x;c.z=z;c.pushX=c.pushZ=0;}
    const drag=dt*3.8*c.grip;c.pushX=approach(c.pushX,0,drag);c.pushZ=approach(c.pushZ,0,drag);resting(c);
  }
  function signal(type,c,reason=''){
    s.cargoEvent={type,c,reason,until:stats.time+5};
  }
  function hurt(c,amount,reason,announce){
    const before=c.damage,previous=R.condition(c);
    c.damage=Math.min(1.4,before+amount);
    if(c.damage>before && (announce||R.condition(c)!==previous))signal('damage',c,reason);
  }
  function impact(h,v){
    markContact(h.msg+'に接触');
    if(Math.abs(v)<.28||stats.time<nextImpact)return;
    nextImpact=stats.time+.65;stats.hits++;onSound(h.c?'wood':'metal');
    const c=h.c||s.held?.c;
    if(c){
      const force=Math.abs(v)*(1+(s.held?.c.kg||0)/1400);
      hurt(c,force*.105/c.tough,'衝突',true);
      if(c!==s.held?.c&&!cargo.some(o=>R.onTop(o,c))&&c.y<.02){
        const slide=v*.27/(1+c.kg/430)/c.grip;
        c.pushX=Math.sin(s.yaw)*slide;c.pushZ=Math.cos(s.yaw)*slide;
        c.rock=Math.sign(v)*Math.min(.073,force*c.cog[1]*.032);
      }
    }
  }
  function carry(){
    if(!s.held)return;
    matrices(s.x,s.z,s.yaw,s.lift,s.tilt);const h=s.held;
    load.multiplyMatrices(fork,h.relative).multiply(roll.makeRotationZ(h.roll));updateCargo(h.c,load);h.c.angle=s.yaw+h.angle;
  }
  function loadClearance(){
    if(!s.held)return 0;
    const c=s.held.c;
    c.g.updateMatrix();
    const m=c.g.matrix.elements;
    return c.y-(Math.abs(m[1])*c.w+Math.abs(m[9])*c.d)/2;
  }
  function seatOnFork(c,contact,tilt){
    matrices(s.x,s.z,s.yaw,contact,tilt);
    c.g.updateMatrix();
    const relative=fork.clone().invert().multiply(c.g.matrix);
    return {c,relative,angle:c.angle-s.yaw,roll:0};
  }
  function acceptDrop(c){
    if(s.phase!=='out'||s.sent.includes(c.id)||!R.inside(c,stage.exit))return;
    if(c.id===R.nextOutbound(stage,s.sent)){
      s.sent.push(c.id);s.sent.sort((a,b)=>stage.order.indexOf(a)-stage.order.indexOf(b));
    }else s.mark=[c.id];
  }
  function hydraulics(dt,k){
    const raise=k.raise, tiltDir=k.tilt;
    const tilt=k.level?approach(s.tilt,0,dt*13):WorksClamp(s.tilt+tiltDir*dt*11,-3,6);
    let liftRate=.73;
    if(raise<0&&s.held){
      const gap=Math.max(0,loadClearance()-surface(s.held.c));
      liftRate=Math.min(liftRate,.045+2.7*gap);
    }
    const requested=s.lift+raise*liftRate*dt;
    const lift=raise<0?Math.max(Math.min(s.lift,floorLift(tilt)),requested):Math.min(2.05,requested);
    if(lift===s.lift && tilt===s.tilt)return;
    if(moveFork(lift,tilt))return;
    // A blocked tilt cylinder does not also lock the lift cylinder, or vice versa.
    if(lift!==s.lift && tilt!==s.tilt && !moveFork(lift,s.tilt))moveFork(s.lift,tilt);
  }
  function moveFork(lift,tilt){
    const floor=floorLift(tilt);
    if(lift<floor-.00001){
      // Stop rotation where the heel or the tip first touches the floor.
      if(lift===s.lift && tilt!==s.tilt){
        let clear=s.tilt,blocked=tilt;
        for(let i=0;i<12;i++){const mid=(clear+blocked)/2;if(lift>=floorLift(mid))clear=mid;else blocked=mid;}
        if(Math.abs(clear-s.tilt)>.00001)return moveFork(lift,clear);
        touchFloor();
      }
      return;
    }
    let h=s.held,start=false,release=false;
    if(!h&&s.insert){
      const c=s.insert,contact=pocket(c,tilt).top;
      if(s.lift<=pocket(c,s.tilt).top+.002 && lift>=contact && (lift>s.lift||tilt!==s.tilt)){
        if(stage.mode==='B'&&s.phase==='store'&&cargo.indexOf(c)>s.accepted){
          markContact('次の入荷は '+cargo[s.accepted].id);return;
        }
        if(cargo.some(o=>R.onTop(o,c))){markContact('上の荷物を先に降ろす');return;}
        h=seatOnFork(c,contact,tilt);start=true;
      }
    }
    if(h && !start && (lift<s.lift || tilt!==s.tilt)){
      const c=h.c,base=surface(c);
      matrices(s.x,s.z,s.yaw,lift,tilt);
      load.multiplyMatrices(fork,h.relative).multiply(roll.makeRotationZ(h.roll));
      const m=load.elements,span=Math.abs(m[1])*c.w+Math.abs(m[9])*c.d;
      if(m[13]-span/2<=base+.0001){
        const e=R.extent(c),a=stage.area;
        if(stage.mode==='A'&&c.z+e.z>layout.near+.02&&
           (Math.abs(c.x-a.x)+e.x>a.w/2+.11||c.z+e.z>layout.end+.05)){
          markContact('荷台の内側まで運んでから降ろす');return;
        }
        // First an edge bears on the floor. As the high tine descends, the
        // pallet pivots onto the support; at zero tine pressure it detaches.
        const bearing=Math.max(0,(lift-pocket(c,tilt,base).top)/Math.cos(tilt*rad));
        release=bearing<.0002;
        const yaw=landed.setFromAxisAngle(up,s.yaw+h.angle);
        yaw.slerp(rotation.setFromRotationMatrix(load),WorksClamp(bearing/Math.max(.0001,span),0,1));
        position.setFromMatrixPosition(load);load.makeRotationFromQuaternion(yaw);
        position.y=base+(Math.abs(m[1])*c.w+Math.abs(m[9])*c.d)/2;
        load.setPosition(position);
        h={...h,relative:fork.clone().invert().multiply(load),roll:0};
      }
    }
    const err=collision(s.x,s.z,s.yaw,lift,tilt,h);
    if(err){markContact(err.msg+'に接触');return;}
    s.lift=lift;s.tilt=tilt;s.held=h;
    if(lift-floor<.00005)touchFloor();
    else if(lift-floor>.003)floorSoundReady=true;
    if(start){
      if(stage.mode==='B'&&cargo.indexOf(h.c)===s.accepted)s.accepted++;
      h.c.handled=true;
      if(s.cargoEvent?.c===h.c && s.cargoEvent.type==='drop')s.cargoEvent=null;
      stats.picks++;const i=s.sent.indexOf(h.c.id);if(i>=0)s.sent.splice(i,1);
      s.notice='';s.mark=[];onSound('pick');
    }
    carry();
    if(release){
      const c=h.c;c.y=surface(c);c.rock=0;s.held=null;resting(c);acceptDrop(c);signal('drop',c);onSound('drop');
    }
    return true;
  }
  function tick(dt,k){
    stats.time+=dt;if(stats.time>displayContactUntil)s.contact='';
    if(s.cargoEvent && stats.time>=s.cargoEvent.until)s.cargoEvent=null;
    for(const c of cargo)moveFree(c,dt);
    s.intent=(k.brake?'制動':k.drive<0?'▼ 後退':k.drive>0?'▲ 前進':'')+(k.steer<0?' ◀ 左操舵':k.steer>0?' ▶ 右操舵':'');
    const weight=s.held?.c.kg||0;
    const target=k.brake?0:k.drive*(k.drive<0?1.85:2.65)/(1+weight/1500);
    s.accelerator=approach(s.accelerator,k.brake?0:Math.abs(k.drive),dt*6);
    s.brakePedal=approach(s.brakePedal,k.brake?1:0,dt*8);
    const tiltInput=k.level?-Math.sign(s.tilt):k.tilt;
    const working=!!(k.raise||tiltInput);
    s.handReach=approach(s.handReach,working?1:0,dt*5);
    if(working){
      const select=k.raise&&tiltInput?.5:tiltInput?1:0;
      s.leverSelect=approach(s.leverSelect,select,dt*9);
    }
    s.liftLever=approach(s.liftLever,k.raise,dt*7);
    s.tiltLever=approach(s.tiltLever,tiltInput,dt*7);
    s.steer=approach(s.steer,k.steer*.83,dt*2.25);
    s.speed=approach(s.speed,target,dt*(k.brake?7.5:!target||s.speed*target<0?3.9:1.8)/(1+weight/2600));
    const previousSway=swaying;swaying=null;
    const distance=s.speed*dt,curvature=-Math.tan(s.steer)/C.wheelbase,angle=s.yaw+distance*curvature;
    const x=s.x+C.frontZ*Math.sin(s.yaw)+distance*Math.sin((s.yaw+angle)/2)-C.frontZ*Math.sin(angle);
    const z=s.z+C.frontZ*Math.cos(s.yaw)+distance*Math.cos((s.yaw+angle)/2)-C.frontZ*Math.cos(angle);
    const err=distance&&collision(x,z,angle,s.lift,s.tilt,s.held);
    if(err){impact(err,s.speed);s.speed=0;}
    else{
      s.x=x;s.z=z;s.yaw=angle;stats.distance+=Math.abs(distance);
      for(const side of [-1,1])for(const rear of [false,true]){
        const ratio=1-side*(rear?C.rearHalf:C.frontHalf)*curvature;
        s.spin[side+'/'+rear]+=distance*(rear?Math.hypot(ratio,C.wheelbase*curvature):ratio);
      }
      if(s.held){
        const c=s.held.c,stress=s.speed*s.speed*Math.abs(curvature)*(s.lift+c.cog[1])/(2.7*c.grip);
        const lean=-Math.sign(curvature)*Math.min(.048,stress*.032);
        s.held.roll=approach(s.held.roll,lean,dt*.15);
        if(stress>.58){swaying=c;stats.instability+=dt*stress;hurt(c,dt*(stress-.58)*.09/c.tough,'荷揺れ',previousSway!==c);markContact('荷揺れ　減速して旋回');}
        carry();
      }
    }
    const beforeLift=s.lift,beforeTilt=s.tilt;
    probe();hydraulics(dt,k);probe();
    const liftRate=WorksClamp((s.lift-beforeLift)/(.73*dt),-1,1);
    const raise=Math.max(0,liftRate);
    const tiltRate=Math.min(1,Math.abs(s.tilt-beforeTilt)/(11*dt));
    s.pumpFlow=Math.min(1,raise+.55*tiltRate);
    s.returnFlow=Math.max(0,-liftRate);
    s.hydraulicMotion=Math.min(1,Math.abs(liftRate)+tiltRate);
    const weightFraction=WorksClamp((s.held?.c.kg||0)/1000,0,1);
    const demand=WorksClamp(s.accelerator*(.62+.09*weightFraction)+raise*(.28+.68*weightFraction)+.12*tiltRate,0,1);
    s.engineLoad+=(demand-s.engineLoad)*(1-Math.exp(-dt*5));
    const targetRpm=790+1650*demand;
    s.engineRpm+=(targetRpm-s.engineRpm)*(1-Math.exp(-dt*(targetRpm>s.engineRpm?3.3:1.65)));
  }
  function inspect(){return R.inspect(stage,cargo,stats,s.phase,s.sent);}
  function submit(){
    const result=inspect();
    if(s.held){result.ok=false;result.errors.unshift(s.held.c.id+' を支持面に降ろしてください');result.ids.push(s.held.c.id);}
    if(s.phase==='out'&&s.storage){
      result.warnings.push(...s.storage.warnings);result.ids.push(...s.storage.ids);
      result.rows[1].score=s.storage.rows[1].score;result.rows[2].score=s.storage.rows[2].score;
      result.util=s.storage.util;result.volumeUse=s.storage.volumeUse;result.score=result.rows.reduce((n,r)=>n+r.score,0);
    }
    s.mark=result.ids;
    if(result.ok&&stage.mode==='B'&&s.phase==='store'){
      s.storage=result;s.phase='out';s.cargoEvent=null;s.notice='出庫指示　'+stage.order.join(' → ');result.next=true;
    }
    return result;
  }
  function repair(){
    const damaged=cargo.filter(c=>c!==s.held?.c&&R.inside(c,stage.staging)&&c.damage>0);
    for(const c of damaged){c.damage=0;c.repairs++;stats.repairs++;}
    if(damaged.length)s.cargoEvent=null;
    return damaged.length;
  }
  return {s,cargo,stage,layout,tick,submit,inspect,repair,probe,forkGuide,floorLift,loadClearance};
};
function WorksClamp(n,min,max){return Math.max(min,Math.min(max,n));}
