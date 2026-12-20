import * as T from 'three';
import type { EnemyKind, Loot } from '../game/types.ts';
import { flat, Library, Sculpture, TAU } from './art.ts';

export const enemyHeight: Record<EnemyKind, number> = { slime:1.66, wisp:1.9, crab:1.35, fox:1.48, boss:3.25 };
const ivory = 0xffebc4, navy = 0x16213d, gold = 0xe8b665, scarlet = 0xc53228;
const glow: Record<EnemyKind,number> = { slime:0x80f9ff,wisp:0xff8b3d,crab:0xff5315,fox:0xc28dff,boss:0xf18cff };

function jelly(s: Sculpture, light: Sculpture) {
  s.egg(0x514993,[0,.96,0],[.48,.46,.48],undefined,true)
    .egg(0x2295bc,[0,1.15,0],[.55,.44,.55],undefined,true)
    .egg(0x77dfeb,[0,1.28,0],[.45,.33,.45],undefined,true)
    .tube(0x2b7daf,[0,.99,0],.51,.66,.22,18);
  light.ring(0x85fcff,[0,.89,0],.62,.044,[flat,0,0])
    .gem(0xffea92,[0,1.56,.07],[.1,.25,.1]);
  for (let i=0;i<12;i++) {
    const t=i*TAU/12,x=Math.cos(t),z=Math.sin(t);
    light.egg(0x96e9fc,[x*.56,.89,z*.56],[.104,.119,.104]);
    s.curve(i%2 ? 0x477ccb : 0x5555bc,[[x*.32,.88,z*.32],[x*.45,.64,z*.5],
      [x*.3,.44,z*.3],[x*.48,.21+.105*(i%3),z*.48]],.037,7);
    light.egg(0x94ecff,[x*.48,.21+.105*(i%3),z*.48],[.04,.067,.04]);
  }
  for (const i of [-1,1]) {
    s.egg(navy,[i*.156,.751,.389],[.095,.119,.065]);
    light.egg(0xffe196,[i*.156,.764,.442],[.053,.081,.027]);
    s.egg(0xd0f5f8,[i*.118,1.34,.402],[.053,.12,.027],[.18,0,-.5*i]);
  }
}

function mask(s: Sculpture, light: Sculpture) {
  s.egg(0x612743,[0,.95,-.065],[.47,.55,.37])
    .egg(ivory,[0,1.04,.12],[.473,.48,.225],undefined,true)
    .tube(ivory,[0,.745,.21],.354,.16,.43,7,[-.33,0,0])
    .gem(navy,[0,.697,.405],[.082,.054,.052])
    .gem(scarlet,[0,1.297,.324],[.055,.168,.027]);
  light.ring(0xff9936,[0,1.06,-.1],.645,.028)
    .gem(0xff8b2d,[0,.31,0],[.15,.32,.15]);
  for (const i of [-1,1]) {
    s.beam(ivory,[i*.294,1.31,.057],[i*.49,1.78,-.066],.236,.008,7)
      .beam(scarlet,[i*.315,1.361,.227],[i*.448,1.652,.048],.13,.002,5)
      .egg(navy,[i*.217,1.026,.317],[.172,.073,.029],[.1,i*.166,i*.402])
      .beam(scarlet,[i*.263,.88,.328],[i*.418,.944,.227],.043,.011)
      .egg(gold,[i*.49,.915,.042],[.068,.08,.063])
      .beam(scarlet,[i*.49,.84,.042],[i*.626,.454,.016],.032,.072);
    light.egg(0xff6e19,[i*.195,1.021,.348],[.097,.026,.021],[0,0,i*.4])
      .gem(0xff9740,[i*.693,1.11,-.084],[.089,.221,.118],[0,0,i*.2]);
  }
}

function crab(s: Sculpture, light: Sculpture) {
  s.egg(0x672632,[0,.53,0],[.66,.419,.612])
    .tube(0xb33b24,[0,.692,0],.408,.689,.412,8)
    .tube(navy,[0,.877,0],.535,.678,.164,8)
    .tube(scarlet,[0,1,0],.22,.48,.17,8)
    .ring(gold,[0,.963,0],.426,.027,[flat,0,0])
    .gem(gold,[0,1.05,.42],[.089,.282,.089]);
  for(const i of [-1,1]) {
    for(let j=0;j<3;j++) {
      const z = (j-1)*.415;
      s.beam(0x98292b,[i*.32,.462,z*.84],[i*.8,.479,z],.12,.091)
        .beam(0xcb5034,[i*.8,.479,z],[i*.924,.075,z*1.27],.119,.025);
    }
    s.beam(gold,[i*.04,.96,.478],[i*.426,1.255,.343],.061,.01)
      .beam(scarlet,[i*.39,.41,.355],[i*.76,.72,.67],.11,.12)
      .egg(0xda3b25,[i*.711,.751,.68],[.261,.261,.22])
      .beam(0xf06a38,[i*.81,.85,.7],[i*.66,1.239,.849],.176,.017)
      .beam(0xa41b12,[i*.63,.87,.68],[i*.482,1.12,.82],.14,.019)
      .egg(navy,[i*.197,.649,.539],[.192,.122,.068],[0,0,i*.22]);
    light.egg(0xffbe4a,[i*.209,.65,.604],[.093,.04,.021],[0,0,i*.22]);
  }
}

