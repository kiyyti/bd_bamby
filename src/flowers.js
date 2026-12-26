// สวนดอกไม้ วาดสดด้วย Canvas: ก้านงอก ใบกาง กลีบคลี่ทีละชั้น
// กลีบทุกแบบวาดเก็บไว้เป็นภาพครั้งเดียว และดอกที่บานเต็มที่แล้วใช้ภาพสำเร็จ จึงลื่นแม้มีหลายสิบดอก

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

// สุ่มแบบกำหนดเลขตั้งต้น สวนจะออกมาสวยเหมือนเดิมทุกครั้ง
function seeded(seed) {
  let s = seed;
  return (a = 0, b = 1) => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return a + (s / 4294967296) * (b - a);
  };
}

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.ceil(w);
  c.height = Math.ceil(h);
  return [c, c.getContext("2d")];
}

// ---------- กลีบ: โคนอยู่กลางล่าง ปลายอยู่บน ----------
const PW = 220, PH = 250, BASE = 236;

const OUTLINES = {
  // กลีบโบตั๋น กว้าง ปลายหยัก
  peony(c) {
    c.moveTo(110, BASE);
    c.bezierCurveTo(62, 212, 14, 150, 20, 88);
    c.bezierCurveTo(24, 48, 48, 30, 66, 32);
    c.bezierCurveTo(78, 14, 98, 18, 110, 28);
    c.bezierCurveTo(124, 14, 144, 16, 154, 32);
    c.bezierCurveTo(176, 30, 198, 50, 200, 88);
    c.bezierCurveTo(206, 150, 158, 212, 110, BASE);
  },
  // กลีบเดซี่ เรียวยาว
  daisy(c) {
    c.moveTo(110, BASE);
    c.bezierCurveTo(86, 190, 70, 90, 84, 40);
    c.bezierCurveTo(90, 18, 104, 16, 110, 26);
    c.bezierCurveTo(116, 16, 130, 18, 136, 40);
    c.bezierCurveTo(150, 90, 134, 190, 110, BASE);
  },
  // กลีบคอสมอส บานออก ปลายสามหยัก
  cosmos(c) {
    c.moveTo(110, BASE);
    c.bezierCurveTo(88, 206, 34, 130, 36, 62);
    c.bezierCurveTo(38, 38, 56, 22, 70, 34);
    c.bezierCurveTo(82, 12, 100, 12, 110, 26);
    c.bezierCurveTo(120, 12, 138, 12, 150, 34);
    c.bezierCurveTo(164, 22, 182, 38, 184, 62);
    c.bezierCurveTo(186, 130, 132, 206, 110, BASE);
  },
  // กลีบลิลลี่ ปลายแหลม
  lily(c) {
    c.moveTo(110, BASE);
    c.bezierCurveTo(74, 206, 50, 142, 68, 88);
    c.bezierCurveTo(78, 54, 98, 34, 112, 10);
    c.bezierCurveTo(124, 36, 144, 56, 152, 88);
    c.bezierCurveTo(170, 142, 146, 206, 110, BASE);
  },
};

