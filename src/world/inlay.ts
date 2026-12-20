import * as T from 'three';
import { TAU, paint } from './art.ts';

/** The three channels store different materials, so the seal can be lit with the surrounding floor. */
export function moonSeal() {
  const tex=paint(1024,(g,n)=>{
    g.fillStyle='#000';
    g.fillRect(0,0,n,n);
    g.translate(n/2,n/2);
    const gold='#ff0000', muted='#860000', dark='#0000f4', jade='#00ba00';
    const ring=(radius:number, color:string, width:number, angle=TAU) => {
      g.strokeStyle=color;
      g.lineWidth=width;
      g.beginPath();
      g.arc(0,0,radius,0,angle);
      g.stroke();
    };
    const repeat=(count:number,fn:(i:number)=>void) => {
      g.save();
      for(let i=0;i<count;i++){
        g.save();fn(i);g.restore();
        g.rotate(TAU/count);
      }
      g.restore();
    };
    const diamond=(x:number,y:number,width:number,height:number,color:string) => {
      g.fillStyle=color;
      g.beginPath();
      g.moveTo(x-width,y);g.lineTo(x,y-height);g.lineTo(x+width,y);
      g.lineTo(x,y+height);g.closePath();g.fill();
    };
    ring(414,dark,115);
    ring(455,gold,5);
    ring(463,muted,3);
    ring(439,jade,3);
    ring(409,muted,3);
    ring(371,gold,5);
    ring(360,jade,5);
    repeat(96,i=>{
      g.strokeStyle=i%2===0 ? '#da0000' : '#700000';
      g.lineWidth=i%2===0?4:3;
      g.beginPath();
      g.moveTo(0,-413);g.lineTo(i%2===0?-4:-2,i%2===0?-435:-427);g.stroke();
      if(i%3===0)diamond(0,-390,6,10,jade);
    });
    repeat(12,i=>{
      // Alternating long and short lotus petals with a finely engraved inner vein.
      g.beginPath();
      g.moveTo(0,-118);
      g.bezierCurveTo(-59,-170,-64,-257,0,i%3===0?-345:-316);
      g.bezierCurveTo(64,-257,59,-170,0,-118);
      g.closePath();
      g.fillStyle='#00009c';g.fill();
      g.strokeStyle=i%3===0?gold:muted;g.lineWidth=i%3===0?6:4;g.stroke();
      g.scale(.68,.83);
      g.strokeStyle='#008600';g.lineWidth=4;g.stroke();
      diamond(0,-272,7,27,muted);
      g.scale(1/.68,1/.83);
      g.rotate(Math.PI/12);
      g.beginPath();
      g.moveTo(0,-202);g.quadraticCurveTo(-42,-270,0,-341);
      g.quadraticCurveTo(42,-270,0,-202);
      g.strokeStyle='#008800';g.lineWidth=4;g.stroke();
      diamond(0,-320,8,11,gold);
      diamond(0,-274,6,18,jade);
    });
    repeat(4,()=>{
      diamond(0,-427,59,75,dark);
      diamond(0,-427,48,68,gold);
      diamond(0,-427,42,61,dark);
      diamond(0,-427,27,41,muted);
      diamond(0,-427,22,33,dark);
      diamond(0,-427,10,22,jade);
      g.rotate(TAU/8);
      diamond(0,-455,23,37,dark);
      diamond(0,-455,18,31,gold);
      diamond(0,-455,12,24,dark);
    });
    // Moon reflected in the center of a bronze mirror.
    ring(131,dark,43);
    ring(138,jade,4);
    ring(123,gold,8);
    g.save();
    g.rotate(-.58);
    g.beginPath();
    g.arc(0,0,89,0,TAU);
    g.clip();
    g.fillStyle=muted;
    g.fillRect(-94,-94,188,188);
    g.fillStyle=dark;
    g.beginPath();g.arc(28,-22,80,0,TAU);g.fill();
    diamond(35,-22,13,30,jade);
    g.restore();
  });
  tex.colorSpace=T.NoColorSpace;
  tex.anisotropy=4;
  return tex;
}
