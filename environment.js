window.WorksWorld = function(canvas){
    const T = THREE;
    const renderer = new T.WebGLRenderer({canvas, antialias:true, powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace;
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(44,1,.035,90);
    scene.background = new T.Color(0xcad5d2);
    scene.fog = new T.FogExp2(0xcbd5d3,.018);
    scene.add(new T.HemisphereLight(0xfff7e7,0xaab9ae,1.95));
    const sun = new T.DirectionalLight(0xffedcd,2.2);
    sun.position.set(-10,19,8); sun.castShadow=true;
    Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,far:50});
    sun.shadow.mapSize.set(1024,1024); sun.shadow.normalBias=.014; sun.shadow.bias=-.00013;
    scene.add(sun);

    const materialCache=new Map(), cube=new T.BoxGeometry(1,1,1);
    function material(color) {
      if(!materialCache.has(color)) materialCache.set(color,new T.MeshStandardMaterial({color,roughness:.77}));
      return materialCache.get(color);
    }
    function box(parent,x,y,z,w,h,d,color,shadow=true) {
      const m=new T.Mesh(cube,material(color)); m.scale.set(w,h,d); m.position.set(x,y,z);
      m.castShadow=shadow; m.receiveShadow=true; parent.add(m); return m;
    }
    const signs=new Map();
    function sign(parent,text,w,h,x,y,z,bg,fg,rotation=0,horizontal=false) {
      const key=[text,bg,fg,w/h].join('|');
      if(!signs.has(key)){
        const c=document.createElement('canvas'); c.width=256; c.height=Math.ceil(256*h/w);
        const g=c.getContext('2d'); if(bg){g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);}
        g.font='bold '+Math.floor(c.height*.7)+'px Helvetica, sans-serif'; g.textAlign='center'; g.textBaseline='middle';
        g.fillStyle=fg; g.fillText(text,c.width/2,c.height*.52,c.width*.91);
        const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
        signs.set(key,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:!bg,depthWrite:!!bg}));
      }
      const m=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key));
      m.position.set(x,y,z);m.rotation.order='YXZ';m.rotation.y=rotation;m.rotation.x=horizontal?-Math.PI/2:0;parent.add(m);return m;
    }
    const room=new T.Group();scene.add(room);
    const ceiling=new T.Group();scene.add(ceiling);
    const rackBlue=0x415856,rail=0xc57b44, paper=0xc5a880, darkWood=0x947a58;
    const floor=box(room,0,-.105,0,27,.2,34,0xacb1a8,false);
    const tile=document.createElement('canvas'); tile.width=tile.height=256;
    const ctx=tile.getContext('2d'),pixels=ctx.createImageData(256,256);
    let seed=7319;
    for(let i=0;i<pixels.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const x=(i/4)%256,y=Math.floor(i/1024);
      const grey=202+(seed>>>27)+3*Math.cos(x*Math.PI/64)*Math.sin(y*Math.PI/128);
      pixels.data.set([grey,grey,grey,255],i);
    }
    ctx.putImageData(pixels,0,0);
    const concrete=new T.CanvasTexture(tile);concrete.wrapS=concrete.wrapT=T.RepeatWrapping;
    concrete.repeat.set(18,24);concrete.colorSpace=T.SRGBColorSpace;concrete.anisotropy=8;
    floor.material=floor.material.clone();floor.material.map=concrete;
    const floorMarks=new T.Group();room.add(floorMarks);
    for(let z=-16;z<=16;z+=4) box(floorMarks,0,.001,z,26,.005,.019,0x868e85,false);
    for(let x=-12;x<=12;x+=4) box(floorMarks,x,.001,0,.016,.005,33,0x90988e,false);
    for(const x of [-7.45,7.45]){
      box(floorMarks,x,.008,0,.07,.006,29,0xe1b761,false);
      for(let z=-13;z<=13;z+=2) box(floorMarks,x-Math.sign(x)*.22,.009,z,.085,.006,.85,0xe8e2c8,false);
    }
    for(const z of [-15.5,15.5]){
      box(room,0,3.2,z,26,6.4,.15,0xb2c0b9,false);
      for(let x=-12;x<=12;x+=2){
        box(room,x,4.5,z-Math.sign(z)*.11,1.88,1.45,.03,0xd7e5df,false);
        box(room,x,5.9,z-Math.sign(z)*.15,.12,1.9,.12,rackBlue);
      }
    }
    for(const x of [-12.8,12.8]) {
      box(room,x,3.5,0,.12,7,31,0xb7c4bd,false);
      for(let z=-14;z<=14;z+=4) box(room,x-Math.sign(x)*.12,3.4,z,.15,6.8,.2,rackBlue);
    }
    for(let z=-12;z<=14;z+=6){
      box(ceiling,0,6.7,z,26,.25,.16,rackBlue);
      for(const x of [-5,5]) box(ceiling,x,6.51,z,2.5,.065,.22,0xfff8d4,false);
    }
    for(const [i,x] of [0,4.45,-4.45].entries()) {
      box(room,x,2.04,15.35,3.82,4.08,.16,0x718c87);
      for(let y=.22;y<4;y+=.25) box(room,x,y,15.25,3.76,.028,.025,0x627c78,false);
      sign(room,'DOCK   0'+(i+1),2.9,.55,x,4.53,15.28,'#315449','#f8f5d9',Math.PI);
    }
    function carton(parent,x,y,z,w,h,d,color) {
      box(parent,x,y+h/2,z,w,h,d,color);
      box(parent,x,y+h+.002,z,.09,.005,d+.002,0xb69567,false);
      box(parent,x,y+h/2,z-d/2-.002,.09,h,.005,0xb69567,false);
    }
    for(const x of [-9.4,9.4]){
      for(let j=0;j<4;j++){
        const z=-10+j*6.0;
        for(const dx of [-.82,.82]) for(const dz of [-2.43,2.43])
          box(room,x+dx,2.15,z+dz,.1,4.3,.11,rackBlue);
        for(const y of [.33,1.97,3.60]){
          box(room,x,y,z,1.74,.12,4.93,rail);
          for(let k=0;k<(j%2?2:3);k++) carton(room,x,y+.06,z-1.58+k*1.53,1.28,.70+((k+j)%3)*.11,1.29,k%2?0xad936e:paper);
        }
      }
    }
    const steelCache=new Map();
    function steel(color){
      if(!steelCache.has(color))steelCache.set(color,new T.MeshStandardMaterial({color,roughness:.45,metalness:.38}));
      return steelCache.get(color);
    }
    function finish(color,kind){
      const key=kind+color;
      if(!steelCache.has(key))steelCache.set(key,new T.MeshStandardMaterial({color,
        roughness:kind==='rubber'?.96:kind==='paint'?.52:.41,metalness:kind==='rubber'?0:kind==='paint'?.20:.48,vertexColors:kind==='worn'}));
      return steelCache.get(key);
    }
    // Instance repeated boxes; combine decoded CAD triangles only within one rigid component.
    function instance(group){
      const batches=new Map();
      for(const m of group.children.slice()){
        if(!m.isMesh||m.geometry!==cube||m===floor)continue;
        const key=m.material.uuid+'/'+m.castShadow;
        if(!batches.has(key))batches.set(key,[]);batches.get(key).push(m);
      }
      for(const list of batches.values()){
        if(list.length<2)continue;
        const batch=new T.InstancedMesh(cube,list[0].material,list.length);
        list.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix);group.remove(m);});
        batch.castShadow=list[0].castShadow;batch.receiveShadow=true;group.add(batch);
      }
    }
    function mergeRigid(group){
      const batches=new Map();
      for(const m of group.children.filter(o=>o.isMesh)){
        if(!batches.has(m.material))batches.set(m.material,[]);batches.get(m.material).push(m);
      }
      for(const [mat,list] of batches){
        if(list.length<2)continue;
        const coords=[],normals=[],colors=[];
        for(const m of list){
          m.updateMatrix();const geo=m.geometry.toNonIndexed();geo.applyMatrix4(m.matrix);
          const v=new T.Vector3(),p=geo.attributes.position,n=geo.attributes.normal;
          for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);coords.push(v.x,v.y,v.z);v.fromBufferAttribute(n,i);normals.push(v.x,v.y,v.z);}
          if(geo.hasAttribute('color'))for(let i=0;i<p.count;i++){v.fromBufferAttribute(geo.attributes.color,i);colors.push(v.x,v.y,v.z);}
          geo.dispose();group.remove(m);m.geometry.dispose();
        }
        const g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(coords,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
        if(colors.length)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
        const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;group.add(m);
      }
    }
    instance(room);instance(ceiling);instance(floorMarks);
    let decor=null;
    function zone(g,b,color,y=.018){
      for(const dir of [-1,1]){
        box(g,b.x+dir*b.w/2,y,b.z,.044,.007,b.d,color,false);
        box(g,b.x,y,b.z+dir*b.d/2,b.w,.007,.044,color,false);
      }
    }
    function setStage(stage,layout){
      if(decor){scene.remove(decor);decor.traverse(m=>{if(m.isInstancedMesh)m.dispose();if(m.isMesh&&m.geometry!==cube)m.geometry.dispose();});}
      decor=new T.Group();scene.add(decor);
      const a=stage.area,yellow='#d7a344',green='#2e736b';
      floor.position.z=stage.mode==='A'?(-17+layout.near)/2:0;
      floor.scale.z=stage.mode==='A'?17+layout.near:34;
      floorMarks.visible=stage.mode==='B';
      if(stage.mode==='A'){
        box(decor,0,-1.34,9,26,.18,16,'#788882');
        box(decor,a.x,-.14,a.z,a.w,.28,a.d,'#9e9178');
        for(let z=layout.near+.14;z<layout.end;z+=.39)box(decor,a.x,.001,z,a.w-.04,.004,.014,'#756d5c',false);
        box(decor,a.x,-.60,a.z,a.w*.54,.50,a.d*.96,'#3e4b4b');
        for(const side of [-1,1])for(const dz of [-.84,.84]){
          const wheel=new T.Mesh(new T.CylinderGeometry(.51,.51,.26,20),material('#303635'));
          wheel.rotation.z=Math.PI/2;wheel.position.set(side*(a.w/2-.18),-.72,a.z+dz);decor.add(wheel);
        }
        box(decor,a.x,.12,layout.end+1.18,a.w*.86,2.12,1.92,'#477874');
        box(decor,a.x,.66,layout.end+1.18,a.w*.88,.69,1.45,'#324d52');
        box(decor,a.x,1.19,layout.end+1.17,a.w*.90,.12,1.95,'#c2c9bb');
        zone(decor,a,yellow);
        sign(decor,'REAR  /  搬入口',2,.40,a.x,.018,layout.near-.42,'#3e5753','#fff1cc',Math.PI,true);
      }else{
        for(const [i,b] of stage.bays.entries()){
          zone(decor,b,b.y?yellow:green,b.y+.013);
          sign(decor,b.type+'  '+b.limit+'kg',1.75,.43,b.x,b.y+.023,b.z+b.d/2-.45,'#48625e','#fff1cc',Math.PI,true);
          for(let z=b.z-b.d/2+1.5;z<b.z+b.d/2;z+=1.75)box(decor,b.x,b.y+.009,z,b.w,.008,.026,'#d1c299',false);
        }
        sign(decor,'通路',.85,.45,0,.018,a.z,'#606f67','#fcecc8',Math.PI,true);
        zone(decor,stage.exit,'#d19933');
        sign(decor,'出庫',1.1,.48,stage.exit.x,.022,stage.exit.z,'#ac7738','#fff4d8',Math.PI,true);
      }
      zone(decor,stage.staging,'#718d9a');
      sign(decor,'仮置き',1.22,.48,stage.staging.x,.023,stage.staging.z,'#536f7b','#f4f3dd',Math.PI,true);
      for(const s of layout.solids)box(decor,s.x,(s.top+s.bottom)/2,s.z,s.w,s.top-s.bottom,s.d,s.color);
      instance(decor);
    }
    return {scene,renderer,camera,sun,ceiling,material,steel,finish,box,sign,instance,mergeRigid,setStage};
};