function makePetal(kind, [deep, mid, light], { spots = false } = {}) {
  const [cv, c] = makeCanvas(PW, PH);
  const path = new Path2D();
  OUTLINES[kind](path);

  // เงานุ่ม ๆ รอบกลีบ ทำให้กลีบที่ซ้อนกันดูมีมิติ
  c.save();
  c.shadowColor = "rgba(96, 6, 62, 0.5)";
  c.shadowBlur = 12;
  c.fillStyle = mid;
  c.fill(path);
  c.restore();

  c.save();
  c.clip(path);
  const body = c.createLinearGradient(0, BASE, 0, 14);
  body.addColorStop(0, deep);
  body.addColorStop(0.42, mid);
  body.addColorStop(0.86, light);
  body.addColorStop(1, light);
  c.fillStyle = body;
  c.fillRect(0, 0, PW, PH);

  // ข้างกลีบเข้ม กลางกลีบสว่าง เหมือนกลีบโค้ง
  const curve = c.createLinearGradient(16, 0, 204, 0);
  curve.addColorStop(0, "rgba(190, 20, 100, 0.26)");
  curve.addColorStop(0.36, "rgba(255, 255, 255, 0.16)");
  curve.addColorStop(0.6, "rgba(255, 255, 255, 0.04)");
  curve.addColorStop(1, "rgba(190, 20, 100, 0.32)");
  c.fillStyle = curve;
  c.fillRect(0, 0, PW, PH);

  // ลายเส้นบนกลีบ
  c.lineWidth = 1.2;
  for (let i = -5; i <= 5; i++) {
    c.strokeStyle = i % 2 ? "rgba(255, 255, 255, 0.16)" : "rgba(90, 0, 60, 0.13)";
    c.beginPath();
    c.moveTo(110, BASE);
    c.bezierCurveTo(110 + i * 8, 170, 110 + i * 19, 110, 110 + i * 15, 26);
    c.stroke();
  }
  if (spots) {
    const r = seeded(9);
    c.fillStyle = "rgba(140, 10, 60, 0.6)";
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.arc(110 + r(-26, 26), r(110, 205), r(1.4, 3), 0, TAU);
      c.fill();
    }
  }
  c.restore();

  // ขอบกลีบรับแสงจันทร์
  c.lineWidth = 2;
  const rim = c.createLinearGradient(0, 14, 0, 150);
  rim.addColorStop(0, "rgba(255, 255, 255, 0.75)");
  rim.addColorStop(1, "rgba(255, 255, 255, 0)");
  c.strokeStyle = rim;
  c.stroke(path);
  return cv;
}

// ---------- ชนิดดอก ----------
const PALETTES = {
  blush: ["#c91f63", "#fb7fae", "#ffd3e4"],
  coral: ["#cf3048", "#ff8570", "#ffd2bd"],
  lilac: ["#6d3fb0", "#b591ec", "#f0e4ff"],
  cream: ["#e0a06a", "#ffe2bd", "#fffaf0"],
  magenta: ["#8d1463", "#e0489c", "#ffb8dc"],
  white: ["#c9c3e6", "#f4f1ff", "#ffffff"],
  sky: ["#4660b8", "#93aef0", "#e6eeff"],
  butter: ["#dd8f1f", "#ffd15c", "#fff2b8"],
};

function buildVariant(type, color, seed) {
  const r = seeded(seed);
  const palette = PALETTES[color];
  const petals = [];
  const ring = (kind, n, len, width, delay, turn = 0, opts) => {
    const sprite = makePetal(kind, opts?.palette ?? palette, opts);
    for (let i = 0; i < n; i++) {
      petals.push({
        sprite,
        angle: turn + (i / n) * TAU + r(-0.09, 0.09),
        len: len * r(0.94, 1.06),
        width: width * r(0.92, 1.08),
        delay: delay + r(0, 0.08),
      });
    }
  };
  const [deep, mid, light] = palette;

  let center;
  if (type === "peony") {
    // หลายชั้น ชั้นในสีเข้มกว่าและตั้งขึ้นกว่า
    ring("peony", 8, 1, 1.02, 0, 0);
    ring("peony", 8, 0.88, 0.92, 0.08, GOLDEN);
    ring("peony", 7, 0.73, 0.8, 0.17, GOLDEN * 2, { palette: [deep, mid, mix(mid, light, 0.75)] });
    ring("peony", 7, 0.57, 0.66, 0.26, GOLDEN * 3, { palette: [deep, mid, mix(mid, light, 0.55)] });
    ring("peony", 6, 0.42, 0.52, 0.35, GOLDEN * 4, { palette: [deep, mix(deep, mid, 0.75), mix(mid, light, 0.4)] });
    ring("peony", 5, 0.27, 0.38, 0.43, GOLDEN * 5, { palette: [deep, mix(deep, mid, 0.6), mid] });
    center = { r: 0.1, color: "#ffd66b", dark: "#c9742a", dots: 18, spread: 0.13 };
  } else if (type === "daisy") {
    ring("daisy", 17, 1, 0.62, 0, 0);
    ring("daisy", 15, 0.88, 0.56, 0.12, 0.18);
    center = { r: 0.25, color: "#ffcf3f", dark: "#d97f12", dots: 60, spread: 0.23 };
  } else if (type === "cosmos") {
    ring("cosmos", 8, 1, 0.94, 0, 0);
    center = { r: 0.15, color: "#ffd24a", dark: "#b8611b", dots: 34, spread: 0.18 };
  } else {
    ring("lily", 3, 1, 0.92, 0, 0.5, { spots: true });
    ring("lily", 3, 0.97, 0.84, 0.12, 0.5 + TAU / 6, { spots: true });
    center = { r: 0.05, color: "#d8f0a8", dark: "#7a9a4a", dots: 0, spread: 0, stamens: 6 };
  }
  center.seeds = Array.from({ length: center.dots }, (_, i) => {
    const d = Math.sqrt((i + 0.5) / center.dots) * center.spread;
    return [Math.cos(i * GOLDEN) * d, Math.sin(i * GOLDEN) * d, r(0.6, 1)];
  });
  const variant = { type, petals, center, glow: mid };
  // ภาพสำเร็จของดอกที่บานเต็มที่
  const size = 520;
  const [cv, c] = makeCanvas(size, size);
  c.translate(size / 2, size / 2);
  drawHead(c, variant, 1, size / 2.3);
  variant.full = cv;
  return variant;
}

