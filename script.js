/* ─── STATE ──────────────────────────────────────────── */
const MAX_SHOTS = 4, COUNTDOWN = 3;
let stream = null, photos = [], activeFilter = 'none';
let activeStickers = new Set(), isShooting = false;
let currentLayout = 'strip', frameColor = '#ffffff', userCaption = '';

const STICKER_SETS = {
  hearts:  ['🩷','💕','💗','💖','🫶'],
  stars:   ['⭐','🌟','✨','💫','🌠'],
  sparkle: ['✦','✧','❋','✿','❀'],
  flowers: ['🌸','🌺','🌷','🌻','🌼'],
  butter:  ['🦋','🌈','🫧','🫐','💜'],
};

/* ─── DOM ─────────────────────────────────────────────── */
const video         = document.getElementById('videoFeed');
const permScreen    = document.getElementById('permissionScreen');
const countOverlay  = document.getElementById('countdownOverlay');
const cNum          = document.getElementById('cNum');
const cLabel        = document.getElementById('cLabel');
const cRing         = document.getElementById('cRing');
const ringProg      = document.getElementById('ringProg');
const flashEl       = document.getElementById('flashOverlay');
const shutterBtn    = document.getElementById('shutterBtn');
const shotCounter   = document.getElementById('shotCounter');
const photoStrip    = document.getElementById('photoStrip');
const stripDate     = document.getElementById('stripDate');
const printBtn      = document.getElementById('printBtn');
const downloadBtn   = document.getElementById('downloadBtn');
const resetBtn      = document.getElementById('resetBtn');
const captureCanvas = document.getElementById('captureCanvas');
const stickerLayer  = document.getElementById('stickerLayer');
const toast         = document.getElementById('toast');
const printModal    = document.getElementById('printModal');
const polaroidStage = document.getElementById('polaroidStage');
const captionInput  = document.getElementById('captionInput');
const printOnlyZone = document.getElementById('printOnlyZone');
const burstCanvas   = document.getElementById('burstCanvas');
const progressDots  = document.getElementById('progressDots');
const vhsTime       = document.getElementById('vhsTime');
const scanLine      = document.getElementById('scanLine');

/* ═══════════════════════════════════════════════════════
   PARTICLE BACKGROUND
═══════════════════════════════════════════════════════ */
const pCanvas = document.getElementById('particleCanvas');
const pCtx    = pCanvas.getContext('2d');
let particles  = [];

function resizeParticles() {
  pCanvas.width  = window.innerWidth;
  pCanvas.height = window.innerHeight;
}
resizeParticles();
window.addEventListener('resize', resizeParticles);

const EMOJIS = ['✿','✦','♡','⭐','·','˚','*'];
function createParticle() {
  return {
    x: Math.random() * pCanvas.width,
    y: Math.random() * pCanvas.height,
    size: .7 + Math.random() * 1.4,
    speed: .15 + Math.random() * .4,
    opacity: .08 + Math.random() * .18,
    drift: (Math.random() - .5) * .3,
    emoji: Math.random() > .6 ? EMOJIS[Math.floor(Math.random()*EMOJIS.length)] : null,
    fontSize: 10 + Math.random() * 10,
  };
}
for (let i = 0; i < 60; i++) particles.push(createParticle());

function animateParticles() {
  pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
  particles.forEach(p => {
    p.y -= p.speed;
    p.x += p.drift;
    if (p.y < -20) { p.y = pCanvas.height + 10; p.x = Math.random() * pCanvas.width; }
    if (p.emoji) {
      pCtx.globalAlpha = p.opacity;
      pCtx.font = `${p.fontSize}px serif`;
      pCtx.fillText(p.emoji, p.x, p.y);
    } else {
      pCtx.beginPath();
      pCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      pCtx.fillStyle = `rgba(232,135,154,${p.opacity})`;
      pCtx.fill();
    }
  });
  pCtx.globalAlpha = 1;
  requestAnimationFrame(animateParticles);
}
animateParticles();

