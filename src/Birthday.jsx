import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import confetti from "canvas-confetti";
import { NAME } from "./config";
import "./Birthday.css";

// ---------- ปรับง่าย ๆ ตรงนี้ ----------
const COUNT = ["3", "2", "1"];
const WORDS = ["HAPPY", "BIRTHDAY", "TO", NAME]; // คำสุดท้ายจะค้างไว้เป็นหน้าจบ
const FINAL_TEXT = "HAPPY BIRTHDAY TO"; // ตัวเล็กเหนือชื่อในหน้าจบ
const NEXT_TEXT = "ยังไม่หมดนะ";
const WORD_TIME = 1.15; // แต่ละคำอยู่กี่วินาที
// ----------------------------------------

const STREAK_COLORS = ["#ffffff", "#ffffff", "#ff9ecb", "#ffe58a", "#a9b8ff", "#d9a3ff"];

// แยกทีละตัวอักษร โดยสระกับวรรณยุกต์ไทยยังอยู่กับพยัญชนะ
const toLetters = (text) =>
  Intl.Segmenter
    ? [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text)].map((s) => s.segment)
    : [text];

export default function Birthday({ origin, onEntered, onDone }) {
  const root = useRef(null);
  const canvas = useRef(null);

  useGSAP(
    () => {
      const q = gsap.utils.selector(root);
      const cards = q(".bd-card");
      const lastCard = cards[cards.length - 1];

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set([lastCard, q(".bd-final"), q(".bd-next")], { autoAlpha: 1 });
        gsap.from(root.current, { autoAlpha: 0, duration: 0.8, onComplete: onEntered });
        return;
      }

      // ค่าที่ timeline ใช้คุมดวงดาวใน canvas
      const fx = { speed: 0.05, twist: 0, tail: 0.1, orb: 0, on: true };
      const stopStars = drawStars(canvas.current, fx);

      const at = `at ${origin.x}px ${origin.y}px`;
      const radius = Math.hypot(window.innerWidth, window.innerHeight);
      const tl = gsap.timeline();

      // 1) หลุดเข้าไปในอวกาศ
      tl.fromTo(
        root.current,
        { clipPath: `circle(0px ${at})` },
        { clipPath: `circle(${radius}px ${at})`, duration: 0.9, ease: "power2.inOut", clearProps: "clipPath", onComplete: onEntered }
      );

      // 2) 3 2 1 ดาวพุ่งทุกครั้งที่เลขเปลี่ยน
      q(".bd-digit").forEach((digit, i) => {
        const t = 1.2 + i;
        tl.fromTo(fx, { speed: 1.5, tail: 0.2 }, { speed: 0.1, tail: 0.1, duration: 0.95, ease: "power2.out", immediateRender: false }, t)
          .fromTo(
            digit,
            { scale: 0.2, rotation: i % 2 ? 14 : -14, autoAlpha: 0 },
            { scale: 1, rotation: 0, autoAlpha: 1, duration: 0.4, ease: "back.out(2.2)" },
            t
          )
          .to(digit, { scale: 4.5, autoAlpha: 0, duration: 0.26, ease: "power2.in" }, t + 0.72);
      });

      // 3) ดาวหมุนวนเป็นเกลียว ลูกแสงโตขึ้นจนระเบิด
      const warp = 1.2 + COUNT.length;
      tl.to(fx, { speed: 1.25, twist: 2.4, tail: 0.34, duration: 1.7, ease: "power2.in" }, warp)
        .to(fx, { orb: 1, duration: 1.7, ease: "power2.in" }, warp)
        .to(fx, { orb: 7, duration: 0.35, ease: "power3.in" }, warp + 1.7);

      // 4) คำอวยพรทีละคำ สีใหม่บานออกจากกลางจอ
      const words = warp + 2;
      cards.forEach((card, i) => {
        const t = words + i * WORD_TIME;
        const c = gsap.utils.selector(card);
        tl.set(card, { autoAlpha: 1 }, t)
          .fromTo(
            card,
            { clipPath: "circle(0% at 50% 50%)" },
            { clipPath: "circle(75% at 50% 50%)", duration: 0.55, ease: "power2.out", clearProps: "clipPath", immediateRender: false },
            t
          )
          .fromTo(
            c(".bd-letter"),
            { yPercent: 60, scale: 0.5, autoAlpha: 0 },
            { yPercent: 0, scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.035, ease: "back.out(1.9)" },
            t + 0.08
          )
          .fromTo(c(".bd-line"), { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: "power3.out" }, t + 0.2)
          .fromTo(c(".bd-word"), { scale: 1 }, { scale: 1.07, duration: WORD_TIME, ease: "none" }, t + 0.1);
      });
      tl.set(fx, { on: false }, words + 0.6);

      // 5) หน้าจบ: ชื่อค้างไว้ พร้อมพลุ
      const end = words + (cards.length - 1) * WORD_TIME;
      tl.fromTo(".bd-final", { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out" }, end + 0.9);
      tl.fromTo(".bd-next", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "back.out(2)" }, end + 4.5);
      for (let i = 0; i < 9; i++) {
        tl.call(firework, null, end + 0.55 + i * 0.6);
      }

      return stopStars;
    },
    { scope: root }
  );

  return (
    <section className="birthday" ref={root}>
      <canvas ref={canvas} aria-hidden="true" />

      {COUNT.map((n) => (
        <span key={n} className="bd-digit" aria-hidden="true">{n}</span>
      ))}

      {WORDS.map((word, i) => {
        const letters = toLetters(word);
        return (
          <div key={i} className="bd-card" aria-hidden="true">
            {i === WORDS.length - 1 && <p className="bd-final">{FINAL_TEXT}</p>}
            <i className="bd-line" />
            <p className="bd-word" style={{ "--n": Math.max(letters.length, 3) }}>
              {letters.map((letter, j) => (
                <span key={j} className="bd-letter">{letter}</span>
              ))}
            </p>
            <i className="bd-line" />
          </div>
        );
      })}

      <button type="button" className="bd-next" onClick={onDone}>{NEXT_TEXT}</button>

      <h1 className="bd-sr">{`${FINAL_TEXT} ${NAME}`}</h1>
    </section>
  );
}

