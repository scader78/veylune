import * as T from 'three';
import { TAU, flat, paint, random, Sculpture } from './art.ts';

/**
 * Aperiodic stone grain, bevel wear and moss. This texture is drawn once.
 * Each slab samples a different orientation and tint of one of four stones.
 */
export function stoneTexture(seed: number) {
  const rand = random(seed * 251 + 42);
  const texture = paint(256, (ctx, n) => {
    const image = ctx.createImageData(n, n);
    const fields = [4, 8, 16, 32, 64].map(k => {
      const a = new Float32Array(k * k);
      for (let i = 0; i < a.length; ++i) a[i] = rand() - .5;
      return (x: number, y: number) => {
        x *= k / n; y *= k / n;
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const x1 = (x0 + 1) % k, y1 = (y0 + 1) % k;
        const fx = x - x0, fy = y - y0;
        return (a[y0*k+x0] * (1-fx) + a[y0*k+x1] * fx) * (1-fy)
          + (a[y1*k+x0] * (1-fx) + a[y1*k+x1] * fx) * fy;
      };
    });
    const pixels = image.data;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const idx = (x + y*n) * 4;
      const f = fields[0](x,y)*.45 + fields[1](x,y)*.28 + fields[2](x,y)*.19
        + fields[3](x,y)*.16 + fields[4](x,y)*.11;
      const edge = Math.min(x, n-1-x, y, n-1-y);
      const spots = fields[1](x,y) + fields[3](x,y)*.58 + rand()*.2;
      const moss = Math.max(0, Math.min(1, (.24 + spots - edge*.016)*3.4));
      const salt = Math.floor(f * 20) * 7;
      const shade = 194 + salt + (rand()-.5)*18 + fields[4](x,y)*22
        - 46 * Math.max(0, 1 - edge / 12) + (edge < 8 ? 19 : 0);
      const verdigris=27*fields[3](x*.82,y*.84);
      pixels[idx] = shade - moss*94 + verdigris*.41;
      pixels[idx + 1] = shade + 3 - moss*7 + verdigris;
      pixels[idx + 2] = shade + 8 - moss*77 - verdigris;
      pixels[idx + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    for (let i = 0; i < 240; ++i) {
      ctx.fillStyle = rand() < .5 ? '#25385726' : '#deebfa39';
      const x = rand()*n, y = rand()*n;
      ctx.fillRect(x, y, 1+rand()*17, .4+rand()*2.6);
    }
    // Chips, quartz inclusions and hairline cracks are painted into the stone.
    for(let i=0;i<1150;i++){
      const x=rand()*n,y=rand()*n;
      const d=Math.min(x,y,n-x,n-y);
      if(d<24) {
        ctx.fillStyle=rand()>.63?'#d7e06688':'#39734266';
        ctx.fillRect(x,y,1+3.4*rand(),.5+2.5*rand());
      } else if (rand()<.4){
        ctx.fillStyle=rand()>.54?'#dadbcc80':'#061a3b65';
        ctx.fillRect(x,y,.9+2.5*rand(),.6+1.5*rand());
      }
    }
    for (let i = 0; i < 27; ++i) {
      ctx.save();
      ctx.translate(n/2,n/2);
      ctx.rotate(Math.floor(rand()*4)*flat);
      ctx.translate(rand()*n-n/2, -n/2);
      ctx.fillStyle = rand() < .5 ? '#34495677' : '#ffffff45';
      ctx.beginPath();
      ctx.moveTo(0,0); ctx.lineTo(6+rand()*14,0);
      ctx.lineTo(rand()*12, 4+rand()*14); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (seed !== 1) {
      ctx.save();
      ctx.translate(n * .35, 0);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 1; i <= 9; ++i) {
        const x=i*5+(rand()-.5)*30, y=i*(seed===0?14:8);
        ctx.lineTo(x,y);
        if(i===4 || i===7){
          const side=i===4?1:-1;
          ctx.lineTo(x+side*7,y+14);
          ctx.lineTo(x+side*29,y+18);
          ctx.lineTo(x+side*49,y+30);
          ctx.moveTo(x,y);
        }
      }
      ctx.strokeStyle = '#0d2337ac'; ctx.lineWidth = 2.1; ctx.stroke();
      ctx.translate(1, -2); ctx.strokeStyle = '#e4d5ae7f'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    }
  });
  texture.anisotropy = 4;
  return texture;
}

/** Broken octagonal corners and a narrow sloped edge catch the moonlight. */
export function slab(seed: number) {
  const rand = random(seed * 653 + 89);
  const pos: number[] = [], uv: number[] = [], colors: number[] = [], idx: number[] = [];
  const corners = [0, 1, 2, 3].map(() => .04 + rand() ** 2 * .105);
  for (const [s, height, light] of [[.991,-.95,.35], [.991,-.07,.5], [.954,0,1]]) {
    const [a,b,c,d] = corners;
    const outline = [[-s+a,-s],[s-b,-s],[s,-s+b],[s,s-c],[s-c,s],[-s+d,s],[-s,s-d],[-s,-s+a]];
    for (const [x,z] of outline) {
      pos.push(x,height,z);
      uv.push(x*.5+.5,height<-.5?.5:z*.5+.5);
      colors.push(light,light,light);
    }
  }
  for (let j = 0; j < 16; ++j) {
    const i = (j&7) === 7 ? j-7 : j+1;
    idx.push(j,j+8,i, i,j+8,i+8);
  }
  for (let i = 1; i < 7; ++i) idx.push(16,17+i,16+i);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  for(let i=16;i<24;i++)geo.getAttribute('normal').setXYZ(i,0,1,0);
  return geo;
}

const bronze = 0xdda85c, clay = 0x874123, lacquer = 0xd23823, ash = 0x334356;
export function curb() {
  const s=new Sculpture().box(0x39485e,[0,.005,-.952],[2,.24,.176])
    .box(0x7a858a,[0,.124,-.952],[1.978,.036,.18])
    .box(bronze,[0,.145,-.917],[1.934,.022,.035]);
  for(const side of [-1,1]){
    s.box(ash,[.861*side,.115,-.944],[.255,.107,.222]);
    s.box(bronze,[.861*side,.176,-.954],[.172,.025,.158]);
  }
  return s;
}

export function balustrade() {
  const s=new Sculpture().box(0x942524,[0,.216,-1.058],[2,.098,.09])
    .box(lacquer,[0,.409,-1.065],[2,.12,.121])
    .box(bronze,[0,.467,-1.066],[2,.012,.122]);
  for(const i of [-1,1]) {
    const x=.79*i;
    s.box(0x182136,[x,.025,-1.061],[.219,.26,.225])
      .box(0x9a2623,[x,.345,-1.061],[.156,.456,.163])
      .box(bronze,[x,.583,-1.061],[.183,.047,.183])
      .tube(0x24314b,[x,.651,-1.061],.045,.108,.112,6)
      .gem(bronze,[x,.72,-1.061],[.046,.071,.046]);
  }
  return s;
}

export function pillar() {
  const stone=new Sculpture()
    .box(ash,[0,-.21,0],[1.65,.72,1.65])
    .box(0x725456,[0,.17,0],[1.53,.15,1.53])
    .tube(0x21203b,[0,.309,0],.687,.84,.18,8)
    .tube(bronze,[0,.39,0],.674,.684,.064,8)
    .tube(0x79182f,[0,.88,0],.51,.64,1.02,8)
    .tube(0x24162c,[0,1.31,0],.667,.52,.21,8)
    .tube(bronze,[0,1.47,0],.742,.65,.173,8)
    .tube(0x2e1f3b,[0,1.58,0],.797,.774,.16,8)
    .tube(0x481633,[0,1.681,0],.677,.744,.107,8)
    .gem(0xffae75,[0,1.814,0],[.286,.334,.286]);
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    const x=Math.sin(a), z=Math.cos(a);
    stone.beam(bronze,[x*.633,.411,z*.633],[x*.511,1.33,z*.511],.036,.027,5)
      .gem(0xb11431,[x*.541,1.79,z*.541],[.17,.29,.118],[.4,a,0]);
  }
  return stone;
}
export function lantern() {
  const body = new Sculpture();
  body.tube(0x25354a,[0,-.34,0],.53,.65,.7,8)
    .box(ash, [0,.05,0],[.92,.2,.92])
    .box(0x5e7882,[0,.2,0],[.73,.12,.73])
    .tube(ash,[0,.42,0],.19,.31,.42,6)
    .tube(0x597782,[0,.65,0],.43,.23,.14,8)
    .box(ash,[0,.77,0],[.85,.14,.85])
    .box(bronze,[0,.845,0],[.7,.04,.7]);
  for (const i of [-1,1]) for (const j of [-1,1]) {
    body.box(0x363443,[i*.3,1.105,j*.3],[.068,.55,.068]);
    body.box(bronze,[i*.3,1.33,j*.3],[.095,.08,.095]);
  }
  for (const i of [-1,1]) {
    body.box(clay,[0,1.09,.31*i],[.6,.038,.03]);
    body.box(clay,[.31*i,1.09,0],[.03,.038,.6]);
    body.box(clay,[0,1.09,.31*i],[.032,.5,.03]);
  }
  body.box(bronze,[0,1.4,0],[.86,.075,.86])
    .box(ash,[0,1.46,0],[.98,.08,.98])
    .tube(0x405566,[0,1.65,0],.15,.72,.33,4,[0,Math.PI/4,0])
    .tube(bronze,[0,1.84,0],.12,.19,.09,8)
    .gem(bronze,[0,1.98,0],[.1,.17,.1]);
  return body;
}

