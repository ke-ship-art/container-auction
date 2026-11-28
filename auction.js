'use strict';

const Auction = ((marine, seasons) => {
  const STARTING_CASH = 1000;
  const DURATION = 24_000;
  const MAX_EXTENSION = 12_000;
  const SOFT_CLOSE = 5_000;
  const YOU = 'you';
  const BLACK_MARKET = 3;
  const OCEAN_PORT = 4;

  const venues = [
    { name: '破旧车库', site: '老城区 · 自助仓库', label: '逾期仓储单元', icon: 'garage', image: 'garage.webp', gate: 0, starts: [100, 120, 140, 160], step: 20, scale: 1, appraisal: 265, weights: [31, 48, 17, 3.6, 0.4] },
    { name: '码头海关', site: '东港 · 海关堆场', label: '留置货运集装箱', icon: 'ship', image: 'dock.webp', gate: 2400, starts: [480, 560, 640, 720], step: 80, scale: 4.4, appraisal: 1250, weights: [25, 44, 23, 7, 1] },
    { name: '私人庄园', site: '北岭 · 私人庄园', label: '庄园寄存库房', icon: 'estate', image: 'estate.webp', gate: 9000, starts: [1800, 2100, 2400, 2700], step: 300, scale: 17, appraisal: 5900, weights: [17, 43, 28, 10, 2] },
    { name: '深夜地下黑市', site: '深夜 · 地下拍卖会', label: '20% 集装箱查封风险', icon: 'lock', image: 'black-market.webp', gate: 15000, fee: 1500, black: true, starts: [3500, 4500, 5500], step: 500, scale: 20, appraisal: 13_500, weights: [14, 36, 29, 17, 4] },
    { name: '远洋港口', site: '远洋港口 · 40尺重型海运集装箱', label: '整托盘竞拍', icon: 'ship', image: 'dock.webp', gate: 35000, ocean: true, starts: [8000, 9000, 10000, 11000, 12000], step: 1000, appraisal: 17400 },
  ];
  const blackStock = [
    ['走私珠宝', 'watch', 'rare'], ['绝版法老黄金', 'watch', 'legend'], ['失传古籍', 'book', 'legend'],
    ['失落王朝金面具', 'vase', 'legend'], ['王室彩钻怀表', 'watch', 'legend'], ['古王印玺', 'vase', 'rare'],
  ];
  const rivals = [
    { id: 'shen', name: '沈老板', mark: '沈', style: '稳健估价', color: 'sage', factor: 0.77, pace: 1, delay: 3500 },
    { id: 'fang', name: '方小刀', mark: '方', style: '快速抬价', color: 'copper', factor: 1.02, pace: 2, delay: 1950 },
    { id: 'xu', name: '许伯', mark: '许', style: '压秒出手', color: 'violet', factor: 0.92, pace: 1, delay: 10_000 },
  ];
  const conditions = [
    { name: '门板锈蚀，墙角返潮', factor: 0.78 },
    { name: '门板掉漆，室内干燥', factor: 0.96 },
    { name: '有搬运痕迹，封条完好', factor: 1.08 },
    { name: '维护良好，有防尘布', factor: 1.26 },
  ];
  const itemConditions = {
    stained: { key: 'stained', name: '重度污损', percent: 35, damaged: true },
    worn: { key: 'worn', name: '表面磨损', percent: 60, damaged: true },
    good: { key: 'good', name: '成色良好', percent: 100 },
    perfect: { key: 'perfect', name: '完美无瑕', percent: 130 },
    restored: { key: 'restored', name: '精美翻新', percent: 125 },
    pristine: { key: 'pristine', name: '极品原装', percent: 140 },
  };
  const categories = {
    box: { clue: '旧纸箱和一截打包带', signal: 0.87 },
    chair: { clue: '木质家具的一角', signal: 0.98 },
    radio: { clue: '格栅面板和一根电线', signal: 1.03 },
    camera: { clue: '印有镜头图案的硬壳盒', signal: 1.17 },
    vase: { clue: '有蓝色纹样的瓷器边缘', signal: 1.15 },
    picture: { clue: '防尘布下露出一截画框', signal: 1.23 },
    watch: { clue: '一只带扣的小型收纳盒', signal: 1.06 },
    book: { clue: '泛黄的纸脊和一本册子', signal: 1.01 },
  };
  const grades = [
    { name: '废旧', key: 'scrap', range: [8, 35], stock: [
      ['受潮纸箱', 'box'], ['坏掉的收音机', 'radio'], ['裂纹花盆', 'vase'], ['缺腿折椅', 'chair'], ['褪色海报', 'picture'],
    ] },
    { name: '普通', key: 'common', range: [40, 100], stock: [
      ['二手电饭锅', 'radio'], ['老式台灯', 'chair'], ['家用相机', 'camera'], ['成套工具箱', 'box'], ['旧唱片集', 'book'], ['手绘陶碗', 'vase'],
    ] },
    { name: '精品', key: 'fine', range: [110, 235], stock: [
      ['复古胆机', 'radio'], ['原木工坊椅', 'chair'], ['胶片旁轴相机', 'camera'], ['景泰蓝花瓶', 'vase'], ['机械怀表', 'watch'], ['签名版画', 'picture'],
    ] },
    { name: '稀有', key: 'rare', range: [290, 680], stock: [
      ['青花缠枝纹瓷瓶', 'vase'], ['限量纪念腕表', 'watch'], ['初版摄影集', 'book'], ['古董座钟', 'watch'], ['私人藏家油画', 'picture'],
    ] },
    { name: '传世', key: 'legend', range: [900, 2100], stock: [
      ['绝版馆藏名画', 'picture'], ['孤本雕版古籍', 'book'], ['有传承记录的官窑瓷', 'vase'], ['百年珐琅怀表', 'watch'], ['收藏级早期电影机', 'camera'],
    ] },
  ];

  const roll = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
  const pick = (rng, list) => list[roll(rng, 0, list.length - 1)];
  const lowestBid = (round) => round.leader ? round.price + round.venue.step : round.price;
  const tacticPrice = (round) => round.price + 3 * round.venue.step;
  const galleryWorth = (run) => run.museum.items.reduce((sum, item) => sum + item.value, 0);
  const prestigeWorth = (run) => run.cash + galleryWorth(run);
  const blackBanRounds = (run) => Math.max(0, (run.blackBanUntil ?? 0) - (run.museum.lastRound ?? 0));
  const consignmentLive = (run) => run.consignment?.phase === 'live';
  function unlocked(run, index) {
    const venue = venues[index];
    if (venue.black || venue.ocean) return (venue.black && run.blackUnlocked)
      || Math.max(run.peakPrestige ?? 0, prestigeWorth(run)) >= venue.gate;
    return run.peak >= venue.gate;
  }
  const canBook = (run, index) => unlocked(run, index) && (!venues[index].black || !blackBanRounds(run))
    && run.cash >= venues[index].starts[0] + (venues[index].fee ?? 0);
  const valueFor = (baseValue, condition) => Math.max(1, Math.round(baseValue * condition.percent / 100));
  const invested = (item) => item.cost + (item.repairCost ?? 0);

  function rollCondition(rng, shift = 0, damage = 1) {
    if (damage !== 1) {
      const draw = rng();
      const base = Math.max(0, .50 - shift);
      const affected = Math.min(1, base * damage);
      const ruined = Math.min(affected, Math.max(0, .24 - shift) * damage);
      const good = affected + (1 - affected) * ((Math.min(1, .87 - shift) - base) / (1 - base));
      return draw < ruined ? itemConditions.stained : draw < affected ? itemConditions.worn
        : draw < good ? itemConditions.good : itemConditions.perfect;
    }
    const ticket = rng() + shift;
    return ticket < .24 ? itemConditions.stained : ticket < .50 ? itemConditions.worn
      : ticket < .87 ? itemConditions.good : itemConditions.perfect;
  }

  function reappraise(key, scale, rng) {
    const { name, range } = grades.find((grade) => grade.key === key);
    return { grade: { key, name }, baseValue: Math.round(roll(rng, ...range) * scale) };
  }

  function createRun(id) {
    return { id, cash: STARTING_CASH, peak: STARTING_CASH, lotNumber: 1, wins: 0,
      peakWorth: STARTING_CASH, realized: 0, inventory: [], equipment: {}, repair: null, highestVenue: 0, blackUnlocked: false,
      museum: { items: [], earned: 0, lastRound: 0, day: 1 }, badges: [],
      peakPrestige: STARTING_CASH, peakRealized: 0, rivalry: { streak: 0, opponents: {} },
      entries: [{ lot: 0, label: '开局本金', amount: STARTING_CASH, balance: STARTING_CASH }] };
  }

  function hydrateRivalry(run) {
    const history = run.rivalry ??= { streak: 0, opponents: {} };
    history.opponents ??= {};
    return history;
  }

  function rivalHistory(run, actor) {
    return hydrateRivalry(run).opponents[actor] ??= { snatched: 0, intimidated: 0, heat: 0 };
  }

  function rivalWallet(run, actor) {
    const wallets = hydrateRivalry(run).wallets ??= {};
    return wallets[actor] ??= { bankroll: { shen: 58000, fang: 45000, xu: 72000 }[actor] ?? 45000,
      grudge: 0, trust: 0, attitude: 'focused' };
  }

  function rivalRelation(run, actor) {
    const history = run.rivalry?.opponents?.[actor];
    const wallet = run.rivalry?.wallets?.[actor];
    if (wallet?.grudge >= 2) return 'feud';
    if (wallet?.recoverUntil >= run.lotNumber && ['wary', 'short'].includes(wallet.attitude)) return 'wary';
    if (!history) return null;
    if (history.snatched >= 2 || history.heat >= 4) return 'feud';
    if (history.intimidated > 0) return 'wary';
    return history.snatched > 0 || history.heat > 0 ? 'recognizes' : null;
  }

  function rememberRound(run, round) {
    const history = hydrateRivalry(run);
    const won = round.leader === YOU;
    history.streak = won ? history.streak + 1 : 0;
    const exchanges = new Map();
    let previous = null;
    let snatched = null;
    for (const bid of round.events) {
      if (bid.type !== 'bid') continue;
      if (previous && (previous === YOU) !== (bid.actor === YOU)) {
        const actor = previous === YOU ? bid.actor : previous;
        exchanges.set(actor, (exchanges.get(actor) ?? 0) + 1);
      }
      if (bid.actor === YOU) snatched = bid.late ? previous : null;
      previous = bid.actor;
    }
    for (const [actor, exchangesWithPlayer] of exchanges) {
      if (exchangesWithPlayer >= 2) {
        const rival = rivalHistory(run, actor);
        rival.heat = Math.min(9, rival.heat + 1);
      }
    }
    if (won && snatched && snatched !== YOU) {
      rivalHistory(run, snatched).snatched += 1;
      return snatched;
    }
    return null;
  }

  const inventoryWorth = (run) => run.inventory.reduce((sum, item) => sum + item.value, 0);
  const pledgedWorth = (run) => Math.floor((run.pledges?.tickets ?? []).reduce((sum, ticket) => sum + ticket.item.value, 0) / 2);

  function trackWorth(run) {
    run.peakWorth = Math.max(run.peakWorth, prestigeWorth(run) + inventoryWorth(run) + pledgedWorth(run));
    run.peakPrestige = Math.max(run.peakPrestige, prestigeWorth(run));
    run.blackUnlocked ||= run.peakPrestige >= venues[BLACK_MARKET].gate;
  }

  function createRound(run, index, rng = Math.random, plan) {
    if (!plan && !canBook(run, index)) throw new Error('当前资金无法进入这个场地。');
    const venue = venues[index];
    const number = plan?.number ?? run.lotNumber;
    const market = seasons.at(run, number);
    const source = plan?.source;
    const condition = pick(rng, conditions);
    const cargo = venue.ocean ? marine.load(rng) : null;
    const items = cargo ? cargo.items.map(({ quality, ...item }) => ({ ...item, grade: grades.find(({ key }) => key === quality) })) : [];
    const scale = venue.ocean ? 24 : venue.scale * condition.factor;
    const itemCount = cargo ? 0 : roll(rng, 3, 5);
    for (let i = 0; i < itemCount; i += 1) {
      if (venue.black && rng() < .65) {
        const [name, icon, key] = pick(rng, blackStock.filter(([name]) => !items.some((item) => item.name === name)));
        const grade = grades.find((grade) => grade.key === key);
        items.push({ name, icon, grade, premium: true, baseValue: roll(rng, 20_000, 38_461), scale });
        continue;
      }
      let ticket = rng() * 100;
      const grade = grades.find((_, n) => (ticket -= venue.weights[n]) < 0) ?? grades.at(-1);
      const available = grade.stock.filter(([name]) => !items.some((item) => item.name === name));
      const fitting = source?.icons && available.filter(([, icon]) => source.icons.includes(icon));
      const [name, icon] = pick(rng, fitting?.length && rng() < .72 ? fitting : available);
      const base = roll(rng, ...grade.range);
      items.push({ name, icon, grade, baseValue: Math.round(base * venue.scale * condition.factor), scale });
    }
    const category = categories[pick(rng, items).icon];
    const price = plan?.price ?? pick(rng, venue.starts.filter((start) => start + (venue.fee ?? 0) <= run.cash));
    const estimate = venue.appraisal * condition.factor * category.signal;
    let scopeTarget = null;
    if (venue.black && rng() < .20) {
      const slot = roll(rng, 0, items.length - 1);
      items[slot] = { name: '封存违禁品', icon: 'lock', grade: { name: '违禁', key: 'contraband' }, baseValue: 0, contraband: true };
      if (rng() < .60) scopeTarget = slot;
    }
    const ai = rivals.map((rival) => ({
      ...rival, ceiling: Math.round(estimate * rival.factor * (0.74 + rng() * 0.60) * (market.bidderBudget ?? 1)), nextAt: 0, passed: false,
    }));
    for (const rival of ai) {
      const record = rivalWallet(run, rival.id);
      const recovering = record.recoverUntil >= number;
      const debtPressure = recovering ? (record.attitude === 'heated' ? .94 : .70) : 1;
      rival.attitude = recovering ? record.attitude : 'focused';
      rival.grudge = record.grudge;
      rival.trust = record.trust;
      rival.ceiling = Math.max(0, Math.min(record.bankroll - (venue.fee ?? 0), Math.round(rival.ceiling * debtPressure)));
    }
    const appraised = items.map(({ conditionShift, ...item }) => {
      if (item.contraband) return { ...item, value: 0 };
      const damage = index === 1 || venue.ocean ? market.damage : undefined;
      const condition = rollCondition(rng, (conditionShift ?? 0) + (source?.shift ?? 0), damage);
      return { ...item, condition, value: valueFor(item.baseValue, condition) };
    });
    if (cargo && appraised.every((item) => item.condition === appraised[0].condition)) {
      const item = appraised.at(-1);
      const alternate = { stained: 'worn', worn: 'stained', good: 'perfect', perfect: 'good' };
      item.condition = itemConditions[alternate[item.condition.key]];
      item.value = valueFor(item.baseValue, item.condition);
    }
    return {
      phase: 'ready', index, venue, number, condition, clue: cargo ? '两座封膜托盘，内容待报关清单核对' : category.clue,
      ...(cargo ? { cargo: { route: cargo.route, pallets: cargo.pallets } } : {}),
      ...(source ? { archiveTitle: source.title ?? source.name } : {}),
      scopeTarget,
      revealed: new Set(), surveys: {}, price, startPrice: price, leader: null, folded: false,
      ai, items: appraised,
      events: [{ type: 'host', amount: price, time: 0 }],
    };
  }

  function start(round, now, rng = Math.random) {
    if (round.phase !== 'ready') return false;
    round.phase = 'live';
    round.startedAt = now;
    round.deadline = now + DURATION;
    round.nextBidAt = now;
    round.ai.forEach((rival) => { rival.nextAt = now + rival.delay + roll(rng, 0, 1000); });
    round.events.push({ type: 'start', time: 0 });
    return true;
  }

  function enter(run, round, now, rng = Math.random) {
    const fee = round.venue.fee ?? 0;
    if (!canBook(run, round.index) || consignmentLive(run) || round.startPrice + fee > run.cash || !start(round, now, rng)) return false;
    if (fee) post(run, { lot: round.number, venue: round.venue.name }, '黑市门票', -fee, -fee);
    const recent = run.rivalry?.recentSnipe;
    if (recent?.count >= 2 && round.number - recent.round <= 3) {
      for (const rival of round.ai) rival.nextAt = Math.max(now, rival.nextAt - 800);
      round.alertTable = true;
    }
    for (const relation of ['feud', 'wary', 'recognizes']) {
      for (const rival of round.ai) {
        if (rivalRelation(run, rival.id) === relation) {
          round.events.push({ type: 'rival-intro', actor: rival.id, cue: relation, time: 0 });
        }
      }
    }
    return true;
  }

  function placeBid(round, actor, amount, now, cue) {
    const previousDeadline = round.deadline;
    round.price = amount;
    round.leader = actor;
    round.nextBidAt = now + 1350;
    round.deadline = Math.max(round.deadline, Math.min(now + SOFT_CLOSE, round.startedAt + DURATION + MAX_EXTENSION));
    const event = { type: 'bid', actor, amount, time: now - round.startedAt };
    if (cue) event.cue = cue;
    if (previousDeadline - now <= SOFT_CLOSE) event.late = true;
    if (round.deadline > previousDeadline) {
      event.extension = { added: round.deadline - previousDeadline, remaining: round.deadline - now };
    }
    round.events.push(event);
    return event;
  }

  function playerBid(run, round, extra, now) {
    const amount = lowestBid(round) + (extra ? round.venue.step : 0);
    if (!canBid(run, round, amount, now)) return false;
    placeBid(round, YOU, amount, now);
    return true;
  }

  function canBid(run, round, amount, now) {
    return round.phase === 'live' && now < round.deadline && round.leader !== YOU && !round.folded && amount <= run.cash;
  }

  function bait(run, round, now) {
    const amount = lowestBid(round) + round.venue.step;
    if (round.bait || !canBid(run, round, amount, now)) return false;
    const bid = placeBid(round, YOU, amount, now, 'bait');
    const target = round.ai.find((rival) => rival.id === 'fang' && !rival.passed);
    if (target && (target.grudge ?? 0) < 2) target.nextAt = Math.min(target.nextAt, now + 1450);
    round.bait = { time: bid.time, amount, target: target?.id };
    return true;
  }

  function drop(run, round, now, rng = Math.random) {
    if (!round.bait || round.bait.dropped || round.phase !== 'live' || round.folded || now >= round.deadline) return false;
    round.bait.dropped = true;
    if (round.leader === YOU) {
      const rival = round.ai.find(({ id, passed }) => id === round.bait.target && !passed);
      const amount = lowestBid(round);
      if (rival && rival.ceiling >= amount) {
        const suspicion = Math.max(0, (rival.grudge ?? 0) - (rival.trust ?? 0));
        if (rng() < Math.max(.12, .88 - suspicion * .19)) placeBid(round, rival.id, amount, now, 'took-bait');
        else {
          rival.passed = true;
          round.events.push({ type: 'reaction', actor: rival.id, cue: 'read-bait', time: now - round.startedAt });
        }
      }
      round.bait.backfire = round.leader === YOU;
    }
    round.folded = true;
    round.events.push({ type: 'fold', actor: YOU, cue: round.bait.backfire ? 'bait-backfire' : 'drop', time: now - round.startedAt });
    return true;
  }

  function snipe(run, round, now) {
    const amount = lowestBid(round);
    if (round.sniped || round.deadline - now > 2000 || !canBid(run, round, amount, now)) return false;
    const bid = placeBid(round, YOU, amount, now, 'player-snipe');
    round.sniped = true;
    const history = hydrateRivalry(run);
    const recent = history.recentSnipe;
    history.recentSnipe = { count: recent && round.number - recent.round <= 3 ? recent.count + 1 : 1, round: round.number };
    for (const rival of round.ai) {
      if (rival.passed) continue;
      if ((rival.id === 'xu' && !round.alertTable) || rival.ceiling < lowestBid(round)) {
        rival.passed = true;
        round.events.push({ type: 'reaction', actor: rival.id, cue: 'sniped-out', time: bid.time });
      } else if (round.alertTable) rival.nextAt = Math.min(rival.nextAt, round.nextBidAt);
    }
    return true;
  }

  function rivalGaze(round, rival) {
    if (round.phase !== 'ready' || !round.items.length) return null;
    const order = ['shen', 'fang', 'xu'].indexOf(rival.id);
    const lane = round.cargo?.pallets[order === 2 ? 1 : 0]?.slots;
    const pool = lane ?? round.items.map((_, index) => index);
    const marked = pool.map((index, offset) => {
      const item = round.items[index];
      const drift = (round.number * 13 + offset * 17 + order * 23) % 11;
      const preference = order === 0 ? Number(!item.condition?.damaged) * 8 + Number(['vase', 'watch'].includes(item.icon)) * 4
        : order === 1 ? Number(['camera', 'radio', 'watch'].includes(item.icon)) * 10
          : Number(['book', 'picture', 'box'].includes(item.icon)) * 6 + (pool.length - offset);
      return { index, score: drift + preference };
    });
    return marked.reduce((best, entry) => entry.score > best.score ? entry : best).index;
  }

  function tacticalBid(run, round, now, rng = Math.random) {
    const amount = tacticPrice(round);
    if (!canBid(run, round, amount, now)) return false;
    const bid = placeBid(round, YOU, amount, now);
    const prestige = Math.min(.17, round.index * .024 + (run.rivalry?.streak ?? 0) * .018 + (run.museum?.items.length ?? 0) * .008);
    const success = rng() < .75 + prestige;
    const shen = round.ai.find((rival) => rival.id === 'shen');
    const fang = round.ai.find((rival) => rival.id === 'fang');
    const shenPassed = success && !shen.passed;
    const fangSlowed = success && !fang.passed;
    bid.tactic = { success, shenPassed, fangSlowed };
    if (shenPassed) {
      shen.passed = true;
      rivalHistory(run, shen.id).intimidated += 1;
      round.events.push({ type: 'reaction', actor: shen.id, cue: 'intimidated', time: bid.time });
    }
    if (fangSlowed) {
      fang.nextAt = Math.max(fang.nextAt, now + 4200 + Math.round(5000 * prestige));
      rivalHistory(run, fang.id).intimidated += 1;
      round.events.push({ type: 'reaction', actor: fang.id, cue: 'slowed', time: bid.time });
    }
    return true;
  }

  function fold(round, now) {
    if (round.phase !== 'live' || now >= round.deadline || round.leader === YOU || round.folded) return false;
    round.folded = true;
    round.events.push({ type: 'fold', actor: YOU, time: now - round.startedAt });
    return true;
  }

  function post(run, source, label, amount, profit = null) {
    run.cash += amount;
    run.peak = Math.max(run.peak, run.cash);
    if (profit !== null) run.realized += profit;
    run.peakRealized = Math.max(run.peakRealized, run.realized);
    trackWorth(run);
    run.entries.push({ ...source, label, amount, balance: run.cash, profit });
  }

  function settleRival(run, round) {
    if (!round.leader || round.leader === YOU) return;
    const record = rivalWallet(run, round.leader);
    const seized = round.items.some((item) => item.contraband);
    const fine = seized ? Math.ceil(round.price * .30) : 0;
    const recovery = Math.round(round.items.reduce((sum, item) => sum + (item.value || 0), 0) * .70);
    const delta = recovery - round.price - (round.venue.fee ?? 0) - fine;
    record.bankroll = Math.max(0, record.bankroll + delta);
    const trapped = Boolean(round.bait?.dropped && delta < 0);
    record.grudge = Math.min(9, record.grudge + (trapped ? 2 : 0));
    record.trust = Math.max(-4, Math.min(4, record.trust + (round.bait?.dropped ? -1 : delta >= 0 ? 1 : 0)));
    record.attitude = delta >= 0 ? 'focused' : record.bankroll < round.price * 2 ? 'short'
      : round.leader === 'fang' && !trapped && !seized ? 'heated' : 'wary';
    record.recoverUntil = round.number + (delta < 0 ? 3 : 0);
    round.opponentOutcome = { delta, fine, seized, trapped, attitude: record.attitude };
  }

  function close(run, round) {
    if (round.phase !== 'live') return;
    const snatched = rememberRound(run, round);
    round.events.push({ type: 'close', actor: round.leader, amount: round.leader ? round.price : 0,
      time: round.deadline - round.startedAt, ...(snatched ? { snatched } : {}) });
    if (round.leader === YOU) {
      round.phase = 'reveal';
      prepareCache(round);
      run.wins += 1;
      post(run, { lot: round.number, venue: round.venue.name }, '拍品成交', -round.price);
    } else {
      settleRival(run, round);
      round.phase = 'done';
    }
  }

  function advance(run, round, now, rng = Math.random) {
    if (round.phase !== 'live') return false;
    if (now >= round.deadline) {
      close(run, round);
      return true;
    }
    if (now < round.nextBidAt) return false;
    const minimum = lowestBid(round);
    let changed = false;
    for (const rival of round.ai) {
      if (rival.passed || round.leader === rival.id) continue;
      if (rival.ceiling < minimum) {
        rival.passed = true;
        round.events.push({ type: 'pass', actor: rival.id, cue: 'price-pass', time: now - round.startedAt });
        changed = true;
        continue;
      }
      if (now < rival.nextAt || (rival.id === 'xu' && round.deadline - now > 4600)) continue;
      const tempted = round.leader === YOU && round.bait?.target === rival.id && (rival.grudge ?? 0) < 2;
      const aggressive = rival.pace === 2 && rng() < (tempted || rival.attitude === 'heated' ? .72 : rival.attitude === 'wary' ? .30 : .47);
      const jump = minimum + round.venue.step;
      const jumped = aggressive && jump <= rival.ceiling;
      const cue = jumped ? 'aggressive' : rival.id === 'xu' ? 'snipe' : rival.id === 'shen' ? 'steady' : 'raise';
      placeBid(round, rival.id, jumped ? jump : minimum, now, cue);
      rival.nextAt = now + roll(rng, 2100, 3800);
      return true;
    }
    return changed;
  }

  function rivalMood(round, rival, now) {
    if (round.phase !== 'live') return rival.passed ? 'passed' : 'calm';
    const last = round.events.findLast(({ actor }) => actor === rival.id);
    const recent = last && now - round.startedAt - last.time < 2200;
    if (recent && last.type === 'reaction') return 'shaken';
    if (rival.passed) return 'passed';
    if (recent && last.type === 'rival-intro' && last.cue === 'wary') return 'hesitating';
    if (last?.cue === 'slowed' && now < rival.nextAt) return 'hesitating';
    const price = round.leader === rival.id ? round.price : lowestBid(round);
    const remaining = 1 - price / Math.max(1, rival.ceiling);
    if (remaining < (rival.id === 'shen' ? .20 : .14)) return 'hesitating';
    if (rival.id === 'xu' && round.deadline - now > SOFT_CLOSE) return 'lurking';
    return recent && ['aggressive', 'raise', 'snipe', 'feud'].includes(last.cue) ? 'bluffing' : 'calm';
  }

  function skip(run, round, now, rng = Math.random) {
    if (!round.folded || round.phase !== 'live') return;
    for (let time = now; round.phase === 'live'; time += 125) advance(run, round, time, rng);
  }

  function itemCost(round, index) {
    return Math.floor(round.price / round.items.length) + Number(index < round.price % round.items.length);
  }

  function prepareCache(round) {
    const source = round.archiveTitle ?? '';
    const chance = 18 + round.index * 8 + (/冷链|巡展/.test(source) ? 24 : 0);
    const legal = round.items.map((item, index) => ({ item, index })).filter(({ item }) => !item.contraband);
    if (round.cache || !legal.length || (round.number * 37 + round.startPrice) % 100 >= chance) return;
    const { index } = legal.reduce((best, entry) => entry.item.value < best.item.value ? entry : best);
    const year = 1960 + (round.startPrice + round.number * 11) % 39;
    round.cache = { index, year, code: (year % 100) * 10 + round.number % 10, state: 'buried', force: 0 };
  }

  function exposeCache(round, index) {
    if (round.cache?.index !== index || round.cache.state !== 'buried' || round.revealed.has(index)) return false;
    round.cache.state = 'locked';
    return true;
  }

  function unlockCache(round, choice, value, rng = Math.random) {
    const cache = round.cache;
    if (round.phase !== 'reveal' || cache?.state !== 'locked') return false;
    if (choice === 'dial') {
      if (typeof value !== 'string' || !/^\d{3}$/.test(value)) return false;
      if (Number(value) !== cache.code) {
        cache.attempts = (cache.attempts ?? 0) + 1;
        return 'incorrect';
      }
    } else if (choice === 'pry') {
      cache.force += value === 'hard' ? 3 : 1;
      if (value === 'hard') cache.damaged = true;
      if (cache.force < 3) return 'progress';
    } else return false;
    const item = round.items[cache.index];
    const key = round.index >= 3 && rng() < .24 ? 'legend' : 'rare';
    const find = reappraise(key, item.scale ?? Math.max(1, round.index), rng);
    const condition = itemConditions[cache.damaged ? 'stained' : 'perfect'];
    const { stock } = grades.find((grade) => grade.key === key);
    const [name, icon] = pick(rng, stock);
    Object.assign(item, find, { name, icon, condition, value: valueFor(find.baseValue, condition) });
    cache.state = 'open';
    return 'open';
  }

  function flagRedSeal(round, index, now) {
    if (round.phase !== 'reveal' || round.leader !== YOU || round.revealed.has(index)
        || !round.items[index]?.contraband || round.redSeal) return false;
    round.redSeal = { index, until: now + 15000, state: 'pending' };
    return true;
  }

  function resolveRedSeal(run, round, choice, now, rng = Math.random) {
    const seal = round.redSeal;
    if (round.phase !== 'reveal' || seal?.state !== 'pending' || !['shroud', 'risk'].includes(choice)) return false;
    const source = { lot: round.number, venue: round.venue.name };
    if (choice === 'shroud' || now >= seal.until) seal.state = 'shrouded';
    else if (rng() < .72) {
      seal.state = 'intercepted';
      const ids = new Set(round.items.map((_, index) => `${round.number}-${index + 1}`));
      run.inventory = run.inventory.filter(({ id }) => !ids.has(id));
      run.museum.items = run.museum.items.filter(({ id }) => !ids.has(id));
      if (ids.has(run.museum.crown?.id)) delete run.museum.crown;
      if (ids.has(run.repair?.itemId)) run.repair = null;
      run.blackBanUntil = Math.max(run.blackBanUntil ?? 0, round.number + 3);
    } else {
      seal.state = 'escaped';
      seal.payout = Math.round(round.price * 2.25);
      post(run, source, '暗场冒险回款', seal.payout, seal.payout - itemCost(round, seal.index));
    }
    return reveal(run, round, seal.index);
  }

  function reveal(run, round, index) {
    if (round.phase !== 'reveal' || !Number.isInteger(index) || !round.items[index] || round.revealed.has(index)) return false;
    if ((round.cache?.index === index && round.cache.state === 'locked')
        || (round.redSeal?.index === index && round.redSeal.state === 'pending')) return false;
    const item = round.items[index];
    round.revealed.add(index);
    const source = { lot: round.number, venue: round.venue.name };
    if (item.contraband) {
      const state = round.redSeal?.state;
      const fine = Math.ceil(round.price * (state === 'shrouded' ? .12 : state === 'intercepted' ? .48 : state === 'escaped' ? 0 : .30));
      round.seizure = { fine, ...(state ? { state } : {}) };
      if (fine) post(run, source, '海关查封罚款', -fine, -fine);
      if (state === 'intercepted') round.items.forEach((_, index) => round.revealed.add(index));
    } else run.inventory.push({
      id: `${round.number}-${index + 1}`, name: item.name, icon: item.icon, condition: item.condition,
      grade: { key: item.grade.key, name: item.grade.name },
      cost: itemCost(round, index), repairCost: 0, baseValue: item.baseValue, scale: item.scale,
      value: item.value, ...source, listing: null,
      ...(round.cargo ? { pallet: item.pallet, route: round.cargo.route } : {}),
    });
    trackWorth(run);
    if (round.revealed.size === round.items.length) {
      round.intake = round.redSeal?.state === 'intercepted' ? { count: 0, market: 0 }
        : { count: round.items.length - Number(Boolean(round.seizure)), market: round.items.reduce((sum, item) => sum + item.value, 0) };
      round.phase = 'done';
    }
    return true;
  }

  return { STARTING_CASH, DURATION, SOFT_CLOSE, YOU, BLACK_MARKET, OCEAN_PORT, blackBanRounds, consignmentLive, venues, rivals,
    createRun, createRound, hydrateRivalry, rivalRelation, rivalMood, rivalGaze, unlocked, canBook, lowestBid,
    start, enter, playerBid, bait, drop, snipe, tacticPrice, tacticalBid, fold, advance, skip, itemCost, reveal, inventoryWorth,
    galleryWorth, prestigeWorth, pledgedWorth, post, trackWorth, prepareCache, exposeCache, unlockCache, flagRedSeal, resolveRedSeal,
    itemConditions, valueFor, invested, reappraise };
})(typeof module !== 'undefined' && module.exports ? require('./marine-cargo.js') : MarineCargo,
  typeof module !== 'undefined' && module.exports ? require('./market-seasons.js') : MarketSeasons);

if (typeof module !== 'undefined' && module.exports) module.exports = Auction;
