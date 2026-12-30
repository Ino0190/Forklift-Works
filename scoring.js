// すべての判定は現在の荷物の位置・向き・支持高さを読む。平面形状は向きを持つ矩形。
window.WorksRules = (() => {
  const clamp = (x,lo,hi)=>Math.max(lo,Math.min(hi,x));
  function extent(c) {
    const co=Math.abs(Math.cos(c.angle||0)), si=Math.abs(Math.sin(c.angle||0));
    return {x:(co*c.w+si*c.d)/2,z:(si*c.w+co*c.d)/2};
  }
  function inside(c,area,tolerance=.008) {
    const e=extent(c);
    return Math.abs(c.x-area.x)+e.x<=area.w/2+tolerance && Math.abs(c.z-area.z)+e.z<=area.d/2+tolerance;
  }
  function overlap(a,b,padding=0) {
    const dx=b.x-a.x,dz=b.z-a.z, aa=a.angle||0, ba=b.angle||0;
    const co=Math.abs(Math.cos(aa-ba)),si=Math.abs(Math.sin(aa-ba));
    for(const [angle,w,d,ow,od] of [[aa,a.w,a.d,b.w,b.d],[ba,b.w,b.d,a.w,a.d]]){
      const c=Math.cos(angle),s=Math.sin(angle);
      if(Math.abs(dx*c-dz*s)>=(w+ow*co+od*si)/2+padding ||
         Math.abs(dx*s+dz*c)>=(d+ow*si+od*co)/2+padding)return false;
    }
    return true;
  }
  function onTop(upper,lower) {
    return upper!==lower && Math.abs(upper.y-lower.y-lower.h)<.016 && overlap(upper,lower,-.025);
  }
  function supports(upper,lower) {
    const co=Math.cos(lower.angle),si=Math.sin(lower.angle),dx=upper.x-lower.x,dz=upper.z-lower.z;
    const local={...upper,x:dx*co-dz*si,z:dx*si+dz*co,angle:upper.angle-lower.angle};
    return inside(local,{x:0,z:0,w:lower.w,d:lower.d},.038);
  }
  function bayOf(stage,c){return (stage.bays||[]).find(b=>inside(c,b));}
  function stored(stage,c){
    if(stage.mode==='A')return inside(c,stage.area);
    const b=bayOf(stage,c);return !!b && c.y>=b.y-.01 && (c.dest==='自由'||b.type===c.dest);
  }

  function nextOutbound(stage,sent){return stage.order.find(id=>!sent.includes(id));}
  function condition(c){
    if(c.damage>=1)return '重大な破損';
    if(c.damage>0)return '傷あり';
    return c.repairs?'補修済み':'無傷';
  }
  function intersectsLoad(a,b){
    return a!==b && a.y<b.y+b.h-.025 && b.y<a.y+a.h-.025 && overlap(a,b,-.018);
  }
  function supportIssue(stage,loads,c){
    const base=loads.find(o=>onTop(c,o));
    if(!base)return c.y>(bayOf(stage,c)?.y||0)+.02?'支持面に降ろしてください':'';
    const seen=new Set();
    function totalAbove(lower){
      seen.add(lower);let sum=0;
      for(const o of loads)if(!seen.has(o)&&onTop(o,lower))sum+=o.kg+totalAbove(o);
      return sum;
    }
    return !base.top||totalAbove(base)>base.limit||!supports(c,base)?'下の荷物の耐荷重・積み重ね条件を確認してください':'';
  }
  function bayWeight(b,storedLoads){return storedLoads.reduce((kg,c)=>kg+(inside(c,b)?c.kg:0),0);}
  const tooHigh=(s,c)=>c.y+c.h>(s.height||2.6)+.012;
  const inAisle=(stage,c)=>stage.aisle&&overlap(c,stage.aisle,-.015);
  // Judge a particular load where it is now. Route and vehicle-wide balance
  // are evaluated across the full manifest at submission.
  function cargoPosition(stage,loads,s,c){
    const status=(kind,label,detail='')=>({kind,label,detail});
    if(s.held?.c===c)return status('moving','運搬中');
    if(s.phase==='out'){
      const inExit=inside(c,stage.exit),next=nextOutbound(stage,s.sent);
      if(s.sent.includes(c.id))return inExit?status('ok','出庫済み','出庫枠'):status('issue','出庫枠の外','出庫枠へ戻してください');
      if(inExit){
        if(!stage.order.includes(c.id))return status('issue','出庫対象外','保管枠へ戻してください');
        return c.id===next?status('issue','出庫未受付','持ち上げて出庫枠に置き直してください'):status('issue','出庫順が違います','次は '+next);
      }
    }
    if(inAisle(stage,c))return status('issue','通路を占有','保管枠か仮置き区画へ移してください');
    if(inside(c,stage.staging))return status('waiting','仮置き中','仮置き区画');
    if(!stored(stage,c)){
      if(!c.handled && !overlap(c,stage.area))return status('waiting','未搬送');
      return status('issue','指定位置の外',stage.mode==='A'?'荷物全体を荷台の内側へ':c.dest==='自由'?'荷物全体を保管枠の内側へ':c.dest+'の保管枠へ移してください');
    }
    if(tooHigh(stage,c))return status('issue','高さ超過','積載高さを超えています');
    const reason=supportIssue(stage,loads,c);if(reason)return status('issue','積み直し',reason);
    const other=loads.find(o=>intersectsLoad(c,o));
    if(other)return status('issue','荷物の重なり',other.id+' と離してください');
    const bay=bayOf(stage,c);
    if(bay&&bayWeight(bay,loads.filter(o=>o!==s.held?.c && stored(stage,o)))>bay.limit)
      return status('issue','区画の重量超過','この区画の上限は '+bay.limit+' kg');
    return stage.mode==='A'?status('ok','積載済み','トラック荷台'):status('ok','収納済み',bay.type==='棚'?'低層棚':'床の保管枠');
  }

  // Candidate footprints are hints. Submission still evaluates the player's actual layout.
  function placement(stage,loads,s){
    const outbound=s.phase==='out',next=nextOutbound(stage,s.sent);
    const incoming=loads.find(c=>!stored(stage,c));
    const c=s.held?.c || (outbound?loads.find(o=>o.id===next):
      stage.mode==='B'?loads[s.accepted]||incoming:s.nearest&&!stored(stage,s.nearest)?s.nearest:incoming);
    if(!c)return null;
    const exit=outbound && c.id===next;
    const zones=exit?[stage.exit]:stage.mode==='A'?[stage.area]:stage.bays.filter(b=>c.dest==='自由'||b.type===c.dest);
    const name=exit?'出庫枠':stage.mode==='A'?'トラック荷台':c.dest==='自由'?'保管枠':c.dest==='棚'?'低層棚':'床の保管枠';
    const label=outbound&&!exit?'保管枠へ戻す':name;
    const other=loads.filter(o=>o!==c);
    const fits=(probe,zone)=>inside(probe,zone) && !other.some(o=>o.y<probe.y+c.h-.018 && o.y+o.h>probe.y+.018 && overlap(probe,o,.015))
      && (!zone.limit||c.kg+other.filter(o=>inside(o,zone)).reduce((n,o)=>n+o.kg,0)<=zone.limit);
    const candidates=exit?[-1,1].flatMap(row=>[-1,1].map(col=>({x:stage.exit.x+col*.82,z:stage.exit.z-row*.98}))):
      [...(stage.example||[])].sort((a,b)=>Number(b.id===c.id)-Number(a.id===c.id));
    for(const zone of zones){
      for(const z of [.75,.5,.25])for(const x of [.25,.5,.75])candidates.push({x:zone.x+(x-.5)*zone.w,z:zone.z+(z-.5)*zone.d});
    }
    const overZone=s.held?.c===c && zones.some(zone=>fits({...c,y:zone.y||0},zone));
    const point=(spot,zone)=>({c,label,overZone,x:spot.x,z:spot.z,y:zone.y||0,w:c.w,d:c.d,angle:spot.angle||0,exact:true});
    for(const spot of candidates){
      for(const zone of zones){
        if(fits({...spot,w:c.w,d:c.d,y:zone.y||0},zone))return point(spot,zone);
      }
    }
    if(overZone)return point(c,zones.find(zone=>fits({...c,y:zone.y||0},zone)));
    const zone=zones[0];return zone?{...zone,y:zone.y||0,c,label,angle:0,exact:false}:null;
  }

  // A clearance grid for extracting the entire pallet through the rear opening. Its footprint
  // keeps its placed orientation. The starting point is a grid node, avoiding nearest-cell snaps.
  function accessible(target,others,area) {
    if(others.some(c=>onTop(c,target)))return false;
    const x0=target.x,z0=target.z, step=.22,e=extent(target);
    const left=area.x-area.w/2,right=area.x+area.w/2,back=area.z+area.d/2,door=area.z-area.d/2;
    const obstacles=others.filter(c=>c!==target && c.y<target.y+target.h-.018 && c.y+c.h>target.y+.018);
    const probe={...target}; const seen=new Set(['0/0']),queue=[[0,0]];
    function clear(x,z){
      if(x-e.x<left-.012||x+e.x>right+.012||z+e.z>back+.012)return false;
      probe.x=x;probe.z=z;return !obstacles.some(o=>overlap(probe,o,.035));
    }
    if(!clear(x0,z0))return false;
    for(let k=0;k<queue.length;k++){
      const [ix,iz]=queue[k],x=x0+ix*step,z=z0+iz*step;
      if(z+e.z<door)return true;
      for(const [dx,dz] of [[0,-1],[-1,0],[1,0],[0,1]]){
        const nx=ix+dx,nz=iz+dz,key=nx+'/'+nz;if(seen.has(key))continue;seen.add(key);
        if(clear(x+dx*step,z+dz*step)&&clear(x+dx*step/2,z+dz*step/2))queue.push([nx,nz]);
      }
    }
    return false;
  }
  function inspect(stage,loads,stats,phase='store',sent=[]) {
    const errors=[],warnings=[],ids=new Set(),area=stage.area;
    const issue=(list,c,msg)=>{if(c)ids.add(c.id);list.push((c?c.id+'　':'')+msg);};
    const manifest=new Set(stage.loads.map(c=>c.id));
    const outgoing=stage.mode==='B' && phase==='out';
    for(const id of manifest)if(!loads.some(c=>c.id===id))errors.push(id+' が見つかりません');
    const remaining=loads.filter(c=>!outgoing||!sent.includes(c.id));
    for(const c of loads){
      if(!manifest.has(c.id)||loads.filter(o=>o.id===c.id).length!==1)issue(errors,c,'指示書とIDが一致しません');
      const expected=stage.loads.find(item=>item.id===c.id);
      if(expected&&expected.dest!==c.dest)issue(errors,c,'指示書の配送先・保管先と異なります');
      if(c.damage>=1)issue(errors,c,'重大な破損。仮置き区画で補修してください');
      if(outgoing&&sent.includes(c.id)){
        if(!inside(c,stage.exit))issue(errors,c,'出庫区画へ戻してください');
        continue;
      }
      if(!stored(stage,c))issue(errors,c,stage.mode==='A'?'荷台の線の内側に全体を収めてください':c.dest+'の保管枠に全体を収めてください');
      else if(tooHigh(stage,c))issue(errors,c,'積載高さを超えています');
      const problem=supportIssue(stage,loads,c);if(problem)issue(errors,c,problem);
    }
    for(let i=0;i<loads.length;i++)for(const b of loads.slice(i+1)){
      const a=loads[i];if(intersectsLoad(a,b))issue(errors,a,b.id+' と重なっています');
    }
    const storedLoads=remaining.filter(c=>stored(stage,c));
    const goal=stage.order,blocked=new Set();
    let pool=storedLoads.slice(),corridorBlocked=false;
    if(stage.mode==='A'){
      for(const dest of goal){
        let batch;
        do{
          batch=pool.filter(c=>c.dest===dest&&accessible(c,pool,area));pool=pool.filter(c=>!batch.includes(c));
        }while(batch.length);
        const stuck=pool.filter(c=>c.dest===dest);
        stuck.forEach(c=>{blocked.add(c.id);issue(warnings,c,'配送 '+dest+' の時に後方扉まで通れません。手前か別の列へ');});
        pool=pool.filter(c=>!stuck.includes(c));
      }
    }else{
      // Include misplaced cargo in the aisle when evaluating prospective outbound access.
      const shelves=stage.bays.filter(b=>b.y>0).map(b=>({...b,h:b.y,y:0,angle:0}));
      pool=[...remaining.filter(c=>overlap(c,area)),...shelves];
      if(stage.aisle){
        const a=stage.aisle,cart={x:a.x,z:a.z+a.d/2-.60,w:1.10,d:1.10,y:0,h:1.25,angle:0};
        corridorBlocked=!accessible(cart,pool,area);
        if(corridorBlocked)errors.push('中央通路の奥から入口まで通れません。仮置き場を使って通路を開けてください');
        for(const c of remaining)if(inAisle(stage,c))issue(errors,c,'通路を占有しています');
      }
      for(const id of goal.filter(id=>!sent.includes(id))){
        const c=pool.find(o=>o.id===id);if(!c)continue;
        if(!accessible(c,pool,area)){blocked.add(c.id);issue(warnings,c,'出庫口への経路を確保してください');}
        pool=pool.filter(o=>o!==c);
      }
      for(const b of stage.bays){
        if(bayWeight(b,storedLoads)>b.limit)issue(errors,null,b.type+'区画の重量上限は '+b.limit+' kg です');
      }
      if(outgoing && (sent.length!==goal.length||sent.some((v,i)=>v!==goal[i])))errors.push('出庫予約を順番に完了してください');
    }
    const kg=storedLoads.reduce((s,c)=>s+c.kg,0);
    if(kg>stage.capacity)errors.push('積載上限 '+stage.capacity+' kg を超えています');
    const quality=clamp(1-stats.hits*.035-loads.reduce((s,c)=>s+c.damage,0)*.18-stats.repairs*.12,0,1);
    const time=clamp(1-Math.max(0,stats.time-stage.budget)/stage.budget*.45-Math.max(0,stats.distance-loads.length*23)/300,0,1);
    const completion=stage.mode==='A'?storedLoads.length/manifest.size:(storedLoads.length+sent.length)/manifest.size;
    const points=(label,value,max)=>({label,score:Math.round(clamp(value,0,1)*max),max});
    const route=corridorBlocked?0:Math.max(0,1-blocked.size/(stage.mode==='A'?manifest.size:goal.length));
    let rows,util=0,volumeUse=0;
    if(stage.mode==='A'){
      const moment=(axis)=>storedLoads.reduce((s,c)=>{
        const [cx,,cz]=c.cog,a=c.angle;
        return s+c.kg*(c[axis]-area[axis]+(axis==='x'?cx*Math.cos(a)+cz*Math.sin(a):cz*Math.cos(a)-cx*Math.sin(a)));
      },0)/Math.max(1,kg);
      const bias=Math.max(Math.abs(moment('x'))/(area.w/2),Math.abs(moment('z'))/(area.d/2));
      if(bias>.26)warnings.push('荷重が片寄っています。重い荷物を反対側へ移してください');
      rows=[points('指示と数量',completion,30),points('配送経路',route,25),points('重量配分・安定',1-Math.max(0,bias-.13)*1.7-stats.instability*.012,20),points('作業品質',quality,15),points('時間と走行距離',time,10)];
    }else{
      const available=stage.bays.reduce((s,b)=>s+b.w*b.d,0);
      util=storedLoads.filter(c=>!storedLoads.some(o=>onTop(c,o))).reduce((s,c)=>s+c.w*c.d,0)/available;
      // Reward consolidation and contiguous free space in usable bays. Aisles never add stored area.
      const reserved=stage.bays.reduce((sum,b)=>{
        const here=storedLoads.filter(c=>inside(c,b));if(!here.length)return sum;
        const xs=here.map(c=>[c.x-extent(c).x,c.x+extent(c).x]),zs=here.map(c=>[c.z-extent(c).z,c.z+extent(c).z]);
        return sum+(Math.max(...xs.map(x=>x[1]))-Math.min(...xs.map(x=>x[0])))*(Math.max(...zs.map(z=>z[1]))-Math.min(...zs.map(z=>z[0])));
      },0);
      const volume=storedLoads.reduce((s,c)=>s+c.w*c.d*c.h,0);
      volumeUse=volume/stage.bays.reduce((sum,b)=>sum+b.w*b.d*(stage.height-b.y),0);
      const compact=volume?clamp(volume/(Math.max(.1,reserved)*.85),0,1):0;
      rows=[points('入出庫指示',completion,30),points('出庫経路',route,25),points('保管枠の利用',(compact*.75+Math.min(1,volumeUse*6)*.25)*completion,20),points('積み直しと走行',time-Math.max(0,stats.picks-manifest.size-sent.length)*.055,15),points('作業品質',quality,10)];
    }
    return {ok:!errors.length,errors,warnings,ids:[...ids],rows,score:rows.reduce((a,r)=>a+r.score,0),util,volumeUse,kg};
  }
  return {extent,inside,overlap,onTop,supports,bayOf,stored,placement,accessible,inspect,cargoPosition,condition,nextOutbound};
})();
