import { Color } from 'three';

// The storyboard. Sections name these shots in data-shots and scrolling plays between them.
// Cameras orbit a target: azimuth 0 looks from ahead of the bow, 90 from starboard, 180 from astern.
type Orbit = { target: [number, number, number]; radius: number; azimuth: number; elevation: number };
type Light = { zenith: string; mid: string; horizon: string; sunColor: string; sunPower: number; sun: [number, number]; deep: string; scatter: string; ambient: number; night: number; exposure: number; cloud: number; band: number };
type Plate = { paper: string; ink: string; gold: string; dark: number };

const dawn: Light = { zenith: '#58aaa8', mid: '#c2e2d2', horizon: '#ffdda8', sunColor: '#ffbf72', sunPower: 1, sun: [227, 8], deep: '#04382d', scatter: '#1f8466', ambient: 1.1, night: 0, exposure: .84, cloud: .9, band: 9 };
const morning: Light = { ...dawn, zenith: '#12707a', mid: '#5fb3ad', horizon: '#cfe6cf', sunColor: '#ffeccb', sun: [20, 38], deep: '#034034', scatter: '#22906e', ambient: 1.35, exposure: .84, cloud: .55 };
const dusk: Light = { ...dawn, zenith: '#052c36', mid: '#3f5d62', horizon: '#ee8a3e', sunColor: '#ff8a34', sunPower: .75, sun: [196, 3.2], deep: '#021f1c', scatter: '#0f4a3d', ambient: .62, night: 1, exposure: .86, cloud: .8, band: 24 };
const deepSea: Light = { ...dusk, zenith: '#0a3b38', mid: '#2c6a5c', horizon: '#6fa58d', sunColor: '#ffd9a0', sunPower: .7, sun: [140, 32], deep: '#022b24', scatter: '#137058', ambient: .9, night: .35, exposure: .8 };
const daybreak: Light = { ...dawn, zenith: '#62ada8', mid: '#efe3c4', horizon: '#ffd596', sunColor: '#ffbd66', sun: [16, 3.8], deep: '#03332a', scatter: '#1b7258', ambient: 1.15, exposure: .84 };

const certificate: Plate = { paper: '#dfeae1', ink: '#0c3b2e', gold: '#9a6f17', dark: 0 };
const night: Plate = { paper: '#04211a', ink: '#8fc4a8', gold: '#e2b659', dark: 1 };

type Shot = {
  sea: Orbit; chart: Orbit; light: Light; plate: Plate;
  /** Moves the subject within the frame, in half-screens: [x, y], then the same for portrait screens. */
  shift: [number, number]; shiftTall: [number, number]; tall: number;
  /** Darkening behind copy: left, right, bottom, top. */
  shade: [number, number, number, number];
  real: number; map: number; explode: number; flow: number; frame: number; rose: number; tone: 'light' | 'dark';
};

const base: Shot = {
  sea: { target: [0, 9, 0], radius: 140, azimuth: 39, elevation: 3 },
  chart: { target: [-2, 0, 2], radius: 58, azimuth: 90, elevation: 62 },
  light: dawn, plate: certificate, shift: [.22, -.4], shiftTall: [.02, -.5], tall: 1.75, shade: [0, 0, 0, 0],
  real: 0, map: 0, explode: 0, flow: 0, frame: 1, rose: 1, tone: 'light',
};
const at = (from: Shot, change: Partial<Shot>): Shot => ({ ...from, ...change });

