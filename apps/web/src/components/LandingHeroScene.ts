/**
 * 首屏康定斯基场景。
 * 原实现是 Three.js：一整块平面跑重力场 shader，上面叠公转圆盘、月牙和细线。
 * 这里换成纯 Canvas 2D：常数、投影、配色、动效参数与原版一一对应，
 * 重力场用同一个公式在低分辨率下算出来再平滑放大——画面不变，但不再需要 WebGL。
 */

const S = 0.0134;
const CX = 268;
const CY = 260;
const px = (x: number) => (x - CX) * S;
const py = (y: number) => (CY - y) * S;

const CRESCENT = { x: 230, y: 200, R: 128, bite: 85, off: 46 };
const PHI = Math.PI * (135 / 180);
const CRESCENT_ROT = Math.PI / 18;

type CircleSpec = readonly [number, number, number, number, number?, number?, number?];

const CIRCLES: CircleSpec[] = [
  // x, y, r, color, 内圈暗孔半径（0 = 实心）
  [44, 41, 12, 0xd8c14a, 0],
  [58, 96, 24, 0xe070b4, 0],
  [388, 82, 20, 0xd9c74a, 0],
  [476, 66, 9, 0xe22338, 0],
  [444, 110, 12, 0xd07a3c, 0],
  [385, 162, 37, 0x34695d, 11, 1, 5], // 绿环
  [484, 266, 9, 0x0d37c5, 0],
  [478, 486, 8, 0x6f8fc0, 0],
  [432, 437, 8, 0xc9b94a, 0],
  [70, 416, 8, 0xa8403c, 0],
  [66, 291, 27, 0xb98ab0, 9, 4, -9], // 粉环
  [128, 300, 17, 0xd07a3c, 0],
  [160, 320, 17, 0xba4820, 0],
  [100, 350, 22, 0xd8c14a, 0],
  [140, 360, 22, 0xc0342c, 0],
  [80, 392, 6, 0xd06760, 0],
  [98, 440, 12, 0x5c6fa8, 0],
  [63, 462, 7, 0x8a7f70, 3],
  [190, 300, 7, 0x052188, 0],
  [222, 322, 20, 0x8f9fc0, 0],
  [204, 345, 18, 0x7a6aa0, 0],
  [270, 268, 30, 0xc08a3a, 0],
  [310, 262, 31, 0xc0703a, 0],
  [282, 222, 26, 0x79bf74, 0],
  [252, 228, 14, 0x05299f, 0],
  [305, 335, 32, 0x5c78b0, 0],
  [250, 318, 20, 0x304cb4, 0],
  [332, 288, 12, 0xcc508f, 0],
  [338, 292, 10, 0xf2559c, 0],
  [270, 408, 9, 0xc0703a, 0],
  [445, 372, 49, 0xc0aed0, 0],
  [425, 362, 14, 0x6f9ac0, 0],
  [448, 333, 6, 0xb7030e, 0],
  [390, 352, 11, 0xc08040, 0],
  [500, 370, 6, 0xc9b94a, 0],
  [418, 468, 9, 0xc31e36, 0],
  [325, 152, 16, 0x0626b2, 0],
];

const FOV = (26 * Math.PI) / 180;
const F = 1 / Math.tan(FOV / 2);
const CAM_Z = 9.5;
const TARGET = { x: 0.4, y: 0, z: 0 };

/** 重力场 shader 里的三个颜色和参数，原样搬过来（值直接写成 sRGB，和原来输出一致）。 */
const BAND = {
  mid: [17, 21, 29],
  outer: [25, 30, 40],
  black: [5, 7, 10],
  centerX: 0.4,
  centerY: 0.05,
  maxR: 4.2,
  eps: 0.02,
  gk: 0.16,
  gravity: 0.6,
};

const TAU = Math.PI * 2;
const MOON_R = CRESCENT.R * S;
const MOON = { x: px(CRESCENT.x), y: py(CRESCENT.y) };

