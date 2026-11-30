import { TRIBULATIONS, beginTribulation, needsTribulation, planTribulation, stepTribulation,
  tribulationLocked, worldMinute } from '../dao/TribulationSystem.ts';
import { cultivationStats,cultivationView } from '../systems/CultivationSystem.ts';
import { cultivationRequired } from '../systems/RealmConfig.ts';
import { npcCultivationRate } from '../dao/AutonomousNPCSystem.ts';
import { MeditationSpots } from './MeditationSpots.js';
import { TribulationVisuals } from './TribulationVisuals.js';
import { caveDistance,caveOpen } from './UndergroundMaps.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const phases={cloud:'BreakthroughPrepare',warning:'BreakthroughPrepare',strike:'CultivationAbsorb',
  success:'BreakthroughSuccess',failure:'BreakthroughFailure'};
const qiColors={metal:0xeed394,wood:0x9ee1a3,water:0x90d8f6,fire:0xf4ae7e,earth:0xd8bd8d};
const mineQi=[1.5,2,3,5];

export class WorldCultivation {
  constructor(scene){
    this.scene=scene;
    this.world=scene.populationWorld;
    this.visuals=scene.add.graphics().setDepth(6500);
    this.stormVisuals=new TribulationVisuals(scene);
    this.poses=new Map();
    this.aware=new Map();
    this.flashes=new Map();
    this.spots=new MeditationSpots(scene);
    this.biomes=(scene.map.getObjectLayer('RegionMarkers')?.objects??[]).map(r=>({r,id:scene.prop(r,'regionId')??''}));
    this.isSeated=this.isSeated.bind(this);
    this.sites=[];
    const center=scene.markers.find(m=>m.id==='sect-yard');
    if(center)for(const [dx,dy] of [[84,-116],[-84,-116],[125,0],[-125,0],[160,-125],[-160,-125],[200,100],[-200,100],[260,0],[-260,0]]){
      const p={x:center.x+dx,y:center.y+dy,name:'Thanh Vân Tông'};
      if(this.spots.tribulationSafe(p)&&scene.canReachPoint(center,p)&&[[0,0],[22,0],[-22,0],[0,16],[0,-16]].every(([x,y])=>
        scene.footprintTerrainOpen(p.x+x,p.y+y,9,6)))this.sites.push(p);
    }
    for(const p of this.spots.tribulationSpots)if(this.sites.length<12&&center&&distance(p,center)<245&&
      this.sites.every(other=>distance(other,p)>58))this.sites.push({...p,name:'Thanh Vân Tông'});
  }

  request(npc){
    if(npc.underground){npc.shortGoal='Đã đủ tu vi, cần lên mặt đất để độ Thiên Kiếp';return true;}
    if(!needsTribulation(npc))return false;
    if(npc.tribulation)return true;
    const radius=TRIBULATIONS[npc.realmIndex].radius;
    const occupied=this.world.npcs.filter(n=>n.tribulation&&n.alive);
    const site=this.sites.filter(p=>this.scene.canReachPoint(npc,p)&&
      occupied.every(n=>distance(n.tribulation.site,p)>Math.max(radius,TRIBULATIONS[n.tribulation.realm]?.radius??0)+32))
      .sort((a,b)=>distance(a,npc)-distance(b,npc))[0];
    if(!site){
      npc.shortGoal='Chờ điểm độ kiếp an toàn';npc.actionCooldown=30;
      return true;
    }
    if(!planTribulation(this.world,npc,site))return true;
    this.spots.release(npc);
    npc.actionTarget={x:site.x,y:site.y};
    npc.manualMeditation=false;
    npc.goalAction='cultivate';npc.shortGoal='Tìm nơi an toàn để độ Thiên Kiếp';
    this.scene.workstations.release(npc.id);this.scene.npcRoutes.delete(npc.id);
    this.scene.scheduler.byId.get(npc.id).waitingForSlot=false;
    this.scene.requestBackgroundSave();
    return true;
  }

