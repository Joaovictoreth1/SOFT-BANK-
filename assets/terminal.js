import {
  ACESFilmicToneMapping, AmbientLight, DirectionalLight, ExtrudeGeometry, Group,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry,
  Scene, Shape, SRGBColorSpace, TextureLoader, WebGLRenderer
} from './vendor/three.min.js';

function housing(width, height, radius, color, depth, bevel, z) {
  const x = -width / 2, y = -height / 2;
  const shape = new Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(-x - radius, y);
  shape.quadraticCurveTo(-x, y, -x, y + radius);
  shape.lineTo(-x, -y - radius);
  shape.quadraticCurveTo(-x, -y, -x - radius, -y);
  shape.lineTo(x + radius, -y);
  shape.quadraticCurveTo(x, -y, x, -y - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new ExtrudeGeometry(shape, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8
  });
  const mesh = new Mesh(geometry, new MeshStandardMaterial({color, roughness: .35, metalness: .38}));
  mesh.position.z = z;
  return mesh;
}

export async function mountTerminal(stage, signal) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {alpha: true, antialias: true});
  if (!context || signal.aborted) return;

  const texture = await new TextureLoader().loadAsync(new URL('./terminal-screen.svg', import.meta.url).href);
  if (signal.aborted) {
    texture.dispose();
    return;
  }
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const renderer = new WebGLRenderer({canvas, context, alpha: true, antialias: true});
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  const scene = new Scene();
  const camera = new PerspectiveCamera(32, 1, .1, 30);
  camera.position.z = 7.9;

  scene.add(new AmbientLight(0xffece6, 1.55));
  const key = new DirectionalLight(0xffe4cd, 3.7);
  key.position.set(-3, 5, 7);
  scene.add(key);
  const rim = new DirectionalLight(0xff542e, 4);
  rim.position.set(4, -3, -2);
  scene.add(rim);

  const model = new Group();
  model.add(
    housing(1.52, 2.57, .28, 0x423a3c, .32, .075, -.34),
    housing(1.49, 2.54, .27, 0x81716b, .032, .026, .015),
    housing(1.39, 2.43, .23, 0x18161a, .052, .022, .055)
  );
  const screen = new Mesh(new PlaneGeometry(1.15, 1.4375), new MeshBasicMaterial({map: texture, transparent: true, toneMapped: false}));
  screen.position.set(0, .22, .132);
  const slot = housing(.45, .037, .016, 0x161012, .01, .006, .127);
  slot.position.y = 1.12;
  const keycap = housing(.29, .12, .055, 0x95695b, .035, .01, .13);
  keycap.position.y = -.94;
  model.add(screen, slot, keycap);
  scene.add(model);

  let x = 0, y = 0, frame = 0, inView = true;
  function draw() {
    frame = 0;
    const rect = stage.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, -rect.top / rect.height));
    model.rotation.set(.19 - y * .2 + progress * .4, -.34 + x * .54 + progress * .8, -.23 + progress * .15);
    model.position.y = progress * .21;
    renderer.render(scene, camera);
  }
  const schedule = () => {
    if (inView && !frame && !document.hidden) frame = requestAnimationFrame(draw);
  };
  function fit() {
    const {clientWidth: width, clientHeight: height} = stage;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    schedule();
  }
  function point(event) {
    if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    const rect = stage.getBoundingClientRect();
    x = (event.clientX - rect.left) / rect.width * 2 - 1;
    y = (event.clientY - rect.top) / rect.height * 2 - 1;
    schedule();
  }
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) schedule();
  });
  const size = new ResizeObserver(fit);
  const events = new AbortController();
  function dispose() {
    events.abort();
    cancelAnimationFrame(frame);
    size.disconnect();
    observer.disconnect();
    model.children.forEach(mesh => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    texture.dispose();
    renderer.dispose();
    canvas.remove();
    delete stage.dataset.live;
  }
  signal.addEventListener('abort', dispose, {once: true});
  canvas.addEventListener('webglcontextlost', () => {
    if (!signal.aborted) dispose();
    signal.removeEventListener('abort', dispose);
  }, {once: true});

  stage.addEventListener('pointermove', point, {passive: true, signal: events.signal});
  stage.addEventListener('pointerleave', () => { x = y = 0; schedule(); }, {signal: events.signal});
  window.addEventListener('scroll', schedule, {passive: true, signal: events.signal});
  stage.append(canvas);
  fit();
  cancelAnimationFrame(frame);
  draw();
  stage.dataset.live = '';
  size.observe(stage);
  observer.observe(stage);
}
