import {faunaPerception,mindFor,threatAssessment} from '../dao/LivingInstinct.ts';
import {knowledgeFor,learnFact} from '../dao/LivingKnowledge.ts';
import {cultivationStats} from '../systems/CultivationSystem.ts';
import {FAUNA_SPECIES} from '../dao/MonsterRegistry.ts';
import {weaponForNpc,weaponAttackMode} from './WeaponCombat.js';
import {ITEM_CATALOG} from '../dao/ItemCatalog.ts';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export class LivingWorldIntelligence {
  constructor(scene){
    this.scene=scene;this.world=scene.populationWorld;this.active=new Map();
    const fauna=new Map((this.world.environment.fauna??[]).filter(f=>f.alive).map(f=>[f.id,f]));
    const at=this.world.environment.faunaClockMs??0;
    for(const n of this.world.npcs){
      knowledgeFor(n);
      if(n.decisionSlot!=='defend:fauna')continue;
      const decision=n.threatDecision,beast=fauna.get(n.faunaHuntTargetId);
      if(n.alive&&!n.underground&&beast&&decision?.target===beast.id&&
        ['counter','guard'].includes(decision.choice)&&at-decision.at<12000&&distance(n,beast)<=245){
        this.active.set(n.id,decision);
      }else this.clearDefense(n);
    }
  }
  clearDefense(n){
    if(n?.decisionSlot!=='defend:fauna')return;
    delete n.decisionSlot;delete n.faunaHuntTargetId;
    n.goalAction='idle';n.action='idle';n.actionTarget={x:n.x,y:n.y};
  }
  now(){return this.world.clock.day*1440+this.world.clock.minute;}
  trade(n,shop,item,price){
    learnFact(n,'shop:'+shop.id,{field:'commerce',label:shop.name,seen:this.now(),source:'trade',
      confidence:80,price});
    const field=ITEM_CATALOG[item]?.kind==='herb'?'herbs':item==='iron_ore'?'minerals':'commerce';
    learnFact(n,'item:'+item,{field,label:ITEM_CATALOG[item]?.name??item,seen:this.now(),source:'trade',confidence:65,price});
  }
  failedTrade(n,shop,item,code){
    learnFact(n,'shop-failure:'+shop.id+':'+item,{field:'commerce',label:shop.name+' · '+code,seen:this.now(),
      source:'trade',confidence:90});
  }
  foresee(beast,n,at,pack,provoked){
    return faunaPerception(beast,n,at,pack,provoked);
  }
  respond(n,beast,at){
    const s=this.scene;
    if(!n.alive||n.hp<=0||n.underground||n.id===s.possessedNpcId||s.expeditions?.has(n)||n.tribulation)return;
    const before=this.active.get(n.id);
    if(before?.target===beast.id&&before.recheck>at&&n.hp>=before.lastHp*.73)return;
    let allies=0,enemies=0;
    for(const {actor:a} of s.groundOccupancy.near(n.x,n.y,120)){
      if(a===n||!a.alive||distance(n,a)>120||!s.monsterLine(n,a))continue;
      if(a.species){if(a.targetNpcId===n.id||a.id===beast.id)enemies++;}
      else if(!a.underground&&a.faction===n.faction&&cultivationStats(a).hpMax*.55<a.hp)allies++;
    }
    const trace=threatAssessment(n,beast,at,this.now(),allies,Math.max(1,enemies));
    if(before?.target===beast.id&&before.choice==='counter'&&trace.hp>=.5&&trace.fear<57&&trace.choice!=='counter'){
      trace.choice='counter';trace.reason='Tiếp tục phản kích vì sinh lực còn ổn và thực lực chưa thay đổi đáng kể.';
    }
    const reaction={...trace,target:beast.id,at,recheck:at+2700,lastHp:n.hp};
    this.active.set(n.id,reaction);
    n.threatDecision=reaction;
    s.merchants.cancel(n,'Tạm dừng giao dịch do yêu thú');
    if(n.manualMeditation)s.cultivation.interrupt(n);
    if(['retreat','help'].includes(reaction.choice)){
      s.evadeFauna(n,beast,s.faunaNow());
      n.shortGoal=reaction.reason;
      if(reaction.choice==='help')this.callForHelp(n,beast,at);
    }else{
      n.faunaHuntTargetId=beast.id;
      n.goalAction='fight';n.decisionSlot='defend:fauna';
      n.actionTarget=reaction.choice==='guard'?{x:n.x,y:n.y}:s.hunterApproach(n,beast);
      n.shortGoal=reaction.reason;
      s.resetNpcRoute(n);
    }
    n.aiDecision={at:this.now(),action:n.goalAction,reason:reaction.reason,
      scores:trace.scores.map(row=>({action:row.action,score:row.value,reason:row.blocked||trace.reason}))};
  }
  callForHelp(n,beast,at){
    if((n.helpRecallAt??0)>at)return;
    n.helpRecallAt=at+12000;
    for(const {actor} of this.scene.groundOccupancy.near(n.x,n.y,108)){
      if(!actor.species&&actor!==n&&actor.faction===n.faction&&['guard','patrol','idle','rest'].includes(actor.goalAction)&&
        actor.realmIndex>=beast.realmIndex&&this.scene.monsterLine(n,actor)){
        this.respond(actor,beast,at);break;
      }
    }
  }
  tick(at){
    const s=this.scene,env=this.world.environment;
    for(const [id,decision] of this.active){
      const n=s.scheduler.byId.get(id)?.npc,beast=env.fauna.find(f=>f.id===decision.target);
      if(!n?.alive||n.underground||id===s.possessedNpcId||!beast?.alive||distance(n,beast)>245||
        s.monsterSafe(n)||at>(beast.combatHealth?.lastDealtAt??decision.at)+12000&&beast.targetNpcId!==n.id){
        this.active.delete(id);
        this.clearDefense(n);
        continue;
      }
      if(at>=decision.recheck)this.respond(n,beast,at);
      const live=this.active.get(id);
      if(live?.choice!=='counter'||n.decisionSlot!=='defend:fauna')continue;
      if(s.martialCombat?.ai(n,beast))continue;
      const weapon=weaponForNpc(n),mode=weaponAttackMode(weapon,1,false);
      const reach=weapon?Math.min(70,mode.range??52):38;
      if(distance(n,beast)>reach||!s.monsterLine(n,beast)){
        n.actionTarget=s.hunterApproach(n,beast);continue;
      }
      if(at<(n.defendReadyAt??0))continue;
      n.defendReadyAt=at+1650;n.action='fight';
      const facing=s.facePoint(n,beast);
      if(weapon)s.playWeaponPose(n,mode,facing);
      s.damageFaunaEntity(beast.id,n.id,cultivationStats(n).attack*(mode.multiplier??1),'defense:'+id+':'+beast.id+':'+at,reach);
    }
  }
  observe(n,at){
    if(!n.alive||n.underground||n.flight)return;
    const scene=this.scene;
    const region=scene.minimap?.regionAt(n.x,n.y);
    if(region)learnFact(n,'region:'+region.name,{field:'geography',label:region.name,seen:at,source:'visit',confidence:70,point:{x:n.x,y:n.y}});
    const bank=[[-48,0],[48,0],[0,-48],[0,48]].find(([dx,dy])=>scene.monsterWater(n.x+dx,n.y+dy));
    if(bank&&!scene.monsterWater(n.x,n.y)){
      const id='water:'+Math.floor(n.x/96)+':'+Math.floor(n.y/96);
      learnFact(n,id,{field:'geography',label:'Bờ nước '+(region?.name??'đã gặp'),seen:at,source:'observation',
        confidence:74,point:{x:n.x,y:n.y}});
    }
    const beast=[...scene.groundOccupancy.near(n.x,n.y,65)].find(({actor:a})=>a.species&&a.alive&&distance(a,n)<65&&scene.monsterLine(n,a))?.actor;
    if(beast){
      const known=knowledgeFor(n).general.fauna;
      const confidence=Math.min(85,18+known+Math.max(0,n.realmIndex)*3);
      learnFact(n,'fauna:'+beast.species,{field:'fauna',label:confidence>=50?FAUNA_SPECIES[beast.species].name:'Yêu thú chưa nhận diện',
        seen:at,source:'observation',confidence,point:{x:beast.x,y:beast.y}});
    }
    const station=scene.sectCampus?.site('library');
    if(station&&n.decisionSlot==='sect-campus:library'&&distance(station,n)<180)
      learnFact(n,'study:library',{field:'cultivation',label:'Kinh thư Thanh Vân',seen:at,source:'library',confidence:85});
    const close=[...(scene.sectCampus?.spiritVeins.sites.values()??[])].find(site=>site.state.discovered&&distance(site.point,n)<50&&scene.monsterLine(n,site.point));
    if(close)learnFact(n,'vein:'+close.id,{field:'minerals',label:close.name,seen:at,source:'visit',confidence:65,point:close.point});
    if(scene.westWilds?.regionAt(n.x)){
      const brain=knowledgeFor(n);
      for(const node of scene.westWilds.nodes){
        if(distance(n,node)>80||!scene.monsterLine(n,node))continue;
        const confidence=Math.min(88,19+brain.general.herbs-node.grade*10);
        learnFact(n,'west-herb:'+node.id,{field:'herbs',label:confidence>=42?ITEM_CATALOG[node.itemId].name:'Thực vật lạ',
          seen:at,source:'visit',confidence,point:{x:node.x,y:node.y},availableAt:scene.westWilds.state.harvest[node.id]??at});
      }
    }
  }
  inspectFauna(beast){return mindFor(beast);}
}
