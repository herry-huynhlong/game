import {faunaEvent,insideHabitat,type FaunaZone} from './FaunaSystem';
import {faunaName,faunaRealm,faunaStats,FAUNA_SPECIES} from './MonsterRegistry';
import {creditBreakthrough} from './DivinePowerLedger';
import {mindFor} from './LivingInstinct';
import {cultivationRequired,REALMS} from '../systems/RealmConfig';
import type {DivineWorldSave,FaunaSave,MonsterPoint} from './types';

type Diet='plant'|'graze'|'omnivore'|'hunt'|'insect'|'ether';
export type LifeActivity='seek-water'|'seek-food'|'drink'|'feed'|'rest'|'cultivate'|'roam';
export type SurvivalSource=MonsterPoint&{id:string;kind:'water'|'forage'|'insects'|'meat';entityId?:string};
export type FaunaLife={
  version:1; ageDays:number; lifespanDays:number; hunger:number; thirst:number; fatigue:number; xp:number;
  bloodline:string; origin:'wild'|'migration'|'birth'; parentId?:string;
  activity:LifeActivity; lastMinute:number; started:number; retryAt?:number; target?:SurvivalSource;
  lastCultivation?:number;
  memory:Record<string,{source:SurvivalSource;at:number}>; breakthroughs:{day:number;realm:number;level:number}[];
  evolved?:{day:number;name:string};
};
export type ForageStock=Record<string,{amount:number;renewAt:number}>;
const distance=(a:MonsterPoint,b:MonsterPoint)=>Math.hypot(a.x-b.x,a.y-b.y);
const hash=(s:string)=>[...s].reduce((x,c)=>(31*x+c.charCodeAt(0))>>>0,7);
const cap=(x:number)=>Math.min(100,Math.max(0,x));
const flora=['wood','wood-king','millennial','flower','vine'];
const undead=['bone-skeleton','bone-general','bone-king','bone-wolf','sand-golem'];
const dietFor=(f:FaunaSave):Diet=>flora.includes(f.species)?'plant':undead.includes(f.species)?'ether':
  ['wolf','eagle','python','sand-worm'].includes(f.species)?'hunt':f.species==='stag'?'graze':
  f.species==='boar'?'omnivore':'insect';
const minutes=(w:DivineWorldSave)=>w.clock.day*1440+w.clock.minute;
const duration:Partial<Record<LifeActivity,number>>={drink:2100,feed:2550,rest:4500,cultivate:3600};

export function ensureFaunaLife(w:DivineWorldSave,f:FaunaSave,origin:FaunaLife['origin']='wild',parentId?:string){
  const base=faunaRealm(f),seed=hash(f.id);
  return f.life??={version:1,ageDays:origin==='birth'?0:f.growth?.age!==undefined?f.growth.age*365:((8+seed%32)+24*base.realmIndex),
    lifespanDays:REALMS[base.realmIndex].lifespan*365,hunger:26+seed%27,thirst:32+seed%24,fatigue:seed%32,xp:0,
    bloodline:f.species==='wolf'&&seed%5===0?'Huyết mạch Thanh Phong':origin==='birth'&&parentId?'Huyết mạch kế thừa':'Huyết mạch bản địa',
    origin,parentId,activity:'roam',lastMinute:minutes(w),started:0,memory:{},breakthroughs:[]};
}
export function recruitFauna(world:DivineWorldSave,beast:FaunaSave,habitat:FaunaZone){
  const parents=(world.environment?.fauna??[]).filter(f=>f!==beast&&f.alive&&f.zoneId===beast.zoneId&&
    f.species===beast.species&&f.life&&f.life.ageDays>=18&&f.life.hunger<72&&f.life.thirst<72);
  const parent=habitat.cap>1&&parents.length>=2&&dietFor(beast)!=='ether'?parents[0]:undefined;
  const life=ensureFaunaLife(world,beast,parent?'birth':'migration',parent?.id);
  if(parent?.life?.bloodline==='Huyết mạch Thanh Phong')life.bloodline=parent.life.bloodline;
  faunaEvent(world,'recruit:'+beast.id,parent?'fauna-birth':'fauna-migration',beast.id,parent?.id??beast.zoneId,
    faunaName(beast)+(parent?' chào đời trong lãnh địa.':' đến định cư tại lãnh địa.'));
}