/* ═══════════════════════════════════════════════════════
   FILM STRIP (left panel) — using solid color placeholder frames
   with SVG patterns (no external images needed)
═══════════════════════════════════════════════════════ */
const FRAME_COLORS = [
  ['#f2c4ce','#e8879a'], ['#d9c4e8','#b899d4'],
  ['#b5d5c5','#7ab89e'], ['#e8c99a','#d4a96a'],
  ['#f2c4ce','#c96b80'], ['#d9c4e8','#c96b80'],
  ['#b5d5c5','#3d2c35'], ['#fdf6ee','#e8879a'],
];
const FRAME_EMOJIS = ['🌸','✨','💕','🌷','⭐','🫶','🎀','💫'];

function buildFilmStrip() {
  const container = document.getElementById('filmFrames');
  // Double up for seamless loop
  const all = [...FRAME_COLORS, ...FRAME_COLORS];
  all.forEach((colors, i) => {
    const idx = i % FRAME_COLORS.length;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 160 120">
      <defs>
        <radialGradient id="g${idx}" cx="40%" cy="40%">
          <stop offset="0%" stop-color="${colors[0]}"/>
          <stop offset="100%" stop-color="${colors[1]}"/>
        </radialGradient>
      </defs>
      <rect width="160" height="120" fill="url(#g${idx})"/>
      <text x="80" y="55" text-anchor="middle" font-size="32" font-family="serif">${FRAME_EMOJIS[idx]}</text>
      <text x="80" y="90" text-anchor="middle" font-size="11" font-family="'Caveat',cursive" fill="${colors[1]}" opacity="0.8">photo ${idx+1} ♡</text>
    </svg>`;
    const div = document.createElement('div');
    div.className = 'film-frame';
    div.innerHTML = `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}" alt="">`;
    container.appendChild(div);
  });
}
buildFilmStrip();

/* ═══════════════════════════════════════════════════════
   TICKER BAR
═══════════════════════════════════════════════════════ */
const TICKER_ITEMS = [
  '📸 take 4 photos','🌸 choose your filter','✨ add cute stickers',
  '🖨️ print your strip','💕 share with besties','🎀 memories forever',
  '✿ press space to snap','🌷 smile, you look amazing','⭐ life is beautiful',
];
function buildTicker() {
  const track = document.getElementById('tickerTrack');
  const doubled = [...TICKER_ITEMS, ...TICKER_ITEMS];
  doubled.forEach(txt => {
    const span = document.createElement('div');
    span.className = 'ticker-item';
    span.innerHTML = `${txt} <span style="opacity:.5">✦</span>`;
    track.appendChild(span);
  });
}
buildTicker();

/* ═══════════════════════════════════════════════════════
   ROTATING TIPS
═══════════════════════════════════════════════════════ */
const TIPS = [
  { emoji:'💡', title:'Lighting tip', text:'Face a window for soft, flattering natural light. Avoid backlighting!' },
  { emoji:'🌸', title:'Pose idea', text:'Try tilting your head slightly — it adds life and personality to photos.' },
  { emoji:'✨', title:'Filter magic', text:'The "dreamy" filter adds a soft glow that looks gorgeous in low light.' },
  { emoji:'🤪', title:'Have fun!', text:'The best photos happen when you\'re laughing. Make each other crack up!' },
  { emoji:'🎀', title:'Group tip', text:'Lean heads together for a cozy, intimate group photo vibe.' },
];
let tipIdx = 0;
function rotateTip() {
  const t = TIPS[tipIdx % TIPS.length];
  document.getElementById('tipEmoji').textContent  = t.emoji;
  document.getElementById('tipTitle').textContent  = t.title;
  document.getElementById('tipText').textContent   = t.text;
  tipIdx++;
}
setInterval(rotateTip, 5000);

/* ═══════════════════════════════════════════════════════
   ROTATING SONGS
═══════════════════════════════════════════════════════ */
const SONGS = [
  { title:'café terrace', artist:'lovelysnap radio ✿' },
  { title:'golden hour', artist:'soft aesthetic ☀️' },
  { title:'polaroid dreams', artist:'film & hearts 🎞️' },
  { title:'blossom lane', artist:'spring vibes 🌸' },
];
let songIdx = 0;
function rotateSong() {
  songIdx = (songIdx + 1) % SONGS.length;
  document.getElementById('songTitle').textContent  = SONGS[songIdx].title;
  document.getElementById('songArtist').textContent = SONGS[songIdx].artist;
}
setInterval(rotateSong, 8000);

