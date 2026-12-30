// Each yield supplies the controls for one normal 1/60 s simulation step.
window.WorksAutoDrive=function(sim){
  const {s,stage,cargo}=sim;
  const neutral={drive:0,steer:0,brake:false,raise:0,tilt:0,level:false};
  let activity='',loadID='';
  function* hold(frames,controls={}){
    const input={...neutral,...controls};
    for(let i=0;i<frames;i++)yield input;
  }
  function* lane(z1,x1,cap=1.17){
    // Plan a smooth lateral shift for the front axle, then steer the rear wheels.
    const x0=s.x+YardChassis.frontZ*Math.sin(s.yaw),z0=s.z+YardChassis.frontZ*(Math.cos(s.yaw)-1);
    const dx=x1-x0,dz=z1-z0,dir=Math.sign(dz);
    if(Math.abs(dz)<.01)return;
    const blendDistance=dz*(Math.abs(dx)>.2 ? .84 : .62);
    let stuck=0;
    for(let i=0;i<9000;i++){
      const z=s.z+YardChassis.frontZ*(Math.cos(s.yaw)-1),t=WorksClamp((z-z0)/blendDistance,0,1);
      const blend=t*t*t*(10+t*(-15+6*t));
      const slope=dx*30*t*t*(1-t)*(1-t)/blendDistance;
      const bend=dx*60*t*(1-t)*(1-2*t)/(blendDistance*blendDistance);
      const remaining=(z1-z)*dir,error=x0+dx*blend-s.x-YardChassis.frontZ*Math.sin(s.yaw);
      if(remaining<.016&&Math.abs(s.speed)<.065)break;
      const heading=Math.atan(slope)+Math.atan(error*1.75*dir);
      const curvature=bend/Math.pow(1+slope*slope,1.5)+2.9*(heading-s.yaw)*dir;
      const steering=WorksClamp(-Math.atan(YardChassis.wheelbase*curvature),-.825,.825);
      const go=remaining>.012,previous=s.z;
      const targetSpeed=Math.min(cap,Math.sqrt(4*Math.max(0,remaining-.010)));
      const throttle=WorksClamp((targetSpeed-Math.abs(s.speed))/.20,0,1);
      yield {...neutral,drive:go?dir*throttle:0,steer:steering/.83,brake:!go};
      stuck=Math.abs(previous-s.z)<.000001&&go ? stuck+1 : 0;
      if(stuck>45||i===8999)throw Error('進路が塞がれています');
    }
    yield* hold(10,{brake:true});
    if(Math.abs(s.x-x1)>.18||Math.abs(s.z-z1)>.09)throw Error('荷役位置に合わせられませんでした');
  }
  function* liftTo(height){
    for(let i=0;i<240&&Math.abs(s.lift-height)>.010;i++)yield {...neutral,raise:Math.sign(height-s.lift)};
  }
  function* levelAt(height){
    yield* hold(55,{level:true,brake:true});
    yield* liftTo(height);
  }
  function* transport(){
    yield* hold(55,{tilt:1});
    const height=s.held ? s.lift+(.13-sim.loadClearance())/Math.cos(s.tilt*Math.PI/180) : .12;
    yield* liftTo(height);
    if(s.tilt<5)throw Error('爪を後傾できませんでした');
  }
  function* pick(c){
    const support=c.y,pickZ=c.z;
    loadID=c.id;activity='パレットの正面に合わせる';
    yield* lane(c.z-2.83,c.x);yield* levelAt(c.y);
    activity='爪を差し込む';yield* lane(c.z-1.71,c.x,.37);
    activity='少し持ち上げて後傾';yield* liftTo(support+.17);
    if(s.held?.c!==c)throw Error('パレットを持ち上げられませんでした');
    if(support>.02){
      activity='棚からゆっくり抜く';
      yield* lane(pickZ-3.32,s.x,.34);
    }
    yield* transport();
  }
  function* put(z,x,y){
    const c=s.held.c,reach=s.held.relative.elements[14];
    if(y>.02){
      yield* lane(z-reach-1.70,x,.82);
      activity='停止して置き面の高さに合わせる';yield* levelAt(y+.15);
      activity='ゆっくり差し出す';yield* lane(z-reach,x,.34);
    }else yield* lane(z-reach,x,.86);
    activity='水平に戻して静かに置く';yield* levelAt(y+.12);
    for(let i=0;i<180&&s.held;i++)yield {...neutral,raise:-1,brake:true};
    if(s.held||Math.abs(c.y-y)>.015||Math.abs(c.z-z)>.18||Math.abs(c.x-x)>.16)
      throw Error('指定位置に降ろせませんでした');
  }
  function* withdraw(c){
    activity='爪を抜いて後退';yield* levelAt(c.y);yield* lane(c.z-3.32,s.x,.36);yield* transport();
  }
  function* inbound(onDrop){
    for(const [i,c] of cargo.entries()){
      const srcX=c.x,dest=stage.example[i];
      yield* pick(c);
      activity=stage.mode==='A'?'荷台へ運搬':dest.y?'棚へ運搬':'床の保管枠へ運搬';
      yield* lane(-4.11,srcX);yield* lane(2.95,dest.x);
      yield* put(dest.z,dest.x,dest.y||0);
      if(!WorksRules.stored(stage,c))throw Error('荷物が保管枠から出ています');
      onDrop?.(c);yield* withdraw(c);
      if(i+1<cargo.length){
        loadID=cargo[i+1].id;activity='次のパレットへ移動';
        yield* lane(2.95,dest.x);yield* lane(-4.11,srcX);
        yield* lane(-8.86,srcX);yield* lane(-12.70,cargo[i+1].x);
      }
    }
  }
  function* outbound(onDrop){
    for(const [i,id] of stage.order.entries()){
      const c=cargo.find(item=>item.id===id),srcX=c.x;
      loadID=id;activity='出庫する荷物へ移動';
      if(i===0){yield* lane(2.90,s.x);yield* lane(-6.35,srcX);}
      else{yield* lane(-12.58,srcX);yield* lane(-8.78,srcX);}
      yield* pick(c);
      const x=stage.exit.x+(i===1?.82:-.82),z=stage.exit.z+(i===2?-.98:.91);
      activity='出庫枠へ運搬';yield* lane(2.80,srcX);yield* lane(-9.10,x);
      yield* put(z,x,0);
      if(s.sent[i]!==id)throw Error('出庫を確認できませんでした');
      onDrop?.(c);yield* withdraw(c);
    }
  }
  function* mission(){
    yield* inbound();
    let result=sim.submit();
    if(result.next){yield* outbound();result=sim.submit();}
    if(!result.ok)throw Error(result.errors.join(' ／ '));
    loadID='';activity='作業完了　'+result.score+'点';
    yield* hold(180,{brake:true});
    return result;
  }
  return {mission,hold,lane,levelAt,transport,pick,put,withdraw,inbound,outbound,
    get activity(){return [loadID,activity].filter(Boolean).join('　');}};
};
