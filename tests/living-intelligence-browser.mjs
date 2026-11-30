import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';

const folder=resolve('art/previews/van-linh-khai-tri');
export async function captureLivingIntelligence({send,evalScene,visit,ready,errors,failed}){
  const before=process.argv.includes('--baseline');
  await mkdir(folder,{recursive:true});
  await visit('/?testMode=1',ready);
  if(process.argv.includes('--natural')){
    await naturalRun(evalScene);
    assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
    return;
  }
  if(process.argv.includes('--measure')){
    await evalScene("s.gotoRegion('city');s.setZoom(.95);s.populationWorld.clock.paused=false;s.populationWorld.clock.speed=1;return true;");
    await sleep(2200);
    const sample=await evalScene(`
      s.performancePanel.frames.length=0;
      return new Promise(resolve=>setTimeout(()=>resolve({width:innerWidth,height:innerHeight,
        zoom:s.cameras.main.zoom,metrics:s.performancePanel.snapshot()}),5500));
    `);
    await writeFile(join(folder,'runtime-performance.json'),JSON.stringify(sample,null,2)+'\n');
    console.log(JSON.stringify(sample));
    assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
    return;
  }
  const audits=await evalScene(`
    const w=s.populationWorld,market=s.merchants.shops.get('city-market');
    w.clock.paused=true;w.clock.minute=540;
    const n=w.npcs.find(n=>n.alive&&n.populationRole==='independent_cultivator'&&!n.underground);
    const beast=w.environment.fauna.find(f=>f.alive&&f.species==='wolf'&&f.realmIndex===0&&!s.monsterSafe(f));
    n.inventory=[{itemId:'wolf_pelt',count:2},{itemId:'wolf_fang',count:3}];
    const p=market.counter[0],owner=market.owner,initial=market.shop.cash;
    Object.assign(n,p,{flight:undefined,underground:undefined,wallLevel:undefined,lawResponse:undefined});
    Object.assign(owner,market.position,{action:'trade',goalAction:'trade',decisionSlot:'shop-shift:'+market.shop.id,
      hunger:0,fatigue:0,safety:100,marketVisit:undefined,convalescence:undefined,lawResponse:undefined,flight:undefined,
      faunaHuntTargetId:undefined,skyStep:undefined,manualMeditation:undefined,tribulation:undefined});
    s.npcSprites.get(n.id).setPosition(n.x,n.y);s.npcSprites.get(owner.id).setPosition(owner.x,owner.y);
    market.shop.cash=2;owner.spiritStones=80;
    const trades=['wolf_pelt','wolf_fang'].map(item=>s.merchants.quote(n,market,'sell',item,1));
    const funds={initial,personal:owner.spiritStones,cash:market.shop.cash,trades};
    if(!${before}){
      const city=w.factions.find(f=>f.id==='qingyun-city'),gold=()=>w.shops.reduce((sum,x)=>sum+x.cash,0)+
        w.factions.reduce((sum,x)=>sum+x.wealth,0)+w.npcs.reduce((sum,x)=>sum+x.spiritStones,0);
      city.wealth=Math.max(city.wealth,300);
      const ledger=gold(),items=n.inventory.map(x=>({...x})),opts=[['wolf_pelt',1],['wolf_fang',1],['wolf_fang',2]];
      s.merchants.businessHour=-1;delete market.shop.business.lastFundingHour;s.merchants.businessTick();
      funds.funded=market.shop.cash;
      funds.sales=opts.map(([id,count])=>s.merchants.execute(n,market,'sell',id,count));
      funds.personalAfter=owner.spiritStones;funds.cashAfter=market.shop.cash;funds.conserved=gold()===ledger;
      funds.inventoryBefore=items;funds.inventoryAfter=n.inventory.map(x=>({...x}));
      funds.counterStock=market.shop.stock.filter(x=>['wolf_pelt','wolf_fang'].includes(x.itemId));
      funds.account=structuredClone(market.shop.business);
      funds.wrongType=s.merchants.quote(n,market,'sell','iron_dao',1).code;
    }else market.shop.cash=initial;
    Object.assign(n,{x:beast.x+28,y:beast.y,realmIndex:1,realmLevel:1,hp:420,mp:400,action:'idle',goalAction:'idle',decisionSlot:undefined});
    s.npcSprites.get(n.id).setPosition(n.x,n.y);s.syncGroundOccupancy();
    s.monsterHitNpc(n,25,beast.id,'intelligence-audit-hit');
    const threat={actor:n.id,beast:beast.id,action:n.goalAction,hp:n.hp,reason:n.shortGoal,damage:s.lastDamageTrace,trace:n.threatDecision};
    s.veinTest={n,p};
    return {funds,threat};
  `);
  await evalScene(`
    const {n,p}=s.veinTest,w=s.populationWorld;
    Object.assign(n,p,{realmIndex:1,realmLevel:1,action:'idle',goalAction:'idle',decisionSlot:undefined});
    delete n.faunaEvadeUntil;delete n.combatHealth;
    s.recovery.engaged.clear();s.npcSprites.get(n.id).setPosition(n.x,n.y);
    w.heaven.divinePower=10000;s.selectNPC(n.id);s.beginPossession();s.setZoom(2);s.cultivation.toggle(n);
    return true;
  `);
  await sleep(700);
  const screenshot=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(folder,before?'seated-before.png':'seated-after.png'),Buffer.from(screenshot.data,'base64'));
  await writeFile(join(folder,before?'before.json':'after.json'),JSON.stringify(audits,null,2)+'\n');
  if(!before){
    assert.ok(audits.funds.funded>2&&audits.funds.sales.every(s=>s.ok)&&audits.funds.conserved,JSON.stringify(audits.funds));
    assert.equal(audits.funds.personal,audits.funds.personalAfter);
    assert.equal(audits.funds.wrongType,'wrong-goods');
    assert.equal(audits.threat.trace.choice,'counter');
    await controlledCases({send,evalScene});
    await captureHerbs({send,evalScene});
    await animationEvidence({send,evalScene});
    await verifyProductionAndReload({send,evalScene,visit,ready});
  }
  console.log(JSON.stringify({funds:audits.funds,threat:{action:audits.threat.action,hp:audits.threat.hp,reason:audits.threat.reason}}));
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
}

