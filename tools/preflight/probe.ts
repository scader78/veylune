import { AmbientLight, Box3, Mesh, OrthographicCamera, REVISION, Vector3, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

async function checkGraphics() {
  const { scene } = await new GLTFLoader().loadAsync('./sample.glb');
  const meshes: Mesh[] = [];
  scene.traverse(object => {
    if (object instanceof Mesh) meshes.push(object);
  });
  const size = new Box3().setFromObject(scene).getSize(new Vector3());
  const material = meshes[0]?.material;
  if (!material || Array.isArray(material) || !('map' in material) || !material.map) {
    throw new Error('Missing embedded material or texture');
  }
  const renderer = new WebGLRenderer({ antialias: false });
  renderer.setSize(128, 128);
  document.body.prepend(renderer.domElement);
  const camera = new OrthographicCamera(-2, 2, 2, -2, 0.1, 10);
  camera.position.z = 3;
  scene.add(new AmbientLight(0xffffff, Math.PI));
  renderer.render(scene, camera);
  const gl = renderer.getContext();
  function pixel(x: number, y: number) {
    const bytes = new Uint8Array(4);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    return Array.from(bytes);
  }
  return {
    three: REVISION,
    webgl: gl.getParameter(gl.VERSION) as string,
    meshes: meshes.length,
    size: size.toArray(),
    triangles: renderer.info.render.triangles,
    center: pixel(64, 64),
    corner: pixel(1, 1),
    error: gl.getError(),
  };
}

async function checkAudio() {
  if (typeof OfflineAudioContext === 'undefined' || typeof AudioContext === 'undefined') {
    return 'unavailable';
  }
  // Render in memory. No speakers, microphone or network are involved.
  const context = new OfflineAudioContext(1, 1024, 44100);
  const oscillator = context.createOscillator();
  oscillator.connect(context.destination);
  oscillator.start();
  const signal = await context.startRendering();
  return signal.getChannelData(0).some(sample => Math.abs(sample) > 0.4) ? 'ok' : 'silent';
}

const button = document.querySelector('button')!;
button.addEventListener('pointerdown', event => {
  button.dataset.input = event.pointerType;
});
button.addEventListener('click', () => {
  localStorage.setItem('probe', '日本語');
  button.dataset.value = localStorage.getItem('probe') ?? '';
  localStorage.removeItem('probe');
});
Promise.all([checkGraphics(), checkAudio()]).then(([graphics, audio]) => {
  document.body.dataset.result = JSON.stringify({ ...graphics, audio });
}).catch((error: unknown) => {
  document.body.dataset.result = JSON.stringify({ failure: String(error) });
  console.error(error);
});
