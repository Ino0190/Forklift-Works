// Engine and hydraulic audio are generated locally. No recordings or network assets.
window.WorksAudio=function(settings){
  let ctx,master,noise,engine,combustion,intake,pump,returnOil,tires,pumpTone,nextBeep=0;

  function loop(buffer,filter=null){
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;source.loop=true;gain.gain.value=0;
    if(filter)source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(master);source.start();
    return {source,gain:gain.gain,filter};
  }
  function noiseBand(type,hz,q){
    const filter=ctx.createBiquadFilter();
    filter.type=type;filter.frequency.value=hz;filter.Q.value=q;
    return loop(noise,filter);
  }
  function makeSounds(){
    // At 1,200 rpm a four-cylinder four-stroke has 40 firing events a second.
    // Each cylinder excites the exhaust and block a little differently.
    const rate=24000,length=57600;
    const exhaust=ctx.createBuffer(1,length,rate),block=ctx.createBuffer(1,length,rate);
    const bass=exhaust.getChannelData(0),knock=block.getChannelData(0);
    noise=ctx.createBuffer(1,rate*3,rate);
    const air=noise.getChannelData(0);
    let seed=28713;
    function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
    for(let i=0;i<air.length;i++)air[i]=2*random()-1;
    const cylinders=[1,.88,.97,.92],offset=[0,.13,-.09,.05];
    for(let fire=0;fire<96;fire++){
      const cylinder=fire%4;
      const start=Math.round((fire*600+offset[cylinder]*16+random()*10));
      const power=cylinders[cylinder]*(.93+.14*random());
      let hiss=0;
      for(let j=0;j<1600;j++){
        const t=j/rate,i=(start+j)%length;
        const attack=1-Math.exp(-t*1600);
        bass[i]+=power*attack*(Math.exp(-t*93)*Math.sin(2*Math.PI*(83*t+.32*(1-Math.exp(-t*140))))+
          .39*Math.exp(-t*105)*Math.sin(2*Math.PI*148*t));
        hiss+=.23*(2*random()-1-hiss);
        knock[i]+=power*attack*(1.6*hiss*Math.exp(-t*220)+.32*Math.exp(-t*190)*Math.sin(2*Math.PI*(365+11*cylinder)*t));
      }
    }
    engine=loop(exhaust);combustion=loop(block);
    intake=noiseBand('bandpass',270,.72);
    pump=noiseBand('bandpass',620,1.2);
    returnOil=noiseBand('bandpass',910,.75);
    tires=noiseBand('lowpass',470,.65);
    const rotor=ctx.createOscillator(),gain=ctx.createGain();
    rotor.type='sine';gain.gain.value=0;rotor.connect(gain).connect(master);rotor.start();
    pumpTone={frequency:rotor.frequency,gain:gain.gain};
  }
  function unlock(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio||settings.muted)return;
    if(!ctx){
      ctx=new Audio();master=ctx.createGain();master.gain.value=settings.volume;
      master.connect(ctx.destination);makeSounds();
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }
  function volume(){if(master)master.gain.setTargetAtTime(settings.muted?0:settings.volume,ctx.currentTime,.015);}
  function pulse(freq,type,len,amp){
    const now=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;o.frequency.value=freq;
    g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(amp,now+.005);g.gain.exponentialRampToValueAtTime(.0001,now+len);
    o.connect(g).connect(master);o.start();o.stop(now+len+.008);o.onended=()=>{o.disconnect();g.disconnect();};
  }
  function effect(kind){
    if(!ctx||ctx.state!=='running'||settings.muted)return;
    const metal=kind==='forkFloor'||kind==='metal',setDown=kind==='drop';
    const now=ctx.currentTime,hit=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
    hit.buffer=noise;filter.type='lowpass';filter.frequency.value=metal?1550:setDown?480:680;
    g.gain.setValueAtTime(metal?.41:setDown?.065:.30,now);g.gain.exponentialRampToValueAtTime(.0001,now+.065);
    hit.connect(filter).connect(g).connect(master);hit.start(now,.25);hit.stop(now+.07);
    hit.onended=()=>{hit.disconnect();filter.disconnect();g.disconnect();};
    pulse(metal?162:94,'sine',metal?.15:.09,metal?.22:setDown?.034:.17);
    if(metal){pulse(481,'sine',.12,.07);pulse(769,'sine',.072,.039);}
  }
  function update(s,playing){
    if(!ctx)return;
    volume();
    const now=ctx.currentTime,load=s.engineLoad,rate=s.engineRpm/1200;
    const active=playing&&!settings.muted;
    function gain(param,value,lag=.055){param.setTargetAtTime(active?value:0,now,active?lag:.022);}
    engine.source.playbackRate.setTargetAtTime(rate,now,.045);
    combustion.source.playbackRate.setTargetAtTime(rate,now,.045);
    gain(engine.gain,.16+.13*load);gain(combustion.gain,.064+.24*load);
    intake.filter.frequency.setTargetAtTime(205+rate*90+load*160,now,.10);
    gain(intake.gain,.032+.16*load);
    const flow=s.pumpFlow||0,drain=s.returnFlow||0;
    pump.filter.frequency.setTargetAtTime(370+210*rate,now,.09);
    gain(pump.gain,flow*(.22+.15*load),.075);
    pumpTone.frequency.setTargetAtTime(175+rate*94,now,.08);
    gain(pumpTone.gain,flow*(.009+.008*load),.065);
    gain(returnOil.gain,drain*.25,.045);
    gain(tires.gain,Math.min(1,Math.abs(s.speed))*Math.abs(s.steer)*.12);
    if(active&&s.speed<-.035){
      if(now>=nextBeep){pulse(960,'sine',.31,.17);nextBeep=now+.76;}
    }else nextBeep=0;
  }
  return {unlock,volume,effect,update};
};
