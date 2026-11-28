'use strict';

const CollectibleArt = (() => {
  const sprites = ['vase', 'picture', 'watch', 'book', 'camera', 'gold'];
  const grades = ['scrap', 'common', 'fine', 'rare', 'legend'];
  const atlas = [
    'furniture', 'radio', 'vehicle', 'jade', 'jewel', 'toolbox', 'salvage', 'sealed',
    'bust', 'silver', 'lamp', 'model', 'carbon', 'suspension', 'gauge', 'clock',
  ];

  function categoryOf(item) {
    const name = item.name ?? '';
    if (item.contraband) return name.includes('违禁品') ? 'sealed' : 'lock';
    if (/碳纤维/.test(name)) return 'carbon';
    if (/悬架|减震/.test(name)) return 'suspension';
    if (/仪表/.test(name)) return 'gauge';
    if (/轮毂|名车|车件/.test(name)) return 'vehicle';
    if (/玉牌|手镯|玉坠/.test(name)) return 'jade';
    if (/项链|腕饰|首饰|耳坠/.test(name)) return 'jewel';
    if (/工具箱/.test(name)) return 'toolbox';
    if (/台灯/.test(name)) return 'lamp';
    if (/座钟|台钟/.test(name)) return 'clock';
    if (/雕塑|胸像/.test(name)) return 'bust';
    if (/纯银|银质|银胎/.test(name)) return 'silver';
    if (/手办|模型/.test(name)) return 'model';
    if (/珠宝|黄金|金面具|印玺|金饰|足金|翡翠|玉石/.test(name)) return 'gold';
    if (name && item.icon === 'chair') return 'furniture';
    if (name && item.icon === 'box') return 'salvage';
    return item.icon;
  }

  function markup(item, icon) {
    const category = categoryOf(item);
    const tile = category === 'radio' && !item.name ? -1 : atlas.indexOf(category);
    const grade = grades.includes(item.grade?.key) ? item.grade.key : 'common';
    const artwork = tile >= 0
      ? `<span class="relic-art" data-relic="${category}" style="--relic-x:${tile % 4 / 3 * 100}%;--relic-y:${Math.floor(tile / 4) / 3 * 100}%"></span>`
      : sprites.includes(category)
      ? `<span class="case-art art-${category}"></span>`
      : `<span class="collectible-emblem">${icon(item.contraband ? 'lock' : ['chair', 'radio'].includes(category) ? category : 'box')}</span>`;
    return `<span class="collectible-visual collectible-${grade}" aria-hidden="true">${artwork}</span>`;
  }

  return { markup };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CollectibleArt;