const RIM_OUTER = CRESCENT.R * S + 0.02;
const RIM_INNER = RIM_OUTER - 0.047;
const RIM_SHIFT = 0.033;

const OMEGA_FAST = 0.5;
const OMEGA_SLOW = 0.2;
const OMEGA_SD = 0.09;
const SPLIT_T = 0.55;
const OMEGA_SWAY = 0.34;
const OMEGA_SWAY_RATE = 0.33;
const OMEGA_MIN = 0.1;
const OMEGA_MAX = 0.85;
const HOVER_OMEGA = 0.075;
const HOVER_SECONDS = 0.6;
const RAMP = 4.0;

const RING_COLOR = 'rgba(232, 226, 207, 0.045)';
const RIM_FAINT_COLOR = 'rgba(232, 226, 207, 0.1)';
const HALO_COLOR = 'rgba(232, 226, 207, 0.1)';
const RIM_FILL = '#e8e2cf';
const CRESCENT_FILL = '#0c29a0';
const DISK_RGB = '20,24,33';
const HOLE_FILL = '#0b0e14';
const DISC_ALPHA = 0.88;
const DISC_SOFT = 0.959;

interface Vec2 {
  x: number;
  y: number;
}

function clamp01(value: number) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function srgbToLinear(value: number) {
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(value: number) {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h / 6, s, l];
}

function hueToRgb(q: number, p: number, t: number) {
  let value = t;
  if (value < 0) value += 1;
  if (value > 1) value -= 1;
  if (value < 1 / 6) return p + (q - p) * 6 * value;
  if (value < 1 / 2) return q;
  if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l, l, l];
  const q = l <= 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [hueToRgb(q, p, h + 1 / 3), hueToRgb(q, p, h), hueToRgb(q, p, h - 1 / 3)];
}

/**
 * 原作的颜色饱和而且沉：源色从画上实测，这里只做一点点收敛。
 * Three.js 在 linear 空间里调 HSL 再转回 sRGB，这里复刻同一套换算。
 */
function mutedRgb(hex: number) {
  const r = srgbToLinear(((hex >> 16) & 255) / 255);
  const g = srgbToLinear(((hex >> 8) & 255) / 255);
  const b = srgbToLinear((hex & 255) / 255);
  const [h, s, l] = rgbToHsl(r, g, b);
  const [rr, gg, bb] = hslToRgb(h, s * 0.92, l * 0.96);
  return `${Math.round(linearToSrgb(rr) * 255)},${Math.round(linearToSrgb(gg) * 255)},${Math.round(linearToSrgb(bb) * 255)}`;
}

function rotate(point: Vec2, angle: number): Vec2 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos };
}

function crescentData(R: number, r: number, d: number, phi: number) {
  const cx = Math.cos(phi) * d;
  const cy = Math.sin(phi) * d;
  const x0 = (d * d + R * R - r * r) / (2 * d);
  const y0 = Math.sqrt(Math.max(R * R - x0 * x0, 0));
  const rot = (x: number, y: number): Vec2 => ({
    x: x * Math.cos(phi) - y * Math.sin(phi),
    y: x * Math.sin(phi) + y * Math.cos(phi),
  });
  const p1 = rot(x0, y0);
  const p2 = rot(x0, -y0);
  return {
    cx,
    cy,
    a1: Math.atan2(p1.y, p1.x),
    a2: Math.atan2(p2.y, p2.x),
    b1: Math.atan2(p1.y - cy, p1.x - cx),
    b2: Math.atan2(p2.y - cy, p2.x - cx),
  };
}

function arcPoints(cx: number, cy: number, rad: number, from: number, to: number, ccw: boolean, seg = 160) {
  let delta = to - from;
  if (ccw) {
    while (delta < 0) delta += TAU;
  } else {
    while (delta > 0) delta -= TAU;
  }
  const out: Vec2[] = [];
  for (let k = 0; k <= seg; k++) {
    const t = from + (delta * k) / seg;
    out.push({ x: cx + Math.cos(t) * rad, y: cy + Math.sin(t) * rad });
  }
  return out;
}

