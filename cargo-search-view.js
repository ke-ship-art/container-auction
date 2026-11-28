'use strict';

function createCargoSearchView({ root, run, money, signed, artwork, nameOf, onCover, onPallet, onPackage, onScrap, onRepair }) {
  let round, selected, layout = [];
  const slot = (index) => root.querySelector(`[data-slot="${index}"]`);
  const stockAt = (index) => run().inventory.find(({ id }) => id === `${round.number}-${index + 1}`);

  function bayMarkup(entry) {
    const { index, x, y, shape, cover, label, id } = entry;
    const openingShape = shape === 'drape' ? 'slats' : shape;
    const packageLabel = shape === 'drape' ? '麻绳木条箱' : label;
    const heavy = round.cache?.index === index;
    const coverLabel = heavy ? '压仓旧货' : CargoWorkbench.covers[cover];
    return `<div class="cargo-slot" data-slot="${index}" data-lane="${id}" style="--cargo-x:${x}%;--cargo-y:${y}%;--depth:${y < 58 ? .86 : 1}">
      <button type="button" class="cargo-object" data-item="${index}" aria-label="拆开${packageLabel}">
        <span class="cargo-body shape-${openingShape}"></span><span class="cargo-mini" aria-hidden="true" hidden></span><span class="cargo-label">${packageLabel}</span>
      </button>
      <button type="button" class="cargo-cover cover-${heavy ? 2 : cover}" data-cover="${index}" aria-label="拨开${coverLabel}">
        <span>${coverLabel}</span>
      </button><span class="cargo-debris" aria-hidden="true"></span>
    </div>`;
  }

  function prepare(next) {
    round = next;
    selected = [...round.revealed].at(-1);
    root.className = 'cards cargo-workbench';
    if (round.leader !== Auction.YOU) { renderLookBack(); return; }
    layout = CargoWorkbench.layout(round);
    root.innerHTML = `<section class="cargo-floor" aria-label="集装箱内舱" ${round.cargo ? 'data-marine' : ''}>
      <p class="floor-instructions">${round.cargo ? '撕开托膜，再拨开杂物查包' : '拨开掩体，逐件拆包'}</p>
      ${(round.cargo?.pallets ?? []).map(({ id }) => `<section class="search-zone" data-zone="${id}" aria-label="${id} 托">
        <div class="search-zone-heading"><b>${id} 托</b><div class="pallet-readings"></div></div>
        <button type="button" data-pallet="${id}" aria-label="撕开 ${id} 托防雨膜"><span>划开防雨膜</span></button></section>`).join('')}
      ${layout.map(bayMarkup).join('')}
    </section>
    <aside class="loot-bench" aria-label="现场鉴定台"><div id="loot-specimen" aria-live="polite"></div>
      <div class="cargo-choice" id="cargo-choice" aria-live="polite" hidden></div>
      <button type="button" class="button secondary scrap-basket" id="scrap-basket" disabled>废品回收筐</button>
      <p class="loot-notice" role="status" hidden></p>
    </aside>`;
  }

  function renderLookBack() {
    const report = CargoWorkbench.lookBack(round);
    if (!report) { root.replaceChildren(); return; }
    const { best, net, market, scrapOnly, leader, price, seized, fine } = report;
    const title = seized ? '箱底撞上红封 · 海关查封'
      : !leader ? '流拍后盘点' : net < 0 ? '躲坑成功' : net > 0 ? '捡漏痛失' : '本箱估值持平';
    const winner = leader ? `${nameOf(leader)}以 ${money(price)} 拍走这箱` : '这箱无人举牌';
    const description = scrapOnly ? '打开后是一整箱废旧物件。'
      : best ? `底层参考价最高的物件是「${best.name}」。` : '箱内没有可出售的货物。';
    root.innerHTML = `<section class="missed-lot">
      <div class="missed-display">${best ? artwork(best) : '<span class="cargo-body shape-warning"></span>'}</div>
      <div><h3>${title}</h3><p>${winner}。${description}</p>
      ${best ? `<p>${best.grade.name} · 单件参考价 <b class="money">${money(best.value)}</b></p>` : ''}
      <dl><div><dt>全箱可售参考价</dt><dd>${money(market)}</dd></div>
      ${net === null ? '' : `<div><dt>买家估算差额</dt><dd class="${net >= 0 ? 'positive' : 'negative'}">${signed(net)}</dd></div>`}</dl>
      ${seized ? `<p class="negative">箱内有违禁品${leader ? ` · 估算由买家承担 ${money(fine)} 罚款` : ' · 未成交，无罚款'}。</p>` : ''}
      ${round.opponentOutcome ? `<p class="${round.opponentOutcome.delta < 0 ? 'negative' : 'positive'}">${round.opponentOutcome.trapped ? '「这次算我栽了。」 · 已记住你的诱抬' : '对手转手后资金变动'} ${signed(round.opponentOutcome.delta)}</p>` : ''}</div></section>`;
  }

  function sync(busy) {
    if (round?.leader !== Auction.YOU) return;
    const manifests = ProTools.surveyDetails(round, 'manifest')?.pallets;
    const temperatures = ProTools.surveyDetails(round, 'thermal')?.pallets;
    for (const pallet of round.cargo?.pallets ?? []) {
      const zone = root.querySelector(`[data-zone="${pallet.id}"]`);
      const open = CargoWorkbench.palletOpen(round, pallet);
      const tear = zone.querySelector('button');
      zone.classList.toggle('film-open', open);
      tear.disabled = busy || open;
      const manifest = manifests?.find(({ id }) => id === pallet.id)?.label ?? (open ? MarineCargo.palletManifest(round, pallet) : null);
      const thermal = temperatures?.find(({ id }) => id === pallet.id);
      const reading = zone.querySelector('.pallet-readings');
      if (thermal) zone.dataset.heat = thermal.temperature;
      const labels = [manifest && `<small data-reading="manifest">${manifest}</small>`, (thermal || open)
        && `<small data-reading="thermal">${thermal?.label ?? pallet.reading}</small>`].filter(Boolean).join('');
      if (reading.innerHTML !== labels) reading.innerHTML = labels;
    }
    for (const entry of layout) {
      const bay = slot(entry.index);
      const cover = bay.querySelector('[data-cover]');
      const object = bay.querySelector('[data-item]');
      const revealed = round.revealed.has(entry.index);
      const cleared = CargoWorkbench.coverCleared(round, entry.index);
      const pallet = round.cargo?.pallets.find(({ id }) => id === entry.id);
      const blocked = pallet && !CargoWorkbench.palletOpen(round, pallet);
      bay.classList.toggle('rummaged', cleared);
      bay.classList.toggle('unpacked', revealed);
      object.disabled = Boolean(blocked || (!revealed && (busy || !cleared)));
      cover.disabled = Boolean(blocked || busy || cleared);
      object.setAttribute('aria-pressed', String(revealed && selected === entry.index));
      if (revealed) {
        const stock = stockAt(entry.index);
        const item = stock ?? round.items[entry.index];
        const label = item.contraband ? '封缴黑箱' : item.name;
        const status = round.redSeal?.state === 'intercepted' ? '查封' : item.contraband ? (round.redSeal?.state === 'escaped' ? '已结清' : '查封') : !stock ? '已移出' : item.listing ? '已上架' : '在仓';
        const tag = item.contraband ? status : `${money(item.value)} · ${status}`;
        object.setAttribute('aria-label', `查看${label} · ${tag}`);
        object.title = label;
        const caption = object.querySelector('.cargo-label');
        const plaque = item.contraband ? status : `<b class="money">${money(item.value)}</b><span>${status}</span>`;
        if (caption.innerHTML !== plaque) caption.innerHTML = plaque;
        const mini = object.querySelector('.cargo-mini');
        const preview = artwork(item);
        if (mini.innerHTML !== preview) mini.innerHTML = preview;
        mini.hidden = false;
        bay.dataset.grade = item.grade.key;
      } else if (round.cache?.index === entry.index) {
        const state = round.cache.state;
        if (state !== 'buried') {
          object.querySelector('.cargo-label').textContent = state === 'locked' ? '三位拨盘保险匣' : '暗格密匣';
          object.setAttribute('aria-label', state === 'locked' ? '暗格保险匣，前往鉴定台开锁' : '拆开暗格密匣');
          bay.dataset.cache = state;
        }
      }
    }
    renderChoice(busy);
    renderSpecimen();
  }

  function renderChoice(busy) {
    const pane = root.querySelector('#cargo-choice');
    const seal = round.redSeal;
    const cache = round.cache;
    const mode = seal?.state === 'pending' ? 'red' : cache?.state === 'locked' && round.phase === 'reveal' ? 'lock' : '';
    pane.hidden = !mode;
    if (pane.dataset.mode !== mode) {
      pane.dataset.mode = mode;
      pane.innerHTML = mode === 'red'
        ? '<h3>红封危机 <time id="red-seal-clock" aria-label="自动封存倒计时"></time></h3><p>超时自动封存。冒险回款 2.25 倍，72% 概率罚没全箱并封禁。</p><div><button type="button" class="button primary" data-action="red-shroud">盖布封存 · 罚 12%</button><button type="button" class="button secondary" data-action="red-risk">走暗线 · 赌回款</button></div>'
        : mode === 'lock' ? `<h3>发现夹层 · 三位拨盘</h3><p>门签：年份 ${cache.year} · 货号 ${round.number}。两位年尾接货号末位，也可长按稳撬。</p><div><input id="cache-code" aria-label="三位拨盘密码" inputmode="numeric" maxlength="3" placeholder="•••"><button type="button" class="button primary" data-action="cache-dial">试锁</button><button type="button" class="button secondary" data-action="cache-pry">稳撬</button><button type="button" class="button quiet" data-action="cache-force">强撬 · 伤货</button></div>` : '';
    }
    pane.querySelectorAll('button').forEach((control) => { control.disabled = busy; });
    const pry = pane.querySelector('[data-action="cache-pry"]');
    if (pry) pry.textContent = `稳撬 ${cache.force}/3`;
  }

  function renderSpecimen() {
    const pane = root.querySelector('#loot-specimen');
    const basket = root.querySelector('#scrap-basket');
    const stock = round.revealed.has(selected) ? stockAt(selected) : null;
    const item = round.revealed.has(selected) ? stock ?? round.items[selected] : null;
    const quote = stock ? PawnShop.scrapQuote(run(), round, stock.id) : null;
    const repair = stock && !run().repair && worthwhileRepair(stock);
    let html = '<h3>鉴定台</h3><p>拆开的货包在这里过秤、验货。</p>';
    if (item?.contraband) html = `${artwork(item)}<h3>违禁品已查封</h3><p class="negative">海关罚款 ${money(round.seizure?.fine ?? 0)}</p>`;
    else if (item) {
      const cost = Auction.itemCost(round, selected);
      html = `<div class="specimen-art grade-${item.grade.key}">${artwork(item)}</div>
        <p class="specimen-rarity grade-${item.grade.key}">${item.grade.name} · ${item.condition.name}</p>
        <h3>${item.name}</h3><dl><div><dt>参考价</dt><dd>${money(item.value)}</dd></div><div><dt>分摊成本</dt><dd>${money(cost)}</dd></div></dl>
        ${!stock ? '<p class="muted">物品已移出仓库。</p>' : ''}
        ${repair ? `<div class="specimen-prospect"><button class="button specimen-repair" type="button" data-repair-item="${selected}">${repair.discovery ? '泥垢下疑似暗藏款 · 擦拭鉴真' : `送修预期增至 ${money(repair.value)}`}</button>
          <small>扣除修复费后，估值净增 ${money(repair.lift)}</small></div>` : ''}`;
    }
    if (pane.innerHTML !== html) pane.innerHTML = html;
    basket.disabled = !quote;
    basket.textContent = quote ? `投入回收筐 · ${money(quote.amount)}` : '现场废品回收筐';
    basket.title = '收购本箱已入仓的未挂牌废品，支付参考价的 75%（向下取整）';
  }

  function select(index) {
    if (!round.revealed.has(index)) return;
    const changed = selected !== index;
    selected = index;
    if (changed) {
      const pane = root.querySelector('#loot-specimen');
      pane.classList.remove('specimen-pop');
      void pane.offsetWidth;
      pane.classList.add('specimen-pop');
    }
  }

  function notice(text) {
    const note = root.querySelector('.loot-notice');
    note.textContent = text;
    note.hidden = !text;
  }

  function burstItem(index) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const item = round.items[index];
    if (item.contraband) return;
    const pop = document.createElement('span');
    pop.className = 'cargo-find grade-' + item.grade.key;
    pop.setAttribute('aria-hidden', 'true');
    pop.innerHTML = artwork(item);
    const bay = slot(index);
    bay.append(pop);
    pop.addEventListener('animationend', (event) => { if (event.target === pop) pop.remove(); });
    setTimeout(() => pop.remove(), 900);
  }

  function hitTarget(target) {
    if (target.hasAttribute('data-cover')) onCover(Number(target.dataset.cover));
    else if (target.hasAttribute('data-pallet')) onPallet(target.dataset.pallet);
    else if (target.hasAttribute('data-item')) onPackage(Number(target.dataset.item));
    else if (target.hasAttribute('data-repair-item')) onRepair(stockAt(Number(target.dataset.repairItem))?.id);
    else if (target.id === 'scrap-basket') onScrap(stockAt(selected)?.id);
  }

  const controls = '[data-cover], [data-pallet], [data-item], [data-repair-item], #scrap-basket';
  root.addEventListener('click', (event) => {
    const target = event.target.closest(controls);
    if (target && !target.disabled) hitTarget(target);
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.id === 'cache-code') {
      event.preventDefault();
      root.querySelector('[data-action="cache-dial"]:enabled')?.click();
    }
  });
  installCargoDrag(root, '[data-cover], [data-pallet], [data-item]', (target, event) => {
    if (target.hasAttribute('data-item') && round.revealed.has(Number(target.dataset.item))) {
      const basket = root.querySelector('#scrap-basket').getBoundingClientRect();
      if (event.clientX >= basket.left && event.clientX <= basket.right && event.clientY >= basket.top && event.clientY <= basket.bottom) {
        onScrap(stockAt(Number(target.dataset.item))?.id);
        return;
      }
    }
    hitTarget(target);
  });

  return { prepare, sync, select, slot, notice, burstItem };
}
