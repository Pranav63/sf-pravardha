type Props = { width: number; height: number; band: number };

/** The interlaced border of a share certificate. Every side starts from the same phase, so the strands meet at the mitres. */
export default function Guilloche({ width, height, band }: Props) {
  const sides: Array<[number, (s: number, v: number) => [number, number]]> = [
    [width, (s, v) => [s, v]], [height, (s, v) => [width - v, s]], [width, (s, v) => [width - s, height - v]], [height, (s, v) => [v, height - s]],
  ];
  let d = '';
  for (const [length, place] of sides) {
    const turns = Math.max(2, Math.round(length / (band * 2.3)));
    for (let strand = 0; strand < 12; strand++) {
      const offset = (strand % 6) * Math.PI / 3, way = strand < 6 ? 1 : -1;
      let pen = false;
      for (let s = 0; s <= length; s += 2.5) {
        const v = band * (.5 + .42 * Math.cos(s / length * turns * Math.PI * 2 + offset * way));
        if (v > Math.min(s, length - s) + .5) { pen = false; continue; }
        const [x, y] = place(s, v);
        d += `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
        pen = true;
      }
    }
  }
  return <svg className="guilloche" viewBox={`-1 -1 ${width + 2} ${height + 2}`} fill="none" stroke="currentColor" aria-hidden="true">
    <path d={d} strokeWidth=".8" />
    <rect width={width} height={height} strokeWidth="1.4" />
    <rect x={band} y={band} width={width - band * 2} height={height - band * 2} strokeWidth="1.4" />
  </svg>;
}