function mix(a, b, t) {
  const p = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
}

// วาดหัวดอก bloom: 0 = ตูม, 1 = บานเต็มที่
function drawHead(c, { petals, center }, bloom, R) {
  for (const p of petals) {
    const t = clamp((bloom - p.delay) / 0.5);
    if (t <= 0) continue;
    const open = easeBack(t);
    const len = p.len * R * (0.25 + 0.75 * open);
    const wide = p.width * R * (0.22 + 0.78 * open) * (PW / PH);
    c.save();
    c.rotate(p.angle + (1 - open) * 0.9);
    c.globalAlpha = Math.min(1, t * 4);
    c.drawImage(p.sprite, -wide / 2, -len * (BASE / PH), wide, len);
    c.restore();
  }

  const t = easeOut(clamp((bloom - 0.35) / 0.45));
  if (t <= 0) return;
  if (center.stamens) {
    for (let i = 0; i < center.stamens; i++) {
      const a = (i / center.stamens) * TAU + 0.2;
      const x = Math.cos(a) * R * 0.4 * t, y = Math.sin(a) * R * 0.4 * t;
      c.strokeStyle = "#e9f5c6";
      c.lineWidth = R * 0.018;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(x * 0.5 - y * 0.2, y * 0.5 + x * 0.2, x, y);
      c.stroke();
      c.fillStyle = "#c4561f";
      c.beginPath();
      c.ellipse(x, y, R * 0.055, R * 0.026, a + 1.3, 0, TAU);
      c.fill();
    }
  }
  const g = c.createRadialGradient(-R * 0.03, -R * 0.04, 0, 0, 0, center.r * R * t + 0.01);
  g.addColorStop(0, center.color);
  g.addColorStop(1, center.dark);
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, center.r * R * t, 0, TAU);
  c.fill();
  for (const [x, y, s] of center.seeds) {
    c.fillStyle = s > 0.8 ? "#fff0a8" : center.color;
    c.beginPath();
    c.arc(x * R * t, y * R * t, R * 0.02 * s, 0, TAU);
    c.fill();
  }
}

function makeLeaf() {
  const [cv, c] = makeCanvas(90, 240);
  const g = c.createLinearGradient(0, 230, 90, 0);
  g.addColorStop(0, "#0d3b3a");
  g.addColorStop(0.6, "#2a7a5e");
  g.addColorStop(1, "#8fd3a0");
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(45, 236);
  c.bezierCurveTo(-4, 170, 4, 70, 48, 4);
  c.bezierCurveTo(92, 70, 88, 172, 45, 236);
  c.fill();
  c.strokeStyle = "rgba(220, 255, 220, 0.35)";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(45, 232);
  c.quadraticCurveTo(40, 120, 48, 12);
  c.stroke();
  return cv;
}

