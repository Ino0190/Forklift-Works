window.WorksCargo=(()=>{
  const T=THREE, textures=new Map();
  const palletHeight=.166;
  function textured(base,kind){
    const key=kind+base;if(textures.has(key))return textures.get(key);
    const c=document.createElement('canvas');c.width=128;c.height=64;
    const ctx=c.getContext('2d');ctx.fillStyle=base;ctx.fillRect(0,0,128,64);
    let seed=19;
    const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    ctx.strokeStyle=kind==='wood'?'#4e361d2e':'#55402817';
    for(let i=0;i<(kind==='wood'?28:130);i++){
      const x=rnd()*128,y=rnd()*64;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(kind==='wood'?50:3)*rnd(),y+rnd()*1.7);ctx.stroke();
    }
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshStandardMaterial({map,roughness:.92});textures.set(key,mat);return mat;
  }
  function buildPallet(w,d,part){
    for(const x of [-w*.43,0,w*.43]){
      part('下板',x,.017,0,.11,.034,d,'#a78762','wood');
      for(const z of [-d*.42,0,d*.42])part('桁',x,.084,z,.108,.10,.13,'#95734f','wood');
    }
    for(let j=0;j<6;j++)part('上板',0,palletHeight-.016,(j-2.5)*d/6,w,.032,d*.139,'#bd9c71','wood');
  }
  function create(stage,def,world){
    const k=WorksData.kinds[def.kind],c={...k,...def,h:(def.h??k.h)+palletHeight,angle:0,y:0,damage:0,repairs:0,handled:false,rock:0,pushX:0,pushZ:0,parts:[]};
    const g=c.g=new T.Group();world.scene.add(g);
    function part(name,x,y,z,w,h,d,color,finish){
      const mesh=world.box(g,x,y,z,w,h,d,color);if(finish)mesh.material=textured(color,finish);
      const local=new YardOBB(new T.Vector3(x,y,z),new T.Vector3(w/2-.00018,h/2-.00018,d/2-.00018));
      c.parts.push({name,local,world:new YardOBB()});return mesh;
    }
    const w=c.w,d=c.d,h=c.h-palletHeight;
    buildPallet(w,d,part);
    const payload=part(c.name,0,palletHeight+h/2,0,w-.045,h,d-.045,c.color,c.kind==='carton'?'paper':c.kind==='crate'||c.kind==='pallet'?'wood':null);
    const trim=(x,y,z,sw,sh,sd,color)=>world.box(g,x,y,z,sw,sh,sd,color);
    if(c.kind==='carton'){
      trim(0,c.h+.002,0,.075,.005,d-.035,'#d9bb8e');
      for(const side of [-1,1])trim(0,palletHeight+h/2,side*(d/2-.02),.075,h,.008,'#c6a273');
      for(const side of [-1,1])trim(side*(w/2-.045),.23,-d/2+.021,.027,.070,.008,'#d6b78d');
    }else if(c.kind==='pallet'){
      g.remove(payload);
      for(let j=0;j<3;j++){
        const y=palletHeight+h*j/3,step=h/3;
        for(const x of [-.39,0,.39])trim(x,y+step*.27,0,.11,step*.54,d-.05,'#9b7958');
        for(let i=0;i<5;i++)trim(0,y+step*.75,(i-2)*d/5,w-.04,step*.50,d*.15,'#bd9e77');
      }
    }else if(c.kind==='crate'){
      for(const side of [-1,1])for(let j=0;j<3;j++)trim(0,.20+j*(h-.07)/2,side*(d/2-.015),w-.025,.045,.023,'#c09b71');
    }else if(c.kind==='bin'){
      for(let j=0;j<4;j++)trim(0,.22+j*h*.24,0,w-.016,.03,d-.016,'#74999b');
    }else{
      trim(0,.196,0,w-.018,.055,d-.018,'#4b555a');
      trim(0,c.h-.024,0,w-.018,.043,d-.018,'#91a09e');
      for(const side of [-1,1])for(let j=0;j<5;j++)trim(side*(w/2-.018),.4+j*.069,0,.016,.023,d*.58,'#39454e');
    }
    for(const side of [-1,1])world.sign(g,c.icon+' '+c.id,.65,.24,0,palletHeight+h*.62,side*(d/2+.003),'#f6edd7','#233c40',side<0?Math.PI:0);
    world.sign(g,c.id,.66,.25,0,c.h+.009,0,'#f4e7ca','#233c40',Math.PI,true);
    world.instance(g);
    c.bounds=new YardOBB(new T.Vector3(0,c.h/2,0),new T.Vector3(w/2-.00025,c.h/2-.00025,d/2-.00025));
    return c;
  }
  function remove(c,scene){scene.remove(c.g);c.g.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.geometry?.type==='PlaneGeometry')m.geometry.dispose();});}
  return {buildPallet,palletHeight,create,remove};
})();
