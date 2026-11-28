'use strict';

const PawnLoans = ((auction) => {
  const TERM = 3;
  const REPUTATION_TERM = 3;
  const SCRAP_OFFER = 3;
  const CREDIT = [
    { name: '周女士', rank: 'A', mark: '周', redeem: 85, maxPatience: 3 },
    { name: '梁先生', rank: 'B', mark: '梁', redeem: 70, maxPatience: 3 },
    { name: '陈先生', rank: 'C', mark: '陈', redeem: 55, maxPatience: 2 },
  ];
  const relics = [
    { chapter: '怀表', name: '家传珐琅怀表', icon: 'watch', grade: 'rare', range: [580, 1380], area: '后盖刻字',
      clue: ['刻线沿弧面深浅不一，槽底的棕褐色延续到字口。', '笔画底部的平行细槽等距排列，槽底显银白色，字口以外呈棕褐色。'],
      guide: ['手刻随弧面和用力深浅变化。刻字若与表壳一同老化，槽底和字口的氧化色常能接上。',
        '柜上常见给旧壳添新款的做法。后刻可能切开旧色露出亮金属，走刀重复时还会留下等距的细纹。'] },
    { chapter: '瓷器', name: '祖传青花小瓶', icon: 'vase', grade: 'rare', range: [520, 1160], area: '圈足内侧',
      clue: ['足尖磨去一薄层釉，细砂附在凹处，邻近凸处露出米白胎土。', '一层棕色薄膜从凹处跨到凸处，膜边止于一条笔直的界线。'],
      guide: ['翻看圈足。凸处先磨，凹处易藏细砂，露胎的边缘往往参差。釉、胎与积尘各有质地。',
        '仿旧常在足底补涂颜色。若同一薄膜跨过不同高低处，可再找膜边，看是否像刷涂或遮挡留下的齐口。'] },
    { chapter: '手抄册', name: '传家孤本手抄册', icon: 'book', grade: 'legend', range: [1250, 2850], area: '页角墨迹',
      clue: ['横画末端的墨沿两束纸纤维洇开，同页各字边缘的渗墨宽窄不一。', '同一笔画的边缘由间距一致的小圆点组成，翻页后墨点沿同一方向排列。'],
      guide: ['用斜光看收笔。毛笔墨会顺着纸纤维扩散，湿笔和干笔的渗墨宽度有别。',
        '翻两页比较字边。印制图样可能拆成规则的小点，点距和排列方向在不同字、不同页上往往保持一致。'] },
    { chapter: '油画', name: '名家签章油画', icon: 'picture', grade: 'legend', range: [1450, 3100], area: '签名与画布',
      clue: ['签名的凸起笔脊随经纬线起伏，细裂纹穿过签名字边与底色。', '签名在透明层表面形成薄膜，底色上的细裂纹在签名下方连续可见。'],
      guide: ['沿着裂纹从底色看到签名。一起老化的笔脊会随织纹起伏，裂纹可能横跨两处。',
        '留意落款的层次。若签名浮在透明罩层上，而旧裂纹完整地从下方穿过，落款可能晚于原画。'] },
    { chapter: '座钟', name: '祖传鎏金座钟', icon: 'watch', grade: 'rare', range: [620, 1600], area: '钟座转角',
      clue: ['转角的金色逐渐变薄，露出红棕底色，细小磨痕横跨两处色泽。', '转角的亮层成片翘起，断面有一圈清楚的白灰色边，底面泛蓝灰。'],
      guide: ['抓住转角和凸棱看磨耗。金色逐渐变薄、磨痕跨过色差，常能看出表层与铜胎长期一起受磨。',
        '翻镀的亮层有时会翘成薄片，断口露出一圈颜色截然不同的中间层。比较边缘和底面的金属色泽。'] },
  ];
  const handbook = relics.map(({ chapter, name, icon, area, guide }) => ({ chapter, name, icon, area, guide }));
  const isBorrower = (name) => CREDIT.some((customer) => customer.name === name);
  const roll = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

  function state(run, completed = 0) {
    run.pledges ??= { completed, nextTicket: 1, tickets: [], log: [] };
    run.pledges.reputationUntil ??= 0;
    return run.pledges;
  }

  function reputationRounds(run) {
    const { reputationUntil = 0, completed = 0 } = run.pledges ?? {};
    return Math.max(0, reputationUntil - completed);
  }

  function accuse(run, offer) {
    if (offer.loan.fake) return 'exposed';
    const pledges = state(run);
    pledges.reputationUntil = pledges.completed + REPUTATION_TERM;
    return 'insulted';
  }

  function propose(id, rng, market = {}) {
    const creditIndex = roll(rng, 0, CREDIT.length - 1);
    const relic = relics[roll(rng, 0, relics.length - 1)];
    const value = roll(rng, ...relic.range);
    const principal = Math.round(value * roll(rng, ...(market.ltv ?? [40, 60])) / 100);
    const rate = roll(rng, 20, 35) + (market.rateBonus ?? 0);
    const fake = rng() < .12;
    const borrower = CREDIT[creditIndex];
    const grade = { key: relic.grade, name: relic.grade === 'legend' ? '传世' : '稀有' };
    const item = { name: relic.name, icon: relic.icon, grade, condition: auction.itemConditions.good,
      baseValue: value, value, scale: 1 };
    return { id, kind: 'pledge', customer: borrower, creditIndex, amount: principal, lines: [],
      maxPatience: borrower.maxPatience, patience: borrower.maxPatience,
      state: 'open', loan: { item, rate, interest: Math.round(principal * rate / 100),
        fake, salvage: fake ? roll(rng, 4, 25) : 0, area: relic.area, clue: relic.clue[Number(fake)],
        redeems: !fake && rng() < borrower.redeem / 100 } };
  }

  function restore(offer) {
    const item = offer.loan?.item;
    const customer = CREDIT[offer.creditIndex];
    if (!customer || !item || typeof item.name !== 'string' || !item.grade || !item.condition
      || !Number.isSafeInteger(offer.amount) || offer.amount <= 0 || !Number.isFinite(item.value)
      || !Number.isFinite(offer.loan.interest) || !Number.isFinite(offer.loan.rate)
      || typeof offer.loan.fake !== 'boolean' || typeof offer.loan.redeems !== 'boolean') return null;
    const { maxPatience } = customer;
    const { patience = offer.state === 'walked' ? 0 : maxPatience } = offer;
    if ((offer.maxPatience !== undefined && offer.maxPatience !== maxPatience)
      || !Number.isInteger(patience) || patience < 0 || patience > maxPatience
      || (offer.state === 'walked' ? patience !== 0 : patience === 0)) return null;
    const relic = relics.find(({ name }) => name === item.name);
    const loan = relic ? { ...offer.loan, area: relic.area, clue: relic.clue[Number(offer.loan.fake)] } : offer.loan;
    const restored = { ...offer, loan, customer, maxPatience, patience };
    restored.blindSectors = Array.isArray(offer.blindSectors)
      ? [...new Set(offer.blindSectors.filter((sector) => Number.isInteger(sector) && sector >= 0 && sector <= 10))].slice(0, 3) : [];
    delete restored.expiresAt;
    return restored;
  }

  function optics(offer) {
    const family = relics.findIndex(({ name }) => name === offer.loan.item.name);
    const index = Math.max(0, family);
    const part = ['铭刻凹槽', '圈足露胎', '纸面墨迹', '落款边缘', '镀层断面'][index];
    const alternatives = [['表盖接缝', '弧面磨痕'], ['胎面缩釉', '外缘旧磕'], ['页角纤维', '书页折口'],
      ['画布织纹', '底色龟裂'], ['棱边磨耗', '钟座接缝']][index];
    return { family: index, part, alternatives, target: [66, 33, 68, 70, 33][index] };
  }

  function scan(offer, x, grazing) {
    if (offer.state !== 'open' || !offer.inspected || !Number.isFinite(x) || x < 0 || x > 100) return null;
    const { target, family } = optics(offer);
    const sensitive = family !== 2;
    if (Math.abs(x - target) <= 12) {
      if (!sensitive || grazing) offer.examined = true;
      return { detail: Boolean(offer.examined), walked: false };
    }
    const sector = Math.floor(x / 10);
    const swept = offer.blindSectors ??= [];
    if (!swept.includes(sector)) swept.push(sector);
    if (swept.length >= 4 && !offer.examined) {
      offer.blindSectors = [];
      offer.patience -= 1;
    }
    return { detail: false, walked: offer.patience === 0 };
  }

  function cite(run, offer, part) {
    if (!offer.examined || !['detail', 'left', 'right'].includes(part)) return null;
    if (!offer.loan.fake) return accuse(run, offer);
    if (part !== 'detail') return 'uncorroborated';
    const item = scrap(offer.loan);
    item.name += ' · 验货抵偿';
    intoInventory(run, item, `inspection-${offer.id}`, 0, '掌眼抵偿');
    auction.post(run, { lot: 0, venue: '典当行' }, '当面举证 · 废料抵偿', 0);
    return 'proved';
  }

  const buyoutQuote = (offer) => Math.ceil(offer.amount * (offer.customer.rank === 'A' ? 1.45 : offer.customer.rank === 'B' ? 1.26 : 1.1));

  function buyout(run, offer, reserved = 0) {
    const cost = buyoutQuote(offer);
    if (!offer.examined || offer.loan.fake || cost > run.cash - reserved) return null;
    const item = offer.loan.item;
    intoInventory(run, item, `buyout-${offer.id}`, cost, '典当柜台买断');
    auction.post(run, { lot: 0, venue: '典当行' }, `急售买断 · ${item.name}`, -cost);
    return 'bought';
  }

  function record(pledges, message) {
    pledges.log.unshift(message);
    pledges.log.length = Math.min(12, pledges.log.length);
  }

  function scrap(offer) {
    return { name: `赝品 · ${offer.item.name}`, icon: offer.item.icon, grade: { key: 'scrap', name: '废旧' },
      baseValue: offer.salvage, value: offer.salvage, scale: 1, condition: auction.itemConditions.good,
      counterfeit: true, declaredValue: offer.item.value };
  }

  function intoInventory(run, item, id, cost, venue, originPrincipal) {
    run.inventory.push({ ...item, id, cost, lot: 0, repairCost: 0, venue, listing: null,
      ...(originPrincipal !== undefined ? { pledgeOrigin: '绝当物', originPrincipal } : {}) });
  }

  function issue(run, offer, reserved = 0) {
    if (offer.amount > run.cash - reserved) return null;
    const pledges = state(run);
    const { item, fake, salvage, redeems, interest, rate } = offer.loan;
    const ticket = { id: pledges.nextTicket++, item, customer: offer.customer.name, rank: offer.customer.rank,
      principal: offer.amount, interest, rate, due: pledges.completed + TERM, fake, salvage, redeems };
    pledges.tickets.push(ticket);
    auction.post(run, { lot: 0, venue: '典当保险库' }, `活当放款 · ${item.name}`, -ticket.principal);
    return ticket;
  }

  function buyScrap(run, offer, reserved = 0) {
    if (SCRAP_OFFER > run.cash - reserved) return null;
    if (!offer.loan.fake) return 'salvage-refused';
    const item = scrap(offer.loan);
    intoInventory(run, item, `salvage-${offer.id}`, SCRAP_OFFER, '废料买断');
    auction.post(run, { lot: 0, venue: '典当行' }, `废料买断 · ${item.name}`, -SCRAP_OFFER);
    return 'salvaged';
  }

  function settleRound(run, round) {
    const pledges = state(run);
    if (round.phase !== 'done' || round.number <= pledges.completed) return null;
    pledges.completed = round.number;
    const due = pledges.tickets.filter((ticket) => ticket.due <= pledges.completed);
    if (!due.length) return null;
    pledges.tickets = pledges.tickets.filter((ticket) => ticket.due > pledges.completed);
    const result = { redeemed: 0, forfeited: 0, fakes: 0, interest: 0, losses: 0 };
    for (const ticket of due) {
      const { id, item, principal, interest } = ticket;
      const source = { lot: 0, venue: '典当保险库' };
      const archived = { id, name: item.name, principal, interest, due: ticket.due, settledAt: round.number,
        customer: ticket.customer, rank: ticket.rank };
      if (ticket.redeems && !ticket.fake) {
        auction.post(run, source, `赎当本息 · ${item.name}`, principal + interest, interest);
        record(pledges, { ...archived, state: 'redeemed' });
        result.redeemed++;
        result.interest += interest;
      } else {
        const acquired = ticket.fake ? scrap(ticket) : item;
        intoInventory(run, acquired, `pledge-${id}`, ticket.fake ? 0 : principal, '绝当入库', principal);
        auction.post(run, source, `${ticket.fake ? '假当坏账' : '绝当入库'} · ${acquired.name}`, 0, ticket.fake ? -principal : null);
        record(pledges, { ...archived, state: ticket.fake ? 'fake' : 'forfeited' });
        result.forfeited++;
        if (ticket.fake) { result.fakes++; result.losses += principal; }
      }
    }
    return result;
  }

  return { TERM, SCRAP_OFFER, handbook, isBorrower, state, reputationRounds, accuse, propose, restore, issue, buyScrap, settleRound,
    optics, scan, cite, buyout, buyoutQuote };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction);

if (typeof module !== 'undefined' && module.exports) module.exports = PawnLoans;
