import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CHAT } from "./chatScript";
import "./Chat.css";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// พิมพ์นานตามความยาวข้อความ แต่ไม่ให้รอนานเกินไป
const typingTime = (text) => Math.min(1300, 550 + text.length * 28);

const FLOATERS = [
  // [ชนิด, ซ้าย%, บน%, ขนาด px, สี, หน่วงเวลา]
  ["star", 9, 20, 38, "#ffd95e", 0],
  ["star", 87, 34, 30, "#ffc2d4", -2],
  ["star", 78, 11, 22, "#a9ddc8", -4],
  ["heart", 15, 66, 34, "#f0788c", -1],
  ["heart", 90, 72, 26, "#ff9db0", -3],
  ["star", 6, 86, 24, "#fff0a8", -5],
  ["heart", 24, 8, 18, "#ffb3c1", -2.5],
];

export default function Chat({ origin, play, onEntered, onDone }) {
  const root = useRef(null);
  const canvas = useRef(null);
  const list = useRef(null);
  const run = useRef({ alive: false });

  const [messages, setMessages] = useState([]);
  const [typing, setTyping] = useState(false);
  const [step, setStep] = useState(0);
  const [asking, setAsking] = useState(false);

  // ฉากเข้า: ขยายออกมาจากปากกล่อง
  useGSAP(
    () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        gsap.from(root.current, { autoAlpha: 0, duration: 0.6, onComplete: onEntered });
      } else {
        const at = `at ${origin.x}px ${origin.y}px`;
        const radius = Math.hypot(window.innerWidth, window.innerHeight);
        gsap.fromTo(
          root.current,
          { clipPath: `circle(0px ${at})` },
          { clipPath: `circle(${radius}px ${at})`, duration: 1, ease: "power2.inOut", clearProps: "clipPath", onComplete: onEntered }
        );
      }
      return drawSeaGlitter(canvas.current, reduced);
    },
    { scope: root }
  );

  const push = (who, text) => setMessages((all) => [...all, { who, text }]);

  // ส่งข้อความฝั่งเราทีละบับเบิล คืนค่า false ถ้าหน้านี้ปิดไปแล้ว
  const say = async (lines, token) => {
    for (const text of lines) {
      setTyping(true);
      await wait(typingTime(text));
      if (!token.alive) return false;
      setTyping(false);
      push("us", text);
      play("message");
      await wait(380);
      if (!token.alive) return false;
    }
    return true;
  };

  useEffect(() => {
    const token = { alive: true };
    run.current = token;
    (async () => {
      await wait(1100);
      if (token.alive && (await say(CHAT[0].say, token))) setAsking(true);
    })();
    return () => {
      token.alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // เลื่อนลงล่างสุดทุกครั้งที่มีข้อความใหม่
  useEffect(() => {
    list.current.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing, asking]);

  const choose = async (choice) => {
    const token = run.current;
    setAsking(false);
    push("you", choice.text);
    play("send");
    await wait(500);
    if (!token.alive || !(await say(choice.reply, token))) return;

    const next = step + 1;
    if (next < CHAT.length) {
      setStep(next);
      if (await say(CHAT[next].say, token)) setAsking(true);
    } else {
      await wait(900);
      if (token.alive) onDone({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    }
  };

  return (
    <section className="chat" ref={root}>
      <div className="chat-sea">
        <canvas ref={canvas} aria-hidden="true" />
        {[1, 2, 3].map((n) => (
          <svg key={n} className={`chat-wave chat-wave-${n}`} viewBox="0 0 2880 120" preserveAspectRatio="none" aria-hidden="true">
            <path d={`M0 50 ${"q90 -46 180 0 t180 0 ".repeat(8)}V120 H0 Z`} />
          </svg>
        ))}
      </div>

      {FLOATERS.map(([kind, left, top, size, color, delay], i) => (
        <svg
          key={i}
          className="chat-floater"
          viewBox="0 0 24 24"
          style={{ left: `${left}%`, top: `${top}%`, width: size, animationDelay: `${delay}s` }}
          aria-hidden="true"
        >
          <path
            d={
              kind === "star"
                ? "M12 2.5 L14.8 9 L21.8 9.6 L16.5 14.2 L18.1 21 L12 17.4 L5.9 21 L7.5 14.2 L2.2 9.6 L9.2 9 Z"
                : "M12 20.5 C3 14 2.5 8.5 5 5.8 C7.4 3.4 10.8 4.4 12 7.4 C13.2 4.4 16.6 3.4 19 5.8 C21.5 8.5 21 14 12 20.5 Z"
            }
            fill={color}
            stroke="#fff"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      ))}

      <div className="chat-column">
        <div className="chat-list" ref={list} role="log">
          {messages.map((m, i) => (
            <p
              key={i}
              className={`bubble bubble-${m.who}${messages[i - 1]?.who === m.who ? "" : " bubble-first"}`}
            >
              {m.text}
            </p>
          ))}
          {typing && (
            <p className={`bubble bubble-us bubble-typing${messages.at(-1)?.who === "us" ? "" : " bubble-first"}`} aria-label="กำลังพิมพ์">
              <i /><i /><i />
            </p>
          )}
        </div>

        <div className="chat-choices">
          {asking &&
            CHAT[step].choices.map((choice, i) => (
              <button key={choice.text} type="button" style={{ animationDelay: `${i * 0.09}s` }} onClick={() => choose(choice)}>
                {choice.text}
              </button>
            ))}
        </div>
      </div>
    </section>
  );
}

// แสงแดดระยิบบนผิวน้ำ
function drawSeaGlitter(el, still) {
  const ctx = el.getContext("2d");
  const rand = gsap.utils.random;
  let w, h;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = el.clientWidth;
    h = el.clientHeight;
    el.width = w * dpr;
    el.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  // ใกล้กลางจอมีแสงถี่กว่า และยิ่งใกล้ตัวยิ่งใหญ่
  const glints = Array.from({ length: window.innerWidth < 700 ? 260 : 520 }, () => ({
    x: 0.5 + (rand(-0.5, 0.5) + rand(-0.5, 0.5)) * 0.62,
    y: rand(0, 1) ** 1.3,
    speed: rand(0.8, 2.6),
    phase: rand(0, 6.28),
  }));

  const draw = (time) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fffdf2";
    for (const g of glints) {
      const shine = Math.max(0, Math.sin(time * g.speed + g.phase)) ** 3;
      if (shine < 0.03) continue;
      const size = 1.2 + g.y * 5;
      ctx.globalAlpha = shine * 0.95;
      ctx.beginPath();
      ctx.ellipse(g.x * w, g.y * h, size * 1.9, size * 0.5, 0, 0, 6.29);
      ctx.fill();
    }
  };

  if (still) draw(1);
  else gsap.ticker.add(draw);

  return () => {
    gsap.ticker.remove(draw);
    window.removeEventListener("resize", resize);
  };
}
