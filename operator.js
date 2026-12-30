// 着座済みのKarada Poseの胴・四肢を、ハンドルとペダルに届く運転手の関節に合わせる。
window.WorksOperator=function(T,driver){
  const data=window.YARD_OPERATOR, person=driver.person;
  const group=new T.Group();group.add(driver.root);
  const array=(str,Type)=>new Type(Uint8Array.from(atob(str),c=>c.charCodeAt(0)).buffer);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(array(data.p,Int16Array),n=>n/10000),3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(array(data.j,Uint8Array),4));
  geometry.setAttribute('skinWeight',new T.BufferAttribute(array(data.w,Uint8Array),4,true));
  geometry.setIndex(new T.BufferAttribute(array(data.i,Uint16Array),1));
  geometry.addGroup(0,data.shirt,0);geometry.addGroup(data.shirt,data.pants,1);
  const neckIndex=data.shirt+data.pants;geometry.addGroup(neckIndex,geometry.index.count-neckIndex,2);
  geometry.computeVertexNormals();
  const neck=driver.root.getObjectByName('首');neck.visible=false;
  const suit=new T.SkinnedMesh(geometry,[person.torso.mesh.material,person.legs[0].mesh.material,neck.material]);
  suit.bindMode='detached';suit.frustumCulled=false;suit.castShadow=suit.receiveShadow=true;
  suit.name='作業着とズボン';group.add(suit);
  const bones=data.segments.map(()=>new T.Bone()),identity=new T.Matrix4();
  suit.bind(new T.Skeleton(bones,bones.map(()=>identity.clone())),identity);
  person.torso.mesh.visible=driver.root.getObjectByName('腰').visible=false;
  const steeringHands=new T.Group();steeringHands.position.set(0,1.362,.272);group.add(steeringHands);
  const rightPalm=new T.Group();group.add(rightPalm);
  const palmOffset=new T.Vector3(-.139,.031,-.058),palmTarget=new T.Vector3(),upAxis=new T.Vector3(0,1,0);
  // Curl the fingers around the 21 mm circular section of the steering rim.
  // Each finger follows the outside edge and turns underneath the rim.
  function gripMesh(side,skin,wrist){
    const vertex=[],index=[];
    function append(g){
      const p=g.attributes.position,start=vertex.length/3;
      for(let i=0;i<p.count;i++)vertex.push(p.getX(i),p.getY(i),p.getZ(i));
      for(const i of g.index.array)index.push(start+i);
      g.dispose();
    }
    const theta=Math.atan2(-.058,.139),radial=.146;
    function rim(u,h,t){
      const a=theta+t/radial;
      return new T.Vector3(side*(radial+u)*Math.cos(a),h,(radial+u)*Math.sin(a));
    }
    const wristDelta=wrist.clone().sub(steeringHands.position).sub(rim(.017,.041,-.061));
    const palm=new T.SphereGeometry(1,24,16),points=palm.attributes.position;
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i),t=(z+1)/2;
      const v=rim(.017-.016*t+x*.023,.033+(1-t)*.008+y*.015,-.061+.095*t);
      v.addScaledVector(wristDelta,(1-t)**2);points.setXYZ(i,v.x,v.y,v.z);
    }
    // The palm profile is generated from a sphere. Preserve outward winding on both hands.
    if(side<0){const ix=palm.index.array;for(let i=0;i<ix.length;i+=3)[ix[i+1],ix[i+2]]=[ix[i+2],ix[i+1]];}
    append(palm);
    function finger(coords,r){
      const path=new T.CatmullRomCurve3(coords.map(([u,h,t])=>rim(u,h,t)));
      append(new T.TubeGeometry(path,14,r,10,false));
      const end=path.getPoint(1);
      append(new T.SphereGeometry(r,12,8).translate(end.x,end.y,end.z));
    }
    [-.023,-.008,.008,.024].forEach((t,k)=>{
      const r=k===0?.0065:.0072;
      finger([[.005,.030,t],[.017,.022,t],[.025,.013,t],[.027,.002,t],
        [.024,-.012,t],[.017,-.021,t],[k===0?.014:.006,-.026,t]],r);
    });
    finger([[.007,.036,-.032],[-.011,.029,-.020],[-.025,.021,-.006],
      [-.030,.007,.012],[-.029,-.005,.019]],.009);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertex,3));
    g.setIndex(index);g.computeVertexNormals();
    const hand=new T.Mesh(g,skin);hand.castShadow=true;return hand;
  }
  person.arms.forEach((arm,i)=>{
    const hand=gripMesh(i?-1:1,arm.hand.children[0].material,arm.hand.getWorldPosition(new T.Vector3()));
    hand.name=i?'右手の握り':'左手の握り';(i?rightPalm:steeringHands).add(hand);
    arm.hand.visible=false;
  });
  // The hand turns around the wrist while the sleeve follows the forearm.
  // A short section of wrist spans their two different axes.
  const wrists=person.arms.map(arm=>{
    const wrist=new T.Mesh(new T.CapsuleGeometry(.023,.042,5,12),arm.hand.children[0].material);
    wrist.castShadow=true;person.up.add(wrist);return wrist;
  });
  const limbs=person.arms.concat(person.legs);
  for(const limb of limbs)limb.mesh.visible=false;
  // Each bone maps a source joint and its longitudinal axis into cab space.
  // Stretch only along the limb. Retain the cross-section of the seated body.
  const spans=data.segments.map(pair=>{
    const a=new T.Vector3().fromArray(pair[0]), axis=new T.Vector3().fromArray(pair[1]).sub(a);
    const length=axis.length();return {a,axis:axis.divideScalar(length),length};
  });
  const dir=new T.Vector3(), q=new T.Quaternion(), m=new T.Matrix4(), offset=new T.Vector3();
  function align(i,a,b,width){
    const src=spans[i], n=src.axis;
    dir.subVectors(b,a);const length=dir.length();dir.divideScalar(length);
    q.setFromUnitVectors(n,dir);
    const k=length/src.length-width;
    m.set(width+k*n.x*n.x,k*n.x*n.y,k*n.x*n.z,0,
          k*n.y*n.x,width+k*n.y*n.y,k*n.y*n.z,0,
          k*n.z*n.x,k*n.z*n.y,width+k*n.z*n.z,0, 0,0,0,1);
    const matrix=bones[i].matrixWorld.makeRotationFromQuaternion(q).multiply(m);
    matrix.setPosition(offset.copy(src.a).applyMatrix4(matrix).negate().add(a));
  }
  const joints=limbs.map(()=>[new T.Vector3(),new T.Vector3(),new T.Vector3()]);
  const hip=new T.Vector3(),shoulder=new T.Vector3(),upright=new T.Vector3();
  const lower=new T.Matrix4(),upper=new T.Matrix4();
  const jointStart=new T.Vector3(),jointEnd=new T.Vector3(),axisY=new T.Vector3(0,1,0);
  let oldAngle,oldLeft,oldRight,oldPalmYaw;
  const oldPalmTarget=new T.Vector3(Infinity,Infinity,Infinity);
  function pose(angle=0,look=0,leftPitch=0,rightPitch=0,knob=null,reach=0){
    palmTarget.copy(palmOffset).applyAxisAngle(upAxis,angle).add(steeringHands.position);
    if(knob&&reach){
      palmTarget.lerp(knob,reach);
      palmTarget.y+=.031*reach+.055*Math.sin(reach*Math.PI);
    }
    const palmYaw=angle*(1-reach);
    driver.pose(angle,look,leftPitch,rightPitch,palmTarget,palmYaw);
    steeringHands.rotation.y=angle;rightPalm.rotation.y=palmYaw;
    rightPalm.position.copy(palmOffset).applyAxisAngle(upAxis,palmYaw).negate().add(palmTarget);
    if(angle===oldAngle && leftPitch===oldLeft && rightPitch===oldRight && palmYaw===oldPalmYaw && oldPalmTarget.equals(palmTarget))return;
    oldAngle=angle;oldLeft=leftPitch;oldRight=rightPitch;oldPalmYaw=palmYaw;oldPalmTarget.copy(palmTarget);
    const inner=person.up.parent;
    lower.multiplyMatrices(driver.root.matrix,inner.matrix);upper.multiplyMatrices(lower,person.up.matrix);
    limbs.forEach((limb,i)=>{
      const [a,b,c]=joints[i],frame=i<2?upper:lower;
      a.copy(limb.mesh.position).applyMatrix4(frame);
      b.copy(limb.end).addScaledVector(limb.fore,-limb.L*.5).applyMatrix4(frame);
      c.copy(limb.end).applyMatrix4(frame);
      align(2+i*2,a,b,i<2?1.22:1.20);align(3+i*2,b,c,i<2?1.18:1.15);
    });
    person.arms.forEach((arm,i)=>{
      jointStart.copy(arm.end).addScaledVector(arm.fore,-.022);
      jointEnd.set(0,-.028,0).applyQuaternion(arm.hand.quaternion).add(arm.end);
      wrists[i].position.copy(jointStart).lerp(jointEnd,.5);
      wrists[i].quaternion.setFromUnitVectors(axisY,jointEnd.sub(jointStart).normalize());
    });
    hip.copy(joints[2][0]).lerp(joints[3][0],.5);
    shoulder.copy(joints[0][0]).lerp(joints[1][0],.5);
    upright.copy(hip);upright.y+=.525;
    align(0,hip,upright,1.20);align(1,hip,shoulder,1.27);
    const neckFrame=m.multiplyMatrices(upper,neck.matrix);
    jointStart.set(0,0,0).applyMatrix4(neckFrame);
    jointEnd.set(0,.073,0).applyMatrix4(neckFrame);
    align(10,jointStart,jointEnd,1.0);
  }
  pose();
  return {...driver,root:group,pose};
};