const hero = base;
const open = at(hero, { light: { ...dawn, sun: [212, 7] }, sea: { target: [26, 8, 0], radius: 96, azimuth: 27, elevation: 2.2 }, real: 1, frame: 0, rose: 0, shift: [.44, -.6], shade: [0, 0, 0, 0], tall: 1.75, shiftTall: [.02, -.78] });
const lifted = at(open, { plate: night, sea: { target: [0, 13, 0], radius: 138, azimuth: 56, elevation: 15 }, light: morning, explode: 1, tone: 'dark', shift: [.42, -.02], shade: [.86, 0, .2, 0], tall: 1.75, shiftTall: [0, .54] });
const stowed = at(lifted, { sea: { target: [8, 8, 0], radius: 118, azimuth: 58, elevation: 9 }, explode: 0, shift: [.56, -.04], shiftTall: [.16, .54], tall: 1.95 });
const lamps = at(stowed, { sea: { target: [-4, 8, 0], radius: 98, azimuth: 24, elevation: 5 }, light: dusk, flow: 1, tall: 1.75, shiftTall: [0, .54], shift: [-.5, -.08], shade: [0, .9, .25, 0] });
const lampsNear = at(lamps, { sea: { target: [12, 10, 0], radius: 58, azimuth: 27, elevation: 12 }, shift: [-.76, -.1], shiftTall: [.1, .6], tall: 2 });
const wake = at(lamps, { sea: { target: [-14, 0, 0], radius: 185, azimuth: 146, elevation: 40 }, light: deepSea, flow: .35, shift: [.36, .02], shiftTall: [0, .4], tall: 1.75, shade: [.75, 0, .1, 0] });
const above = at(wake, { sea: { target: [-24, 0, 0], radius: 300, azimuth: 176, elevation: 83 }, chart: { target: [-14, 0, 6], radius: 26, azimuth: 90, elevation: 74 }, shift: [.4, 0] });
const chart = at(above, { sea: { target: [-24, 0, 0], radius: 820, azimuth: 180, elevation: 87 }, chart: { target: [4, 0, 6], radius: 82, azimuth: 90, elevation: 58 }, map: 1, shade: [.3, 0, .55, 0], shift: [.07, .1], shiftTall: [.02, .3], tall: 2.75 });
const gulf = at(chart, { chart: { target: [-28.6, 0, -9], radius: 32, azimuth: 97, elevation: 44 }, shift: [.36, 0], shiftTall: [0, .3], shade: [.92, 0, .1, 0], tall: 1.25 });
const india = at(gulf, { chart: { target: [-4.5, 0, -1], radius: 38, azimuth: 92, elevation: 46 }, shift: [.46, 0] });
const southeast = at(gulf, { chart: { target: [29, 0, 13], radius: 42, azimuth: 82, elevation: 48 }, shift: [.38, .2] });
const arrival = at(lifted, { explode: 0, sea: { target: [16, 9, 0], radius: 112, azimuth: 194, elevation: 5 }, chart: southeast.chart, light: daybreak, tone: 'light', shift: [.4, -.66], shade: [0, 0, 0, 0], shiftTall: [.3, -.78], tall: 1.5 });

const storyboard = { hero, open, lifted, stowed, lamps, lampsNear, wake, above, chart, gulf, india, southeast, arrival };
export type ShotName = keyof typeof storyboard;

// Flatten to numbers once so playing between shots is a plain lerp.
export type Flat = Record<string, number[]>;
const linear = (hex: string, power = 1) => new Color(hex).multiplyScalar(power).toArray();
const orbit = (o: Orbit) => [...o.target, o.radius, o.azimuth, o.elevation];
function flatten(shot: Shot): Flat {
  const { light, plate } = shot, raw = (hex: string) => { const c = new Color().setStyle(hex, 'srgb-linear'); return c.toArray(); };
  return {
    sea: orbit(shot.sea), chart: orbit(shot.chart), sun: light.sun, shade: shot.shade, shift: shot.shift, shiftTall: shot.shiftTall,
    zenith: linear(light.zenith), mid: linear(light.mid), horizon: linear(light.horizon, 1.25), sunColor: linear(light.sunColor, light.sunPower), deep: linear(light.deep), scatter: linear(light.scatter),
    paper: raw(plate.paper), ink: raw(plate.ink), gold: raw(plate.gold),
    scalars: [light.ambient, light.night, light.exposure, light.cloud, plate.dark, shot.real, shot.map, shot.explode, shot.flow, shot.frame, shot.rose, shot.tall, light.band],
  };
}
export const shots = Object.fromEntries(Object.entries(storyboard).map(([name, shot]) => [name, { tone: shot.tone, flat: flatten(shot) }])) as Record<ShotName, { tone: Shot['tone']; flat: Flat }>;

/** Rests on each shot, then travels: the camera holds while the copy is centred. */
export function blend(names: ShotName[], position: number, out: Flat) {
  const p = Math.min(names.length - 1, Math.max(0, position)), i = Math.min(names.length - 2, Math.floor(p));
  const f = Math.min(1, Math.max(0, (p - i - .06) / .88)), t = f * f * f * (f * (f * 6 - 15) + 10);
  const a = shots[names[i]].flat, b = shots[names[i + 1]].flat;
  for (const key in a) { const target = out[key] ??= []; for (let k = 0; k < a[key].length; k++) target[k] = a[key][k] + (b[key][k] - a[key][k]) * t; }
  return out;
}
