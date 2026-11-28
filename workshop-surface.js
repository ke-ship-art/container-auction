'use strict';

function createWorkshopSurface(bench, { job, onPolish }) {
  const { columns, rows } = Workshop.surface;
  const cells = Array.from({ length: columns * rows }, (_, index) => index);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let previous = null;
  let activePointer = null;
  let lastSound = -Infinity;
  let maskedCanvas;
  let dirtyTexture;
  let lastDamage = -Infinity;

  function grimeTexture(canvas) {
    const texture = document.createElement('canvas');
    texture.width = canvas.width;
    texture.height = canvas.height;
    const ctx = texture.getContext('2d');
    const { width, height } = texture;
    const kind = canvas.dataset.polish;
    const [base, stain, grain] = {
      oil: ['#322219b6', '#6c5130df', '#dac18e73'],
      rust: ['#441e1399', '#b26439db', '#f7984ba8'],
      cracks: ['#64584185', '#b6a27781', '#e9d8b7b2'],
    }[kind];
    let seed = 6;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 32; i++) {
      ctx.save();
      ctx.translate(random() * width, random() * height);
      ctx.rotate(random() * Math.PI);
      ctx.scale(1, .27 + random() * .6);
      const radius = 13 + random() * 57;
      const wash = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      wash.addColorStop(0, stain);
      wash.addColorStop(1, 'transparent');
      ctx.fillStyle = wash;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    }
    ctx.strokeStyle = ctx.fillStyle = grain;
    for (let i = 0; i < 920; i++) ctx.fillRect(random() * width, random() * height, .6 + random() * 2, .6 + random());
    if (kind === 'cracks') {
      for (let i = 0; i < 21; i++) {
        const x = random() * width;
        const y = random() * height;
        ctx.beginPath();
        ctx.moveTo(x - 15, y + 24);
        ctx.lineTo(x, y);
        ctx.lineTo(x - 9, y - 16);
        ctx.lineTo(x + 11, y - 37);
        ctx.moveTo(x, y);
        ctx.lineTo(x + 21, y - 8);
        ctx.stroke();
      }
    }
    return texture;
  }

  function paint() {
    const canvas = bench.querySelector('canvas[data-polish]');
    if (!canvas || !job()) return;
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const w = width / columns;
    const h = height / rows;
    ctx.clearRect(0, 0, width, height);
    if (maskedCanvas !== canvas) {
      maskedCanvas = canvas;
      dirtyTexture = grimeTexture(canvas);
    }
    const cleaned = job().polished ?? [];
    if (cleaned.length === cells.length || job().workMode === 'assisted') return;
    ctx.drawImage(dirtyTexture, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (const i of cleaned) {
      const x = (i % columns + .5) * w;
      const y = (Math.floor(i / columns) + .5) * h;
      const radius = w * .83;
      const brush = ctx.createRadialGradient(x, y, w * .35, x, y, radius);
      brush.addColorStop(0, '#000');
      brush.addColorStop(1, 'transparent');
      ctx.fillStyle = brush;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.restore();
    for (const cell of Workshop.weakCells) {
      const x = (cell % columns + .45) * w;
      const y = (Math.floor(cell / columns) + .46) * h;
      ctx.beginPath();
      ctx.moveTo(x - 19, y + 8);
      ctx.lineTo(x - 5, y + 3);
      ctx.lineTo(x + 1, y - 7);
      ctx.lineTo(x + 14, y - 10);
      ctx.moveTo(x - 5, y + 3);
      ctx.lineTo(x + 9, y + 10);
      ctx.strokeStyle = '#ffc28b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function refresh(now) {
    const current = job();
    const timer = bench.querySelector('#repair-progress');
    if (!current || !timer) return;
    const clean = Workshop.coverage(current);
    const percent = Math.round(100 * clean);
    const remaining = Workshop.remaining(current, now);
    const label = current.alignment ? `${current.alignment.filter((fit) => fit !== null && fit <= 5).length}/3 件精准落榫`
      : current.method.id === 'forge' ? `${Math.ceil(remaining / 1000)} 秒 · 封蜡晾干`
      : `${percent}% 已擦净 · 伤釉 ${current.damage ?? 0}/6${remaining ? ' · ' + (Math.ceil(remaining / 100) / 10) + ' 秒保底' : ' · 正在收尾'}`;
    if (timer.textContent !== label) timer.textContent = label;
    const canvas = bench.querySelector('canvas[data-polish]');
    if (!canvas) return;
    const media = canvas.closest('.bench-media');
    media.style.setProperty('--clean-glow', Math.max(0, clean - .25) * .9);
    const milestone = clean >= Workshop.surface.precision ? 3 : percent >= 65 ? 2 : percent >= 35 ? 1 : 0;
    if (media.dataset.cleanStage !== String(milestone)) {
      media.dataset.cleanStage = milestone;
      const labels = media.dataset.repairTrace === 'maker'
        ? ['浮尘待清', '露出底色', '疑似款窗 · 尚待核验', '精工收尾']
        : ['浮尘待清', '露出底色', '边角显出光泽', '精工收尾'];
      media.querySelector('[data-clean-read]').textContent = labels[milestone];
    }
  }

  function apply(indices, point, speed = 0) {
    const before = job()?.damage ?? 0;
    if (!Workshop.scrub(job(), indices, performance.now() - lastDamage > 140 ? speed : 0)) return;
    if ((job()?.damage ?? 0) > before) {
      lastDamage = performance.now();
      AuctionEffects.playInteraction('scan-alert');
    }
    paint();
    refresh(performance.now());
    onPolish();
    if (performance.now() - lastSound >= 100) {
      lastSound = performance.now();
      AuctionEffects.playInteraction('repair-scrub');
    }
    if (motion.matches) return;
    const dust = bench.querySelector('.repair-dust');
    if (!dust || dust.childElementCount > 36) return;
    for (let n = 0; n < 5; n++) {
      const particle = document.createElement('i');
      particle.style.cssText = `left:${(point?.x ?? .5) * 100}%;top:${(point?.y ?? .5) * 100}%;--dust-x:${(n - 2) * 12}px;--dust-y:${-13 - n * 7}px`;
      particle.addEventListener('animationend', () => particle.remove(), { once: true });
      dust.append(particle);
    }
  }

  function stroke(event) {
    const canvas = bench.querySelector('canvas[data-polish]');
    if (!canvas || !previous || event.pointerId !== activePointer) return;
    const rect = canvas.getBoundingClientRect();
    const bound = (n) => Math.min(.9999, Math.max(0, n));
    const next = { x: bound((event.clientX - rect.left) / rect.width), y: bound((event.clientY - rect.top) / rect.height), at: event.timeStamp };
    const speed = Math.hypot((next.x - previous.x) * rect.width, (next.y - previous.y) * rect.height) / Math.max(12, next.at - previous.at);
    const n = Math.max(1, Math.ceil(Math.hypot(next.x - previous.x, next.y - previous.y) * 18));
    const indices = Array.from({ length: n + 1 }, (_, i) => {
      const x = previous.x + (next.x - previous.x) * i / n;
      const y = previous.y + (next.y - previous.y) * i / n;
      return Math.floor(y * rows) * columns + Math.floor(x * columns);
    });
    previous = next;
    apply(indices, next, speed);
  }
  bench.addEventListener('pointerdown', (event) => {
    const canvas = event.target.closest('canvas[data-polish]');
    if (!canvas || event.button !== 0 || activePointer !== null) return;
    const rect = canvas.getBoundingClientRect();
    previous = { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height, at: event.timeStamp };
    activePointer = event.pointerId;
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch (error) {
      if (error.name !== 'NotFoundError') throw error;
    }
    stroke(event);
  });
  bench.addEventListener('pointermove', (event) => {
    if (event.buttons & 1 && event.target.matches('canvas[data-polish]')) stroke(event);
  });
  bench.addEventListener('pointerup', (event) => { if (event.target.matches('canvas[data-polish]')) stroke(event); });
  function endStroke(event) {
    if (event.pointerId !== activePointer) return;
    previous = activePointer = null;
  }
  window.addEventListener('pointerup', endStroke);
  window.addEventListener('pointercancel', endStroke);
  window.addEventListener('blur', () => { previous = activePointer = null; });
  bench.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || !event.target.matches('canvas[data-polish]')) return;
    event.preventDefault();
    brush(false);
  });
  function brush(all) {
    const clean = new Set(job()?.polished ?? []);
    const pending = cells.filter((cell) => !clean.has(cell));
    if (all) {
      if (!Workshop.assist(job())) return;
      paint();
      refresh(performance.now());
      onPolish();
    } else apply(pending.slice(0, 4));
  }

  return { paint, refresh, brush };
}
