// Face pictures of the racers for the title screen's character picker: each racer is posed (idle) and rendered
// head and shoulders, turned a little toward the viewer, into a small transparent image. Uses its own small
// renderer, freed when done, and waits for the pre-built racer meshes so nothing is sculpted for this.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { applyPose, idle } from './anim.ts';
import { bakedReady } from './baked.ts';
import { boneIndex } from './bones.ts';
import type { RacerDef } from './index.ts';
import { instantiateRacer } from './play.ts';

/** PNG data URLs by racer id. */
export async function renderRacerFaces(defs: readonly RacerDef[], size = 192): Promise<Map<string, string>> {
  await bakedReady();
  const faces = new Map<string, string>();
  if (typeof document === 'undefined') return faces;
  const canvas = document.createElement('canvas');
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return faces; // no WebGL: the picker keeps its names and colours
  }
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;
  const key = new THREE.DirectionalLight('#fff6ea', 2.1);
  key.position.set(1.5, 3, -4);
  scene.add(key, new THREE.AmbientLight('#ffffff', 0.4));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);

  for (const def of defs) {
    const r = instantiateRacer(def);
    const pose = idle.pose(r, 0.75, 'actor');
    pose.x = pose.z = 0;
    applyPose(r, pose);
    scene.add(r.group);
    // Frame from the shoulders to the top of the tallest hat or antenna.
    const neck = r.rest[boneIndex('head')].y;
    const top = Math.max(r.height, neck + 0.45);
    const bottom = neck - 0.12;
    const mid = (top + bottom) / 2;
    const half = (top - bottom) / 2 + 0.04;
    const dist = half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(dist * 0.3, mid + 0.03, -dist * 0.95);
    camera.lookAt(0, mid, 0);
    renderer.render(scene, camera);
    faces.set(def.id, canvas.toDataURL('image/png'));
    scene.remove(r.group);
  }

  env.dispose();
  pmrem.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  return faces;
}
