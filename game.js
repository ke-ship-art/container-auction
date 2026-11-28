'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const paths = {
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9m-4-16 8 4.5"/>',
    gavel: '<path d="m12 8 4 4m-6-6 4-4 7 7-4 4-7-7Zm-2 5 4-4 5 5-4 4-5-5Zm1 2-6 6m8 2h10"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6"/>',
    store: '<path d="M3 10 5 4h14l2 6c0 2-3 3-4 1-1 2-4 2-5 0-1 2-4 2-5 0-1 2-4 1-4-1Zm2 3v7h14v-7m-9 7v-5h4v5"/>',
    tool: '<path d="M12 8 7 3 3 7l5 5m5-1 7 7a1.5 1.5 0 0 1-2 2l-7-7m10-9-3 3 1 3 3-1-1 4-4 1-7 7a2 2 0 0 1-3-3l7-7V7l4-4Z"/>',
    people: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 4a4 4 0 0 1 3 4v2"/>',
    trophy: '<path d="M8 4h8v7a4 4 0 0 1-8 0V4Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-4 0h8"/>',
    wallet: '<path d="M20 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0 0 4h14v12H6a2 2 0 0 1-2-2V6m16 6h-5a2 2 0 0 0 0 4h5"/><path d="M16 14h.01"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1-1.5 2.4m0 3h.01"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
    garage: '<path d="m3 10 9-6 9 6v10H3V10Zm4 10v-9h10v9m-10-6h10m-10 3h10"/>',
    ship: '<path d="M6 14V8h12v6M9 8V4h6v4m-3 5v6m-9-3 9-4 9 4-2 5H5l-2-5Z"/>',
    estate: '<path d="m3 9 9-5 9 5H3Zm2 2v7m5-7v7m4-7v7m5-7v7M3 20h18"/>',
    lock: '<rect x="6" y="10" width="12" height="10" rx="2"/><path d="M9 10V7a3 3 0 0 1 6 0v3m-3 4v2"/>',
    tag: '<path d="M3 4h7l11 11-6 6L3 9V4Zm4 3h.01"/>',
    eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15 15 5 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    sound: '<path d="M4 9h4l5-4v14l-5-4H4V9Zm12 1a3 3 0 0 1 0 4m2-7a7 7 0 0 1 0 10"/>',
    mute: '<path d="M4 9h4l5-4v14l-5-4H4V9Zm12 1 5 5m0-5-5 5"/>',
    chair: '<path d="M7 13V5h9v8m-11 0h14v4H5v-4Zm2 4-1 4m11-4 1 4"/>',
    radio: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="m6 8 9-5m-8 9v4m3-4v4"/><circle cx="16.5" cy="14" r="1.5"/>',
    camera: '<path d="M4 7h4l2-3h4l2 3h4v13H4V7Z"/><circle cx="12" cy="13" r="3"/>',
    vase: '<path d="M9 3h6l-1 5c0 2 4 3 4 7 0 3-2 6-6 6s-6-3-6-6c0-4 4-5 4-7L9 3Zm-2 12h10"/>',
    picture: '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="m4 17 5-5 4 4 3-3 4 4"/><circle cx="15.5" cy="8.5" r="1"/>',
    watch: '<circle cx="12" cy="12" r="5"/><path d="m9 8 1-5h4l1 5m-6 8 1 5h4l1-5m-3-7v3l2 1"/>',
    book: '<path d="M4 5c3-1 5-1 8 1 3-2 5-2 8-1v14c-3-1-5-1-8 1-3-2-5-2-8-1V5Zm8 1v14"/>',
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
  document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); });

  const cashFormat = new Intl.NumberFormat('zh-CN');
  const money = (n) => `¥${cashFormat.format(n)}`;
  const signed = (n) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${money(Math.abs(n))}`;
  const tone = (n) => n > 0 ? 'positive' : n < 0 ? 'negative' : '';
  const pad = (n, digits = 2) => String(n).padStart(digits, '0');
  const clock = (seconds) => `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
  const lotId = (n) => pad(n, 3);
  const storageKey = 'container-auction.records.v1';
  let storageOk = true;
  let records = loadRecords();
  let view = 'auction';
  const restoredRun = SaveGame.load(performance.now());
  let run = restoredRun?.run ?? newRun();
  let round = restoredRun?.round;
  const careerKey = 'container-auction.career.v1';
  const career = new Set();
  try {
    const stored = JSON.parse(localStorage.getItem(careerKey) ?? '[]');
    if (Array.isArray(stored)) stored.forEach((id) => career.add(id));
  } catch {}
  let nextBeat = 0;
  let eventCount = 0;
  let feedPage = 0;
  const onStage = () => view === 'auction' && !document.querySelector('dialog[open]') && !document.hidden;
  const canContinue = () => Auction.canBook(run, 0);
  const needsAid = () => Empire.needsAid(run, round);
  const reserved = () => round.phase === 'live' && round.leader === Auction.YOU ? round.price : 0;
  const entryCost = () => round.startPrice + (round.venue.fee ?? 0);

  function newRun() {
    const fresh = Auction.createRun(`${Date.now()}-${Math.random().toString(36).slice(2)}`);
    MarketSeasons.hydrate(fresh);
    Empire.hydrate(fresh);
    PawnLoans.state(fresh);
    fresh.onboarding = { step: 1 };
    return fresh;
  }

  function loadRecords() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      storageOk = true;
      return Array.isArray(stored) ? stored.filter((record) => record
        && typeof record.id === 'string' && Number.isFinite(record.peak) && Number.isInteger(record.wins)
        && Auction.venues[record.highestVenue] && Number.isFinite(record.updated)).slice(0, 10) : [];
    } catch {
      storageOk = false;
      return [];
    }
  }

  function saveRecord() {
    if (commit() === 'conflict') return;
    const { id, peak, wins, highestVenue } = run;
    const latest = loadRecords();
    records = (storageOk ? latest : records).filter((record) => record.id !== id);
    records.push({ id, peak, wins, highestVenue, badges: [...run.badges], updated: Date.now() });
    records.sort((a, b) => b.peak - a.peak || b.wins - a.wins || b.updated - a.updated);
    records = records.slice(0, 10);
    try {
      localStorage.setItem(storageKey, JSON.stringify(records));
      storageOk = true;
    } catch {
      storageOk = false;
    }
    if (view === 'ranking') renderRanking();
  }

  function commit() {
    if (run.onboarding?.step === 4 && !run.onboarding.finished && run.inventory.some((item) => item.listing)) {
      run.onboarding.finished = true;
      renderGuide();
    }
    AuctionCatalog.remember(run, round);
    Museum.award(run);
    Empire.markFinale(run);
    const state = SaveGame.write(run, round, performance.now(), pawn.market);
    const warning = $('save-warning');
    warning.hidden = state === 'saved';
    warning.textContent = state === 'conflict' ? '另一页面已更新存档。刷新可继续最新一局。'
      : state === 'unavailable' ? '当前浏览器无法保存本局。' : '';
    if (state === 'conflict') return state;
    const before = career.size;
    run.badges.forEach((id) => career.add(id));
    if (career.size > before) {
      try {
        const archived = JSON.parse(localStorage.getItem(careerKey) ?? '[]');
        if (Array.isArray(archived)) archived.forEach((id) => career.add(id));
        localStorage.setItem(careerKey, JSON.stringify([...career]));
      } catch {}
    }
    ending.schedule();
    return state;
  }

  function renderVenues() {
    const available = round.phase === 'ready' && !Auction.consignmentLive(run);
    $('venues').innerHTML = Auction.venues.map((venue, index) => {
      const active = round.index === index;
      const unlocked = Auction.unlocked(run, index);
      const affordable = active ? entryCost() <= run.cash && Auction.canBook(run, index) : AuctionCatalog.canEnter(run, index);
      const ban = venue.black ? Auction.blackBanRounds(run) : 0;
      const detail = ban ? `封禁 · 剩 ${ban} 轮` : !unlocked ? `${venue.black || venue.ocean ? '现金＋馆藏' : '本金'} ${money(venue.gate)} 解锁`
        : venue.black ? `${money(venue.starts[0])} 起 · 门票 ${money(venue.fee)}`
          : venue.ocean ? `${money(venue.starts[0])}–${money(venue.starts.at(-1))} 起拍` : `${money(venue.starts[0])} 起拍`;
      const compact = ban ? `封禁 ${ban} 轮` : !unlocked ? money(venue.gate) : `${money(venue.starts[0])} 起`;
      return `<button class="venue ${venue.black ? 'black-venue' : ''} ${venue.ocean ? 'ocean-venue' : ''} ${active ? 'selected' : ''} ${unlocked && !ban ? '' : 'locked'}" data-venue="${index}"
        aria-pressed="${active}" aria-label="${venue.name} · ${detail}" title="${detail}" ${!available || !affordable || active ? 'disabled' : ''}>
        <span class="venue-icon">${icon(venue.icon)}</span>
        <span class="venue-copy"><strong>${venue.name}</strong><small class="venue-detail">${detail}</small><small class="venue-compact">${compact}</small></span>
        ${active ? '<span class="venue-active">当前场地</span>' : unlocked && !ban ? '' : `<span class="venue-lock">${icon('lock')}</span>`}
      </button>`;
    }).join('');
  }

  function renderLot() {
    $('round-indicator').textContent = `第 ${round.number} 轮`;
    const source = `assets/${round.venue.image}`;
    if ($('lot-image').getAttribute('src') !== source) $('lot-image').src = source;
    $('result').style.setProperty('--lot-art', `url("${source}")`);
    $('lot-title').textContent = round.venue.site;
    $('lot-description').textContent = round.cargo ? `${round.cargo.route} · 两组整托盘` : round.venue.label;
    $('lot-id').textContent = `拍品 ${lotId(round.number)}`;
    $('lot-condition').textContent = round.condition.name;
    $('lot-clue-label').textContent = round.cargo ? '货架封签' : '门缝所见';
    $('lot-clue').textContent = round.clue;
    $('lot-start').textContent = money(round.startPrice);
  }

  function renderClock(now) {
    const live = round.phase === 'live';
    const left = round.phase === 'ready' ? Auction.DURATION : live ? Math.max(0, round.deadline - now) : 0;
    const seconds = Math.ceil(left / 1000);
    const display = clock(seconds);
    if ($('clock').textContent !== display) $('clock').textContent = display;
    $('timer-fill').style.width = `${Math.min(100, 100 * left / Auction.DURATION)}%`;
    const urgent = live && left > 0 && left <= Auction.SOFT_CLOSE;
    const pressure = urgent && !round.folded && round.leader !== Auction.YOU;
    const auctionView = $('auction-view');
    auctionView.classList.toggle('final-seconds', urgent);
    auctionView.classList.toggle('under-pressure', pressure);
    stage.setUrgency(urgent);
    const call = $('auctioneer-call');
    const chant = !urgent ? '' : left > 3200 ? '第一次！' : left > 1500 ? '第二次！' : '即将落槌！';
    call.hidden = !urgent;
    if (call.textContent !== chant) {
      call.textContent = chant;
      if (chant && $('bid-extension').hidden && onStage()) AuctionEffects.play('auctioneer-tick');
    }
    if (!live) $('bid-extension').hidden = true;
    if (live && !round.folded) {
      const snipe = $('table-tactics').querySelector('[data-action="snipe"]');
      snipe.disabled = round.leader === Auction.YOU || Boolean(round.sniped) || Auction.lowestBid(round) > run.cash || left > 2000;
    }
    if (live) renderBuyerMoods(now);
    if (!pressure || !onStage()) { nextBeat = 0; return; }
    const pace = 270 + left * .095;
    auctionView.style.setProperty('--heartbeat-speed', `${pace}ms`);
    if (now >= nextBeat) {
      AuctionEffects.heartbeat(left / 1000);
      nextBeat = now + pace;
    }
  }

  const people = Object.fromEntries(Auction.rivals.map((rival) => [rival.id, rival]));
  people.you = { id: Auction.YOU, name: '你', mark: '你', color: 'gold', style: '玩家' };
  const nameOf = (actor) => people[actor]?.name;
  const button = (action, label, style = 'primary') => `<button class="button ${style}" data-action="${action}">${label}</button>`;
  const ending = createEmpireView({ run: () => run, round: () => round, money, signed });
  const showcase = createMuseumShowcase({ run: () => run, money, artwork: museumArtwork, onChange() { renderMuseum(); commit(); } });
  const stage = createAuctionStage({ hero: $('lot-hero'), buyers: $('buyers'), artwork: museumArtwork, icon, money, onSurvey: completeSurvey, onFound() {
    if (finishInspection()) commit();
  } });
  const search = createCargoSearchView({
    root: $('cards'), run: () => run, money, signed, artwork: museumArtwork, nameOf,
    onCover: uncoverCargo, onPallet: tearPallet, onPackage: openPackage, onScrap: recycleCargo,
    onRepair(id) {
      if (!id || run.repair || !pawn.selectWorkshop(id)) return;
      switchView('shop');
      commit();
    },
  });
  let cardSequence = null;
  let holdingPry;
  $('cards').addEventListener('pointerdown', (event) => {
    const lever = event.target.closest('[data-action="cache-pry"]:enabled');
    if (!lever || event.button !== 0) return;
    lever.setPointerCapture(event.pointerId);
    holdingPry = { lever, id: event.pointerId, at: performance.now() };
  });
  $('cards').addEventListener('pointercancel', () => { holdingPry = undefined; });
  $('cards').addEventListener('pointerup', (event) => {
    if (event.pointerId !== holdingPry?.id) return;
    const { lever, at } = holdingPry;
    holdingPry = undefined;
    if (!lever.isConnected || performance.now() - at < 600) return;
    const cancelClick = (click) => { click.preventDefault(); click.stopImmediatePropagation(); };
    lever.addEventListener('click', cancelClick, { capture: true, once: true });
    setTimeout(() => lever.removeEventListener('click', cancelClick, true), 0);
    for (let turn = 0; turn < 3 && round.cache?.state === 'locked'; turn++) workCache('pry', 'steady');
  });
  let cuttingSeal = null;
  let sealHits = 0;
  $('seal-strike').addEventListener('click', () => strikeSeal(1));
  installCargoDrag($('seal-gate'), '#seal-strike', () => strikeSeal(3));
  installCargoTouchTaps(document, ':is(.auction-tools, #stage-survey, #bid-controls, #cards, #result-actions, #workshop-panel, .nav) button, #seal-strike');
  function refreshAfterTrade() {
    if (round.phase === 'ready' && entryCost() > run.cash && canContinue()) {
      openLot(AuctionCatalog.canEnter(run, round.index) ? round.index : 0);
      return;
    }
    if (round.phase === 'ready') renderVenues();
    if (round.phase === 'done') renderResult();
    renderAuction();
  }
  const pawn = createPawnView({
    run: () => run, active: () => view === 'shop', needsAid, reserved, money, signed, tone, clock, icon,
    savedMarket: restoredRun?.market,
    onConsign(id) { consign.open(id); },
    onSpend() { refreshAfterTrade(); commit(); },
    onStateChanged: commit,
    onCollect() {
      Empire.repay(run, round);
      refreshAfterTrade();
      saveRecord();
      switchView('museum');
    },
    onSale() {
      const repaid = Empire.repay(run, round);
      refreshAfterTrade();
      saveRecord();
      AuctionEffects.unlock();
      AuctionEffects.play('coins');
      return repaid;
    },
    onRepair(result, visible) {
      refreshAfterTrade();
      commit();
      playRepairFeedback(result, visible);
    },
  });
  const catalog = createAuctionCatalogView({ run: () => run, round: () => round, money, reserved, onSpend() { refreshAfterTrade(); commit(); } });
  const controls = Object.fromEntries(
    Array.from($('bid-controls').querySelectorAll('button'), (node) => [node.dataset.action, node]),
  );
  const quotes = Object.fromEntries(['call', 'raise', 'tactic'].map((id) => [id, controls[id].querySelector('b')]));
  const surveyButtons = Object.fromEntries(ProTools.surveys.map((id) => [id, $('scan-controls').querySelector(`[data-action="${id}"]`)]));
  const consign = createConsignmentView({
    run: () => run, round: () => round, money, clock,
    onBegin() { refreshAfterTrade(); commit(); },
    onBid(result) {
      if (result?.live && result.pressure >= 70 && $('consignment-dialog').open) AuctionEffects.play('patrol-contact');
      commit();
    },
    onSettled(result) {
      refreshAfterTrade();
      if (view === 'shop') pawn.render();
      if (view === 'ledger') renderLedger();
      saveRecord();
      if (result.phase === 'sold') AuctionEffects.play('coins');
      if (result.phase === 'seized') AuctionEffects.consignmentRaid(result, money);
    },
  });
  const players = [people.you, ...Auction.rivals];
  $('buyers').innerHTML = players.map((player) => `<div class="buyer" data-actor="${player.id}" title="${player.style}">
    <span class="avatar portrait ${player.color}" aria-hidden="true"></span>
    <span class="buyer-name"><strong>${player.name}</strong><small>${player.style}</small></span>
    <span class="buyer-relation" hidden></span>
  </div>`).join('');
  const seats = Object.fromEntries(Array.from($('buyers').children, (node) => [node.dataset.actor, node]));
  $('buyers').addEventListener('click', (event) => aimAtRival(event.target));
  $('buyers').addEventListener('keydown', (event) => {
    if (['Enter', ' '].includes(event.key) && aimAtRival(event.target)) event.preventDefault();
  });

  function aimAtRival(target) {
    const seat = target.closest('.buyer[data-gaze]');
    if (!seat) return false;
    stage.watchPackage(Number(seat.dataset.gaze));
    return true;
  }

  function tacticOutcome(tactic) {
    if (!tactic.success) return '对手未受震慑';
    const reactions = [];
    if (tactic.shenPassed) reactions.push('沈老板弃牌');
    if (tactic.fangSlowed) reactions.push('方小刀迟疑');
    return reactions.join(' · ') || '目标已先退场';
  }

  function toolStatus(id) {
    if (!run.equipment[id]) return '未装备';
    if (run.equipment[id].lastLot === round.number) return '本轮已用';
    const count = ProTools.charges(run, id);
    return count ? `${count} 次` : '待补给';
  }

  function renderSurveyTools() {
    $('scan-controls').hidden = round.phase !== 'ready';
    const labels = { scope: '窥镜侦测', detector: '探测仪读数', manifest: '报关清单', thermal: '红外测温' };
    for (const id of ProTools.surveys) {
      const node = surveyButtons[id];
      const detail = round.surveys[id] ? '本箱已测' : ProTools.trialAvailable(run, round, id) ? '免费试扫' : toolStatus(id);
      node.hidden = Boolean(ProTools.catalog[id].ocean && !round.cargo);
      node.disabled = round.phase !== 'ready' || (!round.surveys[id] && !ProTools.surveyAvailable(run, round, id));
      node.querySelector('small').textContent = detail;
      node.title = `${ProTools.catalog[id].name} · ${detail}`;
    }
    $('scan-controls').querySelector('[data-action="consign"]').hidden = !round.venue.black && !run.consignment;
    const results = ProTools.surveys.filter((id) => round.surveys[id]);
    const report = $('scan-report');
    report.hidden = !results.length;
    const contents = results.map((id) => `<p><b>${labels[id]}</b> <span>${round.surveys[id]}</span></p>`).join('');
    if (report.innerHTML !== contents) report.innerHTML = contents;
    stage.render(round);
  }

  function completeSurvey(target, id, index) {
    if (target !== round || !ProTools.survey(run, round, id, index)) return;
    renderSurveyTools();
    stage.showSurvey(round, id, true);
    finishInspection();
    commit();
  }

  function finishInspection() {
    if (run.onboarding?.step !== 1 || run.onboarding.finished) return false;
    run.onboarding.step = 2;
    renderGuide();
    return true;
  }

  function renderGuide() {
    const guide = run.onboarding;
    const panel = $('first-lot-guide');
    panel.hidden = !guide || guide.finished;
    if (panel.hidden) return;
    const step = guide.step;
    const prompts = [
      '拖动手电寻找货堆，或借一台仪器免费试扫。',
      '开始竞拍。沈老板重估价，方小刀抢先抬价，许伯爱压秒。',
      round.phase === 'live' ? '预算内跟价。拍下后剪封开箱。'
        : round.phase === 'reveal' ? (sealNeeded() ? '敲锁扣或划切锁链，也可直接开门。' : '拨开掩体逐件拆包，或点「全部翻找拆开」。')
        : round.phase === 'done' ? '这箱没拿到。点「下一轮」再试一箱。' : '再拍一箱试试。得手后拆封鉴定。',
      '藏品已入仓。到典当行给一件物品定价上架。',
    ];
    const stepLabel = `首箱 ${step}/4`;
    if ($('guide-step').textContent !== stepLabel) $('guide-step').textContent = stepLabel;
    if ($('guide-note').textContent !== prompts[step - 1]) $('guide-note').textContent = prompts[step - 1];
    $('guide-shop').hidden = step !== 4;
  }

  function renderControls() {
    let note = '';
    const bidding = round.phase === 'live' && !round.folded;
    const aidAvailable = round.phase === 'ready' && needsAid();
    const canEnter = entryCost() <= run.cash && Auction.canBook(run, round.index) && !Auction.consignmentLive(run);
    const tactics = $('table-tactics');
    tactics.hidden = !bidding;
    if (bidding) {
      const bid = Auction.lowestBid(round);
      const blocked = round.leader === Auction.YOU;
      tactics.querySelector('[data-action="bait"]').disabled = Boolean(round.bait) || blocked || bid + round.venue.step > run.cash;
      tactics.querySelector('[data-action="drop"]').disabled = !round.bait || Boolean(round.bait.dropped);
      tactics.querySelector('[data-action="snipe"]').disabled = blocked || round.sniped || bid > run.cash || round.deadline - performance.now() > 2000;
    }
    controls.start.hidden = round.phase !== 'ready' || (aidAvailable && !canEnter);
    controls['aid-open'].hidden = !aidAvailable;
    controls.skip.hidden = round.phase !== 'live' || !round.folded;
    controls.call.hidden = controls.raise.hidden = controls.fold.hidden = controls.tactic.hidden = !bidding;
    let tactic = null;
    if (round.phase === 'ready') {
      controls.start.disabled = !canEnter;
      controls.start.lastChild.textContent = round.venue.black ? ` 支付 ${money(round.venue.fee)} 开拍` : ' 开始竞拍';
      note = Auction.consignmentLive(run) ? '黑市寄售进行中，等待结算后再开拍。'
        : round.venue.black && Auction.blackBanRounds(run) ? `黑市封禁 · 还需完成 ${Auction.blackBanRounds(run)} 轮拍卖` : aidAvailable ? '港口商会可提供 ¥800 紧急复兴本金。' : controls.start.disabled ? '现金不足，请到典当行回笼资金。'
        : round.venue.black ? '20% 查封风险 · 罚款为成交价的 30%' : `每次加价至少 ${money(round.venue.step)}<span></span>拍下后方扣款`;
    } else if (bidding) {
      const minimum = Auction.lowestBid(round);
      const raise = minimum + round.venue.step;
      const jump = Auction.tacticPrice(round);
      const leading = round.leader === Auction.YOU;
      quotes.call.textContent = money(minimum);
      quotes.raise.textContent = money(raise);
      quotes.tactic.textContent = money(jump);
      controls.call.disabled = leading || minimum > run.cash;
      controls.raise.disabled = leading || raise > run.cash;
      controls.fold.disabled = leading;
      controls.tactic.disabled = leading || jump > run.cash || !ProTools.canUse(run, round, 'tactic');
      const detail = toolStatus('tactic');
      controls.tactic.title = `心理震慑牌 · ${detail} · 跳价三个阶梯`;
      controls.tactic.setAttribute('aria-label', `霸气加价 ${money(jump)} · ${detail}`);
      tactic = leading ? round.events.findLast(({ type }) => type === 'bid')?.tactic : null;
      note = tactic ? `「这口价，我出了！」 ${tacticOutcome(tactic)}`
        : round.bait && !round.bait.dropped ? '诱抬已出价。无人接手就甩锅，落槌仍由你付款。'
        : leading ? '保住最高价，等候落槌' : minimum > run.cash ? '本金不足以继续出价，可以弃牌'
          : !run.equipment.tactic ? '震慑牌可在工具柜购置' : `震慑牌 · ${detail}`;
    } else if (round.phase === 'live') {
      note = round.bait?.backfire ? '对手没接价 · 你的最高价仍有效' : '已弃牌 · 等待本轮成交';
    }
    $('bid-controls').hidden = round.phase !== 'live' && round.phase !== 'ready';
    const controlNote = $('control-note');
    if (controlNote.innerHTML !== note) controlNote.innerHTML = note;
    controlNote.classList.toggle('tactic-note', Boolean(tactic));
  }

  const rivalMoods = { calm: '淡定', bluffing: '挑衅', hesitating: '犹豫', lurking: '蹲守', shaken: '受震', passed: '退场' };
  const rivalAttitudes = { heated: '上头', wary: '被坑戒备', short: '资金吃紧' };
  const rivalRelations = { feud: '死磕', wary: '忌惮', recognizes: '眼熟' };
  const rivalActions = {
    steady: ['稳健跟进', '这价还有余地。'], raise: ['抢先抬价', '这口你敢跟？'],
    aggressive: ['连跳抬价', '跳两口，跟得上吗？'], snipe: ['压哨出手', '这口我收了。'],
    bait: ['虚晃诱抬', '这箱我要了。'], 'took-bait': ['抢接高价', '别想轻松拿走。'],
    'read-bait': ['识破诱抬', '又来这套？留着自己拆吧。'], 'player-snipe': ['死盯压秒', '最后这口我跟。'],
    'sniped-out': ['被压秒击退', '来不及了，留给你。'],
    intimidated: ['被震慑，退出竞价', '这价太狠。'], slowed: ['被震慑，暂缓举牌', '等等，让我算算。'],
    'price-pass': ['退出竞价', '不陪你疯了。'],
    feud: ['认出你，准备死磕', '这回可轮到我了。'], wary: ['认出你，谨慎观望', '你那手，我记着。'],
    recognizes: ['认出你，打了个照面', '又是你，待会儿见。'],
  };
  const rivalVoices = {
    shen: { wary: '你的跳价，我得防着。', feud: '这回我算得更细。', 'price-pass': '再高就不值了。' },
    fang: { wary: '又想玩上回那手？', 'price-pass': '不陪你疯了。' },
    xu: { wary: '我再等等，看准了再出。', feud: '上回慢了半拍。', 'price-pass': '这箱留给你们。' },
  };
  const rivalLine = ({ actor, cue }) => rivalVoices[actor]?.[cue] ?? rivalActions[cue]?.[1];

  function renderBuyerMoods(now) {
    const tells = [];
    const live = round.phase === 'live';
    for (const rival of round.ai) {
      const seat = seats[rival.id];
      const mood = Auction.rivalMood(round, rival, now);
      if (seat.dataset.mood !== mood) {
        seat.dataset.mood = mood;
        seat.title = `${rival.name} · ${rival.style} · ${rivalMoods[mood]}`;
      }
      const caption = seat.querySelector('small');
      const baseline = rivalAttitudes[rival.attitude];
      const label = round.phase === 'ready' ? baseline ?? rival.style : (mood === 'calm' && baseline) || rivalMoods[mood];
      if (caption.textContent !== label) caption.textContent = label;
      let tell = '';
      if (live && !rival.passed && rival.id !== round.leader) {
        const next = Math.max(round.nextBidAt, rival.nextAt);
        if (rival.id === 'shen' && mood === 'hesitating') tell = '合上账本 · 最后试探';
        if (rival.id === 'fang' && next <= now + 720 && mood !== 'shaken') tell = '捏住牌角 · 留神跳价，可用震慑牌';
        if (rival.id === 'xu' && round.deadline - now <= Auction.SOFT_CLOSE) tell = '低头看表 · 当心压哨';
      }
      if (round.phase === 'ready') {
        const gaze = Auction.rivalGaze(round, rival);
        if (gaze !== null) {
          seat.dataset.gaze = gaze;
          seat.tabIndex = 0;
          seat.setAttribute('role', 'button');
          const pallet = round.items[gaze].pallet;
          tell = `盯着${pallet ? pallet + ' 托 · ' : ''}第 ${gaze + 1} 包`;
        }
      } else if (seat.dataset.gaze !== undefined) {
        delete seat.dataset.gaze;
        seat.removeAttribute('tabindex');
        seat.removeAttribute('role');
      }
      if (tell) {
        seat.dataset.tell = rival.id;
        seat.title = `${rival.name} · ${tell}`;
        tells.push(`${rival.name}${tell}`);
      } else if (seat.hasAttribute('data-tell')) {
        delete seat.dataset.tell;
        seat.title = `${rival.name} · ${rival.style} · ${rivalMoods[mood]}`;
      }
    }
    const duel = live && !round.folded && round.ai.filter((rival) => !rival.passed).length === 1;
    const banner = $('stage-tell');
    const message = [duel ? '1 对 1 决胜' : '', ...tells].filter(Boolean).join(' ｜ ');
    if (banner.textContent !== message) banner.textContent = message;
    banner.hidden = !message;
  }

  function renderBuyers() {
    const passed = new Set(round.ai.filter((rival) => rival.passed).map((rival) => rival.id));
    if (round.folded) passed.add(Auction.YOU);
    for (const player of players) {
      const seat = seats[player.id];
      seat.classList.toggle('leading', round.leader === player.id);
      seat.classList.toggle('passed', passed.has(player.id));
      const streak = run.rivalry?.streak ?? 0;
      const relation = player.id === Auction.YOU ? (streak > 1 ? `连胜${streak}` : '') : rivalRelations[Auction.rivalRelation(run, player.id)];
      const badge = seat.querySelector('.buyer-relation');
      badge.textContent = relation ?? '';
      badge.hidden = !relation;
    }
    renderBuyerMoods(performance.now());
    if (eventCount === round.events.length) return;
    const events = round.events.slice(eventCount);
    eventCount = round.events.length;
    if (round.phase !== 'live') {
      AuctionEffects.clearBidBubbles();
      return;
    }
    if (onStage()) {
      if (events.some((event) => event.type === 'bid')) AuctionEffects.priceImpact($('price'));
      AuctionEffects.bidEvents(events, { seats, lineOf: rivalLine, money, extensionBadge: $('bid-extension') });
    }
  }

  function renderEvent(event) {
    let actor = people[event.actor] ?? { name: '拍卖师', mark: icon('gavel'), color: 'host' };
    let description = '公布起拍价';
    const amount = event.amount ? money(event.amount) : '';
    if (event.type === 'start') description = '开始接受出价';
    if (event.type === 'bid') description = '举牌出价';
    if (Object.hasOwn(rivalActions, event.cue)) description = rivalActions[event.cue][0];
    if (event.type === 'rival-intro') description += ` · 「${rivalLine(event)}」`;
    if (event.tactic) description = `霸气加价 · ${tacticOutcome(event.tactic)}`;
    if (event.extension) description += ' · 触发续拍';
    if (event.type === 'fold') description = event.cue === 'bait-backfire' ? '甩锅落空，最高价仍有效'
      : event.cue === 'drop' ? '已有人接价，撒手退出' : '退出竞价';
    if (event.type === 'close') {
      actor = { name: '拍卖师', mark: icon('gavel'), color: 'host' };
      description = event.actor ? `${nameOf(event.actor)}拍下` : '无人举牌，流拍';
      if (event.snatched) description = `你在最后关头从${nameOf(event.snatched)}手中截胡`;
    }
    return `<li><span class="avatar ${actor.color}">${actor.mark}</span>
      <span class="event-copy"><strong>${actor.name}</strong><span title="${description}">${description}</span></span>
      <strong class="event-value money">${amount}</strong><time>${clock(Math.floor(event.time / 1000))}</time></li>`;
  }

  function renderFeed() {
    const log = $('bid-log');
    const height = Number.parseFloat(getComputedStyle(log).getPropertyValue('--feed-row-size'));
    const pageSize = Math.max(1, Math.floor(log.clientHeight / height));
    const pageCount = Math.ceil(round.events.length / pageSize);
    feedPage = Math.min(feedPage, pageCount - 1);
    const end = round.events.length - feedPage * pageSize;
    const content = round.events.slice(Math.max(0, end - pageSize), end).reverse().map(renderEvent).join('');
    if (log.innerHTML !== content) log.innerHTML = content;
    const pages = $('feed-pages');
    pages.hidden = pageCount <= 1;
    const pageLabel = `${feedPage + 1} / ${pageCount}`;
    if ($('feed-page').textContent !== pageLabel) $('feed-page').textContent = pageLabel;
    pages.firstElementChild.disabled = feedPage === 0;
    pages.lastElementChild.disabled = feedPage >= pageCount - 1;
  }

  function renderAuction() {
    const leading = round.phase === 'live' && round.leader === Auction.YOU;
    const stage = $('auction-view');
    stage.dataset.season = MarketSeasons.at(run, round.number).key;
    stage.dataset.phase = round.phase;
    stage.classList.toggle('player-leading', leading);
    stage.classList.toggle('black-stage', Boolean(round.venue.black));
    stage.classList.toggle('ocean-stage', Boolean(round.cargo));
    const status = {
      ready: ['待开拍', 'waiting'], live: ['竞价中', 'live'],
      reveal: ['已成交', 'closed'], done: [round.leader ? '已成交' : '已流拍', 'closed'],
    }[round.phase];
    $('status').textContent = status[0];
    $('status').className = `status ${status[1]}`;
    $('price-label').textContent = round.leader ? (round.phase === 'live' ? '当前最高价' : '成交价') : '起拍价';
    const price = money(round.price);
    if ($('price').textContent !== price) $('price').textContent = price;
    if (round.phase !== 'live') $('price').classList.remove('price-impact');
    const leaderText = leading ? '你正领先！' : round.leader ? `${nameOf(round.leader)}${round.phase === 'live' ? '领先' : '拍下'}` : '暂无出价';
    if ($('leader').textContent !== leaderText) $('leader').textContent = leaderText;
    $('balance').textContent = money(run.cash);
    renderBuyers();
    renderControls();
    renderSurveyTools();
    renderGuide();
    renderFeed();
    renderClock(performance.now());
    catalog.render();
  }

  function uncoverCargo(index) {
    if (cardSequence || sealNeeded() || !CargoWorkbench.clearCover(round, index)) return;
    search.sync(false);
    const bay = search.slot(index);
    if (onStage()) {
      AuctionEffects.playInteraction('cargo-rummage');
      AuctionEffects.cargoBurst(bay, 'cloth');
      (round.cache?.index === index && round.cache.state === 'locked' ? $('cache-code') : bay.querySelector('[data-item]'))?.focus({ preventScroll: true });
    }
    commit();
  }

  function workCache(choice, value) {
    if (cardSequence) return;
    const result = Auction.unlockCache(round, choice, value);
    if (!result) return;
    search.sync(false);
    const message = { incorrect: '锁舌没有对上。再核对年份尾数和货号末位。', progress: '锁扣已松动，继续稳撬。', open: '暗格弹开，可以取出密匣。' }[result];
    search.notice(message);
    if (onStage()) {
      AuctionEffects.playInteraction(result === 'open' ? 'cache-unlock' : 'cargo-rummage');
      if (result === 'open') AuctionEffects.cargoBurst(search.slot(round.cache.index), 'wood');
    }
    if (result === 'open') search.slot(round.cache.index)?.querySelector('[data-item]').focus({ preventScroll: true });
    commit();
  }

  function tearPallet(id) {
    const pallet = round.cargo?.pallets.find((entry) => entry.id === id);
    if (!pallet || cardSequence || !CargoWorkbench.openPallet(round, pallet)) return;
    search.sync(false);
    if (onStage()) {
      AuctionEffects.playInteraction('pallet-lift');
      $('cards').querySelector('[data-lane="' + id + '"] [data-cover]:enabled')?.focus({ preventScroll: true });
    }
    commit();
  }

  function openPackage(index) {
    if (round.revealed.has(index)) {
      search.select(index);
      search.sync(Boolean(cardSequence));
    } else if (round.cache?.index === index && round.cache.state === 'locked') {
      search.sync(false);
      $('cache-code')?.focus({ preventScroll: true });
    } else if (round.items[index]?.contraband) {
      if (Auction.flagRedSeal(round, index, performance.now())) {
        renderResult();
        commit();
        if (onStage()) AuctionEffects.playInteraction('scan-alert');
      }
    } else revealCards([index]);
  }

  function recycleCargo(id) {
    const sale = PawnShop.salvageScrap(run, pawn.market, id, round, performance.now());
    if (!sale) return;
    Empire.repay(run, round);
    search.notice('现场回收到账 ' + money(sale.amount));
    renderResult();
    renderAuction();
    saveRecord();
    AuctionEffects.playInteraction('coins');
  }

  function setActivity(open) {
    $('auction-grid').classList.toggle('show-activity', open);
    $('activity-toggle').setAttribute('aria-expanded', String(open));
    $('activity-toggle').textContent = open ? '返回拍品' : '叫价动态';
  }

  function setResultStage(active) {
    setActivity(false);
    if ($('auction-view').classList.contains('show-result') !== active) $('auction-view').parentElement.scrollTop = 0;
    $('auction-view').classList.toggle('show-result', active);
    $('lot-panel').hidden = active;
    $('result').hidden = !active;
  }

  const sealNeeded = () => round.phase === 'reveal' && !round.cargo && !round.sealOpened && round.revealed.size === 0;

  function strikeSeal(hits) {
    if (!sealNeeded() || cuttingSeal) return;
    sealHits = Math.min(3, sealHits + hits);
    const strike = $('seal-strike');
    strike.querySelector('meter').value = sealHits;
    if (sealHits === 3) { openSeal(); return; }
    AuctionEffects.playInteraction('latch-strike');
    strike.classList.remove('struck');
    void strike.offsetWidth;
    strike.classList.add('struck');
  }

  function openSeal() {
    if (!sealNeeded() || cuttingSeal) return;
    const activeRound = round;
    $('seal-strike').querySelector('meter').value = 3;
    cuttingSeal = round;
    renderResult();
    const duration = onStage() ? AuctionEffects.openShutter($('seal-gate')) : 0;
    function unseal() {
      if (activeRound !== round || cuttingSeal !== round) return;
      cuttingSeal = null;
      round.sealOpened = true;
      renderResult();
      if (duration && onStage()) $('cards').classList.add('door-opened');
      renderGuide();
      commit();
      if (onStage()) $('cards').querySelector('button:enabled')?.focus({ preventScroll: true });
    }
    if (duration) setTimeout(unseal, duration);
    else unseal();
  }

  function renderResult(opening = false) {
    const revealing = round.phase === 'reveal';
    const won = round.leader === Auction.YOU;
    const sealed = sealNeeded();
    const lock = round.index === 0;
    const seal = $('seal-gate');
    seal.hidden = !sealed;
    $('seal-strike').disabled = Boolean(cuttingSeal);
    seal.dataset.hardware = lock ? 'latch' : 'lead';
    seal.classList.toggle('cutting', cuttingSeal === round);
    if (!sealed) seal.querySelector('.seal-sparks').replaceChildren();
    $('seal-tag').textContent = lock ? '仓门锁扣' : round.venue.black ? '地下封签' : '现场封签';
    $('seal-title').textContent = lock ? '锈锁尚未开启' : '铅封尚未解开';
    $('cards').hidden = sealed;
    const intake = round.intake;
    const lowCash = !revealing && !canContinue();
    const aidAvailable = needsAid();
    $('result-title').textContent = won ? (round.cargo ? `${round.cargo.route} · 托盘寻货` : '内舱翻找') : '围观开箱';
    $('result-lot-venue').textContent = round.venue.name;
    $('result-tag').textContent = won ? `${round.revealed.size} / ${round.items.length} 件已鉴定` : round.leader ? '他人成交' : '流拍';
    $('result-note').textContent = won
      ? (revealing ? `成交价 ${money(round.price)}。${sealed ? '砸开锁扣或划切锁链，打开卷帘门。' : '拆包后立即验货入仓。'}` : '本箱鉴定完毕。可以现场回收废品，或把有潜力的货送去工坊。')
      : round.leader ? `${nameOf(round.leader)}以 ${money(round.price)} 拍下了盲盒。` : '无人出价，本轮流拍。';
    if (round.seizure) {
      const { fine, state } = round.seizure;
      $('result-note').textContent += state === 'escaped' ? ` 暗场冒险回款 ${money(round.redSeal.payout)}。`
        : state === 'intercepted' ? ` 全箱罚没，罚款 ${money(fine)}，黑市封禁三轮。` : ` 海关封存红封包，罚款 ${money(fine)}。`;
    }
    if (round.dividend) $('result-note').textContent += ` 珍宝馆到账 ${money(round.dividend)}。`;
    if (round.pledgeSettlement) {
      const { redeemed, forfeited, fakes, interest, losses } = round.pledgeSettlement;
      const events = [redeemed ? `赎当 ${redeemed} 张，利息 ${money(interest)}` : '', forfeited ? `绝当 ${forfeited} 件` : '',
        fakes ? `假当损失 ${money(losses)}` : ''];
      $('result-note').textContent += ` ${events.filter(Boolean).join(' · ')}。`;
    }
    if (opening) search.prepare(round);
    if (won) search.sync(Boolean(cardSequence));
    $('settlement').hidden = !intake;
    if (intake) {
      const cost = round.price + (round.venue.fee ?? 0) + (round.seizure?.fine ?? 0);
      const net = intake.market + (round.redSeal?.payout ?? 0) - cost;
      const contents = metric('总成本', money(cost)) + metric('入仓参考价', money(intake.market))
        + `<div class="lot-net-stamp ${tone(net)}"><span>本箱净盈亏 · 估算</span><strong class="money">${signed(net)}</strong></div>`;
      if ($('settlement').innerHTML !== contents) $('settlement').innerHTML = contents;
    }
    if (aidAvailable) $('result-note').textContent += ' 港口商会可提供紧急复兴本金。';
    else if (lowCash) $('result-note').textContent += Museum.canWait(run) ? ' 可到珍宝馆开馆收款。' : ' 现金不足 ¥100，先卖出库存或应急典当。';
    let actions = '';
    if (sealed) actions = button('cut-seal', cuttingSeal ? '拆封中…' : lock ? '撬开箱门' : '剪断铅封');
    else if (revealing) actions = button('reveal-all', cardSequence ? '正在翻找…' : '全部翻找拆开');
    else {
      if (aidAvailable) actions = button('aid-open', '申请商会援助');
      else if (lowCash && Museum.canWait(run)) actions = button('museum', '去珍宝馆');
      else if ((won && run.inventory.length) || lowCash) actions = button('shop', won ? '去典当行上架' : '去典当行');
      if (round.venue.black || Auction.consignmentLive(run)) {
        const risk = BlackConsignment.stock(run).length ? `<small class="stock-advice advice-risk">${consignmentRisk(run)}</small>` : '';
        actions += button('consign', `<span>黑市寄售</span>${risk}`, actions ? 'secondary' : 'primary');
      }
      if (!lowCash && !Auction.consignmentLive(run)) actions += button('next', '下一轮', actions ? 'secondary' : 'primary');
    }
    $('result-actions').innerHTML = actions;
    const pendingAction = $('result-actions').querySelector('[data-action="reveal-all"], [data-action="cut-seal"]');
    if (pendingAction) pendingAction.disabled = Boolean(cardSequence || cuttingSeal);
  }

  function revealCards(indices, sweep = false) {
    if (cardSequence || round.phase !== 'reveal' || sealNeeded()) return;
    const pending = indices.filter((index) => {
      if (!round.items[index] || round.revealed.has(index)) return false;
      const pallet = round.cargo?.pallets.find(({ slots }) => slots.includes(index));
      if (sweep && ((round.cache?.index === index && round.cache.state !== 'open') || round.items[index].contraband)) {
        if (pallet) CargoWorkbench.openPallet(round, pallet);
        CargoWorkbench.clearCover(round, index);
        if (round.items[index].contraband) Auction.flagRedSeal(round, index, performance.now());
        return false;
      }
      return sweep || (CargoWorkbench.coverCleared(round, index) && (!pallet || CargoWorkbench.palletOpen(round, pallet)));
    });
    if (!pending.length) { renderResult(); commit(); return; }
    const activeRound = round;
    const cards = $('cards');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timing = pending.map((index, offset) => {
      const item = round.items[index];
      const charge = reduced ? 0 : { rare: 350, legend: 550 }[item.grade.key] ?? 165;
      return { index, offset: reduced ? 0 : offset * 180, charge };
    });
    // Start adjacent packages early so the opened items still arrive 180 ms apart.
    const lead = Math.max(0, ...timing.map(({ offset, charge }) => charge - offset));
    const sequence = { remaining: pending.length };
    cardSequence = sequence;
    cards.setAttribute('aria-busy', 'true');
    const current = () => round === activeRound && cardSequence === sequence;
    let focusNext = document.activeElement.closest('#result') !== null;
    renderResult();
    function revealOne({ index, offset, charge }) {
      const bay = search.slot(index);
      const item = round.items[index];
      const startPackage = () => {
        if (!current()) return;
        const pallet = round.cargo?.pallets.find(({ slots }) => slots.includes(index));
        if (pallet && CargoWorkbench.openPallet(round, pallet) && onStage()) AuctionEffects.playInteraction('pallet-lift');
        const cleared = CargoWorkbench.clearCover(round, index);
        if (cleared || pallet) search.sync(true);
        bay.classList.add('unpacking');
        bay.dataset.grade = item.grade.key;
        if (!onStage()) return;
        if (item.contraband) AuctionEffects.playInteraction('scan-alert');
        else if (item.grade.key === 'rare' || item.grade.key === 'legend') AuctionEffects.charge(item.grade.key);
        else AuctionEffects.playInteraction('cargo-rummage');
      };
      const settle = () => {
        if (!current()) return;
        bay.classList.remove('unpacking');
        focusNext &&= onStage() && (document.activeElement === document.body || document.activeElement.closest('#result') !== null);
        if (--sequence.remaining === 0) {
          cardSequence = null;
          cards.removeAttribute('aria-busy');
        }
        if (Auction.reveal(run, round, index)) {
          search.select(index);
          if (onStage()) {
            const wood = bay.querySelector('.shape-slats');
            AuctionEffects.cargoBurst(bay, item.grade.key === 'scrap' ? 'dust' : wood ? 'wood' : 'paper');
            search.burstItem(index);
          }
          finishFlip([item]);
        }
        if (!cardSequence && focusNext) {
          (cards.querySelector('[data-cover]:enabled, .cargo-slot:not(.unpacked) [data-item]:enabled, [data-pallet]:enabled')
            ?? $('result-actions').querySelector('button'))?.focus({ preventScroll: true });
        }
      };
      const delay = lead + offset;
      if (delay > charge) setTimeout(startPackage, delay - charge);
      else startPackage();
      if (delay) setTimeout(settle, delay);
      else settle();
    }
    timing.forEach(revealOne);
  }

  function finishFlip(items, withEffects = true) {
    if (!items.length) return;
    if (run.onboarding?.step === 3 && !run.onboarding.finished && round.phase === 'done' && round.intake?.count) run.onboarding.step = 4;
    settleRound();
    Empire.repay(run, round);
    renderResult();
    renderAuction();
    if (view === 'shop') pawn.render();
    if (withEffects && onStage()) {
      if (items.some((item) => item.contraband) && round.seizure?.fine) AuctionEffects.seizure(money(round.seizure.fine));
      else items.forEach((item) => AuctionEffects.treasure(item, money, museumArtwork));
    }
    if (round.phase === 'done') {
      saveRecord();
      if (view === 'ledger') renderLedger();
      if (view === 'museum') renderMuseum();
    } else commit();
  }

  function advance(now = performance.now()) {
    if (round.redSeal?.state === 'pending') {
      const left = Math.ceil(Math.max(0, round.redSeal.until - now) / 1000);
      const ticker = $('red-seal-clock');
      const label = left + 's';
      if (ticker && ticker.textContent !== label) ticker.textContent = label;
      if (!cardSequence && left === 0) resolveRed('shroud', now);
    }
    if (!Auction.advance(run, round, now)) return;
    if (round.phase !== 'live') roundClosed();
    else { renderAuction(); commit(); }
  }

  function resolveRed(choice, now) {
    if (cardSequence || !Auction.resolveRedSeal(run, round, choice, now)) return;
    search.select(round.redSeal.index);
    finishFlip([round.items[round.redSeal.index]]);
  }

  function roundClosed() {
    settleRound();
    pawn.roundEnded(performance.now());
    saveRecord();
    renderAuction();
    if (view === 'ledger') renderLedger();
    if (view === 'museum') renderMuseum();
    renderResult(true);
    setResultStage(true);
    if (onStage()) {
      $('result-title').focus({ preventScroll: true });
      const won = round.leader === Auction.YOU;
      const detail = round.leader ? `${won ? '你' : nameOf(round.leader)}拍下了${round.cargo ? '远洋集装箱' : '盲盒'} · ${money(round.price)}` : '无人出价';
      AuctionEffects.sale({ sold: Boolean(round.leader), won, detail });
    }
  }

  function settleRound() {
    Museum.settleRound(run, round);
    const pledgeResult = PawnLoans.settleRound(run, round);
    if (pledgeResult) round.pledgeSettlement = pledgeResult;
  }

  function openLot(index) {
    AuctionEffects.reset();
    cardSequence = null;
    cuttingSeal = null;
    sealHits = 0;
    $('seal-strike').querySelector('meter').value = 0;
    $('cards').removeAttribute('aria-busy');
    eventCount = 0;
    feedPage = 0;
    nextBeat = 0;
    round = AuctionCatalog.open(run, index);
    setResultStage(false);
    $('cards').replaceChildren();
    renderVenues();
    renderLot();
    renderAuction();
    commit();
  }

  function metric(label, amount, color = '') {
    return `<div class="metric"><small>${label}</small><strong class="money ${color}">${amount}</strong></div>`;
  }

  function renderLedger() {
    const purchases = run.entries.filter(({ amount, label }) => amount < 0 && label !== '商会扶持金还款').reduce((total, row) => total - row.amount, 0);
    $('ledger-metrics').innerHTML = metric('手头本金', money(run.cash))
      + metric('累计投入', money(purchases))
      + metric('已实现盈亏', signed(run.realized), tone(run.realized));
    const aid = run.empire.aid;
    $('aid-ledger').hidden = !aid;
    $('aid-ledger').textContent = aid ? `商会待偿本金 ${money(aid.remaining)} · 拍品批次结清后偿还正净利润的 15%` : '';
    $('transactions').innerHTML = `<div class="table-scroll" tabindex="0" aria-label="资金流水明细"><table>
      <thead><tr><th>拍品</th><th>场地</th><th>项目</th><th>收支</th><th>余额</th></tr></thead>
      <tbody>${[...run.entries].reverse().map((entry) => `<tr>
        <td>${entry.lot ? lotId(entry.lot) : '—'}</td><td>${entry.venue ?? '—'}</td><td>${entry.label}
          ${Number.isFinite(entry.profit) ? `<small class="ledger-profit ${tone(entry.profit)}">盈亏 ${signed(entry.profit)}</small>` : ''}</td>
        <td class="money ${tone(entry.amount)}">${signed(entry.amount)}</td><td class="money">${money(entry.balance)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  }

  function renderRanking() {
    $('record-status').textContent = storageOk ? '本机记录' : '仅本次打开有效';
    $('career-badges').innerHTML = Museum.milestones.map((award) => `<div class="career-badge ${career.has(award.id) ? 'earned' : ''}">
      ${icon('trophy')}<div><strong>${award.name}</strong><small>${career.has(award.id) ? '已解锁 · ' : ''}${award.detail}</small></div>
    </div>`).join('');
    $('rankings').innerHTML = records.length ? `<div class="table-scroll" tabindex="0" aria-label="倒爷榜记录"><table>
      <thead><tr><th>名次</th><th>最高本金</th><th>拍下次数</th><th>到达场地</th><th>记录日期</th></tr></thead>
      <tbody>${records.map((record, i) => `<tr>
        <td><strong>${i + 1}</strong>${record.id === run.id ? ' <span class="table-tag">本局</span>' : ''}
          ${Museum.milestones.filter(({ id }) => Array.isArray(record.badges) && record.badges.includes(id)).map(({ name }) => `<small class="rank-title">${name}</small>`).join('')}</td>
        <td class="money">${money(record.peak)}</td><td>${record.wins}</td><td>${Auction.venues[record.highestVenue].name}</td>
        <td>${new Date(record.updated).toLocaleDateString('zh-CN')}</td></tr>`).join('')}</tbody>
    </table></div>` : '<p class="empty-state">完成一轮拍卖后，这里就会出现你的记录。</p>';
  }

  function museumArtwork(item) {
    return CollectibleArt.markup(item, icon);
  }

  function renderMuseum() {
    const { items, earned, day } = run.museum;
    const { tickets, sponsors } = Museum.estimate(run);
    $('museum-stats').innerHTML = metric('馆藏总值', money(Auction.galleryWorth(run)))
      + metric('馆藏声望', Museum.reputation(run)) + metric('累计到账', money(earned));
    showcase.render();
    const featured = Museum.crown(run);
    const gallery = items.filter((item) => item !== featured);
    $('museum-count').textContent = `${gallery.length} 件 · 营业日 ${day}`;
    const exhibition = Museum.exhibition(run);
    $('museum-collection').innerHTML = gallery.length ? gallery.reverse().map((item) => `<article class="display-case rarity-${item.grade.key}${exhibition.active && exhibition.ids.includes(item.id) ? ' exhibition-match' : ''}">
        <div class="case-glass">${museumArtwork(item)}</div>
        <div class="case-plaque"><strong>${item.name}</strong>
        <small>${item.grade.name} · ${item.condition.name}</small><b class="money">${money(item.value)}</b>
        ${exhibition.active && exhibition.ids.includes(item.id) ? '<small class="exhibition-ribbon">本季特展</small>' : ''}</div>
      </article>`).join('') : `<p class="shop-empty">${featured ? '馆藏正在镇馆特展展出。' : '在典当行仓库选择「珍藏」，把稀有或传世物品放进展柜。'}</p>`;
    $('museum-income').textContent = `每轮预计门票 ${money(tickets)} · 赞助 ${money(sponsors)}`;
    $('museum-view').querySelector('[data-action="museum-day"]').hidden = !['ready', 'done'].includes(round.phase) || !Museum.canWait(run);
  }

  function switchView(next) {
    const changed = view !== next;
    if (next !== 'auction') {
      stage.stopSurvey();
      AuctionEffects.reset();
    }
    view = next;
    document.querySelectorAll('.nav button').forEach((node) => {
      if (node.dataset.view === view) node.setAttribute('aria-current', 'page');
      else node.removeAttribute('aria-current');
      $(`${node.dataset.view}-view`).hidden = node.dataset.view !== view;
    });
    if (changed) $(`${view}-view`).parentElement.scrollTop = 0;
    if (view === 'auction' && ['reveal', 'done'].includes(round.phase)) renderResult();
    stage.refresh();
    if (view === 'shop') pawn.render();
    if (view === 'ledger') renderLedger();
    if (view === 'ranking') renderRanking();
    if (view === 'museum') renderMuseum();
  }

  const actions = {
    start(now) {
      if (!Auction.enter(run, round, now)) return;
      if (run.onboarding?.step < 3 && !run.onboarding.finished) run.onboarding.step = 3;
      run.highestVenue = Math.max(run.highestVenue, round.index);
      renderVenues();
      renderAuction();
      commit();
      controls.call.focus({ preventScroll: true });
    },
    call(now) { if (Auction.playerBid(run, round, false, now)) { renderAuction(); commit(); } },
    raise(now) { if (Auction.playerBid(run, round, true, now)) { renderAuction(); commit(); } },
    tactic(now) { if (ProTools.intimidate(run, round, now)) { renderAuction(); commit(); } },
    bait(now) {
      if (!Auction.bait(run, round, now)) return;
      if (onStage()) AuctionEffects.playInteraction('rival-bait');
      renderAuction();
      commit();
    },
    drop(now) { if (Auction.drop(run, round, now)) { renderAuction(); commit(); } },
    snipe(now) {
      if (!Auction.snipe(run, round, now)) return;
      if (onStage()) AuctionEffects.heartbeat(1);
      renderAuction();
      commit();
    },
    'red-shroud'(now) { resolveRed('shroud', now); },
    'red-risk'(now) { resolveRed('risk', now); },
    'cache-dial'() { workCache('dial', $('cache-code').value); },
    'cache-pry'() { workCache('pry', 'steady'); },
    'cache-force'() { workCache('pry', 'hard'); },
    ...Object.fromEntries(ProTools.surveys.map((id) => [id, () => {
      if (round.phase === 'ready' && round.surveys[id]) {
        stage.showSurvey(round, id);
        return;
      }
      if (!ProTools.surveyAvailable(run, round, id)) return;
      if (id === 'scope' || id === 'detector') stage.startSurvey(id);
      else completeSurvey(round, id);
    }])),
    consign() { consign.open(); },
    tools() {
      pawn.setPane('tools');
      switchView('shop');
    },
    workshop() {
      pawn.setPane('workshop');
      switchView('shop');
    },
    fold(now) { if (Auction.fold(round, now)) { renderAuction(); commit(); } },
    skip(now) {
      if (round.phase !== 'live' || !round.folded) return;
      Auction.skip(run, round, now);
      roundClosed();
    },
    'cut-seal': openSeal,
    'guide-skip'() {
      run.onboarding.finished = true;
      renderGuide();
      commit();
    },
    'reveal-all'() {
      revealCards(CargoWorkbench.layout(round).map(({ index }) => index), true);
    },
    shop() {
      pawn.setPane('stock');
      switchView('shop');
      if (round.phase === 'done' && round.leader === Auction.YOU) {
        const stock = $('stock-list');
        (stock.querySelector('.stock-row') ?? $('stock-title')).scrollIntoView({ block: 'nearest' });
        stock.focus({ preventScroll: true });
      }
    },
    museum() { switchView('museum'); },
    'museum-day'() {
      if (!Museum.newDay(run, round)) return;
      refreshAfterTrade();
      saveRecord();
      renderMuseum();
      AuctionEffects.play('coins');
    },
    next() {
      if (round.phase !== 'done' || Auction.consignmentLive(run) || !Auction.canBook(run, 0)) return;
      run.lotNumber += 1;
      const nextIndex = AuctionCatalog.canEnter(run, round.index) ? round.index : 0;
      openLot(nextIndex);
      controls.start.focus({ preventScroll: true });
    },
    'aid-open'() { ending.openAid(true); },
    'aid-accept'() {
      const dialog = $('aid-dialog');
      if (!dialog.open || !Empire.fund(run, round)) return;
      dialog.close();
      refreshAfterTrade();
      if (view === 'shop') pawn.render();
      if (view === 'ledger') renderLedger();
      if (view === 'museum') renderMuseum();
      saveRecord();
      AuctionEffects.play('coins');
      if (view === 'auction' && round.phase === 'ready' && !controls.start.disabled) controls.start.focus({ preventScroll: true });
    },
    'finale-replay'() { if ($('finale-dialog').open) ending.playFinale(); },
    endless() {
      if (!$('finale-dialog').open || run.empire.ceremony !== 'pending') return;
      run.empire.ceremony = 'endless';
      AuctionEffects.stopFinale();
      $('finale-dialog').close();
      saveRecord();
    },
    'new-cycle'() {
      if (!$('finale-dialog').open || run.empire.ceremony !== 'pending') return;
      saveRecord();
      AuctionEffects.stopFinale();
      $('finale-dialog').close();
      run = newRun();
      pawn.reset(performance.now());
      openLot(0);
      switchView('auction');
      controls.start.focus({ preventScroll: true });
    },
  };

  const quickViews = { 1: 'auction', 2: 'shop', 4: 'museum', 5: 'ledger' };
  document.addEventListener('keydown', (event) => {
    if (event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey
      || document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return;
    if (quickViews[event.key] || event.key === '3') {
      event.preventDefault();
      if (event.key === '3') actions.workshop();
      else {
        if (event.key === '2') pawn.setPane('shelves');
        switchView(quickViews[event.key]);
      }
      return;
    }
    if (view !== 'auction') return;
    let control;
    if (event.code === 'Space' && !event.target.closest?.('#flashlight, #stage-survey, #inspection-actions, #first-lot-guide, .buyer[data-gaze]')) {
      control = round.phase === 'ready' ? controls.start : controls.call;
    }
    else if (event.key.toLowerCase() === 'f') control = controls.fold;
    if (!control || control.hidden || control.disabled) return;
    event.preventDefault();
    AuctionEffects.unlock();
    control.click();
  });

  document.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.id !== 'sound-toggle') AuctionEffects.unlock();
    if (target.dataset.view) switchView(target.dataset.view);
    if (target.dataset.venue && round.phase === 'ready' && !Auction.consignmentLive(run)) {
      const index = Number(target.dataset.venue);
      if (index !== round.index && AuctionCatalog.canEnter(run, index)) openLot(index);
    }
    if (target.dataset.action) {
      const now = performance.now();
      if (round.phase === 'live' && now >= round.deadline) advance(now);
      actions[target.dataset.action](now);
    }
  });

  function renderSound() {
    const enabled = AuctionEffects.soundEnabled;
    const toggle = $('sound-toggle');
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? '关闭音效' : '打开音效';
    toggle.firstElementChild.innerHTML = icon(enabled ? 'sound' : 'mute');
  }
  $('sound-toggle').addEventListener('click', () => {
    AuctionEffects.setSound(!AuctionEffects.soundEnabled);
    renderSound();
  });
  renderSound();
  $('activity-toggle').addEventListener('click', () => {
    setActivity($('activity-toggle').getAttribute('aria-expanded') !== 'true');
    renderFeed();
  });
  $('feed-pages').addEventListener('click', (event) => {
    const button = event.target.closest('[data-feed-page]:enabled');
    if (!button) return;
    feedPage += Number(button.dataset.feedPage);
    renderFeed();
  });
  $('help-button').addEventListener('click', () => $('help-dialog').showModal());
  if (!round) openLot(0);
  else {
    eventCount = round.events.length;
    const result = ['reveal', 'done'].includes(round.phase);
    setResultStage(result);
    if (result) {
      renderResult(true);
    }
    renderVenues();
    renderLot();
    renderAuction();
    commit();
  }
  new ResizeObserver(renderFeed).observe($('bid-log'));
  window.addEventListener('pagehide', commit);
  setInterval(() => {
    const now = performance.now();
    if (onStage()) stage.tick(now);
    advance(now);
    pawn.update(now);
    consign.update(now);
    if (round.phase === 'live') renderClock(now);
  }, 100);
})();
