const vElement = document.getElementById('v_src');
const cElement = document.getElementById('out');
const ctx = cElement.getContext('2d');
const n = document.getElementById('n');
const s = document.getElementById('s');
const chakraFill = document.getElementById('chakra-fill');
const flash = document.getElementById('flash');
const statusLabel = document.getElementById('status-label');

// Off-screen canvas for masking
const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');

let pwr = [0, 0]; 
let wasOpen = [false, false];
let chakra = 100;
const maxChakra = 100;
let isCloneMode = false;
let cloneCooldown = 0;
let lastSegmentationResult = null;

function checkOpen(pts) {
    let count = 0;
    const wrist = pts[0];
    const tips = [8, 12, 16, 20];
    const pips = [6, 10, 14, 18];
    for (let i = 0; i < tips.length; i++) {
        const tip = pts[tips[i]];
        const pip = pts[pips[i]];
        if (Math.hypot(tip.x - wrist.x, tip.y - wrist.y) > Math.hypot(pip.x - wrist.x, pip.y - wrist.y)) count++;
    }
    return count >= 3;
}

// --- AUDIO SYSTEM ---
class NarutoAudio {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.masterGain.gain.value = 0.5;

        this.rasenganGain = this.ctx.createGain();
        this.rasenganGain.gain.value = 0;
        this.setupRasengan();

        this.chidoriGain = this.ctx.createGain();
        this.chidoriGain.gain.value = 0;
        this.setupChidori();
    }

    setupRasengan() {
        const bufferSize = 2 * this.ctx.sampleRate;
        const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) output[i] = Math.random() * 2 - 1;
        const whiteNoise = this.ctx.createBufferSource();
        whiteNoise.buffer = noiseBuffer;
        whiteNoise.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass'; filter.frequency.value = 400; filter.Q.value = 10;
        const lfo = this.ctx.createOscillator();
        lfo.frequency.value = 5; 
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 200;
        lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
        whiteNoise.connect(filter); filter.connect(this.rasenganGain);
        this.rasenganGain.connect(this.masterGain); whiteNoise.start();
    }

    setupChidori() {
        const createChirp = () => {
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sawtooth'; osc.frequency.value = 2000 + Math.random() * 3000;
            const mod = this.ctx.createOscillator();
            mod.frequency.value = 50 + Math.random() * 100;
            const modGain = this.ctx.createGain();
            modGain.gain.value = 1000;
            mod.connect(modGain); modGain.connect(osc.frequency);
            osc.connect(g); g.connect(this.chidoriGain);
            osc.start(); mod.start();
            setInterval(() => { osc.frequency.setTargetAtTime(1500 + Math.random() * 4000, this.ctx.currentTime, 0.05); }, 50);
        };
        for (let i = 0; i < 3; i++) createChirp();
        this.chidoriGain.connect(this.masterGain);
    }

    playPuff() {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.1);
        g.gain.setValueAtTime(0.5, this.ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
        osc.connect(g); g.connect(this.masterGain);
        osc.start(); osc.stop(this.ctx.currentTime + 0.2);
    }

    update(pL, pR, isClash, chakra) {
        if (this.ctx.state === 'suspended') return;
        const chakraMult = chakra > 0 ? 1 : 0;
        this.rasenganGain.gain.setTargetAtTime(pL * 0.4 * chakraMult, this.ctx.currentTime, 0.1);
        this.chidoriGain.gain.setTargetAtTime(pR * 0.3 * chakraMult, this.ctx.currentTime, 0.1);
        this.masterGain.gain.setTargetAtTime(isClash ? 0.8 : 0.5, this.ctx.currentTime, 0.1);
    }
}

let narutoAudio = null;
window.addEventListener('click', () => {
    if (!narutoAudio) narutoAudio = new NarutoAudio();
    if (narutoAudio.ctx.state === 'suspended') narutoAudio.ctx.resume();
}, { once: true });

