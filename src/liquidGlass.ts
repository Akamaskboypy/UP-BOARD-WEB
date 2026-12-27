// Liquid glass: makes an element bend what is behind it at its edges, like a real lens.
//
// CSS blur alone gives flat frosted glass. Chromium (so the Android app too) also accepts an SVG
// filter as a backdrop-filter, and feDisplacementMap can shift each pixel by an amount read from an
// image. We draw that image for the element's exact size: near the rim it points inwards, the way a
// rounded glass edge pulls in what lies under it, and in the middle it does nothing.
//
// Use it as a React ref: <nav className="glass" ref={glassRef}>. Where it isn't supported (Safari,
// Firefox) the .glass class still gives blurred glass on its own.

interface Lens {
  /** Width of the curved rim, in px */
  bezel: number;
  /** How far the rim pulls the picture inwards, in px */
  depth: number;
  /** Softening of what is behind the glass, in px */
  blur: number;
  saturate: number;
}

const SVG = 'http://www.w3.org/2000/svg';
const supported =
  typeof window !== 'undefined' &&
  /Chrome\//.test(navigator.userAgent) &&
  !!window.CSS?.supports?.('backdrop-filter', 'url(#g)');

/** The displacement picture for a w x h rounded rectangle: red moves sideways, green up and down */
function lensMap(w: number, h: number, radius: number, bezel: number): string {
  // Half size is plenty: the rim is a smooth ramp and the filter stretches it back
  const s = 0.5;
  const cw = Math.max(2, Math.round(w * s)), ch = Math.max(2, Math.round(h * s));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(cw, ch);
  const hw = w / 2, hh = h / 2;
  const r = Math.min(radius, hw, hh);
  const b = Math.min(bezel, hw, hh);
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const px = (x + 0.5) / s - hw, py = (y + 0.5) / s - hh;
      const qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
      // Distance to the edge, and the direction pointing out of the shape
      let dist: number, nx: number, ny: number;
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy) || 1;
        dist = r - l;
        nx = (qx / l) * Math.sign(px);
        ny = (qy / l) * Math.sign(py);
      } else if (qx > qy) {
        dist = r - qx;
        nx = Math.sign(px);
        ny = 0;
      } else {
        dist = r - qy;
        nx = 0;
        ny = Math.sign(py);
      }
      const t = Math.min(1, Math.max(0, dist / b));
      // A rounded rim: bends most at the very edge, not at all where it meets the middle
      const m = (1 - t) ** 2 * (1 + 2 * t);
      const i = (y * cw + x) * 4;
      img.data[i] = Math.round(127.5 - nx * m * 127.5);
      img.data[i + 1] = Math.round(127.5 - ny * m * 127.5);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

let defs: SVGSVGElement | null = null;
let nextId = 0;

function node(name: string, attrs: Record<string, string | number>, parent: Element): SVGElement {
  const n = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  parent.appendChild(n);
  return n;
}

function attach(el: HTMLElement, lens: Lens): () => void {
  if (!defs) {
    defs = document.createElementNS(SVG, 'svg');
    defs.setAttribute('aria-hidden', 'true');
    defs.setAttribute('width', '0');
    defs.setAttribute('height', '0');
    defs.style.position = 'absolute';
    document.body.appendChild(defs);
  }
  let filter: SVGElement | null = null;
  let size = '';
  const build = () => {
    const w = el.offsetWidth, h = el.offsetHeight;
    if (!w || !h) return;
    const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
    const key = `${w}x${h}x${radius}`;
    if (key === size) return;
    size = key;
    // A new id each time: Chromium keeps showing the old filter if one is edited in place
    const id = `lg-${nextId++}`;
    const next = node('filter', { id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }, defs!);
    node('feImage', { href: lensMap(w, h, radius, lens.bezel), x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }, next);
    if (lens.blur) node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: lens.blur, result: 'soft' }, next);
    node('feDisplacementMap', { in: lens.blur ? 'soft' : 'SourceGraphic', in2: 'map', scale: lens.depth * 2, xChannelSelector: 'R', yChannelSelector: 'G', result: 'bent' }, next);
    node('feColorMatrix', { in: 'bent', type: 'saturate', values: lens.saturate }, next);
    el.style.setProperty('--lens', `url(#${id})`);
    filter?.remove();
    filter = next;
  };
  const obs = new ResizeObserver(build);
  obs.observe(el);
  build();
  return () => {
    obs.disconnect();
    filter?.remove();
    el.style.removeProperty('--lens');
  };
}

/**
 * For bars, pills and round buttons that float over the page. Don't put one inside another: the
 * browser then lays the bent picture over the original instead of replacing it, and both show.
 */
export const glassRef = (el: HTMLElement | null) =>
  el && supported ? attach(el, { bezel: 20, depth: 24, blur: 3, saturate: 1.5 }) : undefined;
