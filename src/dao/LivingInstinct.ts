import {resolveDamage} from '../systems/CombatBalance';
import {cultivationStats} from '../systems/CultivationSystem';
import {realmBase} from '../systems/RealmConfig';
import {faunaStats,faunaBehavior,FAUNA_SPECIES} from './MonsterRegistry';
import {knowledgeFor,learnFact} from './LivingKnowledge';
import type {FaunaSave,SimNPC} from './types';

const cap=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
const range=(a:{x:number;y:number},b:{x:number;y:number})=>Math.hypot(a.x-b.x,a.y-b.y);
export function threatAssessment(n:SimNPC,f:FaunaSave,combatNow:number,minute:number,allies:number,enemies:number){
  const brain=knowledgeFor(n),id='fauna:'+f.species,old=brain.facts[id];
  const recognition=Math.min(95,brain.general.fauna*.64+(old?.confidence??0)*.36+Math.max(0,n.realmIndex)*5+18);
  const ours=cultivationStats(n),visible=faunaStats(f,combatNow);
  const caution=n.aiProfile?.axes?.caution??50,courage=n.aiProfile?.axes?.courage??50;
  const uncertainty=1+(1-recognition/100)*(.25+caution*.003);
  const size=f.rank==='elite'?1.35:1;
  const perceived={realmIndex:visible.rank.realmIndex,realmLevel:recognition>=60?visible.rank.realmLevel:
    visible.rank.realmLevel<=3?2:visible.rank.realmLevel<=6?5:8};
  const base=realmBase(perceived);
  const dealt=resolveDamage(ours.attack,base.defense*size*uncertainty,n,perceived).damage;
  const taken=resolveDamage(base.attack*size*uncertainty,ours.defense,perceived,n).damage;
  const hp=cap(n.hp/ours.hpMax,0,1),qi=cap(n.mp/ours.mpMax,0,1);
  const wound=hp<.31,priority=Boolean(n.assignedCommissionId||n.marketVisit?.longJourney);
  const strength=(dealt/Math.max(1,base.hp*size))/(Math.max(.0001,taken/Math.max(1,n.hp)))*
    (1+Math.min(3,allies)*.32)/(1+Math.max(0,enemies-1)*.7);
  const fear=cap(58-24*Math.log2(Math.max(.06,strength))+caution*.29-courage*.22+
    (1-hp)*24+(1-qi)*7+(priority?8:0)+(old?.danger??0)*.07+(n.westPoison??0)*.12,0,100);
  const trained=n.profession==='tu_si'||['hunter','city_guard','low_disciple','elder','sect_leader'].includes(n.populationRole??'');
  const scores=[
    {action:'counter',value:105-fear+(trained?14:-26),blocked:wound?'Trọng thương':!trained&&fear>25?'Thiếu kinh nghiệm giao chiến':''},
    {action:'guard',value:58+fear*.13+(qi<.22?9:0),blocked:wound?'Trọng thương':''},
    {action:'retreat',value:23+fear*.8+(wound?60:0),blocked:''},
    {action:'help',value:27+fear*.52+(allies?22:0),blocked:!allies?'Không thấy đồng minh ở gần':''},
    {action:'cultivate',value:0,blocked:'Đang giao chiến'},
  ];
  const choice=scores.filter(row=>!row.blocked).sort((a,b)=>b.value-a.value)[0].action;
  if(!old||minute-old.seen>=18)learnFact(n,id,{field:'fauna',label:recognition>=50?FAUNA_SPECIES[f.species].name:'Yêu thú chưa nhận diện',
    source:'combat',confidence:recognition,seen:minute,point:{x:f.x,y:f.y},danger:fear});
  return {choice,fear,recognition,ours:ours.attack,defense:ours.defense,estimatedRealm:visible.rank.realmIndex,
    hp,qi,projectedHit:dealt,projectedReceived:taken,strength,allies,enemies,scores,goal:n.goalAction,
    reason:choice==='counter'?'Đủ sức phản kích theo sinh lực và tỷ lệ trao đổi đòn.':choice==='guard'?'Giữ thế phòng thủ và theo dõi đối phương.':
      choice==='help'?'Tìm trợ giúp từ đồng minh trong tầm.':'Rút lui vì tương quan hoặc sinh lực không bảo đảm.'};
}

export interface FaunaMind {version:1; intelligence:number; caution:number; aggression:number; social:number;
  instinct:string; alert:number; state:string; memory:Record<string,{at:number;danger:number;relation:string;x:number;y:number}>;
  nextAssessment?:number}
type ThinkingFauna=FaunaSave&{mind?:FaunaMind};
export function mindFor(f:ThinkingFauna){
  const behavior=faunaBehavior(f.species),rank=f.realmIndex??0;
  const seed=[...f.id].reduce((value,ch)=>(value*31+ch.charCodeAt(0))>>>0,1);
  const undead=['bone-skeleton','bone-general','bone-wolf'].includes(f.species);
  return f.mind??={version:1,intelligence:undead?8:cap(15+rank*13+seed%19,0,100),
    caution:behavior==='timid'?83:behavior==='territorial'?55:36+seed%21,
    aggression:behavior==='aggressive'?75:behavior==='territorial'?58:24,
    social:f.species==='wolf'?85:f.species==='boar'?44:18,
    instinct:undead?'vong-linh':behavior,alert:0,state:'tuần tra',memory:{}};
}
export function faunaPerception(f:ThinkingFauna,n:SimNPC,now:number,pack:number,provoked=false){
  const mind=mindFor(f),known=mind.memory[n.id];
  const rank=f.realmIndex??0,gap=n.realmIndex-rank,hp=f.hp/Math.max(1,f.maxHp);
  const risk=cap(32+gap*30+(1-hp)*44+mind.caution*.24-pack*8+(known?.danger??0)*.12-(provoked?13:0),0,100);
  const hostile=mind.instinct==='vong-linh'||mind.instinct==='ambush'&&range(f,n)<58||Boolean((f.rageUntil??0)>now&&hp>.65&&gap<2)||
    (mind.instinct==='territorial'&&(provoked||range(f.home,n)<90))||mind.instinct==='aggressive'||
    (mind.instinct==='timid'||mind.instinct==='neutral')&&provoked&&hp>.7;
  const decision=mind.instinct!=='vong-linh'&&(risk>=74||gap>=2||hp<.28&&risk>=59)?'retreat':
    hostile&&(risk<67||mind.instinct==='vong-linh')?'attack':'watch';
  if(!known||now-known.at>=1600||known.relation!==decision){
    mind.memory[n.id]={at:now,danger:risk,relation:decision,x:n.x,y:n.y};
    const keys=Object.keys(mind.memory),limit=3+Math.floor(mind.intelligence/9);
    if(keys.length>limit)delete mind.memory[keys.sort((a,b)=>mind.memory[a].at-mind.memory[b].at)[0]];
  }
  mind.state=decision;mind.alert=risk;
  return decision;
}
