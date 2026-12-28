import * as THREE from 'three';
import { blend, type Flat, type ShotName } from './shots';
import { chartFragment, chartVertex, compositeFragment, fullscreen, glowFragment, rippleFragment, routeFragment, routeVertex, seaFragment, seaVertex, skyFragment, skyVertex } from './shaders';
import { createShip } from './ship';

// The relief texture covers zoom-5 web-mercator tiles x 17–28, y 10–18.
const WEST = 17 / 32, NORTH = 10 / 32, SPAN_X = 12 / 32, SPAN_Y = 9 / 32, WIDTH = 160, HEIGHT = 120;
export function project(longitude: number, latitude: number, y = 0) {
  const phi = latitude * Math.PI / 180;
  const u = ((longitude + 180) / 360 - WEST) / SPAN_X, v = ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2 - NORTH) / SPAN_Y;
  return new THREE.Vector3((u - .5) * WIDTH, y, (v - .5) * HEIGHT);
}
// Open-water waypoints for the sea lanes east from Ras Al Khaimah.
const gulfOut: Array<[number, number]> = [[55.94, 25.9], [56.2, 26.3], [56.6, 26.5], [57, 25.7], [58.6, 24.8]];
const lanes: Array<Array<[number, number]>> = [
  [...gulfOut, [63, 22.6], [68.5, 20], [72.3, 18.9]],
  [...gulfOut, [61.5, 22.2], [67, 15], [74, 8.2], [80, 5.3], [87, 5.6], [94.6, 6.2], [97.8, 5.7], [100.4, 3.2], [102.6, 1.7], [103.8, 1.15]],
];

export type Label = { element: HTMLElement; longitude: number; latitude: number; shot: ShotName };
type Options = { canvas: HTMLCanvasElement; labels: Label[]; read: () => { names: ShotName[]; position: number; visible: boolean }; reduced: () => boolean; onReady: () => void };

