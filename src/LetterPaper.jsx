import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { COUNTDOWN_TO } from "./config";
import { LETTER, LETTER_END, SIGN_FROM, SIGNATURE } from "./letter";
import "./LetterPaper.css";

const TYPE_TIME = 0.075; // พิมพ์ตัวละกี่วินาที (มากขึ้น = ช้าลง)
const LINE_PAUSE = 0.6; // จบแต่ละย่อหน้าหยุดกี่วินาที
const SIGN_TIME = 1.8; // เซ็นชื่อนานกี่วินาที

const DATE = new Date(COUNTDOWN_TO).toLocaleDateString("th-TH", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});

// แยกทีละตัว โดยสระกับวรรณยุกต์ไทยยังอยู่กับพยัญชนะ
const toLetters = (text) =>
  Intl.Segmenter
    ? [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text)].map((s) => s.segment)
    : [text];

export default function Letter({ play }) {
  const root = useRef(null);

  useGSAP(
    () => {
      const paper = root.current.querySelector(".lt-scroll");
      const lines = gsap.utils.toArray(".lt-line", root.current);
      const follow = () => paper.scrollTo({ top: paper.scrollHeight, behavior: "smooth" });

      const tl = gsap.timeline({ delay: 2.9 });
      tl.call(play, ["paper"], 0)
        .from(".lt-paper", { rotationX: -88, autoAlpha: 0, duration: 1, ease: "power2.out", transformOrigin: "50% 0%", transformPerspective: 1200 }, 0)
        .from(".lt-date", { autoAlpha: 0, duration: 0.6 }, 0.9)
        .from(".lt-stamp", { autoAlpha: 0, scale: 2, rotation: -20, duration: 0.28, ease: "power3.in" }, 1)
        .call(play, ["thud", 0.5], 1.27);

      // พิมพ์ทีละตัว: ตัวอักษรวางรอไว้ครบแล้วแต่ซ่อนอยู่ กระดาษจึงไม่ขยับระหว่างพิมพ์
      let at = 1.9;
      let keys = 0;
      const type = (line) => {
        gsap.utils.toArray(".lt-key", line).forEach((key) => {
          const text = key.textContent;
          const silent = !text.trim();
          tl.call(() => {
            root.current.querySelector(".lt-now")?.classList.remove("lt-now");
            key.classList.add("lt-on", "lt-now");
            // จดหมายยาวเกินกระดาษ: เลื่อนตามบรรทัดที่กำลังพิมพ์
            const below = key.getBoundingClientRect().bottom - paper.getBoundingClientRect().bottom + 40;
            if (below > 0) paper.scrollBy({ top: below, behavior: "smooth" });
          }, null, at);
          if (!silent && keys++ % 2 === 0) tl.call(play, ["key"], at);
          at += TYPE_TIME * (text === "\n" ? 6 : silent ? 2 : 1); // เว้นวรรคกับขึ้นบรรทัดใหม่หยุดนานกว่า
        });
        at += LINE_PAUSE;
      };
      lines.forEach(type);
      tl.call(() => root.current.querySelector(".lt-now")?.classList.remove("lt-now"), null, at);

      const end = at + 0.2;
      tl.from(".lt-end", { autoAlpha: 0, scale: 0.7, duration: 0.8, ease: "back.out(2)" }, end)
        .call(play, ["sparkle"], end)
        .call(follow, null, end)
        .from(".lt-from", { autoAlpha: 0, duration: 0.6 }, end + 1.2)
        // ลายเซ็นค่อย ๆ เขียนจากซ้ายไปขวา แล้วตวัดเส้นใต้
        .call(play, ["pen", SIGN_TIME + 0.6], end + 1.7)
        .fromTo(
          ".lt-sign",
          { clipPath: "inset(-40% 100% -40% -10%)" },
          { clipPath: "inset(-40% -15% -40% -10%)", duration: SIGN_TIME, ease: "sine.inOut" },
          end + 1.7
        )
        .set(".lt-flourish", { autoAlpha: 1 }, end + 1.6 + SIGN_TIME)
        .fromTo(".lt-flourish path", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.7, ease: "power2.inOut" }, end + 1.6 + SIGN_TIME);
    },
    { scope: root }
  );

  return (
    <div className="lt" ref={root}>
      <article className="lt-paper">
        <div className="lt-scroll">
          <header>
            <p className="lt-date">{DATE}</p>
            <div className="lt-stamp" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 20.5 C3 14 2.5 8.5 5 5.8 C7.4 3.4 10.8 4.4 12 7.4 C13.2 4.4 16.6 3.4 19 5.8 C21.5 8.5 21 14 12 20.5 Z" fill="#fff4e0" />
              </svg>
            </div>
          </header>

          {LETTER.map((line, i) => (
            <p key={i} className="lt-line">
              {toLetters(line).map((letter, j) => (
                <span key={j} className="lt-key">{letter}</span>
              ))}
            </p>
          ))}
          <p className="lt-end">{LETTER_END}</p>

          <footer>
            <span className="lt-from">{SIGN_FROM}</span>
            <span className="lt-sign">{SIGNATURE}</span>
            <svg className="lt-flourish" viewBox="0 0 220 30" aria-hidden="true">
              <path pathLength="1" d="M8 16 C60 4 128 4 204 11 C160 12 118 17 92 25" />
            </svg>
          </footer>
        </div>
      </article>
    </div>
  );
}