  interrupt(npc){
    const manual=npc.manualMeditation;
    npc.manualMeditation=false;
    if(manual){npc.meditationBlockedUntil=worldMinute(this.world)+8;npc.goalAction='idle';}
    this.spots.release(npc);
    if(npc.tribulation?.phase==='travel')delete npc.tribulation;
    if(tribulationLocked(npc))return;
    if(npc.action==='cultivate'){npc.action='idle';npc.actionProgress=0;}
  }

  localQi(npc,p=npc){
    const scene=this.scene,d=npc.underground,site=d&&scene.underground?.sites.get(d.siteId);
    if(site?.kind==='spirit')return {name:site.name,factor:mineQi[site.grade-1]??1.5};
    if(site)return {name:site.name,factor:site.kind==='auction'?1:1.25};
    const campus=scene.sectCampus,member=npc.faction==='Thanh Vân Tông';
    const at=(id,radius)=>{const marker=campus?.site(id);return marker&&distance(p,marker)<=radius;};
    for(let i=0;i<8;i++){
      if(member&&at('retreat-seat-'+i,15)&&['elder','sect_leader'].includes(npc.populationRole))return {name:'Động phủ trưởng lão',factor:3};
      if(member&&at('true-seat-'+i,15)&&['chân_truyền','trưởng_lão','chưởng_môn'].includes(npc.sectRank))return {name:'Tụ Linh Trận',factor:2.5};
      if(member&&at('inner-seat-'+i,15)&&npc.sectRank!=='ngoại_môn')return {name:'Khu tu luyện nội môn',factor:2};
      if(member&&at('seat-'+i,15))return {name:'Khu tu luyện ngoại môn',factor:1.5};
    }
    const vein=[...(campus?.spiritVeins.sites.values()??[])].find(v=>v.state.discovered&&distance(p,v.point)<72);
    if(vein)return {name:'Ven '+vein.name,factor:Math.min(1.5,mineQi[vein.grade-1]??1)};
    if((this.world.environment.timberSources??[]).some(tree=>tree.renewAt===undefined&&distance(p,tree)<66))
      return {name:'Dưới cổ thụ',factor:1.5};
    if(scene.flowSprites?.some(f=>f.getData('waterKind')==='shanhe-waterfall'&&distance(p,f)<85)||
      [[38,0],[-38,0],[0,38],[0,-38]].some(([x,y])=>scene.monsterWater(p.x+x,p.y+y,2,2)))
      return {name:'Ven mặt nước',factor:1.3};
    const forest=this.biomes.some(({r,id})=>/forest|outer-wood/.test(id)&&p.x>=r.x&&p.x<=r.x+r.width&&p.y>=r.y&&p.y<=r.y+r.height);
    if(forest||scene.westWilds?.regionAt(p.x))return {name:'Rừng tự nhiên',factor:1.2};
    return {name:scene.regionAtPoint(p.x,p.y),factor:1};
  }

  danger(npc,p){
    if(this.scene.monsterSafe(p))return false;
    for(const {actor} of this.scene.groundOccupancy.near(p.x,p.y,86)){
      if(actor.alive&&actor.species&&(actor.targetNpcId===npc.id||actor.realmIndex>npc.realmIndex)&&
        distance(actor,p)<86&&this.scene.monsterLine(p,actor))return true;
    }
    return false;
  }

