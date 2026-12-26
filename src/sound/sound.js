import { MUSIC_VOLUME } from "../config";

// เพลงคลอ: ใช้ไฟล์แรกในโฟลเดอร์ src/music
const MUSIC = Object.values(
    import.meta.glob("../music/*.{mp3,m4a,aac,wav,ogg,MP3,M4A,WAV}", { eager: true, query: "?url", import: "default" })
)[0];

// เสียงทั้งหมดสร้างสดด้วย Web Audio ไม่ต้องใช้ไฟล์ mp3
const MIC_SENSITIVITY = 1; // เป่าแล้วไม่ค่อยดับ ให้เพิ่มเป็น 1.5   ดับเองทั้งที่ไม่ได้เป่า ให้ลดเป็น 0.6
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
    let breath = null; // เสียงเป่าที่กำลังดังอยู่
    let tune = null; // เพลงกล่องดนตรีที่กำลังเล่นอยู่
    let mic = null; // ไมค์ที่เปิดอยู่
    let music = null; // เพลงคลอ

    function fadeMusic(on, seconds) {
        const { el, gain } = music;
        const t = ctx.currentTime;
        clearTimeout(music.timer);
        music.on = on;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(gain.gain.value, t);
        gain.gain.linearRampToValueAtTime(on ? MUSIC_VOLUME : 0, t + seconds);
        if (on) el.play().catch(() => {});
        else music.timer = setTimeout(() => el.pause(), seconds * 1000 + 50);
    }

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
    // เป่าเทียน: ลมยาวตามเวลาที่กดค้าง หยุดได้ทันทีเมื่อปล่อย
    blow(dur) {
        const t = ctx.currentTime;
        const src = ctx.createBufferSource();
        const f = ctx.createBiquadFilter();
        const amp = ctx.createGain();
        src.buffer = noiseBuffer;
        src.loop = true;
        f.type = "bandpass";
        f.frequency.setValueAtTime(700, t);
        f.frequency.linearRampToValueAtTime(1500, t + dur);
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.exponentialRampToValueAtTime(0.35, t + 0.15);
        src.connect(f).connect(amp).connect(master);
        src.start(t);
        src.stop(t + dur + 0.3);
        breath = amp;
    },
    stopBlow() {
        breath?.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        breath = null;
    },
    // เทียนดับทีละเล่ม เสียงไล่ขึ้น
    puff(i, micOpen) {
        // ตอนเปิดไมค์ไม่เล่นเสียงลม เพราะจะย้อนเข้าไมค์แล้วนับเป็นการเป่า
        if (!micOpen) noise({ filter: "lowpass", from: 1800, to: 300, dur: 0.22, gain: 0.4 });
        tone({ type: "triangle", from: 440 * 2 ** ((i * 2) / 12), dur: 0.5, gain: 0.22 });
    },
    // Happy Birthday แบบกล่องดนตรี (ทำนองเก่ากว่า 100 ปี ไม่มีลิขสิทธิ์แล้ว)
    birthdayTune() {
        const beat = 0.42;
        const notes = [
            [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
            [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
            [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
            [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 3],
        ];
        tune = ctx.createGain();
        tune.connect(master);
        let at = ctx.currentTime + 0.05;
        notes.forEach(([note, beats]) => {
            [[12, 0.2], [24, 0.05]].forEach(([up, gain]) => {
                const osc = ctx.createOscillator();
                const amp = ctx.createGain();
                osc.type = "triangle";
                osc.frequency.value = 440 * 2 ** ((note + up - 69) / 12);
                amp.gain.setValueAtTime(0.0001, at);
                amp.gain.exponentialRampToValueAtTime(gain, at + 0.008);
                amp.gain.exponentialRampToValueAtTime(0.0001, at + 1.1);
                osc.connect(amp).connect(tune);
                osc.start(at);
                osc.stop(at + 1.15);
            });
            at += beats * beat;
        });
    },
    stopTune() {
        tune?.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        tune = null;
    },
    // กล้องโพลารอยด์: ชัตเตอร์ / มอเตอร์ดันรูปออก / รูปพุ่งออกมาตอนกล้องรวน
    shutter() {
        noise({ filter: "highpass", from: 2500, dur: 0.05, gain: 0.55 });
        noise({ from: 1300, dur: 0.07, gain: 0.55, at: 0.09 });
        tone({ from: 1900, to: 5200, dur: 0.5, gain: 0.04, at: 0.12, attack: 0.1 });
    },
    printPhoto() {
        for (let i = 0; i < 9; i++) {
            tone({ type: "sawtooth", from: 118, to: 104, dur: 0.075, gain: 0.17, at: i * 0.089, cutoff: 900 });
            noise({ from: 2200, q: 2, dur: 0.05, gain: 0.12, at: i * 0.089 });
        }
    },
    pluck(i) {
        const scale = [0, 2, 4, 7, 9];
        const step = scale[i % 5] + 12 * (Math.floor(i / 5) % 3);
        noise({ filter: "highpass", from: 2500, dur: 0.05, gain: 0.25 });
        tone({ type: "triangle", from: 392 * 2 ** (step / 12), dur: 0.35, gain: 0.2 });
    },
    // เปิดไมค์ แล้วคืนฟังก์ชันที่บอกว่าตอนนี้เป่าแรงแค่ไหน (0 = ไม่ได้เป่า)
    // เสียงวิเคราะห์ในเครื่องนี้เท่านั้น ไม่มีการบันทึกหรือส่งออกไปไหน
    async openMic() {
        const session = navigator.audioSession;
        if (session) session.type = "play-and-record"; // Safari ต้องตั้งก่อนขอไมค์
        let stream;
        try {
            // ปิดตัวตัดเสียงรบกวน เพราะมันมองเสียงลมเป็นเสียงรบกวนแล้วลบทิ้ง
            stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
            });
        } catch (error) {
            if (session) session.type = "playback";
            throw error;
        }
        await ctx.resume();

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0;
        source.connect(analyser);
        const wave = new Float32Array(analyser.fftSize);
        const spectrum = new Float32Array(analyser.frequencyBinCount);
        mic = { stream, source };

        const openedAt = ctx.currentTime;
        let ambient = 0.004; // ระดับเสียงห้องตอนยังไม่เป่า
        let score = 0;
        let steady = 0; // เสียงลมต่อเนื่องมานานกี่วินาที
        let last = openedAt;

        return () => {
            const now = ctx.currentTime;
            const dt = Math.min(0.1, now - last);
            if (dt < 0.015) return score > 0.5 ? Math.min(1.6, 0.6 + score * 0.5) : 0;
            last = now;

            analyser.getFloatTimeDomainData(wave);
            const loud = Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
            // ครึ่งวินาทีแรก: ฟังเสียงห้องก่อน
            if (now - openedAt < 0.5) {
                ambient = Math.max(ambient, Math.min(loud, 0.03));
                return 0;
            }

            const threshold = Math.max(0.018, ambient * 2.5) / MIC_SENSITIVITY;
            analyser.getFloatFrequencyData(spectrum);
            const blowing = loud > threshold && noisiness(spectrum, ctx.sampleRate / analyser.fftSize) > 0.36;
            // ต้องเป่าต่อเนื่องเกิน 0.2 วินาทีถึงนับ จะได้ไม่ดับเพราะเสียงปรบมือหรือคำพูดสั้น ๆ
            steady = blowing ? Math.min(0.4, steady + dt) : Math.max(0, steady - dt * 3);
            const target = blowing && steady > 0.2 ? Math.min(2, loud / threshold) : 0;
            score += (target - score) * Math.min(1, dt * 9);
            return score > 0.5 ? Math.min(1.6, 0.6 + score * 0.5) : 0;
        };
    },
    closeMic() {
        if (!mic) return;
        mic.source.disconnect();
        mic.stream.getTracks().forEach((track) => track.stop());
        mic = null;
        if (navigator.audioSession) navigator.audioSession.type = "playback";
        ctx.resume();
    },
    // ดอกไม้บาน: กระดิ่งแก้วใบเล็ก ดอกเอกได้เสียงยาวกว่า
    bloom(i, loud) {
        const scale = [0, 4, 7, 9, 12, 16, 19];
        const from = 523.25 * 2 ** (scale[(i * 3) % scale.length] / 12);
        tone({ from, dur: loud ? 2.6 : 1.1, gain: loud ? 0.2 : 0.055, attack: 0.012 });
        tone({ from: from * 2.01, dur: loud ? 1.6 : 0.6, gain: loud ? 0.06 : 0.018, attack: 0.01 });
    },
    // เพลงในสวน: คอร์ดนุ่ม ๆ กับพิณไล่ขึ้น วนไปจนกว่าจะออกจากสวน
    gardenMusic() {
        if (music) return; // มีเพลงคลออยู่แล้ว ไม่เล่นซ้อน
        tune = ctx.createGain();
        tune.gain.setValueAtTime(0.0001, ctx.currentTime);
        tune.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2);
        tune.connect(master);
        const out = tune;
        const chords = [
            [48, 55, 64, 71, 74], [45, 52, 60, 67, 72], [41, 53, 60, 64, 69], [43, 55, 62, 65, 71],
        ];
        const note = (midi, at, dur, gain, attack, type) => {
            const osc = ctx.createOscillator();
            const amp = ctx.createGain();
            osc.type = type;
            osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
            amp.gain.setValueAtTime(0.0001, at);
            amp.gain.exponentialRampToValueAtTime(gain, at + attack);
            amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
            osc.connect(amp).connect(out);
            osc.start(at);
            osc.stop(at + dur + 0.05);
        };
        const BAR = 3.6;
        const start = ctx.currentTime + 0.1;
        for (let bar = 0; bar < 48; bar++) {
            const chord = chords[bar % 4];
            const at = start + bar * BAR;
            chord.slice(0, 3).forEach((n) => note(n, at, BAR + 1.4, 0.045, 1.2, "triangle"));
            [0, 1, 2, 3, 4, 3, 2, 3].forEach((k, i) => note(chord[k] + 12, at + (i * BAR) / 8, 1.5, 0.055, 0.01, "sine"));
        }
    },
    // คลี่กระดาษ / ปากกาเขียนลายเซ็น
    paper() {
        noise({ from: 2600, to: 1500, q: 0.7, dur: 0.3, gain: 0.2, attack: 0.05 });
        noise({ from: 1800, to: 3400, q: 0.7, dur: 0.4, gain: 0.16, at: 0.32, attack: 0.08 });
    },
    pen(dur) {
        for (let at = 0; at < dur - 0.1; at += 0.17) {
            noise({ from: 3600 + Math.random() * 1800, q: 1.6, dur: 0.11 + Math.random() * 0.05, gain: 0.1, at, attack: 0.03 });
        }
    },
    // พิมพ์จดหมาย: เสียงแป้นเบา ๆ สูงต่ำไม่เท่ากันทุกครั้ง
    key() {
        noise({ from: 1900 + Math.random() * 1300, q: 1.4, dur: 0.035, gain: 0.17 });
        tone({ from: 260 + Math.random() * 70, to: 150, dur: 0.04, gain: 0.06 });
    },
    // เตรียมเพลงคลอ ต้องเรียกตอนแตะครั้งแรก เพราะ Safari ให้สิทธิ์เล่นเฉพาะตอนนั้น
    prepareMusic() {
        if (!MUSIC || music) return;
        const el = new Audio(MUSIC);
        el.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
        music = { el, gain, on: false, timer: 0 };
        el.play().then(() => {
            if (music.on) return;
            el.pause();
            el.currentTime = 0;
        }, () => {});
    },
    startMusic() {
        if (music && !music.started) {
            music.started = true;
            fadeMusic(true, 2.5);
        }
    },
    pauseMusic() {
        if (music?.started) fadeMusic(false, 1.2);
    },
    resumeMusic() {
        if (music?.started) fadeMusic(true, 3);
    },
    // สลับไปแท็บอื่นให้เพลงหยุด กลับมาแล้วเล่นต่อ
    musicVisible(visible) {
        if (!music?.on) return;
        if (visible) music.el.play().catch(() => {});
        else music.el.pause();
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
    const sounds = createSounds(ctx);
    sounds.prepareMusic();
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) ctx.suspend();
        else ctx.resume();
        sounds.musicVisible(!document.hidden);
    });
    return sounds;
}

// แยกเสียงลมออกจากเสียงพูดหรือเพลง: เสียงลมมีทุกความถี่เกลี่ยกัน (ใกล้ 0.5)
// ส่วนเสียงพูดกับดนตรีเป็นยอดแหลม ๆ เว้นช่วง (ต่ำกว่า 0.3)
function noisiness(decibels, hzPerBin) {
    const bands = [];
    const width = Math.round(320 / hzPerBin);
    for (let from = Math.round(250 / hzPerBin); (from + width) * hzPerBin < 3600; from += width) {
        let logs = 0;
        let sum = 0;
        for (let i = from; i < from + width; i++) {
            const power = 10 ** (Math.max(decibels[i], -160) / 10);
            logs += Math.log(power);
            sum += power;
        }
        bands.push(Math.exp(logs / width) / (sum / width));
    }
    return bands.reduce((a, b) => a + b, 0) / bands.length;
}
