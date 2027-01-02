(() => {
// Parked cab-over trucks. The deck origin and the free loading area come from the stage.
const buildRoadTruck = (() => {
  const materials=new Map();
  return function({dump=false,width:w,length:d,deck,rim}) {
    const T=THREE,group=new T.Group(),unit=new T.BoxGeometry(),parts=[],geometries=new Set([unit]);
    const paint=dump?'#d4d8d4':'#367673',light=dump?'#e2e5df':'#bcd1c8',steel='#4b5557',black='#252c2e',silver='#aab2ae';
    const cab=d/2+1.16,half=1.19;
    let cabPart=true;
    function put(geo,color,kind,x=0,y=0,z=0) {
      const o=new T.Object3D();o.position.set(x,y,z);parts.push({geo,color,kind,o,cabPart});geometries.add(geo);return o;
    }
    function box(x,y,z,w,h,d,c,kind='paint'){const o=put(unit,c,kind,x,y,z);o.scale.set(w,h,d);return o;}
    function rod(a,b,r,c,kind='metal',ends=r,segments=12){
      const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p);
      const o=put(new T.CylinderGeometry(ends,r,v.length(),segments),c,kind);
      o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return o;
    }
    function panel(points,c,kind='paint'){
      const vertices=[];
      for(let i=1;i<points.length-1;i++)vertices.push(...points[0],...points[i],...points[i+1]);
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();put(g,c,kind);
    }
    function ring(y,width,back,front,bevel){
      return [[-width+bevel,y,back],[width-bevel,y,back],[width,y,back+bevel],[width,y,front-bevel],
        [width-bevel,y,front],[-width+bevel,y,front],[-width,y,front-bevel],[-width,y,back+bevel]].map(([x,y,z])=>[x,y,cab+z]);
    }
    const rings=[ring(1.13,1.12,-.91,.97,.19),ring(1.35,half,-.96,1.04,.16),ring(1.87,half,-.96,1.04,.16),
      ring(2.60,1.14,-.92,.84,.15),ring(2.74,1.10,-.86,.74,.14)];
    for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){const n=(i+1)%8;
      if(j===3 && [2,4,6].includes(i))continue; // Real openings expose the cab interior.
      panel([rings[j-1][i],rings[j-1][n],rings[j][n],rings[j][i]],j===4?light:paint);}
    panel(rings[4],light);
    // Recessed seals, raked windscreen and the two wipers follow the pressed cab front.
    const windZ=y=>cab+1.04-(y-1.87)*(.20/.73);
    function wind(y0,y1,x0,x1,offset,c,kind){
      panel([[-x0,y0,windZ(y0)+offset],[x0,y0,windZ(y0)+offset],[x1,y1,windZ(y1)+offset],[-x1,y1,windZ(y1)+offset]],c,kind);
    }
    wind(1.87,2.60,1.035,.985,.012,'#617981','window');
    for(const y of [1.87,2.60])rod([-1.01,y,windZ(y)+.016],[1.01,y,windZ(y)+.016],.031,black);
    for(const side of [-1,1]){
      rod([side*1.026,1.87,windZ(1.87)],[side*.985,2.60,windZ(2.60)],.033,black);
      const a=[side*.58,1.892,windZ(1.892)+.045],b=[side*.24,2.05,windZ(2.05)+.048];
      rod(a,b,.015,black);rod([b[0]-.23,2.01,windZ(2.01)+.056],[b[0]+.23,2.09,windZ(2.09)+.056],.013,black);
      box(side*.58,1.85,cab-.18,.53,.15,.52,'#484e4b','rubber');
      box(side*.58,2.04,cab-.38,.51,.52,.12,'#4e5451','rubber');
      box(side*.58,2.32,cab-.37,.28,.17,.10,'#424b49','rubber');
    }
    box(0,1.87,cab+.64,2.16,.14,.51,'#394140','rubber');
    const steering=put(new T.TorusGeometry(.195,.022,8,24),black,'rubber',-.56,2.003,cab+.48);steering.rotation.x=-.93;
    box(0,2.612,cab+.85,2.03,.046,.12,black);
    // Stacked intake slots taper toward the bumper. The corner panels wrap around the lamps.
    const face=(y,width,z=1.063)=>[-width,y,cab+z];
    function grille(y0,y1,lower,upper,c,z){
      const a=face(y0,lower,z),b=face(y1,upper,z);
      panel([a,[-a[0],a[1],a[2]],[-b[0],b[1],b[2]],b],c);
    }
    grille(.93,1.805,.68,.99,'#657170',1.068);
    for(const [y,w] of [[1.025,.695],[1.25,.76],[1.49,.82]]) {
      grille(y,y+.082,w-.022,w+.01,'#20292a',1.079);
      grille(y+.083,y+.18,w+.012,w+.059,'#b5c0bd',1.084);
    }
    grille(1.752,1.825,.932,1.008,light,1.08);
    // The wrap-around lower bumper and lamp carriers share the cab corners.
    const apron=[ring(.66,1.115,.70,1.07,.14),ring(.82,1.18,.65,1.13,.14),
      ring(1.10,1.16,.65,1.10,.15),ring(1.32,1.14,.63,1.04,.15)];
    for(let j=1;j<apron.length;j++)for(let i=0;i<8;i++){
      const k=(i+1)%8;panel([apron[j-1][i],apron[j-1][k],apron[j][k],apron[j][i]],j===1?light:paint);
    }
    box(0,.842,cab+1.047,2.03,.25,.20,paint);
    box(0,.78,cab+1.137,1.78,.067,.034,'#364242');
    box(0,.837,cab+1.17,.34,.146,.019,'#e0e4d9');
    box(0,.99,cab+.99,2.21,.22,.13,paint);
    for(const side of [-1,1]){
      const bezel=[[.728,.94],[1.096,.95],[1.139,1.175],[.88,1.148]];
      const pts=(arr,z)=>arr.map(([x,y])=>[side*x,y,cab+z]);
      panel(pts(bezel,1.151),'#333e42');
      panel(pts([[.757,.964],[1.073,.977],[1.098,1.137],[.866,1.114 ]],1.159),'#a8b8bd','glass');
      for(const off of [.865,1.012])rod([side*off,1.035,cab+1.158],[side*off,1.035,cab+1.172],.050,'#e8eadb','glass',.048);
      box(side*1.070,1.093,cab+1.176,.045,.062,.014,'#df9536','glass');
    }
    const wheelZ=cab-(dump?.38:.05),bogieCentre=wheelZ-4.50;
    const rear=dump?[bogieCentre-.655,bogieCentre+.655]:d>5?[-d/2+1.02,-d/2+2.18]:[-d/2+1.04];
    for(const side of [-1,1]){
      cabPart=true;
      const windowX=y=>side*(half-(y-1.87)*.05/.73+.012);
      function sideGlass(y0,y1,back,lower,upper,c,off){
        panel([[windowX(y0)+side*off,y0,cab+back],[windowX(y0)+side*off,y0,cab+lower],[windowX(y1)+side*off,y1,cab+upper],[windowX(y1)+side*off,y1,cab+back]],c,c===paint?'paint':'window');
      }
      sideGlass(1.87,2.60,-.65,.876,.682,'#60777c',.002);
      sideGlass(1.87,2.60,-.804,-.66,-.66,paint,.004);
      for(const y of [1.87,2.60])rod([windowX(y),y,cab-.65],[windowX(y),y,cab+(y<2?.876:.682)],.027,black);
      rod([windowX(1.87),1.87,cab-.65],[windowX(2.60),2.60,cab-.65],.028,black);
      rod([windowX(1.87),1.87,cab+.876],[windowX(2.60),2.60,cab+.682],.029,black);
      const x=side*1.195;
      for(const [a,b] of [[[-.76,2.53],[-.76,1.29]],[[-.76,1.29],[-.43,1.23]],[[-.43,1.23],[.61,1.27]],[[.61,1.27],[.79,1.77]]]){
        rod([x,a[1],cab+a[0]],[x,b[1],cab+b[0]],.009,'#3e514e');
      }
      box(x+side*.019,1.79,cab-.52,.051,.067,.23,black);box(x+side*.033,1.76,cab+.3,.035,.09,.16,'#da913e');
      // Two mirror heads share one loop arm as on the reference dump cab.
      rod([x,2.58,cab+.58],[side*1.43,2.58,cab+.85],.022,black);
      rod([side*1.43,2.58,cab+.85],[side*1.43,1.88,cab+.89],.021,black);
      rod([side*1.43,1.88,cab+.89],[x,1.85,cab+.76],.022,black);
      for(const [y,h] of [[2.38,.32],[2.08,.17]]){
        box(side*1.44,y,cab+.89,.17,h,.116,black);
        box(side*1.44,y,cab+.82,.137,h-.035,.021,'#9ba8a8','glass');
      }
      // Dark cab-side intake and a pressed sill above the front wheel.
      panel([[x+side*.012,1.77,cab+.72],[x+side*.012,1.74,cab+.03],[x+side*.012,1.49,cab+.14],[x+side*.012,1.51,cab+.53]],'#4d5858');
      for(let j=0;j<3;j++)box(x+side*.019,1.63,cab+.23+j*.108,.018,.18,.022,'#333b3b');
      cabPart=false;
      for(let k=0;k<14;k++){
        const a=k*Math.PI/14,b=(k+1)*Math.PI/14;
        const wheelLip=t=>[side*1.20,.52+.683*Math.sin(t),wheelZ+.683*Math.cos(t)];
        const outer=t=>[side*1.181,1.307+.018*Math.sin(t),wheelZ+.683*Math.cos(t)];
        panel([wheelLip(a),wheelLip(b),outer(b),outer(a)],paint);
      }
      const sill=box(side*1.169,1.313,wheelZ,.10,.069,1.44,light);sill.rotation.x=-.012;
      // A cut-out mudguard follows the front tyre. The access steps are behind it.
      for(let i=0;i<12;i++){
        const a=i*Math.PI/12,b=(i+1)*Math.PI/12,arch=(x,r,t)=>[side*x,.52+r*Math.sin(t),wheelZ+r*Math.cos(t)];
        panel([arch(.87,.64,a),arch(1.23,.64,a),arch(1.23,.64,b),arch(.87,.64,b)],black);
        panel([arch(1.23,.64,a),arch(1.23,.69,a),arch(1.23,.69,b),arch(1.23,.64,b)],paint);
      }
      for(const [y,z,w] of (dump?[[.53,.49,.30],[.81,.47,.35]]:[[.52,-.81,.31],[.81,-.78,.36]]))box(side*1.07,y,cab+z,.35,.075,w,silver,'metal');
      box(side*.49,.81,.57,.17,.28,d+1.7,steel,'metal');
      for(const z of rear){
        box(side*.79,.58,z,.103,.085,1.13,'#394144','metal');
        box(side*.79,.54,z,.11,.07,.86,steel,'metal');
      }
      box(side*.95,.59,d/2-.66,.41,.48,.85,side<0?'#8d9898':black,'metal');
      for(const dz of [-.25,.25])box(side*.955,.59,d/2-.66+dz,.425,.49,.04,steel,'metal');
    }
    const tyreProfile=[[.265,-.134],[.389,-.158],[.468,-.147],[.51,-.114],[.52,-.083],[.52,-.067],[.505,-.061],[.52,-.052],[.52,.052],[.505,.061],[.52,.067],[.52,.083],[.51,.114],[.468,.147],[.389,.158],[.265,.134],[.265,-.134]];
    const tire=new T.LatheGeometry(tyreProfile.map(([r,y])=>new T.Vector2(r,y)),32);
    for(const z of [...rear,wheelZ]){
      rod([-.96,.52,z],[.96,.52,z],.12,steel);
      for(const side of [-1,1]){
        const axleX=.995;
        for(const inset of (z===wheelZ?[0]:[0,.306])){
          const o=put(tire,'#2b2c2c','rubber',side*(axleX-inset),.52,z);o.rotation.z=Math.PI/2;
        }
        const face=side*(axleX+.14);
        rod([side*(axleX-.07),.52,z],[face,.52,z],.325,'#aab1b0','metal',.302,32);
        rod([face,.52,z],[face+side*.02,.52,z],.244,'#677374','metal',.252,32);
        rod([face+side*.015,.52,z],[face+side*.082,.52,z],.137,silver,'metal',.121,16);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4,y=.52+.182*Math.sin(a),wz=z+.182*Math.cos(a);
          rod([face+side*.014,y,wz],[face+side*.044,y,wz],.026,'#c4c8be','metal',.023,6);
        }
      }
    }
    // Body structure starts at the game's driveable floor and leaves the loading aperture clear.
    box(0,deck-.086,0,w+.10,.172,d+.08,dump?'#736e61':'#99836a');
    for(let z=-d/2+.25;z<d/2;z+=.58)box(0,deck-.21,z,w-.1,.12,.081,steel,'metal');
    const wallColor=dump?'#cdd1cb':'#709590';
    for(const side of [-1,1]){
      const x=side*(w/2+.055),height=rim-deck;
      box(x,deck+height/2,0,.11,height,d+.16,wallColor);
      box(x,rim,0,.15,.075,d+.18,light,'metal');
      box(x,deck-.12,0,.14,.115,d+.12,steel);
      if(dump){
        // A long recessed stamping between the corner posts runs the length of the white body.
        const outer=x+side*.065,z0=-d/2+.14,z1=d/2-.14;
        panel([[outer,deck+.13,z0],[outer,deck+.13,z1],[outer,deck+.19,z1-.07],[outer,deck+.19,z0+.07]],'#a9b0aa');
        panel([[outer,deck+.19,z0+.07],[outer,deck+.19,z1-.07],[outer,rim-.13,z1-.07],[outer,rim-.13,z0+.07]],'#bdc4be');
        for(const z of [z0-.08,z1+.08])box(x+side*.065,(deck+rim)/2,z,.05,height+.04,.12,light);
        for(let r=0;r<7;r++)box(x+side*.079,deck+.11,-d/2+.32+r*(d-.64)/6,.018,.025,.025,'#838b85','metal');
        const coverX=side*.997;
        box(coverX,1.178,(rear[0]+rear[1])/2,.49,.075,rear[1]-rear[0]+.63,light);
        for(const end of [-1,1]){
          const wheel=end<0?rear[0]:rear[1],cap=box(coverX,1.008,wheel+end*.465,.49,.075,.455,light);
          cap.rotation.x=end*.77;
        }
        for(const yy of [.49,.73])box(side*1.019,yy,(rear[1]+d/2-.51)/2,.067,.081,d/2-rear[1]-.51,steel);
      }else for(let z=-d/2+.13;z<=d/2;z+=1.05){
        box(x+side*.077,(deck+rim)/2,z,.064,height,.074,'#506e6c');
        box(x+side*.116,deck+.055,z,.04,.095,.13,silver,'metal');
      }
      box(side*.96,.52,rear[0]-.57,.48,.68,.057,black,'rubber');
      box(side*(w*.39),deck-.24,-d/2-.07,.32,.111,.075,'#a44339');
      box(side*(w*.39+.103),deck-.24,-d/2-.113,.073,.095,.036,'#d48c36','glass');
    }
    const headboard=dump?3.47-rim:.40;
    box(0,(deck+rim+headboard)/2,d/2+.055,w+.19,rim-deck+headboard,.11,wallColor);
    if(dump){
      box(0,3.47,d/2+.42,w+.18,.095,.87,light);
      for(const side of [-1,1]){
        const x=side*(w/2+.108);
        for(const dz of [-.11,.19])rod([x,1.18,d/2+dz],[x,3.44,d/2+dz],.026,silver);
        for(let y=1.33;y<3.45;y+=.30)rod([x,y,d/2-.11],[x,y,d/2+.19],.024,silver);
      }
      box(0,(deck+rim)/2,-d/2-.05,w+.12,rim-deck,.11,wallColor);
      for(const x of [-w*.4,0,w*.4])box(x,(deck+rim)/2,-d/2-.127,.075,rim-deck,.06,'#526664');
      for(const side of [-1,1]){
        rod([side*.91,rim,-d/2-.10],[side*1.16,rim,-d/2-.10],.073,steel);
        box(side*1.10,deck+.04,-d/2-.13,.10,.14,.08,'#a7a49a','metal');
      }
      rod([0,.69,.07],[0,deck-.19,d*.34],.15,'#a56c36');rod([0,deck-.19,d*.34],[0,deck-.11,d*.45],.088,silver);
    }else{
      for(let z=-d/2+.14;z<d/2;z+=.39)box(0,deck+.001,z,w-.025,.003,.012,'#756b59');
    }
    // Batch all static details by finish, including wheels and fasteners.
    const batches=new Map(),color=new T.Color(),v=new T.Vector3(),normalMatrix=new T.Matrix3();
    for(const {geo,color:c,kind,o,cabPart} of parts){
      if(!batches.has(kind))batches.set(kind,{pos:[],norm:[],rgb:[]});
      const b=batches.get(kind),p=geo.attributes.position,n=geo.attributes.normal,index=geo.index;
      o.updateMatrix();normalMatrix.getNormalMatrix(o.matrix);color.set(c);
      for(let i=0;i<(index?index.count:p.count);i++){
        const j=index?index.getX(i):i;
        v.fromBufferAttribute(p,j).applyMatrix4(o.matrix);if(cabPart && v.y>1.13)v.y=1.13+(v.y-1.13)*(dump?1.31:1.17);b.pos.push(v.x,v.y,v.z);
        v.fromBufferAttribute(n,j).applyNormalMatrix(normalMatrix);b.norm.push(v.x,v.y,v.z);b.rgb.push(color.r,color.g,color.b);
      }
    }
    for(const [kind,b] of batches){
      const g=new T.BufferGeometry();
      for(const [k,data] of [['position',b.pos],['normal',b.norm],['color',b.rgb]])g.setAttribute(k,new T.Float32BufferAttribute(data,3));
      if(!materials.has(kind))materials.set(kind,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,
        transparent:kind==='window',opacity:kind==='window'?.58:1,depthWrite:kind!=='window',
        roughness:{window:.16,rubber:.95,paint:.55,metal:.48,glass:.19}[kind],metalness:{window:.08,rubber:0,paint:.17,metal:.45,glass:.22}[kind]}));
      const m=new T.Mesh(g,materials.get(kind));m.castShadow=kind!=='window';m.receiveShadow=true;group.add(m);
    }
    // Soft contact at the six tyre patches keeps the wheels seated on the yard surface.
    if(!materials.has('contact')){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
      const ctx=canvas.getContext('2d'),shade=ctx.createRadialGradient(32,32,2,32,32,32);
      shade.addColorStop(0,'rgba(32,29,24,.65)');shade.addColorStop(.48,'rgba(32,29,24,.31)');shade.addColorStop(1,'rgba(32,29,24,0)');
      ctx.fillStyle=shade;ctx.fillRect(0,0,64,64);
      materials.set('contact',new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false}));
    }
    const patches=new T.InstancedMesh(new T.PlaneGeometry(1.0,1.24).rotateX(-Math.PI/2),materials.get('contact'),(rear.length+1)*2);
    const transform=new T.Matrix4();let patch=0;
    for(const z of [...rear,wheelZ])for(const side of [-1,1])patches.setMatrixAt(patch++,transform.makeTranslation(side*.98,.009,z));
    group.add(patches);geometries.forEach(g=>g.dispose());return group;
  };
})();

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
        g.fillStyle=fg; g.fillText(window.arcadeText(text),c.width/2,c.height*.52,c.width*.91);
        const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
        signs.set(key,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:!bg,depthWrite:!!bg}));
      }
      const m=new T.Mesh(new T.PlaneGeometry(w,h),signs.get(key));
      m.position.set(x,y,z);m.rotation.order='YXZ';m.rotation.y=rotation;m.rotation.x=horizontal?-Math.PI/2:0;parent.add(m);return m;
    }
    const room=new T.Group();scene.add(room);
    const ceiling=new T.Group();scene.add(ceiling);
    const rackBlue=0x415856,rail=0xc57b44,paper=0xc5a880;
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
    function palletizedCarton(x,y,z,w,h,d,color){
      // The rack runs along Z, so turn the pallet openings toward the aisle.
      const side=Math.sign(x);
      WorksCargo.buildPallet(d+.065,w+.065,(_name,px,py,pz,pw,ph,pd,wood)=>{
        box(room,x-side*pz,y+py,z+side*px,pd,ph,pw,wood);
      });
      const base=y+WorksCargo.palletHeight;
      box(room,x,base+h/2,z,w,h,d,color);
      box(room,x,base+h+.002,z,.09,.005,d+.002,0xb69567,false);
      box(room,x,base+h/2,z-d/2-.002,.09,h,.005,0xb69567,false);
    }
    for(const x of [-9.4,9.4]){
      for(let j=0;j<4;j++){
        const z=-10+j*6.0;
        for(const dx of [-.82,.82]) for(const dz of [-2.43,2.43])
          box(room,x+dx,2.15,z+dz,.1,4.3,.11,rackBlue);
        for(const y of [.33,1.97,3.60]){
          box(room,x,y,z,1.74,.12,4.93,rail);
          for(let k=0;k<(j%2?2:3);k++){
            palletizedCarton(x,y+.06,z-1.58+k*1.53,1.28,.70+((k+j)%3)*.11,1.29,k%2?0xad936e:paper);
          }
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
        const bedHeight=1.25,truck=buildRoadTruck({width:a.w,length:a.d,deck:bedHeight,rim:bedHeight+1});
        truck.position.set(a.x,-bedHeight,a.z);decor.add(truck);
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
      for(const s of layout.solids){
        if(stage.mode==='A' && s.name.startsWith('荷台'))continue; // The truck mesh supplies these three walls.
        box(decor,s.x,(s.top+s.bottom)/2,s.z,s.w,s.top-s.bottom,s.d,s.color);
      }
      instance(decor);
    }
    return {scene,renderer,camera,sun,ceiling,material,steel,finish,box,sign,instance,mergeRigid,setStage};
};

})();
