import { Fragment, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import confetti from "canvas-confetti";
import { COUNTDOWN_TO } from "./config";
import "./Countdown.css";

// ---------- ปรับง่าย ๆ ตรงนี้ ----------
const WAIT_TITLE = "มีพัสดุ กำลังเดินทางไปหาคุณ";
const WAIT_NOTE = "จะไปส่งถึงในอีก";
const DONE_TITLE = "พัสดุมาถึงแล้ว!";
const DONE_NOTE = "เตรียมตัวรับของได้เลย";
// ----------------------------------------

const COLORS = ["#e2483d", "#f6b93b", "#2c3a78", "#3c8d88", "#ffb199"];

// ทดสอบตอนพัฒนา: เปิด http://localhost:5173/?test=15 จะเจอหน้านี้และเหลือแค่ 15 วินาที (ใช้ไม่ได้บนเว็บจริง)
const testSeconds = import.meta.env.DEV
  ? Number(new URLSearchParams(window.location.search).get("test"))
  : 0;

const pad = (n) => String(n).padStart(2, "0");

// ตัดข้อความไทยเป็นคำ เพื่อขยับทีละคำโดยสระและวรรณยุกต์ไม่หลุด
const toWords = (text) =>
  Intl.Segmenter
    ? [...new Intl.Segmenter("th", { granularity: "word" }).segment(text)].map((s) => s.segment)
    : [text];

export default function Countdown({ play, onTap, onDone }) {
  const root = useRef(null);
  const [target] = useState(() =>
    testSeconds > 0 ? Date.now() + testSeconds * 1000 : new Date(COUNTDOWN_TO).getTime()
  );
  const [left, setLeft] = useState(() => Math.max(0, target - Date.now()));
  const [entered, setEntered] = useState(false);

  const secs = Math.ceil(left / 1000);
  const done = secs <= 0;

  // เดินเวลาให้ตรงกับวินาทีจริง
  useEffect(() => {
    if (done) return;
    const now = Math.max(0, target - Date.now());
    const id = setTimeout(() => setLeft(Math.max(0, target - Date.now())), (now % 1000) + 15);
    return () => clearTimeout(id);
  }, [left, done, target]);

  // 10 วินาทีสุดท้ายมีเสียงติ๊ก
  useEffect(() => {
    if (entered && secs > 0 && secs <= 10) play("tick", secs <= 3 ? 1.5 : 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secs, entered]);

  // ฉากเข้า: ข้อความเด้งขึ้น แล้วแสตมป์แปะลงทีละดวง
  useGSAP(
    () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setEntered(true);
        return;
      }
      const tl = gsap.timeline({ delay: 0.3, onComplete: () => setEntered(true) });
      tl.from(".cd-word", { y: 40, autoAlpha: 0, duration: 0.6, stagger: 0.07, ease: "back.out(2)" }, 0)
        .from(".cd-note", { autoAlpha: 0, duration: 0.5 }, 0.55);

      gsap.utils.toArray(".stamp", root.current).forEach((stamp, i) => {
        tl.from(
          stamp,
          { scale: 2.1, rotation: i % 2 ? 16 : -16, autoAlpha: 0, duration: 0.28, ease: "power3.in" },
          0.6 + i * 0.2
        );
      });

      tl.from(".postmark", { scale: 1.9, autoAlpha: 0, duration: 0.25, ease: "power3.in" }, "+=0.1");
    },
    { scope: root }
  );

  // ฉากออก: ซองเลื่อนขึ้น เผยถนนที่รถไปรษณีย์จะมา
  const leave = () =>
    gsap.to(root.current, { yPercent: -100, duration: 0.9, ease: "power3.inOut", onComplete: onDone });

  // ครบเวลา: พลุฉลอง
  useEffect(() => {
    if (!done || !entered) return;
    let shots = 0;
    const shoot = () => {
      play("firework");
      confetti({
        particleCount: 90,
        spread: 360,
        startVelocity: 32,
        gravity: 0.7,
        ticks: 160,
        colors: COLORS,
        origin: { x: gsap.utils.random(0.15, 0.85), y: gsap.utils.random(0.12, 0.45) },
        disableForReducedMotion: true,
      });
      if (++shots >= 14) clearInterval(id);
    };
    const id = setInterval(shoot, 480);
    const next = setTimeout(leave, 4000); // ฉลองสักพัก แล้วไปหน้ารับพัสดุ
    shoot();
    return () => {
      clearInterval(id);
      clearTimeout(next);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, entered]);

  const units = [
    ["วัน", Math.floor(secs / 86400)],
    ["ชั่วโมง", Math.floor(secs / 3600) % 24],
    ["นาที", Math.floor(secs / 60) % 60],
    ["วินาที", secs % 60],
  ];

  const date = new Date(target).toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Bangkok",
  });
  const year = new Date(target).toLocaleDateString("th-TH-u-ca-buddhist", {
    year: "numeric",
    timeZone: "Asia/Bangkok",
  }).replace(/\D/g, "");

  return (
    <section className="countdown" ref={root} onClick={onTap}>
      <div className="letter">
        <svg className="postmark" viewBox="0 0 190 100" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="3">
            <circle cx="50" cy="50" r="45" />
            <circle cx="50" cy="50" r="37" strokeWidth="1.5" />
            {[26, 42, 58, 74].map((y) => (
              <path key={y} d={`M100 ${y} q11 -9 22 0 t22 0 t22 0 t22 0`} />
            ))}
          </g>
          <text x="50" y="48" textAnchor="middle" fontSize="17">{date}</text>
          <text x="50" y="68" textAnchor="middle" fontSize="17">{year}</text>
        </svg>

        <h1 className="cd-title" key={done ? "done" : "wait"} aria-label={done ? DONE_TITLE : WAIT_TITLE}>
          {/* ขึ้นบรรทัดใหม่เฉพาะตรงที่เว้นวรรคไว้ */}
          {(done ? DONE_TITLE : WAIT_TITLE).split(" ").map((phrase, i) => (
            <Fragment key={i}>
              {i > 0 && " "}
              <span className="cd-phrase">
                {toWords(phrase).map((word, j) => (
                  <span key={j} className="cd-word">{word}</span>
                ))}
              </span>
            </Fragment>
          ))}
        </h1>
        <p className="cd-note">{done ? DONE_NOTE : WAIT_NOTE}</p>

        <div className="stamps" role="timer">
          {units.map(([label, value]) => (
            <Stamp key={label} label={label} value={value} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Stamp({ label, value }) {
  const digits = useRef(null);
  const first = useRef(true);

  // ตัวเลขเปลี่ยนเมื่อไร ให้เด้งเหมือนถูกปั๊มลงไป
  useGSAP(
    () => {
      if (first.current) {
        first.current = false;
        return;
      }
      gsap.fromTo(
        digits.current,
        { scale: 1.3, rotation: -5 },
        { scale: 1, rotation: 0, duration: 0.4, ease: "back.out(3)" }
      );
    },
    { dependencies: [value] }
  );

  return (
    <div className="stamp">
      <div className="stamp-paper">
        <div className="stamp-face">
          <strong ref={digits}>{pad(value)}</strong>
          <span>{label}</span>
        </div>
      </div>
    </div>
  );
}
