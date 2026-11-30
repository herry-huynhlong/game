import { createWorldUuid } from '../world/WorldId';
import { ITEM_CATALOG } from './ItemCatalog';
import {acceptsShopItem,capacityFor,tradePerformance,type TradeFailure} from './ShopCapital';
import {adoptInstances, ensureWeaponStack, equippedInstance, reserveWeaponInstances, weaponTemplate, type WeaponStack} from './WeaponInstances';
import type { DivineWorldSave, ShopSave, SimNPC, TradeItemId, TradeRecord } from './types';

export interface TradeResult { ok:boolean; message:string; code?:TradeFailure; record?:TradeRecord; internal?:boolean; }
type ShopQuote = {ok:false;message:string;code:TradeFailure}|{ok:true;shop:ShopSave;price:number;total:number;tax:number;net:number};
export class EconomySystem {
  static readonly taxRate=.05;
  static count(items:Array<{itemId:string;count:number}>,id:string){return items.find(x=>x.itemId===id)?.count??0}
  static add(items:Array<{itemId:string;count:number}>,id:string,count:number){const found=items.find(x=>x.itemId===id);if(found)found.count+=count;else items.push({itemId:id,count})}
  static remove(items:WeaponStack[],id:string,count:number){const found=items.find(x=>x.itemId===id);if(!found||count<=0||found.count<count)return false;found.itemInstances?.splice(0,count);found.count-=count;if(found.count===0)items.splice(items.indexOf(found),1);return true}
  static transferItem(from:WeaponStack[],to:WeaponStack[],id:string,count:number,owner:string,recipient:string,holder?:SimNPC,allowEquipped=false){
    const source=from.find(item=>item.itemId===id);
    if(from===to||!source||!Number.isSafeInteger(count)||count<=0||source.count<count)return false;
    const equipped=holder?.equippedWeapon===id?equippedInstance(holder)?.id:undefined;
    const template=weaponTemplate(id);
    const instances=template?reserveWeaponInstances(source,count,owner,
      allowEquipped&&source.count===count?undefined:equipped,holder?.martialDurability?.[id]):[];
    if(template&&instances.length!==count)return false;
    const tracked=source.itemInstances?.slice(0,count)??[];
    if(!this.remove(from,id,count))return false;
    const destination=to.find(item=>item.itemId===id);
    if(instances.length&&destination)ensureWeaponStack(destination,recipient);
    this.add(to,id,count);
    if(tracked.length){
      const stack=to.find(item=>item.itemId===id)!;
      for(const item of tracked)if(item.ownerId!==recipient){
        item.ownerId=recipient;item.history=[...item.history,recipient].slice(-12);
      }
      (stack.itemInstances??=[]).push(...tracked);
    }
    if(instances.length){
      const stack=to.find(item=>item.itemId===id)!;
      const current=stack.instances??=[];
      current.push(...adoptInstances(instances,recipient));
    }
    if(holder&&equipped&&instances.some(instance=>instance.id===equipped)){
      holder.equippedWeapon=null;holder.equippedWeaponInstance=null;
    }
    return true;
  }
  static isOpen(shop:ShopSave,minute:number){return minute>=shop.openHour*60&&minute<shop.closeHour*60}
  static sellable(world:DivineWorldSave,npc:SimNPC,itemId:string){
    const item=ITEM_CATALOG[itemId];
    if(!item||item.kind==='special')return 0;
    if(world.treasureProvenance?.some(p=>p.itemId===itemId&&p.ownerId===npc.id))return 0;
    return Math.max(0,this.count(npc.inventory,itemId)-Number(npc.equippedWeapon===itemId));
  }
  static quote(world:DivineWorldSave,npc:SimNPC,shopId:string,itemId:TradeItemId,side:'buy'|'sell',count:number,minute=world.clock.minute):ShopQuote{
    const fail=(code:TradeFailure,message:string):ShopQuote=>({ok:false,code,message});
    const shop=world.shops.find(s=>s.id===shopId),item=ITEM_CATALOG[itemId];
    if(!shop||!item||!npc.alive||npc.ascended||npc.id===shop.ownerId||!Number.isSafeInteger(count)||count<1)return fail('invalid','Giao dịch không hợp lệ.');
    if(!this.isOpen(shop,minute))return fail('closed','Cửa hàng đang đóng cửa.');
    const price=(side==='buy'?shop.sellPrices:shop.buyPrices)[itemId]??0,total=price*count;
    if(price<=0||!Number.isSafeInteger(total)||side==='sell'&&!acceptsShopItem(shop,itemId,item.kind))return fail('wrong-goods','Quầy này không thu mua loại hàng đó.');
    if(side==='buy'){
      if(this.count(shop.stock,itemId)<count)return fail('stock','Cửa hàng không đủ hàng.');
      if(npc.spiritStones<total)return fail('wallet','Ví của bạn không đủ linh thạch.');
    }else{
      if(this.sellable(world,npc,itemId)<count)return fail('stock','Không đủ vật phẩm có thể bán. Vật đang dùng và bảo vật có chủ không tính.');
      if(this.count(shop.stock,itemId)+count>capacityFor(shop,itemId))return fail('capacity','Kho quầy đã đủ mặt hàng này.');
      if(shop.cash<total)return fail('capital','Vốn lưu động của quầy không đủ.');
    }
    const tax=world.factions.some(f=>f.id==='qingyun-city')?Math.floor(total*this.taxRate):0;
    return {ok:true,shop,price,total,tax,net:side==='buy'?-total:total-tax};
  }
  static tradeFailed(world:DivineWorldSave,code:TradeFailure){
    const metrics=tradePerformance(world);metrics.failures[code]=(metrics.failures[code]??0)+1;
  }
  private static cashFlow(world:DivineWorldSave,n:SimNPC,gross:number,net:number){
    const metrics=tradePerformance(world);
    metrics.success++;
    metrics.gross[n.id]=(metrics.gross[n.id]??0)+gross;
    metrics.net[n.id]=(metrics.net[n.id]??0)+net;
  }
  static stockCost(shop:ShopSave,id:string,count:number){
    if(!shop.business)return 0;
    const total=shop.business.inventoryCost[id]??0,stock=this.count(shop.stock,id);
    const cost=stock?Math.floor(total*count/stock):0;
    return Math.min(total,cost);
  }
  static produceInShop(shop:ShopSave,materials:ReadonlyArray<readonly [TradeItemId,number]>,product:TradeItemId,count=1){
    if(materials.some(([id,quantity])=>this.count(shop.stock,id)<quantity))return false;
    let productCost=0;
    for(const [id,quantity] of materials){
      const cost=this.stockCost(shop,id,quantity);
      this.remove(shop.stock,id,quantity);
      if(shop.business)shop.business.inventoryCost[id]=(shop.business.inventoryCost[id]??0)-cost;
      productCost+=cost;
    }
    this.add(shop.stock,product,count);
    const stack=shop.stock.find(item=>item.itemId===product);
    if(stack&&weaponTemplate(product))ensureWeaponStack(stack,shop.id);
    if(shop.business)shop.business.inventoryCost[product]=(shop.business.inventoryCost[product]??0)+productCost;
    return true;
  }
  static wholesale(world:DivineWorldSave,from:ShopSave,to:ShopSave,id:TradeItemId,count:number,price:number){
    const source=from.business,target=to.business,total=count*price;
    if(!source||!target||from===to||!Number.isSafeInteger(total)||total<=0||to.cash-total<target.reserve*.35||
      this.count(to.stock,id)+count>capacityFor(to,id)||!acceptsShopItem(to,id,ITEM_CATALOG[id]?.kind))return false;
    const cost=this.stockCost(from,id,count);
    if(!this.transferItem(from.stock,to.stock,id,count,from.id,to.id))return false;
    from.cash+=total;to.cash-=total;
    source.revenue+=total;source.wholesaleRevenue+=total;source.costOfSales+=cost;
    source.inventoryCost[id]=(source.inventoryCost[id]??0)-cost;
    target.purchases+=total;target.inventoryCost[id]=(target.inventoryCost[id]??0)+total;
    const metrics=tradePerformance(world);metrics.wholesale++;
    this.record(world,{day:world.clock.day,minute:world.clock.minute,buyerId:to.id,sellerId:from.id,shopId:from.id,itemId:id,count,unitPrice:price});
    return true;
  }
  static buyProvisions(world:DivineWorldSave,to:ShopSave,sourceId:string,maxCount:number,price:number){
    const source=world.factions.find(f=>f.id===sourceId);
    if(!source||maxCount<=0||price<=0)return 0;
    const itemId='ration';
    const count=Math.min(maxCount,Math.floor(to.cash/price),this.count(source.treasury,itemId));
    if(!this.transferItem(source.treasury,to.stock,itemId,count,source.id,to.id))return 0;
    const total=price*count;
    to.cash-=total;source.wealth+=total;
    if(to.business){
      to.business.purchases+=total;
      to.business.inventoryCost[itemId]=(to.business.inventoryCost[itemId]??0)+total;
      tradePerformance(world).wholesale++;
    }
    this.record(world,{day:world.clock.day,minute:world.clock.minute,buyerId:to.id,sellerId:source.id,shopId:to.id,itemId,count,unitPrice:price});
    return count;
  }
  static buyFromShop(world:DivineWorldSave,buyer:SimNPC,shopId:string,itemId:TradeItemId,count:number,day=world.clock.day,minute=world.clock.minute):TradeResult{
    const q=this.quote(world,buyer,shopId,itemId,'buy',count,minute);
    if(!q.ok){this.tradeFailed(world,q.code);return q;}
    const {shop,total,tax,price}=q;
    const cost=this.stockCost(shop,itemId,count);
    if(!this.transferItem(shop.stock,buyer.inventory,itemId,count,shop.id,buyer.id))return {ok:false,message:'Hàng đã được mua hết.'};
    buyer.spiritStones-=total;shop.cash+=total-tax;this.collectTax(world,tax);
    if(shop.business){
      shop.business.revenue+=total-tax;shop.business.costOfSales+=cost;
      shop.business.inventoryCost[itemId]=Math.max(0,(shop.business.inventoryCost[itemId]??0)-cost);
    }
    this.cashFlow(world,buyer,0,-total);
    return {ok:true,message:`Đã mua ${ITEM_CATALOG[itemId].name} ×${count} với ${total} linh thạch.`,record:this.record(world,{day,minute,buyerId:buyer.id,sellerId:shop.ownerId,shopId,itemId,count,unitPrice:price})};
  }
  static sellToShop(world:DivineWorldSave,seller:SimNPC,shopId:string,itemId:TradeItemId,count:number,day=world.clock.day,minute=world.clock.minute):TradeResult{
    const q=this.quote(world,seller,shopId,itemId,'sell',count,minute);
    if(!q.ok){this.tradeFailed(world,q.code);return q;}
    const {shop,total,tax,price,net}=q;
    if(!this.transferItem(seller.inventory,shop.stock,itemId,count,seller.id,shop.id,seller))return {ok:false,message:'Hàng không còn trong túi.'};
    shop.cash-=total;seller.spiritStones+=net;this.collectTax(world,tax);
    if(shop.business){
      shop.business.purchases+=total;shop.business.inventoryCost[itemId]=(shop.business.inventoryCost[itemId]??0)+total;
    }
    this.cashFlow(world,seller,total,net);
    return {ok:true,message:`Đã bán ${ITEM_CATALOG[itemId].name} ×${count}, nhận ${net} linh thạch.`,record:this.record(world,{day,minute,buyerId:shop.ownerId,sellerId:seller.id,shopId,itemId,count,unitPrice:price})};
  }
  static directTrade(world:DivineWorldSave,buyer:SimNPC,seller:SimNPC,itemId:TradeItemId,count:number,unitPrice:number,day=world.clock.day,minute=world.clock.minute):TradeResult{
    if(buyer.id===seller.id||!buyer.alive||!seller.alive||!Number.isInteger(count)||count<1||!Number.isFinite(unitPrice)||unitPrice<=0)return {ok:false,message:'Giao dịch không hợp lệ.'};
    const total=count*unitPrice;if(buyer.spiritStones<total||this.count(seller.inventory,itemId)<count)return {ok:false,message:'Thiếu tiền hoặc hàng hóa.'};
    if(!this.transferItem(seller.inventory,buyer.inventory,itemId,count,seller.id,buyer.id,seller,true))return {ok:false,message:'Vật phẩm đang được trang bị.'};
    buyer.spiritStones-=total;seller.spiritStones+=total;
    return {ok:true,message:'Giao dịch hoàn tất.',record:this.record(world,{day,minute,buyerId:buyer.id,sellerId:seller.id,itemId,count,unitPrice})};
  }
  static depositFaction(world:DivineWorldSave,npc:SimNPC,factionId:string,itemId:TradeItemId,count:number){
    const faction=world.factions.find(f=>f.id===factionId);
    return Boolean(faction&&this.transferItem(npc.inventory,faction.treasury,itemId,count,npc.id,factionId,npc));
  }
  static withdrawFaction(world:DivineWorldSave,npc:SimNPC,factionId:string,itemId:TradeItemId,count:number){
    const faction=world.factions.find(f=>f.id===factionId);
    return Boolean(faction&&this.transferItem(faction.treasury,npc.inventory,itemId,count,factionId,npc.id));
  }
  static payWage(world:DivineWorldSave,npc:SimNPC,factionId:string,amount:number){const faction=world.factions.find(f=>f.id===factionId);if(!faction||!Number.isFinite(amount)||amount<=0||faction.wealth<amount)return false;faction.wealth-=amount;npc.spiritStones+=amount;return true}
  static payShopOwner(shop:ShopSave,npc:SimNPC,amount:number){
    if(shop.ownerId!==npc.id||!Number.isFinite(amount)||amount<=0||shop.cash-amount<(shop.business?.reserve??0))return false;
    shop.cash-=amount;npc.spiritStones+=amount;
    if(shop.business)shop.business.operating+=amount;
    return true;
  }
  private static collectTax(world:DivineWorldSave,amount:number){if(amount>0){const city=world.factions.find(f=>f.id==='qingyun-city');if(city)city.wealth+=amount}}
  private static record(world:DivineWorldSave,transaction:Omit<TradeRecord,'id'>){const record:TradeRecord={id:createWorldUuid(),...transaction};world.economy.transactions.push(record);if(world.economy.transactions.length>500)world.economy.transactions.splice(0,world.economy.transactions.length-500);return record}
}