async function naturalRun(ev){
  const days=Math.max(1,Math.min(90,Number(process.env.SIM_DAYS??30)));
  const requestedStep=Number(process.env.SIM_STEP_MS??250);
  assert.ok([250,500,1000].includes(requestedStep));
  const slices=30000/requestedStep;
  const metrics=`
  const w=s.populationWorld,m=w.economy.businessMetrics??{},r=s.intelligenceRun;
  const vault=w.factions.reduce((sum,f)=>sum+f.wealth,0);
  const shops=w.shops.map(x=>({id:x.id,cash:x.cash,stockValue:x.stock.reduce((sum,row)=>sum+row.count*(x.sellPrices[row.itemId]??0),0),account:x.business}));
  const wallets=w.npcs.reduce((sum,n)=>sum+n.spiritStones,0),shopCash=shops.reduce((sum,x)=>sum+x.cash,0);
  const households=Object.values(w.populationLife?.households??{}).reduce((sum,x)=>sum+(x.fund??0),0);
  const escrow=(w.commissions??[]).reduce((sum,x)=>sum+(x.rewardEscrow??0),0)+
    Object.values(w.civic?.contracts??{}).reduce((sum,x)=>sum+(x.escrow??0)+(x.leaseEscrow??0),0)+
    (w.expeditions?.parties??[]).reduce((sum,x)=>sum+(x.job.kind==='warrant'?0:x.escrow??0),0)+
    (w.weeklyAuction?.lots??[]).reduce((sum,x)=>sum+(x.escrow?.price??0),0);
  const halls=Object.values(w.society?.venues??{}).reduce((sum,x)=>sum+(x.cash??0),w.weeklyAuction?.treasury??0);
  const roles={};for(const q of w.npcs){const role=q.vocation??q.populationRole??q.profession;
    const set=roles[role]??={people:0,wallet:0,gross:0,net:0};set.people++;set.wallet+=q.spiritStones;
    set.gross+=m.gross?.[q.id]??0;set.net+=m.net?.[q.id]??0;}
  const silver=window.__worldRebuild.getSilverAudit?.();
  const life={},deaths={};
  for(const f of w.environment.fauna){
    if(f.alive&&f.life)life[f.life.activity]=(life[f.life.activity]??0)+1;
  }
  for(const n of w.npcs){
    if(!n.alive&&n.deathCause)deaths[n.deathCause]=(deaths[n.deathCause]??0)+1;
  }
  const navigation=s.getMonsterMovement();
  return {day:w.clock.day,minute:w.clock.minute,population:w.npcs.length,alive:w.npcs.filter(n=>n.alive).length,
    wallets,shopCash,vault,households,escrow,halls,total:wallets+shopCash+vault+households+escrow+halls,roles,shops,
    canBid:w.npcs.filter(n=>n.alive&&!n.minor&&n.spiritStones>=100).length,transactions:m,
    earnings:w.npcs.map(n=>({id:n.id,gross:m.gross?.[n.id]??0,net:m.net?.[n.id]??0})),
    events:r.counts,harvesters:r.harvesters.size,ecology:r.ecology,
    silver:silver&&{day:silver.day,supply:silver.supply,held:silver.held,opening:silver.opening,variance:silver.variance,
      issued:silver.issued,consumed:silver.consumed,concentration:silver.concentration,roles:silver.roles,
      unclassified:w.economy.silver.journal.filter(e=>e.kind==='unclassified')},
    fauna:w.environment.fauna.filter(f=>f.alive).length,divine:w.heaven.divineLedger?.earned,
    life,deaths,navigation:{
      stalled:navigation.monsters.filter(m=>m.stuck).length,
      failedRoutes:navigation.monsters.reduce((sum,m)=>sum+m.failedRoutes,0),
      abandoned:navigation.monsters.reduce((sum,m)=>sum+m.abandoned,0),
      longestStallMs:Math.max(0,...navigation.monsters.map(m=>m.longestStall)),
    },
    auction:{sessions:w.weeklyAuction?.sessions.length??0,attended:w.weeklyAuction?.sessions.reduce((n,s)=>n+(s.checked?.length??0),0)??0}};
  `;
  const start=await ev("s.populationWorld.clock.paused=true;s.intelligenceRun={ids:new Set(),counts:{},harvesters:new Set(),ecology:{}};"+metrics);
  const series=[start], costs=[];
  const started=Date.now();
  const limit=Number(process.env.SIM_CPU_WINDOW_MS??0);
  for(let day=1;day<=days;day++){
    for(let block=0;block<12;block++){
      const measured=await ev(`
        const w=s.populationWorld,r=s.intelligenceRun;
        w.clock.paused=false;w.clock.speed=4;const clock=performance.now();
        for(let i=0;i<${slices};i++){
          s.updatePopulation(s.time.now+i*${requestedStep},${requestedStep},${requestedStep});
          if(i%${2500/requestedStep|0}&&i!==${slices-1})continue;
          for(const e of w.events.slice(-45)){
            if(r.ids.has(e.id))continue;r.ids.add(e.id);r.counts[e.type]=(r.counts[e.type]??0)+1;
            if(e.type==='herb-node-harvest')r.harvesters.add(e.actorId);
          }
        }
        w.clock.paused=true;
        for(const f of w.environment.fauna)if(f.mind)r.ecology[f.mind.state]=(r.ecology[f.mind.state]??0)+1;
        return (performance.now()-clock)/${slices};
      `);
      costs.push(measured);
    }
    const row=await ev(metrics);series.push(row);
    await writeFile(join(folder,process.env.SIM_SNAPSHOT??'natural.json'),JSON.stringify({days,completed:day,stepMs:requestedStep,series,costs},null,2)+'\n');
    console.log('Ngày '+day+' · sống '+row.alive+' · giao dịch '+(row.transactions.success??0)+' · hái dược '+(row.events['herb-node-harvest']??0));
    if(limit>0&&Date.now()-started>=limit)break;
  }
}

