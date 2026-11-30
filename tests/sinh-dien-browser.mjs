import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

export async function captureSinhDien({send,evalScene,visit,ready,errors,failed}) {
  const output=resolve('art/previews/van-linh-sinh-dien');
  await mkdir(output,{recursive:true});
  const shot=async name=>{
    const r=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(join(output,name+'.png'),Buffer.from(r.data,'base64'));
  };
  await visit('/?testMode=1',ready);
  const economy=await evalScene(`
    const world=s.populationWorld;
    world.clock.paused=true;
    document.getElementById('open-heaven-shop').click();
    document.querySelector('[data-heaven-tab="silver"]').click();
    const report=window.__worldRebuild.getSilverAudit();
    const panel=document.querySelector('[data-heaven-list]');
    return {supply:report.supply,held:report.held,variance:report.variance,hasHistory:panel.textContent.includes('Lịch sử theo tháng'),
      shops:panel.textContent.includes('Tửu Quán')};
  `);
  assert.ok(economy.hasHistory&&economy.shops&&economy.supply>0);
  await shot('thien-ha-tai-van');
  const actors=await evalScene(`
    document.getElementById('heaven-shop').hidden=true;
    const sys=s.faunaLife,w=s.populationWorld;
    const live=w.environment.fauna.filter(q=>q.alive&&!q.growth);
    const setup=(kind)=>{
      for(const q of live){
        if(kind==='forage'&&!['boar','stag'].includes(q.species)||kind==='water'&&!['wolf','boar','toad','stag'].includes(q.species))continue;
        const zone=s.faunaZones.find(z=>z.zoneId===q.zoneId);
        const habitat=zone.territories?.[q.species]??zone;
        const options=sys.terrain(habitat)[kind];
        const target=options.find(p=>s.groundPositionOpen(q,p.x,p.y)&&!w.npcs.some(n=>n.alive&&Math.hypot(n.x-p.x,n.y-p.y)<140));
        if(!target)continue;
        return {q,target,habitat};
      }
    };
    const water=setup('water'),food=setup('forage');
    if(!water||!food)return {available:false};
    s.sinhDienTest={water,food};
    return {available:true,water:water.q.id,food:food.q.id};
  `);
  assert.ok(actors.available,JSON.stringify(actors));
  async function observe(which,activity){
    const start=await evalScene(`
      const {q,target,habitat}=s.sinhDienTest[${JSON.stringify(which)}],w=s.populationWorld;
      const p=${JSON.stringify(which)}==='food'?target:[[-38,0],[38,0],[0,-38],[0,38]].map(([dx,dy])=>({x:target.x+dx,y:target.y+dy}))
        .find(p=>p.x>habitat.x+7&&p.x<habitat.x+habitat.width-7&&p.y>habitat.y+7&&p.y<habitat.y+habitat.height-7&&
          s.groundPositionOpen(q,p.x,p.y)&&s.monsterLine(p,target)&&!s.monsterSafe(p))??target;
      const key=${JSON.stringify(activity)};
      Object.assign(q,p,{home:{x:p.x,y:p.y},targetNpcId:undefined,recovery:undefined,cast:undefined,nextThinkAt:0});
      q.life.activity=key==='drink'?'seek-water':key==='feed'?'seek-food':'roam';
      q.life.target=key==='rest'?undefined:target;q.life.started=w.environment.faunaClockMs;
      Object.assign(q.life,{hunger:key==='feed'?83:18,thirst:key==='drink'?80:17,fatigue:key==='rest'?85:10,retryAt:0});
      s.syncGroundOccupancy();s.navigateCameraTo(p.x,p.y,'test',true,1.8);
      return {distance:Math.hypot(q.x-target.x,q.y-target.y),counter:w.environment.faunaClockMs,from:{x:q.x,y:q.y}};
    `);
    let active;
    for(let i=0;i<26;i++){
      active=await evalScene(`
        const {q}=s.sinhDienTest[${JSON.stringify(which)}];
        for(let i=0;i<4;i++)s.tickFauna(50);
        return {activity:q.life.activity,thirst:q.life.thirst,hunger:q.life.hunger,fatigue:q.life.fatigue,
          x:q.x,y:q.y,after:s.populationWorld.environment.faunaClockMs};
      `);
      if(active.activity===activity)break;
    }
    assert.equal(active.activity,activity,JSON.stringify({start,active}));
    await sleep(120);
    await shot(activity+'-00');
    for(let j=1;j<=6;j++){
      await evalScene('s.tickFauna(250);return true;');
      await sleep(60);await shot(activity+'-'+String(j).padStart(2,'0'));
    }
    const after=await evalScene(`
      const {q,target}=s.sinhDienTest[${JSON.stringify(which)}];
      for(let i=0;i<87;i++)s.tickFauna(50);
      return {thirst:q.life.thirst,hunger:q.life.hunger,fatigue:q.life.fatigue,
        remembered:Object.keys(q.life.memory),action:q.life.activity,
        remainingStock:s.populationWorld.environment.forageStock[target.id]?.amount};
    `);
    const stat={drink:'thirst',feed:'hunger',rest:'fatigue'}[activity];
    assert.ok(after[stat]<active[stat],JSON.stringify({active,after}));
    if(activity==='feed')assert.equal(after.remainingStock,2);
    return {start,active,after};
  }
  const water=await observe('water','drink');
  const food=await observe('food','feed');
  const rest=await observe('food','rest');
  const evolve=await evalScene(`
    const w=s.populationWorld, f=w.environment.fauna.find(q=>q.alive&&q.species==='wolf');
    const z=s.faunaZones.find(z=>z.zoneId===f.zoneId),life=f.life,at=w.environment.faunaClockMs;
    const before=w.heaven.divineLedger?.earned??0,identity=f.id;
    f.realmIndex=0;f.realmLevel=10;life.bloodline='Huyết mạch Thanh Phong';life.ageDays=40;life.xp=900;
    life.activity='cultivate';life.started=at-4000;life.hunger=20;life.thirst=20;life.fatigue=20;
    s.faunaLife.system.plan(f,z,at);
    s.faunaLife.system.plan(f,z,at+10);
    s.persistPopulation();
    return {same:f.id===identity,id:f.id,realm:f.realmIndex,level:f.realmLevel,evolved:life.evolved,reward:(w.heaven.divineLedger?.earned??0)-before,
      xp:life.xp,breakthroughs:life.breakthroughs.length};
  `);
  assert.ok(evolve.same&&evolve.evolved&&evolve.realm===1&&evolve.level===1&&evolve.reward===2&&evolve.breakthroughs===1,JSON.stringify(evolve));
  await visit('/?testMode=1',ready);
  const reload=await evalScene(`
    s.populationWorld.clock.paused=true;
    const f=s.populationWorld.environment.fauna.find(q=>q.id===${JSON.stringify(evolve.id)});
    return {id:f?.id,realm:f?.realmIndex,evolved:f?.life?.evolved,credited:Object.keys(s.populationWorld.heaven.divineLedger.credited)
      .filter(key=>key===('breakthrough:'+f.id+':foundation:1')).length};
  `);
  assert.equal(reload.credited,1);
  assert.deepEqual(reload.evolved,evolve.evolved);
  const inspection=await evalScene(`
    const f=s.populationWorld.environment.fauna.find(q=>q.id===${JSON.stringify(evolve.id)});
    s.navigateCameraTo(f.x,f.y,'test',true,1.7);
    s.inspector.select({kind:'fauna',id:f.id});
    const content=s.inspector.panel.textContent;
    return ['Thanh Phong Linh Lang','Huyết mạch','Tu vi tích lũy','Lần đột phá gần nhất'].every(label=>content.includes(label));
  `);
  assert.ok(inspection);
  await shot('giam-dinh-linh-lang');
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
  const result={economy,actors,water,food,rest,evolve,reload};
  await writeFile(join(output,'controlled.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
}
