import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import confetti from "canvas-confetti";
import Birthday from "./Birthday";
import Chat from "./Chat";
import Countdown from "./Countdown";
import { COUNTDOWN_TO, MUSIC_FROM, NAME, SHOW_DAY_COUNTDOWN } from "./config";
import Universe from "./Universe";
import { SIGNATURE } from "./letter";
import { startAudio } from "./sound/sound.js";
import "./App.css";

gsap.registerPlugin(useGSAP);

// ---------- ปรับง่าย ๆ ตรงนี้ ----------
const INTRO_TEXT = "มีพัสดุมาส่งถึงคุณ";
const START_TEXT = "กดรับพัสดุ";
const HINT_TEXT = "แตะกล่องเพื่อเปิด";
const SPEED = 1; // 0.8 = ช้าลง, 1.2 = เร็วขึ้น
const START_DELAY = 0.6; // รอกี่วินาทีก่อนรถเข้าฉาก
// ----------------------------------------

// ทางลัดตอนพัฒนา (ใช้ไม่ได้บนเว็บจริง)
// ?scene=truck, chat, birthday, photos, cake, flowers, letter = ข้ามไปฉากนั้นเลย
// ?test=15 = ดูหน้านับวันแบบเหลือ 15 วินาที
const devParams = new URLSearchParams(import.meta.env.DEV ? window.location.search : "");

const startWithCountdown = () =>
  devParams.has("test") ||
  (SHOW_DAY_COUNTDOWN && !devParams.has("scene") && Date.now() < new Date(COUNTDOWN_TO).getTime());

const STARS = [
  [6, 12], [14, 30], [21, 8], [29, 22], [37, 11], [44, 34], [52, 7],
  [59, 25], [66, 13], [73, 36], [88, 9], [94, 28], [10, 46], [48, 48], [91, 47],
];

