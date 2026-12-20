import * as T from 'three';
import { MAX_CHARGE } from '../game/data.ts';
import type { GameEvent, GameState, Point } from '../game/types.ts';
import { angle, flat, ground, Library, paint, TAU, v, xyz } from './art.ts';

function warningGlyph() {
  return paint(128,(ctx,n)=>{
    ctx.fillStyle = '#f042365e';
    ctx.fillRect(0,0,n,n);
    ctx.strokeStyle = '#ff7d54';
    ctx.lineWidth = 5;
    ctx.strokeRect(4,4,n-8,n-8);
    ctx.save();
    ctx.translate(n/2,n/2);
    ctx.fillStyle='#ffe6a8';
    for(let i=0;i<4;i++) {
      ctx.beginPath();
      ctx.moveTo(-59,-59); ctx.lineTo(-35,-59); ctx.lineTo(-59,-35);
      ctx.closePath();
      ctx.fill();
      ctx.rotate(Math.PI/2);
    }
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(54,23); ctx.lineTo(74,23); ctx.lineTo(70,79);
    ctx.lineTo(58,79); ctx.closePath();
    ctx.fillStyle='#ffd3a5';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64,96,8,0,TAU);
    ctx.fill();
  });
}

/** A warning visible even when the floor under the player is occluded. */
function dangerSign() {
  return paint(128,(ctx,n)=>{
    ctx.translate(n/2,n/2);
    ctx.beginPath();
    ctx.moveTo(0,-54);
    ctx.lineTo(52,35);
    ctx.lineTo(-52,35);
    ctx.closePath();
    ctx.lineJoin='round';
    ctx.strokeStyle='#280a16';
    ctx.lineWidth=15;
    ctx.stroke();
    ctx.strokeStyle='#ffcc7f';
    ctx.lineWidth=7;
    ctx.stroke();
    ctx.fillStyle='#cd3321';
    ctx.fill();
    ctx.fillStyle='#fff8dc';
    ctx.beginPath();
    ctx.moveTo(-8,-25); ctx.lineTo(8,-25); ctx.lineTo(5,6); ctx.lineTo(-5,6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0,19,7,0,TAU);
    ctx.fill();
  });
}

