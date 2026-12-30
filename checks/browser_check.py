"""Optional QA: python3 browser_check.py [--screens DIR]. Uses installed Chrome and Playwright."""
import argparse
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('--screens',type=Path)
out=parser.parse_args().screens
if out: out.mkdir(parents=True,exist_ok=True)
url=(root/'index.html').as_uri()
game=(root/'game.js').read_text()
vehicle=(root/'vehicle.js').read_text().replace('return {truck,carriage,forkBoxes','return {mirrors,truck,carriage,forkBoxes')
game=game.replace('let lastQuality=0;',"""window.qa={get sim(){return sim;},get screen(){return screen;},physicsStep,refreshHUD,renderer,screens,render,destination,pickupArrow,halo,rig,scene,camera,cameraViews,get target(){return target;}};
    Object.defineProperty(qa,'bearing',{get(){const d=camera.getWorldDirection(new T.Vector3()).applyAxisAngle(new T.Vector3(0,1,0),-sim.s.yaw);return Math.atan2(d.x,d.z);}});
    let lastQuality=0;""").replace('camera.lookAt(look);camera.updateProjectionMatrix();rig.drawMirrors(cab);',"""if(window.captureAngle!=null){
      const a=captureAngle;camera.fov=39;camera.position.set(s.x+4.98*Math.sin(a),2.08,s.z+.10+4.98*Math.cos(a));look.set(s.x,1.04,s.z+.10);}
      camera.lookAt(look);camera.updateProjectionMatrix();rig.drawMirrors(cab);""")
controls=(root/'checks/verify.cjs').read_text()
controls=controls[controls.index('function driver(sim)'):controls.index('function scoringTests()')]
harness="""const R=WorksRules,process={env:{}},base={drive:0,steer:0,tilt:0,level:false,raise:0,brake:false};
const assert=(value,msg)=>{if(!value)throw Error(msg);};assert.equal=(a,b,msg)=>assert(a===b,msg);
"""+controls
def simulate(p,code):
    return p.evaluate('()=>{'+harness+'\n'+code+'}')
def drive_and_check_drops(p,direction):
    simulate(p,"""
      const sim=qa.sim,d=WorksAutoDrive(sim),out=sim.s.phase==='out';
      const total=out?sim.stage.order.length:sim.cargo.length;
      let count=0;
      function dropped(c){
        qa.refreshHUD();
        count++;
        const banner=document.getElementById('cargoFeedback').innerText;
        const action=document.getElementById('submit').textContent;
        assert(banner.includes(count+'つ目完了！')&&banner.includes(c.id),banner);
        assert(banner.includes(count===total?action:'次は '),banner);
        assert(document.getElementById('count').innerText.startsWith(count+' / '+total),'HUD count');
      }
      checkTransport(sim,d."""+direction+"""(dropped));assert.equal(count,total);
    """)
def shot(p,name):
    if out:p.screenshot(path=str(out/(name+'.jpg')),quality=90)
def check_overhead(p):
    center_x,center_y,dock_up,tip=p.evaluate("""()=>{
      const {camera,rig,renderer}=qa,T=THREE;qa.render(performance.now());
      const center=rig.truck.getWorldPosition(new T.Vector3()),dock=center.clone();
      dock.z+=1;dock.project(camera);center.project(camera);
      const rect=renderer.domElement.getBoundingClientRect();
      const tip=rig.carriage.localToWorld(new T.Vector3(.25,rig.tineTop,rig.tineEnd)).project(camera);
      return [center.x*rect.width/2,center.y*rect.height/2,dock.y,Math.max(Math.abs(tip.x),Math.abs(tip.y))];}""")
    assert max(abs(center_x),abs(center_y))<.5 and dock_up>0 and tip<.90,(center_x,center_y,dock_up,tip)