  manualReason(npc){
    const scene=this.scene,d=npc?.underground;
    if(!npc?.alive||npc.ascended)return 'Tu sĩ đã tử vong hoặc rời khỏi thế giới.';
    if(npc.flight||npc.skyStep)return 'Cần hạ xuống mặt đất trước khi đả tọa.';
    if(npc.tribulation)return 'Đang chuẩn bị hoặc chịu Thiên Kiếp.';
    if(scene.characterRigPreview?.npc===npc&&(scene.characterRigPreview.mount?.attached||scene.characterRigPreview.mount?.locked))
      return 'Cần xuống khỏi thú cưỡi.';
    if(scene.martialCombat?.casts.has(npc.id)||d?.nodeId||d?.auctionSeated||d?.auctionAssist||
      ['awaiting-rescue','detained'].includes(scene.civic?.state.custody[npc.id]?.status))
      return 'Hãy kết thúc hành động hiện tại trước khi đả tọa.';
    if(d){
      const floor=scene.underground?.sites.get(d.siteId)?.map.floors[d.floor];
      if(!floor)return 'Đang chuyển bản đồ.';
      if(!caveOpen(floor,d.x,d.y))return 'Ô hiện tại trong hang không thể đứng.';
      const beast=scene.underground.state.instances[d.siteId]?.beasts[d.floor];
      if(d.staggerUntil>scene.underground.now||d.combatUntil>scene.underground.now||
        beast?.hp>0&&beast.phase!=='BURIED_IDLE'&&caveDistance(d,beast)<4)
        return 'Đang giao chiến dưới lòng đất.';
    }else{
      const combat=npc.combatHealth,now=this.world.environment.faunaClockMs;
      if(scene.recovery?.engaged.has(npc.id)||now-Math.max(combat?.lastTakenAt??-Infinity,combat?.lastDealtAt??-Infinity)<8000)
        return 'Đang giao chiến hoặc vừa chịu đòn.';
      if(npc.wallLevel){
        if(!scene.ramparts.open(npc.x,npc.y,8,4))return 'Vị trí trên tường thành bị chặn.';
      }else{
        const row=Math.floor(npc.y/32),col=Math.floor((npc.x+scene.westOffsetX)/32);
        if(scene.monsterWater(npc.x,npc.y,8,4)&&!(scene.roadLayer?.data[row]?.[col]?.index>=0))
          return 'Không thể đả tọa dưới nước.';
        if(!scene.footprintTerrainOpen(npc.x,npc.y,8,4))return 'Vị trí hiện tại nằm trong vật cản.';
      }
    }
    return '';
  }

  status(npc){
    const qi=this.localQi(npc),v=cultivationView(npc),stats=cultivationStats(npc);
    const gain=npcCultivationRate(npc,qi.factor),regen=stats.mpRegen*qi.factor/40;
    return `${qi.name} · linh khí ×${qi.factor} · ${v.xp.toFixed(1)}/${v.required} tu vi · +${gain.toFixed(2)} tu vi/phút · ${npc.manualMeditation?`Đang đả tọa · +${regen.toFixed(2)} linh lực/phút`:'Chưa đả tọa'}`;
  }

  toggle(npc){
    if(npc?.manualMeditation){this.interrupt(npc);return true;}
    const reason=this.manualReason(npc);
    if(reason){this.scene.worldPopulationToast(reason);return false;}
    this.spots.release(npc);
    npc.manualMeditation=true;
    npc.meditationBlockedUntil=worldMinute(this.world);
    npc.action=npc.goalAction='cultivate';npc.actionTarget={x:npc.x,y:npc.y};
    npc.actionProgress=0;
    this.scene.heavenActions.stopFishing();
    return true;
  }

  tick(){
    const now=worldMinute(this.world),scene=this.scene;
    for(const n of this.world.npcs){
      const t=n.tribulation;
      if(n.id!==scene.possessedNpcId)n.manualMeditation=false;
      if(!n.alive||n.ascended||n.underground||n.wallLevel||n.id===scene.possessedNpcId||n.goalAction!=='cultivate'||n.flight||n.skyStep||t)this.spots.release(n);
      if(n.manualMeditation&&!t&&n.alive&&now>=(n.meditationBlockedUntil??0)){
        if(this.manualReason(n))this.interrupt(n);
        else scene.populationSimulation.meditateAtRest(n,this.world.clock.day,this.world.clock.minute);
      }
      if(!t)continue;
      if(t.phase==='travel'){
        if(!n.alive||now>=t.nextAt||n.goalAction==='fight'||n.goalAction==='flee'||n.hp<cultivationStats(n).hpMax*.42||
          !n.inventory.some(stack=>stack.itemId==='qi_pill'&&stack.count>0)){
          delete n.tribulation;n.manualMeditation=false;n.actionCooldown=Math.max(n.actionCooldown,25);scene.requestBackgroundSave();continue;
        }
        if(distance(n,t.site)<=9&&this.spots.open(n,n)&&beginTribulation(this.world,n)){
          n.manualMeditation=false;scene.npcRoutes.delete(n.id);scene.requestBackgroundSave();
        }
        continue;
      }
      const strikes=t.strikes;
      if(stepTribulation(this.world,n)){
        if(t.strikes>strikes)this.flashes.set(n.id,{at:scene.time.now,strike:t.strikes,id:t.id});
        if(!n.tribulation)this.flashes.delete(n.id);
        if(!tribulationLocked(n)){
          n.actionTarget=n.home??{x:n.x,y:n.y};
          scene.scheduler.byId.get(n.id).thinkDue=scene.scheduler.time+2400;
          scene.npcRoutes.delete(n.id);
        }
        scene.requestBackgroundSave();
      }
      if(tribulationLocked(n))this.warnNeighbors(n,t,now);
    }
  }

