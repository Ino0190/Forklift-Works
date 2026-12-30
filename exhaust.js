// Reuse a small pool of soft exhaust puffs. Emitted gas stays in world space.
window.WorksExhaust=function(scene,rig){
  const T=THREE,n=32,rgba=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),r=Math.hypot((x+.5)/n*2-1,(y+.5)/n*2-1);
    rgba.set([255,255,255,Math.round(255*Math.max(0,1-r*r)**3)],i);
  }
  const texture=new T.DataTexture(rgba,n,n);texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  const pool=Array.from({length:16},()=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:texture,color:0x686c69,transparent:true,depthWrite:false}));
    sprite.visible=false;scene.add(sprite);return {sprite,velocity:new T.Vector3(),age:2,load:0};
  });
  const origin=new T.Vector3(...rig.outlet.position),axis=new T.Vector3(...rig.outlet.direction);
  let lastState=null,lastTime=0,budget=0,next=0;
  return function update(s,playing,reduced){
    if(lastState!==s||!playing||reduced){
      for(const p of pool){p.age=2;p.sprite.visible=false;}
      budget=0;lastTime=s.stats.time;lastState=s;
      if(!playing||reduced)return;
    }
    const dt=Math.max(0,s.stats.time-lastTime);lastTime=s.stats.time;if(!dt)return;
    for(const p of pool){
      if(!p.sprite.visible)continue;
      p.age+=dt;const life=p.age/(1.05+.25*p.load);
      if(life>=1){p.sprite.visible=false;continue;}
      p.sprite.position.addScaledVector(p.velocity,dt);p.velocity.y+=.12*dt;
      p.sprite.scale.setScalar(.042+life*.20);
      p.sprite.material.opacity=(.038+.12*p.load)*(1-life)**1.45;
    }
    budget+=dt*(3.6+s.engineLoad*6.4);
    if(budget<1)return;
    budget%=1;const p=pool[next++%pool.length],m=p.sprite;
    rig.truck.updateWorldMatrix(true,false);m.position.copy(origin).applyMatrix4(rig.truck.matrixWorld);
    p.velocity.copy(axis).transformDirection(rig.truck.matrixWorld).multiplyScalar(.30+.33*s.engineLoad);
    p.velocity.x+=.025*Math.sin(next*2.4);p.load=s.engineLoad;p.age=0;
    m.scale.setScalar(.042);m.material.opacity=.038+.12*p.load;m.visible=true;
  };
};
