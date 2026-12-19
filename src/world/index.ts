import * as T from 'three';
import { createHero } from '../hero/index.ts';
import type { GameState, GameEvent, Point } from '../game/types.ts';
import { Actors } from './actors.ts';
import { GRID, Library, v } from './art.ts';
import { Effects } from './effects.ts';
import { Terrain, palette } from './terrain.ts';

export interface World {
  sync(state: GameState, events: GameEvent[]): void;
  update(dt: number): void;
  resize(): void;
  pick(clientX: number,clientY: number): Point | null;
  setZoom(factor: number): void;
  dispose(): void;
}

/** Render one self-contained board. Game logic advances only when sync is called. */
export async function createWorld(canvas: HTMLCanvasElement): Promise<World> {
  const hero = await createHero();
  let renderer: T.WebGLRenderer;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias:true,alpha:false, powerPreference:'high-performance' });
  } catch(error) {
    hero.dispose();
    throw error;
  }
  const lib = new Library();
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(34,1,.12,90);
  const aim=v(0,0,0);
  const terrain = new Terrain(lib);
  const actors = new Actors(hero,lib);
  const fx = new Effects(lib);
  const light = new T.DirectionalLight(0x8ec8ff,3.3);
  const rim = new T.DirectionalLight(0xffcf9d,1.32);
  const fill = new T.HemisphereLight(0x97b6fc,0x5388ad,.95);
  const pool = new T.PointLight(0x8afaff,12,6.5,2);
  const focus = new T.PointLight(0xffc99f,5.8,4.7,2);
  const fog = new T.Fog(0x071323);
  const sky = new T.Color(0x071323);
  scene.fog=fog;
  scene.background=sky;
  scene.add(terrain.root,actors.root,fx.root,light,light.target,rim,rim.target,fill,pool,focus);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  light.castShadow=true;
  light.shadow.mapSize.set(1024,1024);
  Object.assign(light.shadow.camera, { left:-11,right:11,top:10,bottom:-10,near:.1,far:45 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.bias=-.00045;
  light.shadow.normalBias=.032;
  light.shadow.radius=2;

  let state: GameState | undefined;
  let timer=0, disposed=false, impact=0;
  let zoom=1, targetZoom=1, span=11.85, height=0,width=0;
  const ray = new T.Raycaster();
  const floorPlane = new T.Plane(v(0,1,0),0);
  const ndc = new T.Vector2();
  const hit = new T.Vector3();
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile=window.matchMedia('(pointer: coarse)');

  function resize() {
    if(disposed) return;
    width = Math.max(1,canvas.clientWidth);
    height = Math.max(1,canvas.clientHeight);
    camera.aspect=width/height;
    span=Math.max(10.9,9.34/camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, mobile.matches?1.5:1.85,
      Math.sqrt(2560000/(width*height))));
    renderer.setSize(width,height,false);
  }

  function positionCamera(dt:number) {
    zoom+=(targetZoom-zoom)*(1-Math.exp(-dt*13));
    const size=span/zoom;
    const distance=size/(2*Math.tan(T.MathUtils.degToRad(camera.fov*.5)));
    const pitch=T.MathUtils.degToRad(43);
    const p=actors.avatar.position;
    const sway=impact>0 ? Math.sin(impact*173)*impact*.55:0;
    aim.set(p.x+sway,.79,p.z+size*.039);
    camera.position.copy(aim);
    camera.position.y+=Math.sin(pitch)*distance;
    camera.position.z+=Math.cos(pitch)*distance;
    camera.lookAt(aim);
    camera.updateMatrixWorld();
    fog.near=distance-.82;
    fog.far=distance+Math.max(10.5,size*1.02);
    light.position.set(p.x-8,10,p.z-11);
    light.target.position.copy(p);
    rim.position.set(p.x+6,7,p.z+8);
    rim.target.position.copy(p);
    pool.position.set(p.x+1.4,2.4,p.z-1.9);
    focus.position.set(p.x-.7,2.8,p.z+1.95);
  }

  function sync(next: GameState,events:GameEvent[]) {
    if(disposed)return;
    // A restored game has no movement events. Snap the whole display to its saved
    // position even if the previous view was on the same floor of the same seed.
    const reset = !state || state.floor!==next.floor || state.seed!==next.seed ||
      next.turn<state.turn || (!events.length && (next.turn!==state.turn ||
        next.player.x!==state.player.x || next.player.y!==state.player.y));
    if(reset) {
      fx.clear();
      const theme=palette(next.floor);
      fog.color.setHex(theme.mist);
      sky.setHex(theme.mist);
      pool.color.setHex(theme.light);
    }
    if(reset||!state||state.player.x!==next.player.x||state.player.y!==next.player.y) terrain.sync(next);
    state=next;
    actors.sync(next,events,reset);
    fx.sync(next,events);
    if(events.some(e=>e.type==='damage' && (e.actor===0||e.critical)) &&
      !reduced.matches && document.documentElement.dataset.motion!=='off') impact=.144;
    positionCamera(0);
  }

  function update(seconds: number) {
    if(disposed||!state||!Number.isFinite(seconds)) return;
    const dt=Math.min(.15,Math.max(0,seconds));
    timer+=dt;
    impact=Math.max(0,impact-dt);
    actors.update(dt,timer,camera);
    terrain.update(timer,actors.avatar.position);
    fx.update(dt);
    positionCamera(dt);
    renderer.render(scene,camera);
  }

  function pick(clientX:number,clientY:number): Point|null {
    if(disposed||!state)return null;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return null;
    ndc.set((clientX-rect.left)/rect.width*2-1, 1-(clientY-rect.top)/rect.height*2);
    if(Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)return null;
    ray.setFromCamera(ndc,camera);
    if(!ray.ray.intersectPlane(floorPlane,hit))return null;
    return {x:Math.round(hit.x/GRID),y:Math.round(hit.z/GRID)};
  }

  function dispose() {
    if(disposed) return;
    disposed=true;
    fx.clear();
    terrain.dispose();
    hero.dispose();
    lib.dispose();
    light.shadow.dispose();
    scene.clear();
    renderer.dispose();
    state=undefined;
  }
  resize();
  return { sync,update,resize,pick,dispose,
    setZoom(factor) { if(Number.isFinite(factor)) targetZoom=T.MathUtils.clamp(factor,.68,1.6); } };
}