async function captureHerbs({send,evalScene}){
  const setup=await evalScene(`
    const w=s.populationWorld;
    const npc=w.npcs.find(n=>n.alive&&n.populationRole==='herb_gatherer');
    const options=w.environment.resourceNodes.filter(n=>n.kind==='herb'&&!n.id.startsWith('sect-plot-')&&n.amount>0&&n.danger<21);
    const plant=options.find(p=>[-84,84].some(dx=>s.footprintTerrainOpen(p.x+dx,p.y,8,4)&&s.monsterLine({x:p.x+dx,y:p.y},p)&&!s.cultivation.danger(npc,p)));
    const start=[-84,84].map(dx=>({x:plant.x+dx,y:plant.y})).find(p=>s.footprintTerrainOpen(p.x,p.y,8,4)&&s.monsterLine(p,plant));
    s.flyingSword.active.delete(npc.id);
    Object.assign(npc,start,{action:'idle',goalAction:'idle',decisionSlot:undefined,marketVisit:undefined,westJourney:undefined,
      westPoison:0,flight:undefined,skyStep:undefined,underground:undefined,hunger:0,fatigue:0,convalescence:undefined,hp:250,
      inventory:[],faunaEvadeUntil:0,herbSaleUntil:0});
    for(const a of w.environment.resourceNodes)if(a.reservedBy===npc.id)delete a.reservedBy;
    delete npc.assignedResourceNodeId;delete npc.professionTask;delete npc.resourceRouteCooldown;
    npc.knowledge.facts={};
    plant.reservedBy=undefined;
    s.npcSprites.get(npc.id).setPosition(npc.x,npc.y);s.resetNpcRoute(npc);s.syncGroundOccupancy();
    s.cameras.main.centerOn(plant.x,plant.y);s.setZoom(2);
    w.clock.minute=560;w.clock.paused=true;s.intelligenceHerb={npc,plant,start};
    return {actor:npc.id,plant:plant.id,stock:plant.amount,taken:plant.harvestCount??0,start};
  `);
  const states=[];
  for(let i=0;i<18;i++){
    const state=await evalScene(`
      const {npc,plant}=s.intelligenceHerb,w=s.populationWorld;
      w.clock.paused=false;w.clock.speed=4;
      for(let j=0;j<5;j++)s.updatePopulation(s.time.now+j*250,250);
      w.clock.paused=true;
      return {x:npc.x,y:npc.y,known:npc.knowledge.facts['herb:'+plant.id],action:npc.action,task:npc.professionTask,
        goal:npc.goalAction,stock:plant.amount,inventory:npc.inventory,harvestCount:plant.harvestCount??0,minute:w.clock.minute};
    `);
    states.push(state);
    if(state.task?.state==='working'&&states.filter(x=>x.task?.state==='working').length<=4){
      await sleep(115);
      const shot=await send('Page.captureScreenshot',{format:'png'});
      await writeFile(join(folder,'herb-work-'+String(i).padStart(2,'0')+'.png'),Buffer.from(shot.data,'base64'));
    }
    if(state.harvestCount>setup.taken&&state.inventory.some(x=>x.itemId==='spirit_herb'))break;
  }
  const last=states.at(-1);
  assert.ok(states.some(s=>s.known)&&states.some(s=>s.task?.state==='working')&&
    last.stock<setup.stock&&last.inventory.some(x=>x.itemId==='spirit_herb'),JSON.stringify({setup,states}));
  const sale=await evalScene(`
    const {npc}=s.intelligenceHerb,w=s.populationWorld,v=s.merchants.shops.get('city-apothecary');
    const cash=v.shop.cash,balance=npc.spiritStones,stock=v.shop.stock.find(x=>x.itemId==='spirit_herb')?.count??0;
    Object.assign(npc,v.counter[0]);Object.assign(v.owner,v.position,{action:'work',goalAction:'work',decisionSlot:'shop-shift:'+v.shop.id,
      hunger:0,fatigue:0,safety:100,marketVisit:undefined,convalescence:undefined});
    const result=s.merchants.execute(npc,v,'sell','spirit_herb',1);
    return {result,cashBefore:cash,cashAfter:v.shop.cash,balanceBefore:balance,balanceAfter:npc.spiritStones,
      stockBefore:stock,stockAfter:v.shop.stock.find(x=>x.itemId==='spirit_herb')?.count,items:npc.inventory};
  `);
  assert.ok(sale.result.ok&&sale.stockAfter===sale.stockBefore+1&&sale.balanceAfter>sale.balanceBefore,JSON.stringify(sale));
  await writeFile(join(folder,'herb-work.json'),JSON.stringify({setup,states,sale},null,2)+'\n');
}

