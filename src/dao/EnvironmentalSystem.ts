import type { DivineWorldSave, EnvironmentObjectSave, EnvironmentSave, GroundDropSave, TradeItemId } from './types';

export const ENVIRONMENT_CONFIG = {
  house: { id:'city-house-residential-2870', mapPropId:145, mapCollisionId:146, x:2934, y:1040, maxHp:180, defense:38, collision:{x:2887,y:1005,width:94,height:27}, hitbox:{x:2870,y:912,width:128,height:128}, repairCost:{wood:3,iron_ore:2} },
  tree: { id:'city-tree-2480', mapPropId:185, mapCollisionId:10185, x:2544, y:452, maxHp:180, defense:5, collision:{x:2531,y:427,width:26,height:18}, hitbox:{x:2480,y:324,width:128,height:128}, regrowDays:30 },
} as const;
export const SPIRIT_HERB = {id:'spirit_herb',element:'Mộc',recognition:38,regrowthMinutes:360} as const;
export interface EnvironmentHit { object:EnvironmentObjectSave; damage:number; before:number; after:number; changed:boolean; destroyed:boolean; }
export type EnvironmentFacing='up'|'down'|'left'|'right';
export function environmentStrikePoint(object:EnvironmentObjectSave,x:number,y:number,facing:EnvironmentFacing,clearLine:(from:{x:number;y:number},to:{x:number;y:number})=>boolean){
 if(object.status==='destroyed'||object.status==='repairing')return null;
 const box=object.hitbox,tx=Math.max(box.x,Math.min(x,box.x+box.width)),ty=Math.max(box.y,Math.min(y,box.y+box.height));
 const dx=tx-x,dy=ty-y,forward=facing==='up'?-dy:facing==='down'?dy:facing==='left'?-dx:dx,lateral=facing==='up'||facing==='down'?Math.abs(dx):Math.abs(dy);
 if(forward<=4||forward>78||lateral>44||!clearLine({x,y},{x:tx,y:ty}))return null;
 return{x:tx,y:ty};
}
export const initialEnvironment=():EnvironmentSave=>({objects:[
  {id:ENVIRONMENT_CONFIG.house.id,kind:'house',x:ENVIRONMENT_CONFIG.house.x,y:ENVIRONMENT_CONFIG.house.y,maxHp:ENVIRONMENT_CONFIG.house.maxHp,hp:ENVIRONMENT_CONFIG.house.maxHp,defense:ENVIRONMENT_CONFIG.house.defense,status:'intact',ownerFactionId:'qingyun-city',collision:{...ENVIRONMENT_CONFIG.house.collision},hitbox:{...ENVIRONMENT_CONFIG.house.hitbox},repairable:true,repairProgress:0},
  {id:ENVIRONMENT_CONFIG.tree.id,kind:'tree',x:ENVIRONMENT_CONFIG.tree.x,y:ENVIRONMENT_CONFIG.tree.y,maxHp:ENVIRONMENT_CONFIG.tree.maxHp,hp:ENVIRONMENT_CONFIG.tree.maxHp,defense:ENVIRONMENT_CONFIG.tree.defense,status:'intact',collision:{...ENVIRONMENT_CONFIG.tree.collision},hitbox:{...ENVIRONMENT_CONFIG.tree.hitbox},repairable:false,repairProgress:0},
],drops:[],processedEventIds:[],defeatedBeastIds:[],resourceNodes:[]});
export function ensureEnvironment(world:DivineWorldSave):EnvironmentSave { const state=world.environment??(world.environment=initialEnvironment());state.objects??=[];state.drops??=[];state.processedEventIds??=[];state.defeatedBeastIds??=[];state.resourceNodes??=[];return state; }
function remember(state:EnvironmentSave,id:string){state.processedEventIds.push(id);if(state.processedEventIds.length>2000)state.processedEventIds.splice(0,state.processedEventIds.length-2000)}
export function damageEnvironment(world:DivineWorldSave,objectId:string,eventId:string,rawDamage:number,realmIndex:number,skillMultiplier=1,resolved=false):EnvironmentHit|null {
 const state=ensureEnvironment(world),obj=state.objects.find(x=>x.id===objectId);if(!obj||obj.status==='destroyed'||obj.status==='repairing'||!Number.isFinite(rawDamage)||rawDamage<=0||state.processedEventIds.includes(eventId))return null;
 remember(state,eventId);const strikePower=Math.floor(rawDamage*skillMultiplier*.58);const realmPenetration=Math.floor(Math.max(0,realmIndex)*2);const damage=resolved?Math.max(0,rawDamage):Math.max(0,strikePower-Math.max(0,obj.defense-realmPenetration));if(!damage)return {object:obj,damage:0,before:obj.hp,after:obj.hp,changed:false,destroyed:false};
 const before=obj.hp;obj.hp=Math.max(0,obj.hp-damage);let destroyed=false;if(obj.hp===0){obj.status='destroyed';obj.collision=null;destroyed=true}else if(obj.hp<=obj.maxHp*.5)obj.status='damaged';if(obj.hp!==before&&before>obj.maxHp*.5&&obj.hp<=obj.maxHp*.5)obj.repairGeneration=(obj.repairGeneration??0)+1;return {object:obj,damage,before,after:obj.hp,changed:obj.hp!==before,destroyed};
}
export function harvestHerbNode(world:DivineWorldSave,nodeId:string,npcId:string,eventId:string){const state=ensureEnvironment(world),node=state.resourceNodes?.find(n=>n.id===nodeId),npc=world.npcs.find(n=>n.id===npcId);if(!node||node.kind!=='herb'||node.itemId!=='spirit_herb'||node.amount<=0||node.reservedBy!==npcId||!npc?.alive||state.processedEventIds.includes(eventId))return null;remember(state,eventId);const before=node.amount;node.amount--;node.harvestCount=(node.harvestCount??0)+1;node.nextGrowthAt??=world.clock.day*1440+world.clock.minute+SPIRIT_HERB.regrowthMinutes;if(node.amount===0)node.depletedAt=world.clock.day*1440+world.clock.minute;const stack=npc.inventory.find(item=>item.itemId==='spirit_herb');if(stack)stack.count++;else npc.inventory.push({itemId:'spirit_herb',count:1});node.reservedBy=undefined;return{node,before,after:node.amount,itemId:'spirit_herb' as const,count:1};}
export function regrowHerbNodes(world:DivineWorldSave){
  const now=world.clock.day*1440+world.clock.minute;
  for(const node of ensureEnvironment(world).resourceNodes??[]){
    if(node.amount>=node.maxAmount){node.nextGrowthAt=undefined;continue}
    node.nextGrowthAt??=(node.depletedAt??now)+SPIRIT_HERB.regrowthMinutes;
    if(now<node.nextGrowthAt)continue;
    node.amount++;
    node.depletedAt=undefined;
    node.nextGrowthAt=node.amount<node.maxAmount?now+SPIRIT_HERB.regrowthMinutes:undefined;
  }
}
export function releaseHerbNode(world:DivineWorldSave,nodeId:string,npcId:string){const node=ensureEnvironment(world).resourceNodes?.find(n=>n.id===nodeId);if(!node||node.reservedBy!==npcId)return false;node.reservedBy=undefined;return true;}
function roll(seed:string){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0)/4294967296}
function pushDrop(world:DivineWorldSave,sourceId:string,eventId:string,itemId:TradeItemId,count:number,x:number,y:number){const state=ensureEnvironment(world);const id=`drop:${eventId}:${itemId}`;if(state.drops.some(d=>d.id===id))return;state.drops.push({id,itemId,count,x,y,sourceId,createdDay:world.clock.day,createdMinute:world.clock.minute,status:'ground'})}
export function treeHarvest(world:DivineWorldSave,objectId:string,eventId:string){const s=ensureEnvironment(world),tree=s.objects.find(x=>x.id===objectId&&x.kind==='tree');if(!tree||tree.status!=='destroyed'||s.processedEventIds.includes(eventId))return [];remember(s,eventId);const x=tree.x+8,y=tree.y+20;pushDrop(world,objectId,eventId,'wood',1+Math.floor(roll(eventId+':wood')*2),x,y);if(roll(eventId+':lingmu')<.06)pushDrop(world,objectId,eventId,'spirit_herb',1,x+14,y+4);tree.regrowAfterDay=world.clock.day+ENVIRONMENT_CONFIG.tree.regrowDays;return s.drops.filter(d=>d.sourceId===objectId&&d.id.startsWith(`drop:${eventId}:`))}
export function wolfLoot(world:DivineWorldSave,sourceId:string,eventId:string,x:number,y:number){const s=ensureEnvironment(world);if(s.defeatedBeastIds.includes(sourceId)||s.processedEventIds.includes(eventId))return [];remember(s,eventId);s.defeatedBeastIds.push(sourceId);const table:Array<[TradeItemId,number,number]>=[['wolf_pelt',1,1],['wolf_fang',.56,1],['demon_core',.10,1]];for(const [item,chance,count] of table)if(roll(eventId+':'+item)<chance)pushDrop(world,sourceId,eventId,item,count,x,y);return s.drops.filter(d=>d.sourceId===sourceId&&d.id.startsWith(`drop:${eventId}:`))}
export function claimDrop(world:DivineWorldSave,dropId:string,npcId:string,eventId:string){const drop=ensureEnvironment(world).drops.find(d=>d.id===dropId);if(!drop||drop.status!=='ground'||ensureEnvironment(world).processedEventIds.includes(eventId))return null;drop.status='claimed';drop.claimedBy=npcId;drop.claimedEventId=eventId;remember(ensureEnvironment(world),eventId);return drop}
export function beginRepair(world:DivineWorldSave,objectId:string,workerId:string){const obj=ensureEnvironment(world).objects.find(x=>x.id===objectId);if(!obj||!obj.repairable||obj.status!=='damaged'&&obj.status!=='destroyed')return false;obj.status='repairing';obj.repairProgress=Math.max(0,obj.repairProgress??0);obj.repairWorkerId=workerId;return true}
export function advanceRepair(world:DivineWorldSave,objectId:string,workerId:string,minutes:number){const obj=ensureEnvironment(world).objects.find(x=>x.id===objectId);if(!obj||obj.status!=='repairing'||obj.repairWorkerId!==workerId||minutes<=0)return false;obj.repairProgress=Math.min(180,obj.repairProgress+minutes);if(obj.repairProgress<180)return false;obj.hp=obj.maxHp;obj.status='intact';obj.repairProgress=0;obj.repairWorkerId=undefined;obj.collision={...(obj.restoreCollision??(obj.kind==='tree'?ENVIRONMENT_CONFIG.tree.collision:ENVIRONMENT_CONFIG.house.collision))};return true}
export function cancelRepair(world:DivineWorldSave,objectId:string){const obj=ensureEnvironment(world).objects.find(x=>x.id===objectId);if(!obj||obj.status!=='repairing')return;obj.status=obj.hp<=0?'destroyed':'damaged';obj.repairProgress=0;obj.repairWorkerId=undefined}
export function pauseRepair(world:DivineWorldSave,objectId:string){const obj=ensureEnvironment(world).objects.find(x=>x.id===objectId);if(!obj||obj.status!=='repairing')return;obj.status=obj.hp<=0?'destroyed':'damaged';obj.repairWorkerId=undefined}
export function regrowDueTrees(world:DivineWorldSave){for(const obj of ensureEnvironment(world).objects)if(obj.kind==='tree'&&obj.status==='destroyed'&&obj.regrowAfterDay!==undefined&&world.clock.day>=obj.regrowAfterDay){obj.hp=obj.maxHp;obj.status='intact';obj.collision={...ENVIRONMENT_CONFIG.tree.collision};obj.regrowAfterDay=undefined}}
