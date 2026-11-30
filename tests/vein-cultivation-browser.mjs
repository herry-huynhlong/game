import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const output=resolve('art/previews/van-dia-tu-hanh');
export async function captureVeinCultivation({send,evalScene,visit,ready,errors,failed}){
  await mkdir(output,{recursive:true});
  const naturalMode=process.argv.includes('--natural');
  await visit('/?testMode=1&populationTest='+(naturalMode?'180':'108'),ready);
  if(naturalMode){
    const initial=await evalScene(`
      const w=s.populationWorld;w.clock.paused=true;w.clock.speed=4;
      s.veinTest={events:new Set(),planned:new Set(),entered:new Set(),exited:new Set(),cultivated:new Set(),mined:new Set(),seated:new Set()};
      return {day:w.clock.day,minute:w.clock.minute,population:w.npcs.length};
    `);
    let natural;
    for(let i=0;i<24;i++)natural=await evalScene(`
      const w=s.populationWorld,r=s.veinTest;
      w.clock.paused=false;
      for(let step=0;step<60;step++){
        s.updatePopulation(s.time.now+step*250,250);
        for(const n of w.npcs){
          if(n.mineVisit)r.planned.add(n.id+'@'+n.mineVisit.siteId);
          if(n.underground?.job?.type==='visit'&&n.action==='cultivate')r.cultivated.add(n.id+'@'+n.underground.siteId);
          if(n.underground?.nodeId&&n.action==='work')r.mined.add(n.id+'@'+n.underground.siteId);
          if(!n.underground&&n.action==='cultivate'&&s.cultivation.isSeated(n))r.seated.add(n.id);
        }
        for(const event of w.events){
          if(!event.id.startsWith('mine-visit:')||r.events.has(event.id))continue;
          r.events.add(event.id);
          (event.id.startsWith('mine-visit:enter:')?r.entered:r.exited).add(event.id);
        }
      }
      w.clock.paused=true;
      return {day:w.clock.day,minute:w.clock.minute,active:w.npcs.filter(n=>n.alive).length,
        planned:[...r.planned],entered:[...r.entered],exited:[...r.exited],cultivated:[...r.cultivated],mined:[...r.mined],seated:r.seated.size,
        surveys:Object.values(w.underground.instances).filter(m=>m.visited).length};
    `);
    assert.deepEqual(errors,[]);
    assert.deepEqual(failed,[]);
    await writeFile(join(output,'natural.json'),JSON.stringify({initial,natural},null,2)+'\n');
    console.log(JSON.stringify({initial,natural}));
    return;
  }
  const baseline=process.argv.includes('--baseline');
  const result=await evalScene(`
    const w=s.populationWorld;
    w.clock.paused=true;
    w.heaven.divinePower=10000;
    const n=w.npcs.find(n=>n.alive&&n.profession==='tu_si'&&!n.minor);
    const move=(x,y)=>{
      Object.assign(n,{x,y,manualMeditation:false,realmIndex:0,realmLevel:1,flight:null,wallLevel:0,skyStep:null,tribulation:null,action:'idle',goalAction:'idle'});
      s.npcSprites.get(n.id).setPosition(x,y);
      s.resetNpcRoute(n);s.syncGroundOccupancy();
    };
    s.veinTest={n,move};
    const mine=[...s.underground.sites.values()].find(v=>/Bạch Vụ 04/i.test(v.name));
    const anchor=s.markers.find(m=>m.id==='east-grassland')??mine?.point;
    const road=s.roadLayer.data.flat().find(t=>t?.index>=0&&
      s.footprintTerrainOpen(t.pixelX+16-s.westOffsetX,t.pixelY+16,12,7)&&
      !s.monsterWater(t.pixelX+16-s.westOffsetX,t.pixelY+16));
    move(road?road.pixelX+16-s.westOffsetX:anchor.x,road?road.pixelY+16:anchor.y);
    if(!s.possessedNpcId){s.selectNPC(n.id);s.beginPossession();}
    const roadResult={x:n.x,y:n.y,road:road?.index??null,terrain:s.footprintTerrainOpen(n.x,n.y,12,7),
      accepted:s.cultivation.toggle(n),manual:n.manualMeditation};
    s.cultivation.interrupt(n);
    move(mine.point.x,mine.point.y);
    const guard=s.sectCampus.spiritVeins.guard(mine);
    const before={id:mine.id,grade:mine.grade,owner:mine.state.owner,controller:mine.state.controller,amount:mine.state.amount,
      discovered:mine.state.discovered,guard:guard?.id??null,entrance:{x:mine.point.x,y:mine.point.y},
      open:s.footprintTerrainOpen(n.x,n.y,12,7),line:s.monsterLine(n,mine.point),floors:mine.map.floors.length,
      allowed:s.underground.canEnter(n,mine)};
    const claimed=${baseline}?s.civic.claim(n,mine):null;
    s.veinTest.mine=mine;
    return {road:roadResult,mine:before,claimed,possessed:s.possessedNpcId===n.id};
  `);
  if(baseline){
    assert.ok(result.possessed&&!result.road.accepted&&!result.mine.allowed&&!result.claimed);
    await writeFile(join(output,'before.json'),JSON.stringify(result,null,2)+'\n');
    return;
  }
  assert.ok(result.possessed&&result.road.accepted&&result.mine.allowed,JSON.stringify(result));
  const shot=async name=>{
    await sleep(430);
    const image=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(join(output,name+'.png'),Buffer.from(image.data,'base64'));
  };
  const key=async (letter,code)=>{
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:letter.toLowerCase(),code:'Key'+letter,windowsVirtualKeyCode:code});
    await sleep(170);
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:letter.toLowerCase(),code:'Key'+letter,windowsVirtualKeyCode:code});
  };
  const surface=await evalScene(`
    const {n,move,mine}=s.veinTest,w=s.populationWorld;
    const open=(p)=>p&&!s.cultivation.manualReason({...n,...p});
    const regions=s.map.getObjectLayer('RegionMarkers').objects;
    const select=(match,extra=()=>true)=>{
      const r=regions.find(p=>match.test(s.prop(p,'regionId')));
      if(!r)return null;
      return Array.from({length:100},(_,i)=>({x:r.x+r.width*(.1+(i%10)*.08),y:r.y+r.height*(.1+Math.floor(i/10)*.08)})).find(p=>open(p)&&extra(p));
    };
    const samples={
      grassland:select(/^south-steppe/),
      road:{x:${result.road.x},y:${result.road.y}},suburb:select(/^south-suburb/),
      forest:select(/^forest-outer/),east:select(/^east-.*(dunes|oasis|barrens)/),west:mine.point,sect:s.sectCampus.site('seat-0'),
    };
    const measurements={};
    for(const [name,p] of Object.entries(samples)){
      if(!p)continue;
      delete n.combatHealth;n.faction='Thanh Vân Tông';n.xp=0;
      move(p.x,p.y);n.mp=0;n.hp=100;n.hunger=10;n.fatigue=0;
      s.refreshPossessionHud();
      const button=document.querySelector('[data-profile="meditate"]');
      button.click();
      const started=n.manualMeditation,qi=s.cultivation.localQi(n);
      if(started)for(let i=0;i<10;i++){w.clock.minute++;s.cultivation.tick();}
      measurements[name]={started,seated:s.cultivation.isSeated(n),xp:n.xp,mp:n.mp,qi,point:{x:p.x,y:p.y}};
      if(started)button.click();
      measurements[name].stood=!s.cultivation.isSeated(n);
    }
    return {measurements,regions:regions.map(r=>s.prop(r,'regionId'))};
  `);
  const locations=surface.measurements,expected=['grassland','road','suburb','forest','east','west','sect'];
  assert.ok(expected.every(k=>locations[k]?.started&&locations[k].seated&&locations[k].stood&&locations[k].xp>0),JSON.stringify(surface));
  assert.ok(locations.sect.xp>locations.grassland.xp,JSON.stringify(surface));
  const speeds=await evalScene(`
    const {n,move}=s.veinTest,w=s.populationWorld,p=${JSON.stringify(locations.grassland.point)};
    const result=[];
    for(const speed of [0,1,2,4]){
      move(p.x,p.y);n.xp=0;n.hunger=10;n.fatigue=0;delete n.combatHealth;
      s.cultivation.toggle(n);s.populationTick=0;
      const before=w.clock.day*1440+w.clock.minute;
      w.clock.paused=speed===0;w.clock.speed=speed||1;
      for(let i=0;i<4;i++)s.updatePopulation(s.time.now+i*250,250);
      result.push({speed,minutes:w.clock.day*1440+w.clock.minute-before,xp:n.xp});
      w.clock.paused=true;s.cultivation.interrupt(n);
    }
    return result;
  `);
  assert.deepEqual(speeds.map(s=>s.minutes),[0,1,2,4]);
  assert.ok(speeds[0].xp===0&&speeds[1].xp>0&&speeds[2].xp>speeds[1].xp&&speeds[3].xp>speeds[2].xp,JSON.stringify(speeds));
  const beforeClaim=await evalScene(`
    const {n,move,mine}=s.veinTest,p=${JSON.stringify(locations.suburb.point)};
    move(p.x,p.y);s.cameras.main.centerOn(p.x,p.y);s.setZoom(1.35);s.syncGroundOccupancy();
    document.querySelector('[data-profile="meditate"]').click();s.refreshPossessionHud();return n.manualMeditation;
  `);
  assert.ok(beforeClaim);
  await shot('meditation-outside');
  const inspection=await evalScene(`
    const {n,move,mine}=s.veinTest;
    s.cultivation.interrupt(n);move(mine.point.x,mine.point.y);
    s.civic.panel.show(n);
    return {wallet:n.spiritStones,stock:mine.state.amount,status:s.civic.panel.part.status.textContent};
  `);
  await shot('unowned-mine');
  const claim=await evalScene(`
    const {n,mine}=s.veinTest,c=s.civic;
    c.panel.element.querySelector('[data-claim] button').click();
    const detail={owner:mine.state.owner===n.id,controller:mine.state.controller===n.id,
      wallet:n.spiritStones,stock:mine.state.amount,discovered:mine.state.discovered,repeat:c.claim(n,mine),reason:c.claimReason(n,mine)};
    c.panel.element.close();return detail;
  `);
  assert.ok(claim.owner&&claim.controller&&!claim.repeat&&claim.discovered,JSON.stringify(claim));
  assert.equal(claim.wallet,inspection.wallet);
  assert.equal(claim.stock,inspection.stock);
  await key('E',69);
  const cave=await evalScene(`
    const {n,mine}=s.veinTest,w=s.populationWorld;
    if(!n.underground)return {entered:false};
    n.xp=0;n.mp=0;
    s.underground.view.el('meditate').click();
    for(let i=0;i<10;i++){w.clock.minute++;s.cultivation.tick();}
    s.underground.view.render();
    return {entered:n.underground.siteId===mine.id,manual:n.manualMeditation,
      xp:n.xp,mp:n.mp,stock:mine.state.amount,factor:s.cultivation.localQi(n).factor,x:n.underground.x,y:n.underground.y};
  `);
  assert.ok(cave.entered&&cave.manual&&cave.xp>locations.grassland.xp,JSON.stringify(cave));
  assert.equal(cave.stock,inspection.stock);
  await shot('meditation-underground');
  const persisted=await evalScene(`
    const {n,mine}=s.veinTest;s.persistPopulation();
    return {id:n.id,x:n.underground.x,y:n.underground.y,xp:n.xp,history:mine.state.claimHistory};
  `);
  await visit('/?testMode=1&populationTest=108',ready);
  const reload=await evalScene(`
    const n=s.populationWorld.npcs.find(n=>n.id===${JSON.stringify(persisted.id)});
    const mine=s.underground.sites.get(${JSON.stringify(result.mine.id)});
    s.veinTest={n,mine};
    return {manual:n.manualMeditation,x:n.underground?.x,y:n.underground?.y,xp:n.xp,owner:mine.state.owner,
      controller:mine.state.controller,stock:mine.state.amount,history:mine.state.claimHistory};
  `);
  assert.ok(reload.manual&&reload.owner===persisted.id&&reload.controller===persisted.id,JSON.stringify(reload));
  assert.equal(reload.xp,persisted.xp);
  assert.equal(reload.stock,cave.stock);
  assert.deepEqual(reload.history,persisted.history);
  await key('E',69);
  const exit=await evalScene('return {surface:!s.veinTest.n.underground,manual:s.veinTest.n.manualMeditation};');
  assert.ok(exit.surface&&!exit.manual,JSON.stringify(exit));
  const doors=await evalScene(`
    const {n}=s.veinTest,u=s.underground,home={x:n.x,y:n.y};
    const move=p=>{Object.assign(n,{x:p.x,y:p.y});s.npcSprites.get(n.id).setPosition(p.x,p.y);s.syncGroundOccupancy();};
    const list=[...u.sites.values()].filter(v=>v.kind!=='auction').map(v=>{
      const f=v.map.floors[0];
      move(v.point);
      const reason=u.entryReason(n,v),entered=u.enter([n],v),returned=entered&&u.exit(n,v);
      return {id:v.id,name:v.name,floors:v.map.floors.length,open:s.footprintTerrainOpen(v.point.x,v.point.y,8,4),
        path:u.entrancePath(v.point,v,38),entry:f.entry,reason,entered,returned};
    });
    move(home);return list;
  `);
  assert.ok(doors.every(d=>d.open&&d.path&&d.floors&&d.entry),JSON.stringify(doors));
  assert.ok(doors.every(d=>d.reason?d.reason.includes('hộ mạch')&&!d.entered:d.entered&&d.returned),JSON.stringify(doors));
  const observation=await evalScene(`
    const {n,mine}=s.veinTest;s.endPossession();
    const positions=JSON.stringify(s.populationWorld.npcs.map(n=>[n.id,n.x,n.y,n.underground]));
    s.inspector.select({kind:'spiritVein',id:mine.id});
    s.inspector.undergroundButton.click();
    const unchanged=positions===JSON.stringify(s.populationWorld.npcs.map(n=>[n.id,n.x,n.y,n.underground]));
    const observed=s.underground.view.id===mine.id;s.underground.view.hide();
    return {unchanged,observed};
  `);
  assert.ok(observation.unchanged&&observation.observed,JSON.stringify(observation));
  const dispute=await evalScene(`
    const {n,mine}=s.veinTest,w=s.populationWorld,c=s.civic;
    const actor=w.npcs.find(p=>p.alive&&p.id!==n.id&&p.profession==='tu_si'&&!p.minor);
    const protector=w.npcs.find(p=>p.alive&&p.id!==actor.id&&p.id!==n.id);
    s.flyingSword.active.delete(actor.id);
    delete actor.underground;delete actor.tribulation;delete actor.skyStep;delete actor.flight;
    Object.assign(actor,{x:mine.point.x,y:mine.point.y,realmIndex:2,realmLevel:1,hp:1600,wallLevel:0,
      spiritStones:0,relationships:{},traits:{thamLam:93,hungHan:87},action:'idle',goalAction:'idle'});
    actor.aiProfile.axes.discipline=40;
    protector.realmIndex=4;protector.realmLevel=1;
    s.flyingSword.active.delete(protector.id);
    Object.assign(protector,{x:mine.point.x+28,y:mine.point.y,wallLevel:0,underground:undefined,flight:undefined,skyStep:undefined,tribulation:undefined});
    mine.state.manager=protector.id;
    const protectedResult=!c.unlawfulControl(actor,mine);
    delete mine.state.manager;
    n.x=mine.point.x+150;n.y=mine.point.y;
    const allowed=s.underground.canEnter(actor,mine),miningAllowed=c.canMine(actor,mine);
    const challenge=c.unlawfulControl(actor,mine),prior=mine.state.controller;
    w.clock.minute+=9;c.tickDisputes();
    const outcome={challenge,prior,allowed,miningAllowed,protectedResult,owner:mine.state.owner,controller:mine.state.controller,
      stage:mine.state.dispute?.stage,actor:actor.id,stock:mine.state.amount,history:mine.state.claimHistory};
    s.persistPopulation();return outcome;
  `);
  assert.ok(dispute.allowed&&!dispute.miningAllowed&&dispute.protectedResult&&dispute.challenge&&
    dispute.owner===persisted.id&&dispute.prior===persisted.id&&dispute.controller===dispute.actor&&dispute.stage==='occupied',JSON.stringify(dispute));
  assert.equal(dispute.stock,cave.stock);
  await visit('/?testMode=1&populationTest=108',ready);
  const persistedDispute=await evalScene(`
    const m=s.underground.sites.get(${JSON.stringify(result.mine.id)});
    return {owner:m.state.owner,controller:m.state.controller,stage:m.state.dispute?.stage,history:m.state.claimHistory,stock:m.state.amount};
  `);
  for(const k of ['owner','controller','stage','history','stock'])assert.deepEqual(dispute[k],persistedDispute[k]);
  const autonomous=await captureVisit({evalScene,send});
  await writeFile(join(output,'after.json'),JSON.stringify({result,surface,speeds,inspection,claim,cave,reload,exit,doors,observation,dispute,persistedDispute,autonomous},null,2)+'\n');
  console.log('WorldScene meditation, local qi, '+doors.length+' entrances and reload verified.');
  assert.deepEqual(errors,[]);
  assert.deepEqual(failed,[]);
}

