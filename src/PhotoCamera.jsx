import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import "./PhotoCamera.css";

// ---------- ปรับง่าย ๆ ตรงนี้ ----------
const TITLE = "กล้องนี้เก็บเรื่องของเราไว้";
const SHUTTER_TEXT = "กดชัตเตอร์";
const JAM_TEXT = "เดี๋ยวนะ กล้องรวน!";
const ZOOM_HINT = "แตะรูปเพื่อดูใกล้ ๆ";
const NEXT_TEXT = "ไปต่อ";
// ----------------------------------------

// รูปในโฟลเดอร์ src/photos แบ่งเป็น 2 กลุ่มตามชื่อไฟล์
//   "01 คำบรรยาย.jpg" ขึ้นต้นด้วยเลข = ออกจากกล้องทีละใบตามลำดับ พร้อมคำบรรยาย
//   ชื่ออื่น ๆ                          = พ่นออกมารวดเดียวตอนกล้องรวน
//                                        ถ้าชื่อเป็นภาษาไทยจะโชว์เป็นคำบรรยาย ชื่อแบบ 38344_0 จะไม่โชว์
const FILES = Object.entries(
  import.meta.glob("./photos/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}", { eager: true, query: "?url", import: "default" })
).map(([path, url]) => {
  const name = path.split("/").pop().replace(/\.\w+$/, "").normalize("NFC");
  const [, order, caption] = name.match(/^(\d{1,2})[ _.-]+(.+)$/) ?? [];
  return { url, order: order ? Number(order) : Infinity, caption: caption ?? (/[ก-๙]/.test(name) ? name : "") };
});
const SINGLES = FILES.filter((f) => f.order < Infinity).sort((a, b) => a.order - b.order);
const PHOTOS = [...SINGLES, ...FILES.filter((f) => f.order === Infinity)];

// ลำดับช่องบนจอแบบสลับที่ แต่ได้ผลเหมือนเดิมทุกครั้ง
const SLOTS = PHOTOS.map((_, i) => i).sort((a, b) => ((a * 7919) % 101) - ((b * 7919) % 101) || a - b);
const wobble = (i, k) => (((i * 73 + k * 151) % 97) / 97) * 2 - 1; // ค่าสุ่มคงที่ -1 ถึง 1

