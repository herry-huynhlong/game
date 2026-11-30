import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {build} from 'esbuild';

const source=await build({stdin:{contents:[
  "export * from './src/dao/SilverLedger.ts'",
  "export * from './src/dao/ShopCapital.ts'",
  "export * from './src/dao/EconomySystem.ts'",
  "export * from './src/dao/SettlementSystem.ts'",
  "export * from './src/dao/FaunaLife.ts'",
  "export * from './src/dao/FaunaSystem.ts'",
].join('\n'),resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',write:false});
const {initializeSilverAudit,auditSilver,silverOverview,declareSilver,migrateShopCapital,financeShop,EconomySystem,
  createFactions,createShops,createSettlement,supplierCredit,ensureFaunaLife,FaunaLifeSystem,recruitFauna,spawnFaunaInZone,
  queueFaunaRespawn,processFaunaRespawns}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].text).toString('base64'));

function worldFor(seed){
  const npcs=Array.from({length:180},(_,i)=>({
    id:'npc-'+i,name:'Cư dân '+i,spiritStones:8+(seed+i*13)%27,
    inventory:[],profession:i<16?'nong_dan':i<32?'duoc_su':'tu_si',
    alive:true,x:60,y:60,
  }));
  return {worldId:'sinh-dien-seed-'+seed,clock:{day:1,minute:0},npcs,shops:createShops(),
    factions:createFactions(npcs),settlement:createSettlement(),economy:{transactions:[],remainderMinutes:0},
    heaven:{divinePower:0,divinePowerMax:0},environment:{objects:[],drops:[],processedEventIds:[],defeatedBeastIds:[],fauna:[]},
    events:[],commissions:[],expeditions:{parties:[]},civic:{contracts:{},cases:{}}};
}

function testAudit(){
  let w=worldFor(1901);
  const a=w.npcs[0],b=w.npcs[1],opening=initializeSilverAudit(w).opening;
  w.civic.cases.regression={warrant:{escrow:8}};a.spiritStones-=8;
  assert.equal(auditSilver(w,'Lệnh truy nã').held,8);
  w.civic.cases.regression.warrant.escrow=0;
  w.expeditions.parties.push({id:'expedition',escrow:8});
  assert.equal(auditSilver(w,'Chuyển ký quỹ sang tổ đội').held,8);
  b.spiritStones+=8;w.expeditions.parties[0].escrow=0;
  assert.equal(auditSilver(w,'Quyết toán tổ đội').held,0);
  assert.equal(w.economy.silver.journal.at(-1).kind,'settlement');
  w.civic.cases.regression.warrant.escrow=5;a.spiritStones-=5;
  auditSilver(w,'Ký quỹ lần hai');
  w.civic.cases.regression.warrant.escrow=0;a.spiritStones+=5;
  auditSilver(w,'Hoàn trả');
  assert.equal(w.economy.silver.journal.at(-1).kind,'refund');
  b.spiritStones+=3;declareSilver(w,'npc:'+b.id,3,'Đổi một Trung Phẩm','spirit_stone_middle');
  assert.equal(auditSilver(w,'Quy đổi linh khoáng').variance,0);
  assert.equal(w.economy.silver.issued,3);
  assert.equal(w.economy.silver.days.at(-1).supply,opening+3);
  const frozen=JSON.stringify(w);
  w=JSON.parse(frozen);
  assert.equal(auditSilver(w,'Tải lần đầu').variance,0);
  assert.equal(w.economy.silver.sequence,JSON.parse(frozen).economy.silver.sequence);
  w.npcs[0].spiritStones+=2;
  assert.equal(auditSilver(w,'Đối soát khoản chưa phân loại').variance,2);
  assert.equal(w.economy.silver.journal.at(-1).kind,'unclassified');
}

function testSupplierCredit(){
  const w=worldFor(1000);
  migrateShopCapital(w);
  const lender=w.shops.find(s=>s.id==='city-food'),borrower=w.shops.find(s=>s.id==='city-market');
  lender.cash=420;lender.business.revenue=275;lender.business.costOfSales=100;borrower.cash=20;
  initializeSilverAudit(w);
  assert.equal(supplierCredit(w,lender,borrower),0,'Nhà cung cấp cần có giao dịch bán gần đây');
  w.clock.minute=660;
  EconomySystem.add(borrower.stock,'ration',1);
  assert.ok(EconomySystem.buyFromShop(w,w.npcs[1],borrower.id,'ration',1).ok);
  const before=[lender.cash,borrower.cash];
  assert.equal(supplierCredit(w,lender,borrower),18);
  assert.deepEqual([lender.cash,borrower.cash],[before[0]-18,before[1]+18]);
  assert.equal(auditSilver(w,'Tín dụng nhà cung cấp').variance,0);
  assert.equal(borrower.business.loans['shop:city-food'],18);
  const advance=borrower.business.reserve*2+20-borrower.cash;
  lender.cash-=advance;borrower.cash+=advance;
  assert.equal(supplierCredit(w,lender,borrower),-18);
  assert.equal(borrower.business.loans['shop:city-food'],0);
  assert.equal(auditSilver(w,'Trả nợ nhà cung cấp').variance,0);
}

