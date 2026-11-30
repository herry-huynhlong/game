import type {DivineWorldSave} from './types';

type Kind='transfer'|'escrow'|'settlement'|'refund'|'inheritance'|'issue'|'consume'|'unclassified';
type Leg={id:string; day:number; minute:number; source:string; target:string; amount:number; kind:Kind; reason:string; item?:string};
type Day={day:number; supply:number; held:number; issued:number; consumed:number; variance:number; transactions:number};
export type SilverAudit={
  version:1; opening:number; issued:number; consumed:number; sequence:number; balances:Record<string,number>;
  journal:Leg[]; days:Day[]; transfers:number; income:Record<string,{gross:number;spent:number}>;
  pending:Record<string,number>;
  escrowOrigins?:Record<string,string>;
};
type Extra={
  society?:{venues:Record<string,{cash:number}>};
  populationLife?:{households:Record<string,{fund:number;estate?:Stack[]}>;departed:Record<string,{npc:{spiritStones:number;inventory:Stack[]}}>};
  weeklyAuction?:{treasury:number;lots:{id:string;escrow?:{price:number}}[]};
  civic?:{cases:Record<string,{warrant?:{escrow:number}}>;contracts:Record<string,{escrow?:number;leaseEscrow?:number}>};
  expeditions?:{parties:{id:string;escrow:number}[]};
  sectCampus?:{orders:{id:string;escrow?:number}[]};
};
type Stack={itemId:string;count:number};
const rawValue:Record<string,number>={spirit_stone_low:1,spirit_stone_middle:3,spirit_stone_high:6,spirit_stone_supreme:10};
const sum=(values:Iterable<number>)=>{let total=0;for(const v of values)total+=v;return total;};
const n=(v:number|undefined)=>Number.isFinite(v)?v!:0;

export function silverAccounts(world:DivineWorldSave){
  const extra=world as DivineWorldSave&Extra, accounts:Record<string,number>={};
  const account=(key:string,value:number|undefined)=>{if(n(value)!==0)accounts[key]=n(value);};
  for(const p of world.npcs)account('npc:'+p.id,p.spiritStones);
  for(const s of world.shops)account('shop:'+s.id,s.cash);
  for(const f of world.factions)account('faction:'+f.id,f.wealth);
  for(const [id,v] of Object.entries(extra.society?.venues??{}))account('venue:'+id,v.cash);
  for(const [id,h] of Object.entries(extra.populationLife?.households??{}))account('family:'+id,h.fund);
  for(const [id,d] of Object.entries(extra.populationLife?.departed??{}))account('departed:'+id,d.npc.spiritStones);
  account('auction:treasury',extra.weeklyAuction?.treasury);
  for(const l of extra.weeklyAuction?.lots??[])account('escrow:lot:'+l.id,l.escrow?.price);
  for(const [id,c] of Object.entries(extra.civic?.contracts??{})){
    account('escrow:wage:'+id,c.escrow);account('escrow:lease:'+id,c.leaseEscrow);
  }
  for(const [id,c] of Object.entries(extra.civic?.cases??{}))account('escrow:warrant:'+id,c.warrant?.escrow);
  for(const e of extra.expeditions?.parties??[])account('escrow:expedition:'+e.id,e.escrow);
  for(const q of extra.sectCampus?.orders??[])account('escrow:sect:'+q.id,q.escrow);
  for(const c of world.commissions??[])account('escrow:commission:'+c.commissionId,c.rewardEscrow);
  return accounts;
}

export function initializeSilverAudit(world:DivineWorldSave){
  if(world.economy.silver?.version===1)return world.economy.silver;
  const balances=silverAccounts(world);
  return world.economy.silver={version:1,opening:sum(Object.values(balances)),issued:0,consumed:0,
    sequence:0,balances,journal:[],days:[],transfers:0,income:{},pending:{}};
}

function add(world:DivineWorldSave,ledger:SilverAudit,source:string,target:string,amount:number,kind:Kind,reason:string,item?:string){
  const {day,minute}=world.clock;
  ledger.journal.push({id:world.worldId+':silver:'+(++ledger.sequence),day,minute,source,target,amount,kind,reason,item});
  if(ledger.journal.length>1500)ledger.journal.splice(0,ledger.journal.length-1500);
}

/** Explicit external sources are declared where the balance actually changes. */
export function declareSilver(world:DivineWorldSave,account:string,delta:number,reason:string,item?:string){
  const ledger=world.economy?.silver;
  if(!ledger||!Number.isFinite(delta)||!delta)return;
  ledger.pending[account]=(ledger.pending[account]??0)+delta;
  if(delta>0)ledger.issued+=delta;else ledger.consumed-=delta;
  add(world,ledger,delta>0?'external':account,delta>0?account:'external',Math.abs(delta),delta>0?'issue':'consume',reason,item);
}