function crescentOutline(R: number, r: number, d: number, phi: number, seg = 160) {
  const { cx, cy, a1, a2, b1, b2 } = crescentData(R, r, d, phi);
  let ccw = true;
  let outer = arcPoints(0, 0, R, a1, a2, ccw, seg);
  if (Math.hypot(outer[seg >> 1].x - cx, outer[seg >> 1].y - cy) < r) {
    ccw = false;
    outer = arcPoints(0, 0, R, a1, a2, ccw, seg);
  }
  let inner = arcPoints(cx, cy, r, b2, b1, false, seg);
  if (Math.hypot(inner[seg >> 1].x, inner[seg >> 1].y) > R) inner = arcPoints(cx, cy, r, b2, b1, true, seg);
  return outer.concat(inner.slice(1));
}

interface Orbiter {
  radius: number;
  angle: number;
  dir: number;
  baseOmega: number;
  phase: number;
  breathRate: number;
  omega: number;
  colorFill: string;
  colorClear: string;
  dim: number;
  rimInner: number;
  hole: number;
  holeX: number;
  holeY: number;
}

interface Projected {
  x: number;
  y: number;
  scale: number;
}

export function mountTrailScene(host: HTMLDivElement): () => void {
  const canvas = document.createElement('canvas');
  canvas.className = 'scene';
  host.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return () => {};
  }

  const field = document.createElement('canvas');
  const fieldCtx = field.getContext('2d', { willReadFrequently: true });
  let fieldImage: ImageData | null = null;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let aspect = 1;
  let worldX = 0;
  let worldY = 0;
  let worldScale = 1;

  const cam = { x: 0, y: 0, z: CAM_Z };
  const axisX = [1, 0, 0];
  const axisY = [0, 1, 0];
  const axisZ = [0, 0, 1];

  // 重力场按格子算：格子 18 CSS px，再交给浏览器平滑放大。
  const FIELD_CELL = 18;
  let planeZ = -0.02 * 0.58;

  const circleX: number[] = [];
  const circleY: number[] = [];
  const circleR: number[] = [];
  for (const [gx, gy, gr] of CIRCLES) {
    circleX.push(px(gx));
    circleY.push(py(gy));
    circleR.push(gr * S);
  }

  const ringRadii = circleX.map((x, index) => Math.hypot(x - MOON.x, circleY[index] - MOON.y));

  // 月牙：先绕原点转，再平移到月亮位置。
  const crescentPoints: Vec2[] = crescentOutline(CRESCENT.R * S, CRESCENT.bite * S, CRESCENT.off * S, PHI)
    .map((point) => rotate(point, CRESCENT_ROT))
    .map((point) => ({ x: point.x + MOON.x, y: point.y + MOON.y }));

  // 月牙缺口处的三层暗盘（z 从远到近）。
  const biteAngle = PHI + CRESCENT_ROT;
  const biteR = CRESCENT.bite * S;
  const lensX = MOON.x + Math.cos(biteAngle) * CRESCENT.off * S;
  const lensY = MOON.y + Math.sin(biteAngle) * CRESCENT.off * S;
  const lensLayers: Array<{ k: number; alpha: number; z: number }> = [
    { k: 1.0, alpha: 0.46, z: -0.02 },
    { k: 0.94, alpha: 0.3, z: -0.015 },
    { k: 0.84, alpha: 0.26, z: -0.01 },
  ];

  const rimPosition = { x: MOON.x - 0.045, y: MOON.y + 0.045 };

  const CN = new Date(Date.now() + 8 * 3600 * 1000);
  const SEED = CN.getUTCFullYear() * 10000 + (CN.getUTCMonth() + 1) * 100 + CN.getUTCDate();

  function mulberry32(a: number) {
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const rand = mulberry32(SEED);

  function gauss() {
    let u = 0;
    let v = 0;
    while (u === 0) u = rand();
    while (v === 0) v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  }

  function meanOmega(radius: number, rMin: number, rMax: number) {
    const t = rMax > rMin ? clamp01((radius - rMin) / (rMax - rMin)) : 0;
    return t < SPLIT_T ? OMEGA_FAST : OMEGA_SLOW;
  }

  function sampleOmega(mu: number) {
    for (let k = 0; k < 64; k++) {
      const v = mu + OMEGA_SD * gauss();
      if (v >= OMEGA_MIN && v <= OMEGA_MAX) return v;
    }
    return mu;
  }

  const R_MIN = Math.min(...ringRadii);
  const R_MAX = Math.max(...ringRadii);
  const orbiters: Orbiter[] = [];

  CIRCLES.forEach(([gx, gy, gr, color, holeR, holeDx = 0, holeDy = 0], index) => {
    const radius = ringRadii[index];
    if (radius < 0.05) return;
    const phase0 = Math.atan2(py(gy) - MOON.y, px(gx) - MOON.x);
    const dir = index % 2 ? 1 : -1;
    const omega = sampleOmega(meanOmega(radius, R_MIN, R_MAX)) * dir;
    const localR = gr * S;
    const rgb = mutedRgb(color);
    orbiters.push({
      radius,
      angle: phase0,
      dir,
      baseOmega: omega,
      phase: rand() * TAU,
      breathRate: OMEGA_SWAY_RATE * (0.62 + rand() * 0.86),
      omega,
      colorFill: `rgba(${rgb},${DISC_ALPHA})`,
      colorClear: `rgba(${rgb},0)`,
      dim: localR,
      rimInner: gr <= 14 || color === 0x5c78b0 || color === 0x6f8fc0 ? Math.max(localR - 0.012, localR * 0.82) : -1,
      hole: holeR ? holeR * S : 0,
      holeX: holeDx * S,
      holeY: -holeDy * S,
    });
  });

  // 月牙的旋转是绕几何原点转的，所以描边和暗盘的位置都跟它一起算在本地坐标里。
  const rimSelf = { x: rimPosition.x, y: rimPosition.y };

  // 每个圆盘这一帧的屏幕位置，画三趟时复用。
  const spots = orbiters.map(() => ({ x: 0, y: 0, scale: 1, cx: 0, cy: 0 }));

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const projected: Projected = { x: 0, y: 0, scale: 1 };

  function project(lx: number, ly: number, lz: number, out: Projected) {
    const vx = lx * worldScale + worldX - cam.x;
    const vy = ly * worldScale + worldY - cam.y;
    const vz = lz * worldScale - cam.z;
    const xv = vx * axisX[0] + vy * axisX[1] + vz * axisX[2];
    const yv = vx * axisY[0] + vy * axisY[1] + vz * axisY[2];
    const zv = vx * axisZ[0] + vy * axisZ[1] + vz * axisZ[2];
    const depth = zv === 0 ? 0.0001 : -zv;
    const perWorld = ((height / 2) * F) / depth;
    out.x = width / 2 + perWorld * xv;
    out.y = height / 2 - perWorld * yv;
    out.scale = perWorld * worldScale;
    return out;
  }

  function updateCamera(t: number) {
    cam.x = Math.sin(t * 0.12) * 0.5;
    cam.y = Math.cos(t * 0.09) * 0.3;
    let zx = cam.x - TARGET.x;
    let zy = cam.y - TARGET.y;
    let zz = cam.z - TARGET.z;
    const zl = Math.hypot(zx, zy, zz);
    zx /= zl;
    zy /= zl;
    zz /= zl;
    // x = normalize(cross(up, z))，up = (0, 1, 0)
    let xx = zz;
    let xz = -zx;
    const xl = Math.hypot(xx, xz);
    xx /= xl;
    xz /= xl;
    // y = cross(z, x)
    const yx = zy * xz - zz * 0;
    const yy = zz * xx - zx * xz;
    const yz = zx * 0 - zy * xx;
    axisX[0] = xx;
    axisX[1] = 0;
    axisX[2] = xz;
    axisY[0] = yx;
    axisY[1] = yy;
    axisY[2] = yz;
    axisZ[0] = zx;
    axisZ[1] = zy;
    axisZ[2] = zz;
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    aspect = w / h;
    const narrow = aspect < 1.05;
    worldX = (narrow ? 0 : 1.55) + 0.1;
    worldY = narrow ? 0.5 : -0.05;
    worldScale = narrow ? 0.46 : 0.58;
    // 竖屏以可用宽度限制月牙直径，避免长屏放大后裁掉左侧。
    const layout = getComputedStyle(canvas).getPropertyValue('--scene-layout').trim();
    const viewHeight = (2 * CAM_Z) / F;
    if (layout === 'portrait') {
      worldScale = Math.min(0.36, (aspect * 0.49 * viewHeight) / (2 * MOON_R));
      worldX = TARGET.x - MOON.x * worldScale - 0.08 * aspect * viewHeight;
      worldY = 0.17 * viewHeight - MOON.y * worldScale;
    } else if (layout === 'landscape') {
      worldScale = Math.min(0.4, (aspect * 0.23 * viewHeight) / (2 * MOON_R));
      worldX = TARGET.x - MOON.x * worldScale + 0.25 * aspect * viewHeight;
      worldY = -0.02 * viewHeight - MOON.y * worldScale;
    }
    planeZ = -0.02 * worldScale;
    const fw = Math.max(2, Math.ceil(w / FIELD_CELL));
    const fh = Math.max(2, Math.ceil(h / FIELD_CELL));
    field.width = fw;
    field.height = fh;
    fieldImage = fieldCtx?.createImageData(fw, fh) ?? null;
  }

  /** 把屏幕像素反推回平面本地坐标，再按 shader 公式算重力场。 */
  function updateField() {
    if (!fieldCtx || !fieldImage) return;
    const data = fieldImage.data;
    const fw = field.width;
    const fh = field.height;
    const cellW = width / fw;
    const cellH = height / fh;
    const zPlane = planeZ;
    const moon = MOON;
    const midR = BAND.mid[0];
    const midG = BAND.mid[1];
    const midB = BAND.mid[2];
    const outR = BAND.outer[0];
    const outG = BAND.outer[1];
    const outB = BAND.outer[2];
    const blkR = BAND.black[0];
    const blkG = BAND.black[1];
    const blkB = BAND.black[2];
    const count = circleX.length;
    let index = 0;
    for (let gy = 0; gy < fh; gy++) {
      const sy = (gy + 0.5) * cellH;
      const ndcY = 1 - (sy / height) * 2;
      const dyTerm = ndcY / F;
      for (let gx = 0; gx < fw; gx++) {
        const sx = (gx + 0.5) * cellW;
        const ndcX = (sx / width) * 2 - 1;
        const dxTerm = (ndcX * aspect) / F;
        const denom = axisX[2] * dxTerm + axisY[2] * dyTerm - axisZ[2];
        const t = (zPlane - cam.z) / denom;
        const wx = cam.x + (axisX[0] * dxTerm + axisY[0] * dyTerm - axisZ[0]) * t;
        const wy = cam.y + (axisX[1] * dxTerm + axisY[1] * dyTerm - axisZ[1]) * t;
        const lx = (wx - worldX) / worldScale;
        const ly = (wy - worldY) / worldScale;

        // 1. 位置项：中心更深，四周略亮
        const posR = clamp01(Math.hypot(lx - BAND.centerX, ly - BAND.centerY) / BAND.maxR);
        const mix = posR * posR * (3 - 2 * posR);
        const baseR = midR + (outR - midR) * mix;
        const baseG = midG + (outG - midG) * mix;
        const baseB = midB + (outB - midB) * mix;

        // 2. 引力项：1/d² 求和，越近越接近 1
        let d = Math.hypot(lx - moon.x, ly - moon.y) - MOON_R;
        if (d < 0) d = 0;
        let w = 1 / (d * d + BAND.eps);
        for (let i = 0; i < count; i++) {
          let di = Math.hypot(lx - circleX[i], ly - circleY[i]) - circleR[i];
          if (di < 0) di = 0;
          w += 1 / (di * di + BAND.eps);
        }

        // 3. 压回 0…1 后与黑蓝插值
        const g = clamp01(1 - Math.exp(-w * BAND.gk)) * BAND.gravity;
        data[index++] = baseR + (blkR - baseR) * g;
        data[index++] = baseG + (blkG - baseG) * g;
        data[index++] = baseB + (blkB - baseB) * g;
        data[index++] = 255;
      }
    }
    fieldCtx.putImageData(fieldImage, 0, 0);
  }

  function strokeCircle(cx: number, cy: number, radius: number, color: string, lineWidth: number) {
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  function fillCircle(cx: number, cy: number, radius: number, color: string) {
    if (!ctx) return;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function draw() {
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (fieldImage) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(field, 0, 0, width, height);
    }

    // 1. 公转轨道细线（固定不动）
    const oneDevicePixel = 1 / dpr;
    project(MOON.x, MOON.y, -0.01, projected);
    const ringX = projected.x;
    const ringY = projected.y;
    const ringScale = projected.scale;
    for (const radius of ringRadii) {
      strokeCircle(ringX, ringY, radius * ringScale, RING_COLOR, oneDevicePixel);
    }

    // 2. 月牙缺口处的暗盘（在月牙后面）
    for (const layer of lensLayers) {
      project(lensX, lensY, layer.z, projected);
      fillCircle(projected.x, projected.y, biteR * layer.k * projected.scale, `rgba(${DISK_RGB},${layer.alpha})`);
    }

    // 3. 月牙本体
    ctx.beginPath();
    for (let i = 0; i < crescentPoints.length; i++) {
      project(crescentPoints[i].x, crescentPoints[i].y, 0, projected);
      if (i === 0) ctx.moveTo(projected.x, projected.y);
      else ctx.lineTo(projected.x, projected.y);
    }
    ctx.closePath();
    ctx.fillStyle = CRESCENT_FILL;
    ctx.fill();

    // 4. 月牙外面那圈极淡的环
    project(MOON.x, MOON.y, 0, projected);
    strokeCircle(projected.x, projected.y, (CRESCENT.R * S + 0.02) * projected.scale, RIM_FAINT_COLOR, 0.04 * projected.scale);

    // 5. 圆盘相关的三趟，顺序照原场景的 renderOrder 来：
    //    细边（renderOrder 0，先画、被圆盘压住）→ 圆盘（2）→ 内孔（0，但写入深度，压在圆盘上）。
    for (let i = 0; i < orbiters.length; i++) {
      const orbiter = orbiters[i];
      const cx = MOON.x + Math.cos(orbiter.angle) * orbiter.radius;
      const cy = MOON.y + Math.sin(orbiter.angle) * orbiter.radius;
      project(cx, cy, 0.03, projected);
      spots[i].x = projected.x;
      spots[i].y = projected.y;
      spots[i].scale = projected.scale;
      spots[i].cx = cx;
      spots[i].cy = cy;
    }

    for (let i = 0; i < orbiters.length; i++) {
      const orbiter = orbiters[i];
      if (orbiter.rimInner < 0) continue;
      const spot = spots[i];
      const outer = orbiter.dim * spot.scale;
      const inner = orbiter.rimInner * spot.scale;
      if (outer - inner < 0.05) continue;
      strokeCircle(spot.x, spot.y, (inner + outer) / 2, 'rgba(232, 226, 214, 0.42)', outer - inner);
    }

    for (let i = 0; i < orbiters.length; i++) {
      const orbiter = orbiters[i];
      const spot = spots[i];
      const radius = orbiter.dim * spot.scale;
      if (radius < 0.2) continue;
      // 圆盘带一点点软边：原作用是 alphaMap，边缘 4% 渐隐。
      const gradient = ctx.createRadialGradient(spot.x, spot.y, radius * DISC_SOFT, spot.x, spot.y, radius);
      gradient.addColorStop(0, orbiter.colorFill);
      gradient.addColorStop(1, orbiter.colorClear);
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, radius, 0, TAU);
      ctx.fillStyle = gradient;
      ctx.fill();
    }

    for (let i = 0; i < orbiters.length; i++) {
      const orbiter = orbiters[i];
      if (orbiter.hole <= 0) continue;
      const spot = spots[i];
      project(spot.cx + orbiter.holeX, spot.cy + orbiter.holeY, 0.032, projected);
      fillCircle(projected.x, projected.y, orbiter.hole * projected.scale, HOLE_FILL);
    }

    // 6. 月牙的亮边：先一层淡晕，再一圈实心月牙环
    project(rimSelf.x, rimSelf.y, 0.02, projected);
    strokeCircle(projected.x, projected.y, (RIM_OUTER + 0.02) * projected.scale, HALO_COLOR, 0.12 * projected.scale);

    project(rimSelf.x, rimSelf.y, 0.02, projected);
    ctx.beginPath();
    ctx.arc(projected.x, projected.y, RIM_OUTER * projected.scale, 0, TAU);
    project(rimSelf.x + RIM_SHIFT, rimSelf.y - RIM_SHIFT, 0.02, projected);
    ctx.arc(projected.x, projected.y, RIM_INNER * projected.scale, 0, TAU);
    ctx.fillStyle = RIM_FILL;
    ctx.fill('evenodd');
  }

  let disposed = false;
  let raf = 0;
  let t = 0;
  let elapsed = 0;
  let last = performance.now();
  let blend = 0;
  let hovering = false;
  let inView = true;
  let frameCount = 0;

  const observer = typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver((entries) => { inView = entries[0]?.isIntersecting ?? true; }, { rootMargin: '160px' })
    : null;
  observer?.observe(canvas);

  const onPointerMove = (event: PointerEvent) => {
    if (!inView) {
      if (hovering) {
        hovering = false;
        canvas.style.cursor = 'default';
      }
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    project(MOON.x, MOON.y, 0.03, projected);
    const dx = sx - projected.x;
    const dy = sy - projected.y;
    const radius = CRESCENT.R * S * 1.04 * projected.scale;
    hovering = dx * dx + dy * dy < radius * radius;
    const next = hovering ? 'grab' : 'default';
    if (canvas.style.cursor !== next) canvas.style.cursor = next;
  };

  const onPointerLeave = () => {
    hovering = false;
  };

  function frame(now: number) {
    if (disposed) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!inView || document.hidden) {
      raf = requestAnimationFrame(frame);
      return;
    }
    t += dt;
    elapsed += dt;
    const ramp = clamp01((elapsed - 0) / RAMP);
    const ease = ramp * ramp * (3 - 2 * ramp);
    const goal = hovering ? 1 : 0;
    const step = dt / HOVER_SECONDS;
    blend += Math.sign(goal - blend) * Math.min(Math.abs(goal - blend), step);

    for (const orbiter of orbiters) {
      const breath = 1 + OMEGA_SWAY * Math.sin(t * orbiter.breathRate + orbiter.phase);
      const base = orbiter.baseOmega * breath;
      orbiter.omega = base + (HOVER_OMEGA * orbiter.dir - base) * blend;
      orbiter.angle += orbiter.omega * dt * ease;
    }

    updateCamera(t);
    frameCount += 1;
    // 场是按相机投影算的；相机每个周期只挪几个像素，隔几帧更新就够，省下每帧的逐格计算。
    if (frameCount % 3 === 1) updateField();
    draw();
    raf = requestAnimationFrame(frame);
  }

  const onResize = () => {
    resize();
    updateCamera(t);
    updateField();
    draw();
  };

  const sizeObserver = new ResizeObserver(onResize);
  sizeObserver.observe(canvas);
  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerleave', onPointerLeave);
  resize();
  updateCamera(t);
  updateField();
  draw();
  if (!reduce) raf = requestAnimationFrame(frame);

  return () => {
    disposed = true;
    cancelAnimationFrame(raf);
    observer?.disconnect();
    sizeObserver.disconnect();
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', onPointerLeave);
    canvas.remove();
  };
}