async function animationEvidence({send,evalScene}){
  const show=await evalScene(`
    const n=s.populationWorld.npcs.find(n=>n.alive&&n.populationRole==='low_disciple'&&!n.underground);
    const p=s.cultivation.spots.spots.find(p=>p.area==='south-outskirts');
    n.x=p.x;n.y=p.y;n.goalAction='idle';n.action='idle';delete n.combatHealth;delete n.tribulation;
    s.npcSprites.get(n.id).setPosition(n.x,n.y);
    s.populationWorld.heaven.divinePower=10000;s.selectNPC(n.id);s.beginPossession();s.setZoom(2);s.playerFacing='down';
    s.animationNpc=n;return n.id===s.possessedNpcId;
  `);
  assert.ok(show);
  const frame=async index=>{
    const r=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(join(folder,'seated-motion-'+String(index).padStart(2,'0')+'.png'),Buffer.from(r.data,'base64'));
  };
  await frame(0);
  await evalScene('return s.cultivation.toggle(s.animationNpc);');
  for(let i=1;i<=5;i++){await sleep(70);await frame(i);}
  for(const [i,dir] of ['left','up','right','down'].entries()){
    await evalScene('s.playerFacing='+JSON.stringify(dir)+';return true;');
    await sleep(175);await frame(6+i);
  }
  await evalScene('return s.cultivation.toggle(s.animationNpc);');
  for(let i=10;i<=13;i++){await sleep(95);await frame(i);}
}

