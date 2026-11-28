'use strict';

function createCargoInspection(hero, onSurvey, onAim) {
  const stacks = hero.querySelector('#inspection-packages');
  const rig = hero.querySelector('#inspection-rig');
  const toolbar = document.getElementById('inspection-actions');
  const confirm = document.getElementById('inspection-confirm');
  const status = document.getElementById('inspection-status');
  const meter = rig.querySelector('meter');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let round, layout = [], nodes = [], zone = {}, mode, focusUntil, nextPing, peakAt, lockedIndex;
  let strength = 0, threshold = 0, x = 50, y = 45;

  function stop() {
    mode = null;
    rig.hidden = toolbar.hidden = true;
    delete hero.dataset.probe;
    delete rig.dataset.focusing;
    confirm.disabled = false;
  }

  function position(nextX, nextY) {
    x = Math.max(0, Math.min(100, nextX));
    y = Math.max(0, Math.min(100, nextY));
    rig.style.setProperty('--probe-x', x + '%');
    rig.style.setProperty('--probe-y', y + '%');
    let close = false;
    let signal = 0;
    layout.forEach(({ x: ox, y: oy, index }, i) => {
      const distance = Math.hypot(x - ox, (y - oy) * .72);
      nodes[i].classList.toggle('in-beam', distance < 22);
      close ||= distance < 12;
      if (mode === 'detector') signal = Math.max(signal,
        Math.max(0, 1 - distance / 27) ** 2 * ProTools.fieldStrength(round.items[index]));
    });
    if (mode === 'detector') {
      strength = signal;
      meter.value = signal;
      rig.style.setProperty('--needle', (-55 + signal * 110) + 'deg');
      if (signal >= threshold) peakAt ??= performance.now();
      else peakAt = null;
    }
    return close;
  }

  function render(next) {
    if (round !== next) {
      stop();
      round = next;
      layout = CargoWorkbench.layout(round).map((entry) => ({ ...entry, y: 6 + entry.y }));
      threshold = Math.max(...round.items.map(ProTools.fieldStrength)) * .73;
      zone = {};
      for (const pallet of round.cargo?.pallets ?? []) {
        const panel = document.createElement('span');
        panel.className = 'inspection-zone';
        panel.dataset.pallet = pallet.id;
        panel.innerHTML = '<b>' + pallet.id + ' 托</b><span class="pallet-readings"></span>';
        zone[pallet.id] = panel;
      }
      nodes = layout.map((entry) => {
        const stack = document.createElement('span');
        stack.className = 'inspection-stack cargo-body shape-' + entry.shape;
        stack.style.setProperty('--cargo-x', entry.x + '%');
        stack.style.setProperty('--cargo-y', entry.y + '%');
        stack.style.setProperty('--stack-depth', entry.y < 65 ? '.78' : '1');
        stack.dataset.package = entry.index;
        const watching = round.ai.filter((rival) => Auction.rivalGaze(round, rival) === entry.index);
        if (watching.length) {
          const mark = document.createElement('small');
          mark.className = 'cargo-gaze';
          mark.textContent = watching.map(({ mark }) => mark).join('·') + ' · ' + (entry.index + 1);
          stack.append(mark);
        }
        if (round.items[entry.index].condition?.damaged) stack.classList.add('damp');
        return stack;
      });
      stacks.replaceChildren(...Object.values(zone), ...nodes);
      showPallets();
      position(50, 45);
    }
    stacks.hidden = round.phase !== 'ready';
    if (round.phase !== 'ready') stop();
  }

  function finish() {
    if (!mode || round.phase !== 'ready') return;
    const active = mode;
    const target = round;
    const restoreFocus = toolbar.contains(document.activeElement);
    stop();
    onSurvey(target, active, lockedIndex);
    if (restoreFocus) (hero.querySelector('#stage-survey:not([hidden]) button') ?? hero.querySelector('[data-hotspot]'))?.focus({ preventScroll: true });
  }

  function nearestEntry() {
    return layout.reduce((best, entry) => {
      const distance = Math.hypot(entry.x - x, (entry.y - y) * .72);
      return !best || distance < best.distance ? { entry, distance } : best;
    }, null)?.entry;
  }

  function aim(entry) {
    position(entry.x, entry.y);
    onAim(entry.x / 100, entry.y / 100);
  }

  function trigger() {
    if (mode !== 'scope') { if (mode === 'detector') finish(); return; }
    if (focusUntil !== null) return;
    const entry = nearestEntry();
    if (!entry) return;
    lockedIndex = entry.index;
    aim(entry);
    if (motion.matches) { finish(); return; }
    focusUntil = performance.now() + 650;
    rig.dataset.focusing = 'true';
    status.textContent = '对焦锁定中…';
    confirm.disabled = true;
    AuctionEffects.playInteraction('scope-focus');
  }

  function begin(id) {
    if (!round || round.phase !== 'ready') return;
    mode = id;
    lockedIndex = undefined;
    focusUntil = peakAt = null;
    nextPing = 0;
    hero.dataset.probe = rig.dataset.mode = id;
    rig.hidden = toolbar.hidden = false;
    confirm.disabled = false;
    confirm.textContent = id === 'scope' ? '光学对焦' : '快速扫仓';
    status.textContent = id === 'scope' ? '移动目镜或按方向键选包，点击锁定。' : '扫过货堆找信号峰值，或一键扫仓。';
    position(x, y);
    confirm.focus({ preventScroll: true });
  }

  function tick(now) {
    if (mode === 'scope' && focusUntil !== null && now >= focusUntil) { finish(); return; }
    if (mode !== 'detector') return;
    if (peakAt !== null && now - peakAt >= 525) { finish(); return; }
    if (now >= nextPing) {
      AuctionEffects.detectorPulse(strength);
      nextPing = now + 790 - strength * 625;
    }
  }

  function showPallets(highlight) {
    for (const id of ['manifest', 'thermal']) {
      const report = ProTools.surveyDetails(round, id);
      for (const pallet of report?.pallets ?? []) {
        const panel = zone[pallet.id];
        if (id === 'thermal') panel.dataset.heat = pallet.temperature;
        else panel.dataset.stamped = 'true';
        const group = panel.querySelector('.pallet-readings');
        let reading = group.querySelector('[data-reading="' + id + '"]');
        if (!reading) {
          reading = document.createElement('small');
          reading.dataset.reading = id;
          reading.textContent = pallet.label;
          group.append(reading);
        }
        if (id === highlight) {
          reading.classList.remove('report-pulse');
          void reading.offsetWidth;
          reading.classList.add('report-pulse');
        }
      }
    }
  }

  confirm.addEventListener('click', trigger);
  confirm.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (direction && mode === 'scope' && focusUntil === null) {
      event.preventDefault();
      const current = layout.indexOf(nearestEntry());
      const next = layout[(current + direction + layout.length) % layout.length];
      if (next) {
        aim(next);
        status.textContent = '瞄准第 ' + (next.index + 1) + ' 包 · 按回车对焦';
      }
      return;
    }
    if (event.key !== 'Enter' && event.code !== 'Space') return;
    event.preventDefault();
    if (!event.repeat) trigger();
  });
  document.getElementById('inspection-cancel').addEventListener('click', () => {
    const id = mode;
    stop();
    document.querySelector('#scan-controls [data-action="' + id + '"]')?.focus({ preventScroll: true });
  });
  return { render, position, tick, begin, stop, showPallets, trigger, anchor: (index) => layout.find((entry) => entry.index === index), get mode() { return mode; } };
}