// --- PARTICLE SYSTEM ---
class Particle {
    constructor(x, y, color, type) {
        this.x = x; this.y = y; this.color = color; this.type = type;
        this.size = Math.random() * (type === 'smoke' ? 20 : 4) + 2;
        this.life = 1.0;
        this.decay = Math.random() * 0.02 + (type === 'smoke' ? 0.04 : 0.02);
        if (type === 'wind') { this.angle = Math.random() * Math.PI * 2; }
        else if (type === 'smoke') { this.vx = (Math.random() - 0.5) * 15; this.vy = (Math.random() - 0.5) * 15; }
        else { this.vx = (Math.random() - 0.5) * 10; this.vy = (Math.random() - 0.5) * 10; this.vy += 0.1; }
    }
    update() {
        if (this.type === 'wind') { this.angle += 0.2; this.x += Math.cos(this.angle) * 3; this.y += Math.sin(this.angle) * 3; }
        else { this.x += this.vx || 0; this.y += this.vy || 0; }
        this.life -= this.decay;
    }
    draw(c) {
        c.save(); c.globalAlpha = this.life; c.fillStyle = this.color;
        if (this.type !== 'smoke') { c.shadowBlur = 10; c.shadowColor = this.color; }
        c.beginPath(); c.arc(this.x, this.y, this.size, 0, Math.PI * 2); c.fill(); c.restore();
    }
}
let particles = [];
function spawnParticles(x, y, color, type, count = 1) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y, color, type));
}

