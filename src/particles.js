// จุดแสงหลายพันจุดที่แปลงร่างได้ คำนวณบนการ์ดจอทั้งหมด (WebGL) จึงลื่นบนมือถือ
// ใช้: const p = createParticles(canvas);  p.set("cake");  gsap.to(p.fx, { morph: 1 })

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export const CANDLES = 5;

const VERTEX = `
attribute vec3 aFrom, aTo, aFromColor, aToColor, aRand;
attribute float aFromFlame, aToFlame;
uniform float uMorph, uBurst, uTime, uTurn, uTilt, uScale, uOffsetY, uAspect, uFit, uPixel, uOut, uAlpha, uWind;
varying vec4 vColor;
void main() {
  float t = clamp(uMorph * 1.35 - (aRand.x * 0.5 + 0.5) * 0.35, 0.0, 1.0);
  t = t * t * (3.0 - 2.0 * t);
  vec3 p = mix(aFrom, aTo, t) + aRand * sin(t * 3.14159) * uBurst;
  p += sin(uTime * 0.9 + aRand.yzx * 20.0) * 0.006;

  float flame = t > 0.5 ? aToFlame : aFromFlame;
  float lit = 1.0;
  if (flame > 0.5) {
    lit = step(uOut + 0.5, flame);
    p.x += sin(uTime * 7.0 + p.y * 14.0 + flame) * 0.012;
    p.y += sin(uTime * 11.0 + aRand.x * 9.0) * 0.012;
  }

  float c = cos(uTurn), s = sin(uTurn);
  p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  if (flame > 0.5) p.x += min(uWind, 1.3) * max(0.0, p.y - 0.52) * 0.85; // ลมเป่า เปลวไฟเอน
  c = cos(uTilt); s = sin(uTilt);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  p *= uScale;
  p.y += uOffsetY;

  float d = 3.4 - p.z;
  gl_Position = vec4(p.x * 2.6 * uFit / uAspect, p.y * 2.6 * uFit, 0.0, d);
  float near = smoothstep(0.15, 0.8, d);
  float twinkle = 0.75 + 0.25 * sin(uTime * 2.4 + aRand.z * 30.0);
  gl_PointSize = uPixel * (flame > 0.5 ? 1.7 : 1.0) * (0.8 + aRand.y * 0.35) * lit / d;
  vColor = vec4(mix(aFromColor, aToColor, t), uAlpha * twinkle * near * lit);
}`;

const FRAGMENT = `
precision mediump float;
varying vec4 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, r);
  gl_FragColor = vec4(vColor.rgb, 1.0) * vColor.a * a * a;
}`;

// ---------- รูปร่าง: แต่ละจุดคืนค่า [x, y, z, สี, หมายเลขเทียน] ----------
const SHAPES = {
  // ทางช้างเผือกรอบตัว
  galaxy() {
    const r = rand(1.1, 3.1), a = rand(0, TAU), z = rand(-1, 1), k = Math.sqrt(1 - z * z);
    return [r * k * Math.cos(a), r * z, r * k * Math.sin(a), pick(["#8fb4ff", "#ff9ecb", "#c9a3ff", "#ffffff"])];
  },

  // สุ่มจุดในกรอบ แล้วเก็บเฉพาะจุดที่อยู่ในรูปหัวใจ จะได้แน่นเท่ากันทั้งดวง
  heart() {
    let x, y, inside;
    do {
      x = rand(-1.2, 1.2);
      y = rand(-1.05, 1.3);
      inside = -((x * x + y * y - 1) ** 3 - x * x * y ** 3);
    } while (inside < 0);
    const z = rand(-1, 1) * 0.42 * Math.min(1, inside) ** 0.35;
    return [x * 0.82, y * 0.82, z, pick(["#ff3d7f", "#ff6fa5", "#ff2f5e", "#ffb3cf"])];
  },

  cake() {
    const n = Math.random();
    const a = rand(0, TAU);
    const ring = (r, y, color, flame) => [Math.cos(a) * r, y, Math.sin(a) * r, color, flame];

    if (n < 0.07) return ring(1.02 * Math.sqrt(rand(0.6, 1)), -0.66, "#7f8cff"); // จาน
    if (n < 0.34) return ring(0.82, rand(-0.62, -0.16), Math.random() < 0.06 ? pick(["#ffe58a", "#7ff0e0"]) : "#ff6fae"); // ชั้นล่าง
    if (n < 0.43) return ring(0.82 * Math.sqrt(rand(0.38, 1)), -0.16, "#ffc2dc");
    if (n < 0.52) return ring(0.835, -0.16 - Math.abs(Math.sin(a * 6)) * rand(0, 0.15), "#fff4e0"); // ครีมย้อย
    if (n < 0.7) return ring(0.52, rand(-0.16, 0.2), Math.random() < 0.06 ? "#ff6fae" : "#b388ff"); // ชั้นบน
    if (n < 0.77) return ring(0.52 * Math.sqrt(Math.random()), 0.2, "#d9c4ff");
    if (n < 0.83) return ring(0.535, 0.2 - Math.abs(Math.sin(a * 4)) * rand(0, 0.12), "#fff4e0");

    // เทียนกับเปลวไฟ
    const i = Math.floor(rand(0, CANDLES));
    const at = (i / CANDLES) * TAU + 0.3;
    const cx = Math.cos(at) * 0.32, cz = Math.sin(at) * 0.32;
    if (n < 0.92) return [cx + Math.cos(a) * 0.022, rand(0.2, 0.5), cz + Math.sin(a) * 0.022, i % 2 ? "#7ff0e0" : "#ffe58a"];
    const h = Math.random();
    const w = Math.sin(Math.PI * Math.sqrt(h)) * 0.045 * Math.random();
    return [cx + Math.cos(a) * w, 0.53 + h * 0.17, cz + Math.sin(a) * w, h < 0.45 ? "#fff1b0" : "#ff9a3c", i + 1];
  },
};