def check_mirror(p,mode,prefix=''):
    # Count pixels occupied by the truck in the actual camera frustum.
    result=p.evaluate("""mode=>{
      const {rig,scene,renderer,cameraViews}=qa,T=THREE;
      const mirror=rig.mirrors.find(m=>mode===(m.pane.position.x>0?'left':'right'));
      const cam=mirror?mirror.cam:cameraViews[1],live=mirror?mirror.image:qa.screens[1].image;
      const head=rig.driver.person.head,wasVisible=head.visible;
      if(mirror)head.visible=true;
      const w=240,h=Math.round(w/cam.aspect),target=new T.WebGLRenderTarget(w,h),prev=renderer.getRenderTarget();
      target.texture.colorSpace=T.SRGBColorSpace;
      const snap=()=>{renderer.render(scene,cam);const a=new Uint8Array(w*h*4);renderer.readRenderTargetPixels(target,0,0,w,h,a);return a;};
      renderer.setRenderTarget(target);const full=snap();rig.truck.visible=false;const empty=snap();rig.truck.visible=true;
      renderer.setRenderTarget(prev);target.dispose();head.visible=wasVisible;
      const canvas=document.createElement('canvas');canvas.width=live.width;canvas.height=live.height;
      const ctx=canvas.getContext('2d'),im=ctx.createImageData(live.width,live.height),pixels=new Uint8Array(im.data.length);
      renderer.readRenderTargetPixels(live,0,0,live.width,live.height,pixels);
      for(let j=0;j<pixels.length;j+=4)im.data.set(pixels.subarray(j,j+4),pixels.length-4-j);
      let changed=0;
      for(let j=0;j<full.length;j+=4)if([0,1,2].some(k=>Math.abs(full[j+k]-empty[j+k])>12))changed++;
      ctx.putImageData(im,0,0);return {share:changed/(w*h),png:canvas.toDataURL()};}""",mode)
    assert result['share']<.30,(mode,result['share'])
    print(mode,'truck pixels',round(result['share']*100,1),'%',flush=True)
    if out:(out/(prefix+'mirror-'+mode+'.png')).write_bytes(base64.b64decode(result['png'].split(',')[1]))
def start_stage(p,mode,stage):
    p.get_by_role('button',name=mode).click()
    p.get_by_role('button',name=stage+'　').click()
    p.get_by_role('button',name='作業開始').click()
def page(browser,size=(1280,800),touch=False):
    p=browser.new_page(viewport={'width':size[0],'height':size[1]},is_mobile=touch,has_touch=touch)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.route('**/game.js',lambda r:r.fulfill(body=game,content_type='application/javascript'))
    p.route('**/vehicle.js',lambda r:r.fulfill(body=vehicle,content_type='application/javascript'))
    p.goto(url);p.wait_for_function('window.qa')
    return p,errors
