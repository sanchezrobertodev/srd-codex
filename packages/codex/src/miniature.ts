import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { softenGhastVapor } from "./ghast";
import type { Model } from "./models";

function disposeTree(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) textures.add(value);
      }
      mat.dispose();
    }
  });
  for (const texture of textures) {
    texture.dispose();
    if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) texture.image.close();
  }
}

type CameraView = { position: THREE.Vector3; target: THREE.Vector3 };
type PreviewOptions = {
  url?: string;
  // A level, orthographic turntable keeps the model at the ruler's height.
  onScaleAspect?: (widthPerHeight: number) => void;
  onSize?: (bytes: number, triangles: number) => void;
  onMove?: (view: CameraView) => void;
};

export function createMiniature(host: HTMLElement, model: Model, status: (value: string) => void, preview?: PreviewOptions) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;

  const scene = new THREE.Scene();
  const room = new RoomEnvironment();
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.53;
  room.dispose();
  generator.dispose();
  const key = new THREE.DirectionalLight(0xffebc8, 2.3);
  key.position.set(3, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 15 });
  key.shadow.normalBias = 0.005;
  key.shadow.bias = -0.0002;
  const rim = new THREE.DirectionalLight(0xb2eaff, 3);
  rim.position.set(-2, 3, -4);
  const fill = new THREE.DirectionalLight(0xffbd81, 1.2);
  fill.position.set(-4, 2, 1);
  scene.add(key, rim, fill);

  const camera = new THREE.PerspectiveCamera(18, 1, 0.02, 70);
  const controls = new OrbitControls(camera, canvas);
  const plate = preview?.onScaleAspect ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100) : null;
  controls.enablePan = false;
  controls.minPolarAngle = 0.09;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.zoomSpeed = 0.86;
  if (plate) {
    controls.minPolarAngle = controls.maxPolarAngle = Math.PI / 2;
    controls.enableZoom = false;
  }
  let disposed = false,
    loaded = false;
  const draw = () => {
    if (!loaded || disposed) return;
    if (plate) {
      plate.position.copy(camera.position).normalize().multiplyScalar(8);
      plate.lookAt(0, 0, 0);
    }
    renderer.render(scene, plate ?? camera);
  };
  let following = false;
  controls.addEventListener("change", () => {
    draw();
    if (!following && loaded) preview?.onMove?.({ position: camera.position, target: controls.target });
  });
  const portraitTarget = model.detail[0];
  const follow = ({ position, target }: CameraView) => {
    if (!loaded || disposed) return;
    following = true;
    // Match the orbit around each sculpt's own portrait center.
    if (target.lengthSq()) controls.target.set(...portraitTarget);
    else controls.target.set(0, 0, 0);
    camera.position.copy(position).sub(target).add(controls.target);
    controls.update();
    following = false;
  };
  const turn = (azimuth: number, elevation = 0, scale = 1) => {
    const offset = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    offset.theta += azimuth;
    offset.phi += elevation;
    offset.radius *= scale;
    camera.position.setFromSpherical(offset).add(controls.target);
    controls.update();
  };
  // All models share a two-unit longest axis. Targets use these centered scene coordinates.
  const aim = (azimuth: number, elevation: number, radius: number) => {
    camera.position.setFromSphericalCoords(radius, Math.PI / 2 - THREE.MathUtils.degToRad(elevation), THREE.MathUtils.degToRad(azimuth)).add(controls.target);
  };
  const reset = () => {
    const [azimuth, elevation, distance, fit] = model.view;
    const radius = Math.max(distance, fit / camera.aspect);
    controls.target.set(0, 0, 0);
    controls.minDistance = distance * 0.2;
    controls.maxDistance = radius * 2;
    aim(azimuth, elevation, radius);
    controls.update();
    draw();
  };
  const portrait = () => {
    if (!loaded) return;
    const [, distance, fit, azimuth, elevation] = model.detail;
    controls.target.set(...portraitTarget);
    aim(azimuth, elevation, Math.max(distance, fit / camera.aspect));
    controls.update();
    draw();
  };
  const resize = () => {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    const previousAspect = camera.aspect;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, 0, Math.round(0.042 * h), w, h);
    camera.updateProjectionMatrix();
    if (plate && loaded) {
      draw();
    } else if (loaded && preview?.onSize) {
      // Keep a close-up or a manually chosen angle when the comparison layout changes.
      const [, , distance, fit] = model.view;
      const radius = Math.max(distance, fit / camera.aspect);
      const ratio = radius / Math.max(distance, fit / previousAspect);
      following = true;
      controls.maxDistance = radius * 2;
      camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
      controls.update();
      following = false;
      draw();
    } else reset();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let disposePotion: (() => void) | undefined;
  const controller = new AbortController();
  const lost = () => status("3D paused. Reopen the viewer to try again.");
  canvas.addEventListener("webglcontextlost", lost);
  async function load() {
    const response = await fetch(preview?.url ?? `./models/${model.assetId}.glb`, { signal: controller.signal });
    if (!response.ok) throw Error("Missing model");
    const loader = new GLTFLoader();
    if (model.chapter === "bestiary") {
      const { MeshoptDecoder } = await import("three/addons/libs/meshopt_decoder.module.js");
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    const data = await response.arrayBuffer();
    const gltf = await loader.parseAsync(data, "");
    const figure = gltf.scene;
    if (disposed) {
      disposeTree(figure);
      return;
    }
    if (model.id === "ghast") {
      const mesh = figure.getObjectByProperty("isMesh", true);
      if (mesh instanceof THREE.Mesh) softenGhastVapor(mesh);
    }
    if (model.facing) figure.rotateY(THREE.MathUtils.degToRad(-model.facing));
    const bounds = new THREE.Box3().setFromObject(figure, true);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = 2 / Math.max(size.x, size.y, size.z);
    const width = size.x * scale;
    const height = size.y * scale;
    const depth = size.z * scale;
    figure.position.sub(bounds.getCenter(new THREE.Vector3())).multiplyScalar(scale);
    figure.scale.multiplyScalar(scale);
    let triangles = 0;
    let radiusSq = 0;
    const vertex = new THREE.Vector3();
    if (plate) figure.updateMatrixWorld(true);
    figure.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        triangles += (node.geometry.index?.count ?? node.geometry.attributes.position.count) / 3;
        if (plate) {
          const positions = node.geometry.getAttribute("position");
          for (let i = 0; i < positions.count; i++) {
            vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
            radiusSq = Math.max(radiusSq, vertex.x ** 2 + vertex.z ** 2);
          }
        }
        node.castShadow = !node.material.transparent;
        node.receiveShadow = true;
      }
    });
    preview?.onSize?.(data.byteLength, triangles);
    scene.add(figure);
    if (model.id === "potion-of-healing") {
      const { createPotion } = await import("./potion");
      if (disposed) return;
      disposePotion = createPotion(figure, canvas, draw);
    }
    if (plate) {
      // Reserve the model's complete swept width. Rotating never rescales a figure.
      const halfWidth = Math.sqrt(radiusSq);
      plate.left = -halfWidth;
      plate.right = halfWidth;
      plate.top = height / 2;
      plate.bottom = -height / 2;
      plate.updateProjectionMatrix();
      preview?.onScaleAspect?.((2 * halfWidth) / height);
    } else {
      // A shadow catcher and two brass rings keep the sculpt grounded at any scale.
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.ShadowMaterial({ opacity: 0.38 }));
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -height / 2 - 0.005;
      floor.receiveShadow = true;
      scene.add(floor);
      const ringRadius = Math.max(0.54, Math.max(width, depth) * (model.chapter === "bestiary" ? 0.41 : 0.47));
      for (const radius of [ringRadius, ringRadius + 0.042]) {
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(radius, radius + 0.006, 120),
          new THREE.MeshBasicMaterial({ color: 0xd4af6a, side: THREE.DoubleSide, transparent: true, opacity: 0.62 }),
        );
        ring.position.y = floor.position.y + 0.002;
        ring.rotation.x = -Math.PI / 2;
        scene.add(ring);
      }
    }
    loaded = true;
    reset();
    status("");
  }
  load().catch(() => {
    if (!disposed) status("The model could not load. Connect to the internet and try again.");
  });
  return {
    turn,
    follow,
    portrait,
    reset,
    dispose: () => {
      disposed = true;
      controller.abort();
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("webglcontextlost", lost);
      disposePotion?.();
      disposeTree(scene);
      key.shadow.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