async function controlledCases({send,evalScene}){
  const cases=await evalScene(`
    const w=s.populationWorld,{n}=s.veinTest;
    s.endPossession();s.cultivation.interrupt(n);
    const approach=a=>[[-28,0],[28,0],[0,-28],[0,28]].map(([dx,dy])=>({x:a.x+dx,y:a.y+dy}))
      .find(p=>!s.monsterSafe(p)&&s.monsterLine(p,a)&&s.footprintTerrainOpen(p.x,p.y,8,4));
    const i=s.livingKnowledge,weak=w.environment.fauna.find(a=>a.realmIndex===0&&a.species==='wolf'&&a.alive&&!s.monsterSafe(a)&&approach(a));
    const strong=w.environment.fauna.find(a=>a.realmIndex===2&&a.alive);
    const fixture=(rank,hp,a,knowledge)=>{
      Object.assign(n,approach(a)??{x:a.x+28,y:a.y},{realmIndex:rank,realmLevel:1,hp,mp:500,goalAction:'idle',action:'idle'});
      n.knowledge.general.fauna=knowledge;i.active.delete(n.id);s.syncGroundOccupancy();
      i.respond(n,a,w.environment.faunaClockMs);
      const first=n.threatDecision;i.respond(n,a,w.environment.faunaClockMs+100);
      return {...first,stable:n.threatDecision===first};
    };
    const foundation=fixture(1,320,weak,18),gold=fixture(2,1280,weak,82);
    const danger=fixture(0,100,strong,25),wounded=fixture(2,40,weak,82);
    const monster=i.foresee(weak,{...n,realmIndex:3},w.environment.faunaClockMs,0,false);
    const mature=i.inspectFauna(strong),young=i.inspectFauna(weak);
    const found=fixture(1,320,weak,25);
    const hp=weak.hp;
    i.tick(w.environment.faunaClockMs);
    return {foundation,gold,danger,wounded,monster,found,retaliation:{before:hp,after:weak.hp},
      intellect:{mature:mature.intelligence,young:young.intelligence},learned:Object.keys(n.knowledge.facts)};
  `);
  assert.equal(cases.foundation.choice,'counter');
  assert.equal(cases.gold.choice,'counter');
  assert.ok(['retreat','help'].includes(cases.danger.choice)&&['retreat','help'].includes(cases.wounded.choice));
  assert.equal(cases.monster,'retreat');
  assert.ok(cases.gold.stable&&cases.danger.stable);
  assert.ok(cases.retaliation.after<cases.retaliation.before);
  assert.ok(cases.intellect.mature>cases.intellect.young);
  await writeFile(join(folder,'decision-traces.json'),JSON.stringify(cases,null,2)+'\n');
}