/* ═══════════════════════════════════════════════════════
   VHS CLOCK
═══════════════════════════════════════════════════════ */
let elapsed = 0;
setInterval(() => {
  elapsed++;
  const m = String(Math.floor(elapsed/60)).padStart(2,'0');
  const s = String(elapsed % 60).padStart(2,'0');
  vhsTime.textContent = `${m}:${s}`;
}, 1000);

/* ═══════════════════════════════════════════════════════
   INIT STRIP + DOTS
═══════════════════════════════════════════════════════ */
function initStrip() {
  photoStrip.innerHTML = '';
  progressDots.innerHTML = '';
  for (let i = 0; i < MAX_SHOTS; i++) {
    const s = document.createElement('div');
    s.className = 'strip-slot'; s.id = `slot-${i}`;
    s.innerHTML = `<div class="slot-placeholder"><span class="ph-num">${i+1}</span><span class="ph-label">snap here ♡</span></div>`;
    photoStrip.appendChild(s);
    const dot = document.createElement('div');
    dot.className = 'pdot'; dot.id = `dot-${i}`;
    progressDots.appendChild(dot);
  }
  stripDate.textContent = new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'});
}
initStrip();

/* ═══════════════════════════════════════════════════════
   CAMERA
═══════════════════════════════════════════════════════ */
document.getElementById('allowCamBtn').addEventListener('click', async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video:{ facingMode:'user', width:{ideal:1280}, height:{ideal:960} }, audio:false
    });
    video.srcObject = stream;
    video.onloadedmetadata = () => {
      permScreen.style.transition = 'opacity .5s';
      permScreen.style.opacity = '0';
      setTimeout(() => permScreen.style.display = 'none', 500);
      shutterBtn.disabled = false;
      showToast('Camera ready! Strike a pose 📸');
      // Update burst canvas size
      const rect = burstCanvas.parentElement.getBoundingClientRect();
      burstCanvas.width  = rect.width;
      burstCanvas.height = rect.height;
    };
  } catch(err) {
    permScreen.querySelector('p').textContent =
      err.name === 'NotAllowedError' ? 'Camera blocked — allow it in browser settings.' : `Error: ${err.message}`;
    showToast('Could not access camera 😔');
  }
});

/* ═══════════════════════════════════════════════════════
   FILTERS
═══════════════════════════════════════════════════════ */
document.querySelectorAll('.filter-pill').forEach(p => p.addEventListener('click', () => {
  document.querySelectorAll('.filter-pill').forEach(x => x.classList.remove('active'));
  p.classList.add('active'); activeFilter = p.dataset.filter; video.className = `filter-${activeFilter}`;
}));

/* ═══════════════════════════════════════════════════════
   STICKERS
═══════════════════════════════════════════════════════ */
document.querySelectorAll('.sticker-toggle').forEach(btn => btn.addEventListener('click', () => {
  const k = btn.dataset.sticker; btn.classList.toggle('active');
  activeStickers.has(k) ? activeStickers.delete(k) : activeStickers.add(k);
  renderLiveStickers();
}));

function renderLiveStickers() {
  stickerLayer.innerHTML = '';
  const emojis = []; activeStickers.forEach(k => emojis.push(...STICKER_SETS[k]));
  const count = Math.min(12, emojis.length * 2);
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div'); el.className = 'sticker';
    el.textContent = emojis[i % emojis.length];
    el.style.top  = `${5  + Math.random() * 90}%`;
    el.style.left = `${3  + Math.random() * 94}%`;
    el.style.fontSize = `${.9 + Math.random() * 1.4}rem`;
    el.style.animationDelay    = `${Math.random() * 4}s`;
    el.style.animationDuration = `${4 + Math.random() * 4}s`;
    el.style.transform = `rotate(${-30 + Math.random() * 60}deg)`;
    stickerLayer.appendChild(el);
  }
}