export default function App() {
  const scene = useRef(null);
  const sfx = useRef(null);
  const [started, setStarted] = useState(false);
  const idleTl = useRef(null);
  const [ready, setReady] = useState(false);
  const [origin, setOrigin] = useState(null); // จุดกลางกล่องที่ฉากถัดไปขยายออกมา
  const [page, setPage] = useState(() => (startWithCountdown() ? "countdown" : null)); // null = ฉากรถ, "countdown", "chat", "birthday", "universe"
  const [under, setUnder] = useState(null); // ฉากก่อนหน้า ค้างไว้ข้างใต้จนฉากใหม่ขยายเต็มจอ

  const goTo = (next, point) => {
    setUnder(page);
    setOrigin(point);
    setPage(next);
  };
  const clearUnder = () => setUnder(null);
  const shown = (name) => page === name || under === name;
  const center = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

  // เล่นเสียงตามชื่อใน sounds.js (ถ้าเครื่องไม่รองรับเสียง ก็ข้ามไปเฉย ๆ)
  const play = (name, ...args) => sfx.current?.[name](...args);

  useGSAP(
    () => {
      gsap.to(".star", {
        opacity: 0.25,
        duration: 1.4,
        ease: "sine.inOut",
        stagger: { each: 0.23, repeat: -1, yoyo: true, from: "random" },
      });
    },
    { scope: scene }
  );

  const { contextSafe } = useGSAP(
    () => {
      if (!started) return;

      const q = gsap.utils.selector(scene);
      const truck = q(".truck")[0];
      const gift = q(".gift")[0];

      const truckW = truck.getBoundingClientRect().width;
      const giftW = gift.offsetWidth;
      const offscreen = window.innerWidth / 2 + truckW;
      const small = 0.42; // ขนาดกล่องตอนอยู่ในรถ

      const insideX = -truckW * 0.3;
      const floorY = -truckW * 0.09;
      const dropX = -truckW / 2 - giftW * small * 0.56;

      // องศาที่ล้อต้องหมุนให้พอดีกับระยะที่รถวิ่ง
      const wheelR = truckW * (28 / 420);
      const spin = (offscreen / (2 * Math.PI * wheelR)) * 360;

      gsap.set(truck, { xPercent: -50, x: -offscreen, autoAlpha: 1 });
      gsap.set(gift, { xPercent: -50, x: insideX, y: floorY, scale: small, autoAlpha: 0 });
      gsap.set(".gift-shadow", { xPercent: -50, x: dropX, scale: 0, autoAlpha: 0 });
      gsap.set(".wheel", { transformOrigin: "50% 50%" });
      gsap.set(".door", { transformOrigin: "50% 0%" });
      gsap.set(".truck-body", { svgOrigin: "330 200" });
      gsap.set(".puff", { x: -truckW / 2, scale: 0, autoAlpha: 0 });

      const idle = () =>
        gsap
          .timeline({ repeat: -1, repeatDelay: 1.6 })
          .to(".gift-squash", { rotation: -5, duration: 0.09, ease: "sine.inOut" })
          .to(".gift-squash", { rotation: 5, duration: 0.12, repeat: 4, yoyo: true, ease: "sine.inOut" })
          .to(".gift-squash", { rotation: 0, duration: 0.1 });

      // คนที่ตั้งค่า "ลดการเคลื่อนไหว" ในเครื่อง จะเห็นกล่องค่อย ๆ ปรากฏแทน
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(truck, { autoAlpha: 0 });
        gsap.set(gift, { x: 0, y: 0, scale: 1 });
        gsap.set(".gift-shadow", { x: 0, scale: 1 });
        play("sparkle");
        gsap.to([gift, ".gift-shadow", ".glow", ".hint"], {
          autoAlpha: 1,
          duration: 1,
          onComplete: () => setReady(true),
        });
        return;
      }

      const tl = gsap.timeline({ delay: START_DELAY });
      tl.timeScale(SPEED);

      // 1) รถวิ่งเข้ามาแล้วเบรกกลางจอ
      tl.addLabel("arrive")
        .to(truck, { x: 0, duration: 2.4, ease: "power2.out" }, "arrive")
        .to(".wheel", { rotation: spin, duration: 2.4, ease: "power2.out" }, "arrive")
        .to(".truck-body", { y: -3, duration: 0.11, repeat: 15, yoyo: true, ease: "sine.inOut" }, "arrive")
        .to(".truck-body", { rotation: 2.6, duration: 0.35, ease: "power2.out" }, "arrive+=1.85")
        .to(".truck-body", { rotation: 0, duration: 0.9, ease: "elastic.out(1.1, 0.4)" }, "arrive+=2.25")
        .call(play, ["engineIn", 2.4 / SPEED], "arrive")
        .call(play, ["brake"], "arrive+=1.8");

      // 2) มีอะไรดุ๊กดิ๊กอยู่ในรถ แล้วประตูหลังเปิด
      tl.addLabel("knock", "+=0.05")
        .to(".truck-body", { rotation: -1.2, y: -4, duration: 0.09, repeat: 5, yoyo: true, ease: "sine.inOut" }, "knock")
        .set(gift, { autoAlpha: 1 })
        .call(play, ["door"])
        .to(".door", { rotation: 112, duration: 0.45, ease: "back.out(2)" })
        .call(play, ["knock"], "knock");

      // 3) กล่องไถลออกมา ตกพื้น แล้วเด้ง
      tl.addLabel("drop", "-=0.15")
        .to(gift, { x: dropX, duration: 0.62, ease: "power1.in" }, "drop")
        .to(gift, { y: floorY * 1.9, duration: 0.3, ease: "power2.out" }, "drop")
        .to(gift, { y: 0, duration: 0.32, ease: "power2.in" }, "drop+=0.3")
        .to(".gift-shadow", { autoAlpha: 1, scale: small, duration: 0.3 }, "drop+=0.32")
        .to(".gift-squash", { scaleX: 1.28, scaleY: 0.68, duration: 0.09, ease: "power2.out" }, "drop+=0.62")
        .to(".gift-squash", { scaleX: 1, scaleY: 1, duration: 0.8, ease: "elastic.out(1.2, 0.35)" })
        .to(".truck-body", { y: -7, duration: 0.12, repeat: 1, yoyo: true, ease: "power2.out" }, "drop+=0.45")
        .call(play, ["slide"], "drop")
        .call(play, ["thud", 0.8], "drop+=0.61");

      // 4) ปิดประตู แล้วรถออกตัวไป
      tl.addLabel("leave", "drop+=1.15")
        .to(".door", { rotation: 0, duration: 0.3, ease: "power2.in" }, "leave")
        .to(".truck-body", { rotation: -3, duration: 0.3, ease: "power2.out" }, "leave+=0.4")
        .to(truck, { x: offscreen, duration: 1.7, ease: "power2.in" }, "leave+=0.45")
        .to(".wheel", { rotation: spin * 2, duration: 1.7, ease: "power2.in" }, "leave+=0.45")
        .to(".truck-body", { rotation: 0, duration: 0.6, ease: "power1.inOut" }, "leave+=1")
        .set(truck, { autoAlpha: 0 }, "leave+=2.2")
        .call(play, ["doorClose"], "leave+=0.26")
        .call(play, ["horn"], "leave+=0.36")
        .call(play, ["engineOut", 1.7 / SPEED], "leave+=0.45");

      q(".puff").forEach((puff, i) => {
        const start = 0.45 + i * 0.13;
        const at = `leave+=${start}`;
        tl.set(puff, { autoAlpha: 0.75 }, at)
          .to(puff, {
            x: -truckW / 2 + i * truckW * 0.09 - 10,
            y: -24 - i * 9,
            scale: 1 + i * 0.16,
            duration: 1.1,
            ease: "power2.out",
          }, at)
          .to(puff, { autoAlpha: 0, duration: 0.7 }, `leave+=${start + 0.4}`);
      });

      // 5) กล่องกระโดดมากลางจอ ใหญ่ขึ้นทีละสเต็ป
      const hops = [
        { x: dropX * 0.5, scale: 0.68, height: 70 },
        { x: 0, scale: 1, height: 110 },
      ];
      hops.forEach((hop, i) => {
        const label = `hop${i}`;
        tl.addLabel(label, i === 0 ? "leave+=1.5" : ">-0.28")
          .to(".gift-squash", { scaleX: 1.16, scaleY: 0.8, duration: 0.16, ease: "power2.out" }, label)
          .to(".gift-squash", { scaleX: 0.92, scaleY: 1.12, duration: 0.14 }, `${label}+=0.16`)
          .to(gift, { x: hop.x, scale: hop.scale, duration: 0.56, ease: "none" }, `${label}+=0.18`)
          .to(gift, { y: -hop.height, duration: 0.28, ease: "power2.out" }, `${label}+=0.18`)
          .to(gift, { y: 0, duration: 0.28, ease: "power2.in" }, `${label}+=0.46`)
          .to(".gift-shadow", { x: hop.x, scale: hop.scale, duration: 0.56, ease: "none" }, `${label}+=0.18`)
          .to(".gift-squash", { scaleX: 1.18, scaleY: 0.78, duration: 0.08 }, `${label}+=0.74`)
          .to(".gift-squash", { scaleX: 1, scaleY: 1, duration: i ? 0.9 : 0.3, ease: i ? "elastic.out(1.2, 0.35)" : "power2.out" }, `${label}+=0.82`)
          .call(play, ["boing", i ? 0.8 : 1.1], `${label}+=0.18`)
          .call(play, ["thud", i ? 1 : 0.6], `${label}+=0.73`);
      });

      // 6) แสงกับข้อความชวนให้กด
      tl.to(".glow", { autoAlpha: 1, duration: 1.2, ease: "power2.out" }, "hop1+=0.74")
        .fromTo(".hint", { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out" }, "hop1+=1.3")
        .call(play, ["sparkle"], "hop1+=0.95")
        .call(() => {
          setReady(true);
          idleTl.current = idle();
        });
    },
    { scope: scene, dependencies: [started] }
  );

  // เปิดเสียงได้ตั้งแต่การแตะครั้งแรก ไม่ว่าจะแตะหน้าไหน
  const wakeAudio = () => {
    sfx.current ??= startAudio();
  };

  // เริ่มเพลงคลอเมื่อถึงฉากที่ตั้งไว้ใน config.js
  const scenes = ["truck", "box", "chat", "birthday", "universe"];
  const reached = scenes.indexOf(page ?? (started ? "truck" : ""));
  useEffect(() => {
    if (reached >= Math.max(0, scenes.indexOf(MUSIC_FROM))) sfx.current?.startMusic();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reached]);

  const handleStart = () => {
    wakeAudio();
    document.fonts?.load("800 100px Kanit", `321HAPPY${NAME}`); // โหลดฟอนต์ฉากวันเกิดรอไว้
    document.fonts?.load("700 80px Charmonman", SIGNATURE); // ฟอนต์ลายเซ็น
    const jump = devParams.get("scene");
    if (["chat", "birthday"].includes(jump)) return goTo(jump, center());
    if (["photos", "cake", "flowers", "letter"].includes(jump)) return goTo("universe", center());
    setStarted(true);
  };

  const openGift = () => {
    setReady(false); // กันกดซ้ำ
    if (MUSIC_FROM === "box") sfx.current?.startMusic();
    idleTl.current?.kill();

    const box = scene.current.querySelector(".gift").getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height * 0.42; // ปากกล่อง

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      goTo("chat", { x, y });
      return;
    }

    const burst = (options) =>
      confetti({
        origin: { x: x / window.innerWidth, y: y / window.innerHeight },
        colors: ["#e2483d", "#f6b93b", "#fff4e0", "#ffb199", "#7fc4c0"],
        ...options,
      });

    gsap
      .timeline()
      .to(".hint", { autoAlpha: 0, duration: 0.2 }, 0)
      // กล่องสั่นแรงขึ้นเรื่อย ๆ
      .to(".gift-squash", { rotation: 0, scaleX: 1.12, scaleY: 0.84, duration: 0.2, ease: "power2.out" }, 0)
      .to(".gift-squash", { keyframes: { rotation: [0, -4, 4, -6, 6, -8, 8, 0] }, duration: 0.6, ease: "none" }, 0.2)
      .call(play, ["knock"], 0.2)
      // ฝากระเด็น แสงพุ่ง พลุออก
      .addLabel("pop", 0.82)
      .call(play, ["pop"], "pop")
      .call(() => {
        burst({ particleCount: 110, spread: 75, startVelocity: 52 });
        burst({ particleCount: 50, spread: 130, startVelocity: 34, scalar: 1.3 });
      }, null, "pop")
      .to(".gift-squash", { scaleX: 0.9, scaleY: 1.14, duration: 0.1 }, "pop")
      .to(".gift-squash", { scaleX: 1, scaleY: 1, duration: 0.8, ease: "elastic.out(1.2, 0.35)" }, "pop+=0.1")
      .to(".gift-lid", { y: -330, duration: 0.75, ease: "power2.out" }, "pop")
      .to(".gift-lid", { x: 150, rotation: 230, transformOrigin: "50% 50%", duration: 0.95, ease: "power1.out" }, "pop")
      .to(".gift-lid", { autoAlpha: 0, duration: 0.3 }, "pop+=0.65")
      .fromTo(
        ".gift-light",
        { autoAlpha: 0, scaleX: 0.4, scaleY: 0, transformOrigin: "50% 100%" },
        { autoAlpha: 1, scaleX: 1, scaleY: 1, duration: 0.45, ease: "back.out(1.6)" },
        "pop"
      )
      // ฉากถัดไปขยายออกมาจากปากกล่อง
      .call(play, ["whoosh"], "pop+=0.95")
      .call(() => goTo("chat", { x, y }), null, "pop+=1");
  };

  return (
    <main className="scene" ref={scene}>
      <div className="moon" />
      {STARS.map(([x, y], i) => (
        <i key={i} className="star" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}

      <Hills />
      <div className="road" />
      <div className="glow" />

      <div className="stage">
        {[0, 1, 2, 3, 4].map((i) => (
          <i key={i} className="puff" />
        ))}
        <div className="gift-shadow" />
        <button
          type="button"
          className="gift"
          onClick={() => contextSafe(openGift)()}
          disabled={!ready}
          aria-label="กล่องของขวัญ แตะเพื่อเปิด"
        >
          <span className="gift-squash">
            <Gift />
          </span>
        </button>
        <Truck />
      </div>

      <p className="hint">{HINT_TEXT}</p>

      {page === "countdown" && (
        <Countdown play={play} onTap={wakeAudio} onDone={() => setPage(null)} />
      )}
      {shown("chat") && (
        <Chat origin={origin} play={play} onEntered={clearUnder} onDone={(point) => goTo("birthday", point)} />
      )}
      {shown("birthday") && (
        <Birthday origin={origin} onEntered={clearUnder} onDone={() => goTo("universe", center())} />
      )}
      {page === "universe" && (
        <Universe origin={origin} play={play} onEntered={clearUnder} startAt={devParams.get("scene") ?? "photos"} />
      )}

      {!started && (page === null || page === "countdown") && (
        <div className="intro" inert={page === "countdown"}>
          <h1>{INTRO_TEXT}</h1>
          <button type="button" onClick={handleStart}>{START_TEXT}</button>
        </div>
      )}
    </main>
  );
}

function Truck() {
  return (
    <svg className="truck" viewBox="0 0 420 220" aria-hidden="true">
      <defs>
        <linearGradient id="beam" x1="0" x2="1">
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="210" cy="214" rx="190" ry="6" fill="#0b1230" opacity="0.45" />

      <g className="truck-body">
        <path d="M402 146 L560 112 L560 214 L402 160 Z" fill="url(#beam)" />

        {/* ตู้ท้ายรถ */}
        <rect x="12" y="22" width="262" height="164" rx="14" fill="#fff4e0" />
        <path d="M12 128 H274 V186 H26 A14 14 0 0 1 12 172 Z" fill="#e2483d" />
        <rect x="12" y="120" width="262" height="8" fill="#f6b93b" />

        {/* ซองจดหมายหัวใจ */}
        <g transform="translate(101 42)">
          <rect width="92" height="62" rx="7" fill="#fff" stroke="#e2483d" strokeWidth="5" />
          <path d="M4 6 L46 38 L88 6" fill="none" stroke="#e2483d" strokeWidth="5" strokeLinejoin="round" />
          <path d="M46 57 C28 44 31 29 40 29 C44 29 46 33 46 35 C46 33 48 29 52 29 C61 29 64 44 46 57 Z" fill="#e2483d" />
        </g>

        {/* หัวรถ */}
        <path d="M274 62 H340 Q354 62 361 75 L383 114 Q404 119 404 138 V186 H274 Z" fill="#e2483d" />
        <path d="M290 78 H334 Q342 78 346 85 L362 114 H290 Z" fill="#bfe6ee" />
        <path d="M300 114 L318 78 H330 L312 114 Z" fill="#fff" opacity="0.55" />
        <rect x="290" y="128" width="22" height="6" rx="3" fill="#9e2b25" />
        <rect x="393" y="140" width="13" height="20" rx="5" fill="#ffe9a8" />
        <rect x="8" y="180" width="402" height="12" rx="6" fill="#2b2f55" />
        <rect x="12" y="150" width="8" height="18" rx="3" fill="#ffb199" />

        {/* ประตูหลัง */}
        <rect className="door" x="6" y="26" width="10" height="152" rx="5" fill="#d9c7a5" />
      </g>

      {[90, 330].map((cx) => (
        <g className="wheel" key={cx}>
          <circle cx={cx} cy="188" r="28" fill="#1c2042" />
          <circle cx={cx} cy="188" r="14" fill="#d8dcef" />
          <path d={`M${cx - 11} 188 H${cx + 11} M${cx} 177 V199`} stroke="#1c2042" strokeWidth="4" />
        </g>
      ))}
    </svg>
  );
}

function Gift() {
  return (
    <svg className="gift-art" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <linearGradient id="giftLight" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff1cc" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path className="gift-light" d="M26 90 L-70 -230 H270 L174 90 Z" fill="url(#giftLight)" visibility="hidden" />
      <g className="gift-box">
        <rect x="22" y="84" width="156" height="116" rx="8" fill="#f6b93b" />
        <rect x="22" y="84" width="156" height="16" fill="#cf9122" opacity="0.6" />
        <rect x="86" y="84" width="28" height="116" fill="#e2483d" />
      </g>
      <g className="gift-lid">
        <rect x="12" y="60" width="176" height="34" rx="8" fill="#ffcb57" />
        <rect x="84" y="60" width="32" height="34" fill="#f05c50" />
        <path d="M98 60 C62 62 36 44 46 24 C56 6 90 22 100 58 Z" fill="#e2483d" />
        <path d="M102 60 C138 62 164 44 154 24 C144 6 110 22 100 58 Z" fill="#e2483d" />
        <path d="M92 52 C74 50 58 40 62 32 C68 24 84 36 92 52 Z" fill="#a92e27" />
        <path d="M108 52 C126 50 142 40 138 32 C132 24 116 36 108 52 Z" fill="#a92e27" />
        <circle cx="100" cy="54" r="12" fill="#f05c50" />
      </g>
    </svg>
  );
}

function Hills() {
  return (
    <svg className="hills" viewBox="0 0 1200 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path d="M0 170 Q160 60 340 150 T700 130 T1010 120 T1200 160 V300 H0 Z" fill="#2c3a78" />
      <path d="M0 230 Q220 130 460 215 T880 200 T1200 220 V300 H0 Z" fill="#212c60" />
      {[[330, 186], [452, 196], [700, 200], [828, 186]].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <rect width="46" height="60" fill="#161e47" />
          <path d="M-7 2 L23 -24 L53 2 Z" fill="#101638" />
          <rect x="9" y="14" width="11" height="13" fill="#ffd98a" />
          <rect x="27" y="14" width="11" height="13" fill="#ffd98a" opacity="0.55" />
        </g>
      ))}
    </svg>
  );
}