export default function PhotoCamera({ play, onDone }) {
  const root = useRef(null);
  const busy = useRef(true);
  const [shot, setShot] = useState(0); // ถ่ายไปแล้วกี่ใบ
  const [stage, setStage] = useState("shoot"); // "shoot" | "jam" | "wall" | "leaving"
  const [zoomed, setZoomed] = useState(null);

  const prints = () => gsap.utils.toArray(".pc-print", root.current);

  // ตำแหน่งสุดท้ายของรูปแต่ละใบบนกำแพง
  const wallSpot = (i) => {
    const w = window.innerWidth, h = window.innerHeight;
    const cols = Math.max(2, Math.round(Math.sqrt((PHOTOS.length * w * 1.15) / h)));
    const rows = Math.ceil(PHOTOS.length / cols);
    const top = h * 0.06, bottom = Math.max(110, h * 0.14);
    const cw = (w * 0.96) / cols, ch = (h - top - bottom) / rows;
    const el = prints()[0];
    const slot = SLOTS[i], row = Math.floor(slot / cols), inRow = row === rows - 1 ? PHOTOS.length - row * cols : cols;
    return {
      x: ((slot % cols) - (inRow - 1) / 2) * cw + wobble(i, 1) * cw * 0.1,
      y: top + (row + 0.5) * ch - h / 2 + wobble(i, 2) * ch * 0.08,
      rotation: wobble(i, 3) * 11,
      scale: Math.min((cw * 1.12) / el.offsetWidth, (ch * 1.2) / el.offsetHeight),
    };
  };
  const slotY = () => {
    const camera = root.current.querySelector(".pc-camera").getBoundingClientRect();
    return camera.top + camera.height * 0.2 - window.innerHeight / 2;
  };

  const { contextSafe } = useGSAP(
    () => {
      gsap.set(".pc-print", { xPercent: -50, yPercent: -50, autoAlpha: 0 });
      gsap
        .timeline({ delay: 0.9, onComplete: () => { busy.current = false; } })
        .from(".pc-camera", { yPercent: 160, rotation: -14, duration: 1, ease: "back.out(1.3)" })
        .call(play, ["thud", 0.6], 0.45)
        .from(".pc-title", { autoAlpha: 0, y: -16, duration: 0.6 }, 0.5)
        .from(".pc-label", { autoAlpha: 0, y: 10, duration: 0.5 }, 0.8);
      if (SINGLES.length === 0) gsap.delayedCall(2.4, jam);
    },
    { scope: root }
  );

  // หมุนจอหรือย่อหน้าต่าง: จัดรูปบนกำแพงใหม่
  useEffect(() => {
    if (stage !== "wall") return;
    const onResize = () => prints().forEach((el, i) => gsap.to(el, { ...wallSpot(i), duration: 0.4 }));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  const flash = (tl, at) =>
    tl
      .call(play, ["shutter"], at)
      .fromTo(".pc-flash", { autoAlpha: 0.85 }, { autoAlpha: 0, duration: 0.55, ease: "power2.out", immediateRender: false }, at)
      .to(".pc-camera", { scale: 0.94, duration: 0.07, repeat: 1, yoyo: true }, at);

  // ถ่าย 1 ใบ: แฟลช → รูปไหลออกจากช่อง → ลอยขึ้นมา → ค่อย ๆ ชัด
  const shoot = () => {
    if (busy.current || stage !== "shoot") return;
    busy.current = true;

    const all = prints();
    const el = all[shot];
    const q = gsap.utils.selector(el);
    const last = shot === SINGLES.length - 1;
    const tl = gsap.timeline();

    flash(tl, 0);
    if (shot === 0) tl.to(".pc-title", { autoAlpha: 0, duration: 0.3 }, 0);
    if (shot > 0) {
      tl.set(all[shot - 1], { zIndex: shot }, 0)
        .to(all[shot - 1], { ...wallSpot(shot - 1), duration: 0.7, ease: "power3.inOut" }, 0.1);
    }
    const out = slotY();
    tl.call(play, ["printPhoto"], 0.3)
      .set(el, { x: 0, y: out + el.offsetHeight * 0.25, scale: 0.55, rotation: 0, zIndex: 50, autoAlpha: 1 }, 0.3)
      .set(q("img"), { filter: "brightness(0.25) sepia(1) blur(7px)" }, 0.3)
      .to(el, { y: out - el.offsetHeight * 0.26, duration: 0.8, ease: "steps(9)" }, 0.3)
      .set(el, { zIndex: 150 }, 1.1)
      .to(el, { y: -window.innerHeight * 0.13, scale: 1, rotation: wobble(shot, 4) * 5, duration: 0.6, ease: "back.out(1.5)" }, 1.1)
      .to(q("img"), { filter: "brightness(1) sepia(0) blur(0px)", duration: 1.5, ease: "power1.inOut" }, 1.25)
      .from(q(".pc-caption"), { autoAlpha: 0, y: 8, duration: 0.5 }, 2.1)
      .call(() => {
        setShot(shot + 1);
        if (last) gsap.delayedCall(1.6, jam);
        else busy.current = false;
      }, null, 2.2);
  };

  // กล้องรวน: สั่น แล้วพ่นรูปที่เหลือทั้งหมดออกมา
  function jam() {
    busy.current = true;
    setStage("jam");
    const all = prints();
    const rest = all.slice(SINGLES.length);
    const tl = gsap.timeline({ onComplete: () => setStage("wall") });
    const start = 1.3;
    const gap = Math.max(0.09, Math.min(0.2, 3 / Math.max(rest.length, 1)));

    if (SINGLES.length) tl.to(all[SINGLES.length - 1], { ...wallSpot(SINGLES.length - 1), zIndex: SINGLES.length, duration: 0.7, ease: "power3.inOut" }, 0.1);
    tl.call(play, ["knock"], 0.5)
      .to(".pc-camera", { keyframes: { rotation: [0, -4, 4, -6, 6, -7, 7, 0] }, duration: 0.7, ease: "none" }, 0.5);
    flash(tl, start);
    tl.to(".pc-camera", { x: 5, y: 4, duration: 0.05, repeat: Math.ceil((rest.length * gap) / 0.05 / 2) * 2 - 1, yoyo: true }, start);

    rest.forEach((el, k) => {
      const i = SINGLES.length + k;
      const at = start + k * gap;
      const spot = wallSpot(i);
      tl.set(el, { x: 0, y: slotY(), scale: 0.2, rotation: 0, zIndex: 40 + i, autoAlpha: 1 }, at)
        .call(play, ["pluck", k], at)
        .to(el, { x: spot.x, scale: spot.scale, rotation: spot.rotation + (k % 2 ? 360 : -360), duration: 0.95, ease: "power2.out" }, at)
        .to(el, { y: Math.min(spot.y, slotY()) - 90, duration: 0.4, ease: "power2.out" }, at)
        .to(el, { y: spot.y, duration: 0.55, ease: "bounce.out" }, at + 0.4)
        .set(el, { rotation: spot.rotation }, at + 0.96);
    });

    tl.to(".pc-camera", { yPercent: 190, rotation: 16, duration: 0.8, ease: "back.in(1.4)" }, ">-0.1");
  }

  // รูปทั้งหมดถูกดูดเข้ากลางจอ กลายเป็นจุดแสง
  const leave = () => {
    setStage("leaving");
    play("whoosh");
    gsap.to(prints(), {
      x: 0,
      y: 0,
      scale: 0,
      rotation: "+=200",
      autoAlpha: 0,
      duration: 0.9,
      ease: "power3.in",
      stagger: { each: 0.018, from: "random" },
      // รอให้พ้นจังหวะของ GSAP ก่อน ไม่งั้น animation ของฉากเค้กจะถูกล้างไปพร้อมฉากนี้
      onComplete: () => setTimeout(onDone),
    });
  };

  const filmLeft = SINGLES.length - shot;

  return (
    <div className="pc" ref={root}>
      {PHOTOS.map(({ url, caption }, i) => (
        <button
          key={url}
          type="button"
          className="pc-print"
          disabled={stage !== "wall"}
          onClick={() => {
            play("message");
            setZoomed(i);
          }}
          aria-label={`ดูรูป ${caption || i + 1}`}
        >
          <img src={url} alt="" draggable="false" />
          <span className="pc-caption">{caption}</span>
        </button>
      ))}

      <h2 className="pc-title">{TITLE}</h2>

      {(stage === "shoot" || stage === "jam") && (
        <div className="pc-dock">
          <button type="button" className="pc-camera" onClick={() => contextSafe(shoot)()} aria-label={SHUTTER_TEXT}>
            <Camera />
          </button>
          <p className="pc-label">
            {stage === "jam" || filmLeft === 0 ? JAM_TEXT : `${SHUTTER_TEXT} เหลือฟิล์ม ${filmLeft} ใบ`}
          </p>
        </div>
      )}

      {stage === "wall" && (
        <div className="pc-foot">
          <p>{ZOOM_HINT}</p>
          <button type="button" className="uv-next" onClick={() => contextSafe(leave)()}>{NEXT_TEXT}</button>
        </div>
      )}

      <div className="pc-flash" />

      {zoomed !== null && (
        <button type="button" className="pc-zoom" onClick={() => setZoomed(null)} aria-label="ปิดรูป" autoFocus>
          <span>
            <img src={PHOTOS[zoomed].url} alt={PHOTOS[zoomed].caption} />
            {PHOTOS[zoomed].caption && <b>{PHOTOS[zoomed].caption}</b>}
          </span>
        </button>
      )}
    </div>
  );
}

function Camera() {
  return (
    <svg viewBox="0 0 320 230" aria-hidden="true">
      <rect x="44" y="14" width="232" height="26" rx="10" fill="#c9b9f5" />
      <rect x="70" y="20" width="180" height="9" rx="4.5" fill="#23104a" />
      <rect x="10" y="32" width="300" height="190" rx="34" fill="#fff4e0" />
      <path d="M10 150 H310 V188 A34 34 0 0 1 276 222 H44 A34 34 0 0 1 10 188 Z" fill="#ff5fa2" />
      <rect x="10" y="146" width="300" height="8" fill="#ffd95e" />
      <rect x="36" y="56" width="62" height="34" rx="9" fill="#23104a" />
      <rect x="42" y="62" width="50" height="22" rx="5" fill="#fffbe6" />
      <rect x="236" y="56" width="44" height="34" rx="9" fill="#23104a" />
      <rect x="244" y="63" width="28" height="20" rx="4" fill="#7fc4ff" />
      <circle cx="160" cy="128" r="66" fill="#23104a" />
      <circle cx="160" cy="128" r="52" fill="#4a2a8a" />
      <circle cx="160" cy="128" r="38" fill="#170a33" />
      <circle cx="160" cy="128" r="22" fill="#7a4fd6" />
      <circle cx="145" cy="112" r="9" fill="#fff" opacity="0.85" />
      <circle cx="262" cy="118" r="19" fill="#9e1f3f" />
      <circle cx="262" cy="115" r="17" fill="#ff3d5e" />
      <path d="M58 197 C46 187 48 176 54 176 C57 176 58 179 58 180 C58 179 59 176 62 176 C68 176 70 187 58 197 Z" fill="#fff4e0" />
    </svg>
  );
}
