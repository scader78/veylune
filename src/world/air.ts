import * as T from 'three';
import { Library, random } from './art.ts';

// Dense pinpricks near the water and a few slower petals in the foreground.
// Wrap in world space, so walking does not drag the particles along with Mio.
const vertexShader = `
  uniform vec2 center;
  uniform float clock;
  uniform float height;
  attribute vec3 drift;
  varying float strength;
  varying float phase;
  varying float kind;
  void main() {
    float t=clock*(.36+drift.x*.49);
    kind=drift.y;
    float leaf=step(.83, kind);
    phase=t*1.87+position.z*6.3;
    vec2 wind=vec2(sin(phase*.74),cos(phase*.53));
    vec2 p=position.xz+wind*.51+vec2(.4*t,.14*t);
    vec2 delta=mod((p-center)+13.,26.)-13.;
    float y=mod(position.y + t*mix(.34,-.89,leaf),5.7);
    float alpha=smoothstep(0.,.65,y)*(1.-smoothstep(4.1,5.7,y));
    alpha*=1.-smoothstep(8.1,12.8,length(delta));
    alpha*=smoothstep(.92,2.27,length(delta));
    float sparkle=.51+.49*sin(phase);
    strength=alpha*mix(.19+.73*sparkle*sparkle,.86,leaf);
    vec4 mv=viewMatrix*vec4(delta.x+center.x, y, delta.y+center.y, 1.);
    gl_Position=projectionMatrix*mv;
    float size=height/max(2.,-mv.z);
    gl_PointSize=clamp(size*mix(.18+.27*drift.z,.32,leaf),3.,48.);
  }
`;

const fragmentShader = `
  uniform vec3 glimmer;
  uniform vec3 petal;
  varying float strength;
  varying float phase;
  varying float kind;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=length(p);
    if(r>=1.) discard;
    vec3 color=mix(glimmer,vec3(1.,.71,.32),step(.56,kind));
    float star=1.-smoothstep(.0,.27,abs(p.x)+abs(p.y)*.72);
    float alpha=.43*pow(1.-r,3.)+.9*star;
    if(kind>=.83) {
      float c=cos(phase), s=sin(phase);
      vec2 q=mat2(c,-s,s,c)*p;
      q.x*=1.+abs(cos(phase*1.27))*1.24;
      float edge=length(vec2(q.x*1.35,q.y*.76))+.18*abs(q.x)+.075*abs(q.y);
      alpha=1.-smoothstep(.56,.77,edge);
      color=mix(petal,vec3(1.,.72,.55),.24+.21*q.y);
    }
    gl_FragColor=vec4(color,alpha*strength);
    #include <colorspace_fragment>
  }
`;

export class Air {
  root: T.Points;
  private uniforms = {
    center:{value:new T.Vector2()},
    clock:{value:0},
    height:{value:720},
    glimmer:{value:new T.Color()},
    petal:{value:new T.Color()},
  };

  constructor(lib:Library) {
    const rand=random(0x172907);
    const particles=lib.add(new T.BufferGeometry());
    const count=312;
    const pos=new Float32Array(count*3), drift=new Float32Array(count*3);
    for(let i=0;i<count;i++) {
      pos.set([26*rand(),5.7*rand(),26*rand()],i*3);
      drift.set([rand(),rand(),rand()],i*3);
    }
    particles.setAttribute('position',new T.BufferAttribute(pos,3));
    particles.setAttribute('drift',new T.BufferAttribute(drift,3));
    const material=lib.add(new T.ShaderMaterial({
      vertexShader,fragmentShader,uniforms:this.uniforms,
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    }));
    this.root=new T.Points(particles,material);
    this.root.frustumCulled=false;
  }

  setFloor(floor:number, color:number) {
    this.uniforms.glimmer.value.setHex(color);
    this.uniforms.petal.value.setHex([0xff7333,0xc2ffa1,0x8ab4ff,0xff8bb9,0xff4723][floor-1]);
  }

  update(position:T.Vector3, time:number, height:number, still:boolean) {
    this.uniforms.center.value.set(position.x,position.z);
    this.uniforms.clock.value=still?0:time;
    this.uniforms.height.value=height;
  }
}