async function captureVisit({evalScene,send}){
  const fixture=await evalScene(`
    const w=s.populationWorld,site=s.underground.sites.get('west-outer-vein-3');
    const n=w.npcs.find(n=>n.alive&&!n.minor&&n.populationRole==='independent_cultivator'&&!n.underground);
    const start=[[0,-110],[0,110],[110,0],[-110,0],[-140,-60],[140,60]]
      .map(([dx,dy])=>({x:site.point.x+dx,y:site.point.y+dy}))
      .find(p=>s.footprintTerrainOpen(p.x,p.y,8,4)&&s.canReachPoint(p,site.point));
    s.flyingSword.active.delete(n.id);delete n.flight;
    Object.assign(n,start,{action:'cultivate',goalAction:'cultivate',actionTarget:start,decisionSlot:undefined,manualMeditation:false,
      realmIndex:2,realmLevel:1,hp:1600,mp:0,xp:0,hunger:5,fatigue:8,wallLevel:0,tribulation:undefined,skyStep:undefined,
      marketVisit:null,lawResponse:null,convalescence:null,faunaHuntTargetId:null,mineVisit:null,mineVisitAfter:0});
    s.sectCampus.spiritVeins.reveal(site,n);
    s.npcSprites.get(n.id).setPosition(n.x,n.y);
    s.resetNpcRoute(n);s.syncGroundOccupancy();
    s.cameras.main.centerOn(site.point.x,site.point.y);s.setZoom(1.25);
    w.clock.minute=650;w.clock.speed=1;w.clock.paused=true;
    // Earlier mines and candidates may be excluded so the documented fixture can be reproduced.
    for(const other of w.npcs)if(other!==n)other.mineVisitAfter=99999;
    s.underground.nextVisit=0;
    s.underground.visitNearbyMines();
    s.veinTest={n,site};
    return {start,id:n.id,site:n.mineVisit?.siteId,expected:site.id,purpose:n.mineVisit?.purpose};
  `);
  assert.ok(fixture.start&&fixture.site===fixture.expected&&fixture.purpose==='cultivate',JSON.stringify(fixture));
  const frames=[];
  const record=async()=>{
    const image=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(join(output,'visit-'+String(frames.length).padStart(2,'0')+'.png'),Buffer.from(image.data,'base64'));
  };
  for(let i=0;i<30;i++){
    const state=await evalScene(`
      const {n,site}=s.veinTest,w=s.populationWorld;
      w.clock.paused=false;w.clock.speed=4;
      for(let step=0;step<4;step++)s.updatePopulation(s.time.now+step*250,250);
      w.clock.paused=true;
      if(n.underground&&!s.underground.view.id){s.underground.view.locate(n);s.underground.view.zoom=1.15;}
      if(!n.underground&&s.underground.view.id)s.underground.view.hide();
      return {minute:w.clock.minute,x:n.x,y:n.y,below:n.underground?{x:n.underground.x,y:n.underground.y}:null,
        action:n.action,visit:Boolean(n.mineVisit),xp:n.xp,status:n.shortGoal};
    `);
    frames.push(state);
    if(i<2||i%2===0||!state.visit)await record();
    if(!state.visit&&frames.some(f=>f.below))break;
  }
  assert.ok(frames.some(f=>f.below)&&frames.some(f=>f.below&&f.action==='cultivate'&&f.xp>0)&&
    !frames.at(-1).below&&!frames.at(-1).visit,JSON.stringify({fixture,frames}));
  return {fixture,frames};
}
