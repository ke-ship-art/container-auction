'use strict';

const AuctionCatalog = ((auction, seasons) => {
  const archives = [
    { title: '破产外贸商冷链柜', rumor: '报废冷机底下，可能还码着欧洲来的精密光学器件。', icons: ['camera', 'radio'], shift: .03 },
    { title: '沿海罚没扣押仓', rumor: '封条完整，搬运单上却盖着积水复检章。', shift: -.15 },
    { title: '退租艺术家的地下画室', rumor: '清场人说画框挨着旧书箱，比生活杂货多。', icons: ['picture', 'book', 'vase'], shift: -.04 },
    { title: '撤场古董巡展库', rumor: '卸货工记得软垫隔板，可能有腕表和工艺器物。', icons: ['watch', 'vase', 'picture'], shift: .10 },
    { title: '城郊音像行的清仓货', rumor: '店主没来领走仓单，据说电子设备和旧唱片一块堆放。', icons: ['radio', 'camera', 'book'], shift: -.07 },
  ];
  const oceanArchives = [
    { title: '恒温仓直转封膜柜', rumor: '交接簿只签了两次，听说没在露天货场久等。', shift: .09 },
    { title: '高湿港区换船柜', rumor: '码头队换过封膜，托脚曾贴过冷凝复检签。', shift: -.11 },
    { title: '尾班驳船原托柜', rumor: '整托封签没换过，但卸船时一半托盘在日晒区。', shift: -.02 },
    { title: '远洋货损保险退运柜', rumor: '理赔人只复检过外包装，内侧有防撞托垫的记录。', shift: .02 },
  ];
  const legacySource = { title: '本轮留置档案', rumor: '本轮货柜沿用原有封签，现场线索可供核对。' };

  const worldSeed = (run) => run.marketCalendar?.seed ?? seasons.hash(run.id);
  const ref = (index, number) => `${index}/${number}`;

  function session(run, number = run.lotNumber) {
    const cycle = Math.floor((number - 1) / 7);
    const first = cycle * 7 + 1;
    const boundary = first + 3 + (seasons.hash(`${worldSeed(run)}/session/${cycle}`) & 1);
    return number < boundary ? { first, last: boundary - 1 } : { first: boundary, last: first + 6 };
  }

  function memory(run) {
    const { first } = session(run);
    if (run.catalog?.first !== first) run.catalog = { first, intelligence: {}, surveys: {} };
    return run.catalog;
  }

  function remember(run, round) {
    const book = memory(run);
    if (round.phase !== 'ready') return;
    const id = ref(round.index, round.number);
    if (!round.catalogId) book.legacy = { ...round, revealed: [] };
    if (Object.keys(round.surveys).length) book.surveys[id] = { ...round.surveys };
    if (round.surveyMeta) (book.surveyMeta ??= {})[id] = { ...round.surveyMeta };
  }

  function plan(run, index, number) {
    const id = ref(index, number);
    const rng = seasons.random(seasons.hash(`${worldSeed(run)}/lot/${id}`));
    const venue = auction.venues[index];
    const pool = venue.ocean ? oceanArchives : archives;
    const { first } = session(run, number);
    const offset = seasons.hash(`${worldSeed(run)}/archive/${index}/${first}`) % pool.length;
    const source = pool[(offset + number - first) % pool.length];
    const price = index === 0 ? venue.starts[0] : venue.starts[Math.floor(rng() * venue.starts.length)];
    const fee = 100 + Math.floor(rng() * 5) * 50;
    const book = run.catalog;
    const legacy = book?.legacy;
    const useLegacy = legacy?.index === index && legacy.number === number
      && (index !== 0 || legacy.startPrice <= run.cash);
    return { id, rng, source: useLegacy ? legacySource : source, fee, price: useLegacy ? legacy.startPrice : price,
      venue, legacy: useLegacy ? legacy : null };
  }

  function open(run, index) {
    const number = run.lotNumber;
    const { id, rng, source, price, venue, legacy } = plan(run, index, number);
    const round = legacy ? { ...legacy, venue, revealed: new Set() } : auction.createRound(run, index, rng, { number, price, source });
    round.catalogId = id;
    round.surveys = { ...run.catalog?.surveys?.[id] };
    const meta = run.catalog?.surveyMeta?.[id] ?? legacy?.surveyMeta;
    if (meta) round.surveyMeta = { ...meta };
    return round;
  }

  const canEnter = (run, index) => auction.canBook(run, index)
    && plan(run, index, run.lotNumber).price + (auction.venues[index].fee ?? 0) <= run.cash;

  function evidence(round, kind) {
    if (kind === 'price') return { kind, price: round.startPrice };
    const conditions = round.items.flatMap(({ condition }) => condition ? [condition] : []).sort((a, b) => a.percent - b.percent);
    return { kind, low: conditions[0].name, high: conditions.at(-1).name };
  }

  function program(run, round) {
    const window = session(run);
    const buying = ['ready', 'done'].includes(round.phase) && !auction.consignmentLive(run);
    const listings = Array.from({ length: window.last - window.first + 1 }, (_, offset) => {
      const number = window.first + offset;
      const scheduled = plan(run, round.index, number);
      const id = ref(round.index, number);
      const done = number < round.number || (number === round.number && round.phase === 'done');
      const current = number === round.number;
      const source = current && !round.catalogId ? legacySource : scheduled.source;
      return { id, number, title: source.title, rumor: source.rumor, fee: scheduled.fee, current, done,
        canBuy: buying && !done, price: current ? round.startPrice : round.index === 0 ? scheduled.price : null,
        intel: run.catalog?.first === window.first ? run.catalog.intelligence[id] ?? null : null,
        season: seasons.at(run, number).short };
    });
    return { ...window, listings };
  }

  function buyIntel(run, round, id, kind, reserved = 0) {
    if (!['price', 'condition'].includes(kind)) return false;
    const entry = program(run, round).listings.find((item) => item.id === id);
    if (!entry?.canBuy || entry.intel || (kind === 'price' && entry.price !== null) || entry.fee > run.cash - reserved) return false;
    const scheduled = plan(run, round.index, entry.number);
    const actual = entry.current ? round : auction.createRound(run, round.index, scheduled.rng, { number: entry.number, ...scheduled });
    const intel = evidence(actual, kind);
    memory(run).intelligence[id] = intel;
    auction.post(run, { lot: 0, venue: '拍卖图录' }, `码头情报 · 第 ${entry.number} 轮`, -entry.fee, -entry.fee);
    return true;
  }

  return { session, remember, open, canEnter, program, buyIntel };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction,
  typeof module !== 'undefined' && module.exports ? require('./market-seasons.js') : MarketSeasons);

if (typeof module !== 'undefined' && module.exports) module.exports = AuctionCatalog;