async function verifyProductionAndReload({send,evalScene,visit,ready}){
  const made=await evalScene(`
    s.endPossession();
    const w=s.populationWorld,m=s.merchants,market=m.shops.get('city-market'),forge=m.shops.get('city-forge');
    const {npc}=s.intelligenceHerb;
    w.clock.paused=true;w.clock.minute=540;
    const count=(v,id)=>v.shop.stock.find(x=>x.itemId===id)?.count??0;
    market.shop.stock=market.shop.stock.filter(x=>x.itemId!=='iron_ore');
    market.shop.stock.push({itemId:'iron_ore',count:3});
    forge.shop.stock=forge.shop.stock.filter(x=>!['iron_ore','wolf_fang','wolf_pelt','iron_sword'].includes(x.itemId));
    forge.shop.stock.push({itemId:'wolf_pelt',count:1});
    const owner=forge.owner;
    Object.assign(owner,forge.position,{alive:true,action:'work',goalAction:'work',decisionSlot:'shop-shift:'+forge.shop.id,
      hunger:0,fatigue:0,safety:100,marketVisit:undefined,convalescence:undefined});
    forge.shop.cash=Math.max(120,forge.shop.cash);forge.shop.business.inventoryCost.wolf_pelt=9;
    m.businessHour=-1;
    const trades=w.economy.businessMetrics.wholesale,total=w.shops.reduce((sum,v)=>sum+v.cash,0)+w.factions.reduce((sum,f)=>sum+f.wealth,0);
    m.businessTick();
    const conserved=total===w.shops.reduce((sum,v)=>sum+v.cash,0)+w.factions.reduce((sum,f)=>sum+f.wealth,0);
    const cash=market.shop.cash,bag=npc.inventory;
    market.shop.cash=0;npc.inventory=[{itemId:'wolf_pelt',count:1}];
    m.cancel(npc,'Chuẩn bị kiểm tra đổi quầy');
    Object.assign(npc,forge.counter[0],{marketRetryAt:0,hunger:0,fatigue:0,goalAction:'idle',action:'idle',
      skyStep:undefined,tribulation:undefined,manualMeditation:undefined,faunaHuntTargetId:undefined,
      lawResponse:undefined,convalescence:undefined,decisionSlot:undefined});
    const selected=m.start(npc,{side:'sell',itemId:'wolf_pelt',count:1,preferred:market.shop.id});
    const redirect=selected?npc.marketVisit.shopId:null;
    m.cancel(npc,'Kết thúc kiểm tra đổi quầy');
    market.shop.cash=cash;npc.inventory=bag;
    const stale=w.npcs.find(n=>n.alive&&n!==npc&&n!==forge.owner&&n!==market.owner);
    stale.decisionSlot='defend:fauna';stale.faunaHuntTargetId='absent-fauna';stale.goalAction='fight';
    stale.threatDecision={target:'absent-fauna',choice:'counter',at:0};
    const save=s.persistPopulation();
    const digest=(v)=>({id:v.shop.id,cash:v.shop.cash,stock:v.shop.stock.map(({itemId,count})=>({itemId,count})),business:v.shop.business});
    return {save,conserved,redirect,stale:stale.id,facts:npc.knowledge.facts,id:npc.id,market:digest(market),forge:digest(forge),
      ore:count(market,'iron_ore'),pelt:count(forge,'wolf_pelt'),swords:count(forge,'iron_sword'),wholesale:w.economy.businessMetrics.wholesale-trades,
      swordId:forge.shop.stock.find(x=>x.itemId==='iron_sword')?.instances?.[0]?.id};
  `);
  assert.ok(made.save&&made.conserved&&made.wholesale>=1&&made.ore===1&&made.pelt===0&&made.swords===1&&made.swordId,JSON.stringify(made));
  assert.equal(made.redirect,'city-forge');
  await visit('/?testMode=1',ready);
  const reload=await evalScene(`
    const w=s.populationWorld,m=s.merchants,n=w.npcs.find(n=>n.id===${JSON.stringify(made.id)});
    w.clock.paused=true;
    const digest=(id)=>{const {shop}=m.shops.get(id);return {id,cash:shop.cash,stock:shop.stock.map(({itemId,count})=>({itemId,count})),business:shop.business};};
    const swordId=m.shops.get('city-forge').shop.stock.find(x=>x.itemId==='iron_sword')?.instances?.[0]?.id;
    return {facts:n.knowledge.facts,market:digest('city-market'),forge:digest('city-forge'),swordId};
  `);
  assert.deepEqual(reload,{facts:made.facts,market:made.market,forge:made.forge,swordId:made.swordId});
  const chair=await evalScene(`
    const stale=s.scheduler.byId.get(${JSON.stringify(made.stale)}).npc;
    const table=s.society.places.get('tea'),seat=table.seats.find(p=>p.facing==='down')??table.seats[0];
    const n=s.populationWorld.npcs.find(n=>n.id===${JSON.stringify(made.id)}),sprite=s.npcSprites.get(n.id);
    Object.assign(n,{x:seat.x,y:seat.y,action:'rest',goalAction:'rest',flight:undefined,underground:undefined});
    sprite.setPosition(n.x,n.y).setData('moving',false);
    s.society.visits[n.id]={venue:'tea',seat:seat.id,table:seat.table,phase:'using'};
    s.navigateCameraTo(n.x,n.y,'test',true,1.8);
    s.syncNpcSpriteVisibility(s.scheduler.byId.get(n.id),true);
    const pose=s.cultivation.poseFor(n,s.time.now);
    return {chair:pose?.chair,id:n.id,seat:seat.id,staleCleared:!stale.faunaHuntTargetId&&stale.decisionSlot!=='defend:fauna'};
  `);
  assert.ok(chair.chair&&chair.staleCleared);
  let rendered;
  const saveChair=async name=>{
    const r=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(join(folder,name+'.png'),Buffer.from(r.data,'base64'));
  };
  for(let i=0;i<12;i++){
    await sleep(200);
    rendered=await evalScene(`
      const r=s.npcAppearanceFleet.entries.get(${JSON.stringify(chair.id)})?.renderer;
      return {visible:r?.root.visible,pose:r?.meditation??null};
    `);
    if(rendered.visible&&rendered.pose?.chair&&rendered.pose.amount>.95)break;
  }
  assert.ok(rendered.visible&&rendered.pose?.chair&&rendered.pose.amount>.95,JSON.stringify(rendered));
  await saveChair('seated-chair');
  for(let i=0;i<8;i++){
    await evalScene('s.populationWorld.clock.minute++;return true;');
    await sleep(125);
    await saveChair('seated-chair-motion-'+String(i).padStart(2,'0'));
  }
  await writeFile(join(folder,'production-and-reload.json'),JSON.stringify({made,reload,chair,rendered},null,2)+'\n');
}