/* ═══════════════════════════════════════════════════════
   SHUTTER SOUND
═══════════════════════════════════════════════════════ */
function playShutter() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const buf = ctx.createBuffer(1, ctx.sampleRate * .12, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++)
      d[i] = (Math.random()*2-1) * Math.exp(-i / (ctx.sampleRate * .025));
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain();
    g.gain.setValueAtTime(.4, 0);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .12);
    src.connect(g); g.connect(ctx.destination); src.start();
  } catch(e) {}
}

/* ═══════════════════════════════════════════════════════
   COUNTDOWN with ring
═══════════════════════════════════════════════════════ */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const RING_CIRCUMFERENCE = 2 * Math.PI * 54; // ~339

async function countdown() {
  countOverlay.classList.add('active');
  cLabel.classList.add('show');

  for (let n = COUNTDOWN; n >= 1; n--) {
    cNum.textContent = n;
    cRing.classList.add('show');
    // Ring starts full, drains over 900ms
    ringProg.style.strokeDashoffset = '0';
    ringProg.style.transition = 'none';
    await sleep(20);
    ringProg.style.transition = `stroke-dashoffset .9s linear`;
    ringProg.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;
    await sleep(900);
    cRing.classList.remove('show');
    await sleep(100);
  }

  cLabel.classList.remove('show');
  countOverlay.classList.remove('active');
  ringProg.style.strokeDashoffset = '0';
}

/* ═══════════════════════════════════════════════════════
   BURST PARTICLE EFFECT (on capture)
═══════════════════════════════════════════════════════ */
const bCtx = burstCanvas.getContext('2d');
let burstParticles = [];

function triggerBurst() {
  const cx = burstCanvas.width / 2, cy = burstCanvas.height / 2;
  const BURST_EMOJIS = ['✨','💕','🌸','⭐','💫','🩷','✿'];
  for (let i = 0; i < 18; i++) {
    const angle = (Math.PI * 2 / 18) * i;
    const speed = 2 + Math.random() * 4;
    burstParticles.push({
      x: cx, y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      emoji: BURST_EMOJIS[Math.floor(Math.random() * BURST_EMOJIS.length)],
      size: 14 + Math.random() * 12,
    });
  }
  animateBurst();
}

function animateBurst() {
  bCtx.clearRect(0, 0, burstCanvas.width, burstCanvas.height);
  burstParticles = burstParticles.filter(p => p.life > 0);
  burstParticles.forEach(p => {
    p.x  += p.vx; p.y += p.vy;
    p.vy += .08; // gravity
    p.life -= .025;
    bCtx.globalAlpha = p.life;
    bCtx.font = `${p.size}px serif`;
    bCtx.fillText(p.emoji, p.x - p.size/2, p.y);
  });
  bCtx.globalAlpha = 1;
  if (burstParticles.length > 0) requestAnimationFrame(animateBurst);
  else bCtx.clearRect(0, 0, burstCanvas.width, burstCanvas.height);
}

/* ═══════════════════════════════════════════════════════
   CONFETTI SHOWER (when strip is complete)
═══════════════════════════════════════════════════════ */
function launchConfetti() {
  const CONF = ['🌸','✨','💕','🎀','⭐','💫','🌷','✿'];
  for (let i = 0; i < 30; i++) {
    setTimeout(() => {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      el.textContent = CONF[Math.floor(Math.random() * CONF.length)];
      el.style.left    = `${10 + Math.random() * 80}vw`;
      el.style.top     = `${-5}vh`;
      const dx = (Math.random() - .5) * 150;
      const dy = 60 + Math.random() * 60;
      el.style.setProperty('--dx', `${dx}px`);
      el.style.setProperty('--dy', `${dy}vh`);
      el.style.setProperty('--r',  `${Math.random() * 720}deg`);
      el.style.setProperty('--dur', `${1.5 + Math.random() * 1.5}s`);
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 3500);
    }, i * 80);
  }
}