function fox(s: Sculpture, light: Sculpture) {
  s.egg(0x413364,[0,.596,-.123],[.4,.353,.696])
    .egg(0x7250a9,[0,.958,.42],[.44,.377,.379])
    .egg(0xe8d4fc,[0,.728,.402],[.41,.268,.367])
    .egg(ivory,[0,.87,.7],[.226,.141,.196])
    .gem(navy,[0,.932,.881],[.098,.063,.065])
    .ring(scarlet,[0,.664,.24],.331,.045,[flat,0,0]);
  for (const i of [-1,1]) {
    for(const j of [-1,1]) {
      s.beam(0x493767,[i*.205,.537,j*.365],[i*.268,.099,j*.439],.136,.072)
        .egg(0xb0a1df,[i*.269,.106,j*.439+.057],[.105,.085,.182]);
    }
    s.beam(0x7b5bad,[i*.264,1.13,.396],[i*.473,1.608,.343],.206,.001)
      .beam(0xeb9edd,[i*.29,1.172,.526],[i*.428,1.491,.419],.125,.004)
      .egg(navy,[i*.206,1.009,.715],[.133,.061,.037],[0,i*.348,i*.347])
      .beam(0xe4d5ed,[i*.267,.881,.574],[i*.604,.859,.34],.192,.006);
    light.egg(0xffbd66,[i*.203,1.021,.743],[.063,.034,.013],[0,i*.348,i*.347]);
  }
  for(let j=-1;j<=1;j++) {
    const x=j*.486;
    s.beam(0x594586,[0,.67,-.56],[x,.84,-.9],.135,.241)
      .beam(0x9070bc,[x,.84,-.9],[x*1.23,1.159,-1.01],.237,.173)
      .beam(0xf7dcff,[x*1.23,1.159,-1.01],[x*.963,1.52-.132*Math.abs(j),-.804],.177,.007);
    light.gem(0xd69aff,[x*.963,1.57-.132*Math.abs(j),-.804],[.048,.108,.048]);
  }
}

function stag(s: Sculpture, light: Sculpture) {
  s.egg(0x302452,[0,1.149,-.12],[.57,.543,.989],undefined,true)
    .beam(0x513361,[0,1.25,.438],[0,2.047,.802],.492,.296,11)
    .egg(0x44345c,[0,2.14,.827],[.414,.459,.516],undefined,true)
    .egg(ivory,[0,1.956,1.194],[.291,.274,.317])
    .egg(navy,[0,1.965,1.482],[.159,.109,.077])
    .gem(gold,[0,2.335,1.212],[.146,.422,.089])
    .tube(gold,[0,1.725,.641],.367,.4,.125,11,[.344,0,0]);
  light.ring(0xffb354,[0,2.07,-.31],1.25,.036)
    .ring(0xce6296,[0,2.07,-.31],1.16,.017)
    .gem(0xff467c,[0,2.382,1.278],[.075,.156,.07]);
  for(let i=0;i<18;i++){
    const a=i*TAU/18;
    s.gem(gold,[Math.cos(a)*1.256,2.07+Math.sin(a)*1.256,-.31],[.066,.15,.069],[0,0,a+flat]);
  }
  for(const i of [-1,1]) {
    for(const j of [-1,1]) {
      s.beam(0x3e2d53,[i*.32,1,j*.597],[i*.414,.57,j*.755],.2,.096)
        .beam(0x74547e,[i*.414,.57,j*.755],[i*.392,.151,j*.779],.105,.08)
        .tube(gold,[i*.392,.103,j*.815],.079,.149,.187,6);
    }
    s.beam(0x633654,[i*.292,2.262,.763],[i*.819,2.389,.512],.161,.004)
      .egg(navy,[i*.218,2.187,1.203],[.179,.099,.044],[0,i*.456,i*.323])
      .beam(gold,[i*.187,2.335,.769],[i*.682,2.748,.674],.113,.08)
      .beam(gold,[i*.682,2.748,.674],[i*1.044,3.105,.583],.083,.055)
      .beam(ivory,[i*1.044,3.105,.583],[i*1.144,3.56,.313],.064,.003)
      .beam(gold,[i*.718,2.79,.633],[i*.623,3.346,.53],.081,.012)
      .beam(gold,[i*.91,3,.618],[i*1.411,3.141,.398],.064,.003)
      .beam(0x934775,[i*.273,1.545,.527],[i*.847,.92,-.721],.172,.02);
    light.egg(0xff5e9f,[i*.207,2.182,1.235],[.112,.052,.071],[0,i*.456,i*.323])
      .gem(0xee90fc,[i*1.13,3.56,.313],[.059,.136,.067]);
    for(let j=0;j<6;j++) {
      s.beam(0xbeb3e7,[i*.268,1.85-j*.146,.65-j*.12],[i*.637,1.549-j*.182,.36-j*.132],.159,.022);
    }
  }
}

