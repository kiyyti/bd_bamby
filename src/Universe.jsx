import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import Garden from "./Garden";
import PhotoCamera from "./PhotoCamera";
import Letter from "./LetterPaper";
import { CANDLES, createParticles } from "./particles";
import "./Universe.css";

// ---------- ปรับง่าย ๆ ตรงนี้ ----------
const WISH_TITLE = "อธิษฐานในใจก่อนนะ";
const WISHED_TEXT = "อธิษฐานเสร็จแล้ว";
const BLOW_TITLE = "เป่าเลย!";
const BLOW_TEXT = "เป่าลมใส่ไมค์";
const HOLD_TEXT = "กดค้างเพื่อเป่าเทียน"; // ใช้เฉพาะตอนเปิดไมค์ไม่ได้
const BLOW_TIME = 2.6; // เป่ารวมกี่วินาทีเทียนถึงดับหมด (หยุดหายใจแล้วเป่าต่อได้)
// ----------------------------------------

export default function Universe({ origin, play, onEntered, startAt = "photos" }) {
  const root = useRef(null);
  const canvas = useRef(null);
  const particles = useRef(null);
  const blow = useRef({ power: 0, holding: false, out: 0, done: false });

  const swaying = useRef(false);
  const [blowMode, setBlowMode] = useState("wish"); // "wish" | "asking" | "mic" | "hold"
  const [phase, setPhase] = useState(null); // "photos" | "cake" | "flowers" | "letter"

  const { contextSafe } = useGSAP(
    () => {
      const p = createParticles(canvas.current);
      particles.current = p;

      const tick = (time, deltaMs) => {
        const dt = Math.min(deltaMs, 50) / 1000;
        const b = blow.current;

        // เป่าเทียน: เป่าอยู่พลังเพิ่ม หยุดแล้วลด แต่เทียนที่ดับแล้วไม่ติดใหม่
        if (!b.done && b.ready) {
          const force = b.holding ? 1 : (b.mic?.() ?? 0); // 0 = ไม่ได้เป่า, 1 = เป่าปกติ, มากกว่านั้น = เป่าแรง
          b.power = gsap.utils.clamp(0, 1, b.power + (force > 0 ? (dt * force) / BLOW_TIME : -dt * 0.25));
          if (!force) b.power = Math.max(b.power, b.out / CANDLES);
          p.fx.wind += (force - p.fx.wind) * Math.min(1, dt * 9);
          const fill = root.current.querySelector(".uv-blow-fill");
          if (fill) fill.style.transform = `scaleX(${b.power})`;
          const out = Math.floor(b.power * CANDLES + 0.001);
          if (out > b.out) {
            b.out = out;
            p.fx.out = out;
            play("puff", out, Boolean(b.mic));
            if (out >= CANDLES) finishCake();
          }
        }

        if (swaying.current) p.fx.turn += (Math.sin(time * 0.9) * 0.45 - p.fx.turn) * Math.min(1, dt * 2.5); // หัวใจโยกซ้ายขวา ไม่หมุนจนเห็นด้านข้าง
        else p.fx.turn += dt * 0.35;
        p.draw(time);
      };
      gsap.ticker.add(tick);

      const at = `at ${origin.x}px ${origin.y}px`;
      const radius = Math.hypot(window.innerWidth, window.innerHeight);
      gsap.fromTo(
        root.current,
        { clipPath: `circle(0px ${at})` },
        { clipPath: `circle(${radius}px ${at})`, duration: 0.9, ease: "power2.inOut", clearProps: "clipPath", onComplete: onEntered }
      );

      p.set("galaxy");
      p.fx.morph = 1;
      gsap.to(p.fx, { alpha: 0.8, duration: 0.8 });
      if (startAt === "cake") gsap.delayedCall(0.9, showCake);
      else if (startAt === "flowers") gsap.delayedCall(0.9, showFlowers);
      else if (startAt === "letter") gsap.delayedCall(0.9, showLetter);
      else setPhase("photos");

      return () => {
        gsap.ticker.remove(tick);
        play("closeMic");
        p.destroy();
      };
    },
    { scope: root }
  );

  const morph = (shape, { burst = 1, duration = 2.4, ...to }) => {
    const p = particles.current;
    p.set(shape);
    p.fx.burst = burst;
    gsap.to(p.fx, { morph: 1, duration, ease: "power1.inOut" });
    gsap.to(p.fx, { ...to, duration: duration * 0.8, ease: "power2.inOut" });
  };

  // 1) กล้องโพลารอยด์อยู่ใน PhotoCamera.jsx พอดูรูปครบจะเรียก showCake

  // 2) จุดแสงรวมตัวเป็นเค้ก
  function showCake() {
    const portrait = window.innerHeight > window.innerWidth;
    play("whoosh");
    morph("cake", { burst: 0.5, duration: 2.6, tilt: 0.32, scale: portrait ? 1 : 0.82, offsetY: portrait ? 0.1 : 0.04, alpha: 0.8, size: 1.05 });
    setPhase("cake");
    play("pauseMusic"); // พักเพลงคลอ ให้ Happy Birthday กับไมค์
    gsap.delayedCall(2.4, () => {
      if (!blow.current.wished) play("birthdayTune");
      blow.current.ready = true;
    });
  }

  // เทียนดับหมด
  function finishCake() {
    blow.current.done = true;
    blow.current.holding = false;
    play("stopTune");
    play("closeMic");
    play("resumeMusic");
    gsap.to(particles.current.fx, { wind: 0, duration: 0.4 });
    gsap.to(".uv-cake-ui", { autoAlpha: 0, duration: 0.5 });
    gsap.delayedCall(1.4, showFlowers);
  }

  // 3) เค้กสลายเป็นดาวบนฟ้า แล้วสวนดอกไม้บาน (อยู่ใน Garden.jsx)
  function showFlowers() {
    morph("galaxy", { burst: 0.5, duration: 3, tilt: 0.1, scale: 1, offsetY: 0, alpha: 0.5, size: 0.8 });
    setPhase("flowers");
  }

  // 4) จุดแสงรวมเป็นหัวใจ แล้วจดหมายขึ้นทีละบรรทัด
  function showLetter() {
    const portrait = window.innerHeight > window.innerWidth;
    const { fx } = particles.current;
    play("stab", 3);
    fx.turn = gsap.utils.wrap(-Math.PI, Math.PI, fx.turn);
    swaying.current = true;
    setPhase("letter");
    morph("heart", { burst: 0.8, duration: 2.2, tilt: 0, scale: portrait ? 0.62 : 0.5, offsetY: 0.05, alpha: 0.6, size: 0.85 });
    // หัวใจลอยขึ้นไปเป็นตราประทับเหนือกระดาษจดหมาย
    gsap.delayedCall(2.5, () => {
      const h = window.innerHeight;
      const top = root.current.querySelector(".lt-paper").offsetTop;
      const fit = Math.min(1, (window.innerWidth / h) * 1.25); // ค่าเดียวกับใน particles.js
      const y = 1 - (2 * (top - h * 0.075)) / h;
      gsap.to(fx, { scale: 0.19 / fit, offsetY: (y * 3.4) / (2.6 * fit), alpha: 0.26, duration: 1.3, ease: "power2.inOut" });
    });
    gsap.to(fx, { size: 0.68, duration: 0.5, delay: 3.8, repeat: -1, yoyo: true, ease: "sine.inOut" });
  }

  // อธิษฐานเสร็จ: หยุดเพลง (ไม่ให้เสียงลำโพงเข้าไมค์) แล้วเปิดไมค์
  const startMic = async () => {
    setBlowMode("asking");
    blow.current.wished = true;
    play("stopTune");
    try {
      const listen = await play("openMic");
      if (!listen) throw new Error("no audio");
      blow.current.mic = listen;
      setBlowMode("mic");
    } catch (error) {
      console.info("เปิดไมค์ไม่ได้ ใช้ปุ่มกดค้างแทน:", error.name);
      setBlowMode("hold");
    }
  };

  const hold = (on) => () => {
    const b = blow.current;
    if (b.done || !b.ready || blowMode !== "hold") return;
    if (on && !b.holding) play("blow", BLOW_TIME * (1 - b.power));
    if (!on && b.holding) play("stopBlow");
    b.holding = on;
  };

  return (
    <section className="universe" ref={root}>
      <canvas ref={canvas} aria-hidden="true" />

      {phase === "photos" && <PhotoCamera play={play} onDone={() => contextSafe(showCake)()} />}

      {phase === "cake" && (
        <div className="uv-cake-ui">
          <h2 key={blowMode === "mic" ? "blow" : "wish"}>{blowMode === "mic" ? BLOW_TITLE : WISH_TITLE}</h2>
          {(blowMode === "wish" || blowMode === "asking") && (
            <button type="button" className="uv-next" onClick={startMic} disabled={blowMode === "asking"}>{WISHED_TEXT}</button>
          )}
          {blowMode === "mic" && (
            <div className="uv-blow uv-blow-mic" role="status">
              <span className="uv-blow-fill" />
              <span className="uv-blow-text">{BLOW_TEXT}</span>
            </div>
          )}
          {blowMode === "hold" && (
            <button
              type="button"
              className="uv-blow"
              onPointerDown={hold(true)}
              onPointerUp={hold(false)}
              onPointerLeave={hold(false)}
              onPointerCancel={hold(false)}
              onKeyDown={(e) => [" ", "Enter"].includes(e.key) && !e.repeat && hold(true)()}
              onKeyUp={hold(false)}
              onBlur={hold(false)}
              onContextMenu={(e) => e.preventDefault()}
            >
              <span className="uv-blow-fill" />
              <span className="uv-blow-text">{HOLD_TEXT}</span>
            </button>
          )}
        </div>
      )}

      {phase === "flowers" && <Garden play={play} onDone={() => contextSafe(showLetter)()} />}

      {phase === "letter" && <Letter play={play} />}
    </section>
  );
}