/* ═══════════════════════════════════════════════════════
   CAPTURE
═══════════════════════════════════════════════════════ */
async function capturePhoto() {
  if (!stream || isShooting || photos.length >= MAX_SHOTS) return;
  isShooting = true; shutterBtn.disabled = true;
  await countdown();
  flashEl.classList.add('flash');
  playShutter();
  triggerBurst();

  const w = video.videoWidth || 640, h = video.videoHeight || 480;
  captureCanvas.width = w; captureCanvas.height = h;
  const ctx = captureCanvas.getContext('2d');
  ctx.save(); ctx.translate(w,0); ctx.scale(-1,1); ctx.drawImage(video,0,0,w,h); ctx.restore();
  applyCanvasFilter(ctx, w, h, activeFilter);
  drawStickersOnCanvas(ctx, w, h);

  const dataURL = captureCanvas.toDataURL('image/jpeg', .92);
  photos.push(dataURL);

  const idx  = photos.length - 1;
  const slot = document.getElementById(`slot-${idx}`);
  slot.innerHTML = '';
  const img = document.createElement('img'); img.src = dataURL; img.alt = `Photo ${idx+1}`;
  slot.appendChild(img);

  // Fill progress dot
  document.getElementById(`dot-${idx}`).classList.add('filled');

  await sleep(80);
  flashEl.classList.remove('flash');
  shotCounter.textContent = `${photos.length} / ${MAX_SHOTS}`;

  if (photos.length < MAX_SHOTS) {
    shutterBtn.disabled = false;
    const msgs = ['Love it! Keep going ✨','Halfway there 🌸','One more! 💕'];
    showToast(msgs[photos.length - 1] || 'Looking great!');
  } else {
    shutterBtn.disabled = true; shutterBtn.style.opacity = '.4';
    printBtn.disabled = false; downloadBtn.disabled = false;
    launchConfetti();
    showToast('Strip complete! Ready to print 🖨️');
  }
  isShooting = false;
}
shutterBtn.addEventListener('click', capturePhoto);

/* ═══════════════════════════════════════════════════════
   CANVAS FILTER
═══════════════════════════════════════════════════════ */
function applyCanvasFilter(ctx, w, h, f) {
  if (f === 'none') return;
  const id = ctx.getImageData(0,0,w,h), d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    let r=d[i],g=d[i+1],b=d[i+2];
    if      (f==='pink')   { r=Math.min(255,r*1.15+15); g*=.88; b*=.92; }
    else if (f==='warm')   { r=Math.min(255,r*1.1+10); g=Math.min(255,g*1.02+5); b*=.82; }
    else if (f==='bw')     { const gr=r*.299+g*.587+b*.114; r=g=b=Math.min(255,gr*1.1); }
    else if (f==='dreamy') { r=Math.min(255,r*1.08+8); g=Math.min(255,g*1.05+5); b=Math.min(255,b*1.15+10); }
    d[i]=r; d[i+1]=g; d[i+2]=b;
  }
  ctx.putImageData(id,0,0);
}

/* ═══════════════════════════════════════════════════════
   STICKERS ON CANVAS
═══════════════════════════════════════════════════════ */
function drawStickersOnCanvas(ctx, w, h) {
  if (!activeStickers.size) return;
  const ch = stickerLayer.children; ctx.globalAlpha = .82;
  for (let i = 0; i < ch.length; i++) {
    const el = ch[i];
    ctx.font = `${parseFloat(el.style.fontSize) * (w/500)}px serif`;
    ctx.fillText(el.textContent, parseFloat(el.style.left)/100*w, parseFloat(el.style.top)/100*h);
  }
  ctx.globalAlpha = 1;
}

/* ─── helpers ─── */
function roundRect(ctx,x,y,w,h,r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y); ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r); ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h); ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r); ctx.quadraticCurveTo(x,y,x+r,y); ctx.closePath();
}
function el(tag, cls) { const e = document.createElement(tag); e.className = cls; return e; }

