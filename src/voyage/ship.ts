import * as THREE from 'three';

// A container ship drawn from its own stowage rules. Bow at +x, waterline at y = 0,
// one unit is one container's width.
const BEAM = 7;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const taper = (u: number, from: number, power: number) => u < from ? 1 : Math.pow(Math.max(0, 1 - ((u - from) / (1 - from)) ** 2), power);
const deckY = (u: number) => 5.6 + 2.8 * smooth(.8, 1, u);
const halfBeam = (u: number, v: number) => BEAM * THREE.MathUtils.lerp(taper(u, .66, 1.15) * (.8 + .2 * smooth(0, .12, u)), taper(u, .82, .6), Math.max(0, v) ** 1.4);
const hullX = (u: number, v: number) => -50 + u * (94 + 9 * Math.max(0, v) ** 1.2);

const rim = { value: new THREE.Color() };
/** Surface codes for the engraving pass, chosen from the world-space facing, plus a sky sheen at grazing angles. */
export function markFaces(material: THREE.MeshStandardMaterial, extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uRim = rim;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;').replace('#include <dithering_fragment>', `#include <dithering_fragment>
      gl_FragColor.rgb += uRim * pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.) * .09;
      vec3 facing = abs(inverseTransformDirection(normal, viewMatrix));
      gl_FragColor.a = facing.y > .7 ? .5 : facing.z > facing.x ? .7 : .9;`);
    extra?.(shader);
  };
  return material;
}

function hullStrip(rows: Array<(u: number) => number>) {
  const stations = 96, position: number[] = [], index: number[] = [];
  for (const side of [1, -1]) {
    const start = position.length / 3;
    for (let i = 0; i <= stations; i++) for (const row of rows) {
      const u = i / stations, y = row(u), v = y / deckY(u);
      position.push(hullX(u, v), y, side * halfBeam(u, v));
    }
    for (let i = 0; i < stations; i++) for (let j = 0; j < rows.length - 1; j++) {
      const a = start + i * rows.length + j, b = a + rows.length;
      if (side > 0) index.push(a, b, a + 1, b, b + 1, a + 1); else index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  // Transom.
  const count = rows.length, second = (stations + 1) * count;
  for (let j = 0; j < count - 1; j++) index.push(j, j + 1, second + j, second + j, j + 1, second + j + 1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function deckGeometry() {
  const stations = 60, position: number[] = [], index: number[] = [];
  for (let i = 0; i <= stations; i++) {
    const u = i / stations, y = deckY(u) - .55, v = y / deckY(u);
    position.push(hullX(u, v), y, halfBeam(u, v), hullX(u, v), y, -halfBeam(u, v));
    if (i < stations) { const a = i * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

function texture(width: number, height: number, draw: (context: CanvasRenderingContext2D) => void, srgb = true) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!);
  const map = new THREE.CanvasTexture(canvas);
  if (srgb) map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

const corrugation = () => texture(512, 128, context => {
  for (let i = 0; i < 34; i++) {
    const x = 12 + i * 14.4, ridge = context.createLinearGradient(x, 0, x + 14.4, 0);
    ridge.addColorStop(0, '#8d8d8d'); ridge.addColorStop(.3, '#fff'); ridge.addColorStop(.62, '#f2f2f2'); ridge.addColorStop(1, '#8d8d8d');
    context.fillStyle = ridge; context.fillRect(x, 0, 14.5, 128);
  }
  context.strokeStyle = '#dcdcdc'; context.lineWidth = 13; context.strokeRect(5, 5, 502, 118);
  context.strokeStyle = '#4c4c4c'; context.lineWidth = 3; context.strokeRect(0, 0, 512, 128);
});

const windows = () => texture(256, 256, context => {
  context.fillStyle = '#000'; context.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 9; row++) for (let column = 0; column < 14; column++) {
    context.fillStyle = (row * 7 + column * 5) % 11 < 7 ? '#fff' : '#5b5b5b';
    context.fillRect(10 + column * 17.2, 16 + row * 26, 9, 9);
  }
});

const paints: Array<[string, number]> = [['#0f6249', .26], ['#093f31', .2], ['#36906f', .13], ['#a9cfbb', .12], ['#ece9da', .1], ['#cf9f3a', .14], ['#14231f', .05]];
const bays = [-45.8, -40.3, -30.8, -21.4, -15.9, -10.4, -4.9, .6, 6.1, 11.6, 17.1, 22.6, 28.1, 33.6];

export function createShip() {
  const group = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uFlow: { value: 0 } };
  const paint = (color: string, roughness = .62) => markFaces(new THREE.MeshStandardMaterial({ color, roughness, metalness: .05 }));
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);

  const emerald = paint('#0e5a44', .42), brass = paint('#cda043', .38), ivory = paint('#eeeadb'), dark = paint('#0d1f1a', .8);
  // The part below the waterline stays out of the mirror pass (layer 0 only).
  const keel = add(hullStrip([() => -2.5, () => 0]), dark);
  keel.layers.set(1);
  add(hullStrip([() => 0, () => .8]), dark);
  add(hullStrip([() => .8, () => 1.15]), brass);
  add(hullStrip([() => 1.15, u => 1.15 + (deckY(u) - 1.15) * .35, u => 1.15 + (deckY(u) - 1.15) * .7, u => deckY(u) - .22]), emerald);
  add(hullStrip([u => deckY(u) - .22, u => deckY(u)]), ivory);
  add(deckGeometry(), paint('#2b4a40', .9));

  // Accommodation, bridge and funnel.
  const lit = markFaces(new THREE.MeshStandardMaterial({ color: '#eeeadb', roughness: .6, emissive: '#ffa63d', emissiveMap: windows(), emissiveIntensity: 0 }));
  add(box(3.4, 12.6, 12.6), lit, -26.1, 11.4);
  add(box(3.9, 1.5, 15.6), ivory, -25.9, 18.4);
  const bridge = markFaces(new THREE.MeshStandardMaterial({ color: '#0c1c18', roughness: .2, emissive: '#ffc873', emissiveIntensity: 0 }));
  add(box(4, .62, 15.2), bridge, -25.86, 18.6);
  add(box(3, .5, 9), ivory, -26.1, 19.4);
  // Radar mast: a braced pair of legs with staggered scanners.
  for (const z of [-.7, .7]) add(box(.22, 3.2, .22), ivory, -26.1, 21.2, z);
  add(box(.3, .22, 2), ivory, -26.1, 21.6);
  add(box(.3, .22, 2), ivory, -26.1, 22.8);
  add(box(.4, .3, 2.6), dark, -25.8, 23.2, .5);
  add(box(.4, .26, 1.7), dark, -25.8, 20.7, -3.4);
  add(box(.22, 1.2, .22), ivory, -26.1, 20.2, -3.4);
  add(box(3.7, 11.4, 6.4), emerald, -35.6, 10.8);
  add(box(3.76, 1.3, 6.46), brass, -35.6, 14);
  add(box(.9, 1.6, .9), dark, -35.9, 17.2, 1.2);
  add(box(.9, 1.6, .9), dark, -35.9, 17.2, -1.2);
  add(box(.35, 6, .35), ivory, 45.6, 10.6);
  add(box(2.2, .7, 3.6), dark, 42.4, 8);

  // Stowage: rows follow the deck's width, tiers follow the line of sight from the bridge.
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  type Slot = { x: number; y: number; z: number; length: number; tier: number; bay: number; color: THREE.Color };
  const slots: Slot[] = [];
  const palette = paints.map(([color, weight]) => ({ color: new THREE.Color(color), weight }));
  const pick = () => { let r = random(); for (const p of palette) { r -= p.weight; if (r <= 0) return p.color; } return palette[0].color; };
  bays.forEach((x, bay) => {
    const u = (x + 2.6 + 50) / 101, rows = Math.floor((halfBeam(u, 1) - .1) * 2 / 1.03);
    const height = x > 25 ? 4 : x > 14 ? 5 : x < -38 ? 5 : 6;
    const base = deckY(Math.max(0, (x + 50) / 101)) + .25;
    for (let row = 0; row < rows; row++) {
      const top = height - (random() < .22 ? 1 : 0) - (random() < .06 ? 1 : 0);
      const pair = random() < .34;
      for (let tier = 0; tier < top; tier++) for (const part of pair ? [-1, 1] : [0]) slots.push({
        x: x + part * 1.27, y: base + tier * 1.075 + .53, z: (row - (rows - 1) / 2) * 1.03,
        length: pair ? 2.48 : 5.02, tier, bay, color: pick().clone().offsetHSL(0, 0, (random() - .5) * .05),
      });
    }
  });
  const steel = markFaces(new THREE.MeshStandardMaterial({ roughness: .66, metalness: .08, map: corrugation() }), shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSlot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlot = instanceMatrix[3].xyz;');
    // Capital in motion: warm light passes from box to box along the ship.
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSlot; uniform float uTime, uFlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float pick = fract(sin(dot(floor(vSlot * 2.), vec3(12.99, 78.23, 37.7))) * 43758.5);
        float beat = pow(.5 + .5 * sin(vSlot.x * .11 - uTime * .85 + pick * 1.6), 5.);
        totalEmissiveRadiance += vec3(1., .4, .055) * uFlow * step(.62, pick) * (.3 + beat * 2.2) * sampledDiffuseColor.r * sampledDiffuseColor.r;`);
  });
  const boxes = new THREE.InstancedMesh(box(1, 1.02, .985), steel, slots.length);
  boxes.castShadow = boxes.receiveShadow = true;
  boxes.frustumCulled = false;
  slots.forEach((slot, i) => boxes.setColorAt(i, slot.color));
  group.add(boxes);

  // Lashing bridges stand between the bays.
  const posts: THREE.Matrix4[] = [];
  for (const x of bays) if (x < 32) for (let z = -6; z <= 6; z += 2) posts.push(new THREE.Matrix4().makeTranslation(x + 2.76, 8.2, z));
  const frames = new THREE.InstancedMesh(box(.12, 4.6, .14), dark, posts.length);
  posts.forEach((matrix, i) => frames.setMatrixAt(i, matrix));
  frames.castShadow = true;
  group.add(frames);

  const matrix = new THREE.Matrix4();
  let current = -1;
  /** 0 is stowed; 1 lifts the stack apart tier by tier, like an exploded drawing. */
  function explode(amount: number) {
    if (Math.abs(amount - current) < .0004) return;
    current = amount;
    slots.forEach((slot, i) => {
      const lead = (slot.bay / bays.length) * .45, t = smooth(lead, lead + .55, amount);
      matrix.makeScale(slot.length, 1, 1).setPosition(slot.x, slot.y + t * (slot.tier * 2.3 + 1), slot.z * (1 + t * .42));
      boxes.setMatrixAt(i, matrix);
    });
    boxes.instanceMatrix.needsUpdate = true;
  }
  explode(0);

  function lights(night: number, flow: number, time: number) {
    lit.emissiveIntensity = night * 1.5;
    bridge.emissiveIntensity = night * .9;
    uniforms.uFlow.value = flow;
    uniforms.uTime.value = time;
  }
  return { group, explode, lights, rim: rim.value };
}