def check_watch(browser):
    p,errors=page(browser)
    p.get_by_role('button',name='自動運転を眺める').click()
    p.wait_for_function('qa.sim.s.stats.distance>.12')
    assert not p.locator('#touch').is_visible() and not p.locator('#submit').is_visible()
    p.keyboard.press('x');assert p.evaluate('qa.sim.s.gear')==1
    active_time=p.evaluate("()=>{window.dispatchEvent(new Event('blur'));return qa.sim.s.stats.time;}")
    p.wait_for_function("t=>qa.screen==='play' && qa.sim.s.stats.time>t+.1",arg=active_time)
    hidden_time=p.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'));return qa.sim.s.stats.time;}""")
    p.wait_for_timeout(220);assert hidden_time==p.evaluate('qa.sim.s.stats.time')
    p.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    p.wait_for_function('t=>qa.sim.s.stats.time>t+.1',arg=hidden_time)
    p.locator('#pause').click()
    paused=p.evaluate('[qa.sim.s.stats.time,qa.sim.s.z,qa.sim.s.speed]')
    p.wait_for_timeout(250);assert paused==p.evaluate('[qa.sim.s.stats.time,qa.sim.s.z,qa.sim.s.speed]')
    p.get_by_role('button',name='観戦を再開').click()
    p.locator('#watchRate').click();assert p.locator('#watchRate').inner_text()=='2倍速'
    p.locator('#view').click();p.keyboard.press('m')
    p.wait_for_function('qa.camera.getWorldDirection(new THREE.Vector3()).y<-.81')
    p.locator('#brief').click();assert p.locator('.map').is_visible()
    p.get_by_role('button',name='観戦に戻る').click()
    p.locator('#view').click();check_overhead(p)
    p.evaluate("""()=>{for(let i=0;i<1500&&!qa.sim.s.held;i++)qa.physicsStep();
      for(let i=0;i<760;i++)qa.physicsStep();}""")
    assert p.evaluate('qa.sim.s.held?.c.id')=='A1-01'
    check_overhead(p);p.wait_for_timeout(180);shot(p,'watch-overhead')
    p.locator('#view').click();shot(p,'watch')
    p.keyboard.press('v');p.keyboard.press('v')
    # Drive the same fixed-step function as the live frames, including stage transitions.
    for stage,outbound,picks,next_stage in [('A1',0,4,'A2'),('A2',0,6,'A3'),('A3',0,8,'B1'),
                                            ('B1',1,7,'B2'),('B2',2,10,'B3'),('B3',3,11,'A1')]:
        result=p.evaluate("""id=>{const sim=qa.sim;let steps=0;
          if(sim.stage.id!==id)throw Error(sim.stage.id);
          while(qa.sim===sim&&qa.screen==='play'&&steps++<50000)qa.physicsStep();
          return [sim.s.stats.hits,sim.s.sent.length,sim.s.stats.picks,qa.sim.stage.id,qa.screen];}""",stage)
        assert result==[0,outbound,picks,next_stage,'play'],(stage,result)
        check_overhead(p)
    assert p.evaluate("localStorage.getItem('fw.1.records')===null")
    p.locator('#watchNext').click();assert p.evaluate('qa.sim.stage.id')=='A2'
    p.get_by_role('button',name='観戦終了').click()
    p.get_by_role('button',name='倉庫テトリス').click();p.get_by_role('button',name='B3　').click()
    p.get_by_role('button',name='このステージから観戦').click()
    assert p.evaluate('qa.sim.stage.id')=='B3'
    p.get_by_role('button',name='観戦終了').click()
    start_stage(p,'トラック積み込み職人','A1')
    assert p.locator('#touch').is_visible() and not p.locator('#watchTools').is_visible()
    assert p.evaluate('qa.sim.s.stats.distance')==0
    p.keyboard.press('v');p.keyboard.press('v');check_overhead(p)
    p.keyboard.down('ArrowDown');p.keyboard.down('ArrowRight')
    p.wait_for_function('qa.sim.s.speed<-.1 && Math.abs(qa.sim.s.yaw)>.18')
    check_overhead(p)
    p.keyboard.up('ArrowRight');p.keyboard.up('ArrowDown');p.keyboard.press('Escape');check_overhead(p)
    assert not errors,errors;p.close()
    mobile,errors=page(browser,(390,844),True)
    mobile.get_by_role('button',name='自動運転を眺める').tap()
    for width,height in [(390,844),(568,320)]:
        mobile.set_viewport_size({'width':width,'height':height})
        mobile.locator('#watchRate').tap();mobile.locator('#watchNext').tap();mobile.locator('#view').tap()
        assert mobile.locator('#watchTools').is_visible()
    mobile.get_by_role('button',name='観戦終了').tap();assert not errors,errors;mobile.close()
    print('watch all six stages, pause, visibility, cameras, loop and manual return OK',flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',chromium_sandbox=True,args=['--mute-audio','--allow-file-access-from-files'])
    check_watch(browser)
    for mode,id in [('トラック積み込み職人','A1'),('倉庫テトリス','B3')]:
        p,errors=page(browser)
        if id=='A1':
            # Keyboard-only entry through mode, stage and briefing.
            for step in range(3):
                if step==2:
                    assert 'A1-01' in p.locator('.firstMove').inner_text() and 'トラック荷台' in p.locator('.firstMove').inner_text()
                    route=p.locator('.routeMap path').first
                    assert route.evaluate("e=>getComputedStyle(e).animationName")=='route-travel'
                    p.emulate_media(reduced_motion='reduce')
                    assert route.evaluate("e=>getComputedStyle(e).animationName")=='none'
                    p.emulate_media(reduced_motion='no-preference')
                    shot(p,'first-a1')
                p.keyboard.press('ArrowDown');p.keyboard.press('Enter')
            p.wait_for_function("qa.screen==='play'")
        else:
            p.get_by_role('button',name=mode).click();p.get_by_role('button',name=id+'　').click()
            assert '低層棚' in p.locator('.firstMove').inner_text() and '40 cm' in p.locator('.firstMove').inner_text()
            shot(p,'first-b3');p.get_by_role('button',name='作業開始').click()
        assert p.locator('#touch').is_visible()
        if id=='A1':
            lamp=p.locator('#headlights')
            assert lamp.get_attribute('aria-pressed')=='false'
            p.keyboard.press('h')
            p.wait_for_function('qa.rig.truck.children.filter(o=>o.isSpotLight&&o.visible).length===2')
            assert lamp.get_attribute('aria-pressed')=='true'
            lamp.click()
            p.wait_for_function('qa.rig.truck.children.every(o=>!o.isSpotLight||!o.visible)')
        panels=[p.locator(sel).bounding_box() for sel in ['#forkMonitor','#rearMonitor']]
        assert panels[0]['width']==panels[1]['width'] and panels[0]['height']==panels[1]['height']
        p.locator('#submit').click();assert p.locator('#title').inner_text()=='配置を確認'
        assert p.evaluate("localStorage.getItem('fw.1.records')===null")
        p.get_by_role('button',name='続けて直す').click()
        p.keyboard.press('v')
        p.keyboard.press('Escape');t=p.evaluate('qa.sim.s.stats.time');p.wait_for_timeout(180);assert p.evaluate('qa.sim.s.stats.time')==t
        p.get_by_role('button',name='作業に戻る').click()
        if id=='A1':
            p.locator('#reset').click();p.locator('#buttons .primary').click()
            p.keyboard.press('v')
            p.wait_for_function('Math.abs(qa.bearing)<.01')
            p.wait_for_timeout(240)
            for mode_name in ['left','right','aisle']:check_mirror(p,mode_name)
            p.locator('#rearMode').click();p.wait_for_timeout(220)
            assert p.locator('#rearCaption').inner_text()=='後方・足元'
            check_mirror(p,'down');shot(p,'rear-down');p.locator('#rearMode').click()
            shot(p,'cab-front')
            tilt="qa.camera.getWorldDirection(new THREE.Vector3()).y"
            p.keyboard.press('i');p.wait_for_function(tilt+'>.49');shot(p,'look-up')
            p.keyboard.press('m');p.wait_for_function(tilt+'<-.81');shot(p,'look-down')
            p.keyboard.press('k');p.wait_for_function('Math.abs('+tilt+'+.39)<.02')
            assert p.evaluate('qa.destination.visible')
            def guide_motion():
                return p.evaluate("""()=>{const t=qa.sim.s.stats.time;
                  const sample=v=>{qa.sim.s.stats.time=v;qa.render(performance.now());return [qa.pickupArrow.position.y,qa.halo.scale.x,qa.destination.position.x,qa.destination.position.z];};
                  const a=sample(0),b=sample(1);sample(t);return [a,b];}""")
            lo,hi=guide_motion()
            assert hi[0]-lo[0]>.15 and hi[1]>lo[1] and lo[2:]==hi[2:]
            p.emulate_media(reduced_motion='reduce')
            lo,hi=guide_motion();assert lo==hi
            p.emulate_media(reduced_motion='no-preference')

            p.keyboard.down('ArrowUp');p.keyboard.press('j')
            p.wait_for_function('qa.bearing>1.6 && qa.sim.s.speed>.1')
            p.keyboard.up('ArrowUp');shot(p,'cab-left')
            assert abs(p.evaluate('qa.sim.s.yaw'))<.001
            p.keyboard.press('l');p.wait_for_function('qa.bearing < -1.6');shot(p,'cab-right')
            p.keyboard.press('k');p.wait_for_function('Math.abs(qa.bearing)<.01')
            p.mouse.move(660,350);p.mouse.down();p.mouse.move(470,350,steps=6);p.mouse.up()
            p.wait_for_function('qa.bearing>.85')
            p.keyboard.press('v');assert not p.locator('#cabLook').is_visible()
            p.keyboard.press('v');p.keyboard.press('v')
            p.wait_for_function('Math.abs(qa.bearing)<.01')
            p.locator('#reset').click();p.locator('#buttons .primary').click()
            p.keyboard.press('g');p.wait_for_function('qa.sim.s.tilt===0');p.keyboard.down('q')
            p.wait_for_function('Math.abs(qa.sim.s.lift-qa.sim.floorLift(0))<.0001 && qa.sim.s.tilt===0');p.keyboard.up('q')
            p.keyboard.down('ArrowUp');p.wait_for_function('qa.sim.s.speed>.18')
            assert p.evaluate('Math.abs(qa.sim.s.lift-qa.sim.floorLift(0))<.0001 && qa.sim.s.tilt===0')
            p.keyboard.down('e');p.keyboard.down('f')
            p.wait_for_function('qa.sim.s.speed>.20 && qa.sim.s.lift>.15 && qa.sim.s.tilt < -1')
            p.keyboard.up('f');p.keyboard.up('e');p.keyboard.up('ArrowUp')
            p.keyboard.down('r');p.wait_for_function('qa.sim.s.tilt>1');p.keyboard.up('r')
            p.locator('#reset').click();p.locator('#buttons .primary').click()
            initial=p.evaluate('qa.sim.s.z')
            p.keyboard.down('ArrowUp');p.wait_for_timeout(290)
            assert 'active' in p.locator('[data-key="ArrowUp"]').get_attribute('class')
            p.keyboard.up('ArrowUp')
            assert p.evaluate('qa.sim.s.z')>initial
            for k,v in [('ArrowLeft',-1),('ArrowRight',1)]:
                p.keyboard.down(k);p.wait_for_function('v=>qa.sim.s.steer*v>.10',arg=v)
                p.keyboard.up(k);p.wait_for_timeout(310)
            p.keyboard.down('ArrowDown');p.wait_for_function('qa.sim.s.speed<-.12 && qa.sim.s.accelerator===1')
            p.keyboard.down('Space')
            p.wait_for_function('qa.sim.s.brakePedal===1 && qa.sim.s.accelerator===0')
            p.keyboard.up('Space');p.keyboard.up('ArrowDown')
            p.wait_for_function('qa.sim.s.brakePedal===0 && qa.sim.s.accelerator===0')
            p.locator('#reset').click();p.locator('#buttons .primary').click()
            assert '爪先から' in p.locator('#destination').inner_text()
            simulate(p,"const sim=qa.sim,d=driver(sim),c=sim.cargo[0];d.transport();d.lane(-12.4,c.x+.22);d.lane(c.z-3.05,c.x+.22);")
            p.wait_for_timeout(250)
            assert '入口は右' in p.locator('#destination').inner_text()
            shot(p,'pickup-offset')
            p.locator('#reset').click();p.locator('#buttons .primary').click()
            if out:
                hide=p.add_style_tag(content='header,#hud,#meters,#monitors,#touch{display:none!important}main{height:100dvh}')
                for name,a in [('front',0),('side',1.5707963),('quarter',.84),('rear',3.14159265)]:
                    p.evaluate('a=>{window.captureAngle=a;qa.render(performance.now());}',a);p.wait_for_timeout(100);shot(p,'vehicle-'+name)
                p.evaluate('window.captureAngle=null');hide.evaluate('e=>e.remove()')
            p.locator('#forkMonitor').click();assert p.locator('#forkMonitor').get_attribute('aria-pressed')=='true'
            p.locator('#forkMonitor').click();p.wait_for_timeout(200)
            im=p.evaluate("""()=>qa.screens.map(m=>{
              const a=new Uint8Array(m.image.width*m.image.height*4);qa.renderer.readRenderTargetPixels(m.image,0,0,m.image.width,m.image.height,a);
              const n=new Set();let h=0;for(let i=0;i<a.length;i+=64){n.add(a[i]);h=(31*h+a[i])|0;}return [n.size,h,m.image.width];})""")
            assert all(k[0]>10 and k[2]>190 for k in im) and im[0][1]!=im[1][1],im
            p.keyboard.press('g');p.wait_for_function('qa.sim.s.tilt===0');p.wait_for_timeout(90)
            simulate(p,"const sim=qa.sim,d=driver(sim),c=sim.cargo[0];d.transport();d.lane(c.z-2.83,c.x);d.levelAt(0);d.lane(c.z-2.72,c.x,.35);")
            p.wait_for_timeout(220);shot(p,'fork-approach')
            assert p.evaluate("qa.sim.forkGuide().clear")
            p.keyboard.press('v');p.wait_for_function("qa.screen==='play' && Math.abs(qa.bearing)<.01")
            shot(p,'cab-approach');p.keyboard.press('v');p.keyboard.press('v')
            simulate(p,"const sim=qa.sim,c=sim.cargo[0];driver(sim).lane(c.z-1.71,c.x,.35);")
            p.wait_for_timeout(220);shot(p,'fork-inserted')
            assert p.locator('#depth').inner_text()=='差込完了'
            p.locator('#reset').click();p.locator('#buttons .primary').click()
            simulate(p,'driver(qa.sim).transport();driver(qa.sim).pick(qa.sim.cargo[0]);')
            p.wait_for_timeout(220);shot(p,'fork-monitor')
            assert p.evaluate("qa.destination.visible && qa.target.c===qa.sim.s.held.c && qa.target.exact")
            assert 'トラック荷台' in p.locator('#destination').inner_text()
            simulate(p,"const sim=qa.sim,c=sim.s.held.c,d=driver(sim);d.lane(-4.11,c.x);d.lane(2.95,sim.stage.example[0].x);")
            p.wait_for_timeout(300);shot(p,'placement')
            p.keyboard.press('v');p.wait_for_timeout(250)
            for view in ['left','right','aisle']:check_mirror(p,view,'dock-')
            p.locator('#rearMode').click();p.wait_for_timeout(240);check_mirror(p,'down','dock-')
            p.locator('#rearMode').click();p.keyboard.press('v');p.keyboard.press('v')
            p.locator('#brief').click();assert p.locator('.map').is_visible()
            p.get_by_role('button',name='作業に戻る').click()
            p.keyboard.press('v');p.keyboard.press('v');p.wait_for_timeout(180)
            assert p.evaluate('qa.destination.visible') and not p.locator('#monitors').is_visible()
            check_overhead(p)
            shot(p,'placement-overhead')
            p.locator('#view').click()
            p.locator('#help').click();p.get_by_label('位置合わせの目安').uncheck()
            p.get_by_role('button',name='作業に戻る').click()
            simulate(p,"const sim=qa.sim,spot=sim.stage.example[0];driver(sim).put(spot.z,spot.x,0);")
            banner=p.locator('#cargoFeedback')
            p.wait_for_function("document.getElementById('cargoFeedback').innerText.includes('積載済み')")
            assert all(word in banner.inner_text() for word in ('1つ目完了！','A1-01','無傷','次は A1-02'))
            shot(p,'cargo-placed')
            simulate(p,"""const sim=qa.sim,d=driver(sim),src=sim.stage.loads[0],a=sim.cargo[0],b=sim.cargo[1];
              d.withdraw(a);d.lane(2.95,sim.stage.example[0].x);d.lane(-4.11,src.x);d.lane(-8.86,src.x);
              d.lane(-12.70,b.x);d.hold(200,{drive:1});""")
            p.wait_for_function("document.getElementById('cargoFeedback').innerText.includes('傷がつきました')")
            assert 'A1-02' in banner.inner_text() and 'つ目完了！' not in banner.inner_text()
            shot(p,'cargo-damage')
            p.locator('#brief').click()
            first=p.locator('tr[data-cargo="A1-01"]').inner_text()
            second=p.locator('tr[data-cargo="A1-02"]').inner_text()
            assert '積載済み' in first and '無傷' in first and '傷あり' in second,(first,second)
            shot(p,'cargo-manifest')
            p.get_by_role('button',name='作業に戻る').click()
            p.locator('#reset').click();p.locator('#buttons .primary').click()
        drive_and_check_drops(p,'inbound')
        p.locator('#submit').click()
        if id[0]=='B':
            p.wait_for_function("qa.sim.s.phase==='out' && qa.target.label==='出庫枠' && qa.target.c.id===qa.sim.stage.order[0]")

            p.keyboard.press('v');p.keyboard.press('v');p.wait_for_timeout(200);shot(p,'warehouse')
            drive_and_check_drops(p,'outbound')
            p.locator('#submit').click()
        assert p.locator('#title').inner_text()=='作業完了'
        rows=p.locator('.cargoTable tbody tr')
        assert rows.count()==p.evaluate('qa.sim.cargo.length')
        expected='出庫済み' if id=='B3' else '積載済み'
        assert rows.filter(has_text=expected).count()==(3 if id=='B3' else 4)
        record=p.evaluate("id=>JSON.parse(localStorage.getItem('fw.1.records'))[id]",id)
        assert 0<record['score']<=100 and record['time']>1
        p.reload();p.get_by_role('button',name=mode).click()
        assert '自己ベスト' in p.locator('#content').inner_text()
        assert not errors,errors;print(id,record,flush=True);p.close()
    p,errors=page(browser,(844,390),True);start_stage(p,'トラック積み込み職人','A1')
    cdp=p.context.new_cdp_session(p)
    for width,height in [(844,390),(568,320),(390,844),(320,568)]:
        p.set_viewport_size({'width':width,'height':height});p.wait_for_timeout(240)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        lamp=p.locator('#headlights');lamp.tap()
        assert lamp.get_attribute('aria-pressed')=='true'
        lamp.tap();assert lamp.get_attribute('aria-pressed')=='false'
        a,b=[p.locator(sel).bounding_box() for sel in ['#forkMonitor','#rearMonitor']]
        assert a['width']==b['width'] and a['height']==b['height'],(width,a,b)
        for code in ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','KeyQ','KeyR','KeyF','KeyG','Space']:
            loc=p.locator('[data-key="'+code+'"]');r=loc.bounding_box()
            assert r and r['x']>=0 and r['x']+r['width']<=width+.5 and r['y']+r['height']<=height+.5,(width,code,r)
        up=p.locator('[data-key="ArrowUp"]').bounding_box();left=p.locator('[data-key="ArrowLeft"]').bounding_box()
        pts=[{'x':r['x']+r['width']/2,'y':r['y']+r['height']/2,'id':i+1} for i,r in enumerate([up,left])]
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':pts})
        p.wait_for_function('qa.sim.s.speed>.12 && qa.sim.s.steer<-.12 && qa.sim.s.accelerator>.5')
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        p.wait_for_function('Math.abs(qa.sim.s.speed)<.01 && Math.abs(qa.sim.s.steer)<.01 && qa.sim.s.accelerator===0')
        p.locator('#help').tap();p.get_by_label('音量').fill('0.25');p.get_by_label('消音',exact=True).check()
        p.get_by_role('button',name='作業に戻る').tap();p.locator('#view').tap()
        p.locator('#rearMode').tap();assert p.locator('#rearCaption').inner_text()=='後方・足元'
        p.locator('#rearMode').tap()
        for name,test in [('上を見る','qa.camera.getWorldDirection(new THREE.Vector3()).y>.49'),('下を見る','qa.camera.getWorldDirection(new THREE.Vector3()).y<-.81'),('左を見る','qa.bearing>1.6'),('右を見る','qa.bearing < -1.6'),('正面','Math.abs(qa.bearing)<.01')]:
            p.locator('#cabLook').get_by_role('button',name=name).tap();p.wait_for_function(test)
        # Keep one finger on the accelerator while the other pans the cab view.
        point=p.evaluate("""()=>{for(let y=innerHeight*.48;y<innerHeight*.86;y+=12){
          const x=innerWidth*.77;if(document.elementFromPoint(x,y)===document.getElementById('yard'))return {x,y,id:2};
        }throw Error('No visible canvas for the look gesture');}""")
        both=[pts[0],point]
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':both})
        point['x']-=width*.26;point['y']-=height*.20
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':both})
        p.wait_for_function('qa.bearing>.55 && qa.sim.s.speed>.1 && qa.camera.getWorldDirection(new THREE.Vector3()).y>.1')
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        p.wait_for_function('Math.abs(qa.sim.s.speed)<.01')
        shot(p,'touch-cab-'+str(width))
        p.locator('#view').tap();check_overhead(p);p.locator('#view').tap()
        shot(p,'touch-'+str(width));p.locator('#reset').tap();p.locator('#buttons .primary').tap()
    assert not errors,errors;print('touch and resize OK',flush=True)
    browser.close()