function firework() {
  confetti({
    particleCount: 80,
    spread: 360,
    startVelocity: 30,
    gravity: 0.7,
    ticks: 170,
    colors: ["#ffffff", "#ffe58a", "#ff9ecb", "#a9b8ff", "#7ff0e0"],
    origin: { x: gsap.utils.random(0.12, 0.88), y: gsap.utils.random(0.1, 0.4) },
  });
}

// ดาวพุ่งออกจากกลางจอ: แต่ละดวงมีมุม ระยะห่างจากแกน และความลึก
function drawStars(el, fx) {
  const ctx = el.getContext("2d");
  let w, h, dpr;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    el.width = w * dpr;
    el.height = h * dpr;
  };
  resize();
  window.addEventListener("resize", resize);

  const rand = gsap.utils.random;
  const stars = Array.from({ length: w < 700 ? 170 : 280 }, () => ({
    angle: rand(0, Math.PI * 2),
    r: rand(0.05, 0.6),
    z: rand(0.08, 1),
    color: rand(STREAK_COLORS),
  }));

  const STEPS = 6;
  const tick = (_time, deltaMs) => {
    if (!fx.on) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const size = Math.max(w, h) * 0.5;
    const cx = w / 2;
    const cy = h / 2;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = "round";

    for (const s of stars) {
      s.z -= fx.speed * dt * 0.7;
      s.angle += fx.twist * dt * 0.35;
      if (s.z < 0.06) {
        s.z = 1;
        s.angle = rand(0, Math.PI * 2);
        s.r = rand(0.05, 0.6);
      }

      ctx.strokeStyle = s.color;
      ctx.globalAlpha = Math.min(1, (1 - s.z) * 1.6 + 0.12);
      ctx.lineWidth = Math.min(4.5, 0.7 + 0.22 / s.z);
      ctx.beginPath();
      for (let k = 0; k <= STEPS; k++) {
        const back = (k / STEPS) * fx.tail;
        const z = s.z + back * fx.speed * 0.9 + 0.0015 * k;
        const a = s.angle - back * fx.twist * 1.1;
        const d = (s.r / z) * size * 0.55;
        ctx[k ? "lineTo" : "moveTo"](cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      ctx.stroke();
    }

    if (fx.orb > 0.01) {
      const R = Math.min(w, h) * 0.34 * fx.orb;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.12, "#ffd3f2");
      g.addColorStop(0.45, "rgb(255 92 214 / 0.8)");
      g.addColorStop(0.75, "rgb(134 46 255 / 0.55)");
      g.addColorStop(1, "rgb(134 46 255 / 0)");
      ctx.globalAlpha = Math.min(1, fx.orb * 1.5);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  gsap.ticker.add(tick);

  return () => {
    gsap.ticker.remove(tick);
    window.removeEventListener("resize", resize);
  };
}