export function smallGate() {
  const s = new Sculpture();
  for (const i of [-1,1]) {
    const x = i*1.17;
    s.box(ash,[x,.15,0],[.54,.4,.57])
      .tube(0x232237,[x,.49,0],.18,.22,.42)
      .tube(bronze,[x,.72,0],.184,.205,.09)
      .tube(lacquer,[x,1.78,0],.135,.175,2.14,12,[0,0,i*.027])
      .tube(bronze,[x,2.67,0],.19,.18,.13)
      .box(lacquer,[x,2.78,0],[.55,.17,.41])
      .box(bronze,[x,2.88,0],[.61,.04,.51]);
    s.curve(0xe2be7d, [[0,1.91,.08],[i*.54,1.94,.08],[x,2.18,.08]],.03);
    for (let j = 1; j < 4; ++j) {
      const y = 1.87 + j*j*.012;
      s.box(0xffe8b0,[i*j*.28,y,.08],[.09,.16,.022],[0,0,-.21])
        .box(0xeeedd8,[i*j*.28+.02,y-.132,.08],[.09,.167,.022],[0,0,.3]);
    }
    s.box(lacquer,[i*1.53,3.02,0],[1.16,.2,.4],[0,0,i*.17]);
    s.box(0x17243a,[i*1.57,3.18,0],[1.27,.16,.57],[0,0,i*.17]);
    s.box(bronze,[i*2.13,3.27,0],[.12,.2,.59],[0,0,i*.17]);
  }
  s.box(lacquer,[0,2.28,0],[3.16,.15,.25])
    .box(lacquer,[0,2.61,0],[.22,.69,.22])
    .box(lacquer,[0,2.94,0],[2.14,.22,.41])
    .box(0x17243a,[0,3.1,0],[2.18,.14,.58])
    .box(bronze,[0,2.59,.17],[.49,.69,.09])
    .box(0x192437,[0,2.59,.23],[.41,.6,.05])
    .ring(0xf7da84,[0,2.59,.27],.13,.024);
  return s;
}