function slashGeometry() {
  const pos: number[] = [], index: number[] = [];
  for(let i=0;i<=32;i++) {
    const u = i/32;
    const t = (u-.5)*2.4;
    const radius = 1.55 - .22*Math.sin(Math.PI*u);
    const x=Math.sin(t), z=Math.cos(t);
    pos.push(x*1.55, .46-u*.8, z*1.55,x*radius,.36-u*.7,z*radius);
    if(i>0) index.push(i*2-2,i*2-1,i*2,i*2,i*2-1,i*2+1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(index);
  return geo;
}

type Timed = { elapsed: number; seconds: number; step: (u:number)=>void; end:()=>void };
const red = 0xff5d47, teal = 0x69f9f6, honey = 0xffdc7d;

export class Effects {
  root = new T.Group();
  private life: Timed[] = [];
  private indicators = new T.Group();
  private trail = new T.Group();
  private warning: T.MeshBasicMaterial;
  private danger: T.Sprite;
  private cell: T.BufferGeometry;
  private circle: T.BufferGeometry;
  private line: T.BufferGeometry;
  private arc: T.BufferGeometry;
  private orb: T.BufferGeometry;
  private trailMat: T.MeshBasicMaterial;
  private halo: T.Texture;
  private lib: Library;
  private letterCache = new Map<string,T.CanvasTexture>();
  private elapsed = 0;
  private notified = -1;

  constructor(lib: Library) {
    this.lib = lib;
    this.halo = lib.halo;
    this.warning = lib.add(new T.MeshBasicMaterial({
      map:lib.add(warningGlyph()),transparent:true,depthWrite:false,
    }));
    this.danger=new T.Sprite(lib.add(new T.SpriteMaterial({
      map:lib.add(dangerSign()), depthTest:false, depthWrite:false, fog:false,
    })));
    this.danger.renderOrder=32;
    this.danger.visible=false;
    this.cell=lib.add(ground(1.83));
    this.circle=lib.add(new T.RingGeometry(.936,1,48).rotateX(-flat));
    this.line=lib.add(new T.BoxGeometry(1,1,1));
    this.arc=lib.add(slashGeometry());
    this.orb=lib.add(new T.OctahedronGeometry(1));
    this.trailMat=lib.add(new T.MeshBasicMaterial({
      color:teal, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    }));
    this.root.add(this.indicators,this.trail,this.danger);
  }

  private animate(node:T.Object3D, duration:number, delay:number, step:(u:number)=>void, dispose:()=>void) {
    node.visible = false;
    this.root.add(node);
    this.life.push({elapsed:-delay,seconds:duration,step:u=>{node.visible=true;step(u);},
      end:()=>{node.removeFromParent();dispose();}});
  }

  private label(p:Point, value:string, color:string, height:number, delay:number, strong = false, offset=0) {
    const key = value+color;
    let glyph = this.letterCache.get(key);
    if(!glyph) {
      glyph = paint(256,(ctx,n)=>{
        ctx.textBaseline='middle';
        ctx.textAlign='center';
        ctx.lineJoin='round';
        ctx.font = 'bold 92px Georgia, "Yu Gothic", serif';
        ctx.lineWidth=11; ctx.strokeStyle='#0e152b';
        ctx.strokeText(value,n/2,n/2,n-12);
        ctx.fillStyle=color; ctx.fillText(value,n/2,n/2,n-12);
      });
      if (this.letterCache.size < 64) this.letterCache.set(key,this.lib.add(glyph));
    }
    const material = new T.SpriteMaterial({map:glyph,transparent:true,depthTest:false,depthWrite:false,fog:false});
    const sprite = new T.Sprite(material);
    sprite.renderOrder=40;
    const origin=xyz(p,height);
    origin.x+=offset;
    this.animate(sprite,.862,delay,u=>{
      sprite.position.copy(origin);
      sprite.position.y += 1-Math.pow((1-u),3);
      sprite.position.z -= u*.45;
      sprite.scale.setScalar((strong?1.81:1.36)*(.95+.37*Math.exp(-u*12)));
      material.opacity=Math.min(1,4*(1-u));
    },()=>{
      if(!this.letterCache.has(key)) glyph.dispose();
      material.dispose();
    });
  }

  private burst(p:Point, color:number, n:number, delay:number, power=1) {
    const mat=new T.MeshBasicMaterial({
      color, transparent:true, blending:T.AdditiveBlending,depthWrite:false,
    });
    const sparks=new T.InstancedMesh(this.orb,mat,n);
    sparks.frustumCulled=false;
    sparks.position.copy(xyz(p,.84));
    const transform=new T.Object3D();
    this.animate(sparks,.48,delay,u=>{
      const dist=(1-(1-u)*(1-u))*power;
      for(let i=0;i<n;i++) {
        const t=TAU*i/n;
        const k=i%3;
        const h=i%5;
        transform.position.set(Math.cos(t)*dist*(.5+k*.36),dist*(h*.42-.2)-u*u,Math.sin(t)*dist*(.5+k*.33));
        transform.scale.set(.045,.172,.039).multiplyScalar(1-u*.94);
        transform.rotation.set(t+u,h,u+k);
        transform.updateMatrix();
        sparks.setMatrixAt(i,transform.matrix);
      }
      mat.opacity=1-u;
      sparks.instanceMatrix.needsUpdate=true;
    },()=>{mat.dispose();sparks.dispose();});
  }

  private pulse(p:Point,color:number,delay:number,radius:number,up=false,intensity=.86) {
    const material=new T.MeshBasicMaterial({
      color, transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    });
    const ring=new T.Mesh(this.circle,material);
    ring.position.copy(xyz(p,.089));
    this.animate(ring,.528,delay,u=>{
      ring.scale.setScalar(radius*(.38+.62*(1-(1-u)**3)));
      ring.position.y=.082 + (up ? 1.72*u : .22*u);
      material.opacity=1-u;
    },()=>material.dispose());
    const glow = new T.SpriteMaterial({map:this.halo,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    const halo = new T.Sprite(glow);
    halo.position.copy(xyz(p,.8));
    this.animate(halo,.362,delay,u=>{
      halo.scale.setScalar(2.9*radius*(.45+u));
      glow.opacity=intensity*(1-u)**2;
    },()=>glow.dispose());
  }

  /** The two strands interlace over the exact ordered footprints that dealt damage. */
  private thread(path: Point[]) {
    if (path.length<2) return;
    for(const side of [-1,1]) {
      const knots: T.Vector3[]=[];
      for(let i=1;i<path.length;i++) {
        const a=xyz(path[i-1]), b=xyz(path[i]);
        const across=b.clone().sub(a).normalize().cross(v(0,1,0));
        for(let j=i===1?0:1;j<=8;j++) {
          const t=j/8;
          const knot=a.clone().lerp(b,t).addScaledVector(across,side*.43*Math.sin(TAU*t));
          knot.y=.8+.4*side*Math.cos(TAU*t)+.54*Math.sin(Math.PI*t);
          knots.push(knot);
        }
      }
      const segments=16*(path.length-1);
      const geometry=new T.TubeGeometry(new T.CatmullRomCurve3(knots),segments,.041,5);
      const material=new T.MeshBasicMaterial({
        color:side<0?honey:teal, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
      });
      const mesh=new T.Mesh(geometry,material);
      this.animate(mesh,.585,0,t=>{
        const end=Math.min(segments,Math.ceil(t*2.42*segments));
        const start=Math.floor(Math.max(0,t*2.42-1.42)*segments);
        geometry.setDrawRange(30*start,30*(end-start));
        material.opacity=Math.min(1,2.3*(1-t));
      },()=>{geometry.dispose();material.dispose();});
    }
  }

  private slash(e:GameEvent, color:number, spear=false) {
    if(!e.from) return;
    const mat=new T.MeshBasicMaterial({ color, transparent:true,depthWrite:false,
      side:T.DoubleSide,blending:T.AdditiveBlending });
    const mesh=new T.Mesh(spear?this.orb:this.arc,mat);
    const origin=xyz(e.from,.91), target=xyz(e,.91);
    const heading = angle({x:e.x-e.from.x,y:e.y-e.from.y});
    const length=origin.distanceTo(target);
    this.animate(mesh,.238,e.actor===0?.045:.094,u=>{
      mat.opacity=Math.sin(Math.PI*u);
      if(spear) {
        mesh.position.lerpVectors(origin,target,.26+u*.69);
        mesh.rotation.set(flat,heading,0,'YXZ');
        mesh.scale.set(.128,Math.max(1.5,length*.82),.128);
      } else {
        mesh.position.lerpVectors(origin,target,.16+.164*u);
        mesh.rotation.y=heading-.9+u*1.68;
        mesh.scale.setScalar(.83+.38*u);
      }
    },()=>mat.dispose());
  }

  sync(state:GameState,events:GameEvent[]) {
    this.indicators.clear();
    this.trail.clear();
    const p=state.player;
    const charged=p.charge >= MAX_CHARGE;
    this.trailMat.color.setHex(charged?honey:teal);
    this.trailMat.opacity=charged?.94:.6;

    this.danger.visible=false;
    const marked = new Set<number>();
    for(const enemy of state.enemies) {
      if (!state.map.visible[enemy.y][enemy.x]) continue;
      for(const point of enemy.warning) {
        const cell=point.y*state.map.width+point.x;
        if(marked.has(cell)) continue;
        marked.add(cell);
        if(point.x===p.x && point.y===p.y) {
          this.danger.visible=true;
          this.danger.position.copy(xyz(p,2.38));
          this.danger.position.x+=.69;
        }
        const icon=new T.Mesh(this.cell,this.warning);
        icon.position.copy(xyz(point,.032));
        this.indicators.add(icon);
      }
    }
    for(let i=0;i<p.trail.length;i++) {
      const a=p.trail[i], b=p.trail[i+1]??p;
      const start=xyz(a,.049), end=xyz(b,.049);
      const ring=new T.Mesh(this.circle,this.trailMat);
      ring.position.copy(start);
      ring.scale.setScalar(.18 + i*.036);
      this.trail.add(ring);
      const length=start.distanceTo(end);
      if(length<.01 || length>3) continue;
      const line=new T.Mesh(this.line,this.trailMat);
      line.position.copy(start).lerp(end,.5);
      line.rotation.y=angle({x:b.x-a.x,y:b.y-a.y});
      line.scale.set(.045,.016,length);
      this.trail.add(line);
    }
    if(charged && this.notified < MAX_CHARGE && this.notified>=0) this.pulse(p,honey,.045,1.3,true);
    this.notified=p.charge;
    const tone=[0xb8f9ff,0x60ffc9,0xffc5ef][p.gear.weapon]??0xe9f3ff;
    let received = 0;
    for(const e of events) {
      const hero=e.actor===0;
      const d=hero?.152+received*.105:.121;
      if(e.type==='attack') {
        this.slash(e,hero?tone:red,hero?p.gear.weapon===1:!!e.from && xyz(e).distanceTo(xyz(e.from))>3);
        // A delayed strike hits the previously marked cells even if Mio escaped.
        if(!hero && e.path) for(const point of e.path) {
          this.pulse(point,red,.08,.96,false,.54);
          this.burst(point,0xff913c,7,.082,.69);
        }
      }
      if(e.type==='damage') {
        const caption=String(e.amount??0)+(e.critical?'!':'');
        this.label(e,caption,hero?'#ff8577':e.critical?'#ffda75':'#fff9d8',
          hero?2.12:1.62,d,e.critical,hero?-.52-(received%2)*.42:0);
        this.burst(e,e.blocked?teal:e.critical?honey:hero?red:tone,e.critical?24:11,d);
        if(e.blocked) this.pulse(e,teal,d,1.3,true);
        if(hero) received++;
      }
      if(e.type==='death') {this.pulse(e,0x90cfff,.2,1.66);this.burst(e,0xb4f3ff,24,.16,1.18);}
      if(e.type==='heal') {this.label(p,'+'+e.amount,'#83ffd0',2.13,.032,false,.64);this.pulse(p,0x72fad1,0,1,true);}
      if(e.type==='guard') this.pulse(p,0xb2dbfb,0,1);
      if(e.type==='skill') {
        this.thread(e.path??[]);
        for(const [i,point] of (e.path??[p]).entries()) {
          this.pulse(point, i%2 ? honey : teal, i*.042,1.82,false,.49);
          this.burst(point,honey,12,i*.068);
        }
      }
      if(e.type==='level') {
        this.label(p,'Lv.UP','#ffd681',2.31,.28,true);
        this.pulse(p,honey,.1,1.5,true);
        this.burst(p,honey,28,.08,1.5);
      }
      if(e.type==='pickup' || e.type==='equip') this.burst(p,honey,14,0,.8);
    }
  }

  update(dt:number) {
    this.elapsed+=dt;
    this.warning.opacity=.84+.16*Math.sin(this.elapsed*9.3);
    this.danger.scale.setScalar(.72+.063*Math.sin(this.elapsed*9.3));
    for(let i=this.life.length-1;i>=0;i--) {
      const fx=this.life[i];
      fx.elapsed+=dt;
      if(fx.elapsed>=fx.seconds) {fx.end();this.life.splice(i,1);}
      else if(fx.elapsed>=0) fx.step(fx.elapsed/fx.seconds);
    }
  }

  clear() {
    for (const fx of this.life) fx.end();
    this.life.length=0;
    this.notified=-1;
  }
}
