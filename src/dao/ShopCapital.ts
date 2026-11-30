import type {DivineWorldSave,ShopSave} from './types';

export type ShopCategory='market'|'herbs'|'arms'|'relics'|'food';
export interface ShopBusiness {
  version:1; category:ShopCategory; reserve:number; revenue:number; purchases:number; costOfSales:number;
  operating:number; wholesaleRevenue:number; initialCash:number; loans:Record<string,number>;
  inventoryCost:Record<string,number>; lastFundingHour?:number; legalHolderId?:string;
}
export type TradeFailure='invalid'|'closed'|'wrong-goods'|'stock'|'wallet'|'capacity'|'capital';
export interface BusinessMetrics {success:number; failures:Partial<Record<TradeFailure,number>>; gross:Record<string,number>;
  net:Record<string,number>; capitalDrawn:number; wholesale:number}
const category=(id:string):ShopCategory=>id==='city-market'?'market':id==='city-apothecary'?'herbs':
  id==='city-forge'?'arms':id==='sect-treasure-pavilion'?'relics':'food';
const policies={market:[120,240,20],herbs:[85,185,16],arms:[75,150,18],relics:[55,110,12],food:[40,80,28]} as const;
export const shopCategoryNames={market:'Nguyên liệu yêu thú và võ thư',herbs:'Dược liệu và đan dược',
  arms:'Khoáng sản và binh khí',relics:'Linh bảo và truyền thừa',food:'Lương thực'};
const trophy=/^(wolf_|boar_|toad_|eagle_|stag_|python_|centipede_|beast_core_|east_|bone_|golem_|sand_|demon_core|jade_venom|crimson_plate|elite_beast_core|deer_meat|snake_skin|scorpion_venom|blood_vine|millennial_wood|ancient_wood_marrow|wood_heart)/;
const herbs=/^(spirit_herb|rice_seed|qingling_herb|purple_jade_fungus|violet_mist_flower|thunder_fruit|ancient_blood_lotus|.*_pill|di_tam_|dia_hoa_|han_ngoc_|tu_tinh_|linh_mach_)/;
const food=/^(ration|rice_seed|deer_meat)$/;
export function acceptsShopItem(shop:ShopSave,item:string,kind:string){
  const business=shop.business;
  if(!business)return true;
  if(kind==='weapon')return ['arms','relics'].includes(business.category);
  if(item.startsWith('manual_'))return ['market','arms','relics'].includes(business.category);
  switch(business.category){
    case 'market':return trophy.test(item)||food.test(item)||['wood','iron_ore','spirit_herb'].includes(item);
    case 'herbs':return herbs.test(item)||['herb','medicine'].includes(kind);
    case 'arms':return item==='iron_ore'||item==='wood'||trophy.test(item);
    case 'relics':return true;
    case 'food':return food.test(item);
  }
}
export function capacityFor(shop:ShopSave,item:string){
  return !shop.business?Infinity:shop.business.category==='market'&&trophy.test(item)?12:policies[shop.business.category][2];
}
export function migrateShopCapital(world:DivineWorldSave){
  for(const shop of world.shops){
    if(shop.business)continue;
    const group=category(shop.id);
    shop.business={version:1,category:group,reserve:policies[group][0],initialCash:shop.cash,legalHolderId:shop.ownerId,
      revenue:0,purchases:0,costOfSales:0,operating:0,wholesaleRevenue:0,inventoryCost:{},loans:{}};
    if(shop.id==='city-forge')for(const id of ['wolf_pelt','wolf_fang','boar_tusk','demon_core'] as const)
      shop.buyPrices[id]??=({wolf_pelt:9,wolf_fang:12,boar_tusk:8,demon_core:35})[id];
  }
}
export function shopInventoryValue(shop:ShopSave){
  return shop.stock.reduce((sum,row)=>sum+row.count*(shop.sellPrices[row.itemId]??shop.buyPrices[row.itemId]??0),0);
}
export function financeShop(world:DivineWorldSave,shop:ShopSave,need=0){
  const business=shop.business;
  if(!business)return 0;
  const hour=world.clock.day*24+Math.floor(world.clock.minute/60);
  if(business.lastFundingHour===hour)return 0;
  business.lastFundingHour=hour;
  const [reserve,limit]=policies[business.category];
  let credited=0;
  for(const id of ['qingyun-traders','qingyun-city']){
    const faction=world.factions.find(f=>f.id===id);
    if(!faction)continue;
    const debt=business.loans[id]??0,buffer=id==='qingyun-city'?210:20;
    const repay=Math.min(debt,Math.max(0,shop.cash-reserve*2));
    if(repay){shop.cash-=repay;faction.wealth+=repay;business.loans[id]-=repay;continue;}
    const held=Object.values(business.loans).reduce((sum,value)=>sum+value,0);
    const amount=Math.max(0,Math.min(Math.max(need,reserve)-shop.cash,limit-held,faction.wealth-buffer,70));
    if(!amount)continue;
    faction.wealth-=amount;shop.cash+=amount;business.loans[id]=debt+amount;credited+=amount;
  }
  return credited;
}

export function tradePerformance(world:DivineWorldSave){
  return world.economy.businessMetrics??={success:0,failures:{},gross:{},net:{},capitalDrawn:0,wholesale:0};
}

/** A profitable shop can lend surplus cash to an active supplier. The principal stays a liability until repayment. */
export function supplierCredit(world:DivineWorldSave,lender:ShopSave,borrower:ShopSave){
  const from=lender.business,to=borrower.business;
  if(!from||!to||lender===borrower)return 0;
  const key='shop:'+lender.id,debt=to.loans[key]??0;
  const pay=Math.min(debt,Math.max(0,borrower.cash-to.reserve*2));
  if(pay){
    borrower.cash-=pay;lender.cash+=pay;
    to.loans[key]=debt-pay;
    return -pay;
  }
  const surplus=lender.cash-Math.max(180,from.reserve*3);
  const retained=Math.max(0,from.revenue-from.costOfSales-from.operating);
  if(surplus<=0||retained<40||borrower.cash>=to.reserve*.65)return 0;
  const minute=world.clock.day*1440+world.clock.minute;
  const active=world.economy.transactions.some(t=>t.shopId===borrower.id&&t.sellerId===borrower.ownerId&&
    minute-(t.day*1440+t.minute)<4320);
  if(!active)return 0;
  const exposure=world.shops.reduce((total,shop)=>total+(shop.business?.loans[key]??0),0);
  const cap=Math.min(80,Math.floor(retained*.3))-exposure;
  const amount=Math.floor(Math.max(0,Math.min(18,cap,42-debt,surplus,to.reserve-borrower.cash)));
  if(!amount)return 0;
  lender.cash-=amount;borrower.cash+=amount;
  to.loans[key]=debt+amount;
  return amount;
}
