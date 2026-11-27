'use strict';

const CollectibleArt = (() => {
  const sprites = ['vase', 'picture', 'watch', 'book', 'camera', 'gold'];
  const grades = ['scrap', 'common', 'fine', 'rare', 'legend'];

  function markup(item, icon) {
    const category = /珠宝|黄金|金面具|印玺|金饰|足金|翡翠|玉石|玉牌|金项链/.test(item.name) ? 'gold' : item.icon;
    const grade = grades.includes(item.grade?.key) ? item.grade.key : 'common';
    const artwork = sprites.includes(category) && !item.contraband
      ? `<span class="case-art art-${category}"></span>`
      : `<span class="collectible-emblem">${icon(item.contraband ? 'lock' : ['chair', 'radio'].includes(category) ? category : 'box')}</span>`;
    return `<span class="collectible-visual collectible-${grade}" aria-hidden="true">${artwork}</span>`;
  }

  return { markup };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CollectibleArt;
