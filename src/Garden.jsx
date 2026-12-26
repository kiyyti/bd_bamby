import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { NAME } from "./config";
import { createGarden } from "./flowers";
import "./Garden.css";

// ---------- ปรับง่าย ๆ ตรงนี้ ----------
const TITLE = `ดอกไม้ทั้งสวนนี้ ให้ ${NAME} คนเดียว`;
const HINT = "แตะตรงไหนก็ได้ ดอกไม้จะบานตรงนั้น";
const NEXT_TEXT = "อ่านจดหมาย";
// ----------------------------------------

export default function Garden({ play, onDone }) {
  const root = useRef(null);
  const canvas = useRef(null);
  const garden = useRef(null);
  const [leaving, setLeaving] = useState(false);

  const { contextSafe } = useGSAP(
    () => {
      let chimes = 0;
      const g = createGarden(canvas.current, {
        onBloom: (flower) => play("bloom", chimes++, flower.loud),
      });
      garden.current = g;
      const tick = (time, deltaMs) => g.draw(time, Math.min(deltaMs, 50) / 1000);
      gsap.ticker.add(tick);

      play("gardenMusic");
      gsap
        .timeline()
        .to(g.fx, { alpha: 1, duration: 1.6, ease: "power1.inOut" }, 0)
        .from(".gd-title", { autoAlpha: 0, y: 22, duration: 1.6, ease: "power2.out" }, 7.5)
        .from(".gd-hint", { autoAlpha: 0, duration: 1 }, 10.5)
        .from(".uv-next", { autoAlpha: 0, y: 14, duration: 0.8, ease: "power2.out" }, 12);

      return () => {
        gsap.ticker.remove(tick);
        g.destroy();
      };
    },
    { scope: root }
  );

  const plant = (e) => {
    if (leaving || e.target.closest("button")) return;
    garden.current.add(e.clientX, e.clientY);
  };

  // ลมพัดกลีบปลิว สวนค่อย ๆ จาง
  const leave = () => {
    setLeaving(true);
    play("whoosh");
    play("stopTune");
    const { fx } = garden.current;
    gsap
      .timeline({ onComplete: () => setTimeout(onDone) })
      .to(".gd-ui", { autoAlpha: 0, duration: 0.5 }, 0)
      .to(fx, { storm: 1, duration: 1.4, ease: "power2.in" }, 0)
      .to(fx, { alpha: 0, duration: 1.1, ease: "power1.in" }, 0.7);
  };

  return (
    <div className="gd" ref={root} onPointerDown={plant}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="gd-ui">
        <h2 className="gd-title">{TITLE}</h2>
        <div className="gd-foot">
          <p className="gd-hint">{HINT}</p>
          <button type="button" className="uv-next" disabled={leaving} onClick={() => contextSafe(leave)()}>{NEXT_TEXT}</button>
        </div>
      </div>
    </div>
  );
}
