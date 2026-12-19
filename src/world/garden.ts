import * as T from 'three';
import { Sculpture, TAU, random, type Triple } from './art.ts';

// Five-pointed maple leaf folded along its stem. Upward normals keep small leaves readable.
function maple() {
  const pos=[0,.092,0], indices:number[]=[];
  for(let i=0;i<10;i++){
    const a=(i-5)*Math.PI/5;
    const r=i%2===0?.39:1;
    pos.push(Math.sin(a)*r,(i%3)*.071,Math.cos(a)*r);
    indices.push(0,i+1,1+((i+1)%10));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const leaf=maple();
const petals=[0xff682f,0xf23b2a,0xff9a4b,0xffcb70,0xff6a44,0xa92633];
const blossom=[0xff8bb8,0xffb2c9,0xffe3dc,0xffd3e0,0xef95ab,0xf97598];

/** Painted in small clumps so that the stone between the trees remains visible. */
export function litter(seed:number) {
  const rand=random(seed*381+413);
  const s=new Sculpture();
  for(let i=0;i<24;i++){
    const x=(rand()-.5)*1.85, z=rand()**2*1.73-.87;
    const scale=.024+rand()**2*.09;
    const y=.006+.01*rand();
    const a=rand()*TAU;
    s.add(leaf,0x211c37,[x+.024,y-.004,z+.022],[scale,.01,scale],[0,a,0]);
    s.add(leaf,[0xaaaaaa,0xe0e0e0,0xfdfdfd,0x646464][i%4],[x,y,z],[scale,.028,scale],[0,a,0]);
  }
  return s;
}

export function moss(seed:number) {
  const rand=random(seed*915+1734);
  const s=new Sculpture();
  for(let i=0;i<4;i++){
    const x=.92*rand()*2-1,z=-.6+rand()*.23;
    s.gem(0x205753,[x,0,z],[.27+rand()*.25,.048,.119+rand()*.13],[0,rand()*.8,0]);
    for(let j=0;j<4;j++){
      const a=rand()*TAU, r=.21*rand();
      s.gem([0x5e9b74,0x42996f,0x367552,0x289477][j],
        [x+r*Math.cos(a),.062,z+r*Math.sin(a)],[.045,.048+rand()*.119,.033],[rand()*.8,a,(rand()-.5)*1.35]);
    }
  }
  return s;
}

export function lotus(seed:number) {
  const s=new Sculpture(), petals=new Sculpture();
  const rand=random(seed*816+487);
  for(let i=0;i<7;i++){
    const a=i*2.4, radius=i===0?0:.21+i*.128;
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
    const size=.24+rand()*.187;
    const y=.017+rand()*.04;
    s.tube([0x3c9983,0x4fbe95,0x2a9068,0x41a095][i%4],[x,y,z],size,size*.85,.036,10);
    s.gem(0x284f56,[x,y+.017,z],[size,.014,size*.062],[0,a,0]);
  }
  for(let j=0;j<2;j++) {
    const r=j===0 ? .109 : .207;
    for(let i=0;i<7;i++){
      const a=i*TAU/7+j*.42;
      const x=Math.sin(a),z=Math.cos(a);
      petals.beam(j===0?0xffefed:0xff8cad,[x*.025,.085,z*.025],[r*x*1.47,.458-j*.163,r*z*1.47],.083,.011,5);
      petals.gem(j===0?0xffcbdf:0xf570a0,[r*x,.269-j*.09,r*z],[.091,.109,.084]);
    }
  }
  petals.gem(0xffde65,[0,.37,0],[.092,.112,.092]);
  return { pads:s,petals };
}

/** The tree grows away from the board (+Z points into the room). */
export function mapleTree(seed:number, flower=false) {
  const rand=random(seed*1127+7022);
  const wood=new Sculpture(), crown=new Sculpture();
  const bark=0x583744;
  const colors=flower?blossom:petals;
  const branch=(points:Triple[],base:number,end:number)=>{
    for(let i=1;i<points.length;i++){
      const thickness=(j:number)=>T.MathUtils.lerp(base,end,j/(points.length-1));
      wood.beam(i%2===0?bark:0x432d3c,points[i-1],points[i],thickness(i-1),thickness(i),6);
    }
  };
  for(let i=0;i<7;i++) {
    const x=Math.sin(i*.87),z=Math.cos(i*.87);
    branch([[x*.04,.54,z*.04],[x*.41,.23,z*.41],[x*.94,-.15,z*.94]],.189,.06);
  }
  branch([[0,-.31,0],[.12,.68,.014],[-.19,1.14,-.1],[-.35,1.84,-.27],[.04,2.42,-.42],[.18,2.96,-.49]],.362,.09);
  const clusters:Triple[]=[
    [-1.18,1.73,.04],[-1.72,2.29,-.56],[-1.05,2.74,-.88],
    [1.09,1.89,-.02],[1.69,2.16,-.69],[.88,2.75,-.83],
    [.37,2.16,.53],[-.39,2.62,.48],[-.52,3.16,-.43],[.41,3.38,-.66],
  ];
  for(let j=0;j<clusters.length;j++){
    const [x,y,z]=clusters[j];
    const base:Triple=j<6?[-.22,1.24,-.14]:[-.19,1.93,-.29];
    branch([base,[x*.65,y-.47,z+.13],[x,y-.12,z]],.117,.037);
    const width=.67+rand()*.322;
    // Layered clusters of flat maple leaves form an irregular umbrella canopy.
    crown.gem(flower?0xb54273:0x852135,[x,y-.02,z],[width,.219,width*.741],[0,rand(),(rand()-.5)*.23]);
    for(let k=0;k<41;k++){
      const a=k*2.39996323;
      const t=Math.sqrt(rand());
      const r=width*t;
      const h=.345-r*.26+rand()*.17;
      const point:Triple=[x+Math.cos(a)*r,y+h-.09,z+Math.sin(a)*r*.782];
      const scale=.105+.162*rand();
      const color=colors[Math.floor(rand()*colors.length)];
      crown.add(leaf,color,point,[scale,.186,scale],[(rand()-.5)*1.7,rand()*TAU,(rand()-.5)*1.17]);
    }
  }
  return { wood,crown };
}