/** Observes committed balances. Multiple unrelated changes use a clearing account instead of guessing counterparties. */
export function auditSilver(world:DivineWorldSave,reason:string){
  const ledger=initializeSilverAudit(world),next=silverAccounts(world);
  const changes=Object.keys({...ledger.balances,...next,...ledger.pending}).map(id=>{
    const actual=n(next[id])-n(ledger.balances[id]);
    if(id.startsWith('npc:')&&actual){
      const pocket=ledger.income[id.slice(4)]??={gross:0,spent:0};
      if(actual>0)pocket.gross+=actual;else pocket.spent-=actual;
    }
    return {id,value:actual-n(ledger.pending[id])};
  });
  const outgoing=changes.filter(c=>c.value<0),incoming=changes.filter(c=>c.value>0);
  const debit=-sum(outgoing.map(c=>c.value)),credit=sum(incoming.map(c=>c.value));
  if(outgoing.length===1&&incoming.length===1&&debit===credit){
    const source=outgoing[0].id,target=incoming[0].id;
    const origins=ledger.escrowOrigins??={};
    const locked=source.startsWith('escrow:'),hold=target.startsWith('escrow:');
    const kind=hold?'escrow':locked?(origins[source]===target?'refund':'settlement'):
      source.startsWith('family:')?'inheritance':'transfer';
    if(hold)origins[target]=origins[source]??source;
    if(locked&&!(next[source]>0))delete origins[source];
    add(world,ledger,source,target,credit,kind,reason);
    ledger.transfers++;
  }else if(debit||credit){
    const clearing='clearing:'+(ledger.sequence+1);
    for(const c of outgoing)add(world,ledger,c.id,clearing,-c.value,c.id.startsWith('escrow:')?'escrow':'transfer',reason);
    for(const c of incoming)add(world,ledger,clearing,c.id,c.value,c.id.startsWith('escrow:')?'escrow':'transfer',reason);
    if(credit!==debit)add(world,ledger,credit>debit?'unclassified':clearing,credit>debit?clearing:'unclassified',
      Math.abs(credit-debit),'unclassified',reason);
    if(debit&&credit)ledger.transfers++;
  }
  ledger.balances=next;ledger.pending={};
  for(const id of Object.keys(ledger.escrowOrigins??{}))if(!(next[id]>0))delete ledger.escrowOrigins![id];
  const supply=sum(Object.values(next)),held=sum(Object.entries(next).filter(([id])=>id.startsWith('escrow:')).map(([,value])=>value));
  const day={day:world.clock.day,supply,held,issued:ledger.issued,consumed:ledger.consumed,
    variance:supply-(ledger.opening+ledger.issued-ledger.consumed),transactions:world.economy.businessMetrics?.success??0};
  if(ledger.days.at(-1)?.day===day.day)ledger.days[ledger.days.length-1]=day;
  else {ledger.days.push(day);if(ledger.days.length>400)ledger.days.shift();}
  return day;
}

export function silverOverview(world:DivineWorldSave){
  const snapshot=auditSilver(world,'Đối soát số dư'),ledger=initializeSilverAudit(world);
  const roles:Record<string,{wallets:number;gross:number;net:number;people:number}>={};
  let raw=0;
  const countRaw=(items:Stack[])=>{for(const item of items)raw+=n(rawValue[item.itemId])*n(item.count);};
  const extra=world as DivineWorldSave&Extra;
  for(const p of world.npcs){
    countRaw(p.inventory);
    const key=p.vocation??(p.populationRole==='commoner'?p.profession:p.populationRole??p.profession);
    const stats=roles[key]??={wallets:0,gross:0,net:0,people:0};
    const cash=ledger.income[p.id];
    stats.wallets+=p.spiritStones;stats.people++;stats.gross+=cash?.gross??0;
    stats.net+=(cash?.gross??0)-(cash?.spent??0);
  }
  for(const faction of world.factions)countRaw(faction.treasury);
  for(const shop of world.shops)countRaw(shop.stock);
  for(const family of Object.values(extra.populationLife?.households??{}))countRaw(family.estate??[]);
  for(const entry of Object.values(extra.populationLife?.departed??{}))countRaw(entry.npc.inventory);
  countRaw(world.settlement.materials);
  countRaw((world.environment?.drops??[]).filter(d=>d.status==='ground'));
  const available=snapshot.supply-snapshot.held;
  return {...snapshot,available,opening:ledger.opening,raw,roles,topShop:Math.max(0,...world.shops.map(x=>x.cash)),
    concentration:available>0?Math.max(0,...Object.entries(ledger.balances).filter(([id])=>!id.startsWith('escrow:')).map(([,cash])=>cash))/available:0,
    qualified:world.npcs.filter(p=>p.alive&&!p.ascended&&!p.minor&&p.spiritStones>=100).length,
    trade:world.economy.businessMetrics,history:ledger.days,journal:ledger.journal.slice(-32)};
}
