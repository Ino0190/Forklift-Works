/* Forklift Works. Local-only, fixed 60 Hz. +Z is the fork end of the vehicle. */
(() => {
  'use strict';
  const U=WorksUI,{$,el,button,buttons,choice}=U,T=THREE;
  try{start();}catch(error){$('failure').textContent='3D画面を開始できません。WebGL対応のブラウザーで開いてください。';$('failure').hidden=false;console.error(error);}
  function start(){
    const canvas=$('yard'),world=WorksWorld(canvas),rig=WorksVehicle(world);
    const {renderer,camera,scene}=world, stages=WorksData.stages;
    const exhaust=WorksExhaust(scene,rig);
    function read(key){try{return JSON.parse(localStorage.getItem('fw.1.'+key))||{};}catch(_){return {};}}
    function write(key,obj){try{localStorage.setItem('fw.1.'+key,JSON.stringify(obj));}catch(_){}}
    const settings=Object.assign({assist:true,monitors:true,quality:'auto',headlights:false,volume:.45,muted:false},read('options'));
    const records=read('records'),sound=WorksAudio(settings);
    const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
    let stage,sim,screen='menu',mode='A',view=0,orbit=.64,drag=null,last=0,acc=0;
    let run=false,opening='',feedback='',qualityScale=1,averaged=.016,hudNext=0;
    let watch=null,playbackRate=1;
    const keys=new Set(),touches=new Map(),pressEdges=new Set();let heldLevel=false;
    // +X is to the driver's left when the forks point along +Z.
    const rad=T.MathUtils.degToRad;
    const cabDirections={KeyJ:{yaw:rad(95)},KeyK:{yaw:0,pitch:0},KeyL:{yaw:rad(-95)},KeyI:{pitch:rad(55)},KeyM:{pitch:rad(-33)}};
    const cabButtons=$('cabLook').querySelectorAll('button');
    let cabYaw=0,wantedYaw=0,cabPitch=0,wantedPitch=0;
    function lookToward({yaw=wantedYaw,pitch=wantedPitch}){
      wantedYaw=WorksClamp(yaw,rad(-110),rad(110));wantedPitch=WorksClamp(pitch,rad(-52),rad(76));
      for(const b of cabButtons){
        const dir=cabDirections[b.dataset.look];
        const selected=(dir.yaw==null||Math.abs(wantedYaw-dir.yaw)<.001)&&(dir.pitch==null||Math.abs(wantedPitch-dir.pitch)<.001);
        b.setAttribute('aria-pressed',String(selected));
      }
    }
    function resetLook(){drag=null;cabYaw=cabPitch=0;lookToward(cabDirections.KeyK);}
    for(const b of cabButtons)b.onclick=()=>lookToward(cabDirections[b.dataset.look]);
    const camNames=['外観','運転席','俯瞰'],cameraViews=[new T.OrthographicCamera(-1,1,.83,-.83,.02,12),new T.PerspectiveCamera(78,1,.06,66)];
    const screens=cameraViews.map((c,i)=>{
      const image=new T.WebGLRenderTarget(256,144);image.texture.colorSpace=T.SRGBColorSpace;
      if(i===1){image.texture.repeat.x=-1;image.texture.offset.x=1;}
      const overlay=new T.Scene();overlay.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:image.texture,depthTest:false,depthWrite:false})));
      return {image,overlay,node:$(i?'rearMonitor':'forkMonitor')};
    });
    const flat=new T.OrthographicCamera(-1,1,1,-1,.1,3);flat.position.z=1;
    const aim=new T.Vector3(),assist=new T.Group();
    const lineMat=new T.LineBasicMaterial({color:0xffe194,depthTest:false});
    for(const x of rig.tineCenters){
      const g=new T.BufferGeometry().setFromPoints([new T.Vector3(x,rig.tineTop,rig.tineEnd-.08),new T.Vector3(x,rig.tineTop,rig.tineEnd+.58)]);
      const l=new T.Line(g,lineMat);l.renderOrder=5;assist.add(l);
    }
    rig.carriage.add(assist);
    const tineGuide=new T.Group();rig.carriage.add(tineGuide);tineGuide.visible=false;
    for(const x of rig.tineCenters){
      const pts=[[x-rig.tineHalf,rig.tineStart],[x-rig.tineHalf,rig.tineEnd],[x+rig.tineHalf,rig.tineEnd],[x+rig.tineHalf,rig.tineStart]];
      const g=new T.BufferGeometry().setFromPoints(pts.map(([px,pz])=>new T.Vector3(px,.091,pz)));
      const line=new T.Line(g,new T.LineDashedMaterial({color:0xffd866,dashSize:.064,gapSize:.035,depthTest:false,depthWrite:false}));
      line.computeLineDistances();line.renderOrder=9;tineGuide.add(line);
      const end=rig.tineEnd,tipGeometry=new T.BufferGeometry();
      tipGeometry.setAttribute('position',new T.Float32BufferAttribute([x-.05,.093,end-.075,x,.093,end,x+.05,.093,end-.075],3));
      const tip=new T.Mesh(tipGeometry,new T.MeshBasicMaterial({color:0xffdb46,side:T.DoubleSide,depthTest:false,depthWrite:false,toneMapped:false}));
      tip.renderOrder=10;tineGuide.add(tip);
    }
    const pockets=new T.Group(), pocketColor=new T.LineBasicMaterial({color:0x3ad7aa,depthTest:false,depthWrite:false});
    for(const side of [-1,1]){
      const corners=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[-.5,-.5]];
      const g=new T.BufferGeometry().setFromPoints(corners.map(([x,z])=>new T.Vector3(x,0,z)));
      const line=new T.Line(g,pocketColor);line.renderOrder=8;line.userData.side=side;pockets.add(line);
    }
    pockets.visible=false;scene.add(pockets);
    const entryRails=new T.Group();
    const railMat=new T.LineDashedMaterial({color:0xd9f6ff,dashSize:.12,gapSize:.07,depthTest:false,depthWrite:false});
    for(const side of [-1,1]){
      const g=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(0,0,1)]);
      const line=new T.Line(g,railMat);line.computeLineDistances();line.renderOrder=8;line.userData.side=side;entryRails.add(line);
    }
    entryRails.visible=false;scene.add(entryRails);
    const vehicleLabel=world.sign(rig.truck,'自車',.68,.28,0,2.28,-.34,'#173a34','#fff7df',Math.PI,true);
    vehicleLabel.visible=false;
    const rearMarks=new T.Group();
    const rearMarkMaterial=new T.MeshBasicMaterial({color:0xffcf6a,depthWrite:false,toneMapped:false});
    for(const distance of [.5,1]){
      const strip=new T.Mesh(new T.PlaneGeometry(1.15,.035),rearMarkMaterial);
      strip.rotation.x=-Math.PI/2;strip.position.set(0,.022,YardChassis.stern-distance);rearMarks.add(strip);
    }
    rig.truck.add(rearMarks);rearMarks.visible=false;
    // One reusable marker for the floor, the overhead camera and the fork-tip camera.
    const destination=new T.Group(),footprint=new T.Group();
    const blue=new T.MeshBasicMaterial({color:0x35beff,toneMapped:false});
    const waterBlue=new T.Color(0x1496dd),iceBlue=new T.Color(0x82e6ff);
    for(const side of [-1,1])for(const across of [false,true]){
      const bar=new T.Mesh(new T.BoxGeometry(1,1,1),blue);
      if(across){bar.scale.set(1,.012,.07);bar.position.z=side*.5;}
      else{bar.scale.set(.07,.012,1);bar.position.x=side*.5;}
      footprint.add(bar);
    }
    destination.add(footprint);
    const tag=document.createElement('canvas');tag.width=256;tag.height=96;
    const ink=tag.getContext('2d');ink.fillStyle='#075477';ink.fillRect(3,3,250,68);
    ink.strokeStyle='#d8f5ff';ink.lineWidth=4;ink.strokeRect(3,3,250,68);
    ink.fillStyle='#fff';ink.textAlign='center';ink.font='bold 43px sans-serif';ink.fillText(window.arcadeText('置き場所'),128,53);
    ink.fillStyle='#35beff';ink.beginPath();ink.moveTo(109,71);ink.lineTo(147,71);ink.lineTo(128,95);ink.fill();
    const texture=new T.CanvasTexture(tag);texture.colorSpace=T.SRGBColorSpace;
    const flag=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false,depthWrite:false,toneMapped:false}));
    flag.center.set(.5,0);flag.scale.set(1.32,.50,1);flag.renderOrder=4;
    destination.add(flag);scene.add(destination);destination.visible=false;
    const orange=new T.MeshBasicMaterial({color:0xff992f,toneMapped:false});
    const pickupArrow=new T.Group(),shaft=new T.Mesh(new T.CylinderGeometry(.055,.055,.27,12),orange);
    const tip=new T.Mesh(new T.ConeGeometry(.16,.22,16),orange);
    tip.rotation.x=Math.PI;tip.position.y=.11;shaft.position.y=.355;pickupArrow.add(tip,shaft);
    const halo=new T.Mesh(new T.RingGeometry(.20,.25,32),orange);
    halo.rotation.x=-Math.PI/2;scene.add(halo);
    scene.add(pickupArrow);pickupArrow.visible=false;
    let target=null;
    let miniTime=-Infinity;
    let rearDown=false;
    $('rearMode').onclick=()=>{
      rearDown=!rearDown;miniTime=-Infinity;
      $('rearCaption').textContent=rearDown?'後方・足元':'後方・通路';
      $('rearMode').textContent=rearDown?'通路へ':'足元へ';
      $('rearMode').setAttribute('aria-label',rearDown?'後方の通路を見る':'後方の足元を見る');
    };
    const marks=new T.Group();scene.add(marks);
    function marksForStage(){
      for(const m of [...marks.children]){marks.remove(m);m.geometry.dispose();m.material.dispose();}
      for(const c of sim.cargo){
        const pts=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,z])=>new T.Vector3(x*(c.w/2+.045),0,z*(c.d/2+.045)));
        const m=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xf3c249,depthTest:false}));
        m.renderOrder=6;m.userData.c=c;marks.add(m);
      }
    }
    function setStage(item){
      if(sim)for(const c of sim.cargo)WorksCargo.remove(c,scene);
      stage=item;const layout=WorksLayout(stage);world.setStage(stage,layout);
      sim=WorksSimulation(stage,stage.loads.map(d=>WorksCargo.create(stage,d,world)),rig,layout,sound.effect);
      view=0;orbit=.64;feedback='';target=null;marksForStage();miniTime=-Infinity;hudNext=0;
    }
    function clear(){keys.clear();touches.clear();pressEdges.clear();heldLevel=false;drag=null;
      if(!watch){resetLook();if(sim){sim.s.speed=0;sim.s.accelerator=0;sim.s.brakePedal=0;}}
      document.querySelectorAll('.active').forEach(b=>b.classList.remove('active'));acc=0;
    }
    function switchScreen(name){
      clear();screen=name;$('panel').classList.toggle('opening',name==='menu');const playing=name==='play';$('panel').hidden=playing;
      for(const id of ['hud','meters'])$(id).hidden=!playing;
      $('touch').hidden=!playing||!!watch;$('submit').hidden=!!watch;
      $('watchTools').hidden=!playing||!watch;$('reset').textContent=watch?'観戦終了':'やり直す';
      $('monitors').hidden=!playing||!settings.monitors||view===2;
      for(const id of ['pause','reset','brief','view','headlights'])$(id).hidden=!run;
      $('pause').textContent=playing?'一時停止':'再開';$('pause').disabled=!playing&&!['pause','help','book','check'].includes(name);
      $('headlights').disabled=!playing;$('headlights').setAttribute('aria-pressed',String(settings.headlights));
      $('view').disabled=!playing;$('brief').disabled=!playing;$('help').disabled=name==='result';
      if(!playing)sound.update(sim.s,false);
      if(playing){canvas.focus({preventScroll:true});refreshHUD();}
    }
    function menu(){
      watch=null;run=false;switchScreen('menu');const content=U.panel('一人用 3D荷役ゲーム','Forklift Works');
      const titleLogo=document.querySelector('header .brand img').cloneNode();titleLogo.src='forklift-works.svg';$('title').replaceChildren(titleLogo);
      content.append(el('p','爪を合わせ、荷物を持ち上げ、置く順番を決める。挑戦する仕事を選んでください。'),
        choice('トラック積み込み職人','後方扉から出せる順に、配送便を組み立てる。',()=>select('A')),
        choice('倉庫テトリス','通路と仮置き場を使い、出庫まで見越して収納する。',()=>select('B')),
        choice('自動運転を眺める','積み込みから倉庫の出庫まで、全6ステージを続けて観戦。',()=>startWatching(stages[0])));
      buttons(button('操作と設定',()=>help('menu')));
    }
    function select(m){
      mode=m;switchScreen('select');const content=U.panel('ステージ選択',m==='A'?'トラック積み込み職人':'倉庫テトリス');
      for(const item of stages.filter(s=>s.mode===m)){
        const r=records[item.id];content.append(choice(item.id+'　'+item.name,item.loads.length+'個　'+(r?'自己ベスト '+r.score+'点 ／ '+U.time(r.time):item.brief),()=>{setStage(item);book(false);}));
      }buttons(button('モード選択',menu));
    }
    function startWatching(item){
      const cameraView=watch?view:0,cameraAngle=watch?orbit:1.04;
      if(!watch){playbackRate=1;resetLook();}
      setStage(item);mode=item.mode;view=cameraView;orbit=cameraAngle;
      const driver=WorksAutoDrive(sim);watch={driver,inputs:driver.mission()};
      $('watchRate').textContent=playbackRate+'倍速';
      run=true;play();
    }
    function nextWatchStage(){startWatching(stages[(stages.indexOf(stage)+1)%stages.length]);}
    $('watchNext').onclick=nextWatchStage;
    $('watchRate').onclick=()=>{
      playbackRate=playbackRate===1?2:1;
      $('watchRate').textContent=playbackRate+'倍速';
    };
    function physicsStep(){
      if(!watch){sim.tick(1/60,input());return;}
      try{
        const step=watch.inputs.next();
        if(step.done){nextWatchStage();return;}
        if(step.value.drive)sim.s.gear=Math.sign(step.value.drive);
        sim.tick(1/60,step.value);
      }catch(error){
        switchScreen('watchError');
        U.panel(stage.id+'　'+stage.name,'自動運転が停止しました').append(el('p',error.message));
        buttons(button('もう一度観戦',()=>startWatching(stage)),button('次のステージ',nextWatchStage),button('観戦終了',menu));
      }
    }
    function book(active){
      switchScreen(active?'book':'briefing');const content=U.panel('作業指示　'+stage.id,stage.name,true);
      const task=WorksRules.placement(stage,sim.cargo,sim.s);
      content.append(el('p',stage.brief),el('p',(stage.mode==='A'?'配送順　':'出庫予約　')+stage.order.join(' → ')+'　／　'+(stage.mode==='A'?'荷台 ':'保管エリア ')+stage.area.w.toFixed(2)+' × '+stage.area.d.toFixed(2)+' m'));
      if(active){
        const guide=[$('hint').textContent,$('near').textContent].filter(Boolean).join(' ／ ');
        if(guide)content.prepend(el('p',guide));
      }
      if(!active && task){
        const details=el('details');details.append(el('summary','荷物一覧（'+sim.cargo.length+'個）'),U.cargoTable(stage,sim.cargo,sim.s));
        content.append(U.firstMove(stage,sim.cargo,sim.s,task),details);
      }else content.append(U.manifest(stage,sim.cargo,sim.s.mark,sim.s,task));
      content.append(el('p','枠内寸法・耐荷重はこのゲームの規則です。','footnote'));
      if(!active){buttons(button('作業開始',()=>{run=true;settings.assist=read('options').assist??stage.aid;play();},'primary'),button('このステージから観戦',()=>startWatching(stage)),button('ステージ選択',()=>select(mode)));}
      else if(watch)buttons(button('観戦に戻る',play,'primary'));
      else {
        buttons(button('作業に戻る',play,'primary'),button('補修する（仮置き区画）',repair));
        if(sim.s.phase==='out'&&!sim.s.sent.length)buttons(button('収納を見直す',()=>{
          sim.s.phase='store';sim.s.storage=null;sim.s.notice='収納を見直し、もう一度収納完了を押してください';play();
        }));
      }
    }
    function play(){sound.unlock();switchScreen('play');}
    function help(from){
      opening=from;switchScreen('help');const c=U.panel('操作と設定','運転と荷役');
      const dl=el('dl');
      const driving=[['↑ ↓ ／ W S','前進・後退の加速'],['← → ／ A D','後輪で操舵'],['X ／ Z ／ Space','前後進の切替 ／ 加速 ／ ブレーキ'],['E ／ Q','爪を上げる ／ 下げる'],['R ／ F ／ G','後傾 ／ 前傾 ／ 水平に戻す']];
      for(const [a,b] of [...(watch?[]:driving),['H','前照灯の点灯・消灯'],['V ／ Esc','視点切替 ／ 一時停止'],['J ／ L・I ／ M','運転席で左右・上下を見る。Kで正面に戻ります。画面をドラッグしても見回せます。']])dl.append(el('dt',a),el('dd',b));
      c.append(dl,el('p',watch?'左下で等速と2倍速を切り替えられます。作業を終えると次のステージへ進みます。':'走行・昇降・傾斜は同時に操作できます。Gは爪を水平に合わせたい時に使えます。タッチは十字ボタンの上下で前後進、左右で操舵。ゲームパッドの十字キーも同じです。'),
        U.options(settings,(k,v)=>{settings[k]=v;write('options',settings);sound.unlock();sound.volume();setQuality();}));
      buttons(button(from==='play'?(watch?'観戦に戻る':'作業に戻る'):'戻る',()=>{if(from==='play')play();else if(from==='pause')pause();else if(from==='select')select(mode);else if(from==='briefing')book(false);else if(from==='book')book(true);else menu();},'primary'));
    }
    function pause(){
      switchScreen('pause');U.panel(stage.id+'　'+stage.name,'一時停止');
      if(watch){buttons(button('観戦を再開',play,'primary'),button('操作と設定',()=>help('pause')),button('観戦終了',menu));return;}
      buttons(button('作業に戻る',play,'primary'),button('操作と設定',()=>help('pause')),button('やり直す',restart),button('モード選択',menu));
    }
    function restart(){
      switchScreen('restart');const c=U.panel(stage.id,'最初からやり直す');c.append(el('p','このステージを初期配置に戻します。'));
      buttons(button('やり直す',()=>{setStage(stage);run=true;play();},'primary'),button('戻る',play));
    }
    function repair(){
      const n=sim.repair();feedback=n?n+'個を補修しました':'傷んだ荷物を青い仮置き枠へ降ろしてください';play();
    }
    function check(){
      if(watch)return;
      const r=sim.submit();if(r.next){feedback='収納を記録しました。次は '+stage.order[0]+' を黄枠へ';play();return;}
      switchScreen(r.ok?'result':'check');
      const c=U.panel(stage.id+'　'+stage.name,r.ok?'作業完了':'配置を確認',true);
      if(r.ok){
        const t=sim.s.stats.time,old=records[stage.id]||{};
        records[stage.id]={score:Math.max(old.score||0,r.score),time:Math.min(old.time??Infinity,t)};write('records',records);
        c.append(el('strong',r.score+' / 100','result'),el('p',U.time(t)+'　／　'+Math.round(sim.s.stats.distance)+' m　／　自己ベスト '+records[stage.id].score+'点・最短 '+U.time(records[stage.id].time)));
      }
      for(const line of [...r.errors,...r.warnings])c.append(el('div',line,'issue'));
      const grid=el('div',null,'briefgrid'),table=el('table');
      for(const row of r.rows){const tr=table.insertRow();tr.append(el('td',row.label),el('td',row.score+' / '+row.max));}
      grid.append(table,U.map(stage,sim.cargo,r.ids,sim.s));c.append(grid,U.cargoTable(stage,sim.cargo,sim.s));
      if(stage.mode==='B')c.append(el('p','保管時の床占有率 '+Math.round(r.util*100)+'% ／ 容積利用率 '+Math.round(r.volumeUse*100)+'%（通路を除く）','footnote'));
      if(r.ok){buttons(button('もう一度',()=>{setStage(stage);play();},'primary'),button('ステージ選択',()=>{run=false;select(mode);}));}
      else buttons(button('続けて直す',()=>{view=2;play();},'primary'),button('補修する（仮置き区画）',repair));
    }
    function nextView(){
      view=(view+1)%3;resetLook();miniTime=-Infinity;
      $('monitors').hidden=!settings.monitors||view===2;refreshHUD();
    }
    $('view').onclick=nextView;$('pause').onclick=()=>screen==='play'?pause():play();$('reset').onclick=()=>watch?menu():restart();
    $('submit').onclick=check;$('brief').onclick=()=>book(true);$('help').onclick=()=>{if(screen!=='help')help(screen);};
    function gear(){if(screen==='play'&&!watch){sim.s.gear*=-1;refreshHUD();}}
    $('touchGear').onclick=gear;
    function toggleHeadlights(){
      settings.headlights=!settings.headlights;
      $('headlights').setAttribute('aria-pressed',String(settings.headlights));write('options',settings);
    }
    $('headlights').onclick=toggleHeadlights;
    const keyOf=e=>['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)?e.key:
      e.code||({' ':'Space',Up:'ArrowUp',Down:'ArrowDown',Left:'ArrowLeft',Right:'ArrowRight'}[e.key]||(/^[a-z]$/i.test(e.key)?'Key'+e.key.toUpperCase():e.key));
    const inputs=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyX','KeyZ','KeyE','KeyQ','KeyR','KeyF','KeyG','KeyV','KeyH'];
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,select'))return;
      const code=keyOf(e);
      if(screen!=='play'&&code.startsWith('Arrow')){
        const buttons=Array.from($('panel').querySelectorAll('button:not(:disabled)'));
        if(buttons.length){
          e.preventDefault();const direction=['ArrowUp','ArrowLeft'].includes(code)?-1:1,index=buttons.indexOf(document.activeElement);
          buttons[index<0?(direction>0?0:buttons.length-1):(index+direction+buttons.length)%buttons.length].focus();
        }return;
      }
      if(code==='Escape'&&!e.repeat&&run){if(screen==='play')pause();else if(['help','pause','book','check','restart'].includes(screen))play();return;}
      if(screen==='play'&&view===1&&Object.hasOwn(cabDirections,code)){
        e.preventDefault();if(!e.repeat)lookToward(cabDirections[code]);return;
      }
      if(screen!=='play'||!inputs.includes(code))return;e.preventDefault();sound.unlock();
      if(code==='KeyV'){if(!e.repeat)nextView();return;}
      if(code==='KeyH'){if(!e.repeat)toggleHeadlights();return;}if(watch)return;
      if(code==='KeyX'){if(!e.repeat)gear();return;}
      keys.add(code);paintControl(code);if(!e.repeat)pressEdges.add(code);if(code==='KeyG')heldLevel=true;
    });
    const controls=new Map(Array.from(document.querySelectorAll('[data-key]'),b=>[b.dataset.key,b]));
    const keyboardAliases={KeyW:'ArrowUp',KeyS:'ArrowDown',KeyA:'ArrowLeft',KeyD:'ArrowRight'};
    function paintControl(code){
      const name=keyboardAliases[code]||code;
      const pressed=Array.from(keys).some(k=>(keyboardAliases[k]||k)===name)||Array.from(touches.values()).includes(name);
      controls.get(name)?.classList.toggle('active',pressed);
    }
    window.addEventListener('keyup',e=>{const code=keyOf(e);keys.delete(code);paintControl(code);});
    function suspend(){
      if(watch){
        // A visible spectator window can keep playing on a second display.
        drag=null;
        if(document.hidden){acc=0;last=0;sound.update(sim.s,false);}
        return;
      }
      if(screen==='play')pause();else clear();
    }
    window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();});
    for(const b of document.querySelectorAll('[data-key]')){
      b.onpointerdown=e=>{if(screen!=='play')return;e.preventDefault();sound.unlock();b.setPointerCapture(e.pointerId);touches.set(e.pointerId,b.dataset.key);pressEdges.add(b.dataset.key);if(b.dataset.key==='KeyG')heldLevel=true;b.classList.add('active');};
      b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{touches.delete(e.pointerId);paintControl(b.dataset.key);};
    }
    canvas.onpointerdown=e=>{
      if(screen!=='play'||view===2||drag||e.button!==0)return;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
      if(view===0)orbit-=dx*.008;
      else lookToward({yaw:wantedYaw-dx*Math.PI/Math.min(640,canvas.clientWidth),pitch:wantedPitch-dy*2/Math.min(580,canvas.clientHeight)});
    };
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
    for(const m of screens)m.node.onclick=()=>{
      const enlarge=!m.node.classList.contains('zoom');
      for(const s of screens){
        const selected=s===m&&enlarge;s.node.classList.toggle('zoom',selected);
        s.node.setAttribute('aria-pressed',String(selected));s.node.hidden=enlarge&&!selected;
      }
      miniTime=-Infinity;
    };
    function input(){
      let pad;
      try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard');}catch(_){}
      const pads={ArrowUp:12,ArrowDown:13,ArrowLeft:14,ArrowRight:15,Space:6,KeyZ:7,KeyE:3,KeyQ:0,KeyR:5,KeyF:4,KeyG:2};
      const down=k=>pressEdges.has(k)||keys.has(k)||Array.from(touches.values()).includes(k)||!!pad?.buttons[pads[k]]?.pressed;
      const f=down('ArrowUp')||down('KeyW'),r=down('ArrowDown')||down('KeyS');
      if(f!==r)sim.s.gear=f?1:-1;
      if(down('KeyG'))heldLevel=true;
      if(down('KeyR')||down('KeyF')||Math.abs(sim.s.tilt)<.001)heldLevel=false;
      return {drive:(f||r||down('KeyZ'))&&!(f&&r)?sim.s.gear:0,brake:down('Space'),
        steer:(Number(down('ArrowRight')||down('KeyD'))-Number(down('ArrowLeft')||down('KeyA')))||(Math.abs(pad?.axes[0]||0)>.16?pad.axes[0]:0),
        raise:Number(down('KeyE'))-Number(down('KeyQ')),tilt:Number(down('KeyR'))-Number(down('KeyF')),level:heldLevel};
    }
    function showCargoEvent(s,completed,total,next){
      const box=$('cargoFeedback'),event=s.cargoEvent;
      if(!event){if(box.firstChild)box.replaceChildren();return;}
      const c=event.c,health=U.conditionText(c);
      let tone,title,detail;
      if(event.type==='damage'){
        tone='issue';title=c.damage>=1?'重大な破損':'傷がつきました';
        detail=event.reason+' ／ '+(c.damage>=1?'仮置き区画で補修':health);
      }else{
        const pos=WorksRules.cargoPosition(stage,sim.cargo,s,c);
        tone=c.damage>=1?'issue':pos.kind;title=pos.label;detail=[pos.detail,health].filter(Boolean).join(' ／ ');
      }
      let headline=c.id+'　'+title;
      if(event.type==='drop'&&completed.includes(c)){
        headline=completed.length+'つ目完了！　'+c.id;
        const followup=completed.length===total?(watch?'全'+total+'個完了':'「'+$('submit').textContent+'」で確認'):
          next&&next!==c?'次は '+next.id:'';
        detail=[title,health,followup].filter(Boolean).join(' ／ ');
      }
      if(box.dataset.tone===tone && box.firstChild?.textContent===window.arcadeText(headline) && box.lastChild?.textContent===window.arcadeText(detail))return;
      box.dataset.tone=tone;box.replaceChildren(el('strong',headline),el('small',detail));
    }
    function refreshHUD(){
      const s=sim.s,out=s.phase==='out';
      rig.updateGauge(s);
      const completed=sim.cargo.filter(c=>c.damage<1&&(!out||s.sent.includes(c.id))&&WorksRules.cargoPosition(stage,sim.cargo,s,c).kind==='ok');
      const n=completed.length,total=out?stage.order.length:sim.cargo.length;
      $('stageName').textContent=(watch?'観戦　':'')+stage.id+'　'+stage.name;
      $('count').textContent=n+' / '+total+(out?' 出庫':stage.mode==='A'?' 積載':' 収納');
      $('submit').textContent=s.phase==='out'?'出庫完了':stage.mode==='A'?'積み込み完了':'収納完了';
      $('view').textContent='視点：'+camNames[view];$('gear').textContent=s.gear<0?'後退':'前進';
      $('cabLook').hidden=view!==1;
      $('speed').textContent=(Math.abs(s.speed)*3.6).toFixed(1)+' km/h';
      $('fork').textContent=Math.max(0,(s.lift-sim.floorLift(s.tilt))*Math.cos(s.tilt*Math.PI/180)).toFixed(2)+' m ／ '+s.tilt.toFixed(1)+'°';$('clock').textContent=U.time(s.stats.time);
      let title=s.phase==='out'?'出庫　'+(WorksRules.nextOutbound(stage,s.sent)||'確認'):'荷受け',hint='';
      if(s.held){title='搬送　'+s.held.c.id;hint='青枠へ運び、荷物を支持面に置く';}
      else if(s.insert){title='奥まで差し込み済み';hint='「上げる」で持ち上げる';}
      else if(s.nearest&&!s.approach)hint='パレットの正面に合わせる';
      else if(s.nearest){hint=s.tilt!==0?'爪の角度と高さを開口に合わせる':'爪先映像で開口を合わせて、ゆっくり前進';}
      else hint='矢印の荷物へ';
      if(out&&n===stage.order.length){title='出庫を確認';hint='出庫完了で採点';}
      if(stage.mode==='B'&&s.phase==='store'&&!s.held&&!s.insert&&s.accepted<sim.cargo.length)
        title='入荷　'+sim.cargo[s.accepted].id;
      if(s.contact){title=s.contact;hint='';}
      if(!s.held&&!s.insert&&s.approach&&Math.abs(s.tilt)>.5&&!s.contact&&settings.assist && (stage.mode==='A'||s.phase==='out'||s.nearest===sim.cargo[s.accepted])){
        title='パレットの開口に合わせる';hint='「水平」で爪の角度を合わせられます';
      }
      target=WorksRules.placement(stage,sim.cargo,s);
      showCargoEvent(s,completed,total,target?.c);
      let direction='';
      if(target){
        const from=s.held?.c||s,dx=target.x-from.x,dz=target.z-from.z,range=Math.hypot(dx,dz);
        const turn=Math.atan2(dx,dz)-s.yaw,bearing=Math.atan2(Math.sin(turn),Math.cos(turn));
        const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(bearing/(Math.PI/4))+16)%8];
        const height=target.y?'（'+Math.round(target.y*100)+'cm）':'';
        direction=target.label+height+'　'+(target.exact?arrow+' '+range.toFixed(1)+'m':'空きを作る');
        if(settings.assist&&s.held&&range>2.5&&sim.loadClearance()>.23)
          hint='Qで少し下げる　搬送中の荷底は床から10〜15 cmが目安';
        if(target.overZone){
          direction=target.label+height+'　枠内';
          hint='荷物が支持面に載るまで下げる';
        }
      }
      const guide=sim.forkGuide(s.held?.c||target?.c||null);
      if(!s.held&&guide.c){
        const o=guide.offset,range=Math.hypot(o.side,o.ahead);
        if(!settings.assist||o.ahead<.4||range>5||guide.angle>.52||Math.abs(guide.side)>1.5){
          const arrow=['↑','↖','←','↙','↓','↘','→','↗'][(Math.round(Math.atan2(o.side,o.ahead)/(Math.PI/4))+8)%8];
          direction=guide.c.id+'　'+arrow+' '+range.toFixed(1)+'m';
        }else{
          const lateral=Math.round(Math.abs(guide.side)*100);
          const where=lateral<=3?'正面':'入口は'+(guide.side>0?'左':'右')+lateral+'cm';
          const gap=Math.round(guide.gap*100);
          const depth=s.insert===guide.c&&guide.clear?'差込完了':gap>0?'爪先から '+gap+'cm':
            s.depth>.01&&guide.clear?'差込 '+Math.round(s.depth*100)+'%':'爪先は入口付近';
          direction=where+' ／ '+depth;
        }
        if(guide.c!==s.nearest&&!s.contact){
          title=(s.phase==='out'?'出庫　':'荷受け　')+guide.c.id;hint='矢印の荷物の正面へ';
        }
        if(settings.assist&&!s.contact&&guide.status.startsWith('入口')){
          title='入口の正面に合わせる';hint='真上映像の白い破線に左右の爪を合わせる';
        }
      }
      $('destination').textContent=direction;
      $('driveIntent').textContent=s.intent||'';
      $('action').textContent=title;$('hint').textContent=feedback||s.notice||((settings.assist||target?.overZone)?hint:'');
      $('hint').classList.toggle('notice',!!(feedback||s.notice));
      if(watch){$('action').textContent=watch.driver.activity||'自動運転を開始';$('hint').textContent='';}
      $('depth').textContent=settings.assist?guide.status:s.held?'保持中':s.insert?'差込完了':'';
      $('depth').classList.toggle('ready',guide.clear);
      const c=guide.c;
      $('near').textContent=c?c.icon+' '+c.id+'　'+c.dest+' ／ '+c.kg+' kg'+' ／ '+U.conditionText(c):'';
    }
    function setQuality(){
      const low=settings.quality==='low', high=settings.quality==='high',base=Math.min(devicePixelRatio,high?1.8:1.25);
      renderer.setPixelRatio(low?Math.min(1,devicePixelRatio)*.8:base*(high?1:qualityScale));renderer.shadowMap.enabled=!low;
      resize();
    }
    function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();miniTime=-Infinity;}}
    // Frame the truck in the visible space next to (or above) the opening menu.
    let openingFrame=null;
    function measureOpening(){
      if(screen!=='menu')return;
      const view=canvas.getBoundingClientRect(),panel=$('panel').getBoundingClientRect();
      if(!view.width||!panel.width)return;
      const portrait=panel.width>view.width*.72;
      const left=portrait?0:WorksClamp((panel.right-view.left)/view.width,0,.9);
      const bottom=portrait?WorksClamp((panel.top-view.top)/view.height,.10,1):1;
      openingFrame={x:left+(1-left)*(portrait?.53:.51),y:bottom*.5,
        distance:Math.max(4.7,3.95/(.808*camera.aspect*(1-left)*.92),3.14/(.808*bottom*.91))};
    }
    new ResizeObserver(()=>{resize();measureOpening();}).observe(canvas);
    new ResizeObserver(measureOpening).observe($('panel'));
    const pos=new T.Vector3(),look=new T.Vector3(),dir=(a,f)=>[Math.sin(a)*f,Math.cos(a)*f];
    function drawMonitors(now){
      if($('monitors').hidden)return;
      if(now-miniTime>(settings.quality==='low'?165:100)){
        miniTime=now;
        for(const [i,m] of screens.entries()){
          if(m.node.hidden)continue;
          const cam=cameraViews[i],aspect=m.node.clientWidth/Math.max(1,m.node.clientHeight);
          const width=Math.min(640,Math.max(128,Math.round(m.node.clientWidth*renderer.getPixelRatio())));
          if(m.image.width!==width||m.image.height!==Math.round(width/aspect))m.image.setSize(width,Math.round(width/aspect));
          const showAssist=assist.visible,showMarks=marks.visible;
          if(i===0){
            assist.visible=false;marks.visible=false;
            const guide=sim.forkGuide(sim.s.held?.c||target?.c||null),o=guide.offset;
            // Pull back during approach. At the mouth the openings and the two tips fill the window.
            const wide=o?Math.max(T.MathUtils.smoothstep(guide.gap,.24,.95),
              T.MathUtils.smoothstep(Math.abs(guide.side),.09,.24),T.MathUtils.smoothstep(guide.angle,.12,.42)):sim.s.held?0:1;
            const near=T.MathUtils.lerp(.82,-2.05,wide);
            const far=T.MathUtils.lerp(guide.far,WorksClamp((o?.ahead||0)+(guide.c?.d||1)*.7+.24,3.2,7.5),wide);
            const half=Math.max((far-near)/2,wide*Math.min(3.8,Math.abs(o?.side||0)+(guide.c?.w||1)*.65+.12)/aspect);
            cam.top=half;cam.bottom=-half;cam.left=-half*aspect;cam.right=half*aspect;cam.updateProjectionMatrix();
            rig.truck.localToWorld(aim.set(0,.1,(far+near)/2));cam.position.copy(aim);cam.position.y+=Math.max(3.5,sim.s.lift+2);
            vehicleLabel.visible=!!o&&wide>.62&&settings.assist;
            vehicleLabel.scale.setScalar(Math.max(1,10*2*half/(.28*m.node.clientHeight)));
            $('forkCaption').textContent=wide>.62?'車体・真上':'爪先・真上';
            pockets.visible=!!guide.c&&!sim.s.held&&settings.assist;
            entryRails.visible=pockets.visible&&Math.abs(o.side)<2&&o.ahead>0;
            if(pockets.visible){
              const c=guide.c,gap=c.w*.43-.108;pockets.position.set(c.x,c.y+.077,c.z);pockets.rotation.y=c.angle;
              pocketColor.color.set(guide.clear?'#53efa8':'#ff9955');
              for(const line of pockets.children){line.scale.set(gap,1,c.d);line.position.x=line.userData.side*c.w*.215;}
              entryRails.position.copy(pockets.position);entryRails.rotation.y=c.angle;
              for(const line of entryRails.children){
                line.position.set(line.userData.side*c.w*.215,0,guide.mouthZ);line.scale.z=Math.sign(guide.mouthZ)*1.35;
              }
            }
            cam.up.set(Math.sin(sim.s.yaw),0,Math.cos(sim.s.yaw));cam.lookAt(aim);
            tineGuide.visible=settings.assist;
          }else{
            cam.aspect=aspect;cam.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(rearDown?38:50))/aspect));cam.updateProjectionMatrix();
            rig.truck.localToWorld(cam.position.set(0,1.86,YardChassis.stern-(rearDown?.04:.10)));
            cam.lookAt(rig.truck.localToWorld(aim.set(0,rearDown?0:.73,rearDown?-2.62:-6.85)));
            rearMarks.visible=rearDown&&settings.assist;
          }
          renderer.setRenderTarget(m.image);renderer.render(scene,cam);
          tineGuide.visible=pockets.visible=entryRails.visible=vehicleLabel.visible=rearMarks.visible=false;
          assist.visible=showAssist;marks.visible=showMarks;
        }
        renderer.setRenderTarget(null);
      }
      const base=canvas.getBoundingClientRect();
      renderer.autoClear=false;renderer.setScissorTest(true);
      for(const m of screens){if(m.node.hidden)continue;const r=m.node.getBoundingClientRect(),x=r.left-base.left+2,y=base.bottom-r.bottom+2,w=Math.max(1,r.width-4),h=Math.max(1,r.height-4);
        renderer.setViewport(x,y,w,h);renderer.setScissor(x,y,w,h);renderer.render(m.overlay,flat);}
      renderer.setScissorTest(false);renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight);renderer.autoClear=true;
    }
    function render(now){
      const s=sim.s,playing=screen==='play',cab=playing&&view===1,above=run&&view===2;
      rig.draw(s,cab,cabYaw,settings.headlights);exhaust(s,playing,reducedMotion.matches);world.ceiling.visible=!above;
      const guideMarks=above||settings.assist,event=s.cargoEvent,tone=$('cargoFeedback').dataset.tone;
      const next=s.phase==='out'?WorksRules.nextOutbound(stage,s.sent):null;
      marks.visible=playing&&(guideMarks||!!event);
      for(const m of marks.children){
        const c=m.userData.c,bad=s.mark.includes(c.id),recent=event?.c===c;
        m.visible=recent||(guideMarks&&(bad||c===(target?.c||s.nearest)||c.id===next));
        m.position.set(c.x,c.y+c.h+.015,c.z);m.rotation.y=c.angle;
        m.material.color.set(recent?(tone==='ok'?'#38c687':tone==='issue'?'#f37440':'#67b9e6'):bad?'#e36b36':'#e9bb49');
      }
      const wave=reducedMotion.matches ? .5 : (1-Math.cos(s.stats.time*Math.PI))/2;
      pickupArrow.visible=halo.visible=playing&&!!target&&!s.held&&(settings.assist||above);
      if(pickupArrow.visible){
        const c=target.c,top=c.y+c.h;
        pickupArrow.position.set(c.x,top+.10+.16*wave,c.z);
        halo.position.set(c.x,top+.025,c.z);halo.scale.setScalar(1+.36*wave);
      }
      destination.visible=playing&&!!target&&(above||!!s.held||settings.assist);
      if(destination.visible){
        destination.position.set(target.x,target.y+.038,target.z);footprint.scale.set(target.w,1,target.d);
        blue.color.lerpColors(waterBlue,iceBlue,wave);
        flag.visible=!above;flag.position.y=.16+.15*wave;
      }
      assist.visible=playing&&settings.assist&&!s.held&&!above;
      camera.up.set(0,1,0);camera.fov=cab?77:44;
      if(camera.view?.enabled)camera.clearViewOffset();
      if(screen==='menu'&&openingFrame){
        const f=openingFrame,angle=s.yaw-2.31;
        look.set(s.x+.16*Math.sin(s.yaw),1.11,s.z+.16*Math.cos(s.yaw));
        pos.set(-Math.sin(angle),.30,-Math.cos(angle)).normalize();
        camera.position.copy(look).addScaledVector(pos,f.distance);
        const w=canvas.clientWidth,h=canvas.clientHeight;
        camera.setViewOffset(w,h,(.5-f.x)*w,(.5-f.y)*h,w,h);
      }else if(above){
        // Leave room around the forks and the rear swing, including on narrow screens.
        const halfSpan=Math.max(4.75,3.3/camera.aspect);
        const height=rig.guardTop+halfSpan/Math.tan(rad(camera.fov/2));
        camera.position.set(s.x,height,s.z);look.set(s.x,0,s.z);camera.up.set(0,0,1);
      }else if(cab){
        const eye=rig.driver.eye;
        rig.truck.localToWorld(camera.position.copy(eye));
        // Look slightly down at the forks when facing forward, closer to level for a side check.
        const range=3.25-eye.z,front=Math.max(0,Math.cos(cabYaw));
        const drop=T.MathUtils.lerp(.14*range,eye.y-.60,front);
        const pitch=WorksClamp(cabPitch-Math.atan2(drop,range),rad(-70),rad(58));
        look.set(eye.x+Math.sin(cabYaw)*Math.cos(pitch),eye.y+Math.sin(pitch),eye.z+Math.cos(cabYaw)*Math.cos(pitch));
        rig.truck.localToWorld(look);
      }
      else{
        const hero=!run,angle=s.yaw+(hero?-2.31:orbit),v=dir(angle,hero?-5.2:-5.4);
        camera.position.set(s.x+v[0],hero?2.48:2.92,s.z+v[1]);const l=dir(s.yaw,.48);look.set(s.x+l[0],1.02,s.z+l[1]);
        if(watch)camera.position.z=WorksClamp(camera.position.z,-15.1,15.1);
        if(hero&&camera.aspect>1.2){const right=pos.set(l[1],0,-l[0]);look.addScaledVector(right,-1.35);}
      }
      camera.lookAt(look);camera.updateProjectionMatrix();rig.drawMirrors(cab);renderer.render(scene,camera);drawMonitors(now);
    }
    setStage(stages[0]);setQuality();menu();
    function frame(now){
      if(watch&&document.hidden){last=0;requestAnimationFrame(frame);return;}
      const elapsed=last?Math.min(.14,(now-last)/1000):0;last=now;
      if(screen==='play'){
        if(view===1&&(cabYaw!==wantedYaw||cabPitch!==wantedPitch)){
          cabPitch=T.MathUtils.damp(cabPitch,wantedPitch,14,elapsed);
          if(Math.abs(wantedPitch-cabPitch)<.0005)cabPitch=wantedPitch;
          cabYaw=T.MathUtils.damp(cabYaw,wantedYaw,14,elapsed);
          if(Math.abs(wantedYaw-cabYaw)<.0005)cabYaw=wantedYaw;
        }
        acc+=elapsed*(watch?playbackRate:1);
        while(acc>=1/60&&screen==='play'){acc-=1/60;physicsStep();pressEdges.clear();}
        if(now>=hudNext){refreshHUD();hudNext=now+90;if(feedback&&Math.abs(sim.s.speed)>.15)feedback='';}
      }
      sound.update(sim.s,screen==='play'&&!document.hidden);
      if(elapsed>0){averaged=.965*averaged+.035*elapsed;if(settings.quality==='auto'&&now>2000 && now-lastQuality>2200){
        const scale=WorksClamp(qualityScale+(averaged>.039?-.12:averaged<.018?.06:0),.55,1);
        if(Math.abs(scale-qualityScale)>.005){qualityScale=scale;setQuality();}lastQuality=now;
      }}
      render(now);requestAnimationFrame(frame);
    }
    let lastQuality=0;requestAnimationFrame(frame);
  }
})();