export function createVoyage({ canvas, labels, read, reduced, onReady }: Options) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const disposables: Array<{ dispose(): void }> = [renderer];
  const keep = <T extends { dispose(): void }>(item: T) => { disposables.push(item); return item; };

  const target = (depth: boolean) => {
    const rt = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 }));
    if (depth) rt.depthTexture = keep(new THREE.DepthTexture(4, 4));
    return rt;
  };
  const seaTarget = target(true), chartTarget = target(false);
  const mirrorTarget = keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));

  const glowTargets = [0, 1].map(() => keep(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })));

  // Bake the water texture once.
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)));
  quad.frustumCulled = false;
  const stage = new THREE.Scene().add(quad);
  const ripple = keep(new THREE.WebGLRenderTarget(512, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, depthBuffer: false }));
  const bake = new THREE.ShaderMaterial({ vertexShader: fullscreen, fragmentShader: rippleFragment });
  quad.material = bake;
  renderer.setRenderTarget(ripple);
  renderer.render(stage, flat);
  bake.dispose();

  const near = .8, far = 6000;
  const color = () => ({ value: new THREE.Color() });
  const air = { uZenith: color(), uMid: color(), uHorizon: color(), uSunColor: color(), uSun: { value: new THREE.Vector3(0, 1, 0) }, uCloud: { value: 1 }, uBand: { value: 9 }, uTime: { value: 0 } };
  const sea = { uDeep: color(), uScatter: color(), uEye: { value: new THREE.Vector3() }, uTravel: { value: 0 }, uWake: { value: 1 }, uGlow: { value: 0 }, uMirror: { value: new THREE.Matrix4() }, tRipple: { value: ripple.texture }, tMirror: { value: mirrorTarget.texture } };

  // Sea scene. Layer 1 holds what the water must not reflect.
  const seaScene = new THREE.Scene(), seaCamera = new THREE.PerspectiveCamera(32, 1, near, far), mirrorCamera = new THREE.PerspectiveCamera(32, 1, near, far);
  seaCamera.layers.enable(1);
  const dome = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 32, 24)), keep(new THREE.ShaderMaterial({ vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: air, side: THREE.BackSide, depthWrite: false })));
  dome.frustumCulled = false; dome.layers.set(1); dome.renderOrder = 2;
  const rings = coarse ? 110 : 150, spokes = coarse ? 128 : 200;
  const disc = keep(new THREE.BufferGeometry()), position = new Float32Array((rings + 1) * (spokes + 1) * 3), index: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= spokes; j++) {
    const r = i / rings * 14 + 5200 * (i / rings) ** 4.2, a = j / spokes * Math.PI * 2, k = (i * (spokes + 1) + j) * 3;
    position[k] = Math.cos(a) * r; position[k + 2] = Math.sin(a) * r;
    if (i < rings && j < spokes) { const p = i * (spokes + 1) + j, q = p + spokes + 1; index.push(p, p + 1, q, q, p + 1, q + 1); }
  }
  disc.setAttribute('position', new THREE.BufferAttribute(position, 3)); disc.setIndex(index);
  const water = new THREE.Mesh(disc, keep(new THREE.ShaderMaterial({ vertexShader: seaVertex, fragmentShader: seaFragment, uniforms: { ...air, ...sea } })));
  water.frustumCulled = false; water.layers.set(1); water.renderOrder = 1;
  const ship = createShip();
  const sunLight = new THREE.DirectionalLight('#fff', 1), skyLight = new THREE.HemisphereLight('#fff', '#0c4a3a', 1);
  sunLight.castShadow = true; sunLight.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
  Object.assign(sunLight.shadow.camera, { left: -62, right: 62, top: 34, bottom: -34, near: 1, far: 260 });
  sunLight.shadow.bias = -.0006; sunLight.shadow.normalBias = .06;
  seaScene.add(dome, water, ship.group, sunLight, sunLight.target, skyLight);

  // Chart scene.
  const chartScene = new THREE.Scene(), chartCamera = new THREE.PerspectiveCamera(32, 1, .5, 600);
  const land = keep(new THREE.PlaneGeometry(WIDTH, HEIGHT, coarse ? 256 : 448, coarse ? 192 : 336)).rotateX(-Math.PI / 2);
  const chart = { tRelief: { value: null as THREE.Texture | null }, uTexel: { value: new THREE.Vector2(1 / 1536, 1 / 1152) }, uFocus: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uTime: air.uTime, uPlaces: { value: labels.map(({ longitude, latitude }) => project(longitude, latitude)) } };
  const relief = new THREE.Mesh(land, keep(new THREE.ShaderMaterial({ vertexShader: chartVertex, fragmentShader: chartFragment, uniforms: chart })));
  relief.frustumCulled = false;
  chartScene.add(relief);
  const drawn = { value: 0 };
  lanes.forEach((lane, i) => {
    const curve = new THREE.CatmullRomCurve3(lane.map(([longitude, latitude]) => project(longitude, latitude, .16)), false, 'centripetal');
    const material = keep(new THREE.ShaderMaterial({ vertexShader: routeVertex, fragmentShader: routeFragment, uniforms: { uTime: air.uTime, uDrawn: drawn, uSpeed: { value: i ? .1 : .2 } } }));
    chartScene.add(new THREE.Mesh(keep(new THREE.TubeGeometry(curve, 240, .085, 6)), material));
  });
  const reliefMap = keep(new THREE.TextureLoader().load('/images/relief.webp', () => { if (reduced()) playhead = -1; }));
  reliefMap.colorSpace = THREE.NoColorSpace; reliefMap.anisotropy = 8;
  chart.tRelief.value = reliefMap;

  const print = {
    tSea: { value: seaTarget.texture }, tSeaDepth: { value: seaTarget.depthTexture }, tChart: { value: chartTarget.texture }, tBloom: { value: glowTargets[0].texture },
    uRes: { value: new THREE.Vector2() }, uLens: { value: new THREE.Vector2(-999, -999) }, uSunPx: { value: new THREE.Vector2() },
    uDpr: { value: 1 }, uTime: air.uTime, uReal: { value: 0 }, uMap: { value: 0 }, uDark: { value: 0 }, uDraw: { value: 0 }, uFrame: { value: 1 }, uRose: { value: 1 }, uLensOn: { value: 0 },
    uNear: { value: near }, uFar: { value: far }, uExposure: { value: 1 }, uShade: { value: new THREE.Vector4() },
    uPaper: color(), uInk: color(), uGold: color(), uShadeColor: { value: new THREE.Color().setStyle('#031913', 'srgb-linear') },
  };
  const composite = keep(new THREE.ShaderMaterial({ vertexShader: fullscreen, fragmentShader: compositeFragment, uniforms: print, depthTest: false, depthWrite: false }));

  const glow = { tFrom: { value: seaTarget.texture }, tOther: { value: chartTarget.texture }, uStep: { value: new THREE.Vector2() }, uMap: print.uMap, uFirst: { value: 1 } };
  const glowPass = keep(new THREE.ShaderMaterial({ vertexShader: fullscreen, fragmentShader: glowFragment, uniforms: glow, depthTest: false, depthWrite: false }));
  function bloom() {
    const [a, b] = glowTargets, pass = (from: THREE.Texture, to: THREE.WebGLRenderTarget, first: number, x = 0, y = 0) => {
      glow.tFrom.value = from; glow.uFirst.value = first; glow.uStep.value.set(x / a.width, y / a.height);
      renderer.setRenderTarget(to); renderer.render(stage, flat);
    };
    quad.material = glowPass;
    pass(seaTarget.texture, a, 1);
    for (const spread of [1, 2.6]) { pass(a.texture, b, 0, spread, 0); pass(b.texture, a, 0, 0, spread); }
  }

  const state: Flat = {};
  let width = 1, height = 1, density = Math.min(window.devicePixelRatio || 1, coarse ? 1.6 : 1.75), playhead = -1, frame = 0, last = 0, started = 0, slow = 0, stopped = false;
  const pointer = { x: 0, y: 0, seen: false, tiltX: 0, tiltY: 0, lensX: -999, lensY: -999 };

  function resize() {
    width = canvas.clientWidth || innerWidth; height = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(density); renderer.setSize(width, height, false);
    const w = Math.round(width * density), h = Math.round(height * density);
    seaTarget.setSize(w, h); chartTarget.setSize(w, h); mirrorTarget.setSize(w >> 1, h >> 1); glowTargets.forEach(rt => rt.setSize(w >> 2, h >> 2));
    print.uRes.value.set(w, h); print.uDpr.value = density;
  }

  function aim(camera: THREE.PerspectiveCamera, orbit: number[], stretch: number, shift: number[], sway: number) {
    const [x, y, z, radius, azimuth, elevation] = orbit;
    const a = (azimuth + pointer.tiltX * sway) * Math.PI / 180, e = (elevation + pointer.tiltY * sway * .4) * Math.PI / 180, r = radius * stretch;
    camera.position.set(x + Math.cos(a) * Math.cos(e) * r, Math.max(1.6, y + Math.sin(e) * r), z + Math.sin(a) * Math.cos(e) * r);
    camera.lookAt(x, y, z);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -shift[0]; camera.projectionMatrix.elements[9] = -shift[1];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }

  // The colour the chart fades to at its rim, so the sheet never shows an edge. Clearing multiplies by alpha, hence the division.
  const open = new THREE.Color().setRGB(.0015, .016, .0125).multiplyScalar(1 / .25);
  const scratch = new THREE.Vector3(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
  function draw(now: number) {
    frame = stopped ? 0 : requestAnimationFrame(draw);
    const { names, position: goal, visible } = read();
    if (!visible || document.hidden || names.length < 2) { last = 0; return; }
    const still = reduced(), step = last ? Math.min((now - last) / 1000, .05) : 1 / 60;
    if (last && !still) {
      // Drop resolution on hardware that cannot hold the frame rate.
      slow = now - last > 30 ? slow + 1 : Math.max(0, slow - .5);
      if (slow > 36 && density > .9) { density = Math.max(.9, density * .78); slow = 0; resize(); }
    }
    last = now;
    const wanted = still ? Math.round(goal) : goal;
    if (still && playhead === wanted && started) return;
    playhead = playhead < 0 || still ? wanted : THREE.MathUtils.damp(playhead, wanted, 9, step);
    blend(names, playhead, state);
    const [ambient, night, exposure, cloud, dark, real, map, explode, flow, border, rose, tall, band] = state.scalars;
    if (!started) started = now;
    const time = still ? 12 : 12 + (now - started) / 1000;
    const portrait = THREE.MathUtils.clamp((1.15 - width / height) / .55, 0, 1);
    const stretch = 1 + (tall - 1) * portrait * 1.25, shift = state.shift.map((v, i) => THREE.MathUtils.lerp(v, state.shiftTall[i], portrait));

    pointer.tiltX = THREE.MathUtils.damp(pointer.tiltX, still ? 0 : pointer.x, 3, step);
    pointer.tiltY = THREE.MathUtils.damp(pointer.tiltY, still ? 0 : pointer.y, 3, step);

    air.uTime.value = time;
    air.uZenith.value.fromArray(state.zenith); air.uMid.value.fromArray(state.mid); air.uHorizon.value.fromArray(state.horizon); air.uSunColor.value.fromArray(state.sunColor);
    sea.uDeep.value.fromArray(state.deep); sea.uScatter.value.fromArray(state.scatter);
    air.uCloud.value = cloud; air.uBand.value = band;
    const sunA = state.sun[0] * Math.PI / 180, sunE = state.sun[1] * Math.PI / 180;
    air.uSun.value.set(Math.cos(sunA) * Math.cos(sunE), Math.sin(sunE), Math.sin(sunA) * Math.cos(sunE));

    renderer.setClearColor(0x000000, 0);
    if (map < .999) {
      aim(seaCamera, state.sea, stretch, shift, 3);
      ship.group.rotation.set(Math.sin(time * .5) * .008, 0, Math.sin(time * .37) * .005);
      ship.explode(explode); ship.lights(night, flow, time);
      sunLight.color.copy(air.uSunColor.value); sunLight.intensity = 3.1 - night * 1.5;
      sunLight.position.copy(air.uSun.value).setY(Math.max(air.uSun.value.y, .16)).normalize().multiplyScalar(120);
      skyLight.color.copy(air.uMid.value).lerp(air.uZenith.value, .35); skyLight.groundColor.copy(air.uZenith.value).multiplyScalar(.7); skyLight.intensity = ambient * 2.6;
      ship.rim.copy(air.uHorizon.value);
      sea.uEye.value.copy(seaCamera.position); sea.uTravel.value = time * 5.5; sea.uGlow.value = flow;
      const { x, y, z } = seaCamera.position, [tx, ty, tz] = state.sea;
      mirrorCamera.position.set(x, -y, z); mirrorCamera.up.set(0, -1, 0); mirrorCamera.lookAt(tx, -ty, tz);
      mirrorCamera.projectionMatrix.copy(seaCamera.projectionMatrix); mirrorCamera.projectionMatrixInverse.copy(seaCamera.projectionMatrixInverse); mirrorCamera.updateMatrixWorld();
      sea.uMirror.value.copy(bias).multiply(mirrorCamera.projectionMatrix).multiply(mirrorCamera.matrixWorldInverse);
      renderer.setRenderTarget(mirrorTarget); renderer.clear(); renderer.render(seaScene, mirrorCamera);
      renderer.setRenderTarget(seaTarget); renderer.clear(); renderer.render(seaScene, seaCamera);
      scratch.copy(air.uSun.value).multiplyScalar(4000).add(seaCamera.position).project(seaCamera);
      print.uSunPx.value.set((scratch.x * .5 + .5) * width, (scratch.y * .5 + .5) * height);
    }
    if (map > .001) {
      aim(chartCamera, state.chart, stretch, shift, 4);
      chart.uFocus.value.set(state.chart[0], 0, state.chart[2]); chart.uEye.value.copy(chartCamera.position);
      drawn.value = still ? 1 : THREE.MathUtils.clamp((map - .55) / .45, 0, 1);
      renderer.setRenderTarget(chartTarget); renderer.setClearColor(open, .25); renderer.clear(); renderer.render(chartScene, chartCamera);
    }
    const shot = names[Math.round(playhead)];
    for (const { element, longitude, latitude, shot: name } of labels) {
      let on = map > .75;
      if (on) {
        scratch.copy(project(longitude, latitude, .4)).project(chartCamera);
        const lx = (scratch.x * .5 + .5) * width, ly = (.5 - scratch.y * .5) * height;
        element.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
        on = lx > 16 && lx < width - 16 && ly > 60 && ly < height - 40;
        element.dataset.flip = String(lx > width - 170);
      }
      // Hidden, not only transparent, so a label off the chart cannot take keyboard focus.
      element.style.visibility = on ? 'visible' : 'hidden'; element.style.opacity = on ? '1' : '0';
      element.dataset.on = String(on); element.dataset.active = String(on && shot === name);
    }

    // Before anyone moves, the loupe makes its own slow pass over the ship.
    const idle = !pointer.seen, lensGoalX = idle ? width * (.62 + .24 * Math.sin(time * .32)) : (pointer.x * .5 + .5) * width, lensGoalY = idle ? height * ((portrait > .5 ? .62 : .42) + .1 * Math.sin(time * .47)) : (.5 - pointer.y * .5) * height;
    pointer.lensX = THREE.MathUtils.damp(pointer.lensX < -900 ? lensGoalX : pointer.lensX, lensGoalX, 5, step); pointer.lensY = THREE.MathUtils.damp(pointer.lensY < -900 ? lensGoalY : pointer.lensY, lensGoalY, 5, step);
    print.uLens.value.set(pointer.lensX, pointer.lensY);
    const age = (now - started) / 1000;
    print.uDraw.value = still ? 1 : Math.min(1, age / 2.4);
    print.uLensOn.value = still ? 0 : THREE.MathUtils.smoothstep(age, 1.8, 3.4) * (1 - dark);
    print.uReal.value = real; print.uMap.value = map; print.uDark.value = dark; print.uFrame.value = border; print.uRose.value = rose; print.uExposure.value = exposure;
    print.uShade.value.fromArray(state.shade);
    if (portrait > .5) print.uShade.value.set(0, 0, Math.min(1, Math.max(...state.shade) * 1.25), 0);
    print.uPaper.value.fromArray(state.paper); print.uInk.value.fromArray(state.ink); print.uGold.value.fromArray(state.gold);
    if (real > .01 || !still) bloom();
    quad.material = composite;
    renderer.setRenderTarget(null); renderer.render(stage, flat);
    if (!canvas.dataset.ready) { canvas.dataset.ready = 'true'; onReady(); }
    canvas.dataset.shot = shot;
  }

  const move = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    pointer.x = event.clientX / innerWidth * 2 - 1; pointer.y = 1 - event.clientY / innerHeight * 2; pointer.seen = true;
  };
  addEventListener('pointermove', move, { passive: true });
  const observer = new ResizeObserver(() => { resize(); if (reduced()) playhead = -1; });
  observer.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);

  return () => {
    stopped = true; cancelAnimationFrame(frame); observer.disconnect(); removeEventListener('pointermove', move);
    seaScene.traverse(node => { if (node instanceof THREE.Mesh) { node.geometry.dispose(); [node.material].flat().forEach((m: THREE.Material & { map?: THREE.Texture; emissiveMap?: THREE.Texture }) => { m.map?.dispose(); m.emissiveMap?.dispose(); m.dispose(); }); } });
    disposables.reverse().forEach(item => item.dispose());
  };
}