export function plants(seed: number) {
  const rand = random(seed*129 + 386);
  const s = new Sculpture();
  for (let j=0;j<17;++j) {
    const a = rand()*TAU, h=.23+rand()*.55, r=.13+rand()*.48;
    const start: [number,number,number]=[Math.cos(a)*r*.45,0,Math.sin(a)*r*.45];
    const end: [number,number,number]=[Math.cos(a)*r,h,Math.sin(a)*r];
    s.beam([0x1d6260,0x438877,0x286862,0x65b691][j%4],start,end,.072+rand()*.047,.004,4);
    if (j%6===0) s.gem(0x94dfca,end,[.05,.105,.056]);
  }
  return s;
}

export function stoneCrags(seed: number) {
  const rand = random(seed*163 + 19);
  const s = new Sculpture();
  for (let j=0;j<8;++j) {
    const a = rand()*TAU, r=rand()*.71;
    const x = Math.cos(a)*r, z = Math.sin(a)*r, h=.42+rand()*.96;
    const width = .235+rand()*.27;
    s.tube([0x182b42,0x294558,0x305260,0x1c344f][j%4],[x,h/2-.65,z], width*.68,width,h,5,[.03,rand()*TAU,rand()*.29-.15]);
    if(j%4===1) s.egg(0x396158,[x,h-.68,z],[width*.9,.13,width*.92]);
  }
  return s;
}