/* ═══════════════════════════════════════════════════════
   PRINT MODAL
═══════════════════════════════════════════════════════ */
printBtn.addEventListener('click', () => { if (!photos.length) return; renderStage(); printModal.classList.add('open'); });
[document.getElementById('modalClose'), document.getElementById('modalBackdrop'), document.getElementById('modalCancelBtn')]
  .forEach(x => x.addEventListener('click', () => printModal.classList.remove('open')));

document.querySelectorAll('.layout-btn').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.layout-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); currentLayout = btn.dataset.layout; renderStage();
}));
captionInput.addEventListener('input', () => { userCaption = captionInput.value; renderStage(); });
document.querySelectorAll('.theme-swatch').forEach(sw => sw.addEventListener('click', () => {
  document.querySelectorAll('.theme-swatch').forEach(s => s.classList.remove('active'));
  sw.classList.add('active'); frameColor = sw.dataset.color; renderStage();
}));

function renderStage() {
  polaroidStage.innerHTML = '';
  const cap = userCaption || 'a memory worth keeping ♡';
  const dt  = stripDate.textContent;
  const isDark = frameColor === '#1a0d12';
  const tc = isDark ? '#f2c4ce' : '#c96b80';
  const sc2 = isDark ? '#888' : '#bbb';

  if (currentLayout === 'strip') {
    const wrap = el('div','pv-strip-wrap');
    const body = el('div','pv-strip-body'); body.style.background = frameColor;
    photos.forEach(src => { const ph=el('div','pv-strip-photo'); const i=document.createElement('img'); i.src=src; ph.appendChild(i); body.appendChild(ph); });
    const foot=el('div','pv-strip-footer'); foot.style.background=frameColor;
    foot.innerHTML=`<span class="lbl" style="color:${tc}">${cap}</span><span class="dt" style="color:${sc2}">${dt}</span>`;
    wrap.appendChild(body); wrap.appendChild(foot); polaroidStage.appendChild(wrap);

  } else if (currentLayout === 'grid') {
    const rots=[-2.5,1.8,2.2,-1.6]; const grid=el('div','pv-grid-wrap');
    photos.forEach((src,i) => {
      const pol=el('div','pv-polaroid'); pol.style.background=frameColor; pol.style.transform=`rotate(${rots[i]||0}deg)`;
      const img=document.createElement('img'); img.src=src;
      const c=el('div','pol-cap'); c.style.color=tc; c.textContent=cap;
      pol.appendChild(img); pol.appendChild(c); grid.appendChild(pol);
    });
    polaroidStage.appendChild(grid);

  } else {
    const wrap=el('div','pv-wide-wrap'); const inner=el('div','pv-wide-inner'); inner.style.background=frameColor;
    const row=el('div','pv-wide-photos');
    photos.forEach(src => { const i=document.createElement('img'); i.src=src; row.appendChild(i); });
    const foot=el('div','pv-wide-footer'); foot.style.color=tc; foot.textContent=cap;
    inner.appendChild(row); inner.appendChild(foot); wrap.appendChild(inner); polaroidStage.appendChild(wrap);
  }
}

function buildPrintZone() {
  printOnlyZone.className = `po-${currentLayout}`;
  printOnlyZone.innerHTML = '';
  const cap=userCaption||'a memory worth keeping ♡';
  const dt=stripDate.textContent;
  const isDark=frameColor==='#1a0d12';
  const tc=isDark?'#f2c4ce':'#c96b80';

  if (currentLayout==='strip') {
    const inner=el('div','po-strip-inner'); inner.style.background=frameColor;
    photos.forEach(src => { const ph=el('div','po-strip-photo'); const i=document.createElement('img'); i.src=src; ph.appendChild(i); inner.appendChild(ph); });
    const c=el('p','po-strip-caption'); c.style.color=tc; c.textContent=`${cap} · ${dt}`;
    inner.appendChild(c); printOnlyZone.appendChild(inner);

  } else if (currentLayout==='grid') {
    photos.forEach((src,i) => {
      const pol=el('div','po-grid-polaroid'); pol.style.background=frameColor;
      const img=document.createElement('img'); img.src=src;
      const c=el('p','po-grid-caption'); c.style.color=tc; c.textContent=i===photos.length-1?`${cap} · ${dt}`:'♡';
      pol.appendChild(img); pol.appendChild(c); printOnlyZone.appendChild(pol);
    });
  } else {
    const inner=el('div','po-wide-inner'); inner.style.background=frameColor;
    const row=el('div','po-wide-row');
    photos.forEach(src => { const i=document.createElement('img'); i.src=src; row.appendChild(i); });
    const c=el('p','po-wide-caption'); c.style.color=tc; c.textContent=`${cap} · ${dt}`;
    inner.appendChild(row); inner.appendChild(c); printOnlyZone.appendChild(inner);
  }
}