const roster=Array.from({length:6},(_,i)=>({species:i<4?'wolf':'boar',rank:'normal'}));
const area={zoneId:'test-forest',species:'wolf',roster,x:0,y:0,width:420,height:320,cap:6,leash:230,respawnMs:5000};
function simulate(seed){
  const w=worldFor(seed),env=w.environment,camp=area;
  const village=w.factions.find(q=>q.id==='qingyun-village'),market=w.shops.find(q=>q.id==='city-market');
  const tavern=w.shops.find(q=>q.id==='city-food');
  migrateShopCapital(w);initializeSilverAudit(w);
  const allow=(_x,_y)=>true;
  for(const slot of roster)assert.ok(spawnFaunaInZone(w,camp,allow,{required:slot}).ok);
  for(const f of env.fauna)ensureFaunaLife(w,f);
  const history=[];
  const use={water:0,forage:0},recruited=new Set();
  const life=new FaunaLifeSystem(w,{
    sources:(f,z,diet)=>{
      const close={x:Math.max(28,Math.min(390,f.home.x-24)),y:Math.max(28,Math.min(292,f.home.y-24))};
      return [{...close,kind:'water',id:'pool:'+f.id},...(diet==='hunt'?[]:[{...close,kind:'forage',id:'meadow:'+f.id}])];
    },open:()=>true,visible:()=>true,
    consume:(f,p)=>{use[p.kind]++;return true;},ambient:()=>1.28,
  });
  const grain=n=>EconomySystem.count(n.inventory,'ration');
  const checkpoints=new Set([7,30,90,365]);
  let now=0;
  for(let day=1;day<=365;day++){
    w.clock.day=day;
    for(let hour=6;hour<=21;hour+=3){
      w.clock.minute=hour*60;
      if(hour===9){
        const farmer=w.npcs[(day+seed)%16];
        EconomySystem.add(farmer.inventory,'ration',8);
        const delivered=Math.max(0,grain(farmer)-1);
        assert.ok(EconomySystem.depositFaction(w,farmer,village.id,'ration',delivered));
        EconomySystem.payWage(w,farmer,village.id,Math.min(delivered*2,Math.max(0,village.wealth-12)));
      }
      if(hour===12){
        const count=Math.min(4,Math.max(0,EconomySystem.count(village.treasury,'ration')-6));
        EconomySystem.buyProvisions(w,tavern,village.id,count,3);
        const buyer=w.npcs[(day*7+seed)%w.npcs.length];
        if(EconomySystem.buyFromShop(w,buyer,tavern.id,'ration',1).ok)EconomySystem.remove(buyer.inventory,'ration',1);
        const seller=w.npcs[16+(day+seed)%16];
        if(!EconomySystem.count(seller.inventory,'wolf_pelt'))EconomySystem.add(seller.inventory,'wolf_pelt',1);
        financeShop(w,market);
        supplierCredit(w,tavern,market);
        EconomySystem.sellToShop(w,seller,market.id,'wolf_pelt',1);
      }
      for(const f of env.fauna.filter(q=>q.alive)){
        now+=6500;env.faunaClockMs=now;
        for(let step=0;step<4;step++){
          life.plan(f,camp,now+step*1150);
          if(!f.roamTarget)continue;
          const dx=f.roamTarget.x-f.x,dy=f.roamTarget.y-f.y,l=Math.hypot(dx,dy);
          if(l){const part=Math.min(1,75/l);f.x+=dx*part;f.y+=dy*part;}
        }
      }
      assert.equal(auditSilver(w,'Ciclo').variance,0);
    }
    if(day%11===0){
      const beast=env.fauna.find(f=>f.alive&&f.species==='wolf');
      if(beast){
        beast.alive=false;beast.state='dead';
        queueFaunaRespawn(w,beast,5000);
        const result=processFaunaRespawns(w,[camp],now+6000,()=>true);
        assert.equal(result.spawned.length,1);
        const newborn=result.spawned[0];
        assert.notEqual(newborn.id,beast.id);assert.ok(!recruited.has(newborn.id));
        recruitFauna(w,newborn,camp);recruited.add(newborn.id);
        assert.ok(env.fauna.filter(f=>f.alive).length<=camp.cap);
      }
    }
    if(checkpoints.has(day)){
      const r=silverOverview(w);
      history.push({day,population:w.npcs.length,supply:r.supply,variance:r.variance,success:r.trade.success,
        failures:r.trade.failures,roles:r.roles,capital:Object.fromEntries(w.shops.map(x=>[x.id,x.cash])),
        concentration:r.concentration,fauna:env.fauna.filter(f=>f.alive).length,
        recruited:recruited.size,drink:use.water,feed:use.forage,divine:w.heaven.divineLedger?.earned??0});
    }
  }
  assert.ok(use.water>0&&use.forage>0);
  assert.ok(recruited.size>0);
  return {seed,history};
}

testAudit();
testSupplierCredit();
const scenarios=[1901,27182,81539].map(simulate);
if(process.argv.includes('--report')){
  const folder=resolve('art/previews/van-linh-sinh-dien');
  await mkdir(folder,{recursive:true});
  await writeFile(join(folder,'headless-matrix.json'),JSON.stringify({scope:'Mô hình kiểm thử các module, với nguồn và bước di chuyển dựng sẵn',scenarios},null,2)+'\n');
}
console.log('Vạn Linh Sinh Diễn · bảo toàn ký quỹ và tiền, phát hiện chênh lệch chưa phân loại, tải lại an toàn, 3 seed với các mốc 7/30/90/365 ngày.');
