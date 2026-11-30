import { groundFootprint } from './GroundOccupancy.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clearance=[[0,0],[18,0],[-18,0],[0,13],[0,-13]];

export class MeditationSpots {
  constructor(scene){
    this.scene=scene;
    this.reserved=new Map();
    this.approaching=new Map();
    this.memory=new Map();
    this.blockedApproaches=new Map();
    this.spots=[];
    this.tribulationSpots=[];
    this.protected=scene.markers.filter(m=>/gate-|bridge|entrance|stall|quest-office/.test(m.id));
    for(const id of ['sect-yard','south-outskirts','forest-outer','east-grassland','mountain-pass','inn-entrance','old-road-rest','sect-library']){
      const origin=scene.markers.find(m=>m.id===id);
      if(!origin)continue;
      for(const [x,y] of [[-122,-85],[-75,-104],[84,-97],[137,-58],[-123,78],[-69,111],[81,105],[138,63]]){
        const point={x:origin.x+x,y:origin.y+y,area:id};
        if(this.safe(point))this.spots.push(point);
        if(this.tribulationSafe(point))this.tribulationSpots.push(point);
      }
    }
    for(const npc of scene.populationWorld.npcs){
      if(!npc.meditationSpot)continue;
      if(npc.alive&&npc.goalAction==='cultivate'&&this.safe(npc.meditationSpot)&&!this.taken(npc,npc.meditationSpot)){
        this.reserved.set(npc.id,npc.meditationSpot);
      }else delete npc.meditationSpot;
    }
  }

  safe(p){
    const scene=this.scene;
    if(!scene.trafficZones.clear(p,18))return false;
    return clearance.every(([x,y])=>{
      const px=p.x+x,py=p.y+y;
      return !scene.monsterWater(px,py)&&scene.footprintTerrainOpen(px,py,11,7);
    });
  }

  tribulationSafe(p){
    const s=this.scene;
    if(this.protected.some(m=>distance(m,p)<(m.id.includes('bridge')||m.id.startsWith('gate-')?88:39)))return false;
    return clearance.every(([x,y])=>{
      const px=p.x+x,py=p.y+y,col=Math.floor((px+s.westOffsetX)/32),row=Math.floor(py/32);
      return !(s.roadLayer?.data[row]?.[col]?.index>=0)&&!(s.oldRoadLayer?.layer.data[row]?.[col]?.index>=0)&&
        !s.monsterWater(px,py)&&s.footprintTerrainOpen(px,py,12,7);
    });
  }

  taken(npc,p){
    for(const [id,spot] of this.reserved)if(id!==npc.id&&distance(spot,p)<38)return true;
    for(const body of this.scene.groundOccupancy.near(p.x,p.y,38)){
      if(body.id!==npc.id&&body.floor===0&&body.seated&&distance(body,p)<38)return true;
    }
    return false;
  }

  open(npc,p){
    return this.scene.groundOccupancy.open({id:npc.id,...groundFootprint(npc,false,true)},p.x,p.y);
  }

  reserve(npc){
    const s=this.scene,traffic=s.trafficZones,now=s.scheduler.time,deferred=this.blockedApproaches.get(npc.id);
    if(npc.id===s.possessedNpcId||npc.underground||npc.wallLevel||npc.flight||npc.skyStep||npc.tribulation)return null;
    if(deferred&&now<deferred.retry)return null;
    if(deferred&&now>=deferred.until)this.blockedApproaches.delete(npc.id);
    const avoiding=this.blockedApproaches.get(npc.id);
    const old=this.reserved.get(npc.id);
    if(old&&this.safe(old)&&!this.taken(npc,old)&&!s.cultivation.danger(npc,old)){
      const d=distance(npc,old),approach=this.approaching.get(npc.id);
      if(d<=7){this.approaching.delete(npc.id);this.memory.set(npc.id,old);return old;}
      if(!approach||d<approach.distance-7)this.approaching.set(npc.id,{distance:d,at:now});
      if(!approach||now-approach.at<17000||d<approach.distance-7)return old;
      return this.relocate(npc,old);
    }
    this.release(npc);
    const formation=npc.faction==='Thanh Vân Tông'&&this.campus;
    const senior=['elder','sect_leader'].includes(npc.populationRole);
    const prefix=senior?'retreat-seat-':
      npc.sectRank==='chân_truyền'?'true-seat-':npc.sectRank==='nội_môn'?'inner-seat-':'seat-';
    const seats=formation?Array.from({length:8},(_,i)=>formation.site(prefix+i)).filter(p=>p&&distance(npc,p)<460):[];
    const local=traffic.nearby(npc,npc,[36,68,112]);
    const memory=this.memory.get(npc.id);
    const places=Object.values(npc.knowledge?.facts??{}).filter(f=>f.field==='geography'&&f.point&&f.confidence>=60&&distance(npc,f.point)<260)
      .sort((a,b)=>b.seen-a.seen).slice(0,3).map(f=>f.point);
    const familiar=[memory,npc.home,...places].filter(p=>p&&distance(npc,p)<260);
    const choices=[...seats,...familiar,...this.spots.filter(p=>distance(npc,p)<230),...local,{x:npc.x,y:npc.y}];
    const scored=[];
    for(const p of choices){
      if(!this.safe(p)||this.taken(npc,p)||!this.open(npc,p)||!s.canReachPoint(npc,p)||s.cultivation.danger(npc,p)||
        avoiding?.spots.some(q=>distance(p,q)<32))continue;
      const qi=s.cultivation.localQi(npc,p),density=traffic.density(npc,p);
      const reason=seats.includes(p)?'Khu tu luyện được phép':p===npc.home?'Gần nhà':p===memory?'Nơi đã từng đả tọa':places.includes(p)?'Nơi đã biết':qi.name;
      const score=distance(npc,p)*.8+(traffic.clear(p,36)?0:26)+density*20-qi.factor*70-
        (seats.includes(p)?170:0)-(familiar.includes(p)?22:0);
      scored.push({p,score,reason,qi:qi.factor,density});
    }
    const best=scored.sort((a,b)=>a.score-b.score).find(row=>!avoiding||this.segmentTo(npc,row.p));
    if(!best)return null;
    const selected={x:best.p.x,y:best.p.y};
    const entry=s.scheduler.byId.get(npc.id);
    if(entry)entry.meditationReason={reason:best.reason,qi:best.qi,density:best.density};
    npc.meditationSpot=selected;
    this.reserved.set(npc.id,selected);
    this.approaching.set(npc.id,{distance:distance(npc,selected),at:now});
    return selected;
  }

  segmentTo(npc,p){
    const grid=this.scene.groundOccupancy,body=grid.bodies.get(npc.id);
    return body&&distance(npc,p)<140&&grid.clearSegment(body,npc,p);
  }
  relocate(npc,old){
    const now=this.scene.scheduler.time,prior=this.blockedApproaches.get(npc.id);
    const avoided=[...(prior?.spots??[]).slice(-3),old];
    this.blockedApproaches.set(npc.id,{spots:avoided,retry:0,until:now+24000});
    this.release(npc);
    const next=this.reserve(npc);
    if(!next)this.blockedApproaches.get(npc.id).retry=now+5400;
    return next;
  }

  release(npc){
    this.reserved.delete(npc.id);
    this.approaching.delete(npc.id);
    delete npc.meditationSpot;
  }
}
