import * as T from 'three';
import { GRID, ground, Library, random } from './art.ts';
import { moonSeal } from './inlay.ts';

type Theme = { water: number; tint: number; light: number; mist: number };

/** Two independent, seamlessly tiling noise fields. Read the blue channel for small sparkles. */
function tideTexture() {
  const size=256;
  const rand = random(0xe0fa29);
  const channel = () => {
    const data=new Float32Array(size*size);
    for(const [period,weight] of [[4,.42],[8,.27],[16,.16],[32,.09],[64,.044],[128,.016]]) {
      const grid=Float32Array.from({length:period*period},rand);
      const lerp=T.MathUtils.lerp;
      for(let y=0;y<size;y++) {
        const v=y*period/size;
        const fy=v%1;
        const y0=Math.floor(v)*period;
        const y1=(y0+period)%grid.length;
        const dy=fy*fy*(3-2*fy);
        for(let x=0;x<size;x++) {
          const u=x*period/size;
          const fx=u%1;
          const x0=Math.floor(u);
          const x1=(x0+1)%period;
          const dx=fx*fx*(3-2*fx);
          data[y*size+x]+=weight*lerp(lerp(grid[y0+x0],grid[y0+x1],dx),lerp(grid[y1+x0],grid[y1+x1],dx),dy);
        }
      }
    }
    return data;
  };
  const a=channel(), b=channel();
  const bytes=new Uint8ClampedArray(size*size*4);
  for(let i=0;i<size*size;i++) {
    bytes[i*4]=128+370*(a[i]-.5);
    bytes[i*4+1]=128+370*(b[i]-.5);
    bytes[i*4+2]=rand()*255;
    bytes[i*4+3]=255;
  }
  const texture=new T.DataTexture(new Uint8Array(bytes.buffer),size,size);
  texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipMapLinearFilter;
  texture.magFilter=T.LinearFilter;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

const waveFunctions = `
  uniform sampler2D tide;
  uniform sampler2D lanternMap;
  uniform float clock;
  uniform vec2 center;
  uniform vec2 lanternOrigin;
  uniform vec3 spiritColor;
  vec3 ripple(vec2 pos) {
    float t=clock*.061;
    vec2 xz=pos*vec2(.029,.183);
    vec2 large=texture2D(tide,pos*.037+vec2(t*.21,-t*.15)).rg-.5;
    vec2 first = texture2D(tide, xz+vec2(t*.26,t*.38)+large*.11).rg;
    vec2 second = texture2D(tide,xz*1.94+vec2(-.61*t,t*.74)+first*.08).rg;
    vec2 small = texture2D(tide,xz*4.1+vec2(.22*t,-1.61*t)+second*.04).rg;
    return vec3((.57*first+.29*second+.14*small)-.5, large.r);
  }
  vec3 lampGlow(vec2 pos) {
    vec2 uv=(pos-lanternOrigin)/64.+.5;
    return texture2D(lanternMap,uv).rgb;
  }
`;

const waterFragment = `
  uniform vec3 waterColor;
  uniform vec3 mistColor;
  varying vec2 surfacePos;
  ${waveFunctions}
  void main(){
    vec2 p=surfacePos;
    vec2 delta=p-center;
    vec3 wave=ripple(p);
    vec2 refractPos=p+wave.xy*vec2(1.18,1.9);
    vec3 lights=lampGlow(refractPos);
    float glint=wave.x+.47*wave.y;
    float crest=smoothstep(.11,.36,glint);
    float sparkle=pow(max(0.,1.-abs(glint-.25)*4.),5.);
    float moon=1.-smoothstep(.28,8.,abs(delta.x+3.6*wave.z));
    vec3 color=waterColor*(.53+wave.z*.77+wave.y*.65);
    color+=spiritColor*(.038+.031*sin(delta.y*1.1+clock*.22)+.079*wave.z)*(.5+wave.x);
    color+=spiritColor*moon*(.052+crest*.38+sparkle*.32);
    color+=mix(spiritColor,vec3(.58,.89,1.),.37)*crest*(.059+wave.z*.08);
    color+=vec3(.9,.87,.78)*sparkle*(.11+.21*moon);
    float banks=1.0-smoothstep(.06,.7,lights.g);
    color=mix(color*.32,color,banks);
    color+=spiritColor*smoothstep(.12,.65,lights.g)*(1.-smoothstep(.65,1.,lights.g))*(.073+sparkle*.5);
    // Stretched warm reflections extend towards the viewer, broken by moving wavelets.
    float reflection=lampGlow(vec2(p.x+wave.y*1.35,p.y-1.68-wave.z*.3)).b;
    color+=vec3(1.,.39,.095)*(lights.r*.45 + reflection*(.15+crest*1.55+sparkle*.94));
    float haze=smoothstep(5.5,21.,length(delta*vec2(.78,1.)));
    color=mix(color,mistColor,haze*.96);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const floorShading = `
  vec2 pos=vWetWorld.xz;
  vec3 foam=ripple(pos);
  vec3 watercolor=lampGlow(pos);
  float upward=smoothstep(.44,.71,normal.y*.25+normal.z*.75);
  float pools=smoothstep(-.055,.19,foam.z);
  float wet=smoothstep(.03,.33,foam.x+foam.y*.47);
  float falloff=1.-smoothstep(3.45,13.,length(pos-center));
  float overhead=texture2D(tide,pos*.034+vec2(clock*.003,-clock*.001)).g;
  vec3 seal=texture2D(mirrorSeal, vMirrorUV).rgb;
  float exposed=smoothstep(.1,.74,texture2D(tide,pos*.19).r*.36+overhead*.43+.30);
  float carving=exposed*upward*(.38+.54*falloff);
  outgoingLight *= (.43+.29*falloff+.4*overhead)*(1.-.48*watercolor.g);
  outgoingLight *= 1.-.48*(seal.b+.55*seal.g)*carving;
  outgoingLight += vec3(.64,.39,.128)*seal.r*carving*(.36+wet);
  outgoingLight += spiritColor*seal.g*carving*.088;
  outgoingLight += spiritColor*(.041+wet*.095)*pools*upward*falloff;
  outgoingLight += vec3(1.,.385,.105)*watercolor.r*(.38+wet*.55)*(.52+falloff*.45);
`;

/**
 * One small, player-relative atlas replaces dozens of warm point lights.
 * R stores warm falloff, G the shoreline, B the light reflected in water.
 */
export class Tide {
  root: T.Mesh;
  private atlas = document.createElement('canvas');
  private map: T.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private uniforms;

  constructor(lib: Library) {
    this.atlas.width=this.atlas.height=512;
    this.map=lib.add(new T.CanvasTexture(this.atlas));
    this.map.flipY=false;
    this.map.generateMipmaps=false;
    this.map.minFilter=T.LinearFilter;
    this.ctx=this.atlas.getContext('2d',{alpha:false})!;
    this.uniforms={
      lanternMap:{value:this.map},
      tide:{value:lib.add(tideTexture())},
      mirrorSeal:{value:lib.add(moonSeal())},
      center:{value:new T.Vector2()},
      lanternOrigin:{value:new T.Vector2()},
      clock:{value:0},
      spiritColor:{value:new T.Color()},
      mistColor:{value:new T.Color()},
      waterColor:{value:new T.Color()},
    };
    const water=lib.add(new T.ShaderMaterial({
      uniforms:this.uniforms,
      vertexShader:`
        varying vec2 surfacePos;
        void main(){
          surfacePos=(modelMatrix*vec4(position,1.)).xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:waterFragment,
    }));
    this.root=new T.Mesh(lib.add(ground(150)),water);
    this.root.position.y=-.46;
    this.root.renderOrder=1;
  }

  prepareStones(material:T.MeshStandardMaterial) {
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms,this.uniforms);
      const shared='varying vec3 vWetWorld; varying vec2 vMirrorUV;\n';
      shader.vertexShader='attribute vec3 sealTransform;\n'+shared+shader.vertexShader
        .replace('#include <project_vertex>',`
          #include <project_vertex>
          vWetWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
          vMirrorUV=(vWetWorld.xz-sealTransform.xy)*sealTransform.z+.5;
        `);
      shader.fragmentShader='uniform sampler2D mirrorSeal;\n'+shared+waveFunctions+shader.fragmentShader
        .replace('#include <opaque_fragment>',floorShading+'\n#include <opaque_fragment>');
    };
  }

  begin(px:number,py:number,theme:Theme) {
    const u=this.uniforms;
    u.waterColor.value.setHex(theme.water);
    u.spiritColor.value.setHex(theme.light);
    u.mistColor.value.setHex(theme.mist);
    u.lanternOrigin.value.set(px*GRID,py*GRID);
    this.root.position.set(px*GRID,-.46,py*GRID);
    const ctx=this.ctx;
    ctx.resetTransform();
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle='#000';
    ctx.fillRect(0,0,this.atlas.width,this.atlas.height);
    ctx.globalCompositeOperation='lighter';
    ctx.setTransform(8,0,0,8,256-px*GRID*8,256-py*GRID*8);
  }

  bank(x:number,z:number,width:number,height:number) {
    if(width<.1 || height<.1) return;
    this.ctx.save();
    this.ctx.translate(x,z);
    this.ctx.scale(width,height);
    this.brush('#00fc00','#006d00','#000000');
    this.ctx.restore();
  }
  lamp(x:number,z:number,value:number) {
    const ctx=this.ctx;
    ctx.save();
    ctx.translate(x,z);
    ctx.globalAlpha=Math.min(1,value);
    ctx.scale(4.7,4.7);
    this.brush('#ff0000','#530000','#000000');
    ctx.scale(.203,.66);
    this.brush('#0000ff','#000068','#000000');
    ctx.restore();
  }
  private brush(center:string,stop:string,edge:string) {
    const g=this.ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,center);
    g.addColorStop(.45,stop);
    g.addColorStop(1,edge);
    this.ctx.fillStyle=g;
    this.ctx.fillRect(-1,-1,2,2);
  }
  finish() { this.map.needsUpdate=true; }

  update(time:number,target:T.Vector3) {
    this.uniforms.clock.value=time;
    this.uniforms.center.value.set(target.x,target.z);
  }
}