function makeGlow(color) {
  const [cv, c] = makeCanvas(128, 128);
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return cv;
}

export function createGarden(canvas, { onBloom } = {}) {
  const ctx = canvas.getContext("2d");
  const rand = seeded(20261228);
  const fx = { alpha: 0, storm: 0 };

  const V = [
    ["peony", "blush"], ["peony", "coral"], ["peony", "cream"], ["peony", "magenta"], ["peony", "lilac"],
    ["daisy", "white"], ["cosmos", "blush"], ["cosmos", "lilac"], ["cosmos", "magenta"], ["cosmos", "white"],
    ["lily", "blush"], ["lily", "white"], ["cosmos", "sky"], ["daisy", "butter"],
  ].map(([type, color], i) => buildVariant(type, color, i * 97 + 5));
  const byType = (type) => V.filter((v) => v.type === type);
  const leaf = makeLeaf();
  const glows = new Map(V.map((v) => [v, makeGlow(v.glow)]));
  const spark = makeGlow("#ffe9a0");
  const loose = [
    makePetal("peony", PALETTES.blush), makePetal("cosmos", PALETTES.magenta),
    makePetal("peony", PALETTES.cream), makePetal("cosmos", PALETTES.lilac),
  ];

  let w, h, dpr;
  let clock = 0;
  const flowers = [];

  // x, y = ตำแหน่งหัวดอก (สัดส่วนของจอ), size = รัศมี (สัดส่วนของด้านสั้น)
  const plant = (variant, x, y, size, start, { speed = 1, depth = 1, loud = false } = {}) => {
    const r = rand;
    flowers.push({
      variant, x, y, size, start, speed, depth, loud,
      root: x + r(-0.03, 0.03),
      bend: r(-0.05, 0.05),
      phase: r(0, TAU),
      sway: r(0.7, 1.2),
      tilt: r(-0.28, 0.28),
      squash: variant.type === "daisy" || variant.type === "cosmos" ? r(0.72, 0.94) : r(0.86, 0.98),
      spin: r(0, TAU),
      leaves: Array.from({ length: 2 + Math.floor(r(0, 2)) }, (_, i) => ({ at: 0.42 + i * 0.16 + r(0, 0.06), side: i % 2 ? 1 : -1, size: r(0.8, 1.25) })),
      rung: false,
    });
    flowers.sort((a, b) => a.depth - b.depth);
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  };
  resize();
  window.addEventListener("resize", resize);

  // ---------- จัดสวน ----------
  const wide = clamp((w / h - 0.45) / 1.35, 0, 1); // 0 = จอตั้ง, 1 = จอกว้าง
  const near = (a, b) => Math.round(a + (b - a) * wide);
  const smallTypes = [...byType("cosmos"), ...byType("daisy")];
  const bigTypes = [...byType("peony"), ...byType("lily")];
  const row = (n, base, lift, size, depth, types, from) => {
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n + rand(-0.32, 0.32) / n;
      const edge = Math.abs(x - 0.5) * 2;
      const y = base - lift * edge ** 1.6 + rand(-0.035, 0.035);
      plant(types[(i * 5 + Math.floor(depth * 3)) % types.length], x, y, size * rand(0.82, 1.2), from + edge * 3.2 + rand(0, 0.7), { depth });
    }
  };
  // ดอกเอกกลางจอ
  plant(V[0], 0.5, 0.47, 0.19, 0.5, { speed: 0.42, depth: 2.5, loud: true });
  row(near(7, 17), 0.68, 0.24, 0.052, 0.5, smallTypes, 4.4);
  row(near(5, 12), 0.76, 0.2, 0.085, 1.2, [...bigTypes, ...smallTypes], 4.9);
  row(near(4, 9), 0.88, 0.13, 0.115, 3, bigTypes, 5.5);

  const grass = Array.from({ length: near(90, 230) }, () => ({
    x: rand(-0.02, 1.02), len: rand(0.08, 0.26), lean: rand(-0.05, 0.05), phase: rand(0, TAU), tone: rand(), start: rand(0, 2.4),
  }));
  const flies = Array.from({ length: near(16, 34) }, () => ({ x: rand(), y: rand(0.15, 0.9), a: rand(0, TAU), s: rand(0.5, 1.2), p: rand(0, TAU) }));
  const petals = Array.from({ length: near(16, 30) }, (_, i) => ({ x: rand(), y: rand(-1, 1), s: rand(0.5, 1.1), a: rand(0, TAU), p: rand(0, TAU), sprite: loose[i % loose.length] }));

  const drawFlower = (f, time) => {
    const age = (clock - f.start) * f.speed;
    if (age <= 0) return;
    const grow = easeOut(clamp(age / 1.7));
    const bloom = clamp((age - 1.0) / 2.1);
    if (!f.rung && bloom > 0.12) {
      f.rung = true;
      onBloom?.(f);
    }

    const short = Math.min(w, h * 1.15);
    const R = f.size * short;
    const wind = (Math.sin(time * 0.7 * f.sway + f.phase) * 0.012 + Math.sin(time * 0.31 + f.x * 5) * 0.012) * h + fx.storm * w * 0.05;
    const hx = f.x * w + wind, hy = f.y * h;
    const rx = f.root * w, ry = h * 1.04;
    const mx = (hx + rx) / 2 + f.bend * w, my = (hy + ry) / 2;
    // จุดบนก้านที่ t (0 = โคน, 1 = ดอก)
    const at = (t) => [
      (1 - t) ** 2 * rx + 2 * (1 - t) * t * mx + t * t * hx,
      (1 - t) ** 2 * ry + 2 * (1 - t) * t * my + t * t * hy,
    ];

    const dim = clamp(0.55 + f.depth * 0.2, 0, 1); // ดอกไกลมืดกว่า
    ctx.strokeStyle = f.depth < 1 ? "#12403f" : "#1f6650";
    ctx.lineWidth = Math.max(1.5, R * 0.065);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    for (let i = 1; i <= 14; i++) ctx.lineTo(...at((i / 14) * grow));
    ctx.stroke();

    for (const l of f.leaves) {
      const t = easeBack(clamp((grow - l.at) / 0.3));
      if (grow <= l.at) continue;
      const [x, y] = at(l.at);
      const len = R * 1.15 * l.size * t;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(l.side * (0.95 + Math.sin(time + f.phase) * 0.05));
      ctx.globalAlpha = fx.alpha * dim;
      ctx.drawImage(leaf, -len * 0.19, -len, len * 0.38, len);
      ctx.restore();
    }

    const [x, y] = at(grow);
    if (bloom <= 0) {
      ctx.fillStyle = f.variant.glow;
      ctx.beginPath();
      ctx.ellipse(x, y, R * 0.12 * grow, R * 0.18 * grow, 0, 0, TAU);
      ctx.fill();
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = fx.alpha * bloom * (f.loud ? 0.5 : 0.26) * (0.85 + 0.15 * Math.sin(time * 1.3 + f.phase));
    const G = R * 3.4;
    ctx.drawImage(glows.get(f.variant), -G / 2, -G / 2, G, G);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = fx.alpha;
    ctx.rotate(f.tilt + wind * 0.002);
    ctx.scale(1, f.squash);
    ctx.rotate(f.spin);
    if (bloom >= 1) {
      const S = R * 2.3;
      ctx.drawImage(f.variant.full, -S / 2, -S / 2, S, S);
    } else {
      drawHead(ctx, f.variant, bloom, R);
    }
    ctx.restore();
    ctx.globalAlpha = fx.alpha;
  };

  return {
    fx,
    // แตะเพื่อปลูกดอกไม้เพิ่ม
    add(px, py) {
      const extra = flowers.filter((f) => f.extra);
      if (extra.length > 34) flowers.splice(flowers.indexOf(extra[0]), 1);
      plant(V[Math.floor(rand(0, V.length))], px / w, py / h, rand(0.06, 0.11), clock - 0.5, { speed: 1.5, depth: 4 + clock * 0.001 });
      flowers.at(-1).extra = true;
    },
    draw(time, dt) {
      clock += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      if (fx.alpha <= 0) return;
      ctx.globalAlpha = fx.alpha;

      // พระจันทร์ดวงใหญ่หลังดอกเอก
      const rise = easeOut(clamp(clock / 5));
      const mr = Math.min(w * 0.34, h * 0.3), mx = w / 2, my = h * (0.66 - 0.2 * rise);
      const halo = ctx.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 2.8);
      halo.addColorStop(0, "rgba(255, 214, 190, 0.5)");
      halo.addColorStop(0.35, "rgba(224, 130, 190, 0.22)");
      halo.addColorStop(1, "rgba(120, 60, 180, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);
      const moon = ctx.createRadialGradient(mx - mr * 0.25, my - mr * 0.3, mr * 0.1, mx, my, mr);
      moon.addColorStop(0, "#fff8e4");
      moon.addColorStop(0.7, "#ffe3c4");
      moon.addColorStop(1, "#f3b9b4");
      ctx.globalAlpha = fx.alpha * rise * 0.92;
      ctx.fillStyle = moon;
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = fx.alpha;

      // หมอกกับพื้น
      const ground = ctx.createLinearGradient(0, h * 0.5, 0, h);
      ground.addColorStop(0, "rgba(28, 16, 60, 0)");
      ground.addColorStop(0.55, "rgba(20, 24, 62, 0.75)");
      ground.addColorStop(1, "#08182b");
      ctx.fillStyle = ground;
      ctx.fillRect(0, h * 0.5, w, h * 0.5);

      ctx.lineCap = "round";
      for (const g of grass) {
        const t = easeOut(clamp((clock - g.start) / 2));
        if (t <= 0) continue;
        const x = g.x * w, len = g.len * h * t, s = Math.sin(time * 0.9 + g.phase + g.x * 6) * 0.012 * h + fx.storm * 30;
        ctx.strokeStyle = g.tone > 0.6 ? "#1d5a52" : g.tone > 0.25 ? "#123f45" : "#0d2c3a";
        ctx.lineWidth = 2 + g.tone * 2.5;
        ctx.beginPath();
        ctx.moveTo(x, h + 4);
        ctx.quadraticCurveTo(x, h - len * 0.6, x + g.lean * h + s, h - len);
        ctx.stroke();
      }

      for (const f of flowers) drawFlower(f, time);

      // กลีบปลิว
      for (const p of petals) {
        p.y += dt * (0.045 + 0.03 * p.s) - fx.storm * dt * 0.5;
        p.x += dt * (0.012 + Math.sin(time * 0.8 + p.p) * 0.02) + fx.storm * dt * 0.7;
        if (p.y > 1.08) { p.y = -0.1; p.x = rand(-0.1, 1); }
        if (clock < 3 && p.y > 0) continue;
        const size = p.s * Math.min(w, h) * 0.036;
        ctx.save();
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.a + time * 0.5 * p.s);
        ctx.scale(Math.cos(time * 1.4 + p.p), 1);
        ctx.globalAlpha = fx.alpha * 0.9;
        ctx.drawImage(p.sprite, -size / 2, -size / 2, size, size * 1.1);
        ctx.restore();
      }

      // หิ่งห้อย
      ctx.globalCompositeOperation = "lighter";
      for (const f of flies) {
        f.a += dt * Math.sin(time * 0.6 + f.p) * 1.4;
        f.x = (f.x + Math.cos(f.a) * dt * 0.018 + 1) % 1;
        f.y = clamp(f.y + Math.sin(f.a) * dt * 0.022, 0.1, 0.95);
        const shine = Math.max(0, Math.sin(time * 1.5 * f.s + f.p)) ** 2;
        const size = 26 * f.s;
        ctx.globalAlpha = fx.alpha * shine * clamp((clock - 2) / 2);
        ctx.drawImage(spark, f.x * w - size / 2, f.y * h - size / 2, size, size);
      }
    },
    destroy() {
      window.removeEventListener("resize", resize);
    },
  };
}
