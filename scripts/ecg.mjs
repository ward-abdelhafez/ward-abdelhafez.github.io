// Draws the home page strip: a synthetic ECG at the standard paper scale
// (25 mm/s, 10 mm/mV, 4 px per mm, so 1 px = 10 ms), with each R peak marked
// and the RR interval in ms written between marks.
const WIDTH = 2600;
const BASE = 104;
const R_OFFSET = 21; // px from beat start to R peak
const BEAT = 'c3 0 3-6 6-6s3 6 6 6h4l2 4 3-52 3 60 2-12h6c6 0 8-13 13-13s6 13 10 13';
const BEAT_WIDTH = 55;

export function ecgStrip() {
  let x = -30;
  let d = `M${x} ${BASE}`;
  let ticks = '';
  let labels = '';
  let previous = null;
  for (let i = 0; x < WIDTH; i++) {
    const r = x + R_OFFSET;
    d += BEAT;
    ticks += `M${r} 22v10`;
    if (previous !== null) labels += `<text x="${(previous + r) / 2}" y="31">${(r - previous) * 10}</text>`;
    previous = r;
    // Slow variation in heart period, as breathing causes.
    const rr = Math.round(84 + 5 * Math.sin(i * 1.25) + 2 * Math.sin(i * 0.4));
    d += `h${rr - BEAT_WIDTH}`;
    x += rr;
  }
  return `<svg class="ecg" aria-hidden="true" focusable="false" width="100%" height="144">
<defs>
<pattern id="mm" width="4" height="4" patternUnits="userSpaceOnUse"><path class="mm" d="M4 0H0V4"/></pattern>
<pattern id="cm" width="20" height="20" patternUnits="userSpaceOnUse"><path fill="url(#mm)" d="M0 0h20v20H0z"/><path class="cm" d="M20 0H0V20"/></pattern>
</defs>
<rect width="100%" height="144" fill="url(#cm)"/>
<path class="trace" d="${d}"/>
<path class="tick" d="${ticks}"/>
<g class="rr">${labels}</g>
</svg>`;
}
