import {FaunaLifeSystem} from '../dao/FaunaLife.ts';
import {insideHabitat} from '../dao/FaunaSystem.ts';
import {faunaStats} from '../dao/MonsterRegistry.ts';
import {faunaHabitat} from './FaunaHabitat.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const preySpecies=new Set(['stag','toad','sand-scorpion']);
const meats=new Set(['deer_meat','wolf_pelt','boar_tusk','stag_antler']);
const directions=[[1,0],[-1,0],[0,1],[0,-1]];
const hash=s=>[...s].reduce((x,ch)=>(x*31+ch.charCodeAt(0))>>>0,0);

export class WorldFaunaLife {
  constructor(scene){
    this.scene=scene;this.world=scene.populationWorld;
    this.stock=this.world.environment.forageStock??={};
    this.sources=new WeakMap();
    this.system=new FaunaLifeSystem(this.world,{
      sources:(f,z,diet)=>this.available(f,z,diet),
      open:(f,p)=>scene.groundPositionOpen(f,p.x,p.y),
      visible:(a,b)=>scene.monsterLine(a,b),
      consume:(f,p)=>this.consume(f,p),
      ambient:(f,z)=>this.ambient(f,z),
      locate:p=>this.world.environment.fauna.find(f=>f.id===p.entityId&&f.alive),
    });
  }
  ambient(f,z){
    for(const site of this.scene.sectCampus?.spiritVeins.sites.values()??[]){
      if(site.state.discovered&&site.state.amount>0&&distance(site.point,f)<120)return 1.25;
    }
    return z.realmIndex>=1?1.14:1;
  }
  terrain(z){
    const previous=this.sources.get(z);
    if(previous)return previous;
    const s=this.scene,water=[],forage=[],insects=[];
    const base=s.map.getLayer('GroundBase')?.data,w=s.map.getLayer('Water')?.data;
    const road=s.map.getLayer('Roads')?.data,path=s.map.getLayer('OldRoadPaths')?.data;
    const offset=s.westOffsetX,top=Math.max(0,Math.floor(z.y/32)),left=Math.max(0,Math.floor((z.x+offset)/32));
    const bottom=Math.min(s.map.height,Math.ceil((z.y+z.height)/32));
    const right=Math.min(s.map.width,Math.ceil((z.x+offset+z.width)/32));
    for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
      const p={x:x*32+16-offset,y:y*32+16};
      if(!insideHabitat(p,z,6)||s.monsterSafe(p)||w?.[y]?.[x]?.index>=0)continue;
      const bank=directions.some(([dx,dy])=>w?.[y+dy]?.[x+dx]?.index>=0);
      const scatter=(x*53+y*97)%17;
      if(!bank&&scatter!==0&&scatter!==1)continue;
      if(!s.footprintTerrainOpen(p.x,p.y,12,7)||s.monsterWater(p.x,p.y,12,7))continue;
      const id=z.zoneId+':'+x+':'+y;
      if(bank){
        const edge=directions.find(([dx,dy])=>w?.[y+dy]?.[x+dx]?.index>=0);
        water.push({...p,id:'water:'+id,kind:'water',edge:{x:p.x+edge[0]*19,y:p.y+edge[1]*19}});
        if(scatter%4===0)insects.push({...p,id:'insects:'+id,kind:'insects'});
      }else if(base?.[y]?.[x]?.index>=0&&!(road?.[y]?.[x]?.index>=0)&&!(path?.[y]?.[x]?.index>=0)){
        (scatter===0?forage:insects).push({...p,id:(scatter===0?'forage:':'insects:')+id,kind:scatter===0?'forage':'insects'});
      }
    }
    const points={water,forage,insects};this.sources.set(z,points);return points;
  }
  available(f,z,diet){
    const points=this.terrain(z),near=p=>distance(f,p)<260;
    const food=p=>(this.stock[p.id]?.amount??3)>0||this.stock[p.id].renewAt<=this.scene.faunaNow();
    const pool=[...points.water.filter(near)];
    if(diet==='graze'||diet==='omnivore')pool.push(...points.forage.filter(p=>near(p)&&food(p)));
    if(diet==='insect'||diet==='omnivore')pool.push(...points.insects.filter(p=>near(p)&&food(p)));
    if(diet==='hunt'){
      const environment=this.world.environment;
      for(const d of environment.drops){
        const age=this.scene.faunaNow()-(d.createdDay*1440+d.createdMinute);
        if(age>720||d.status!=='ground'||!d.sourceId.startsWith('fauna:')||!near(d)||!meats.has(d.itemId)||this.stock['carcass:'+d.sourceId])continue;
        pool.push({id:'carcass:'+d.sourceId,x:d.x,y:d.y,kind:'meat'});
      }
      const prey=environment.fauna.filter(q=>q.alive&&q!==f&&preySpecies.has(q.species)&&insideHabitat(q,z,6)&&near(q)&&
        !q.targetNpcId&&!q.cast&&q.hp<Math.max(1,f.hp*.7));
      if(prey.length>=3)for(const q of prey)pool.push({id:'prey:'+q.id,entityId:q.id,x:q.x,y:q.y,kind:'meat'});
      // River insects are an available fallback for small predators in riparian habitats.
      if(f.species==='python')pool.push(...points.insects.filter(p=>near(p)&&food(p)));
    }
    return pool;
  }
  consume(f,source){
    if(source.kind==='water')return true;
    const now=this.scene.faunaNow();
    if(source.entityId){
      const p=this.world.environment.fauna.find(q=>q.id===source.entityId&&q.alive);
      if(!p||distance(f,p)>32||!this.scene.monsterLine(f,p))return false;
      const result=this.scene.applyFaunaDamage(p,f,faunaStats(f).attack,'predation:'+f.id+':'+p.id+':'+this.world.environment.faunaClockMs);
      if(!result.ok||p.alive)return false;
      this.stock['carcass:'+p.id]={amount:0,renewAt:now+1440};
      return true;
    }
    if(source.kind==='meat'){
      const carcassId=source.id.slice(8);
      if(this.stock[source.id]||!this.world.environment.drops.some(d=>d.sourceId===carcassId&&d.status==='ground'))return false;
      // Meat is modeled separately from loot, so feeding never deletes someone's dropped pelt or equipment.
      this.stock[source.id]={amount:0,renewAt:now+1440};
      return true;
    }
    const old=this.stock[source.id];
    const available=old&&old.renewAt>now?old.amount:3;
    if(available<=0)return false;
    this.stock[source.id]={amount:available-1,renewAt:old?.renewAt>now?old.renewAt:now+720+(hash(source.id)%240)};
    return true;
  }
  prune(minute){
    for(const [id,p] of Object.entries(this.stock))if(p.renewAt+1440<minute)delete this.stock[id];
  }
}
