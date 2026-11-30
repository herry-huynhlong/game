const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const road={kind:'road'}, junction={kind:'junction'};

export class NpcTrafficZones {
  constructor(scene){
    this.scene=scene;
    this.tile=scene.map.tileWidth;
    this.zones=[];
    this.cells=new Map();
    const tile=this.tile;
    for(const g of scene.passageTraffic.gates){
      const cross=Math.max(tile,g.lanes+tile/2),along=g.approach;
      this.add(g.id,g.id.startsWith('gate-')?'gate':'bridge',g,g.horizontal?along:cross,g.horizontal?cross:along);
    }
    const sectGate=scene.markers.find(m=>m.id==='sect-gate');
    const approach=scene.markers.find(m=>m.id==='sect-gate-approach');
    if(sectGate&&approach)this.add('sect-gate','sect-gate',{x:(sectGate.x+approach.x)/2,y:(sectGate.y+approach.y)/2},
      tile*1.5,Math.abs(sectGate.y-approach.y)/2+tile);
    for(const point of scene.markers){
      if(/entrance|quest-office|commission-board/.test(point.id))this.add(point.id,'door',point,tile,tile*.75);
      else if(/bridge/.test(point.id))this.add(point.id,'bridge',point,tile,tile);
      else if(/portal|map-entry|forest-entry|mountain-pass|west-entry/.test(point.id))this.add(point.id,'transition',point,tile,tile);
    }
    for(const o of scene.map.getObjectLayer('SpiritVeins')?.objects??[]){
      this.add(scene.prop(o,'veinId'),'vein',o,Math.max(tile/2,o.width/2),Math.max(tile/2,o.height/2));
    }
  }

  cell(x,y){return Math.floor(x/128)+Math.floor(y/128)*16384;}

  add(id,kind,p,hw,hh){
    const zone={id,kind,x:p.x-hw,y:p.y-hh,width:hw*2,height:hh*2};
    this.zones.push(zone);
    for(let y=Math.floor(zone.y/128);y<=Math.floor((zone.y+zone.height)/128);y++){
      for(let x=Math.floor(zone.x/128);x<=Math.floor((zone.x+zone.width)/128);x++){
        const key=x+y*16384,items=this.cells.get(key)??[];
        items.push(zone);this.cells.set(key,items);
      }
    }
  }

  roadAt(row,col){
    const s=this.scene;
    return s.roadLayer?.data[row]?.[col]?.index>=0||s.oldRoadLayer?.layer.data[row]?.[col]?.index>=0||
      s.westTrailTrafficLayer?.data[row]?.[col]?.index>=0;
  }

  at(x,y){
    const zones=this.cells.get(this.cell(x,y));
    if(zones)for(const z of zones)if(x>=z.x&&x<=z.x+z.width&&y>=z.y&&y<=z.y+z.height)return z;
    const col=Math.floor((x+this.scene.westOffsetX)/this.tile),row=Math.floor(y/this.tile);
    if(!this.roadAt(row,col))return null;
    const span=2;
    return this.roadAt(row,col-span)&&this.roadAt(row,col+span)&&this.roadAt(row-span,col)&&this.roadAt(row+span,col)?junction:road;
  }

  clear(p,margin=12){
    return !this.at(p.x,p.y)&&!this.at(p.x-margin,p.y)&&!this.at(p.x+margin,p.y)&&
      !this.at(p.x,p.y-margin)&&!this.at(p.x,p.y+margin);
  }

  density(npc,p){
    let count=0;
    for(const body of this.scene.groundOccupancy.near(p.x,p.y,78)){
      if(body.id!==npc.id&&body.floor===0&&!body.actor.species&&distance(body,p)<78)count++;
    }
    return count;
  }

  nearby(npc,origin=npc,radii=[36,64,104,156]){
    const turn=(npc.aiProfile?.seed??0)%8;
    return radii.flatMap(radius=>Array.from({length:8},(_,i)=>{
      const angle=(turn+i)*Math.PI/4;
      return {x:Math.round(origin.x+radius*Math.cos(angle)),y:Math.round(origin.y+radius*Math.sin(angle))};
    }));
  }

  quiet(npc,anchor,seek=false){
    const s=this.scene;
    const open=p=>this.clear(p)&&!s.monsterWater(p.x,p.y)&&s.groundPositionOpen(npc,p.x,p.y)&&s.canReachPoint(npc,p)&&!s.cultivation.danger(npc,p);
    if(!seek&&anchor&&open(anchor))return anchor;
    const origin=anchor??npc;
    const points=this.nearby(npc,origin);
    if(distance(origin,npc)>135)points.push(...this.nearby(npc));
    let best=null,bestScore=Infinity;
    for(const p of points){
      if(!open(p))continue;
      const score=distance(npc,p)*.45+distance(anchor??npc,p)+this.density(npc,p)*18;
      if(score<bestScore){best=p;bestScore=score;}
    }
    return best;
  }
}