type Port={
  sources:(f:FaunaSave,z:FaunaZone,diet:Diet)=>SurvivalSource[];
  open:(f:FaunaSave,p:MonsterPoint)=>boolean;
  visible:(a:MonsterPoint,b:MonsterPoint)=>boolean;
  consume:(f:FaunaSave,p:SurvivalSource)=>boolean;
  ambient:(f:FaunaSave,z:FaunaZone)=>number;
  locate?:(p:SurvivalSource)=>MonsterPoint|undefined;
};
export class FaunaLifeSystem {
  constructor(private readonly world:DivineWorldSave,private readonly port:Port){}
  interrupt(f:FaunaSave){
    if(!f.life)return;
    f.life.activity='roam';delete f.life.target;
  }
  plan(f:FaunaSave,z:FaunaZone,now:number){
    const l=ensureFaunaLife(this.world,f),at=minutes(this.world),diet=dietFor(f);
    const elapsed=Math.max(0,Math.min(180,at-l.lastMinute));
    if(elapsed){
      l.lastMinute=at;l.ageDays+=elapsed/1440;
      const rank=faunaRealm(f).realmIndex,adapt=Math.max(.17,1-rank*.17);
      const dry=/^(east-|desert|sand-)/.test(f.zoneId);
      l.hunger=diet==='ether'?0:cap(l.hunger+elapsed*(diet==='plant'?.015:.037)*adapt);
      l.thirst=diet==='ether'?0:cap(l.thirst+elapsed*(dry?.025:diet==='plant'?.022:.053)*adapt);
      l.fatigue=cap(l.fatigue+elapsed*.036);
    }
    const activeDuration=duration[l.activity];
    if(activeDuration){
      if(now-l.started<activeDuration){
        f.state=l.activity==='rest'?'sleep':'idle'; f.roamTarget=undefined;return true;
      }
      const source=l.target,activity=l.activity;
      if((activity==='drink'||activity==='feed')&&source&&this.port.consume(f,source)){
        if(activity==='drink')l.thirst=cap(l.thirst-64);else l.hunger=cap(l.hunger-60);
        l.memory[source.id]={source,at};
        const keys=Object.keys(l.memory);
        if(keys.length>8)delete l.memory[keys.sort((a,b)=>l.memory[a].at-l.memory[b].at)[0]];
        faunaEvent(this.world,'survival:'+f.id+':'+now,'fauna-'+activity,f.id,source.id,faunaName(f)+(activity==='drink'?' uống nước.':' tìm được thức ăn.'));
      }
      if(activity==='rest')l.fatigue=cap(l.fatigue-61);
      if(activity==='cultivate')this.cultivate(f,z);
      l.activity='roam';delete l.target;l.retryAt=now+2200;
    }
    if(l.target){
      if(l.target.entityId){
        const current=this.port.locate?.(l.target);
        if(current)Object.assign(l.target,{x:current.x,y:current.y});
        else {l.activity='roam';delete l.target;return false;}
      }
      if(!insideHabitat(l.target,z,6)||distance(f,l.target)>Math.max(120,f.leashRadius??z.leash??190)||now-l.started>15000){
        l.activity='roam';delete l.target;l.retryAt=now+3000;
      }else if(distance(f,l.target)<=10){
        l.activity=l.activity==='seek-water'?'drink':l.activity==='seek-food'?'feed':'rest';
        l.started=now;f.state='idle';f.roamTarget=undefined;return true;
      }else {f.roamTarget=l.target;f.state='return';return true;}
    }
    if(now<(l.retryAt??0))return false;
    if(diet==='plant'||diet==='ether'&&FAUNA_SPECIES[f.species].speed===0){
      if(elapsed&&diet==='plant'){l.hunger=cap(l.hunger-elapsed*.026);l.thirst=cap(l.thirst-elapsed*.03);}
      if(elapsed&&l.fatigue>44)l.fatigue=cap(l.fatigue-elapsed*.13);
      if(elapsed&&Math.floor(at/30)!==Math.floor((at-elapsed)/30))this.cultivate(f,z);
      return false;
    }
    const kind=l.thirst>=57?'water':l.hunger>=57?'food':null;
    if(kind){
      const perception=120+mindFor(f).intelligence*1.5;
      const available=this.port.sources(f,z,diet).filter(p=>(kind==='water'?p.kind==='water':p.kind!=='water')&&
        (l.memory[p.id]?.at!==undefined&&at-l.memory[p.id].at<4320||distance(f,p)<perception&&this.port.visible(f,p)));
      const source=available.filter(p=>insideHabitat(p,z,6)&&distance(f,p)<=Math.max(120,f.leashRadius??z.leash??190))
        .sort((a,b)=>distance(f,a)-distance(f,b))[0];
      if(source){l.target=source;l.activity=kind==='water'?'seek-water':'seek-food';l.started=now;f.roamTarget=source;f.state='return';return true;}
      l.retryAt=now+6000;
    }
    if(l.fatigue>=58){
      if(distance(f,f.home)<=14||!this.port.open(f,f.home)){
        l.activity='rest';l.started=now;f.state='sleep';f.roamTarget=undefined;return true;
      }
      l.target={...f.home,kind:'forage',id:'home:'+f.id};l.activity='roam';l.started=now;f.roamTarget=f.home;f.state='return';return true;
    }
    if(at-(l.lastCultivation??0)>=60&&l.hunger<76&&l.thirst<76&&l.fatigue<55&&distance(f,f.home)<40&&hash(f.id+':'+Math.floor(at/30))%5===0){
      l.activity='cultivate';l.started=now;f.state='idle';f.roamTarget=undefined;return true;
    }
    return false;
  }
  private cultivate(f:FaunaSave,z:FaunaZone){
    const l=ensureFaunaLife(this.world,f),rank=faunaRealm(f);
    l.lastCultivation=minutes(this.world);
    const nutrition=Math.max(.2,1-(l.thirst+l.hunger+l.fatigue)/320);
    const affinity=l.bloodline==='Huyết mạch Thanh Phong'?1.18:1;
    const age=Math.min(1,l.ageDays/18);
    l.xp+=(3+mindFor(f).intelligence*.09)*(1+(f.qualityTier??1)*.1)*nutrition*affinity*Math.max(.2,age)*this.port.ambient(f,z);
    f.qi=Math.min(faunaStats(f).qiMax,(f.qi??0)+3);
    const needed=cultivationRequired(rank.realmIndex,rank.realmLevel);
    if(l.xp<needed||rank.realmIndex===REALMS.length-1&&rank.realmLevel===10)return;
    const stats=faunaStats(f);
    l.xp-=needed;
    f.realmIndex=rank.realmIndex+(rank.realmLevel===10?1:0);
    f.realmLevel=rank.realmLevel===10?1:rank.realmLevel+1;
    l.lifespanDays=REALMS[f.realmIndex].lifespan*365;
    if(!l.evolved&&f.species==='wolf'&&f.realmIndex>=1&&l.ageDays>=18&&affinity>1&&this.port.ambient(f,z)>=1){
      l.evolved={day:this.world.clock.day,name:'Thanh Phong Linh Lang'};
      f.qualityTier=Math.max(3,f.qualityTier??1);
      faunaEvent(this.world,'evolution:'+f.id,'fauna-evolution',f.id,f.zoneId,l.evolved.name+' thức tỉnh huyết mạch.');
    }
    const hpRatio=f.hp/Math.max(1,f.maxHp),qiRatio=(f.qi??0)/stats.qiMax;
    const updated=faunaStats(f);
    f.maxHp=updated.hpMax;f.hp=Math.max(1,Math.min(f.maxHp,hpRatio*f.maxHp));f.qi=qiRatio*updated.qiMax;
    l.breakthroughs.push({day:this.world.clock.day,realm:f.realmIndex,level:f.realmLevel});
    if(l.breakthroughs.length>30)l.breakthroughs.shift();
    const name=l.evolved?.name??faunaName(f);
    creditBreakthrough(this.world,{...f,name},rank,'Yêu thú tự tu luyện đột phá');
    faunaEvent(this.world,'advance:'+f.id+':'+f.realmIndex+':'+f.realmLevel,'fauna-breakthrough',f.id,f.zoneId,name+' đột phá.');
  }
}
