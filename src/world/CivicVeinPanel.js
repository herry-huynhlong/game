export class CivicVeinPanel {
  constructor(civic){
    this.civic=civic;
    const panel=this.element=document.createElement('dialog');
    panel.className='civic-vein-panel';
    panel.style.cssText='padding:18px;max-width:min(480px,90vw);color:#f0ddb2;background:#15251e;border:1px solid #92784c';
    panel.innerHTML=`<form method="dialog"><button type="submit" aria-label="Đóng">Đóng</button></form>
      <h2></h2><p data-status></p>
      <section data-claim><label>Chủ sở hữu <select name="holder"></select></label> <button type="button">Xác lập sở hữu</button></section>
      <section data-terms>
        <label>Hình thức <select name="mode"><option value="wage">Trả công mỗi chuyến</option><option value="share">Chia sản lượng</option><option value="lease">Cho thuê quyền khai thác</option></select></label>
        <p><label>Sản lượng <input name="quantity" type="number" min="1" max="8" value="4"></label></p>
        <p><label><span data-price-label>Tiền công</span> <input name="price" type="number" min="1" max="100" value="6"></label></p>
        <button type="button" data-post>Mở hợp đồng</button>
      </section>
      <section data-manager><p><label>Người quản lý <select></select></label></p><button type="button">Giao quản lý</button></section>
      <p role="status"></p>`;
    const q=selector=>panel.querySelector(selector);
    this.part={title:q('h2'),status:q('[data-status]'),claim:q('[data-claim]'),terms:q('[data-terms]'),
      holder:q('[name=holder]'),manager:q('[data-manager]'),selection:q('[data-manager] select'),mode:q('[name=mode]'),price:q('[name=price]'),
      quantity:q('[name=quantity]'),label:q('[data-price-label]'),response:q('[role=status]')};
    this.part.mode.onchange=()=>{
      const mode=this.part.mode.value;
      this.part.label.textContent=mode==='share'?'Phần trăm cho người khai thác':mode==='lease'?'Phí thuê':'Tiền công';
      this.part.price.value=mode==='share'?50:mode==='lease'?2:6;
    };
    q('[data-claim] button').onclick=()=>{
      const holder=this.part.holder.value;
      this.result(this.civic.claimReason(this.actor,this.site,holder),'Đã đăng ký quyền sở hữu.',
        ()=>this.civic.claim(this.actor,this.site,holder));
    };
    q('[data-post]').onclick=()=>{
      const terms={mode:this.part.mode.value,price:Number(this.part.price.value),quantity:Number(this.part.quantity.value)};
      this.result(this.civic.offerReason(this.actor,this.site,terms),'Đã mở hợp đồng.',
        ()=>this.civic.offer(this.actor,this.site,terms));
    };
    q('[data-manager] button').onclick=()=>{
      const manager=this.civic.npc(this.part.selection.value);
      this.result(this.civic.manageReason(this.actor,this.site,manager),'Đã giao quản lý.',
        ()=>this.civic.manage(this.actor,this.site,manager));
    };
    document.body.append(panel);
    civic.scene.events.once('shutdown',()=>panel.remove());
  }
  get open(){return this.element.open;}
  closest(n){return n&&!n.underground&&[...this.civic.veins.sites.values()].filter(site=>Math.hypot(n.x-site.point.x,n.y-site.point.y)<=38)
    .sort((a,b)=>Math.hypot(n.x-a.point.x,n.y-a.point.y)-Math.hypot(n.x-b.point.x,n.y-b.point.y))[0];}
  show(n,site=this.closest(n)){
    if(!site||!n?.alive||n.underground||n.id!==this.civic.scene.possessedNpcId||Math.hypot(n.x-site.point.x,n.y-site.point.y)>38)return false;
    this.actor=n;this.site=site;this.part.response.textContent='';
    this.refresh();
    if(!this.open)this.element.showModal();
    return true;
  }
  result(reason,text,act){
    this.part.response.textContent=reason||(act()?text:'Giao dịch chưa được ghi. Hãy kiểm tra lại trạng thái hiện tại.');
    this.refresh();
  }
  refresh(){
    const {site,actor,part,civic}=this,s=site.state,contract=civic.activeSite(site.id),owner=civic.mayRepresent(actor,s.owner);
    part.title.textContent=site.name;
    const access=civic.scene.underground?.entryReason(actor,civic.scene.underground.sites.get(site.id));
    part.status.textContent=[site.quality,'Chủ sở hữu '+civic.name(s.owner),'Kiểm soát '+civic.name(s.controller),
      'Trữ lượng '+s.amount+'/'+site.max,access||'Lối vào mở',
      !s.owner&&!civic.territory(site)?'Vùng hoang dã · Xác lập miễn phí':undefined,
      s.dispute&&!s.dispute.resolvedAt?'Đang tranh chấp':undefined,contract?'Hợp đồng '+contract.status:undefined].filter(Boolean).join(' · ');
    part.claim.hidden=Boolean(s.owner||s.controller);
    if(!part.claim.hidden){
      const holder=part.holder.value;
      const factions=civic.world.factions.filter(f=>civic.mayRepresent(actor,f.id));
      part.holder.replaceChildren(new Option('Cá nhân',actor.id,false,holder===actor.id),
        ...factions.map(f=>new Option(f.name,f.id,false,holder===f.id)));
    }
    part.terms.hidden=Boolean(contract||(!owner&&s.manager!==actor.id));
    part.manager.hidden=!owner;
    part.quantity.max=Math.min(8,s.amount);
    const options=civic.world.npcs.filter(n=>n.alive&&n!==actor&&(actor.relationships?.[n.id]??0)>=8);
    part.selection.replaceChildren(...options.map(n=>new Option(n.name,n.id,false,n.id===s.manager)));
    part.selection.parentElement.parentElement.nextElementSibling.disabled=!options.length;
  }
}
