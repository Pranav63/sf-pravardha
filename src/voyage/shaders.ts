// GLSL for the voyage: sky, sea, relief chart, and the engraving that joins them.
// Every scene shader writes a surface code into alpha so the engraving knows which
// way to cut its lines: 0 sky, .25 sea or chart, .5 top faces, .7 sides, .9 ends.

const noise = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
`;

export const fullscreen = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

const sky = /* glsl */ `
uniform vec3 uZenith, uMid, uHorizon, uSunColor, uSun;
uniform float uCloud, uTime, uBand;
${noise}
vec3 skyBase(vec3 d) {
  float h = max(d.y, 0.);
  vec3 c = mix(uHorizon, uMid, 1. - exp(-h * uBand));
  c = mix(c, uZenith, smoothstep(.03, .5, h));
  float s = max(dot(d, uSun), 0.);
  return c + uSunColor * (pow(s, 9.) * .1 + pow(s, 64.) * .34);
}
vec3 skyColor(vec3 d) {
  vec3 c = skyBase(d);
  float s = max(dot(d, uSun), 0.);
  vec2 q = d.xz / (abs(d.y) + .16);
  float n = fbm(q * vec2(.75, 1.5) + vec2(uTime * .006, 0.));
  float cloud = smoothstep(.5, .82, n) * smoothstep(.015, .16, d.y) * uCloud;
  c = mix(c, uHorizon * .85 + uSunColor * (.12 + pow(s, 8.) * .6), cloud * .7);
  // Two hazy ridgelines, after the Hajar mountains that stand behind Ras Al Khaimah.
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float ridge = (.018 + .05 * fbm(normalize(d.xz) * (7. + k * 6.) + 20. + k * 9.)) * (1. - k * .42) - .012;
    c = mix(c, mix(uHorizon, uMid * .55, .32 + k * .22), smoothstep(-.0012, .0012, ridge - d.y) * step(0., d.y) * uCloud);
  }
  return c + uSunColor * smoothstep(.99982, .9999, s) * 14.;
}
`;

export const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`;
export const skyFragment = /* glsl */ `
varying vec3 vDir;
${sky}
void main() { gl_FragColor = vec4(skyColor(normalize(vDir)), 0.); }`;

// One tileable texture baked once on the GPU: wave gradient (rg), height (b), foam cells (a).
export const rippleFragment = /* glsl */ `
varying vec2 vUv;
${noise}
float cells(vec2 p, float n) {
  vec2 i = floor(p * n), f = fract(p * n); float d = 1.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(x, y), c = mod(i + o, n);
    d = min(d, length(o + vec2(hash(c + .3), hash(c + 7.7)) - f));
  }
  return d;
}
void main() {
  vec2 g = vec2(0.); float h = 0.;
  for (int i = 0; i < 56; i++) {
    float f = float(i);
    float ang = (hash(vec2(f, 1.)) - .5) * 3.6, m = mix(3., 30., pow(hash(vec2(f, 2.)), 1.6));
    vec2 k = floor(vec2(cos(ang), sin(ang)) * m + .5);
    float amp = pow(max(length(k), 1.), -1.25), ph = 6.2831 * (dot(k, vUv) + hash(vec2(f, 3.)));
    h += amp * sin(ph); g += amp * k * cos(ph);
  }
  float c = cells(vUv, 9.) * .55 + cells(vUv, 21.) * .3 + cells(vUv, 47.) * .15;
  gl_FragColor = vec4(g * .11 + .5, h * .18 + .5, c);
}`;

