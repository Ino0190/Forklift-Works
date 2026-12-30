const YardChassis={frontZ:.470,rearZ:-1.180,wheelbase:1.65,frontHalf:.469,rearHalf:.472,pivotY:.340,pivotZ:.853,stern:-1.625};
window.WorksVehicle=function(world){
  const T=THREE,{scene,renderer,camera,material,steel}=world;
    const truck=new T.Group(), carriage=new T.Group(),pedals=[];
    const mast=new T.Group(),mastFrame=new T.Group(),forkBoxes=[],mirrors=[];
    let outlet,tineStart,tineEnd,tineTop,tineBottom,tineHalf,guardTop=0;
    const tineCenters=[], outerBounds=new T.Box3(),innerBounds=new T.Box3(),cabBounds=new T.Box3();
    const C=YardChassis;
    mast.position.set(0,C.pivotY,C.pivotZ);mastFrame.position.copy(mast.position).negate();
    scene.add(truck);truck.add(mast);mast.add(mastFrame);mastFrame.add(carriage);
    const fixed=new T.Group(),inner=new T.Group();truck.add(fixed);mastFrame.add(inner);
    // Meshes are authored in vehicle coordinates. Axial spans pivot at their real endpoints.
    function span(parent,y){
      const g=new T.Group();g.position.y=y;parent.add(g);return g;
    }
    const fixedLeg=span(mastFrame,.893),travelLeg=span(carriage,.520),liftRod=span(mastFrame,1.321);
    const tiltCylinder=new T.Group(),tiltRod=new T.Group();
    tiltCylinder.position.set(0,.607,.288);truck.add(tiltCylinder);tiltCylinder.add(tiltRod);
    const pins=[];
    function axlePins(bounds,color){
      const radius=.053,pitch=.026,arc=Math.PI*radius,total=(1.884-.893)+arc+(1.884-.520);
      const g=new T.CylinderGeometry(.0045,.0045,.026,8).rotateZ(Math.PI/2);
      const m=new T.InstancedMesh(g,steel(color),Math.floor(total/pitch)+1);
      m.castShadow=true;m.frustumCulled=false;mastFrame.add(m);
      pins.push({m,x:(bounds.min.x+bounds.max.x)/2,pitch,arc,radius});
    }
    let previousLift=NaN;
    const pinMatrix=new T.Matrix4();
    function reeve(lift){
      const crown=1.884+lift*.5,left=crown-.893;
      for(const {m,x,pitch,arc,radius} of pins){
        for(let i=0;i<m.count;i++){
          const d=i*pitch;let y,z;
          if(d<left){y=.893+d;z=.912-radius;}
          else if(d<left+arc){const a=(d-left)/radius;y=crown+radius*Math.sin(a);z=.912-radius*Math.cos(a);}
          else{y=crown-(d-left-arc);z=.912+radius;}
          m.setMatrixAt(i,pinMatrix.makeTranslation(x,y,z));
        }
        m.instanceMatrix.needsUpdate=true;
      }
    }
    const wheelControl=new T.Group();wheelControl.position.set(0,1.362,.272);truck.add(wheelControl);
    const wheels=new Map();
    const levers={},workLights=[];
    const frontLens=new T.MeshStandardMaterial({color:0xcfdbd9,emissive:0xfff2cf,emissiveIntensity:0,roughness:.26});
    const redLens=new T.MeshStandardMaterial({color:0x94291f,emissive:0xff2010,emissiveIntensity:0,roughness:.38});
    const whiteLens=new T.MeshStandardMaterial({color:0xacb6b7,emissive:0xfffcf4,emissiveIntensity:0,roughness:.38});
    function decode(encoded,Type) {
      const bytes=Uint8Array.from(atob(encoded),s=>s.charCodeAt(0));return new Type(bytes.buffer);
    }
    for(const body of window.YARD_TRUCK) {
      const geom=new T.BufferGeometry(), p=decode(body.p,Int16Array);
      geom.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(p,v=>v/1000),3));
      geom.setAttribute('normal',new T.BufferAttribute(decode(body.n,Int8Array),3,true));
      geom.setIndex(new T.BufferAttribute(decode(body.i,Uint16Array),1));geom.computeBoundingBox();
      if(body.outlet)outlet=body.outlet;
      const name=body.name,b=geom.boundingBox;
      const mesh=new T.Mesh(geom,material(body.color));mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;
      if(body.group==='ヘッドガード・灯火'){
        guardTop=Math.max(guardTop,b.max.y);
        if(/ガード前柱|後柱・|ガード横梁|ガードの天井桟/.test(name))cabBounds.union(b);
        if(name.startsWith('尾灯レンズ'))mesh.material=redLens;
        if(name.startsWith('後退灯レンズ'))mesh.material=whiteLens;
        if(name.startsWith('作業灯レンズ')){
          mesh.material=frontLens;
          const lamp=new T.SpotLight(0xfff2cf,70,13,.45,.48,2);
          b.getCenter(lamp.position);lamp.position.z=b.max.z+.015;
          lamp.target.position.set(lamp.position.x*1.6,.16,5.4);
          lamp.visible=false;truck.add(lamp,lamp.target);workLights.push(lamp);
        }
      }
      if(body.group==='車体・鋳造ウェイト' && ['#e96322','#ed712e'].includes(body.color))mesh.material=world.finish(body.color,'paint');
      if(body.group==='車輪・ホイール' && /タイヤ|トレッド|ショルダー|サイドウォール|溝底/.test(name))mesh.material=world.finish(body.color,'rubber');
      if(body.group==='マスト・固定レール'||body.group==='揚重チェーン・シーブ'||body.group==='フォーク台車・荷受け')mesh.material=steel(body.color);
      if(body.group==='車輪・ホイール') {
        const center=b.getCenter(new T.Vector3()),rear=center.z<0,side=Math.sign(center.x),key=side+'/'+rear;
        if(!wheels.has(key)){
          const axle=new T.Group(),rim=new T.Group(),r=rear?.275:.337;
          axle.position.set(side*(rear?C.rearHalf:C.frontHalf),r,rear?C.rearZ:C.frontZ);axle.add(rim);truck.add(axle);wheels.set(key,{axle,rim,r,rear});
        }
        const w=wheels.get(key);mesh.position.copy(w.axle.position).negate();w.rim.add(mesh);
      } else if(body.group==='運転席・操作装置' && /ハンドル(輪|スポーク)/.test(name)) {
        mesh.position.copy(wheelControl.position).negate();wheelControl.add(mesh);
      } else if(/^(昇降|傾斜)レバー(軸|グリップ)/.test(name)){
        const key=name.startsWith('昇降')?'lift':'tilt';
        if(name.includes('軸')){
          const pivot=new T.Group();pivot.name=key+'-lever';
          b.getCenter(pivot.position);pivot.position.y=b.min.y;truck.add(pivot);
          levers[key]={pivot,grip:new T.Vector3()};
        }
        const lever=levers[key];
        if(name.includes('グリップ'))b.getCenter(lever.grip).sub(lever.pivot.position);
        mesh.position.copy(lever.pivot.position).negate();lever.pivot.add(mesh);
      } else if(body.group==='運転席・操作装置' && name.includes('ペダル')){
        const pivot=new T.Group(),b=geom.boundingBox;
        pivot.position.set((b.min.x+b.max.x)/2,b.max.y,b.min.z);
        pivot.name=pivot.position.x>0?'ブレーキペダル':'アクセルペダル';
        pedals[pivot.position.x>0?0:1]=pivot;
        mesh.position.copy(pivot.position).negate();pivot.add(mesh);truck.add(pivot);
      } else if(body.group==='フォーク台車・荷受け'){
        carriage.add(mesh);
        if(name.startsWith('鍛造フォーク')){
          // One forged L is two contact volumes. Its empty corner is the pallet pocket.
          const blade=b.clone(),shank=b.clone();
          const pos=geom.attributes.position;
          let face=-Infinity,flat=-Infinity;
          for(let i=0;i<pos.count;i++){
            if(pos.getY(i)>.50)face=Math.max(face,pos.getZ(i));
            if(pos.getZ(i)>1.07)flat=Math.max(flat,pos.getY(i));
          }
          blade.min.z=face;blade.max.y=flat;shank.max.z=face;
          tineStart=face;tineEnd=blade.max.z;tineBottom=blade.min.y;
          tineHalf=(b.max.x-b.min.x)/2;tineCenters.push((b.max.x+b.min.x)/2);
          for(const volume of [blade,shank])forkBoxes.push(new YardOBB().fromBox3(volume));
        }else{
          forkBoxes.push(new YardOBB().fromBox3(b));
          if(name.startsWith('爪上面の摩耗面'))tineTop=b.max.y;
        }
      } else if(body.group==='揚重チェーン・シーブ'||body.group==='マスト・固定レール'){
        if(name.startsWith('チェーン連結ピン')){
          if(name.includes('巻掛'))axlePins(b,body.color);
          geom.dispose();continue;
        }
        if(/チルト受け|チルト軸端/.test(name))fixed.add(mesh);
        else if(/チルトシリンダー|チルトロッド/.test(name)){
          mesh.position.copy(tiltCylinder.position).negate();(name.includes('ロッド')?tiltRod:tiltCylinder).add(mesh);
        }else if(/固定側|台車側|研磨ピストン/.test(name)){
          const g=name.includes('固定側')?fixedLeg:name.includes('台車側')?travelLeg:liftRod;
          mesh.position.y=-g.position.y;g.add(mesh);
        }else if(name.includes('下部取付金具'))carriage.add(mesh);
        else if(/インナー|シーブ|巻掛/.test(name)){
          inner.add(mesh);if(name.startsWith('インナー'))innerBounds.union(b);
        }else{
          mastFrame.add(mesh);if(name.startsWith('アウター'))outerBounds.union(b);
        }
      } else if(name.startsWith('後写鏡面')){
        truck.add(mesh);mirrors.push(makeMirror(geom));
      }
      else fixed.add(mesh);
    }

    for(const box of forkBoxes)box.halfSize.addScalar(-.00015);
    const driver=WorksOperator(T,ForkliftDriver.create(T,undefined,pedals.map(p=>p.position),.067));
    truck.add(driver.root);
    // Instrument face on the fixed, sloped panel beyond the steering column.
    const dial=document.createElement('canvas');dial.width=384;dial.height=144;
    const ink=dial.getContext('2d'),display=new T.CanvasTexture(dial);display.colorSpace=T.SRGBColorSpace;
    const gauge=new T.Mesh(new T.PlaneGeometry(.273,.106),new T.MeshBasicMaterial({map:display,toneMapped:false}));
    const slope=Math.atan2(72,104);
    gauge.rotation.set(slope-Math.PI/2,Math.PI,0,'YXZ');
    gauge.position.set(0,1.368+.0015*Math.cos(slope),.499-.0015*Math.sin(slope));gauge.name='速度・前後進表示';truck.add(gauge);
    let lastReading='';
    function updateGauge(s){
      const rpm=Math.round(s.engineRpm/50)*50;
      const speed=(Math.abs(s.speed)*3.6).toFixed(1),gear=s.gear<0?'R':'F',reading=gear+speed+rpm;
      if(reading===lastReading)return;lastReading=reading;
      ink.fillStyle='#142728';ink.fillRect(0,0,384,144);
      ink.fillStyle=gear==='R'?'#fec778':'#a9e8c9';ink.font='bold 62px sans-serif';ink.textAlign='center';ink.fillText(gear,53,90);
      ink.fillStyle='#567a75';ink.fillRect(97,21,3,80);
      ink.fillStyle='#ecf6e7';ink.font='bold 83px sans-serif';ink.textAlign='right';ink.fillText(speed,275,91);
      ink.font='bold 24px sans-serif';ink.fillText('km/h',367,89);
      ink.fillStyle='#a9e8c9';ink.font='bold 23px sans-serif';ink.textAlign='right';ink.fillText(rpm+' rpm',367,125);
      for(let i=0;i<8;i++){ink.fillStyle=i<rpm/2500*8?'#a9e8c9':'#39534f';ink.fillRect(15+22*i,113,18,10);}
      display.needsUpdate=true;
    }
    updateGauge({gear:1,speed:0,engineRpm:790});
    // 左右それぞれの鏡位置から、自車の側面と後方の通路を映す。
    function makeMirror(geom){
      const center=geom.boundingBox.getCenter(new T.Vector3()), size=geom.boundingBox.getSize(new T.Vector3());
      // Read the outward face of the CAD glass, including its toe-in angle.
      const normal=new T.Vector3(0,0,-1),normals=geom.attributes.normal;
      for(let i=0;i<normals.count;i++){
        if(normals.getZ(i)<-.8){normal.fromBufferAttribute(normals,i).normalize();break;}
      }
      const axis=new T.Vector3(-normal.z,0,normal.x).normalize(),point=new T.Vector3();
      let lo=Infinity,hi=-Infinity,front=0;
      const vertices=geom.attributes.position;
      for(let i=0;i<vertices.count;i++){
        point.fromBufferAttribute(vertices,i).sub(center);
        lo=Math.min(lo,axis.dot(point));hi=Math.max(hi,axis.dot(point));front=Math.max(front,normal.dot(point));
      }
      const image=new T.WebGLRenderTarget(224,128);image.texture.colorSpace=T.SRGBColorSpace;
      const mat=new T.MeshBasicMaterial({map:image.texture});
      const pane=new T.Mesh(new T.PlaneGeometry(hi-lo,size.y),mat);
      pane.position.copy(center).addScaledVector(normal,front+.001);pane.rotation.y=Math.atan2(normal.x,normal.z);
      // 後方カメラをそのまま映すと左右が反対になる。
      image.texture.repeat.x=-1;image.texture.offset.x=1;
      truck.add(pane);
      return {pane,image,cam:new T.PerspectiveCamera(49,(hi-lo)/size.y,.04,48),
        target:new T.Vector3(center.x+Math.sign(center.x)*1.85,.62,-4.20)};
    }
    let lastMirrorTime=-Infinity;
    const mirrorAim=new T.Vector3();
    function drawMirrors(cab){
      if(!cab){for(const m of mirrors)m.pane.visible=false;lastMirrorTime=-Infinity;return;}
      const now=performance.now();
      if(now-lastMirrorTime<90)return;
      lastMirrorTime=now;truck.updateWorldMatrix(true,true);
      const previous=renderer.getRenderTarget();
      for(const m of mirrors)m.pane.visible=false;
      driver.person.head.visible=true;
      for(const m of mirrors){
        m.pane.getWorldPosition(m.cam.position);m.cam.lookAt(truck.localToWorld(mirrorAim.copy(m.target)));
        renderer.setRenderTarget(m.image);renderer.render(scene,m.cam);
      }
      renderer.setRenderTarget(previous);driver.person.head.visible=false;
      for(const m of mirrors)m.pane.visible=true;
    }


    // CADの部品は各可動軸の中だけで描画をまとめる。
    for(const group of [fixed,carriage,mastFrame,inner,fixedLeg,travelLeg,liftRod,tiltCylinder,tiltRod,wheelControl,...Array.from(wheels.values(),w=>w.rim)])world.mergeRigid(group);
    const liftGrip=new T.Vector3(),tiltGrip=new T.Vector3();
    function leverPoint(lever,deflection,out){
      lever.pivot.rotation.x=-.25*deflection;
      return out.copy(lever.grip).applyQuaternion(lever.pivot.quaternion).add(lever.pivot.position);
    }
    function draw(s,cab,cabYaw=0,headlights=false){
      frontLens.emissiveIntensity=headlights?2:0;
      for(const lamp of workLights)lamp.visible=headlights;
      whiteLens.emissiveIntensity=s.gear<0?1.8:0;
      redLens.emissiveIntensity=s.brakePedal>.02?1.8:headlights?.22:0;
      truck.position.set(s.x,0,s.z);truck.rotation.y=s.yaw;
      carriage.position.y=s.lift;mast.rotation.x=-s.tilt*Math.PI/180;
      inner.position.y=s.lift/2;
      if(s.lift!==previousLift){
        liftRod.scale.y=1+s.lift/1.200;fixedLeg.scale.y=1+s.lift/1.982;travelLeg.scale.y=1-s.lift/2.728;
        reeve(s.lift);previousLift=s.lift;
      }
      const angle=mast.rotation.x,dy=.416*Math.cos(angle)+.019*Math.sin(angle)+C.pivotY-.607;
      const dz=.416*Math.sin(angle)-.019*Math.cos(angle)+C.pivotZ-.288,length=Math.hypot(.149,.546);
      tiltCylinder.rotation.x=Math.atan2(.149,.546)-Math.atan2(dy,dz);
      const stroke=Math.hypot(dy,dz)-length;tiltRod.position.set(0,.149/length*stroke,.546/length*stroke);
      for(const w of wheels.values()){
        const side=Math.sign(w.axle.position.x), curvature=-Math.tan(s.steer)/C.wheelbase;
        w.axle.rotation.y=w.rear?Math.atan2(-C.wheelbase*curvature,1-side*C.rearHalf*curvature):0;
        w.rim.rotation.x=s.spin[w.sideKey]/w.r;
      }
      // +Z faces the forks and +X is the driver's left. The rear wheels countersteer.
      wheelControl.rotation.y=-s.steer*.72;
      const headYaw=cab?T.MathUtils.clamp(cabYaw,-1.35,1.35):(s.speed<-.05?.65:-s.steer*.23);
      // Toe down closes the gap above the cab floor. The shoe and plate share the hinge.
      pedals[0].rotation.x=-.18*(1-s.brakePedal);
      pedals[1].rotation.x=-.18*(1-s.accelerator);
      leverPoint(levers.lift,s.liftLever||0,liftGrip);
      leverPoint(levers.tilt,s.tiltLever||0,tiltGrip);
      liftGrip.lerp(tiltGrip,s.leverSelect||0);
      driver.pose(wheelControl.rotation.y,headYaw,pedals[0].rotation.x,pedals[1].rotation.x,liftGrip,s.handReach||0);
      driver.person.head.visible=!cab;
    }
    for(const [key,w] of wheels)w.sideKey=key;
    return {truck,carriage,forkBoxes,tineStart,tineEnd,tineTop,tineBottom,tineCenters,tineHalf,innerBounds,outerBounds,cabBounds,outlet,guardTop,driver,draw,drawMirrors,updateGauge};
};