  warnNeighbors(subject,t,now){
    if(t.phase==='cloud')return;
    const scene=this.scene,radius=TRIBULATIONS[t.realm].radius,anchor=t.anchor??subject;
    for(const body of scene.groundOccupancy.near(anchor.x,anchor.y,radius+68)){
      const n=body.actor;
      if(n===subject||!n.alive||n.species||n.flight||n.tribulation||n.id===scene.possessedNpcId)continue;
      const range=distance(n,anchor);
      if(range>=radius+68)continue;
      const last=this.aware.get(n.id);
      if(last?.id===t.id&&now-last.at<5)continue;
      if(range>=radius){
        if(last?.id===t.id||n.goalAction!=='idle'&&n.goalAction!=='rest'||
          n.profession!=='tu_si'&&(n.aiProfile?.axes?.courage??0)<65||
          !scene.groundPositionOpen(n,n.x,n.y))continue;
        this.aware.set(n.id,{id:t.id,at:now,until:now+4});
        scene.npcRoutes.delete(n.id);
        n.actionTarget={x:n.x,y:n.y};n.goalAction='idle';n.action='idle';n.shortGoal='Quan sát Thiên Kiếp từ xa';
        continue;
      }
      const angle=Math.atan2(n.y-anchor.y,n.x-anchor.x);
      const target=[0,.52,-.52,1.04,-1.04,Math.PI].map(offset=>({x:Math.round(anchor.x+Math.cos(angle+offset)*(radius+34)),
        y:Math.round(anchor.y+Math.sin(angle+offset)*(radius+34))})).find(p=>
        scene.groundPositionOpen(n,p.x,p.y)&&scene.canReachPoint(n,p));
      if(!target)continue;
      this.aware.set(n.id,{id:t.id,at:now,until:now+6});
      scene.merchants?.cancel(n,'Tránh vùng Thiên Lôi');
      scene.workstations.release(n.id);scene.npcRoutes.delete(n.id);
      n.actionTarget=target;n.goalAction='flee';n.action='travel';n.shortGoal='Tránh vùng Thiên Lôi';
      if(last?.id!==t.id){
        n.memories.push({day:this.world.clock.day,text:'Tránh thiên lôi gần '+t.site.name+'.',kind:'tribulation',otherId:subject.id,sourceId:t.id});
        if(n.memories.length>12)n.memories.shift();
      }
    }
  }

  fleeing(npc){return (this.aware.get(npc.id)?.until??0)>worldMinute(this.world);}

  standingUp(npc,time){
    return this.poses.has(npc.id)&&npc.goalAction!=='fight'&&npc.goalAction!=='flee'&&
      this.poseFor(npc,time)?.name==='StandUp';
  }

  guardResting(npc){
    return npc.populationRole==='city_guard'&&npc.id!==this.scene.possessedNpcId&&
      npc.decisionSlot==='guard-relief'&&npc.goalAction==='rest'&&npc.action==='rest'&&
      npc.actionTarget&&distance(npc,npc.actionTarget)<=12;
  }

  isSeated(npc){
    if(!npc.alive||npc.underground||npc.flight||npc.skyStep)return false;
    if(npc.manualMeditation)return true;
    if(npc.wallLevel)return false;
    if(npc.tribulation&&npc.tribulation.phase!=='travel'||this.guardResting(npc)||this.scene.society?.isSeated(npc))return true;
    return Boolean(npc.meditationSpot&&npc.action==='cultivate'&&npc.goalAction==='cultivate'&&
      worldMinute(this.world)>=(npc.meditationBlockedUntil??0)&&distance(npc,npc.meditationSpot)<=7&&
      (npc.meditationSpot.free||this.scene.groundOccupancy.bodies.get(npc.id)?.seated||this.spots.open(npc,npc)));
  }