export const seaVertex = /* glsl */ `
uniform float uTime, uTravel; uniform vec3 uEye; uniform mat4 uMirror;
varying vec3 vP; varying vec2 vG; varying float vCrest; varying vec4 vMirror;
void swell(vec2 p, float ang, float len, float amp, inout vec3 o, inout vec2 g) {
  vec2 d = vec2(cos(ang), sin(ang)); float k = 6.2831 / len, f = k * dot(d, p) + sqrt(4. * k) * uTime;
  o += vec3(d.x * amp * .7 * cos(f), amp * sin(f), d.y * amp * .7 * cos(f)); g += d * k * amp * cos(f);
}
void main() {
  vec3 p = position; p.xz += uEye.xz;
  float dist = length(p.xz - uEye.xz), fade = exp(-dist / 330.);
  vec2 q = p.xz + vec2(uTravel, 0.); vec3 o = vec3(0.); vec2 g = vec2(0.);
  swell(q, .35, 64., .42, o, g); swell(q, -.5, 39., .3, o, g); swell(q, 1.1, 23., .17, o, g);
  swell(q, .1, 14., .1, o, g); swell(q, -1.2, 9., .06, o, g);
  p += o * fade; vP = p; vG = g * fade; vCrest = o.y * fade;
  vMirror = uMirror * vec4(p.x, 0., p.z, 1.);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

export const seaFragment = /* glsl */ `
uniform sampler2D tRipple, tMirror; uniform float uTravel, uWake, uGlow; uniform vec3 uEye, uDeep, uScatter;
varying vec3 vP; varying vec2 vG; varying float vCrest; varying vec4 vMirror;
${sky}
vec2 ripple(vec2 p) { return texture2D(tRipple, p).rg - .5; }
void main() {
  vec3 V = uEye - vP; float dist = length(V); V /= dist;
  vec2 q = vP.xz + vec2(uTravel, 0.); float t = uTime;
  mat2 r = mat2(.8, .6, -.6, .8);
  vec2 g = ripple(q / 13. + t * vec2(.021, .013)) * 1.0 + ripple(r * q / 34. - t * vec2(.011, .006)) * .9 + ripple(r * r * q / 5.1 + t * vec2(-.03, .04)) * .55 * exp(-dist / 160.);
  float far = exp(-dist / 300.);
  // Long uneven streaks carry the far water, where the tiled ripples would start to repeat.
  vec2 streak = vec2(vnoise(q * vec2(.05, .012)), vnoise(q * vec2(.021, .07) + 9.)) - .5;
  vec2 grad = vG + g * mix(.02, .62, far) + streak * mix(.16, 0., far);
  vec3 N = normalize(vec3(-grad.x, 1., -grad.y));
  float ndv = max(dot(N, V), .02), F = .02 + .98 * pow(1. - ndv, 5.);
  vec3 R = reflect(-V, N); R.y = abs(R.y) + .01;
  vec3 refl = skyBase(normalize(R));
  vec2 m = vMirror.xy / vMirror.w + N.xz * vec2(.035, .09);
  vec4 ship = texture2D(tMirror, m); refl = mix(refl, ship.rgb, smoothstep(0., .4, ship.a) * .92);
  vec3 body = mix(uDeep, uScatter, clamp(.18 + vCrest * .38 + g.x * .5, 0., 1.) * (.45 + .55 * pow(1. - ndv, 2.)));
  vec3 c = mix(body, refl, F);
  vec3 H = normalize(V + uSun); float nh = max(dot(N, H), 0.);
  c += uSunColor * (pow(nh, 620.) * 7. + pow(nh, 90.) * .22) * (.35 + F * 2.);
  // Wake, in ship space: bow at +x, stern at -50.
  float x = vP.x, z = abs(vP.z), u = clamp((x + 50.) / 94., 0., 1.);
  float hb = 7. * (u < .66 ? 1. : pow(max(0., 1. - pow((u - .66) / .34, 2.)), 1.15)) * smoothstep(-.06, .05, (x + 50.) / 94.);
  float cell = texture2D(tRipple, q / 17.).a * .6 + texture2D(tRipple, r * q / 6.).a * .4;
  float along = max(0., 46. - x), hull = max(z - hb, 0.);
  float bow = exp(-hull * mix(1.6, .55, smoothstep(0., 60., along))) * smoothstep(47., 42., x) * exp(-along / 62.) * step(-52., x);
  float aft = max(0., -47. - x), width = 5.5 + aft * .085;
  float stern = smoothstep(width, width * .35, z) * smoothstep(0., 3., aft) * exp(-aft / 230.) * (.86 + .14 * sin(z * 1.4 + aft * .03));
  float arm = z - along * .31; float kelvin = exp(-arm * arm / (5. + along * .16)) * exp(-along / 150.) * smoothstep(4., 14., along) * .5;
  float foam = clamp(bow * 1.35 + stern + kelvin, 0., 1.) * uWake;
  foam = smoothstep(.98 - foam * .95, 1.25 - foam * .55, 1. - cell * .82 + foam * .22) * step(.02, foam);
  foam = max(foam, smoothstep(.95, 1.35, vCrest + g.y * .8) * smoothstep(.6, .2, cell) * .4 * far);
  c = mix(c, uHorizon * .55 + uSunColor * .22 + uScatter * .6, clamp(foam, 0., 1.) * .85);
  c += vec3(1., .62, .2) * uGlow * exp(-hull * .16) * step(-50., x) * step(x, 46.) * .05;
  c = mix(c, skyBase(normalize(vec3(-V.x, .004, -V.z))), 1. - exp(-pow(dist / 1250., 1.6)));
  gl_FragColor = vec4(c, .25);
}`;

export const chartVertex = /* glsl */ `
uniform sampler2D tRelief; varying vec2 vUv; varying vec3 vP;
void main() {
  vUv = uv; vec3 p = position; vec3 t = texture2D(tRelief, uv).rgb;
  p.y += t.r * t.r * 7.5 * smoothstep(.52, .47, t.g) - smoothstep(.5, .56, t.g) * .12;
  vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;
export const chartFragment = /* glsl */ `
uniform sampler2D tRelief; uniform vec2 uTexel; uniform vec3 uFocus, uEye, uPlaces[3]; uniform float uTime; varying vec2 vUv; varying vec3 vP;
float cut(float x, float w) { float a = fwidth(x); float t = abs(fract(x) - .5) * 2.; return mix(smoothstep(w + a * 1.6, w - a * 1.6, t), w, smoothstep(.35, .8, a)); }
float height(vec2 o) { return texture2D(tRelief, vUv + o * uTexel).r; }
void main() {
  vec3 t = texture2D(tRelief, vUv).rgb; float sea = (t.g - .5) * 96.;
  float land = smoothstep(.55, -.55, sea);
  vec2 g = vec2(height(vec2(1.5, 0.)) - height(vec2(-1.5, 0.)), height(vec2(0., 1.5)) - height(vec2(0., -1.5)));
  float shade = clamp(.42 + dot(g, vec2(-7., 6.)), 0., 1.);
  // Land: parallel engraved lines that ride the terrain and thicken on lit slopes.
  float lines = cut(vUv.y * 330., .16 + shade * .62);
  vec3 low = vec3(.02, .15, .09), high = vec3(.78, .5, .17);
  vec3 ink = mix(vec3(.018, .185, .098), high, smoothstep(.2, .8, t.r));
  vec3 cLand = mix(vec3(.006, .045, .034) + low * shade * .3, ink * (.4 + shade * 1.05), lines * .9);
  // Sea: the concentric waterlines of an engraved chart, easing away from each coast.
  float ring = cut(pow(max(sea, 0.), .72) * .62 - uTime * .045, .2) * exp(-max(sea, 0.) / 17.);
  vec3 cSea = mix(vec3(.004, .05, .036), vec3(.001, .017, .014), smoothstep(.1, .85, t.b));
  cSea += vec3(.03, .2, .12) * exp(-max(sea, 0.) / 9.) * .3 + vec3(.2, .5, .32) * ring * .42;
  vec3 c = mix(cSea, cLand, land);
  c += vec3(1., .66, .24) * exp(-sea * sea / .7) * .5;
  float d = length((vP.xz - uFocus.xz) * vec2(.8, 1.));
  // Each place the firm works in is lit from the map itself.
  for (int i = 0; i < 3; i++) { float r = length(vP.xz - uPlaces[i].xz); c += vec3(1., .6, .2) * exp(-r * r / 26.) * .3; }
  vec2 rim = min(vUv, 1. - vUv);
  c = mix(c, vec3(.0015, .016, .0125), max(smoothstep(24., 62., d), smoothstep(.09, 0., min(rim.x, rim.y))));
  gl_FragColor = vec4(c, .25);
}`;

export const routeVertex = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
export const routeFragment = /* glsl */ `
uniform float uTime, uDrawn, uSpeed; varying vec2 vUv;
void main() {
  if (vUv.x > uDrawn) discard;
  float w = fract(vUv.x * 2. - uTime * uSpeed), pulse = pow(w, 14.);
  gl_FragColor = vec4(vec3(1., .72, .3) * (.8 + pulse * 1.9), .25);
}`;

export const compositeFragment = /* glsl */ `
uniform sampler2D tSea, tSeaDepth, tChart, tBloom;
uniform vec2 uRes, uLens, uSunPx;
uniform float uDpr, uTime, uReal, uMap, uDark, uDraw, uFrame, uRose, uLensOn, uNear, uFar, uExposure;
uniform vec4 uShade; uniform vec3 uPaper, uInk, uGold, uShadeColor;
varying vec2 vUv;
${noise}
float depthAt(vec2 uv) { float z = texture2D(tSeaDepth, uv).x * 2. - 1.; return 2. * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
vec3 film(vec3 x) { x *= uExposure; x = (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14); return pow(clamp(x, 0., 1.), vec3(1. / 2.2)); }
// Coverage of a line set of pitch s, with w from 0 (bare paper) to 1 (solid ink).
float cut(float x, float s, float w) { float t = abs(fract(x / s) - .5) * 2., a = 1.5 / (s * uDpr); return smoothstep(w + a, w - a, t) * smoothstep(0., .06, w); }
float strand(float v, float y, float w) { return smoothstep(w + .8 / uDpr, w - .4 / uDpr, abs(v - y)); }

void main() {
  vec2 px = gl_FragCoord.xy / uDpr, size = uRes / uDpr;
  float cloud = fbm(px / 210.);
  float gate = clamp((uMap * 1.3 - clamp(cloud * .75 + length(vUv - .5) * .55, 0., 1.)) / .3, 0., 1.);
  vec4 s = uMap < .001 ? texture2D(tSea, vUv) : uMap > .999 ? texture2D(tChart, vUv) : mix(texture2D(tSea, vUv), texture2D(tChart, vUv), gate);
  vec3 col = film(s.rgb + texture2D(tBloom, vUv).rgb);
  float L = dot(col, vec3(.299, .587, .114)), code = s.a;
  col = max(mix(vec3(L), col, 1.16), 0.);

  // How real this pixel is: 0 is pure engraving, 1 is the photograph beneath it.
  float order = clamp(cloud * .55 + length((px - uSunPx) / size.y) * .42, 0., 1.);
  float real = clamp((uReal * 1.36 - order) / .36, 0., 1.);
  real *= 1. - .94 * smoothstep(0., .5, uMap) * smoothstep(1., .5, uMap);
  float lens = length(px - uLens) + (cloud - .5) * 70.;
  real = max(real, smoothstep(185., 40., lens) * uLensOn);

  float tone = mix(mix(.04, .74, smoothstep(.05, .92, 1. - L)), smoothstep(0., .8, L), uDark);
  float pitch = clamp(size.x / 290., 3.4, 5.);
  float wave = sin(px.x * .012 + cloud * 5.) * 3.;
  float a, b;
  if (code < .12) { a = px.y + wave * 2.; b = px.y * .5 + px.x * .86; tone *= .8; }
  else if (code < .4) { tone = max(tone, mix(.17, 0., uDark)); a = px.y + L * 9. + wave; b = px.y * .86 + px.x * .5; }
  else if (code < .6) { a = px.y * .94 + px.x * .34; b = px.y * .34 - px.x * .94; }
  else if (code < .8) { a = px.y * .5 + px.x * .87; b = px.y * .87 - px.x * .5; }
  else { a = px.y * .64 - px.x * .77; b = px.y * .77 + px.x * .64; }
  float sweep = clamp((uDraw * 1.7 - vUv.x * .45 - cloud * .3) / .5, 0., 1.);
  float swell = real * real * (3. - 2. * real);
  float w1 = mix(clamp(tone * 1.02 - .04, 0., .93) * sweep, 1.4, swell), w2 = mix(clamp((tone - .56) * 2.1, 0., .42) * sweep, 1.4, swell);
  float cover = max(cut(a, pitch, w1), cut(b, pitch * 1.12, w2));

  // A drawn contour where the ship breaks from what is behind it.
  if (uMap < .5 && real < .98) {
    vec2 e = 1.1 / size; float d = depthAt(vUv);
    float edge = abs(depthAt(vUv + vec2(e.x, 0.)) + depthAt(vUv - vec2(e.x, 0.)) - 2. * d) + abs(depthAt(vUv + vec2(0., e.y)) + depthAt(vUv - vec2(0., e.y)) - 2. * d);
    cover = max(cover, smoothstep(.012, .05, edge / d) * step(.42, code) * sweep * (1. - uDark));
  }

  float warm = smoothstep(.1, .34, col.r - col.b) * step(code, .4);
  vec3 ink = mix(uInk, uGold, warm);
  vec3 plate = mix(uPaper, ink, cover);

  // Guilloche rosette struck around the sun, in gold, as on a share certificate.
  if (uRose > .001 && code < .12) {
    vec2 q = px - uSunPx; float R = min(size.x * .8, size.y) * .42, k = length(q) / R, th = atan(q.y, q.x), g = 0.;
    for (int i = 0; i < 3; i++) {
      float f = float(i), n = 18. + f * 12., amp = .034 + f * .006, turn = uTime * .02 * (1. - 2. * mod(f, 2.)), a = .2 + f * .235, b = a + .19, wave = amp * sin(n * th + turn);
      for (int j = 0; j < 2; j++) { float rr = k + (j == 0 ? wave : -wave); g = max(g, cut(rr * R, max(R * .0235, 5.), .16) * step(a, rr) * step(rr, b)); g = max(g, strand(rr * R, a * R, .5) + strand(rr * R, b * R, .5)); }
    }
    g *= smoothstep(84., 150., size.y - px.y);
    plate = mix(plate, uGold, g * uRose * sweep * .85);
  }
  // The photograph rises inside the lines; the lines swell until no paper is left between them.
  vec3 c = mix(plate, mix(uPaper, col, cover), smoothstep(0., .34, real));
  c = mix(c, col, smoothstep(.7, 1., real));

  // Shade the side of the picture that carries words.
  float shade = max(max(uShade.x * smoothstep(.62, .02, vUv.x), uShade.y * smoothstep(.38, .98, vUv.x)), max(uShade.z * smoothstep(.72, .05, vUv.y), uShade.w * smoothstep(.55, 1., vUv.y)));
  shade *= real; c = c * (1. - shade) + uShadeColor * shade * .9;
  c *= mix(1., 1. - .32 * pow(length(vUv - .5) * 1.25, 2.6), real);

  // Interlaced certificate border. Its phase is mirrored at each corner so the mitres meet.
  if (uFrame > .001) {
    vec2 edge = min(px, size - px); bool side = edge.x < edge.y;
    float inset = mix(-44., size.x < 700. ? 8. : 14., uFrame), band = size.x < 700. ? 13. : 20.;
    float v = min(edge.x, edge.y) - inset, along = (side ? edge.y : edge.x) - inset, len = (side ? size.y : size.x) - inset * 2.;
    float period = len / max(2., floor(len / 46. + .5));
    if (v < band + 4.) {
      vec3 f = uPaper; float ph = 6.2831 * along / period, g = 0.;
      for (int i = 0; i < 6; i++) { float o = float(i) * 1.0472; g = max(g, strand(v, band * (.5 + .4 * cos(ph + o)), .42)); g = max(g, strand(v, band * (.5 + .4 * cos(ph - o)), .42)); }
      g = max(g, max(strand(v, 0., .7), strand(v, band, .7)));
      if (v < -.8) f = uPaper;
      float on = step(v, band + .8) * clamp(uDraw * 2. - .6, 0., 1.);
      c = mix(c, mix(f, uInk, g * step(-.9, v)), on);
    }
  }
  c += (hash(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * mix(.01, .018, real);
  gl_FragColor = vec4(c, 1.);
}`;

// Quarter-size glow: a threshold pass, then two separable blurs.
export const glowFragment = /* glsl */ `
uniform sampler2D tFrom, tOther; uniform vec2 uStep; uniform float uMap, uFirst; varying vec2 vUv;
void main() {
  if (uFirst > .5) {
    vec3 c = (uMap > .5 ? texture2D(tOther, vUv) : texture2D(tFrom, vUv)).rgb; float l = max(c.r, max(c.g, c.b));
    gl_FragColor = vec4(min(c, 3.5) * smoothstep(1.05, 2.2, l), 1.); return;
  }
  vec3 c = texture2D(tFrom, vUv).rgb * .1964;
  c += (texture2D(tFrom, vUv + uStep * 1.41).rgb + texture2D(tFrom, vUv - uStep * 1.41).rgb) * .2969;
  c += (texture2D(tFrom, vUv + uStep * 3.29).rgb + texture2D(tFrom, vUv - uStep * 3.29).rgb) * .0945;
  c += (texture2D(tFrom, vUv + uStep * 5.18).rgb + texture2D(tFrom, vUv - uStep * 5.18).rgb) * .0104;
  gl_FragColor = vec4(c, 1.);
}`;
