'use strict';

function consignmentRisk(run) {
  return `缉查风险 ${Math.round(100 * BlackConsignment.raidChance(run))}%`;
}

function worthwhileRepair(item) {
  return Workshop.repairProspect(item);
}

function stockAdvice(run, item) {
  if (item.forged) {
    return `<span class="stock-advice advice-risk" title="寄售查实后会没收货物、罚款并封禁黑市">${consignmentRisk(run)}</span>`;
  }
  if (item.listing || (run.repair && run.repair.itemId === item.id)) return '';
  const repair = worthwhileRepair(item);
  if (!repair) return '<span class="stock-advice advice-sell" title="可按参考价上架，成交价由报价和议价决定">建议直卖</span>';
  return `<span class="stock-advice advice-repair" title="估值增量扣除修复费后的空间为 ¥${repair.lift}">${repair.discovery ? '泥垢下疑似暗藏款' : `建议整修 · 预期 ¥${repair.value}`}</span>`;
}

function createPawnView({ run, active, needsAid, reserved, money, signed, tone, clock, icon, savedMarket, onSale, onRepair, onSpend, onCollect, onConsign, onStateChanged }) {
  const $ = (id) => document.getElementById(id);
  const openingBid = Auction.venues[0].starts[0];
  const shop = $('shop-view');
  let market = savedMarket ?? PawnShop.create(performance.now());
  let editingId = null;
  let selectedId = run().workshopItemId ?? null;
  let collectingId = null;
  let renderedFunds = null;
  let cabinetFunds = null;
  let vaultRenderKey = null;
  let selectedTicketId = null;
  let handbookIndex = 0;
  let shelfPage = 0;
  let counterLane = 'retail';
  let renderedJob = null;
  const surface = createWorkshopSurface($('workshop-bench'), { job: () => run().repair, onPolish: onStateChanged });
  const compactShelves = matchMedia('(max-width: 620px), (max-height: 640px)');
  const shortPortrait = matchMedia('(max-width: 540px) and (max-height: 450px)');
  const handbookDialog = $('handbook-dialog');
  const ticketDialog = $('ticket-dialog');
  const chapters = PawnLoans.handbook;
  $('handbook-chapters').innerHTML = chapters.map(({ chapter }, index) =>
    `<button type="button" data-shop="handbook-chapter" data-id="${index}" aria-pressed="false">${chapter}</button>`).join('');
  const chapterButtons = [...$('handbook-chapters').children];
  ticketDialog.addEventListener('close', () => {
    $('vault-body').querySelector(`[data-ticket-id="${selectedTicketId}"]`)?.focus({ preventScroll: true });
    selectedTicketId = null;
  });
  const initialVault = PawnLoans.state(run());
  const seenStamps = new Set([...initialVault.tickets.map(({ id }) => `${id}:active`),
    ...initialVault.log.map(({ id, state }) => `${id}:${state}`)]);

  const itemById = (id) => run().inventory.find((item) => item.id === id);
  function announce(text, color = '') {
    const notice = $('shop-notice');
    notice.textContent = text;
    notice.classList.toggle('negative', color === 'negative');
  }
  const itemIcon = (item) => `<span class="stock-icon rarity-${item.grade.key}">${icon(item.icon)}</span>`;
  const working = (item) => run().repair?.itemId === item.id;
  const inWorkshop = () => $('shop-grid').dataset.pane === 'workshop';
  const inCabinet = () => $('shop-grid').dataset.pane === 'vault' && !$('tools-panel').hidden;
  const inVault = () => $('shop-grid').dataset.pane === 'vault' && !$('vault-panel').hidden;
  const inBorrowers = () => counterLane === 'pledge';
  const conditionLabel = ({ condition }) => `<span class="condition condition-${condition.key}">${condition.name}</span>`;

  function setPane(pane) {
    const room = ['vault', 'tools'].includes(pane);
    const main = room ? 'vault' : pane === 'workshop' ? pane : 'shelves';
    const grid = $('shop-grid');
    if (grid.dataset.pane !== main || (room && $('tools-panel').hidden === (pane === 'tools'))) {
      shop.parentElement.scrollTop = 0;
    }
    grid.dataset.pane = main;
    $('shop-front').hidden = main !== 'shelves';
    $('workshop-panel').hidden = main !== 'workshop';
    $('shop-room').hidden = !room;
    $('tools-panel').hidden = pane !== 'tools';
    $('vault-panel').hidden = pane === 'tools';
    shop.querySelector('[data-shop="toggle-tools"]').setAttribute('aria-pressed', String(pane === 'tools'));
    shop.querySelector('[data-shop="open-vault"]').setAttribute('aria-pressed', String(pane !== 'tools'));
    shop.querySelectorAll('[data-shop-tab]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.shopTab === main));
    });
    if (main === 'shelves') setCounter(pane === 'borrowers' ? 'pledge' : 'retail');
    if (inWorkshop()) renderWorkshop();
    if (inCabinet()) renderCabinet();
    if (inVault()) renderVault();
  }

  function setCounter(lane) {
    counterLane = lane;
    $('retail-counter').hidden = lane !== 'retail';
    $('pledge-counter').hidden = lane !== 'pledge';
    $('shop-clock').hidden = lane !== 'retail';
    $('retail-arrival').setAttribute('aria-pressed', String(lane === 'retail'));
    $('borrower-arrival').setAttribute('aria-pressed', String(lane === 'pledge'));
  }

  function readChapter(index) {
    const entry = chapters[index];
    if (!entry) return;
    handbookIndex = index;
    chapterButtons.forEach((button, chapter) => button.setAttribute('aria-pressed', String(chapter === index)));
    $('handbook-page-number').textContent = `${index + 1} / ${chapters.length}`;
    handbookDialog.querySelector('[data-id="-1"]').disabled = index === 0;
    handbookDialog.querySelector('.handbook-turn [data-id="1"]').disabled = index === chapters.length - 1;
    $('handbook-page').innerHTML = `<header><span class="handbook-relic">${icon(entry.icon)}</span><div>
      <h3>${entry.name}</h3><p>勘验部位 · ${entry.area}</p></div></header>
      <dl><div><dt>旧工细看</dt><dd>${entry.guide[0]}</dd></div>
        <div><dt>仿旧复查</dt><dd>${entry.guide[1]}</dd></div></dl>`;
  }

  function openHandbook() {
    const offer = market.borrowers.offer;
    const current = offer?.kind === 'pledge' && offer.state === 'open'
      ? chapters.findIndex(({ name }) => name === offer.loan.item.name) : -1;
    readChapter(current >= 0 ? current : handbookIndex);
    handbookDialog.showModal();
  }

  const ticketNumber = (id) => `#${String(id).padStart(4, '0')}`;
  const seals = {
    active: ['活当', '存质'], redeemed: ['清讫', '物归原主'], forfeited: ['绝当', '没收入库'], fake: ['假质', '死账核销'],
  };

  function seal(id, state, detailView) {
    const key = `${id}:${state}`;
    const fresh = !detailView && !seenStamps.has(key);
    seenStamps.add(key);
    const [title, detail] = seals[state];
    return `<span class="ticket-seal seal-${state}${fresh ? ' seal-imprint' : ''}" role="img" aria-label="${title}·${detail}">
      <b>${title}</b><small>${detail}</small></span>`;
  }

  const ticketButton = (id) => `<button type="button" class="ticket-open" data-shop="inspect-ticket" data-ticket-id="${id}"
    aria-haspopup="dialog" aria-label="放大检视当票 ${ticketNumber(id)}"><span aria-hidden="true">${icon('search')}</span></button>`;

  function activeTicket(ticket, completed, detailView = false) {
    return `
      <article class="pawn-ticket">
        <div class="ticket-binding" aria-hidden="true">典當憑據</div>
        <header class="ticket-header"><strong>电子当票 ${ticketNumber(ticket.id)}</strong><span>距结算 ${ticket.due - completed} 轮</span></header>
        <div class="ticket-relic">${itemIcon(ticket.item)}<div><strong>${ticket.item.name}</strong><small>${ticket.customer} · 信用 ${ticket.rank} · 参考价 ${money(ticket.item.value)}</small></div></div>
        <dl class="ticket-terms">
          <div><dt>本金</dt><dd class="money">${money(ticket.principal)}</dd></div>
          <div><dt>整期利息 · ${ticket.rate}%</dt><dd class="money">${money(ticket.interest)}</dd></div>
          <div><dt>应收本息</dt><dd class="money">${money(ticket.principal + ticket.interest)}</dd></div>
        </dl>
        <footer class="ticket-footer"><small>第 ${ticket.due} 轮完成后结算<br>活当锁定</small>${seal(ticket.id, 'active', detailView)}</footer>
        ${detailView ? '' : ticketButton(ticket.id)}
      </article>`;
  }

  function archivedTicket(entry, detailView = false) {
    return `<article class="pawn-ticket archived-ticket">
        <div class="ticket-binding" aria-hidden="true">結算存根</div>
        <header class="ticket-header"><strong>当票 ${ticketNumber(entry.id)}</strong>${entry.settledAt ? `<span>第 ${entry.settledAt} 轮结算</span>` : ''}</header>
        <div class="ticket-relic"><div><strong>${entry.name}</strong>${entry.customer ? `<small>${entry.customer} · 信用 ${entry.rank}</small>` : ''}</div></div>
        <footer class="ticket-footer"><small>${entry.state === 'redeemed' ? `本息入账 ${money(entry.principal + entry.interest)}<br>实收利息 ${money(entry.interest)}`
          : entry.state === 'fake' ? `假当坏账<br>本金损失 ${money(entry.principal)}` : `绝当物已入仓<br>入仓成本 ${money(entry.principal)}`}</small>
          ${seal(entry.id, entry.state, detailView)}</footer>
        ${detailView ? '' : ticketButton(entry.id)}
      </article>`;
  }

  function renderTicketDetail() {
    const { tickets, log, completed } = PawnLoans.state(run());
    const active = tickets.find(({ id }) => id === selectedTicketId);
    const archived = log.find(({ id }) => id === selectedTicketId);
    $('ticket-detail').innerHTML = active ? activeTicket(active, completed, true) : archived ? archivedTicket(archived, true) : '';
    return Boolean(active || archived);
  }

  function renderVault() {
    const { completed, tickets, log } = PawnLoans.state(run());
    const renderKey = `${completed}/${tickets.map(({ id }) => id)}/${log.map(({ id, state }) => `${id}:${state}`)}`;
    if (vaultRenderKey === renderKey) return;
    vaultRenderKey = renderKey;
    $('vault-worth').textContent = `${tickets.length} 张活当 · 折算身价 ${money(Auction.pledgedWorth(run()))}`;
    $('vault-body').innerHTML = (tickets.length ? `<div class="vault-tickets">${tickets.map((ticket) => activeTicket(ticket, completed)).join('')}</div>`
      : '<p class="shop-empty">保险库里暂无活当。</p>') + (log.length ? `<h3 class="vault-history-title">到期卷宗</h3>
      <div class="vault-tickets">${log.map((entry) => archivedTicket(entry)).join('')}</div>` : '');
    if (ticketDialog.open && !renderTicketDetail()) ticketDialog.close();
  }

  function renderCabinet() {
    const state = run();
    cabinetFunds = state.cash - reserved();
    $('tools-funds').textContent = `可用资金 ${money(cabinetFunds)}`;
    $('cabinet-grid').innerHTML = Object.entries(ProTools.catalog).map(([id, tool]) => {
      const owned = Boolean(state.equipment[id]);
      const left = ProTools.charges(state, id);
      const cost = ProTools.supplyCost(state, id);
      const caption = !owned ? `购置 · ${money(cost)}` : cost === null ? '耗材已满' : `补给 +1 · ${money(cost)}`;
      return `<article class="gear-card">
        <div class="gear-heading"><span class="gear-icon">${icon(tool.icon)}</span><h3>${tool.name}</h3></div>
        <div class="gear-content"><p>${tool.description}</p>
          <span class="gear-charge">${owned ? `耗材 ${left} / ${ProTools.LIMIT}` : `未装备 · 购置附 ${ProTools.LIMIT} 次耗材`}</span></div>
        <button class="button ${owned ? 'secondary' : 'primary'}" data-shop="supply-tool" data-id="${id}" ${cost === null || cost > cabinetFunds ? 'disabled' : ''}>${caption}</button>
      </article>`;
    }).join('');
  }

  const shelfNumber = (slot) => String(slot).padStart(2, '0');
  const shelfPageSize = () => shortPortrait.matches ? 2 : compactShelves.matches ? 4 : 8;

  function renderShelfPage() {
    const cards = [...$('shelf-list').children];
    if (!cards.length) return;
    const size = shelfPageSize();
    const last = Math.ceil(cards.length / size) - 1;
    const page = Math.min(shelfPage, last);
    const start = page * size;
    const stop = Math.min(cards.length, start + size);
    cards.forEach((card, slot) => { card.hidden = slot < start || slot >= stop; });
    const nav = $('shelf-pagination');
    nav.hidden = last === 0;
    if (nav.hidden) return;
    $('shelf-range').textContent = `${shelfNumber(start + 1)}–${shelfNumber(stop)} / ${shelfNumber(cards.length)}`;
    nav.firstElementChild.setAttribute('aria-disabled', String(page === 0));
    nav.lastElementChild.setAttribute('aria-disabled', String(page === last));
  }

  compactShelves.addEventListener('change', renderShelfPage);
  shortPortrait.addEventListener('change', renderShelfPage);
  $('shelf-pagination').addEventListener('click', (event) => {
    const target = event.target.closest('[data-shelf-page]');
    if (!target || target.getAttribute('aria-disabled') === 'true') return;
    const last = Math.ceil($('shelf-list').children.length / shelfPageSize()) - 1;
    shelfPage = Math.min(shelfPage, last) + Number(target.dataset.shelfPage);
    renderShelfPage();
  });

  function renderStock() {
    const inventory = run().inventory;
    const limit = PawnShop.capacity(run());
    const listed = inventory.filter((item) => item.listing && !item.forged);
    const stock = [
      ['当前身价', money(PawnShop.worth(run()))],
      ['库存件数', inventory.length],
      ['展位占用', `${listed.length} / ${limit}`],
    ];
    $('shop-stats').innerHTML = stock.map(([label, value]) => `<div><small>${label}</small><strong class="money">${value}</strong></div>`).join('');
    $('stock-count').textContent = `${inventory.length} 件 · 参考价 ${money(Auction.inventoryWorth(run()))}`;
    $('shelf-gate').hidden = limit === 8;
    $('shelf-gate').textContent = limit === 8 ? '' : `身价达 ${money(limit === 4 ? 2400 : 9000)} 扩至 ${limit + 2} 位`;
    const slots = new Map(listed.map((item) => [item.listing.slot, item]));
    $('shelf-list').innerHTML = Array.from({ length: limit }, (_, slot) => {
      const item = slots.get(slot);
      return `<article class="shelf-spot ${item ? `rarity-${item.grade.key}` : 'vacant'}">
        <span class="shelf-sign">展位 ${shelfNumber(slot + 1)}</span>
        ${item ? `<div class="shelf-product">${itemIcon(item)}<div><strong title="${item.name}">${item.name}</strong><small>${item.grade.name} · ${conditionLabel(item)}</small></div></div>
          <div class="shelf-ask"><small>挂牌</small><strong class="money">${money(item.listing.price)}</strong></div>
          ${working(item) ? '<small class="shelf-repair positive">修复中 · 暂停报价</small>' : `<div class="shelf-actions"><button class="button secondary" data-shop="edit" data-id="${item.id}" aria-label="修改${item.name}的挂牌价">改价</button>
          <button class="button quiet" data-shop="unlist" data-id="${item.id}" aria-label="下架${item.name}">下架</button></div>`}`
          : `<div class="empty-shelf">${icon('box')}<span>空展位</span></div>`}
      </article>`;
    }).join('');
    renderShelfPage();
    $('stock-list').innerHTML = inventory.length ? `<ul>${[...inventory].reverse().map((item) => `<li class="stock-row rarity-${item.grade.key}">
      ${itemIcon(item)}<div class="stock-name"><strong>${item.name}</strong><small class="rarity-${item.grade.key}">${item.grade.name} · ${conditionLabel(item)}${item.pallet ? ` · ${item.route} ${item.pallet} 托` : ''}${item.pledgeOrigin ? ` · ${item.pledgeOrigin}` : ''}${working(item) ? ' · 加工中' : item.forged ? ' · 黑市专用' : item.listing ? ' · 已挂牌' : ''}</small>${stockAdvice(run(), item)}</div>
      <dl><div><dt>参考价</dt><dd class="money">${money(item.value)}</dd></div><div><dt>累计成本</dt><dd class="money">${money(Auction.invested(item))}</dd></div></dl>
      <div class="stock-actions">
        ${Workshop.options(item).length ? `<button class="button quiet" data-shop="send-repair" data-id="${item.id}">${working(item) ? '进度' : item.condition.damaged ? '送修' : '送工坊'}</button>` : ''}
        ${Museum.eligible(run(), item) ? `<button class="button quiet" data-shop="collect" data-id="${item.id}">珍藏</button>` : ''}
        ${item.forged ? `<button class="button consignment-entry" data-shop="consign" data-id="${item.id}">黑市寄售</button>`
          : `${!item.listing ? `<button class="button secondary" data-shop="list-at-value" data-id="${item.id}" ${working(item) || listed.length === limit ? 'disabled' : ''}>上架</button>` : ''}
            <button class="button quiet" data-shop="edit" data-id="${item.id}" ${working(item) || (!item.listing && listed.length === limit) ? 'disabled' : ''}>${item.listing ? '改价' : '定价'}</button>`}
      </div>
      </li>`).join('')}</ul>` : '<p class="shop-empty">拍下盲盒并翻牌后，鉴定过的物品会出现在这里。</p>';
  }

  function renderWorkshop(now = performance.now()) {
    const { inventory, repair, cash } = run();
    const funds = reserved();
    renderedFunds = cash - funds;
    if (repair && renderedJob === repair) return surface.refresh(now);
    renderedJob = repair ?? null;
    const restored = Workshop.latestResult(run());
    const candidates = inventory.filter((entry) => entry === restored?.item || entry.forged || Workshop.options(entry).length);
    const chosen = itemById(repair?.itemId ?? selectedId);
    const item = candidates.includes(chosen) ? chosen : restored?.item ?? candidates.at(-1);
    selectedId = item?.id ?? null;
    $('workshop-status').textContent = repair ? '加工中' : item?.forged ? '证书已制成' : item && restored?.item === item ? '修复完成' : '待加工';
    $('workshop-queue').innerHTML = candidates.length ? `<ul>${[...candidates].reverse().map((candidate) => `<li>
      <button data-shop="select-repair" data-id="${candidate.id}" aria-pressed="${selectedId === candidate.id}" ${repair && repair.itemId !== candidate.id ? 'disabled' : ''}>
        ${itemIcon(candidate)}<span><strong>${candidate.name}</strong><small>${candidate.forged ? '黑市专用' : candidate === restored?.item ? '已修复' : conditionLabel(candidate)} · ${money(candidate.value)}</small></span>
      </button></li>`).join('')}</ul>` : '<p class="shop-empty">当前没有待修的物品。</p>';
    const bench = $('workshop-bench');
    if (!item) {
      bench.innerHTML = '<div class="workshop-idle"><p>从盲盒中鉴定出污损或磨损物品后，可在这里翻新。</p></div>';
      return;
    }
    const completed = restored?.item === item && !repair;
    const options = Workshop.options(item);
    if (item.forged) {
      bench.innerHTML = `<article class="bench-card"><div class="bench-item">${itemIcon(item)}<div><h3>${item.name}</h3><p>伪造证书已制成</p></div></div>
        <div class="bench-stats"><span>黑市估价 <b>${money(item.forged.estimate)}</b></span><span>累计成本 <b>${money(Auction.invested(item))}</b></span></div>
        <button class="button consignment-entry" data-shop="consign" data-id="${item.id}">黑市寄售</button></article>`;
      return;
    }
    const reveal = completed && restored.discovered;
    const alignment = repair?.alignment;
    const workingSurface = repair && repair.method.id !== 'forge' && !alignment;
    const potential = Workshop.hasDiscovery(item);
    const grime = item.condition.key === 'worn' ? 'cracks' : item.icon === 'vase' || item.icon === 'picture' || item.icon === 'book' ? 'oil' : 'rust';
    bench.innerHTML = `<article class="bench-card bench-with-art ${reveal ? 'bench-discovered' : ''}">
      <div class="bench-media ${workingSurface ? 'bench-scrubbing' : ''}" ${workingSurface ? `data-repair-trace="${potential ? 'maker' : 'finish'}"` : ''}>
        ${reveal ? '<span class="repair-beam" aria-hidden="true"></span><span class="repair-discovery-tag">落款现世</span>' : ''}
        ${CollectibleArt.markup(item, icon)}
        ${workingSurface ? `<span class="repair-trace" aria-hidden="true"></span><canvas data-polish="${grime}" width="360" height="240" tabindex="0" aria-label="滑动或按空格擦拭藏品"></canvas><div class="repair-dust" aria-hidden="true"></div><span class="repair-gloss" aria-hidden="true"></span><small data-clean-read role="status"></small>` : ''}
      </div>
      <div class="bench-work">
      <div class="bench-item"><div><h3>${item.name}</h3><p>${item.grade.name} · ${conditionLabel(item)}</p></div></div>
      ${completed ? `<div class="bench-result" role="status"><strong>${restored.discovered ? '鉴宝暴击 · 发现隐匿落款'
        : restored.damaged ? '薄釉受损 · 估值按新成色结算' : restored.misaligned ? '拼合留缝 · 成色低于极品' : '原品翻新 · 品相已复原'}</strong>
        <p>参考价 <s>${money(restored.before)}</s> <b class="money positive">${money(item.value)}</b></p>
        ${restored.premium ? `<small class="bench-craft">精工手艺 +${money(restored.premium)}</small>` : restored.precise ? '<small class="bench-craft">精工鉴真 · 鉴定概率 30%</small>' : restored.assisted ? '<small class="muted">帮手收尾 · 基础收益</small>' : ''}</div>
        <button class="button primary" data-shop="edit" data-id="${item.id}">${item.listing ? '修改挂牌价' : '定价上架'}</button>
        ${item.listing ? '<p class="bench-hint">原挂牌价已恢复，可按新估值改价。</p>' : ''}`
        : `<div class="bench-stats"><span>基准价 <b>${money(item.baseValue)}</b></span>
          <span>参考价 <b>${money(item.value)}</b></span><span>累计成本 <b>${money(Auction.invested(item))}</b></span></div>
          ${repair ? `<div class="bench-progress"><p>${repair.method.name}进行中</p><p id="repair-progress"></p></div>
            ${alignment ? `<div class="alignment-board">${Workshop.alignmentTargets.map((goal, index) => `<div class="alignment-row" style="--alignment-goal:${goal}%">
              <label>${['齿轮', '扣榫', '纹片'][index]}<input aria-label="零件 ${index + 1} 滑轨" type="range" min="0" max="100" value="50" data-align="${index}"></label>
              <button class="button secondary" data-shop="align-part" data-id="${index}">${alignment[index] === null ? '落榫' : alignment[index] <= 5 ? '已精准' : '重新落榫'}</button></div>`).join('')}</div>
              <p class="bench-hint">把滑块对准金色榫口再锁定。偏差超过 12 格会留下接缝。</p>` : ''}
            ${workingSurface || alignment ? `<div class="bench-options">${workingSurface ? '<button class="button primary" data-shop="polish">细心打磨</button>' : ''}<button class="button secondary" data-shop="polish-help">帮手速修</button></div>
              ${workingSurface ? `<p class="bench-hint">沿浅金龟裂处慢擦。擦净 ≥85% 且釉面完好，${potential ? '鉴真升至 30%' : '可获 10% 精工溢价'}。</p>` : ''}` : ''}`
            : `${options.some(({ id }) => id === 'forge') ? `<div class="forge-tuning"><label>虚高幅度<input id="forge-greed" type="range" min="0" max="100" value="50"></label><label>破绽遮掩<input id="forge-disguise" type="range" min="0" max="100" value="50"></label><output id="forge-quote"></output></div>` : ''}
              <div class="bench-options">${options.map((method) => `<button class="button ${method.result === 'pristine' ? 'primary' : 'secondary'}"
                data-shop="start-repair" data-id="${item.id}" data-method="${method.id}" ${method.fee > renderedFunds ? 'disabled' : ''}>
                <span>${method.name}${method.id === 'forge' ? '' : ' · ' + money(method.fee)}</span><small>${method.id === 'forge' ? '锁定报价并制证 · 只可黑市寄售' : `${method.condition.name} · 预计 ${money(method.value)}`}</small>
              </button>`).join('')}</div>
              <p class="bench-hint">${options.every((method) => method.fee > renderedFunds) ? '可用现金不足以支付修复费。'
                : potential ? '基础鉴真 15%，精工鉴真 30%。' : '修复费计入累计成本，精工可增加 10% 参考价。'}
                ${funds ? ` · 已为当前出价保留 ${money(funds)}` : ''}${item.listing ? ' · 加工时暂停顾客报价' : ''}</p>`}`}
      </div></article>`;
    surface.paint();
    surface.refresh(now);
    quoteForge();
  }

  function forgeConfig() {
    return $('forge-greed') ? { greed: $('forge-greed').valueAsNumber, disguise: $('forge-disguise').valueAsNumber } : undefined;
  }

  function quoteForge() {
    const profile = forgeConfig();
    if (!profile) return;
    const { fee, multiplier, exposure } = Workshop.forgeProfile(profile);
    $('forge-quote').textContent = `材料费 ${money(fee)} · 虚估 ×${multiplier.toFixed(2)} · 露馅权重 ${Math.round(exposure * 100)}%`;
    $('workshop-bench').querySelector('[data-method="forge"]').disabled = fee > run().cash - reserved();
  }

  $('workshop-bench').addEventListener('input', (event) => {
    if (event.target.id === 'forge-greed' || event.target.id === 'forge-disguise') quoteForge();
  });

  const historyText = {
    open: ({ amount }) => `出价 ${money(amount)}`,
    browsing: () => '逛了一圈',
    accepted: ({ amount }) => `成交 ${money(amount)}`,
    declined: () => '已婉拒',
    changed: () => '商品有变，报价撤回',
    negotiated: ({ amount }) => `改价后出价 ${money(amount)}`,
    agreed: ({ amount }) => `议定 ${money(amount)}`,
    bargaining: ({ amount }) => `仍在议价，买家现报 ${money(amount)}`,
    walked: ({ kind }) => kind === 'pledge' ? '借款人等得不耐烦，收起物件离开' : '还价未谈拢，买家离开',
    pledge: ({ amount }) => `申请活当 ${money(amount)}`,
    pawned: ({ amount }) => `已签当票 ${money(amount)} · 质押物入保险库`,
    exposed: () => '被斥假后收起物件离开',
    insulted: () => '误斥真品 · 顾客愤然离开',
    salvaged: () => '已按废料价买断',
    'salvage-refused': () => '顾客收回物件，拒绝买断',
    proved: () => '顾客被当面举证，留下废料抵偿。',
    uncorroborated: () => '指证的部位不对，顾客收走物件。',
    bought: () => '已按急售价买断，物件归入仓库。',
  };

  const portraits = { regular: 'regular', collector: 'collector', recycler: 'recycler', 周女士: 'zhou', 梁先生: 'liang', 陈先生: 'chen' };
  const portraitsOf = (customer) => `<span class="counter-portrait ${portraits[customer?.key ?? customer?.name] ?? 'waiting'}" aria-hidden="true"></span>`;
  const buyerVoices = {
    regular: ['我买回家自用。这个价，掌柜还能松松手吗？', '这件顺眼，价也合适。给我留着吧。', '我先看看，有趁手的家用件吗？'],
    collector: ['这件骨相真好。就是开价高了些，能商量吗？', '难得遇见这品相。掌柜，帮我包仔细些。', '我想找件成色好的老东西，您这儿有吗？'],
    recycler: ['我得连运费一起算。您再让点，我一车拉走。', '这批东西能拆能用，我这就装车。', '您有压仓的旧货吗？我一块儿收。'],
  };
  const borrowerVoices = {
    周女士: '这是我家传下来的。我想周转几天，凑齐了就回来赎。',
    梁先生: '手头一笔货款还没收回。您先掌掌眼，借我几日周转。',
    陈先生: '家里急着用钱，东西先押您这儿。您看看能借多少？',
  };
  function arrival(id, label, offer, waiting) {
    const node = $(id);
    const pending = offer?.state === 'open';
    const contents = `${portraitsOf(offer?.customer)}<span><strong>${label}</strong><small>${pending ? offer.customer.name + ' · 等候接待' : waiting}</small></span>`;
    if (node.innerHTML !== contents) node.innerHTML = contents;
    node.classList.toggle('arrival-pending', pending);
  }

  function patienceMeter(offer) {
    const { patience, maxPatience } = offer;
    const ratio = patience / maxPatience;
    const mood = ratio >= .75 ? 'calm' : ratio > .35 ? 'wary' : 'upset';
    const label = offer.kind === 'pledge' ? '借款人耐心' : '买家耐心';
    return `<div class="visitor-patience ${mood}" role="meter" aria-label="${label}"
        aria-valuemin="0" aria-valuemax="${maxPatience}" aria-valuenow="${patience}" aria-valuetext="耐心尚余 ${patience} / ${maxPatience}">
      <span>耐心 ${patience}/${maxPatience}</span>
      <span class="patience-segments" aria-hidden="true">${Array.from({ length: maxPatience }, (_, index) => `<i${index < patience ? ' class="filled"' : ''}></i>`).join('')}</span>
    </div>`;
  }

  function pledgeOffer(offer) {
    const { item, rate, interest } = offer.loan;
    const { customer, amount, state, id } = offer;
    const funds = run().cash - reserved();
    const voice = offer.patience === offer.maxPatience ? borrowerVoices[customer.name] : offer.patience === 1
      ? '掌柜，您给句准话吧。我再等一次。' : '您已经验过一遍了，能给个准话吗？';
    return `<div class="shop-visitor">${portraitsOf(customer)}
      <div><strong>${customer.name} · 活当借款</strong><small>信用 ${customer.rank} · 真品赎回 ${customer.redeem}%</small>
      ${['open', 'walked'].includes(state) ? patienceMeter(offer) : ''}</div></div>
      ${state === 'open' ? `<p class="counter-voice" role="status">${voice}</p>` : ''}
      <div class="pledge-relic">${itemIcon(item)}<div><strong>${item.name}</strong><small>${item.grade.name} · 估价 ${money(item.value)}</small></div></div>
      <dl class="ticket-terms"><div><dt>申请本金</dt><dd class="money">${money(amount)}</dd></div>
        <div><dt>利息 ${rate}% · ${PawnLoans.TERM} 轮后结算</dt><dd class="money">${money(interest)}</dd></div>
        <div><dt>应收本息</dt><dd class="money">${money(amount + interest)}</dd></div></dl>
      ${state === 'open' ? `
        ${offer.inspected ? PledgeOptics.render(offer) : ''}
        <div class="pledge-check">
          ${offer.inspected ? '' : `<button type="button" class="button secondary inspect-pledge" data-shop="pledge-inspect" data-quote="${id}">${icon('search')}展开掌眼台</button>`}
          <button type="button" class="button quiet" data-shop="handbook" aria-haspopup="dialog">对照典当手册</button>
        </div>
        <div class="quote-actions pledge-actions">
          <button class="button primary" data-shop="pledge-issue" data-quote="${id}" ${amount > funds ? 'disabled' : ''}>签当放款</button>
          <button class="button secondary" data-shop="pledge-cite" data-quote="${id}" ${offer.examined ? '' : 'disabled'}>当面指证</button>
          <button class="button secondary" data-shop="pledge-buyout" data-quote="${id}" ${offer.examined && PawnLoans.buyoutQuote(offer) <= funds ? '' : 'disabled'}>急售买断 <small>${money(PawnLoans.buyoutQuote(offer))}</small></button>
          <button class="button secondary" data-shop="pledge-salvage" data-quote="${id}" ${PawnLoans.SCRAP_OFFER > funds ? 'disabled' : ''}>废料买断 <small class="money">${money(PawnLoans.SCRAP_OFFER)}</small></button>
          <button class="button quiet" data-shop="pledge-decline" data-quote="${id}">婉拒</button>
        </div>`
      : `<div class="borrower-receipt"><p class="offer-status" role="status">${historyText[state](offer)}</p>
        ${state === 'pawned' ? '<p>当票按完成的拍卖轮次结算，到期后由顾客还本付息，或转为绝当。</p><button class="button secondary" type="button" data-shop="open-vault">查看保险库</button>' : ''}</div>`}`;
  }

  PledgeOptics.bind($('borrower-quote'), (x, grazing) => {
    const offer = market.borrowers.offer;
    if (offer?.state !== 'open') return;
    const prior = [offer.examined, offer.patience, offer.blindSectors?.length].join('/');
    if (!PawnShop.actOnPledge(run(), market, offer.id, 'scan', reserved(), { x, grazing })) return;
    if (prior === [offer.examined, offer.patience, offer.blindSectors?.length].join('/')) return;
    onStateChanged();
    if (offer.state === 'walked') { renderBorrowers(); return; }
    const quote = $('borrower-quote');
    quote.querySelector('.visitor-patience').outerHTML = patienceMeter(offer);
    quote.querySelector('[data-shop="pledge-cite"]').disabled = !offer.examined;
    quote.querySelector('[data-shop="pledge-buyout"]').disabled = !offer.examined || PawnLoans.buyoutQuote(offer) > run().cash - reserved();
  });

  function renderHistory(id, log) {
    const history = $(id);
    history.innerHTML = log.map((entry) => `<li><span>${entry.name}${entry.count > 1 ? ` · ${entry.count} 件` : ''}</span>
      <strong class="${entry.state === 'accepted' ? 'positive' : ''}">${historyText[entry.state](entry)}</strong></li>`).join('');
  }

  function renderBorrowers() {
    const { offer, log } = market.borrowers;
    arrival('borrower-arrival', '活当借款', offer, '随拍卖轮次更新');
    $('borrower-quote').innerHTML = offer ? pledgeOffer(offer) : '<p class="shop-empty">目前没有抵押申请。新申请随拍卖轮次更新。</p>';
    renderHistory('borrower-history', log);
  }

  function renderVisitor() {
    const offer = market.offer;
    const quote = $('shop-quote');
    renderHistory('shop-history', market.log);
    arrival('retail-arrival', '零售买家', offer, '等待下一位买家');
    if (!offer) {
      quote.innerHTML = '<p class="shop-empty">下一位零售买家还在路上。</p>';
      return;
    }
    const { customer, lines, amount, state } = offer;
    const loupe = ProTools.charges(run(), 'loupe');
    const limit = offer.inspected ? lines.reduce((sum, line) => sum + line.budget, 0) : null;
    const items = `<ul class="quote-items" aria-label="本次求购商品">${lines.map((line) => `<li><span>${line.name}</span><b class="money">${money(line.amount)}${limit !== null && lines.length > 1 ? ` / 上限 ${money(line.budget)}` : ''}</b></li>`).join('')}</ul>`;
    const detailsOpen = quote.querySelector('.quote-details')?.open;
    const shortfall = lines.some((line) => line.amount < line.ask);
    const voice = ({
      walked: '这价我真接不了，改日再来。', agreed: '成，就照您说的。给我开个单吧。',
      bargaining: !shortfall ? '这个价我能接。给我开个单吧。'
        : offer.patience === 1 ? '这是我最后一次还价，您再让一点我就考虑。'
          : '我还能加一点。您刚才开的价，能再松一松吗？',
      accepted: '多谢掌柜，东西我收好了。', declined: '行，改天我再来转转。', changed: '货有变动？那我先等等。',
    })[state === 'open' ? offer.counter : state] ?? buyerVoices[customer.key][state === 'browsing' ? 2 : shortfall ? 0 : 1];
    quote.innerHTML = `<div class="shop-visitor">
      ${portraitsOf(customer)}
      <div><strong>${customer.name}</strong><small>${customer.preference}</small>
      ${['open', 'walked'].includes(state) ? patienceMeter(offer) : ''}</div>
    </div>
    <p class="counter-voice" role="status">${voice}</p>
    ${state === 'open' ? `
      <div class="quote-total"><div><small>${offer.bundle ? offer.bundle + ' · 整套溢价' : lines.length > 1 ? `${lines.length} 件打包报价` : '当前报价'}</small><strong class="money">${money(amount)}</strong></div>
        <span class="muted">${offer.counterPrices ? `你的开价 ${money(offer.counterPrices.reduce((sum, price) => sum + price, 0))}`
          : `挂牌合计 ${money(lines.reduce((sum, line) => sum + line.ask, 0))}`}</span></div>
      ${lines.length === 1 ? items : ''}
      <div class="quote-loupe">
        ${limit !== null ? `<span role="status">最高预算 <strong class="money">${money(limit)}</strong></span>
            <button class="button secondary" data-shop="match-limits" data-quote="${offer.id}" ${lines.every((line) => line.ask === line.budget) ? 'disabled' : ''}>按上限改价</button>`
          : `<button class="button secondary" data-shop="inspect-quote" data-quote="${offer.id}" ${!loupe ? 'disabled' : ''}><span>${icon('search')}</span>看穿上限 <small>${loupe ? `${loupe} 次` : run().equipment.loupe ? '待补给' : '未装备'}</small></button>`}
      </div>
      ${shortfall && offer.counter !== 'agreed' ? `<div class="counter-bargain">
        <button class="button secondary" data-shop="counter-discount" data-quote="${offer.id}">小让一成</button>
        <button class="button secondary" data-shop="counter-firm" data-quote="${offer.id}">坚持一口价</button>
      </div>` : ''}
      <div class="quote-actions">
        <button class="button primary" data-shop="accept" data-quote="${offer.id}">以当前价成交</button>
        <button class="button quiet" data-shop="decline" data-quote="${offer.id}">拒绝 · 等待</button>
      </div>
      ${lines.length > 1 ? `<details class="quote-details"${detailsOpen && Number(quote.dataset.currentOffer) === offer.id ? ' open' : ''}><summary>查看 ${lines.length} 件求购商品</summary>${items}</details>` : ''}`
      : `<p class="offer-status">${state === 'browsing' ? '没有看到想买的挂牌商品。' : historyText[state](offer)}</p>`}`;
    quote.dataset.currentOffer = offer.id;
  }

  function renderClock(now = performance.now()) {
    const paused = PawnShop.isPaused(market);
    const text = paused ? '议价中' : clock(Math.max(0, Math.ceil((market.nextAt - now) / 1000)));
    const display = $('shop-clock');
    if (display.textContent !== text) {
      display.textContent = text;
      display.title = paused ? '零售买家正在等候答复' : '距离下一位零售买家的时间';
    }
  }

  function renderReputation() {
    const remaining = PawnLoans.reputationRounds(run());
    const reputation = $('shop-reputation');
    const label = remaining ? `信誉受损 · ${remaining} 轮` : '';
    if (reputation.textContent !== label) {
      reputation.hidden = !remaining;
      reputation.textContent = label;
    }
  }

  function renderEmergency() {
    const lowCash = !Auction.canBook(run(), 0);
    const aidAvailable = needsAid();
    $('shop-emergency').hidden = !lowCash && !aidAvailable;
    if (!lowCash && !aidAvailable) return;
    const quote = PawnShop.bankQuote(run());
    const note = quote ? `手头不足 ${money(openingBid)} · 七折急售可回笼 ${money(quote.amount)}`
      : run().repair ? '修复完成后即可整批急售。'
        : Museum.canWait(run()) ? '可到珍宝馆开馆，收取下一营业日的门票与赞助。'
        : aidAvailable ? '港口商会可提供 ¥800 紧急复兴本金。' : '手头不足起拍价，翻开剩余物品后可出售或急售。';
    $('shop-emergency-note').textContent = note;
    $('shop-emergency').querySelector('[data-shop="bank"]').hidden = !quote;
    $('shop-emergency').querySelector('[data-view="museum"]').hidden = !Museum.canWait(run());
    $('shop-emergency').querySelector('[data-action="aid-open"]').hidden = !aidAvailable;
  }

  function render() {
    renderStock();
    renderVisitor();
    renderBorrowers();
    renderEmergency();
    renderClock();
    renderReputation();
    if (inWorkshop()) renderWorkshop();
    if (inCabinet()) renderCabinet();
    if (inVault()) renderVault();
  }

  function update(now) {
    const result = Workshop.finish(run(), now);
    if (result) {
      selectedId = run().workshopItemId = result.item.id;
      announce(result.forged ? `${result.item.name}加工完成，可带去黑市寄售。`
        : `${result.discovered ? '鉴宝暴击！' : '修复完成。'}${result.item.name}参考价提升至 ${money(result.item.value)}。`);
      onRepair(result, active() && inWorkshop());
      if (active()) render();
    }
    const changed = PawnShop.advance(run(), market, now);
    const borrowerChanged = PawnShop.advanceBorrower(run(), market);
    if (changed || borrowerChanged) onStateChanged();
    if (!active()) return;
    if (changed) renderVisitor();
    if (borrowerChanged) renderBorrowers();
    const application = market.borrowers.offer;
    if (inBorrowers() && application?.state === 'open') {
      const funds = run().cash - reserved();
      $('borrower-quote').querySelector('[data-shop="pledge-issue"]').disabled = application.amount > funds;
      $('borrower-quote').querySelector('[data-shop="pledge-salvage"]').disabled = PawnLoans.SCRAP_OFFER > funds;
      $('borrower-quote').querySelector('[data-shop="pledge-buyout"]').disabled = !application.examined || PawnLoans.buyoutQuote(application) > funds;
    }
    renderClock(now);
    if (inBorrowers()) renderReputation();
    if (inCabinet() && cabinetFunds !== run().cash - reserved()) renderCabinet();
    if (inWorkshop()) {
      if (renderedFunds !== run().cash - reserved()) renderWorkshop(now);
      surface.refresh(now);
    }
  }

  function roundEnded(now) {
    PawnShop.visit(run(), market, now);
    if (!active()) return;
    renderVisitor();
    renderEmergency();
    renderClock(now);
    if (inWorkshop()) renderWorkshop(now);
    if (inVault()) renderVault();
  }

  function reset(now) {
    market = PawnShop.create(now);
    vaultRenderKey = null;
    shelfPage = 0;
    seenStamps.clear();
    editingId = null;
    selectedId = null;
    renderedJob = null;
    collectingId = null;
    announce('');
    setPane('shelves');
  }

  function edit(id) {
    const item = itemById(id);
    if (!item || working(item)) return;
    editingId = id;
    $('listing-title').textContent = item.listing ? '修改挂牌价' : '上架商品';
    $('listing-item').textContent = `${item.name} · ${item.condition.name} · 参考价 ${money(item.value)}`;
    $('collector-preset').hidden = !['rare', 'legend'].includes(item.grade.key) || !['perfect', 'pristine'].includes(item.condition.key);
    $('listing-error').textContent = '';
    $('listing-price').value = item.listing?.price ?? item.value;
    $('listing-dialog').showModal();
    $('listing-price').focus();
    $('listing-price').select();
  }

  function saleComplete(sale) {
    if (!sale) return;
    const repaid = onSale();
    announce(`已卖出 ${sale.count} 件，到账 ${money(sale.amount)}，实际盈亏 ${signed(sale.profit)}。${repaid ? ` 自动归还商会 ${money(repaid)}。` : ''}`, tone(sale.profit));
    render();
  }

  $('listing-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const item = itemById(editingId);
    if (!item || !PawnShop.setListing(run(), market, editingId, $('listing-price').valueAsNumber, performance.now())) {
      $('listing-error').textContent = '没有空展位，或挂牌价超出有效范围。';
      return;
    }
    $('listing-dialog').close();
    listed(item);
  });

  function listed(item) {
    onStateChanged();
    setCounter('retail');
    announce(`${item.name}已挂牌 ${money(item.listing.price)}。`);
    render();
  }

  function bankPreview() {
    const quote = PawnShop.bankQuote(run());
    if (!quote) return;
    $('bank-preview').textContent = `银行按市场参考总价的 70% 收走 ${quote.count} 件可急售库存（含可急售的挂牌商品），预计到账 ${money(quote.amount)}。`
      + (run().cash + quote.amount < openingBid ? ` 到账后仍不足 ${money(openingBid)} 起拍。` : '');
    $('bank-dialog').showModal();
  }

  document.addEventListener('click', (event) => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.shopTab) setPane(target.dataset.shopTab);
    if (target.dataset.priceFactor) {
      const item = itemById(editingId);
      if (item) {
        const base = target.dataset.priceBase === 'cost' ? Auction.invested(item) : item.value;
        $('listing-price').value = Math.max(1, Math.min(PawnShop.MAX_PRICE, Math.round(base * Number(target.dataset.priceFactor) / 100)));
      }
    }
    const action = target.dataset.shop;
    if (!action) return;
    const { id, quote } = target.dataset;
    const now = performance.now();
    if (action === 'collect') {
      const item = itemById(id);
      if (item && Museum.eligible(run(), item)) {
        collectingId = id;
        $('museum-preview').textContent = `${item.name}（参考价 ${money(item.value)}）将永久移入馆内展柜，并从库存与货架移除。`;
        $('museum-dialog').showModal();
      }
    }
    if (action === 'collect-confirm' && $('museum-dialog').open) {
      const item = Museum.collect(run(), collectingId);
      $('museum-dialog').close();
      if (item) {
        PawnShop.invalidate(market, item.id, now);
        onCollect();
      }
    }
    if (action === 'toggle-workshop') setPane(inWorkshop() ? 'shelves' : 'workshop');
    if (action === 'toggle-tools') setPane('tools');
    if (action === 'toggle-vault') setPane(inVault() ? 'shelves' : 'vault');
    if (action === 'open-vault') setPane('vault');
    if (action === 'open-borrowers') setPane('borrowers');
    if (action === 'open-retail') setPane('visitors');
    if (action === 'consign') onConsign(id);
    if (action === 'handbook') openHandbook();
    if (action === 'handbook-chapter') readChapter(Number(id));
    if (action === 'handbook-turn') readChapter(handbookIndex + Number(id));
    if (action === 'inspect-ticket') {
      selectedTicketId = Number(target.dataset.ticketId);
      if (renderTicketDetail()) ticketDialog.showModal();
    }
    if (action.startsWith('pledge-')) {
      const mode = action.slice('pledge-'.length);
      if (PawnShop.actOnPledge(run(), market, Number(quote), mode, reserved(), $('pledge-part')?.value)) {
        const state = market.borrowers.offer.state;
        if (mode === 'inspect') AuctionEffects.playInteraction('pawn-focus');
        if (state === 'pawned') AuctionEffects.playInteraction('pawn-stamp');
        if (mode === 'salvage' || mode === 'decline') AuctionEffects.playInteraction('pawn-paper');
        if (['pawned', 'salvaged', 'proved', 'bought'].includes(state)) onSpend();
        else onStateChanged();
        announce('');
        render();
        if (mode === 'inspect') $('borrower-quote').querySelector('.optics-field')?.focus({ preventScroll: true });
      } else if (mode === 'buyout') {
        announce('顾客拒绝了急售买断，仍可选择放款或婉拒。');
      } else if (mode === 'cite') {
        announce('先选定要指证的部位。');
      } else update(now);
    }
    if (action === 'supply-tool') {
      const owned = Boolean(run().equipment[id]);
      if (ProTools.supply(run(), id, reserved())) {
        announce(`${ProTools.catalog[id].name}${owned ? '已补给 1 次耗材' : '已装备'}。`);
        onSpend();
      }
      render();
    }
    if (action === 'inspect-quote') {
      if (ProTools.inspect(run(), market, Number(quote), now)) {
        AuctionEffects.playInteraction('pawn-focus');
        onStateChanged();
        renderVisitor();
        renderClock(now);
      } else update(now);
    }
    if (action === 'match-limits') {
      if (PawnShop.matchLimits(run(), market, Number(quote), now)) {
        onStateChanged();
        announce('挂牌价已调到这位顾客的预算上限，可确认成交。');
        render();
      } else update(now);
    }
    if (action === 'send-repair' || action === 'select-repair') {
      selectedId = run().workshopItemId = id;
      setPane('workshop');
      onStateChanged();
    }
    if (action === 'start-repair') {
      const job = Workshop.start(run(), id, target.dataset.method, now, reserved(), true, forgeConfig());
      if (job) {
        PawnShop.invalidate(market, id, now);
        announce('');
        onRepair(null, true);
      }
      render();
    }
    if (action === 'align-part') {
      const slider = target.parentElement.querySelector('input');
      const fit = Workshop.align(run().repair, Number(id), slider.valueAsNumber);
      if (fit) {
        target.textContent = fit.fixed ? '已精准' : `偏差 ${fit.error}`;
        target.dataset.fit = fit.fixed ? 'fixed' : 'offset';
        AuctionEffects.playInteraction(fit.fixed ? 'pawn-focus' : 'repair-scrub');
        onStateChanged();
        update(now);
      }
    }
    if (action === 'polish' || action === 'polish-help') surface.brush(action === 'polish-help');
    if (action === 'list-at-value' && PawnShop.setListing(run(), market, id, itemById(id)?.value, now)) listed(itemById(id));
    if (action === 'counter-discount' || action === 'counter-firm') {
      if (PawnShop.counter(run(), market, Number(quote), action.slice('counter-'.length), now)) {
        onStateChanged();
        renderVisitor();
        renderClock(now);
        $('shop-quote').querySelector('[data-shop="accept"]')?.focus({ preventScroll: true });
      } else update(now);
    }
    if (action === 'edit') edit(id);
    if (action === 'unlist' && PawnShop.unlist(run(), market, id, now)) {
      onStateChanged();
      announce(`${itemById(id).name}已下架。`);
      render();
    }
    if (action === 'accept') {
      const sale = PawnShop.accept(run(), market, Number(quote), now);
      if (sale) saleComplete(sale);
      else update(now);
    }
    if (action === 'decline') {
      if (PawnShop.decline(market, Number(quote), now)) {
        AuctionEffects.playInteraction('pawn-paper');
        onStateChanged();
        announce('已婉拒，等待下一位顾客。');
        renderVisitor();
        renderClock(now);
      } else update(now);
    }
    if (action === 'bank') bankPreview();
    if (action === 'bank-confirm' && $('bank-dialog').open) {
      const sale = PawnShop.bankSale(run(), market, now);
      $('bank-dialog').close();
      saleComplete(sale);
    }
  });

  function selectWorkshop(id) {
    if (!itemById(id)) return false;
    selectedId = run().workshopItemId = id;
    setPane('workshop');
    return true;
  }

  return { setPane, selectWorkshop, render, update, roundEnded, reset, get market() { return market; } };
}