const sculptors = {slime:jelly, wisp:mask, crab, fox, boss:stag};

function creature(lib: Library, kind: EnemyKind) {
  const result = new T.Group();
  const s = new Sculpture(), light = new Sculpture();
  sculptors[kind](s, light);
  result.add(lib.piece(s),lib.piece(light,lib.bright));
  const size = kind === 'boss' ? 4.2:2;
  result.add(lib.glow(glow[kind],size,[0,enemyHeight[kind]*.54,-.29],.39));
  return result;
}

function treasure(lib: Library, key: string) {
  const s = new Sculpture(), accents = new Sculpture();
  let tint = 0xffb969;
  if (key === 'potion' || key === 'dew') {
    tint = key === 'potion' ? 0xff627d : 0x36eafa;
    s.egg(tint,[0,.312,0],[.256,.268,.242],undefined,true)
      .tube(ivory,[0,.543,0],.113,.156,.188)
      .tube(gold,[0,.627,0],.143,.14,.065)
      .tube(0x8b4c31,[0,.706,0],.08,.069,.09)
      .ring(gold,[0,.306,0],.244,.022,[flat,0,0]);
    accents.gem(0xffedcf,[0,.331,.253],[.061,.119,.032])
      .egg(ivory,[-.103,.446,.162],[.041,.074,.03],[0,-.165,-.423]);
  } else if (key === 'seal') {
    tint = 0xf4b3ff;
    s.box(ivory,[0,.416,0],[.347,.692,.086],[0,0,-.132])
      .box(scarlet,[.029,.614,.05],[.285,.084,.025],[0,0,-.132])
      .gem(0x733a89,[-.022,.357,.051],[.111,.169,.012],[0,0,-.132]);
    accents.gem(0xffdf94,[-.015,.361,.076],[.045,.076,.016]);
  } else {
    const rare = key.endsWith('2');
    tint = rare ? 0xe498ff : 0xffc34d;
    s.box(0x462333,[0,.253,0],[.897,.428,.642])
      .tube(0x8c3828,[0,.468,0],.317,.317,.9,10,[0,0,flat])
      .box(0x8b4535,[0,.26,0],[.88,.37,.665]);
    for(const i of [-1,1]) {
      s.box(gold,[i*.322,.27,0],[.082,.49,.69])
        .tube(gold,[i*.322,.47,0],.334,.334,.069,10,[0,0,flat]);
    }
    s.box(gold,[0,.428,.334],[.901,.058,.038])
      .box(gold,[0,.405,.371],[.18,.195,.08]);
    accents.gem(tint,[0,.415,.438],[.066,.09,.03])
      .box(tint,[0,.49,.332],[.87,.028,.024]);
  }
  const root = new T.Group();
  root.add(lib.piece(s),lib.piece(accents,lib.bright),lib.glow(tint,1.86,[0,.42,0],.56));
  return root;
}

export class Figures {
  private cache = new Map<string,T.Group>();
  private lib: Library;
  constructor(lib: Library) { this.lib = lib; }
  get(spec: EnemyKind | Loot) {
    const key = typeof spec === 'string' ? spec : spec.kind === 'item' ? spec.item : 'gear' + spec.index;
    let model = this.cache.get(key);
    if (!model) {
      model = typeof spec === 'string' ? creature(this.lib, spec) : treasure(this.lib,key);
      model.name = key;
      this.cache.set(key,model);
    }
    return model.clone();
  }
}
