// เสียงทั้งหมดสร้างสดด้วย Web Audio ไม่ต้องใช้ไฟล์ mp3
const VOLUME = 0.8; // 0 = เงียบ, 1 = ดังสุด

export function createSounds(ctx) {
    const master = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 12;
    master.gain.value = VOLUME;
    master.connect(limiter).connect(ctx.destination);

   const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  // เสียงโน้ต: ไล่ความถี่ from -> to แล้วค่อย ๆ เบาลง
    function tone({ type = "sine", from, to = from, dur, gain, at = 0, attack = 0.005, cutoff }) {
        const t = ctx.currentTime + at;
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(from, t);
        osc.frequency.exponentialRampToValueAtTime(to, t + dur);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(gain, t + attack);
        amp.gain.exponentialRampToValueAtTime(gain * 0.04, t + dur);
        amp.gain.linearRampToValueAtTime(0, t + dur + 0.04);
        let tail = osc;
        if (cutoff) {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = cutoff;
        tail = osc.connect(lp);
        }
        tail.connect(amp).connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.05);
    }

  // เสียงลม/เสียงกระแทก: noise ผ่านฟิลเตอร์
    function noise({ filter = "bandpass", from, to = from, q = 1, dur, gain, at = 0, attack = 0.005 }) {
        const t = ctx.currentTime + at;
        const src = ctx.createBufferSource();
        const f = ctx.createBiquadFilter();
        const amp = ctx.createGain();
        src.buffer = noiseBuffer;
        src.loop = true;
        f.type = filter;
        f.Q.value = q;
        f.frequency.setValueAtTime(from, t);
        f.frequency.exponentialRampToValueAtTime(to, t + dur);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(gain, t + attack);
        amp.gain.exponentialRampToValueAtTime(gain * 0.04, t + dur);
        amp.gain.linearRampToValueAtTime(0, t + dur + 0.04);
        src.connect(f).connect(amp).connect(master);
        src.start(t);
        src.stop(t + dur + 0.05);
    }

    let engine = null;

    return {
        // รถวิ่งเข้ามา แล้วเดินเบารออยู่
        engineIn(dur) {
        const t = ctx.currentTime;
        const a = ctx.createOscillator();
        const b = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const chug = ctx.createGain();
        const lfo = ctx.createOscillator();
        const lfoAmp = ctx.createGain();
        const amp = ctx.createGain();
        a.type = "sawtooth";
        b.type = "square";
        lp.type = "lowpass";
        lp.frequency.value = 520;
        chug.gain.value = 0.7;
        lfoAmp.gain.value = 0.3;
        for (const [o, k] of [[a, 1], [b, 1.51]]) {
            o.frequency.setValueAtTime(128 * k, t);
            o.frequency.exponentialRampToValueAtTime(58 * k, t + dur);
            o.connect(lp);
        }
        lfo.frequency.setValueAtTime(26, t);
        lfo.frequency.linearRampToValueAtTime(11, t + dur);
        lfo.connect(lfoAmp).connect(chug.gain);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(0.19, t + dur * 0.4);
        amp.gain.exponentialRampToValueAtTime(0.06, t + dur);
        lp.connect(chug).connect(amp).connect(master);
        [a, b, lfo].forEach((o) => o.start(t));
        engine = { a, b, lfo, amp };
    },
    // เร่งเครื่องออกไปจนเสียงหาย
    engineOut(dur) {
        if (!engine) return;
        const t = ctx.currentTime;
        const { a, b, lfo, amp } = engine;
        for (const [o, k] of [[a, 1], [b, 1.51]]) {
            o.frequency.cancelScheduledValues(t);
            o.frequency.setValueAtTime(58 * k, t);
            o.frequency.exponentialRampToValueAtTime(150 * k, t + dur);
          }
        lfo.frequency.setValueAtTime(11, t);
        lfo.frequency.linearRampToValueAtTime(30, t + dur);
        amp.gain.cancelScheduledValues(t);
        amp.gain.setValueAtTime(0.06, t);
        amp.gain.exponentialRampToValueAtTime(0.22, t + dur * 0.35);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.15);
        [a, b, lfo].forEach((o) => o.stop(t + dur * 1.2));
        engine = null;
    },
    brake() {
        tone({ type: "triangle", from: 1500, to: 1150, dur: 0.4, gain: 0.09, attack: 0.06 });
        noise({ filter: "highpass", from: 3200, dur: 0.5, gain: 0.13, at: 0.38, attack: 0.02 });
    },
    knock() {
        [0, 0.18, 0.36].forEach((at) => {
        tone({ from: 230, to: 90, dur: 0.12, gain: 0.5, at });
        noise({ from: 900, dur: 0.05, gain: 0.25, at });
        });
    },
    door() {
        tone({ type: "sawtooth", from: 170, to: 380, dur: 0.4, gain: 0.13, attack: 0.08, cutoff: 1200 });
        noise({ from: 1800, dur: 0.04, gain: 0.35 });
    },
    doorClose() {
        tone({ from: 160, to: 60, dur: 0.14, gain: 0.5 });
        noise({ from: 1400, dur: 0.06, gain: 0.35 });
    },
    slide() {
        noise({ from: 500, to: 1800, dur: 0.45, gain: 0.4, attack: 0.15 });
    },
    thud(size = 1) {
      tone({ from: 170, to: 48, dur: 0.22, gain: 0.75 * size });
      noise({ filter: "lowpass", from: 900, to: 200, dur: 0.12, gain: 0.4 * size });
    },
    horn() {
        [[0, 0.13], [0.2, 0.26]].forEach(([at, dur]) => {
            tone({ type: "square", from: 440, dur, gain: 0.12, at, cutoff: 1800 });
            tone({ type: "square", from: 554, dur, gain: 0.1, at, cutoff: 1800 });
        });
    },
    boing(pitch = 1) {
      tone({ from: 210 * pitch, to: 640 * pitch, dur: 0.26, gain: 0.34, attack: 0.02 });
    },
    sparkle() {
        [1318.5, 1661.2, 1975.5, 2637, 3322.4].forEach((from, i) => {
            tone({ type: "triangle", from, dur: 1.1, gain: 0.13, at: i * 0.09 });
            tone({ from, dur: 0.8, gain: 0.04, at: i * 0.09 + 0.24 });
        });
    },
    // ฝากล่องกระเด็น
    pop() {
        tone({ from: 260, to: 900, dur: 0.12, gain: 0.6 });
        noise({ filter: "highpass", from: 1500, dur: 0.3, gain: 0.4 });
        [784, 987.8, 1174.7, 1568].forEach((from, i) => {
            tone({ type: "triangle", from, dur: 0.7, gain: 0.16, at: 0.06 + i * 0.07 });
        });
    },
    whoosh() {
        noise({ from: 300, to: 3200, q: 0.8, dur: 1, gain: 0.5, attack: 0.55 });
    },
    tick(pitch = 1) {
        tone({ type: "triangle", from: 1100 * pitch, to: 800 * pitch, dur: 0.07, gain: 0.4 });
    },
    firework() {
        tone({ from: 500, to: 1500, dur: 0.22, gain: 0.08, attack: 0.05 });
        tone({ from: 130, to: 42, dur: 0.4, gain: 0.7, at: 0.22 });
        noise({ filter: "lowpass", from: 2600, to: 300, dur: 0.6, gain: 0.45, at: 0.22 });
    },
    // 3 2 1
    count(pitch = 1) {
        tone({ from: 150, to: 46, dur: 0.4, gain: 0.8 });
        tone({ type: "square", from: 523 * pitch, dur: 0.35, gain: 0.13, cutoff: 2400 });
        tone({ type: "triangle", from: 1046 * pitch, dur: 0.5, gain: 0.14 });
    },
    // เสียงไต่ขึ้นก่อนระเบิด
    riser(dur) {
        noise({ from: 300, to: 6000, q: 0.9, dur, gain: 0.5, attack: dur * 0.92 });
        tone({ type: "sawtooth", from: 90, to: 720, dur, gain: 0.16, attack: dur * 0.9, cutoff: 1800 });
    },
    // คอร์ดประจำแต่ละคำ ไล่ขึ้นจนถึงชื่อ
    stab(i) {
        const chords = [
            [261.6, 329.6, 392],
            [293.7, 370, 440],
            [349.2, 440, 523.3],
            [392, 493.9, 587.3, 784],
        ];
        const last = i >= chords.length - 1;
        tone({ from: 160, to: 42, dur: 0.45, gain: 0.9 });
        noise({ filter: "highpass", from: 5000, dur: last ? 0.9 : 0.3, gain: 0.16 });
        chords[Math.min(i, chords.length - 1)].forEach((from) => {
            tone({ type: "sawtooth", from, dur: last ? 2.2 : 0.9, gain: 0.12, attack: 0.01, cutoff: 2200 });
        });
    },
    // แชต: ข้อความเข้า / แฟนกดตอบ
    message() {
        tone({ from: 660, to: 880, dur: 0.1, gain: 0.3 });
        tone({ from: 990, dur: 0.16, gain: 0.2, at: 0.08 });
    },
    send() {
        tone({ from: 420, to: 980, dur: 0.14, gain: 0.34 });
    },
    setMuted(muted) {
        master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.02);
        },
    };
}

// ต้องเรียกจากการแตะ/คลิกเท่านั้น ไม่งั้นเบราว์เซอร์จะบล็อกเสียง
export function startAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    // iPhone รุ่นที่รองรับ: ให้มีเสียงแม้เปิดโหมดเงียบอยู่
    if (navigator.audioSession) navigator.audioSession.type = "playback";
    const ctx = new Ctx();
    ctx.resume();
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) ctx.suspend();
        else ctx.resume();
    });
    return createSounds(ctx);
}