  poseFor(npc,time){
    const preview=this.arena?.pose(npc);
    if(preview)return preview;
    const t=npc.tribulation,actor=this.scene.npcSprites.get(npc.id);
    const rest=this.guardResting(npc)||this.scene.society?.isSeated(npc);
    const seated=this.isSeated(npc)&&!actor?.getData('moving');
    let pose=this.poses.get(npc.id);
    if(!pose&&!seated)return null;
    const sim=this.scene.scheduler.time;
    if(!pose||pose.seated!==seated){pose={seated,at:time,simAt:sim};this.poses.set(npc.id,pose);}
    const elapsed=Math.max(time-pose.at,sim-pose.simAt);
    if(!seated&&elapsed>=360){this.poses.delete(npc.id);return null;}
    const name=(t&&phases[t.phase])||(seated?elapsed<100?'PrepareMeditation':elapsed<360?'SitDown':
      rest?'RestIdle':Math.floor(elapsed/1100)%3===2?'CultivationAbsorb':'MeditationIdle':'StandUp');
    const amount=t&&t.phase!=='travel'?1:seated?Math.max(0,Math.min(1,(elapsed-100)/260)):Math.max(0,1-elapsed/360);
    const gesture=seated?this.scene.society?.gesture(npc):undefined;
    return {name,amount,rest,gesture,chair:Boolean(this.scene.society?.isSeated(npc)),breath:gesture?Number(gesture==='nod'):Math.floor(time/420)%3===1?1:0,
      shocked:time-(this.flashes.get(npc.id)?.at??-10000)<125};
  }

  draw(time){
    const g=this.visuals,view=this.scene.cameras.main.worldView;
    g.clear();
    let meditators=0;
    for(const n of this.world.npcs){
      const actor=this.scene.npcSprites.get(n.id);
      if(!actor||n.x<view.x-175||n.x>view.right+175||n.y<view.y-40||n.y>view.bottom+240)continue;
      const pose=actor.visible&&n.alive?this.poseFor(n,time):null;
      if(pose?.amount>.7&&!pose.rest&&this.isSeated(n)&&meditators++<22){
        const count=Math.min(7,3+Math.round(this.localQi(n).factor));
        g.fillStyle(qiColors[n.spiritualRoot]??0x83ecd0,.8);
        for(let i=0;i<count;i++){
          const a=time/1150+i*Math.PI*2/count;
          g.fillRect(Math.round(n.x+Math.cos(a)*17),Math.round(n.y-13+Math.sin(a)*6),2,2);
        }
      }
    }
    if(this.arena)this.arena.draw(time);
    else this.stormVisuals.live(time,this.world,this.flashes);
    if(this.debug)this.drawTraffic(g,view);
  }

  drawTraffic(g,view){
    const scene=this.scene;
    for(const [id,entry] of scene.scheduler.byId){
      const {npc}=entry;
      if(!npc.alive||!view.contains(npc.x,npc.y))continue;
      const body=scene.groundOccupancy.bodies.get(id);
      if(body?.seated)g.lineStyle(1,0x94f7c9,.95).strokeRect(body.x-body.width/2,body.y-body.height/2,body.width,body.height);
      const renderer=scene.npcAppearanceFleet?.entries.get(id)?.renderer;
      const a=renderer?.meditationAnchors;
      if(a){
        const point=(p,color)=>{
          const x=renderer.root.x+(p[0]-32)*renderer.root.scaleX;
          const y=renderer.root.y+(p[1]-93)*renderer.root.scaleY;
          g.fillStyle(color,1).fillRect(x-1,y-1,3,3);
          return {x,y};
        };
        const neck=point(a.neck,0xf1ba56),chest=point(a.body,0x64e8e8);
        point([a.neck[0],a.neck[1]-12],0xf383af);
        g.lineStyle(1,0xf1ba56,.9).lineBetween(neck.x,neck.y,chest.x,chest.y);
      }
      if(id!==scene.selectedNpcId&&!entry.bypass)continue;
      const route=entry.bypass?.points.slice(entry.bypass.index)??scene.npcRoutes.get(id)?.points.slice(npc.routeIndex??0,16);
      if(route?.length){
        g.lineStyle(1,0xe8a751,.95);g.beginPath();g.moveTo(npc.x,npc.y);
        for(const p of route)g.lineTo(p.x,p.y);
        g.strokePath();
        for(const p of route)g.fillStyle(0xe8a751,.95).fillRect(p.x-1,p.y-1,3,3);
      }
      if(entry.velocity)g.lineStyle(1,0x67b7fd,1).lineBetween(npc.x,npc.y,npc.x+entry.velocity.x*.5,npc.y+entry.velocity.y*.5);
    }
  }

