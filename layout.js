window.WorksLayout=function(stage){
  const a=stage.area,near=a.z-a.d/2,end=a.z+a.d/2,solids=[];
  function wall(name,x,z,w,d,bottom,top,color){
    solids.push({name,x,z,w,d,bottom,top,color});
  }
  const left=a.x-a.w/2,right=a.x+a.w/2;
  if(stage.mode==='A'){
    wall('荷台左端',left-.07,a.z,.14,a.d,-.25,1.00,'#537b79');
    wall('荷台右端',right+.07,a.z,.14,a.d,-.25,1.00,'#537b79');
    wall('荷台前壁',a.x,end+.065,a.w+.28,.13,-.25,1.40,'#4d7776');
    for(const side of [-1,1]){
      const outer=side*8.52,inner=side<0?left-.14:right+.14;
      wall('ドック端',.5*(outer+inner),near+.08,Math.abs(outer-inner),.16,-.26,.34,'#c79445');
    }
  }else{
    wall('保管区画の奥壁',a.x,end+.10,a.w+.32,.20,0,.85,'#849a93');
    for(const x of [left-.08,right+.08])wall('保管区画の側壁',x,a.z,.16,a.d,0,.66,'#849a93');
    for(const bay of stage.bays.filter(b=>b.y>0))
      wall('低層棚',bay.x,bay.z,bay.w,bay.d,0,bay.y,'#987754');
  }
  return {solids,near,end};
};
