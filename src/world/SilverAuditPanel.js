import {silverOverview} from '../dao/SilverLedger.ts';
import {shopInventoryValue} from '../dao/ShopCapital.ts';
import {ITEM_CATALOG} from '../dao/ItemCatalog.ts';
import {NPC_POPULATION_LABELS} from '../dao/NPCPopulationRegistry.ts';
import {VOCATIONS} from './PopulationLife.js';

const format=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2});
const number=x=>format.format(x??0);
function section(parent,title,headers,rows){
  const box=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent=title;box.append(summary);
  const table=document.createElement('table'),header=table.createTHead().insertRow();
  table.style.width='100%';
  for(const label of headers){
    const cell=document.createElement('th');cell.textContent=label;header.append(cell);
  }
  const body=table.createTBody();
  for(const row of rows){
    const line=body.insertRow();
    for(const value of row)line.insertCell().textContent=typeof value==='number'?number(value):value??'—';
  }
  box.append(table);parent.append(box);
  return box;
}
function intervals(days,span){
  const bins=new Map();
  let previous;
  for(const day of days){
    const key=Math.floor((day.day-1)/span),start=key*span+1;
    if(!bins.has(key))bins.set(key,{start,initial:previous??{issued:0,consumed:0,transactions:0},last:day});
    else bins.get(key).last=day;
    previous=day;
  }
  return [...bins.values()].reverse().slice(0,30).map(({start,initial,last})=>[start+'–'+last.day,last.supply,last.held,
    last.issued-initial.issued,last.consumed-initial.consumed,last.transactions-initial.transactions,last.variance]);
}
export function mountSilverAudit(world,parent){
  const r=silverOverview(world);
  const result=document.createElement('p');
  result.textContent='Tổng cung '+number(r.supply)+' linh thạch · Khả dụng '+number(r.available)+' · Ký quỹ '+number(r.held)+
    ' · Linh khoáng chờ quy đổi '+number(r.raw)+' · Sai lệch đối soát '+number(r.variance);
  parent.append(result);
  section(parent,'Tổng quan',['Chỉ số','Giá trị'],[
    ['Số dư khi mở sổ',r.opening],['Nguồn hợp lệ',r.issued],['Tiêu hao đã xác định',r.consumed],
    ['Tài khoản khả dụng lớn nhất',number(r.concentration*100)+'%'],['Cư dân sống có ít nhất 100 linh thạch',r.qualified],
    ['Giao dịch thành công',r.trade?.success],['Bán sỉ và nhập lương thực',r.trade?.wholesale],
    ['Hoa hồng Vạn Bảo Các',world.weeklyAuction?.accounts?.commission??0],['Chi tiền công đấu giá',world.weeklyAuction?.accounts?.operating??0],
    ...Object.entries(r.trade?.failures??{}).map(([key,count])=>[({capacity:'Kho đầy',capital:'Thiếu vốn',stock:'Thiếu hàng',
      wallet:'Ví không đủ',closed:'Quầy đóng','wrong-goods':'Sai ngành hàng',invalid:'Yêu cầu không hợp lệ'})[key]??key,count]),
  ]).open=true;
  section(parent,'Tài sản theo nghề',['Nghề','Số người','Ví','Thu gộp','Dòng ròng'],
    Object.entries(r.roles).map(([key,v])=>[VOCATIONS[key]?.[0]??NPC_POPULATION_LABELS[key]??
      ({nong_dan:'Nông dân',dan_thuong:'Dân thường',tu_si:'Tu sĩ',ho_ve:'Hộ vệ',tho_re:'Thợ rèn',duoc_su:'Dược sư',dan_su:'Luyện đan sư'})[key]??key,
      v.people,v.wallets,v.gross,v.net]));
  section(parent,'Tài sản cư dân',['Tên','Ví','Thu gộp','Dòng ròng'],
    [...world.npcs].sort((a,b)=>b.spiritStones-a.spiritStones).map(p=>{
      const income=world.economy.silver.income[p.id];
      return [p.name,p.spiritStones,income?.gross??0,(income?.gross??0)-(income?.spent??0)];
    }));
  section(parent,'Ngân quỹ thế lực',['Tên','Ngân quỹ'],world.factions.map(f=>[f.name,f.wealth]));
  section(parent,'Cửa hàng',['Tên','Vốn','Giá trị kho','Dự trữ','Doanh thu','Lợi nhuận'],world.shops.map(s=>[
    s.name,s.cash,shopInventoryValue(s),s.business?.reserve,s.business?.revenue,s.business?
      s.business.revenue-s.business.costOfSales-s.business.operating:undefined]));
  section(parent,'Giá hàng hóa',['Cửa hàng','Vật phẩm','Giá thu mua','Giá bán'],
    world.shops.flatMap(s=>Object.keys({...s.buyPrices,...s.sellPrices}).map(id=>[
      s.name,ITEM_CATALOG[id]?.name??id,s.buyPrices[id],s.sellPrices[id]])));
  for(const [label,span] of [['Ngày',1],['Tuần',7],['Tháng',30]])
    section(parent,'Lịch sử theo '+label.toLowerCase(),['Ngày','Tổng cung','Ký quỹ','Phát sinh','Tiêu hao','Giao dịch','Sai lệch'],intervals(r.history,span));
  section(parent,'Dòng tiền gần nhất',['Thời điểm','Mã giao dịch','Nguồn','Đích','Lượng','Loại','Nguyên nhân'],
    r.journal.slice().reverse().map(e=>[e.day+' · '+e.minute,e.id,e.source,e.target,e.amount,e.kind,e.reason]));
  section(parent,'Hóa đơn hàng hóa gần nhất',['Ngày','Mã','Người bán','Người mua','Mặt hàng','Số lượng','Đơn giá'],
    world.economy.transactions.slice(-25).reverse().map(t=>[t.day,t.id,t.sellerId,t.buyerId,ITEM_CATALOG[t.itemId]?.name??t.itemId,t.count,t.unitPrice]));
}