export function createParticles(canvas) {
  const fx = { morph: 1, burst: 0, turn: 0, tilt: 0, scale: 1, offsetY: 0, alpha: 0, out: 0, wind: 0, size: 1 };
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return { fx, set() {}, draw() {}, destroy() {} }; // เครื่องไม่รองรับ: ฉากยังเล่นต่อได้

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  const uniform = {};
  for (const name of ["Morph", "Burst", "Time", "Turn", "Tilt", "Scale", "OffsetY", "Aspect", "Fit", "Pixel", "Out", "Alpha", "Wind"]) {
    uniform[name] = gl.getUniformLocation(program, `u${name}`);
  }

  const count = window.innerWidth < 700 ? 6500 : 10000;
  const make = (shape) => {
    const pos = new Float32Array(count * 3), color = new Float32Array(count * 3), flame = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const [x, y, z, hex, f = 0] = SHAPES[shape]();
      pos.set([x, y, z], i * 3);
      color.set(rgb(hex), i * 3);
      flame[i] = f;
    }
    return { pos, color, flame };
  };

  const attribute = (name, size) => {
    const buffer = gl.createBuffer();
    const at = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
    return (data) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    };
  };
  const upload = {
    fromPos: attribute("aFrom", 3), toPos: attribute("aTo", 3),
    fromColor: attribute("aFromColor", 3), toColor: attribute("aToColor", 3),
    fromFlame: attribute("aFromFlame", 1), toFlame: attribute("aToFlame", 1),
  };
  attribute("aRand", 3)(Float32Array.from({ length: count * 3 }, () => rand(-1, 1)));

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  let dpr, width, height;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener("resize", resize);

  let current = null;
  return {
    fx,
    // ตั้งรูปร่างถัดไป แล้วค่อยเลื่อน fx.morph จาก 0 ไป 1
    set(shape) {
      const next = make(shape);
      const from = current ?? next;
      upload.fromPos(from.pos); upload.fromColor(from.color); upload.fromFlame(from.flame);
      upload.toPos(next.pos); upload.toColor(next.color); upload.toFlame(next.flame);
      current = next;
      fx.morph = 0;
    },
    draw(time) {
      const fit = Math.min(1, (width / height) * 1.25);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniform.Morph, fx.morph);
      gl.uniform1f(uniform.Burst, fx.burst);
      gl.uniform1f(uniform.Time, time);
      gl.uniform1f(uniform.Turn, fx.turn);
      gl.uniform1f(uniform.Tilt, fx.tilt);
      gl.uniform1f(uniform.Scale, fx.scale);
      gl.uniform1f(uniform.OffsetY, fx.offsetY);
      gl.uniform1f(uniform.Aspect, width / height);
      gl.uniform1f(uniform.Fit, fit);
      gl.uniform1f(uniform.Pixel, Math.sqrt(Math.min(width, height * 0.8) * height) * 0.052 * dpr * fx.size);
      gl.uniform1f(uniform.Out, fx.out);
      gl.uniform1f(uniform.Alpha, fx.alpha);
      gl.uniform1f(uniform.Wind, fx.wind);
      gl.drawArrays(gl.POINTS, 0, count);
    },
    destroy() {
      window.removeEventListener("resize", resize);
    },
  };
}
