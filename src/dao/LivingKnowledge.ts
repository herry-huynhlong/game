import type {SimNPC} from './types';

export const knowledgeFields=['herbs','fauna','minerals','geography','cultivation','commerce'] as const;
export type KnowledgeField=typeof knowledgeFields[number];
export type KnowledgeFact={field:KnowledgeField; label:string; seen:number; source:string; confidence:number;
  point?:{x:number;y:number}; availableAt?:number; price?:number; encounters?:number; danger?:number};
export type LivingKnowledge={version:1; general:Record<KnowledgeField,number>; facts:Record<string,KnowledgeFact>};
const specialties:Record<string,Partial<Record<KnowledgeField,number>>>={
  herb_gatherer:{herbs:53,geography:43,fauna:27},hunter:{fauna:55,geography:44,herbs:22},
  miner:{minerals:55,geography:34},merchant:{commerce:55,geography:29},thuong_nhan:{commerce:49},
  duoc_su:{herbs:62,commerce:31},dan_su:{herbs:65,cultivation:42},elder:{cultivation:63,herbs:39,fauna:44},
  sect_leader:{cultivation:72,geography:43},tu_si:{cultivation:33},nong_dan:{herbs:25,geography:27},
  city_guard:{fauna:26,geography:32},smith:{minerals:48,commerce:30},tho_re:{minerals:36},
};
export function knowledgeFor(n:SimNPC){
  if(n.knowledge)return n.knowledge;
  const experience=Math.min(12,Math.max(0,Math.round(((n.age??20)-18)*.35)));
  const general=Object.fromEntries(knowledgeFields.map(field=>[field,
    Math.max(8,specialties[n.profession]?.[field]??0,specialties[n.vocation??'']?.[field]??0,
      specialties[n.populationRole??'']?.[field]??0)+experience])) as LivingKnowledge['general'];
  return n.knowledge={version:1,general,facts:{}};
}
export function knowledgeLevel(points:number){return points>=95?'Tông sư':points>=80?'Đại sư':points>=60?'Chuyên gia':
  points>=40?'Thành thạo':points>=20?'Nhập môn':'Vô tri';}
export const knowledgeNames={herbs:'Dược đạo',fauna:'Yêu thú học',minerals:'Khoáng vật học',geography:'Địa lý',cultivation:'Tu luyện',commerce:'Thương đạo'};
export const knowledgeAge=(fact:KnowledgeFact,now:number)=>Math.max(0,now-fact.seen);
export function learnFact(n:SimNPC,id:string,fact:KnowledgeFact){
  const data=knowledgeFor(n),previous=data.facts[id];
  if(previous&&knowledgeAge(previous,fact.seen)<180&&previous.confidence>fact.confidence&&
    !(fact.source==='visit'&&fact.availableAt!==previous.availableAt))return previous;
  const learned=!previous||fact.confidence>previous.confidence;
  data.facts[id]={...fact,encounters:Math.min(12,(previous?.encounters??0)+Number(learned||knowledgeAge(previous,fact.seen)>=30))};
  if(learned)data.general[fact.field]=Math.min(100,data.general[fact.field]+(fact.confidence>=65?.35:.12));
  const keys=Object.keys(data.facts);
  if(keys.length>80){
    const forgotten=keys.sort((a,b)=>data.facts[a].seen-data.facts[b].seen)[0];
    delete data.facts[forgotten];
  }
  return data.facts[id];
}
export function shareKnowledge(source:SimNPC,target:SimNPC,now:number){
  const facts=Object.entries(knowledgeFor(source).facts).filter(([id,f])=>f.confidence>=55&&
    knowledgeAge(f,now)<2800&&((target.knowledge?.facts[id]?.confidence??0)<f.confidence*.72));
  const entry=facts.sort((a,b)=>b[1].seen-a[1].seen)[0];
  if(!entry)return null;
  const [id,f]=entry;
  return learnFact(target,id,{...f,source:'told:'+source.id,confidence:Math.floor(f.confidence*.72),seen:now});
}
