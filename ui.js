window.WorksUI=(()=>{
  const time=t=>Math.floor(t/60)+':'+String(Math.floor(t)%60).padStart(2,'0');
  const $=id=>document.getElementById(id);
  function el(tag,text,cls){const node=document.createElement(tag);if(text!=null)node.textContent=text;if(cls)node.className=cls;return node;}
  function button(label,fn,cls=''){const b=el('button',label,cls);b.onclick=fn;return b;}
  function map(stage,loads,ids=[],vehicle=null,target=null){
    const c=el('canvas',null,'map');c.width=target?368:560;c.height=445;c.setAttribute('aria-label','荷物ID・保管枠・後方搬入口の俯瞰図');
    const g=c.getContext('2d'),low=Math.min(-8,...loads.map(c=>c.z-.8),vehicle?vehicle.z-1.8:0),high=stage.area.z+stage.area.d/2+1.4;
    const k=Math.min(27,(c.width-16)/17,408/(high-low)),px=x=>c.width/2-x*k,pz=z=>18+(high-z)*k;
    const svgNS='http://www.w3.org/2000/svg',flow=target?document.createElementNS(svgNS,'svg'):null;
    if(flow){flow.setAttribute('viewBox','0 0 '+c.width+' '+c.height);flow.setAttribute('aria-hidden','true');}
    const rect=(b,color)=>{g.fillStyle=color;g.fillRect(px(b.x+b.w/2),pz(b.z+b.d/2),b.w*k,b.d*k);};
    const label=(txt,x,z,color='#243e34')=>{g.fillStyle=color;g.textAlign='center';g.font='bold 12px sans-serif';g.fillText(window.arcadeText(txt),px(x),pz(z));};
    g.fillStyle='#eceee3';g.fillRect(0,0,c.width,c.height);
    rect(stage.area,'#becdc2');if(stage.mode==='B'){
      stage.bays.forEach(b=>rect(b,b.y?'#cdb89a':'#acc6b5'));rect(stage.exit,'#efd29b');label('出庫',stage.exit.x,stage.exit.z);
      label('通路',0,stage.area.z);
    }else label('後方扉',stage.area.x,stage.area.z-stage.area.d/2-.42);
    rect(stage.staging,'#cbdbdd');label('仮置き',stage.staging.x,stage.staging.z);
    if(target){
      const load=target.c;
      function arrow(x1,z1,x2,z2,color){
        const x=px(x1),y=pz(z1),dx=px(x2)-x,dy=pz(z2)-y,len=Math.hypot(dx,dy);
        if(len<12)return;
        g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
        g.strokeStyle=color;g.lineWidth=4;g.beginPath();g.moveTo(0,0);g.lineTo(len-7,0);g.stroke();
        g.fillStyle=color;g.beginPath();g.moveTo(len,0);g.lineTo(len-10,-5);g.lineTo(len-10,5);g.fill();g.restore();
        if(len>24){
          const line=document.createElementNS(svgNS,'path');
          line.setAttribute('d','M '+(x+dx*11/len)+' '+(y+dy*11/len)+' L '+(x+dx*(len-10)/len)+' '+(y+dy*(len-10)/len));
          flow.append(line);
        }
      }
      if(vehicle&&!vehicle.held){
        const si=Math.sin(load.angle),co=Math.cos(load.angle);
        const end=Math.sign((vehicle.x-load.x)*si+(vehicle.z-load.z)*co)||-1;
        arrow(vehicle.x,vehicle.z,load.x+si*end*load.d/2,load.z+co*end*load.d/2,'#a55016');
      }
      const dx=target.x-load.x,dz=target.z-load.z;
      const inset=Math.max(Math.abs(dx)/(target.w/2+.18),Math.abs(dz)/(target.d/2+.18));
      if(inset>1)arrow(load.x,load.z,target.x-dx/inset,target.z-dz/inset,'#076993');
      c.setAttribute('aria-label',load.id+' から '+target.label+' への配置図');
    }
    for(const c of loads){
      const marked=ids.includes(c.id);g.save();g.translate(px(c.x),pz(c.z));g.rotate(-(c.angle||0));
      g.fillStyle=marked?'#b74024':c===target?.c?'#99501c':'#376656';g.fillRect(-c.w*k/2,-c.d*k/2,c.w*k,c.d*k);
      g.restore();label(c.id.split('-').pop(),c.x,c.z-.16,'#fff');
    }
    if(target){
      rect(target,'#197dbd');g.lineWidth=2;g.strokeStyle='#e5fcff';
      g.strokeRect(px(target.x+target.w/2),pz(target.z+target.d/2),target.w*k,target.d*k);
      label('置',target.x,target.z-.18,'white');
    }
    if(vehicle){g.save();g.translate(px(vehicle.x),pz(vehicle.z));g.rotate(-vehicle.yaw);g.fillStyle='#d36e32';g.beginPath();g.moveTo(0,-10);g.lineTo(6,7);g.lineTo(-6,7);g.fill();g.restore();}
    if(!flow)return c;
    const wrap=el('div',null,'routeMap');wrap.append(c,flow);return wrap;
  }
  function panel(context,title,wide=false){
    $('panel').hidden=false;$('panel').classList.toggle('wide',wide);
    $('context').textContent=context;$('title').textContent=title;$('content').replaceChildren();$('buttons').replaceChildren();
    $('panel').scrollTop=0;return $('content');
  }
  function choice(text,detail,fn){const b=button('',fn,'choice');b.append(el('strong',text),el('small',detail));return b;}
  function buttons(...items){$('buttons').append(...items);}
  function conditionText(c){
    const label=WorksRules.condition(c);
    if(c.damage<=0)return label;
    if(c.damage>=1)return label+'（要補修）';
    return label+'（'+Math.min(99,Math.max(1,Math.round(100*c.damage)))+'%）';
  }
  function cargoTable(stage,loads,s){
    const table=el('table',null,'cargoTable'),head=table.createTHead().insertRow();
    for(const h of ['荷物・行先','配置','荷物の状態'])head.append(el('th',h));
    const body=table.createTBody();
    for(const c of loads){
      const row=body.insertRow();row.dataset.cargo=c.id;
      const spec=el('th');spec.scope='row';spec.append(el('strong',c.id+'　'+(stage.mode==='A'?'配送 ':'保管 ')+c.dest),el('small',c.name+' '+c.kg+' kg ／ 上積み'+(c.top?' '+c.limit+' kg':'不可')));
      const pos=WorksRules.cargoPosition(stage,loads,s,c),place=el('td');
      const label=el('span',pos.label);label.dataset.tone=pos.kind;place.append(label);
      if(pos.detail)place.append(el('small',pos.detail));
      const health=el('td',conditionText(c));if(c.damage>0)health.dataset.tone='issue';
      row.append(spec,place,health);
    }
    return table;
  }
  function manifest(stage,loads,marked,vehicle,target){
    const wrap=el('div',null,'manifest');
    wrap.append(cargoTable(stage,loads,vehicle),map(stage,loads,marked,vehicle,target));return wrap;
  }
  function firstMove(stage,loads,vehicle,target){
    const wrap=el('section',null,'firstMove'),steps=el('div');
    const c=target.c;
    steps.append(el('strong','最初の荷役例'),el('p',c.id+'　'+c.name+'（'+c.kg+' kg）','pickupTask'),
      el('p','水平に差し込み、少し上げて後傾。床から荷物の底が10〜15 cm浮く高さで運びます。'),
      el('p','→ '+target.label+(target.y?'　高さ '+Math.round(target.y*100)+' cm':''),'dropTask'),
      el('p','図の青枠でゆっくり下げ、爪を抜きます。'));
    wrap.append(map(stage,loads,[],vehicle,target),steps);return wrap;
  }
  function options(settings,change){
    const wrap=el('div');
    function setting(text,input){const label=el('label',text,'setting');label.append(input);wrap.append(label);}
    for(const [key,name] of [['assist','位置合わせの目安'],['monitors','上部の爪先・後方モニター'],['muted','消音']]){
      const input=el('input');input.type='checkbox';input.checked=settings[key];input.onchange=()=>change(key,input.checked);setting(name,input);
    }
    const v=el('input');v.type='range';v.min='0';v.max='1';v.step='.05';v.value=settings.volume;v.oninput=()=>change('volume',+v.value);setting('音量',v);
    const q=el('select');for(const [id,text] of [['auto','自動'],['low','軽量'],['high','高品質']]){const o=el('option',text);o.value=id;q.append(o);}
    q.value=settings.quality;q.onchange=()=>change('quality',q.value);setting('描画品質',q);return wrap;
  }
  return {$,el,button,choice,map,manifest,firstMove,cargoTable,conditionText,options,panel,buttons,time};
})();