// --- SEGMENTATION ---
const selfieSegmentation = new SelfieSegmentation({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation/${file}`
});
selfieSegmentation.setOptions({ modelSelection: 1 });
selfieSegmentation.onResults((results) => {
    lastSegmentationResult = results;
});

function onResults(res) {
    const ratioX = cElement.width / window.innerWidth;
    const ratioY = cElement.height / window.innerHeight;
    cElement.width = vElement.videoWidth;
    cElement.height = vElement.videoHeight;
    maskCanvas.width = cElement.width;
    maskCanvas.height = cElement.height;

    ctx.save();
    ctx.clearRect(0, 0, cElement.width, cElement.height);

    // 1. DRAW RAW VIDEO (Preserves original background and main user)
    ctx.drawImage(vElement, 0, 0, cElement.width, cElement.height);

    // 2. PROCESS KAGE BUNSHIN (Draw clones & re-draw main user on top)
    if (isCloneMode && lastSegmentationResult) {
        maskCtx.clearRect(0, 0, maskCanvas.width, maskCanvas.height);
        maskCtx.drawImage(lastSegmentationResult.segmentationMask, 0, 0, maskCanvas.width, maskCanvas.height);
        
        // Extract the user without background
        const personCanvas = document.createElement('canvas');
        personCanvas.width = maskCanvas.width;
        personCanvas.height = maskCanvas.height;
        const pCtx = personCanvas.getContext('2d');
        pCtx.drawImage(lastSegmentationResult.image, 0, 0, personCanvas.width, personCanvas.height);
        pCtx.globalCompositeOperation = 'destination-in';
        pCtx.drawImage(maskCanvas, 0, 0, personCanvas.width, personCanvas.height);

        // 3. DRAW CLONES (These will overlap the original video background and main user)
        // Clone Left
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.filter = 'brightness(0.6) hue-rotate(20deg)';
        ctx.drawImage(personCanvas, -280, 20);
        ctx.restore();
        // Clone Right
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.filter = 'brightness(0.6) hue-rotate(-20deg)';
        ctx.drawImage(personCanvas, 280, 20);
        ctx.restore();
        // Clone Back
        ctx.save();
        ctx.globalAlpha = 0.65;
        ctx.filter = 'blur(3px) grayscale(0.8) brightness(0.8)';
        ctx.drawImage(personCanvas, 0, -80, personCanvas.width * 0.85, personCanvas.height * 0.85);
        ctx.restore();

        // 4. RE-DRAW MAIN USER (This puts the main user ON TOP of the clones, pushing clones "behind")
        ctx.drawImage(personCanvas, 0, 0);
    }

    let fL = false; let fR = false;
    let posL = null; let posR = null;
    let closedCount = 0;

    n.style.display = 'none'; s.style.display = 'none';

    if (res.multiHandLandmarks) {
        res.multiHandLandmarks.forEach((pts, i) => {
            const label = res.multiHandedness[i].label;
            const isR = label === 'Right';
            const idx = isR ? 1 : 0;

            ctx.save();
            ctx.shadowBlur = 15; ctx.shadowColor = isR ? '#ffffff' : '#00fbff';
            drawConnectors(ctx, pts, HAND_CONNECTIONS, {color: isR ? '#a0cfff' : '#00d4ff', lineWidth: 4});
            drawLandmarks(ctx, pts, {color: '#ffffff', lineWidth: 1, radius: 2});
            ctx.restore();

            const open = checkOpen(pts);
            if (!open) closedCount++;
            if (open && chakra > 0) pwr[idx] += 0.05; else pwr[idx] -= 0.15;
            pwr[idx] = Math.max(0, Math.min(1, pwr[idx]));

            if (open && !wasOpen[idx] && chakra > 5) {
                const vid = isR ? s : n;
                vid.currentTime = 0; vid.play();
            }
            wasOpen[idx] = open;

            const wrist = pts[0]; const knk = pts[9];
            if (pwr[idx] > 0.01) {
                const tx = (wrist.x + knk.x) / 2; const ty = (wrist.y + knk.y) / 2;
                const scrX = (1 - tx) * window.innerWidth;
                const scrY = ty * window.innerHeight;
                if (isR) { 
                    fR = true; posR = { x: scrX, y: scrY };
                    s.style.left = `${posR.x}px`; s.style.top = `${posR.y}px`;
                    s.style.display = 'block'; s.style.opacity = pwr[idx]; 
                    spawnParticles((1-tx) * cElement.width, ty * cElement.height, '#ffffff', 'spark', 2);
                } else { 
                    fL = true; posL = { x: scrX, y: scrY - 120 };
                    n.style.left = `${posL.x}px`; n.style.top = `${posL.y}px`;
                    n.style.display = 'block'; n.style.opacity = pwr[idx]; 
                    spawnParticles((1-tx) * cElement.width, ty * cElement.height, '#00fbff', 'wind', 2);
                }
            }
        });

        if (closedCount === 2 && res.multiHandLandmarks.length === 2 && cloneCooldown <= 0) {
            const h1 = res.multiHandLandmarks[0][0]; const h2 = res.multiHandLandmarks[1][0];
            if (Math.hypot(h1.x - h2.x, h1.y - h2.y) < 0.15 && chakra > 30) {
                isCloneMode = !isCloneMode; cloneCooldown = 50; chakra -= 30;
                flash.classList.add('smoke-flash'); flash.style.opacity = 1;
                setTimeout(() => flash.style.opacity = 0, 200);
                if (narutoAudio) narutoAudio.playPuff();
                for(let k=0; k<20; k++) spawnParticles(Math.random() * cElement.width, Math.random() * cElement.height, '#fff', 'smoke', 1);
                statusLabel.innerText = isCloneMode ? "CLONE MODE ACTIVE" : "Chakra Level";
                statusLabel.style.color = isCloneMode ? "#ffcc00" : "#00fbff";
            }
        }
    }

    if (cloneCooldown > 0) cloneCooldown--;
    chakra = Math.max(0, Math.min(maxChakra, chakra + (fL || fR ? (isCloneMode ? -0.6 : -0.2) : 0.4)));
    chakraFill.style.width = `${chakra}%`;
    if (chakra < 20) chakraFill.classList.add('low-chakra'); else chakraFill.classList.remove('low-chakra');

    let isClashing = false;
    if (fL && fR && posL && posR) {
        const dist = Math.hypot(posL.x - posR.x, posL.y - posR.y);
        if (dist < 250) {
            isClashing = true; document.body.classList.add('shake');
            flash.style.opacity = (250 - dist) / 500; chakra -= 1.5;
            spawnParticles(((posL.x + posR.x) / 2) * ratioX, ((posL.y + posR.y) / 2) * ratioY, '#ffcc00', 'spark', 5);
        } else { document.body.classList.remove('shake'); flash.style.opacity = 0; }
    } else { document.body.classList.remove('shake'); flash.style.opacity = 0; }

    if (narutoAudio) narutoAudio.update(pwr[0], pwr[1], isClashing, chakra);
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => { p.update(); p.draw(ctx); });

    if (!fL) { pwr[0] = Math.max(0, pwr[0] - 0.15); if (pwr[0] > 0.01) { n.style.display = 'block'; n.style.opacity = pwr[0]; } wasOpen[0] = false; }
    if (!fR) { pwr[1] = Math.max(0, pwr[1] - 0.15); if (pwr[1] > 0.01) { s.style.display = 'block'; s.style.opacity = pwr[1]; } wasOpen[1] = false; }
    ctx.restore();
}

const hands = new Hands({ locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}` });
hands.setOptions({ maxNumHands: 2, modelComplexity: 1, minDetectionConfidence: 0.65, minTrackingConfidence: 0.65 });
hands.onResults(onResults);

const camera = new Camera(vElement, {
    onFrame: async () => {
        await selfieSegmentation.send({ image: vElement });
        await hands.send({ image: vElement });
    },
    width: 1280, height: 720
});
camera.start();