document.getElementById('modalPrintBtn').addEventListener('click', () => {
  buildPrintZone(); showToast('Sending to printer… 🖨️'); setTimeout(() => window.print(), 250);
});

/* ═══════════════════════════════════════════════════════
   SAVE PNG
═══════════════════════════════════════════════════════ */
document.getElementById('modalSaveBtn').addEventListener('click', buildAndDownload);
downloadBtn.addEventListener('click', buildAndDownload);

async function buildAndDownload() {
  if (!photos.length) return;
  showToast('Building your ' + currentLayout + '… 💾');

  const cap     = userCaption || 'a memory worth keeping ♡';
  const dt      = stripDate.textContent;
  const isDark  = frameColor === '#1a0d12';
  const textCol = isDark ? '#f2c4ce' : '#c96b80';
  const subCol  = isDark ? '#888'    : '#bbb';
  const bg      = frameColor || '#ffffff';

  // Helper: load an image from a dataURL → HTMLImageElement
  function loadImg(src) {
    return new Promise(res => {
      const i = new Image(); i.onload = () => res(i); i.src = src;
    });
  }

  let sc, cx;

  /* ── CLASSIC VERTICAL STRIP ── */
  if (currentLayout === 'strip') {
    const PW=300, PH=Math.round(PW*3/4), GAP=8, PAD=14, FT=56;
    const W=PW+PAD*2;
    const H=PAD+(PH+GAP)*photos.length-GAP+PAD+FT;
    sc=document.createElement('canvas'); sc.width=W; sc.height=H;
    cx=sc.getContext('2d');
    cx.fillStyle=bg; cx.fillRect(0,0,W,H);
    cx.strokeStyle='#f2c4ce'; cx.lineWidth=2; cx.strokeRect(1,1,W-2,H-2);
    for (let i=0;i<photos.length;i++) {
      const img=await loadImg(photos[i]);
      const y=PAD+i*(PH+GAP);
      cx.save(); roundRect(cx,PAD,y,PW,PH,6); cx.clip(); cx.drawImage(img,PAD,y,PW,PH); cx.restore();
    }
    cx.fillStyle=textCol; cx.font='italic 13px Georgia,serif'; cx.textAlign='center';
    cx.fillText('✿ '+cap, W/2, H-FT/2+2);
    cx.fillStyle=subCol; cx.font='11px Georgia,serif';
    cx.fillText(dt, W/2, H-FT/2+18);

  /* ── 4-POLAROID GRID ── */
  } else if (currentLayout === 'grid') {
    const COLS=2, POL_IW=200, POL_IH=150; // image area inside each polaroid
    const POL_PAD=12, POL_FOOT=44;         // frame padding + bottom label space
    const POL_W=POL_IW+POL_PAD*2;
    const POL_H=POL_IH+POL_PAD+POL_FOOT;
    const GAP=20, OUTER=24;
    const ROWS=Math.ceil(photos.length/COLS);
    const W=COLS*POL_W+(COLS-1)*GAP+OUTER*2;
    const H=ROWS*POL_H+(ROWS-1)*GAP+OUTER*2+36; // +36 for bottom caption
    sc=document.createElement('canvas'); sc.width=W; sc.height=H;
    cx=sc.getContext('2d');
    // Linen background
    cx.fillStyle='#e8d8c8'; cx.fillRect(0,0,W,H);

    const rots=[-2.5,1.8,2.2,-1.6];
    for (let i=0;i<photos.length;i++) {
      const col=i%COLS, row=Math.floor(i/COLS);
      const px=OUTER+col*(POL_W+GAP);
      const py=OUTER+row*(POL_H+GAP);
      const cx2=px+POL_W/2, cy2=py+POL_H/2;
      const rot=(rots[i]||0)*Math.PI/180;
      cx.save();
      cx.translate(cx2,cy2); cx.rotate(rot); cx.translate(-cx2,-cy2);
      // Polaroid shadow
      cx.shadowColor='rgba(0,0,0,0.18)'; cx.shadowBlur=14; cx.shadowOffsetX=3; cx.shadowOffsetY=5;
      cx.fillStyle=bg; roundRect(cx,px,py,POL_W,POL_H,3); cx.fill();
      cx.shadowColor='transparent';
      // Photo
      const img=await loadImg(photos[i]);
      cx.save(); roundRect(cx,px+POL_PAD,py+POL_PAD,POL_IW,POL_IH,2); cx.clip();
      cx.drawImage(img,px+POL_PAD,py+POL_PAD,POL_IW,POL_IH); cx.restore();
      // Caption inside polaroid
      cx.fillStyle=textCol; cx.font='italic 13px "Caveat",cursive'; cx.textAlign='center';
      cx.fillText(cap, cx2, py+POL_H-14);
      cx.restore();
    }
    // Bottom date line
    cx.fillStyle=subCol; cx.font='12px Georgia,serif'; cx.textAlign='center';
    cx.fillText(dt, W/2, H-10);

  /* ── WIDE HORIZONTAL STRIP ── */
  } else if (currentLayout === 'wide') {
    const PH2=160, PW2=Math.round(PH2*4/3), GAP=8, PAD=14, FT=52;
    const W=PAD+photos.length*(PW2+GAP)-GAP+PAD;
    const H=PAD+PH2+PAD+FT;
    sc=document.createElement('canvas'); sc.width=W; sc.height=H;
    cx=sc.getContext('2d');
    cx.fillStyle=bg; cx.fillRect(0,0,W,H);
    cx.strokeStyle='#f2c4ce'; cx.lineWidth=2; cx.strokeRect(1,1,W-2,H-2);
    for (let i=0;i<photos.length;i++) {
      const img=await loadImg(photos[i]);
      const x=PAD+i*(PW2+GAP);
      cx.save(); roundRect(cx,x,PAD,PW2,PH2,5); cx.clip(); cx.drawImage(img,x,PAD,PW2,PH2); cx.restore();
    }
    cx.fillStyle=textCol; cx.font='italic 13px Georgia,serif'; cx.textAlign='center';
    cx.fillText('✿ '+cap, W/2, H-FT/2+2);
    cx.fillStyle=subCol; cx.font='11px Georgia,serif';
    cx.fillText(dt, W/2, H-FT/2+18);
  }

  const a=document.createElement('a');
  a.download=`lovelysnap-${currentLayout}-${Date.now()}.png`;
  a.href=sc.toDataURL('image/png');
  a.click();
  showToast('Saved! 💕');
}

/* ═══════════════════════════════════════════════════════
   RESET
═══════════════════════════════════════════════════════ */
resetBtn.addEventListener('click', () => {
  photos=[]; initStrip(); shotCounter.textContent=`0 / ${MAX_SHOTS}`;
  printBtn.disabled=downloadBtn.disabled=true; shutterBtn.disabled=!stream; shutterBtn.style.opacity='';
  isShooting=false; showToast('All clear! Start fresh ✿');
});

/* ═══════════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════════ */
let toastTimer;
function showToast(msg) {
  toast.textContent=msg; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer=setTimeout(()=>toast.classList.remove('show'),2800);
}

/* ═══════════════════════════════════════════════════════
   KEYBOARD
═══════════════════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (e.code==='Space'&&!shutterBtn.disabled&&!printModal.classList.contains('open')) { e.preventDefault(); shutterBtn.click(); }
  if (e.code==='Escape') printModal.classList.remove('open');
});