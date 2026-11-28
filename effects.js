'use strict';

const AuctionEffects = (() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const saleScene = document.getElementById('sale-scene');
  const legendScene = document.getElementById('legend-scene');
  const seizureScene = document.getElementById('seizure-scene');
  const raidDialog = document.getElementById('raid-dialog');
  const canvas = document.getElementById('party-particles');
  const AudioContextConstructor = window.AudioContext ?? window.webkitAudioContext;
  const timers = new Set();
  let soundEnabled = true;
  try { soundEnabled = localStorage.getItem('container-auction.sound') !== 'off'; } catch {}

  let audioContext;
  let resumePending = null;
  let volume;
  let noiseBuffer;
  let slapback;
  let finaleBus;
  let finaleFrame = 0;
  let finaleCanvas;
  let finaleRevision = 0;
  let randomSeed = Date.now() >>> 0;
  let frame = 0;
  let saleUntil = 0;
  let legendUntil = 0;
  let seizureUntil = 0;
  let legendQueued = false;
  let treasures = [];
  let extensionVersion = 0;
  const surveyCues = {
    scope: 'scope-focus', detector: 'metal-pulse', manifest: 'manifest-read', thermal: 'thermal-read',
  };

  function random() {
    randomSeed = (Math.imul(randomSeed, 1664525) + 1013904223) >>> 0;
    return randomSeed / 4294967296;
  }

  function resumeAudio() {
    resumePending ??= audioContext.resume().catch(() => {}).finally(() => { resumePending = null; });
    return resumePending;
  }

  function unlock() {
    if (!soundEnabled || !AudioContextConstructor) return;
    try {
      if (!audioContext) {
        audioContext = new AudioContextConstructor();
        volume = audioContext.createGain();
        volume.gain.value = 0.36;
        volume.connect(audioContext.destination);
        slapback = audioContext.createGain();
        slapback.connect(volume);
        for (const [delay, pan, gain] of [[.072, -.72, .26], [.119, .72, .17]]) {
          const tap = audioContext.createDelay();
          const tail = audioContext.createGain();
          tap.delayTime.value = delay;
          tail.gain.value = gain;
          slapback.connect(tap);
          if (audioContext.createStereoPanner) {
            const stereo = audioContext.createStereoPanner();
            stereo.pan.value = pan;
            tap.connect(stereo);
            stereo.connect(tail);
          } else tap.connect(tail);
          tail.connect(volume);
        }
        noiseBuffer = audioContext.createBuffer(1, Math.round(audioContext.sampleRate * .35), audioContext.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i += 1) samples[i] = 2 * random() - 1;
      }
      if (audioContext.state === 'suspended' || audioContext.state === 'interrupted') return resumeAudio();
    } catch { /* The game remains playable if audio is unavailable. */ }
  }

  function setSound(enabled) {
    soundEnabled = enabled;
    if (volume) volume.gain.setTargetAtTime(enabled ? .36 : 0, audioContext.currentTime, .012);
    try { localStorage.setItem('container-auction.sound', enabled ? 'on' : 'off'); } catch {}
    if (enabled) unlock();
  }

  function envelope(source, time, length, level, destination = volume) {
    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(level, time + .004);
    gain.gain.exponentialRampToValueAtTime(.0001, time + length);
    source.connect(gain);
    gain.connect(destination);
  }

  function note(time, duration, start, end, level, wave = 'triangle', destination = volume) {
    const tone = audioContext.createOscillator();
    tone.type = wave;
    tone.frequency.setValueAtTime(start, time);
    tone.frequency.exponentialRampToValueAtTime(end, time + duration);
    envelope(tone, time, duration, level, destination);
    tone.start(time);
    tone.stop(time + duration + .01);
  }

  function texture(time, duration, frequency, level, destination = volume) {
    const source = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = .85;
    source.connect(filter);
    envelope(filter, time, duration, level, destination);
    source.start(time);
    source.stop(time + duration);
  }

  const cues = {
    bid(t) {
      texture(t, .055, 840, .40);
      note(t, .085, 360, 174, .24);
      note(t + .033, .05, 266, 180, .10);
    },
    'extend-bid'(t) {
      note(t, .17, 760, 748, .15, 'triangle');
      note(t + .061, .22, 1160, 1150, .19, 'sine');
      texture(t, .041, 2870, .10);
    },
    'auctioneer-tick'(t) {
      texture(t, .05, 1080, .12);
      note(t + .012, .094, 460, 290, .10);
    },
    gavel(t) {
      texture(t, .19, 470, .59, slapback);
      note(t, .29, 140, 46, .62, 'sine', slapback);
      note(t, .16, 345, 117, .24, 'triangle', slapback);
    },
    flip(t) {
      texture(t, .18, 1300, .23);
      texture(t + .035, .15, 4600, .12);
      note(t + .10, .11, 255, 125, .20);
    },
    'cut-seal'(t) {
      texture(t, .12, 2240, .27, slapback);
      note(t + .054, .18, 920, 178, .23, 'triangle', slapback);
      texture(t + .14, .55, 190, .29, slapback);
      [68, 79, 83, 74, 62].forEach((pitch, i) => {
        note(t + .16 + i * .113, .15, pitch, pitch * .72, .23, 'triangle');
        texture(t + .17 + i * .114, .075, 680 + i * 85, .12);
      });
      note(t + .72, .28, 122, 42, .26, 'sine', slapback);
    },
    'latch-strike'(t) {
      texture(t, .09, 2800, .23);
      note(t + .016, .12, 510, 143, .19, 'triangle', slapback);
    },
    'cargo-rummage'(t) {
      texture(t, .16, 1700, .22);
      texture(t + .06, .12, 430, .18);
    },
    'repair-scrub'(t) {
      texture(t, .092, 2420, .16);
      texture(t + .023, .082, 830, .13);
      note(t + .019, .063, 171, 112, .047);
    },
    'repair-discovery'(t) {
      note(t, .45, 104, 63, .27, 'sine', slapback);
      [392, 494, 659, 988].forEach((pitch, i) => note(t + i * .06, .47, pitch, pitch * .998, .16, 'triangle'));
      [1480, 1864, 2220].forEach((pitch, i) => note(t + .23 + i * .049, .36, pitch, pitch * .99, .13, 'sine'));
    },
    'scope-focus'(t) {
      note(t, .16, 780, 1520, .09, 'sine');
      note(t + .17, .22, 1840, 1790, .14, 'sine');
    },
    'metal-pulse'(t) {
      for (const offset of [0, .14, .32]) note(t + offset, .14, 1090, 850, .18, 'sine', slapback);
    },
    'scan-alert'(t) {
      note(t + .33, .19, 330, 540, .18, 'triangle');
      note(t + .53, .24, 570, 310, .18, 'triangle');
    },
    'manifest-read'(t) {
      texture(t, .15, 2680, .15);
      note(t + .13, .15, 1220, 1500, .13, 'sine');
    },
    'thermal-read'(t) {
      for (const [offset, pitch] of [[0, 445], [.10, 665], [.19, 880]]) note(t + offset, .14, pitch, pitch * 1.07, .12, 'sine');
    },
    'relic-scrap'(t) {
      texture(t, .13, 970, .24);
      note(t + .025, .10, 118, 68, .24, 'triangle');
    },
    'relic-common'(t) {
      texture(t, .15, 2000, .16);
      note(t + .055, .21, 422, 328, .19, 'sine');
    },
    'relic-fine'(t) {
      note(t, .32, 630, 633, .22, 'sine');
      note(t + .068, .35, 944, 941, .19, 'sine', slapback);
    },
    'charge-rare'(t) {
      note(t, .35, 153, 715, .13, 'triangle');
      texture(t + .17, .175, 2150, .13);
    },
    'relic-rare'(t) {
      note(t, .29, 146, 73, .30, 'sine', slapback);
      [493, 587, 880].forEach((pitch, n) => note(t + n * .062, .49, pitch, pitch, .16, 'triangle', slapback));
    },
    'charge-legend'(t) {
      note(t, .55, 76, 420, .31, 'sine', slapback);
      note(t + .12, .42, 310, 1230, .16, 'triangle');
      texture(t + .25, .30, 4400, .25);
    },
    'pawn-stamp'(t) {
      note(t, .15, 112, 49, .46, 'sine');
      note(t, .067, 264, 147, .19, 'triangle');
      texture(t, .047, 760, .28);
      texture(t + .078, .095, 510, .13);
      texture(t + .136, .043, 1120, .07);
    },
    'pawn-paper'(t) {
      for (const [offset, duration, center, level] of [[0, .034, 1900, .14], [.019, .026, 4500, .23],
        [.043, .029, 3300, .20], [.073, .031, 2700, .16], [.096, .07, 1250, .10]]) {
        texture(t + offset, duration, center, level);
      }
      note(t + .036, .03, 940, 512, .045);
    },
    'pawn-focus'(t) {
      texture(t, .025, 3600, .10);
      note(t + .014, .080, 2130, 1950, .11, 'sine');
      note(t + .014, .040, 3510, 3280, .046, 'sine');
      note(t + .052, .055, 1460, 1440, .07, 'sine');
    },
    coins(t) {
      [1180, 1480, 1864].forEach((pitch, index) => {
        const time = t + index * .067;
        note(time, .30, pitch, pitch * .996, .14, 'sine');
        note(time, .15, pitch * 2.41, pitch * 2.35, .065, 'sine');
      });
    },
    legend(t) {
      [262, 392, 523, 659, 784].forEach((pitch, index) => {
        note(t + index * .056, .56, pitch, pitch * .999, .15, 'sine');
      });
      texture(t, .24, 2700, .12);
      note(t, .77, 88, 52, .35, 'sine', slapback);
    },
    'police-raid'(t) {
      [670, 1080, 740, 1240, 840].forEach((pitch, i) => {
        const time = t + i * .126;
        note(time, .17, pitch, i % 2 === 0 ? pitch * 1.36 : pitch * .72, .21, 'triangle');
        note(time + .018, .085, pitch * 1.87, pitch * 1.45, .075, 'sine');
      });
    },
    'black-raid'(t) {
      note(t, .49, 116, 43, .48, 'sine');
      texture(t, .26, 255, .48, slapback);
      for (const [delay, pitch] of [[.06, 137], [.27, 107], [.51, 146]]) {
        note(t + delay, .24, pitch, pitch * .68, .25, 'triangle', slapback);
        note(t + delay, .17, pitch * 2.2, pitch * 1.3, .12, 'triangle');
      }
    },
    'pallet-lift'(t) {
      texture(t, .23, 810, .21);
      texture(t + .15, .18, 3800, .17);
      note(t + .29, .10, 1360, 910, .075, 'sine');
    },
    'cache-unlock'(t) {
      texture(t, .040, 2800, .12);
      note(t + .038, .075, 430, 280, .19, 'triangle');
      note(t + .093, .33, 110, 57, .30, 'sine', slapback);
      note(t + .16, .29, 980, 970, .075, 'sine');
    },
    'rival-bait'(t) {
      note(t, .13, 166, 86, .23, 'triangle', slapback);
      note(t + .105, .15, 233, 159, .13, 'sine');
    },
    'patrol-contact'(t) {
      note(t, .15, 111, 78, .14, 'sine', slapback);
      note(t + .075, .11, 271, 215, .095, 'triangle');
    },
  };

  function play(cue) {
    if (!soundEnabled || audioContext?.state !== 'running' || document.hidden) return;
    cues[cue](audioContext.currentTime + .014);
  }

  function playInteraction(cue) {
    const ready = unlock();
    if (ready) void ready.then(() => play(cue));
    else play(cue);
  }

  function detectorPulse(strength) {
    if (!soundEnabled || audioContext?.state !== 'running' || document.hidden) return;
    const start = audioContext.currentTime + .014;
    const pitch = 230 + strength * 1300;
    note(start, .11, pitch, pitch * .78, .10 + strength * .07, 'sine');
    if (strength > .7) note(start + .055, .12, pitch * 1.32, pitch, .085, 'triangle');
  }

  function cargoBurst(node, kind) {
    if (motion.matches) return;
    const layer = node.querySelector('.cargo-debris');
    if (!layer) return;
    layer.dataset.material = kind;
    const fragments = Array.from({ length: 15 }, (_, index) => {
      const fragment = document.createElement('i');
      const angle = index * 2.4;
      fragment.style.setProperty('--debris-x', `${Math.cos(angle) * (21 + index % 5 * 11)}px`);
      fragment.style.setProperty('--debris-y', `${Math.sin(angle) * (26 + index % 5 * 8) - 16}px`);
      fragment.style.setProperty('--debris-turn', `${angle}rad`);
      return fragment;
    });
    layer.replaceChildren(...fragments);
    setTimeout(() => fragments.forEach((fragment) => fragment.remove()), 660);
  }

  function priceImpact(display) {
    if (motion.matches) return;
    display.classList.remove('price-impact');
    void display.offsetWidth;
    display.classList.add('price-impact');
  }

  function openShutter(gate) {
    playInteraction('cut-seal');
    if (motion.matches) return 0;
    const sparks = gate.querySelector('.seal-sparks');
    sparks.replaceChildren(...Array.from({ length: 24 }, (_, i) => {
      const spark = document.createElement('i');
      const angle = i * 2.4;
      const distance = 27 + (i * 17) % 108;
      spark.style.setProperty('--spark-x', `${Math.cos(angle) * distance}px`);
      spark.style.setProperty('--spark-y', `${Math.sin(angle) * distance * .6 + 18}px`);
      spark.style.setProperty('--spark-delay', `${i * 7 % 114}ms`);
      spark.style.setProperty('--spark-tilt', `${angle}rad`);
      return spark;
    }));
    return 980;
  }

  function heartbeat(seconds) {
    if (!soundEnabled || audioContext?.state !== 'running' || document.hidden) return;
    const t = audioContext.currentTime + .014;
    const gap = .060 + .015 * seconds;
    note(t, .105, 126, 47, .39, 'sine');
    note(t + gap, .095, 102, 40, .25, 'sine');
  }

  function stopFinale() {
    finaleRevision += 1;
    cancelAnimationFrame(finaleFrame);
    finaleFrame = 0;
    if (finaleCanvas) finaleCanvas.getContext('2d')?.clearRect(0, 0, finaleCanvas.width, finaleCanvas.height);
    finaleBus?.disconnect();
    finaleBus = null;
  }

  function finaleMusic() {
    const revision = finaleRevision;
    if (!soundEnabled || !audioContext || document.hidden) return;
    function score() {
      if (revision !== finaleRevision || !soundEnabled || audioContext.state !== 'running' || document.hidden) return;
      const bus = audioContext.createGain();
      bus.gain.value = .78;
      bus.connect(volume);
      finaleBus = bus;
      const beginning = audioContext.currentTime + .04;
      const melody = [[0, 392], [.17, 523.25], [.34, 659.25], [.52, 783.99], [.79, 1046.50],
        [1.19, 880], [1.41, 987.77], [1.65, 1174.66], [2.04, 1046.50]];
      for (const [offset, pitch] of melody) {
        const time = beginning + offset;
        note(time, offset === 2.04 ? .92 : .32, pitch, pitch, .17, 'triangle', bus);
        note(time, .22, pitch * 2, pitch * 2, .06, 'sine', bus);
      }
      for (const [offset, chord] of [[0,[130.81,164.81,196]], [.79,[87.31,130.81,174.61]], [1.41,[98,146.83,196]], [2.04,[130.81,196,261.63]]]) {
        for (const pitch of chord) note(beginning + offset, .75, pitch, pitch, .12, 'sine', bus);
      }
    }
    if (audioContext.state === 'running') score();
    else if (navigator.userActivation?.hasBeenActive && (audioContext.state === 'suspended' || audioContext.state === 'interrupted')) {
      resumeAudio().then(score).catch(() => {});
    }
  }

  function finale(canvas) {
    reset();
    stopFinale();
    finaleMusic();
    if (motion.matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    finaleCanvas = canvas;
    const width = innerWidth;
    const height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    const colors = ['#fff3b0', '#ffd359', '#f4a749', '#fff9da'];
    const sparks = Array.from({ length: 7 }, (_, burst) => {
      const x = width * [.16, .79, .49, .25, .87, .08, .68][burst];
      const y = height * [.29, .38, .21, .72, .77, .52, .47][burst];
      const at = burst * .34;
      return Array.from({ length: 38 }, (_, i) => {
        const a = i * Math.PI * 2 / 38 + random() * .22;
        const velocity = 32 + random() * Math.min(230, width * .38);
        return { x, y, at, vx: Math.cos(a) * velocity, vy: Math.sin(a) * velocity,
          duration: 1.15 + random() * .62, color: colors[i % colors.length] };
      });
    }).flat();
    let start;
    function draw(now) {
      start ??= now;
      const elapsed = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);
      if (elapsed > 4) { finaleFrame = 0; return; }
      ctx.lineWidth = 1.55;
      for (const p of sparks) {
        const t = elapsed - p.at;
        if (t < 0 || t >= p.duration) continue;
        const trail = Math.max(0, t - .055);
        ctx.globalAlpha = (1 - t / p.duration) * .95;
        ctx.strokeStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(p.x + p.vx * trail, p.y + p.vy * trail + 48 * trail * trail);
        ctx.lineTo(p.x + p.vx * t, p.y + p.vy * t + 48 * t * t);
        ctx.stroke();
      }
      finaleFrame = requestAnimationFrame(draw);
    }
    finaleFrame = requestAnimationFrame(draw);
  }

  function later(delay, callback) {
    const id = setTimeout(() => {
      timers.delete(id);
      callback();
    }, delay);
    timers.add(id);
  }

  function clearParticles() {
    cancelAnimationFrame(frame);
    frame = 0;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
  }

  function burst(gold) {
    if (motion.matches) return;
    clearParticles();
    const context = canvas.getContext('2d');
    if (!context) return;
    const width = innerWidth;
    const height = innerHeight;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = width * scale;
    canvas.height = height * scale;
    context.scale(scale, scale);
    const palette = gold ? ['#ffe18b', '#fff3b5', '#ff9f32', '#9e521e'] : ['#ffb451', '#ff5f69', '#52e8f3', '#79f3b0', '#ffe0ac', '#ba91ff'];
    const particles = Array.from({ length: gold ? 78 : 115 }, (_, index) => {
      const angle = gold ? random() * 2 * Math.PI : -Math.PI + random() * Math.PI;
      const speed = (gold ? 60 : 130) + random() * Math.min(600, width * 1.45);
      return {
        x: gold ? width * .5 : width * (index % 2 === 0 ? .18 : .82),
        y: height * (gold ? .5 : .77),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, angle,
        spin: (random() - .5) * 14, size: 3 + random() * 9, color: palette[index % palette.length],
      };
    });
    let first;
    function draw(now) {
      first ??= now;
      const t = (now - first) / 1000;
      context.clearRect(0, 0, width, height);
      if (t >= 1.9) { frame = 0; return; }
      context.globalAlpha = Math.min(1, (1.9 - t) * 1.4);
      for (const p of particles) {
        context.save();
        context.translate(p.x + p.vx * t, p.y + p.vy * t + (gold ? 160 : 260) * t * t);
        context.rotate(p.angle + p.spin * t);
        context.fillStyle = p.color;
        context.fillRect(0, 0, p.size, p.size * (gold ? .30 : .58));
        context.restore();
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  function clearBidBubbles() {
    document.getElementById('buyers')?.querySelectorAll('.bid-bubble').forEach((bubble) => bubble.remove());
  }

  function paddle(tile, price, speech, { batch = false, entrance } = {}) {
    tile.querySelector('.bid-bubble')?.remove();
    const bubble = document.createElement('span');
    bubble.className = speech ? 'bid-bubble rival-bubble' : 'bid-bubble money';
    bubble.setAttribute('aria-hidden', 'true');
    if (batch) bubble.classList.add('reaction-bubble');
    if (entrance === 'feud' || entrance === 'wary') bubble.classList.add(`entrance-${entrance}`);
    if (speech) {
      const line = document.createElement('span');
      line.className = 'rival-speech';
      line.textContent = `「${speech}」`;
      bubble.append(line);
      if (price) {
        const amount = document.createElement('strong');
        amount.className = 'rival-bid-amount money';
        amount.textContent = price;
        bubble.append(amount);
      }
    } else bubble.textContent = price;
    tile.append(bubble);
    later(batch ? 1900 : speech ? 2250 : 1460, () => bubble.remove());
    if (price) play('bid');
  }

  function bidEvents(events, { seats, lineOf, money, extensionBadge }) {
    const bid = events.findLast(({ type }) => type === 'bid');
    const reactions = events.filter(({ type }) => type === 'reaction' || type === 'pass');
    const batch = reactions.length > 1;
    const speaker = reactions.find(({ type }) => type === 'reaction') ?? bid ?? events.find(({ cue }) => cue);
    if (speaker) {
      const speakers = batch ? reactions : [speaker];
      clearBidBubbles();
      for (const event of speakers) {
        const price = event === bid ? money(bid.amount) : '';
        paddle(seats[event.actor], price, lineOf(event), { batch, entrance: event.type === 'rival-intro' ? event.cue : undefined });
      }
      if (bid && !speakers.includes(bid)) play('bid');
    }
    if (bid?.extension) extendBid(extensionBadge, bid.extension);
  }

  function extendBid(badge, { added, remaining }) {
    const generation = ++extensionVersion;
    const full = Math.abs(remaining - 5000) < 1;
    const seconds = Number((added / 1000).toFixed(2));
    badge.textContent = full ? '续拍 +5s！' : `续拍 +${seconds}s`;
    badge.title = full ? '倒计时回补至 5 秒' : '已到续时上限，本口仅补剩余可延时长';
    badge.hidden = false;
    badge.classList.remove('extension-pulse');
    void badge.offsetWidth;
    badge.classList.add('extension-pulse');
    play('extend-bid');
    later(1150, () => { if (generation === extensionVersion) badge.hidden = true; });
  }

  function sale({ sold, won, detail }) {
    saleScene.hidden = false;
    saleScene.classList.toggle('player-sale', won);
    saleScene.classList.toggle('passed-sale', !sold);
    document.getElementById('sale-title').textContent = sold ? '成交！SOLD' : '流拍';
    document.getElementById('sale-detail').textContent = detail;
    const reduced = motion.matches;
    saleUntil = Date.now() + (reduced ? 690 : 1310);
    later(reduced ? 0 : 350, () => {
      if (!reduced) document.body.classList.add('gavel-hit');
      play('gavel');
      if (won) burst(false);
    });
    later(reduced ? 690 : 1310, () => {
      document.body.classList.remove('gavel-hit');
      saleScene.hidden = true;
    });
  }

  function survey(id, warning) {
    playInteraction(surveyCues[id]);
    if (warning) playInteraction('scan-alert');
  }

  function charge(grade) {
    playInteraction(`charge-${grade}`);
  }

  function treasure(item, amountLabel, artwork) {
    if (item.grade.key === 'legend') queueLegend([item], amountLabel, artwork);
    else playInteraction(`relic-${item.grade.key}`);
  }

  function reveal(items, amountLabel, artwork) {
    playInteraction('flip');
    queueLegend(items, amountLabel, artwork);
  }

  function queueLegend(items, amountLabel, artwork) {
    treasures.push(...items.filter((item) => item.grade.key === 'legend'));
    if (!treasures.length || legendQueued) return;
    legendQueued = true;
    function display() {
      const delay = Math.max(saleUntil, legendUntil, seizureUntil) - Date.now();
      if (delay > 0) { later(delay + 16, display); return; }
      legendQueued = false;
      const best = treasures.reduce((highest, item) => item.value > highest.value ? item : highest);
      document.getElementById('legend-tier').textContent = treasures.length === 1 ? '传世鉴定' : `传世鉴定 · ${treasures.length} 件`;
      document.getElementById('legend-name').textContent = best.name;
      document.getElementById('legend-value').textContent = amountLabel(best.value);
      document.getElementById('legend-art').innerHTML = artwork(best);
      treasures = [];
      legendScene.hidden = false;
      playInteraction('legend');
      burst(true);
      const duration = motion.matches ? 1000 : 2200;
      legendUntil = Date.now() + duration;
      later(duration, () => { legendScene.hidden = true; });
    }
    display();
  }

  function seizure(fine) {
    const duration = motion.matches ? 800 : 1320;
    seizureUntil = Date.now() + duration;
    document.getElementById('seizure-detail').textContent = `违禁品没收 · 罚款 ${fine}`;
    seizureScene.hidden = false;
    play('police-raid');
    later(duration, () => { seizureScene.hidden = true; });
  }

  function consignmentRaid(result, money) {
    const names = result.confiscated ?? [result.name];
    document.getElementById('raid-detail').textContent = `没收寄售货 ${names.length} 件 · 罚款 ${money(result.fine)} · 黑市封禁 3 轮`;
    document.getElementById('raid-goods').replaceChildren(...names.map((name) => {
      const item = document.createElement('li');
      item.textContent = name;
      return item;
    }));
    if (!raidDialog.open) raidDialog.showModal();
    if (navigator.userActivation?.hasBeenActive) playInteraction('black-raid');
    else play('black-raid');
    if (!motion.matches && navigator.userActivation?.hasBeenActive && typeof navigator.vibrate === 'function') {
      navigator.vibrate([85, 45, 120]);
    }
  }

  function reset() {
    timers.forEach(clearTimeout);
    timers.clear();
    saleUntil = legendUntil = seizureUntil = 0;
    legendQueued = false;
    treasures = [];
    saleScene.hidden = true;
    legendScene.hidden = true;
    seizureScene.hidden = true;
    document.body.classList.remove('gavel-hit');
    clearBidBubbles();
    const extension = document.getElementById('bid-extension');
    if (extension) extension.hidden = true;
    clearParticles();
  }

  return { unlock, play, playInteraction, detectorPulse, cargoBurst, priceImpact, openShutter, burst, heartbeat, paddle, extendBid, bidEvents, clearBidBubbles, sale, survey, charge, treasure, reveal, seizure, consignmentRaid, finale, stopFinale, reset, setSound, get soundEnabled() { return soundEnabled; } };
})();

function playRepairFeedback(result, visible, effects = AuctionEffects) {
  if (!visible) return;
  if (result?.discovered) {
    effects.playInteraction('repair-discovery');
    effects.playInteraction('coins');
    effects.burst(true);
  } else if (!result) effects.playInteraction('flip');
}
