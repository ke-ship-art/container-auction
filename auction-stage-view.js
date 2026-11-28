'use strict';

function createAuctionStage({ hero, buyers, artwork, icon, money, onFound, onSurvey }) {
  const flashlight = hero.querySelector('#flashlight');
  const hotspotButtons = [...hero.querySelectorAll('[data-hotspot]')];
  const clue = hero.querySelector('#flash-clue');
  const survey = hero.querySelector('#stage-survey');
  const projection = hero.querySelector('#survey-projection');
  const lighting = createLotLighting(hero, buyers);
  const inspection = createCargoInspection(hero, onSurvey, lighting.aim);
  let activeRound;
  let activeHotspot = -1;
  let scopeTap;

  const locate = (x, y, discover = false) => {
    flashlight.style.setProperty('--spot-x', `${x}%`);
    flashlight.style.setProperty('--spot-y', `${y}%`);
    lighting.aim(x / 100, y / 100);
    if (inspection.position(x, y) && discover && !inspection.mode) onFound();
  };

  function showClue(index) {
    if (!activeRound || activeHotspot === index) return;
    activeHotspot = index;
    hotspotButtons.forEach((node, n) => node.classList.toggle('lit', n === index));
    clue.hidden = index < 0;
    if (index < 0) return;
    lighting.lock(index ? .67 : .33, .47);
    clue.replaceChildren();
    const symbol = document.createElement('span');
    symbol.innerHTML = icon(index ? 'eye' : 'lock');
    clue.append(symbol, index ? activeRound.clue : activeRound.condition.name);
    onFound();
  }

  function point(event) {
    if (flashlight.hidden || event.target.closest('.survey-close') || hero.querySelector('[data-focusing]')) return;
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * 100;
    const y = (event.clientY - rect.top) / rect.height * 100;
    locate(x, y, true);
    if (inspection.mode) {
      showClue(-1);
      if (inspection.mode === 'scope') {
        if (event.type === 'pointerdown') scopeTap = { id: event.pointerId, x: event.clientX, y: event.clientY };
        if (scopeTap && Math.hypot(scopeTap.x - event.clientX, scopeTap.y - event.clientY) > 12) scopeTap = null;
        if (event.type === 'pointerup') {
          if (scopeTap?.id === event.pointerId) inspection.trigger();
          scopeTap = null;
        }
      }
      return;
    }
    showClue(hotspotButtons.findIndex((node) => {
      const spot = node.getBoundingClientRect();
      return Math.hypot(event.clientX - (spot.left + spot.width / 2), event.clientY - (spot.top + spot.height / 2)) <= 37;
    }));
  }
  hero.addEventListener('pointermove', point);
  hero.addEventListener('pointerdown', point);
  hero.addEventListener('pointerup', point);
  hero.addEventListener('pointercancel', () => { scopeTap = null; });
  hero.addEventListener('pointerleave', (event) => {
    if (!flashlight.hidden && event.pointerType !== 'touch' && !hotspotButtons.includes(document.activeElement)) showClue(-1);
  });
  hotspotButtons.forEach((node, index) => {
    const aim = () => {
      locate(index ? 67 : 33, 47);
      showClue(index);
    };
    node.addEventListener('click', aim);
    node.addEventListener('focus', aim);
    node.addEventListener('keydown', (event) => {
      if (['ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        hotspotButtons[1 - index].focus();
      }
    });
  });
  survey.querySelector('button').addEventListener('click', () => {
    survey.hidden = true;
    hotspotButtons[0].focus({ preventScroll: true });
  });

  function showSurvey(round, id, animate = false) {
    const reading = ProTools.surveyDetails(round, id);
    if (!reading) return;
    const { item, strength, irregular, pallets, index, estimate } = reading;
    if (pallets) {
      inspection.showPallets(id);
      survey.hidden = true;
      if (animate) AuctionEffects.survey(id, false);
      return;
    }
    survey.hidden = false;
    survey.dataset.mode = id;
    const anchor = inspection.anchor(index);
    if (anchor) {
      survey.dataset.package = index;
      survey.style.setProperty('--signal-x', `${anchor.x}%`);
      survey.style.setProperty('--signal-y', `${anchor.y}%`);
      survey.dataset.edge = anchor.x > 59 ? 'right' : 'left';
      locate(anchor.x, anchor.y);
    }
    survey.classList.toggle('survey-warning', Boolean(item?.contraband || irregular));
    projection.replaceChildren();
    if (item) projection.insertAdjacentHTML('beforeend', artwork(item));
    if (id === 'detector') {
      const bars = document.createElement('span');
      bars.className = 'signal-bars';
      bars.setAttribute('aria-hidden', 'true');
      for (let n = 0; n < 3; n++) {
        const bar = document.createElement('i');
        bar.classList.toggle('lit', n <= strength);
        bars.append(bar);
      }
      projection.append(bars);
    }
    const title = document.createElement('strong');
    title.textContent = item?.name ?? round.surveys[id];
    projection.append(title);
    if (item) {
      const grade = document.createElement('small');
      grade.textContent = item.contraband ? '红封 · 违禁品警报' : [item.grade.name, estimate?.map(money).join('–')].filter(Boolean).join(' · ');
      projection.append(grade);
    }
    survey.classList.remove('survey-sweep');
    void survey.offsetWidth;
    survey.classList.add('survey-sweep');
    if (animate) AuctionEffects.survey(id, Boolean(item?.contraband || irregular));
  }

  function render(round) {
    inspection.render(round);
    lighting.render(round);
    flashlight.hidden = round.phase !== 'ready';
    if (flashlight.hidden) survey.hidden = true;
    if (activeRound === round) return;
    activeRound = round;
    locate(50, 45);
    showClue(-1);
    survey.hidden = true;
    if (flashlight.hidden) return;
    const latest = Object.keys(round.surveys).at(-1);
    if (latest) showSurvey(round, latest);
  }

  function startSurvey(id) {
    scopeTap = null;
    survey.hidden = true;
    showClue(-1);
    inspection.begin(id);
  }

  function watchPackage(index) {
    if (activeRound?.phase !== 'ready') return;
    const anchor = inspection.anchor(index);
    if (!anchor) return;
    locate(anchor.x, anchor.y, true);
    lighting.lock(anchor.x / 100, anchor.y / 100);
  }

  return { render, showSurvey, startSurvey, stopSurvey: inspection.stop, tick: inspection.tick,
    refresh: lighting.refresh, setUrgency: lighting.setUrgency, watchPackage };
}

function createLotLighting(hero, buyers) {
  const canvas = hero.querySelector('#lot-lighting');
  const context = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const dust = Array.from({ length: 56 }, (_, i) => ({
    x: (i * .618034 + .21) % 1,
    y: (i * .414214 + .58) % 1,
    size: .5 + i % 4 * .35,
    drift: 5 + i % 5 * 2,
  }));
  let round, onScreen = false, urgent = false, frame = 0, lastFrame = 0, elapsed = 0;
  let targetX = .5, targetY = .45, spark;
  let seatX = .5, spotX = .5, alarmStart = null, duel = null;

  function aimAtLeader() {
    const seat = [...buyers.children].find((node) => node.dataset.actor === round?.leader);
    const row = buyers.getBoundingClientRect();
    const card = seat?.getBoundingClientRect();
    // The seat row can sit beside or below the stage. Project its horizontal position onto the canvas.
    seatX = row.width && card?.width ? (card.left + card.width / 2 - row.left) / row.width : .5;
    const active = round?.phase === 'live' && !round.folded ? round.ai.filter((buyer) => !buyer.passed) : [];
    duel = null;
    if (active.length === 1 && row.width) {
      const center = (actor) => {
        const rect = Array.from(buyers.children).find((node) => node.dataset.actor === actor).getBoundingClientRect();
        return (rect.left + rect.width / 2 - row.left) / row.width;
      };
      duel = { you: center(Auction.YOU), rival: center(active[0].id) };
      if (!round.leader) seatX = duel.rival;
    }
    hero.classList.toggle('duel-lighting', Boolean(duel));
  }

  function glow(x, y, radius, color, opacity) {
    const wash = context.createRadialGradient(x, y, 0, x, y, radius);
    wash.addColorStop(0, `rgba(${color},${opacity})`);
    wash.addColorStop(.42, `rgba(${color},${opacity * .47})`);
    wash.addColorStop(1, `rgba(${color},0)`);
    context.fillStyle = wash;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function beam(ox, oy, x, y, spread, color, opacity) {
    const length = Math.hypot(x - ox, y - oy) || 1;
    context.save();
    context.translate(ox, oy);
    context.rotate(Math.atan2(y - oy, x - ox));
    const edge = length + spread * .65;
    const ray = context.createLinearGradient(0, 0, edge, 0);
    ray.addColorStop(0, `rgba(${color},${opacity * .35})`);
    ray.addColorStop(.46, `rgba(${color},${opacity})`);
    ray.addColorStop(1, `rgba(${color},0)`);
    context.fillStyle = ray;
    for (const layer of [1, .72, .42]) {
      context.beginPath();
      context.moveTo(0, -4);
      context.lineTo(edge, -spread * layer);
      context.lineTo(edge, spread * layer);
      context.lineTo(0, 4);
      context.fill();
    }
    context.restore();
  }

  function drawReady(w, h) {
    const x = targetX * w, y = targetY * h;
    const ox = w * .09, oy = h * .95;
    const spread = Math.min(h * .33, 126);
    context.fillStyle = '#080508e8';
    context.fillRect(0, 0, w, h);
    context.globalCompositeOperation = 'destination-out';
    beam(ox, oy, x, y, spread, '255,255,255', .33);
    glow(x, y, spread * 1.25, '255,255,255', 1);
    const flicker = .84 + Math.sin(elapsed * 7) * .08 + Math.sin(elapsed * 19) * .05;
    glow(w * .51, 0, spread * 1.6, '255,255,255', flicker);
    context.globalCompositeOperation = 'source-over';
    beam(ox, oy, x, y, spread, '255,198,107', .11);
    glow(x, y, spread * .74, '255,223,164', .26);
    glow(w * .51, 1, spread * 1.15, '255,178,85', .32 * flicker);
    glow(w * .51, 2, 13, '255,234,190', .9 * flicker);

    const length = Math.hypot(x - ox, y - oy) || 1;
    const ux = (x - ox) / length, uy = (y - oy) / length;
    for (const mote of dust) {
      const px = mote.x * w + Math.sin(elapsed + mote.y * 24) * mote.drift;
      const py = ((mote.y + elapsed * .017) % 1) * h;
      const forward = (px - ox) * ux + (py - oy) * uy;
      const cross = Math.abs((py - oy) * ux - (px - ox) * uy);
      const aperture = 8 + spread * forward / (length + spread * .65);
      if (forward < 0 || forward > length + spread * .3 || cross >= aperture) continue;
      context.fillStyle = `rgba(255,218,142,${(.63 - cross / aperture * .5).toFixed(2)})`;
      context.fillRect(px, py, mote.size, mote.size);
    }
    if (!spark || motion.matches) return;
    const age = elapsed - spark.time;
    if (age >= .65) { spark = null; return; }
    const sx = spark.x * w, sy = spark.y * h;
    context.strokeStyle = `rgba(255,218,142,${1 - age / .65})`;
    context.beginPath();
    context.arc(sx, sy, 18 + age * 58, 0, Math.PI * 2);
    context.stroke();
    for (let i = 0; i < 12; i++) {
      const angle = i * 2.4;
      const travel = 12 + age * (45 + i % 5 * 17);
      context.fillStyle = `rgba(255,205,112,${1 - age / .65})`;
      context.fillRect(sx + Math.cos(angle) * travel, sy + Math.sin(angle) * travel + age * age * 28, 2, 2);
    }
  }

  function drawLive(w, h, mode) {
    const tint = { emerald: '91,255,171', amber: '255,172,83', alarm: '255,59,38' }[mode];
    const alarm = mode === 'alarm';
    let pulse = 0;
    if (alarm) {
      const cycle = (elapsed - alarmStart) / .86;
      pulse = motion.matches ? .25 : ((1 + Math.cos(cycle * Math.PI * 2)) / 2) ** 4;
    }
    const origin = w * (.5 + (spotX - .5) * .32);
    const center = w * spotX;
    const radius = Math.min(w * .41, h * 1.06);
    context.fillStyle = alarm ? '#1a060baa' : '#040a10a3';
    context.fillRect(0, 0, w, h);
    context.globalCompositeOperation = 'destination-out';
    beam(origin, -18, center, h * .72, radius * .62, '255,255,255', .38);
    glow(center, h * .60, radius, '255,255,255', .86);
    context.globalCompositeOperation = 'source-over';
    beam(origin, -18, center, h * .72, radius * .62, tint, .16 + .14 * pulse);
    glow(center, h * .60, radius, tint, .32 + .22 * pulse);
    glow(origin, 1, radius * .52, tint, .44);
    if (duel) {
      const other = mode === 'emerald' ? duel.rival : duel.you;
      const accent = mode === 'emerald' ? '255,173,87' : '117,239,176';
      beam(w * other, -18, w * other, h * .66, radius * .45, accent, .17);
      glow(w * other, h * .59, radius * .75, accent, .26);
    }
    if (alarm) {
      const edge = context.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w * .5, h * .54));
      edge.addColorStop(.42, 'rgba(100,3,10,0)');
      edge.addColorStop(1, `rgba(151,10,19,${.22 + .36 * pulse})`);
      context.fillStyle = edge;
      context.fillRect(0, 0, w, h);
    }
    if (mode === 'emerald' || motion.matches) return;
    for (let i = 0; i < 30; i++) {
      const mote = dust[i];
      const rise = (mote.y + elapsed * .13) % 1;
      const px = mote.x * w + Math.sin(rise * 4 + mote.y * 22) * mote.drift;
      context.fillStyle = `rgba(${tint},${.85 * Math.sin(rise * Math.PI)})`;
      context.fillRect(px, h - rise * h, mote.size, mote.size * 1.7);
    }
  }

  function refresh() {
    if (!context) return;
    const visible = onScreen && !document.hidden && ['ready', 'live'].includes(round?.phase) && hero.clientWidth && hero.clientHeight;
    if (!visible) {
      cancelAnimationFrame(frame);
      frame = lastFrame = 0;
      return;
    }
    if (motion.matches) {
      cancelAnimationFrame(frame);
      frame = lastFrame = elapsed = 0;
      paint(0);
    } else if (!frame) frame = requestAnimationFrame(paint);
  }

  function paint(time) {
    frame = 0;
    const w = hero.clientWidth, h = hero.clientHeight;
    if (!w || !h || document.hidden || !onScreen) { lastFrame = 0; return; }
    const seconds = lastFrame ? Math.min(time - lastFrame, 50) / 1000 : 0;
    elapsed += seconds;
    lastFrame = time;
    const ratio = Math.min(devicePixelRatio || 1, 1.75);
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.setTransform(width / w, 0, 0, height / h, 0, 0);
    context.clearRect(0, 0, w, h);
    const mode = round.phase === 'ready' ? 'flashlight' : round.leader === Auction.YOU ? 'emerald' : urgent ? 'alarm' : 'amber';
    if (canvas.dataset.lightMode !== mode) canvas.dataset.lightMode = mode;
    alarmStart = mode === 'alarm' ? alarmStart ?? elapsed : null;
    if (mode === 'flashlight') drawReady(w, h);
    else {
      if (motion.matches || Math.abs(seatX - spotX) < .001) spotX = seatX;
      else spotX += (seatX - spotX) * (1 - Math.exp(-seconds * 9));
      drawLive(w, h, mode);
    }
    if (!motion.matches) frame = requestAnimationFrame(paint);
  }

  if (context) {
    hero.classList.add('canvas-lit');
    new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      refresh();
    }).observe(hero);
    const layout = new ResizeObserver(() => { aimAtLeader(); refresh(); });
    layout.observe(hero);
    layout.observe(buyers);
    document.addEventListener('visibilitychange', refresh);
    motion.addEventListener('change', refresh);
  }
  return {
    render(next) {
      if (round !== next) { spark = null; urgent = false; spotX = .5; alarmStart = null; }
      round = next;
      aimAtLeader();
      refresh();
    },
    aim(x, y) { targetX = x; targetY = y; refresh(); },
    lock(x, y) { spark = { x, y, time: elapsed }; refresh(); },
    setUrgency(value) {
      if (urgent !== value) { urgent = value; refresh(); }
    },
    refresh,
  };
}