  diagnostics(){
    const scene=this.scene;
    return [...scene.scheduler.byId.values()].filter(e=>e.npc.alive).map(e=>{
      const t=scene.npcRoutes.get(e.npc.id),b=scene.groundOccupancy.bodies.get(e.npc.id),time=scene.scheduler.time;
      return {id:e.npc.id,spot:e.npc.meditationSpot??null,seated:b?.seated??false,footprint:b?[b.width,b.height]:null,
        waypoint:e.bypass?.points[e.bypass.index]??t?.points[e.npc.routeIndex]??null,
        velocity:e.velocity??{x:0,y:0},repaths:e.seatedRepaths??0,stuckMs:e.blockedSince?time-e.blockedSince:0,
        wait:e.seatedWaitUntil>time?'meditation-obstacle':e.waitingForSlot?'reserved-position':e.passageWait??null};
    });
  }

  mountDemo(){
    const scene=this.scene;
    const panel=document.createElement('aside');
    panel.className='drawer';
    panel.id='cultivation-demo';
    panel.style.cssText='left:16px;right:auto;top:auto;bottom:66px;width:min(330px,calc(100vw - 32px));z-index:23';
    panel.innerHTML='<header><b>Sân thử Thiên Kiếp</b></header><p>Bản lưu thử riêng</p><div class="drawer-row">'+
      '<button type="button" data-rank="0">Trúc Cơ</button><button type="button" data-rank="2">Nguyên Anh</button>'+
      '<button type="button" data-rank="3" data-injured>Hóa Thần · trọng thương</button></div><p role="status"></p>';
    const status=panel.querySelector('[role=status]');
    for(const button of panel.querySelectorAll('[data-rank]'))button.onclick=()=>{
      const rank=Number(button.dataset.rank);
      const choice=this.world.npcs.find(n=>n.alive&&!n.tribulation&&!n.flight&&
        n.populationRole===(rank===0?'low_disciple':'elder'));
      const site=this.sites.find(p=>choice&&scene.groundPositionOpen(choice,p.x,p.y)&&
        this.world.npcs.every(n=>!n.tribulation||distance(n.tribulation.site,p)>(TRIBULATIONS[rank].radius+40)));
      if(!site){status.textContent='Chưa có điểm trống. Chờ lượt đang diễn ra kết thúc.';return;}
      Object.assign(choice,{x:site.x,y:site.y,realmIndex:rank,realmLevel:10,xp:cultivationRequired(rank,10),fatigue:0,hunger:10,talent:85,
        action:'cultivate',goalAction:'cultivate',actionCooldown:0,marketVisit:undefined});
      const stats=cultivationStats(choice),low=button.hasAttribute('data-injured');
      choice.hp=Math.ceil(stats.hpMax*(low?.51:1));choice.mp=stats.mpMax;
      choice.inventory=[...choice.inventory.filter(stack=>stack.itemId!=='qi_pill'),{itemId:'qi_pill',count:1}];
      scene.npcSprites.get(choice.id).setPosition(choice.x,choice.y).setDepth(choice.y).setData('moving',false);
      this.request(choice);
      this.tick();
      scene.cameraTween?.stop();scene.cameraTween=null;scene.setZoom(1.65);
      scene.cameras.main.centerOn(choice.x,choice.y-68);
      status.textContent=choice.tribulation?choice.name+' · '+choice.shortGoal:'Chưa vào lượt thử.';
    };
    document.body.append(panel);
    scene.events.once('shutdown',()=>panel.remove());
  }
}
