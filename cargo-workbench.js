'use strict';

const CargoWorkbench = ((auction) => {
  const packages = {
    velvet: '丝绒窄盒', hard: '防震护角箱', slats: '麻绳木条箱',
    drum: '生锈杂物箱', drape: '罩布高件', sack: '鼓囊布袋', warning: '红封警示黑箱',
  };
  const covers = ['旧防水帆布', '扁旧纸箱', '捆绑断木条'];

  function shapeFor(item) {
    if (item.contraband) return 'warning';
    if (item.icon === 'vase') return 'drape';
    if (['watch', 'gem', 'jewel', 'diamond'].includes(item.icon)) return 'velvet';
    if (['camera', 'radio', 'clock'].includes(item.icon)) return 'hard';
    if (['picture', 'book'].includes(item.icon)) return 'slats';
    return item.icon === 'chair' || item.icon === 'box' ? 'sack' : 'drum';
  }

  function layout(round) {
    const rows = round.cargo?.pallets ?? [{ id: '', slots: round.items.map((_, index) => index) }];
    return rows.flatMap(({ id, slots }, lane) => {
      const front = Math.ceil(slots.length / 2);
      const back = slots.length - front;
      return slots.map((index, position) => {
        const item = round.items[index];
        const isFront = position >= back;
        const count = isFront ? front : back;
        const column = isFront ? position - back : position;
        const seed = ((round.number * 31 + index * 17 + (item.icon?.length ?? 0) * 7) % 13 - 6) / 6;
        // Keep each row within its aisle, with enough space to target packages on a phone.
        const within = (column + .5) / count;
        const x = id ? lane * 50 + 6 + 38 * within + seed * 1.7 : 10 + 80 * within + seed * 3;
        const y = (isFront ? 70 : 37) + seed * 5;
        const shape = shapeFor(item);
        return { index, id, x, y, shape, label: packages[shape], cover: (round.number + index * 2) % covers.length };
      });
    });
  }

  function lookBack(round) {
    if (round.phase !== 'done' || round.leader === 'you') return null;
    const usable = round.items.filter((item) => !item.contraband);
    const best = usable.reduce((top, item) => !top || item.value > top.value ? item : top, null);
    const market = usable.reduce((total, item) => total + item.value, 0);
    const seized = round.items.some((item) => item.contraband);
    const fine = seized && round.leader ? Math.ceil(round.price * 3 / 10) : 0;
    const net = round.leader ? market - round.price - (round.venue.fee ?? 0) - fine : null;
    return { leader: round.leader, price: round.leader ? round.price : 0, market, net, seized, fine,
      scrapOnly: usable.length > 0 && usable.every((item) => item.grade.key === 'scrap'),
      best: best ? { name: best.name, icon: best.icon, value: best.value, grade: { ...best.grade } } : null };
  }

  function coverCleared(round, index) {
    return round.revealed.has(index) || (round.search?.cleared ?? []).includes(index);
  }

  function clearCover(round, index) {
    if (round.phase !== 'reveal' || round.leader !== 'you' || !round.items[index] || coverCleared(round, index)) return false;
    const search = round.search ??= {};
    (search.cleared ??= []).push(index);
    auction.exposeCache(round, index);
    return true;
  }

  function palletOpen(round, pallet) {
    return (round.search?.pallets ?? []).includes(pallet.id) || pallet.slots.some((index) => round.revealed.has(index));
  }

  function openPallet(round, pallet) {
    if (round.phase !== 'reveal' || round.leader !== 'you' || !round.cargo?.pallets.includes(pallet) || palletOpen(round, pallet)) return false;
    const search = round.search ??= {};
    (search.pallets ??= []).push(pallet.id);
    return true;
  }

  return { layout, lookBack, coverCleared, clearCover, palletOpen, openPallet, covers };
})(typeof module !== 'undefined' && module.exports ? require('./auction.js') : Auction);

if (typeof module !== 'undefined' && module.exports) module.exports = CargoWorkbench;

function installCargoDrag(container, selector, onDrag) {
  let stroke = null;
  container.addEventListener('pointerdown', (event) => {
    const control = event.target.closest(selector);
    if (!control || control.disabled || event.button !== 0 || stroke) return;
    stroke = { control, id: event.pointerId, x: event.clientX, y: event.clientY };
    control.setPointerCapture(event.pointerId);
  });
  container.addEventListener('pointerup', (event) => {
    if (event.pointerId !== stroke?.id) return;
    const start = stroke;
    stroke = null;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 18) return;
    // Browsers can still dispatch a click to the captured control after a drag.
    const swallow = (click) => { click.preventDefault(); click.stopImmediatePropagation(); };
    start.control.addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => start.control.removeEventListener('click', swallow, true), 0);
    onDrag(start.control, event);
  });
  container.addEventListener('pointercancel', () => { stroke = null; });
}

function installCargoTouchTaps(container, selector) {
  let tap, handled;
  const traveled = (event) => Math.hypot(event.clientX - tap.x, event.clientY - tap.y);
  // A tap following a sweep may lose its synthesized click on mobile. Handle the primary contact once.
  container.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    handled = null;
    const button = event.target.closest(selector);
    tap = button && !button.disabled ? { id: event.pointerId, button, x: event.clientX, y: event.clientY } : null;
  });
  container.addEventListener('pointermove', (event) => {
    if (event.pointerId === tap?.id && traveled(event) >= 10) tap = null;
  });
  container.addEventListener('pointercancel', (event) => { if (event.pointerId === tap?.id) tap = null; });
  container.addEventListener('pointerup', (event) => {
    if (event.pointerId !== tap?.id) return;
    const { button } = tap;
    const activate = button.isConnected && !button.disabled && traveled(event) < 10;
    tap = null;
    if (!activate) return;
    handled = event.pointerId;
    button.click();
  });
  container.addEventListener('click', (event) => {
    if (event.isTrusted && event.pointerType === 'touch' && event.pointerId === handled) {
      handled = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}
