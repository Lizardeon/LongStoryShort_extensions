// ==UserScript==
// @name         LSS · Инвентарь-тетрис
// @namespace    https://longstoryshort.app/
// @version      5.3.4
// @description  Превращает раздел «Снаряжение» листа персонажа Long Story Short в инвентарь-тетрис: бумажная кукла, сетка, перетаскивание, поворот, встроенные иконки и картинки предметов.
// @author       Lizardeon & DSHarness
// @match        *://longstoryshort.app/characters/*
// @match        *://*.longstoryshort.app/characters/*
// @downloadURL  https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-Tetris_Inventory.user.js
// @updateURL    https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-Tetris_Inventory.user.js
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  if (window.__LSS_INV_TETRIS__) return;
  window.__LSS_INV_TETRIS__ = true;

  /* =========================================================================
     1. Константы и настройки
     ========================================================================= */

  const VERSION = '5.3.3';
  const CFG = {
    gap: 2,          // толщина «чернильных» линий между клетками, px
    rows: 5,         // высота сумки в клетках
    baseCols: 4,     // колонки при силе 8
    cellMin: 18,
    cellMax: 58
  };

  // Слоты бумажной куклы. col/row — позиции в сетке 11×6 (как в макете),
  // w/h — сколько клеток влезает в слот. Тип предмета роли не играет: важно лишь,
  // помещается ли он по размеру (можно повернуть).
  const SLOTS = [
    { key: 'hand1', label: 'Рука 1',   w: 2, h: 4, col: '1 / 3',   row: '1 / 5' },
    { key: 'head',  label: 'Голова',   w: 2, h: 2, col: '3 / 5',   row: '1 / 3' },
    { key: 'hands', label: 'Перчатки', w: 2, h: 2, col: '3 / 5',   row: '3 / 5' },
    { key: 'torso', label: 'Тело',     w: 3, h: 4, col: '5 / 8',   row: '1 / 5' },
    { key: 'neck',  label: 'Шея',      w: 2, h: 1, col: '8 / 10',  row: '1 / 2' },
    { key: 'ring1', label: 'Кольцо 1', w: 1, h: 1, col: '8 / 9',   row: '2 / 3' },
    { key: 'ring2', label: 'Кольцо 2', w: 1, h: 1, col: '9 / 10',  row: '2 / 3' },
    { key: 'feet',  label: 'Ноги',     w: 2, h: 2, col: '8 / 10',  row: '3 / 5' },
    { key: 'hand2', label: 'Рука 2',   w: 2, h: 4, col: '10 / 12', row: '1 / 5' },
    { key: 'waist', label: 'Пояс',     w: 2, h: 1, col: '4 / 6',   row: '5 / 5' },
    { key: 'cloak', label: 'Одежда',   w: 2, h: 1, col: '7 / 9',   row: '5 / 5' }
  ];
  const SLOT_BY_KEY = Object.fromEntries(SLOTS.map(s => [s.key, s]));

  // предмет подходит слоту, если влезает по размеру (в любой ориентации)
  function slotFits(slotKey, w, h) {
    const s = SLOT_BY_KEY[slotKey];
    if (!s) return false;
    return (w <= s.w && h <= s.h) || (h <= s.w && w <= s.h);
  }

  function fitSlotFor(item) {
    return SLOTS.find(s => !equippedAt(s.key) && slotFits(s.key, item.w, item.h)) || null;
  }

  /* =========================================================================
     2. Иконки: встроенный набор (без сети и сторонних подключений)
     Строка списка: [системное название (англ.), рус. название, svg path].
     Чтобы добавить свою иконку, допишите строку в ICONS.
     ========================================================================= */

  const ICONS = [
	  ['sword', 'меч', '<path d="M3 19l2 2M4 20l4-4M5 13l6 6M6.5 14.5 18 3h3V6L9.5 17.5"/>'],
      ['swords', 'два меча', '<path d="M5 21 3 19m1 1 3-3m2 1-4-4M17.5 9.5 21 6V3H18L14.5 6.5M21 19l-2 2m1-1-4-4m3-3-6 6m4.5-4.5L6 3H3V6L14.5 17.5"/>'],
	  ['axe', 'топор', '<path d="m14 12-8.5 8.5a2.12 2.12 0 11-3-3L11 9m4 4L9 7l4-4 6 6h3a8 8 0 01-7 7z"/>'],
	  ['bow-arrow', 'лук', '<path d="M17 3h4v4m-2.425 4.082a13 13 0 0 1 1.048 9.027a1.17 1.17 0 0 1-1.914.597L14 17m-7-7L3.29 6.29a1.17 1.17 0 0 1 .6-1.91a13 13 0 0 1 9.03 1.05M7 14a1.7 1.7 0 0 0-1.207.5l-2.646 2.646A.5.5 0 0 0 3.5 18H5a1 1 0 0 1 1 1v1.5a.5.5 0 0 0 .854.354L9.5 18.207A1.7 1.7 0 0 0 10 17v-2a1 1 0 0 0-1-1zm2.707.293L21 3"/>'],
      ['target', 'мишень', '<path d="M2 12a10 10 0 1020 0A10 10 0 102 12Zm4 0a6 6 0 1012 0A6 6 0 106 12Zm4 0a2 2 0 104 0 2 2 0 10-4 0Z"/>'],
      ['hammer', 'молот', '<path d="M15 12 6.627 20.373a1 1 0 11-3-3L12 9m6 6 4-4m-.5.5-1.914-1.914A2 2 0 0119 8.172V7L16.74 4.74A6 6 0 0012.538 2.984L9 2.96l.92.82A6.18 6.18 0 0112 8.4V10l2 2h1.172a2 2 0 011.414.586L18.5 14.5"/>'],
      ['pickaxe', 'кирка', '<path d="M14.531 12.469 6.619 20.38a1 1 0 11-3-3l7.912-7.912m4.155-5.154A12.5 12.5 0 005.461 2.958 1 1 0 005.58 4.71a22 22 0 016.318 3.393M17.7 3.7a1 1 0 00-1.4 0l-4.6 4.6a1 1 0 000 1.4l2.6 2.6a1 1 0 001.4 0l4.6-4.6a1 1 0 000-1.4zm1.986 4.614a12.501 12.501 0 011.356 10.225 1 1 0 01-1.751-.119 22 22 0 00-3.393-6.319"/>'],
      ['shield', 'щит', '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 01-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 011-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 011.52 0C14.51 3.81 17 5 19 5a1 1 0 011 1z"/>'],
      ['hard-hat', 'шлем', '<path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5m0-4a6 6 0 0 1 6 6v3M4 15v-3a6 6 0 0 1 6-6"/><rect width="20" height="4" x="2" y="15" rx="1"/>'],
      ['shirt', 'рубаха', '<path d="M20.38 3.46L16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23"/>'],
      ['hand', 'перчатка', '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2m0 4V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2m0 4.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>'],
      ['glasses', 'очки', '<circle cx="6" cy="15" r="4"/><circle cx="18" cy="15" r="4"/><path d="M14 15a2 2 0 0 0-2-2a2 2 0 0 0-2 2m-7.5-2L5 7c.7-1.3 1.4-2 3-2m13.5 8L19 7c-.7-1.3-1.5-2-3-2"/>'],
      ['gem', 'самоцвет', '<path d="M10.5 3L8 9l4 13l4-13l-2.5-6"/><path d="M17 3a2 2 0 0 1 1.6.8l3 4a2 2 0 0 1 .013 2.382l-7.99 10.986a2 2 0 0 1-3.247 0l-7.99-10.986A2 2 0 0 1 2.4 7.8l2.998-3.997A2 2 0 0 1 7 3zM2 9h20"/>'],
      ['coins', 'монеты', '<path d="M6.264 10.256a6 6 0 107.48 7.48"/><circle cx="16" cy="8" r="6"/>'],
      ['flask-conical', 'зелье', '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2M6.453 15h11.094M8.5 2h7"/>'],
      ['flask-round', 'склянка', '<path d="M10 2v6.292a7 7 0 1 0 4 0V2M5 15h14M8.5 2h7"/>'],
      ['scroll-text', 'свиток', '<path d="M15 12h-5m5-4h-5m9 9V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>'],
      ['book', 'книга', '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>'],
      ['book-open', 'открытая книга', '<path d="M12 5v16m8.001-2A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2a5 5 0 0 1 4-2z"/>'],
      ['notebook', 'записи', '<path d="M2 6h4m-4 4h4m-4 4h4m-4 4h4"/><rect width="16" height="20" x="4" y="2" rx="2"/><path d="M16 2v20"/>'],
      ['key', 'ключ', '<path d="m2 21l9.6-9.6m-4.1 4.1l2.3 2.3a1 1 0 0 1 0 1.4l-2.1 2.1a1 1 0 0 1-1.4 0L4 19"/><circle cx="15.5" cy="7.5" r="5.5"/>'],
      ['backpack', 'рюкзак', '<path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zm4 0h8m-8 8h8"/><path d="M8 22v-6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v6M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/>'],
      ['package', 'свёрток', '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73zm1 .27V12"/><path d="M3.29 7L12 12l8.71-5M7.5 4.27l9 5.15"/>'],
      ['box', 'ящик', '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7l8.7 5l8.7-5M12 22V12"/>'],
      ['archive', 'сундук', '<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8m-10 4h4"/>'],
      ['briefcase', 'портфель', '<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>'],
      ['compass', 'компас', '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76l-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"/>'],
      ['map', 'карта', '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0zm.894.211v15M9 3.236v15"/>'],
      ['tent', 'палатка', '<path d="M3.5 21L14 3m6.5 18L10 3m5.5 18L12 15l-3.5 6M2 21h20"/>'],
      ['bed', 'спальник', '<path d="M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9"/>'],
      ['flame', 'огонь', '<path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0a5 5 0 0 1 1-3a1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"/>'],
      ['droplet', 'капля', '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5S5 13 5 15a7 7 0 0 0 7 7"/>'],
      ['snowflake', 'лёд', '<path d="m10 20l-1.25-2.5L6 18m4-14L8.75 6.5L6 6m8 14l1.25-2.5L18 18M14 4l1.25 2.5L18 6"/><path d="m17 21l-3-6h-4m7-12l-3 6l1.5 3M2 12h6.5L10 9m10 1l-1.5 2l1.5 2"/><path d="M22 12h-6.5L14 15M4 10l1.5 2L4 14m3 7l3-6l-1.5-3M7 3l3 6h4"/>'],
      ['bone', 'кость', '<path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5a.5.5 0 0 1-.5-.5a2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z"/>'],
      ['skull', 'череп', '<path d="m12.5 17l-.5-1l-.5 1z"/><path d="M15 22a1 1 0 0 0 1-1v-1a2 2 0 0 0 1.56-3.25a8 8 0 1 0-11.12 0A2 2 0 0 0 8 20v1a1 1 0 0 0 1 1z"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="12" r="1"/>'],
      ['wand-sparkles', 'жезл', '<path d="m21.64 3.64l-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72M14 7l3 3M5 6v4m14 4v4M10 2v2M7 8H3m18 8h-4M11 3H9"/>'],
      ['sparkles', 'искры', '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594zM20 2v4m2-2h-4"/><circle cx="4" cy="20" r="2"/>'],
      ['star', 'звезда', '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>'],
      ['heart', 'сердце', '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676a.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/>'],
      ['leaf', 'лист', '<path d="M11 20a10 10 0 0 0 10-10a25.9 25.9 0 0 0-1.04-7.281a1 1 0 0 0-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0 0 11 20"/><path d="M2 21a5 5 0 0 1 2.911-4.544C7.613 15.212 8.351 15.24 11 13"/>'],
      ['feather', 'перо', '<path d="M14.086 18.412A2 2 0 0 1 12.67 19H5v-7.672a2 2 0 0 1 .586-1.414L11.75 3.75a6 6 0 1 1 8.49 8.49zM16 8L2 22m15.488-7H9"/>'],
      ['anchor', 'якорь', '<path d="M12 6v16m7-9l2-1a9 9 0 0 1-18 0l2 1m4-2h6"/><circle cx="12" cy="4" r="2"/>'],
      ['link', 'цепь', '<path d="m11 6l1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13m-5 5l-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11m3 4l6-6"/>'],
      ['lock', 'замок', '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>'],
      ['lock-open', 'открытый замок', '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/>'],
      ['weight', 'гиря', '<circle cx="12" cy="5" r="3"/><path d="M6.5 8a2 2 0 0 0-1.905 1.46L2.1 18.5A2 2 0 0 0 4 21h16a2 2 0 0 0 1.925-2.54L19.4 9.5A2 2 0 0 0 17.48 8Z"/>'],
      ['scale', 'весы', '<path d="M12 3v18m7-13l3 8a5 5 0 0 1-6 0zV7"/><path d="M3 7h1a17 17 0 0 0 8-2a17 17 0 0 0 8 2h1M5 8l3 8a5 5 0 0 1-6 0zV7m2 14h10"/>'],
      ['apple', 'яблоко', '<path d="M12 6.528V3a1 1 0 0 1 1-1"/><path d="M18.237 21A15 15 0 0 0 22 11a6 6 0 0 0-10-4.472A6 6 0 0 0 2 11a15.1 15.1 0 0 0 3.763 10a3 3 0 0 0 3.648.648a5.5 5.5 0 0 1 5.178 0A3 3 0 0 0 18.237 21"/>'],
      ['beef', 'мясо', '<path d="M16.4 13.7A6.5 6.5 0 1 0 6.28 6.6c-1.1 3.13-.78 3.9-3.18 6.08A3 3 0 0 0 5 18c4 0 8.4-1.8 11.4-4.3"/><path d="m18.5 6l1.754 3.5a6.48 6.48 0 0 1-1.854 8.2C15.4 20.2 11 22 7 22a3 3 0 0 1-2.68-1.66L2.4 16.5"/><circle cx="12.5" cy="8.5" r="2.5"/>'],
      ['drumstick', 'окорок', '<path d="M15.4 15.63a7.875 6 135 1 1 6.23-6.23a4.5 3.43 135 0 0-6.23 6.23"/><path d="m8.29 12.71l-2.6 2.6a2.5 2.5 0 1 0-1.65 4.65A2.5 2.5 0 1 0 8.7 18.3l2.59-2.59"/>'],
      ['carrot', 'морковь', '<path d="M15 16a1 1 0 0 0-7-7q-4 4-5.987 12.385a.5.5 0 0 0 .602.602Q11 20 15 16l-3-3"/><path d="M15 9q4 4 7 0q-3-4-7 0q4-4 0-7q-4 3 0 7m-7 6l-2.58-2.58"/>'],
      ['egg', 'яйцо', '<path d="M12 2C8 2 4 8 4 14a8 8 0 0 0 16 0c0-6-4-12-8-12"/>'],
      ['fish', 'рыба', '<path d="M6.5 12c.94-3.46 4.94-6 8.5-6s6.06 2.54 7 6c-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6M18 12v.5"/><path d="M16 17.93a9.77 9.77 0 0 1 0-11.86m-9 4.6C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5c-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33"/><path d="M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4m0 11.86l-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98"/>'],
      ['cake', 'пирог', '<path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8"/><path d="M4 16s.5-1 2-1s2.5 2 4 2s2.5-2 4-2s2.5 2 4 2s2-1 2-1M2 21h20M7 8v3m5-3v3m5-3v3M7 4h.01M12 4h.01M17 4h.01"/>'],
      ['candy', 'сладость', '<path d="M10 7v10.9m4-11.8V17m2-10V3a1 1 0 0 1 1.707-.707a2.5 2.5 0 0 0 2.152.717a1 1 0 0 1 1.131 1.131a2.5 2.5 0 0 0 .717 2.152A1 1 0 0 1 21 8h-4"/><path d="M16.536 7.465a5 5 0 0 0-7.072 0l-2 2a5 5 0 0 0 0 7.07a5 5 0 0 0 7.072 0l2-2a5 5 0 0 0 0-7.07"/><path d="M8 17v4a1 1 0 0 1-1.707.707a2.5 2.5 0 0 0-2.152-.717a1 1 0 0 1-1.131-1.131a2.5 2.5 0 0 0-.717-2.152A1 1 0 0 1 3 16h4"/>'],
      ['cherry', 'вишня', '<path d="M2 17a5 5 0 0 0 10 0c0-2.76-2.5-5-5-3c-2.5-2-5 .24-5 3m10 0a5 5 0 0 0 10 0c0-2.76-2.5-5-5-3c-2.5-2-5 .24-5 3"/><path d="M7 14c3.22-2.91 4.29-8.75 5-12c1.66 2.38 4.94 9 5 12"/><path d="M22 9c-4.29 0-7.14-2.33-10-7c5.71 0 10 4.67 10 7"/>'],
      ['grape', 'виноград', '<path d="M22 5V2l-5.89 5.89"/><circle cx="16.6" cy="15.89" r="3"/><circle cx="8.11" cy="7.4" r="3"/><circle cx="12.35" cy="11.65" r="3"/><circle cx="13.91" cy="5.85" r="3"/><circle cx="18.15" cy="10.09" r="3"/><circle cx="6.56" cy="13.2" r="3"/><circle cx="10.8" cy="17.44" r="3"/><circle cx="5" cy="19" r="3"/>'],
      ['citrus', 'цитрус', '<path d="M21.66 17.67a1.08 1.08 0 0 1-.04 1.6A12 12 0 0 1 4.73 2.38a1.1 1.1 0 0 1 1.61-.04z"/><path d="M19.65 15.66A8 8 0 0 1 8.35 4.34M14 10l-5.5 5.5"/><path d="M14 17.85V10H6.15"/>'],
      ['banana', 'банан', '<path d="M4 13c3.5-2 8-2 10 2a5.5 5.5 0 0 1 8 5"/><path d="M5.15 17.89c5.52-1.52 8.65-6.89 7-12C11.55 4 11.5 2 13 2c3.22 0 5 5.5 5 8c0 6.5-4.2 12-10.49 12C5.11 22 2 22 2 20c0-1.5 1.14-1.55 3.15-2.11"/>'],
      ['nut', 'орех', '<path d="M16.847 5.847L20 9a7.23 7.23 0 0 1 1.551 7.516C21.241 17.352 21 17.932 21 19v1a1 1 0 0 1-1 1h-1c-1.069 0-1.648.242-2.485.552A7.2 7.2 0 0 1 9.002 20l-3.155-3.153"/><path d="M18.21 5.43c-1.71.69-5.07 1.07-6.71 1.07c.46 1.38.91 2.74.61 4.88a.88.88 0 0 1-.73.74c-1.78.28-3.54-.17-4.88-.62c0 1.64-.38 5-1.07 6.71c-.21.52-.82.55-1.17.12A10 10 0 0 1 18.33 4.26c.43.35.4.97-.12 1.17"/><path d="M4.93 4.93L3 3a.7.7 0 0 1 0-1"/>'],
      ['wheat', 'пшеница', '<path d="M2 22L16 8M3.47 12.53L5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94m4-4L9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94m4-4L13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94M20 2h2v2a4 4 0 0 1-4 4h-2V6a4 4 0 0 1 4-4"/><path d="M11.47 17.47L13 19l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L5 19l1.53-1.53a3.5 3.5 0 0 1 4.94 0m4-4L17 15l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L9 15l1.53-1.53a3.5 3.5 0 0 1 4.94 0m4-4L21 11l-1.53 1.53a3.5 3.5 0 0 1-4.94 0L13 11l1.53-1.53a3.5 3.5 0 0 1 4.94 0"/>'],
      ['sandwich', 'бутерброд', '<path d="m2.37 11.223l8.372-6.777a2 2 0 0 1 2.516 0l8.371 6.777M21 15a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-5.25M3 15a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h9"/><path d="m6.67 15l6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2"/><rect width="20" height="4" x="2" y="11" rx="1"/>'],
      ['milk', 'молоко', '<path d="M8 2h8M9 2v2.789a4 4 0 0 1-.672 2.219l-.656.984A4 4 0 0 0 7 10.212V20a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-9.789a4 4 0 0 0-.672-2.219l-.656-.984A4 4 0 0 1 15 4.788V2"/><path d="M7 15a6.47 6.47 0 0 1 5 0a6.47 6.47 0 0 0 5 0"/>'],
      ['coffee', 'кофе', '<path d="M10 2v2m4-2v2m2 4a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1M6 2v2"/>'],
      ['wine', 'вино', '<path d="M8 22h8M7 10h10m-5 5v7m0-7a5 5 0 0 0 5-5c0-2-.5-4-2-8H9c-1.5 4-2 6-2 8a5 5 0 0 0 5 5"/>'],
      ['beer', 'пиво', '<path d="M17 11h1a3 3 0 0 1 0 6h-1m-8-5v6m4-6v6m1-10.5c-1 0-1.44.5-3 .5s-2-.5-3-.5s-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5s1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5"/><path d="M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/>'],
      ['utensils', 'столовые приборы', '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20m14-7V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2zm0 0v7"/>'],
	  ['trophy', 'трофей', '<path d="M10 14.66V17a1 1 0 0 1-1 1a2 2 0 0 0-2 2v2m7-7.34V17a1 1 0 0 0 1 1a2 2 0 0 1 2 2v2m.916-12H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3M4 22h16"/><path d="M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z"/><path d="M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"/>'],
      ['medal', 'медаль', '<path d="M7.21 15L2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15M11 12L5.12 2.2M13 12l5.88-9.8M8 7h8"/><circle cx="12" cy="17" r="5"/>'],
      ['plus', 'плюс', '<path d="M5 12h14m-7-7v14"/>'],
	  ['pack', 'слои', '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>'],
      ['cogwheel', 'шестерня', '<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0a2.34 2.34 0 0 0 3.319 1.915a2.34 2.34 0 0 1 2.33 4.033a2.34 2.34 0 0 0 0 3.831a2.34 2.34 0 0 1-2.33 4.033a2.34 2.34 0 0 0-3.319 1.915a2.34 2.34 0 0 1-4.659 0a2.34 2.34 0 0 0-3.32-1.915a2.34 2.34 0 0 1-2.33-4.033a2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>'],
      ['pencil', 'карандаш', '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4"/>'],
    ];

  const iconBodies = Object.create(null);
  const iconLabels = Object.create(null);
  for (const [name, label, body] of ICONS) {
    iconBodies[name] = body;
    iconLabels[name] = label;
  }

  const ICON_NAMES = ICONS.map(icon => icon[0]);
  const DEFAULT_ICON = 'package';

  // Поворот самой иконки задаёт обёртка .art-box (см. artHtml), поэтому
  // параметр rot здесь нужен только для совместимости вызовов.
  function svg(name, rot) {
    const key = iconBodies[name] ? name : DEFAULT_ICON;
    const body = iconBodies[key] || '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  function iconLabel(name) {
    return iconLabels[name] || name;
  }

  function guessIcon(name) {
    const s = String(name || '').toLowerCase();
    const rules = [
      [/меч|клинок|сабл|рапир|шпаг|кинжал|нож|стилет/, 'sword'],
      [/топор|секир/, 'axe'],
      [/лук(?!ов)|арбалет|стрел/, 'bow-arrow'],
      [/молот|булав|дубин/, 'hammer'],
      [/кирк|лопат/, 'pickaxe'],
      [/щит/, 'shield'],
      [/кольчуг|доспех|брон|кирас|рубах|одежд|плать/, 'shirt'],
      [/плащ|накидк|мантия/, 'feather'],
      [/сапог|ботин|обув/, 'footprints'],
      [/перчат|рукавиц/, 'hand'],
      [/шлем|каск|шапк/, 'hard-hat'],
      [/очки|линз/, 'glasses'],
      [/корон|диадем/, 'crown'],
      [/амулет|ожерел|талисман|кольц|перст/, 'gem'],
      [/монет|золот/, 'coins'],
      [/зель|эликсир|настой|яд/, 'flask-conical'],
      [/склянк|фляг|флакон/, 'flask-round'],
      [/свиток|грамот/, 'scroll-text'],
      [/книг|том|фолиант/, 'book'],
      [/запис|дневник/, 'notebook'],
      [/ключ/, 'key'],
      [/рюкзак|сумк|мешок/, 'backpack'],
      [/сундук|ящик|короб/, 'box'],
      [/свёрток|сверток|посылк/, 'package'],
      [/компас/, 'compass'],
      [/карт(?!оч)/, 'map'],
      [/палатк|шатёр/, 'tent'],
      [/спальн|постел|кровать/, 'bed'],
      [/фонар/, 'lamp'],
      [/факел/, 'flame'],
      [/вод[аы]|фляг/, 'droplets'],
      [/лёд|лед|мороз/, 'snowflake'],
      [/кость|скелет/, 'bone'],
      [/череп/, 'skull'],
      [/жезл|посох/, 'wand-sparkles'],
      [/сердц/, 'heart'],
      [/лист|трав/, 'leaf'],
      [/якор/, 'anchor'],
      [/верёвк|веревк|цепь|канат/, 'link'],
      [/замок/, 'lock'],
      [/гир|вес/, 'weight'],
      [/весы/, 'scale'],
      [/яблок/, 'apple'],
      [/мяс|печен|окорок/, 'beef'],
      [/куриц|бедро/, 'drumstick'],
      [/морков/, 'carrot'],
      [/яйц/, 'egg'],
      [/рыб/, 'fish'],
      [/пирог|торт/, 'cake'],
      [/конфет|сладост/, 'candy'],
      [/вишн|черешн/, 'cherry'],
      [/виноград/, 'grape'],
      [/банан/, 'banana'],
      [/орех/, 'nut'],
      [/хлеб|пшениц|зерн/, 'wheat'],
      [/бутер|сэндвич/, 'sandwich'],
      [/молок/, 'milk'],
      [/кофе/, 'coffee'],
      [/вино|браг/, 'wine'],
      [/пиво/, 'beer'],
      [/еда|паёк|паек|рацион|провиз|столов/, 'utensils'],
      [/игральн|кубик/, 'dice-5'],
      [/головолом|загадк/, 'puzzle'],
      [/трофей|кубок/, 'trophy'],
      [/медал|награ/, 'medal'],
      [/пояс|ремень/, 'link'],
      [/бинт|аптеч|лечебн/, 'heart']
    ];
    for (const [re, ic] of rules) if (re.test(s) && iconBodies[ic]) return ic;
    return DEFAULT_ICON;
  }

  /* =========================================================================
     4. Утилиты
     ========================================================================= */

  const uid = (() => { let n = 0; return () => 'i' + (++n) + Math.random().toString(36).slice(2, 6); })();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const cssColor = v => {
    try {
      return !!(v && window.CSS && window.CSS.supports && window.CSS.supports('color', v));
    } catch (e) { return false; }
  };
  const num = (v, d) => (Number.isFinite(+v) ? +v : d);
  const normalizeText = s => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

  /* =========================================================================
     4a. Разметка описаний и картинки предметов

     Текст блока «Снаряжение» — обычный текст: HTML-теги в нём не сохраняются
     (редактор листа оставляет от них либо голый текст, либо ничего). Поэтому
     описание хранится своими тегами в квадратных скобках:

       [b]жирный[/b]  [i]курсив[/i]  [u]подчёркнутый[/u]  [s]зачёркнутый[/s]
       [br] перенос строки

     Картинка самого предмета (иконка на плитке) — отдельное поле img и
     ссылка на png/webp в YAML.
     ========================================================================= */

  const DESC_TAGS = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u', s: 's', strike: 's', del: 's' };
  const DESC_HTML_RE = /<\/?(?:a|b|strong|i|em|u|s|strike|del|br|p|div|span|img|ul|ol|li|blockquote|h[1-6]|code|sup|sub)\b[^>]*>/i;
  const IMG_URL_RE = /^(?:https?:\/\/|data:image\/|\/\/|\/)/i;

  function isLikelyImageUrl(v) {
    return IMG_URL_RE.test(String(v == null ? '' : v).trim());
  }

  // Приводим ссылку к абсолютной: понимает https://, //host/… и /uploads/…
  function normalizeImgUrl(raw) {
    let s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    if (/^data:image\/(?:png|jpe?g|gif|webp|avif|svg\+xml)[;,]/i.test(s)) {
      return s.length <= 4000 ? s : '';
    }
    if (s.startsWith('//')) s = location.protocol + s;
    try {
      const u = new URL(s, location.href);
      if (!/^https?:$/.test(u.protocol)) return '';
      return u.href;
    } catch (e) { return ''; }
  }

  function decodeEntities(s) {
    return String(s == null ? '' : s)
      .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#0*39;/g, "'")
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&');
  }

  // Старое описание в HTML → наши теги (нужно для уже сохранённых листов).
  function htmlToDescMarkup(html) {
    let tpl;
    try {
      tpl = document.createElement('template');
      tpl.innerHTML = String(html == null ? '' : html);
    } catch (e) { return String(html == null ? '' : html); }
    const walk = node => {
      let out = '';
      for (const n of node.childNodes) {
        if (n.nodeType === 3) { out += n.nodeValue || ''; continue; }
        if (n.nodeType !== 1) continue;
        if (n.classList && (n.classList.contains('react-renderer') || n.classList.contains('sheet-resource'))) {
          const labels = [...n.querySelectorAll('.sheet-resource__label')]
            .map(x => x.textContent.trim()).filter(Boolean);
          out += ' [' + (labels.join(' ') || 'ресурс') + '] ';
          continue;
        }
        const tag = n.tagName;
        const inner = walk(n);
        if (tag === 'BR') out += ' [br] ';
        else if (tag === 'IMG') {
          // Картинки в описании не поддерживаются — только текст.
          out += ' ';
        } else if (DESC_TAGS[tag.toLowerCase()]) {
          const t = DESC_TAGS[tag.toLowerCase()];
          out += '[' + t + ']' + inner + '[/' + t + ']';
        } else if (/^(P|DIV|LI|BLOCKQUOTE|H[1-6]|TR)$/.test(tag)) {
          out += ' [br] ' + inner + ' [br] ';
        } else {
          out += inner;
        }
      }
      return out;
    };
    return walk(tpl.content);
  }

  function rawToDescMarkup(raw) {
    let s = String(raw == null ? '' : raw);
    if (/&lt;|&gt;|&amp;/i.test(s)) s = decodeEntities(s);
    if (DESC_HTML_RE.test(s)) s = htmlToDescMarkup(s);
    return s;
  }

  // Однострочный вид: переносы и [br] → разделитель « [br] ».
  function normalizeDescMarkup(src) {
    let s = String(src == null ? '' : src).replace(/\r\n?/g, '\n');
    s = s.replace(/\[br\s*\/?\]/gi, '\n');
    s = s.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' [br] ');
    return s.trim();
  }

  function descMarkupOf(it) {
    if (!it) return '';
    if (it.descMd) return it.descMd;
    if (it.descHtml) return normalizeDescMarkup(rawToDescMarkup(it.descHtml));
    if (it.desc) return normalizeDescMarkup(rawToDescMarkup(it.desc));
    return '';
  }

  // Текст с нашими тегами → безопасный HTML для показа.
  function markupToHtml(md) {
    let s = esc(String(md == null ? '' : md));
    // Картинки в описании больше не поддерживаются; старые теги убираем.
    s = s.replace(/\[img\]\s*[^\[\]]*?\s*\[\/img\]/gi, '');
    s = s.replace(/\[img\s*=\s*[^\[\]]*?\s*\]/gi, '');
    s = s.replace(/\[(\/?)(b|strong|i|em|u|s|strike|del)\]/gi, (m, slash, tag) => {
      const t = DESC_TAGS[tag.toLowerCase()] || tag.toLowerCase();
      return '<' + (slash ? '/' : '') + t + '>';
    });
    s = s.replace(/\[br\s*\/?\]/gi, '<br>');
    s = s.replace(/\n/g, '<br>');
    return s;
  }

  function markupToPlain(md) {
    return String(md == null ? '' : md)
      .replace(/\[img(?:\s*=\s*|\s*\])[^\[\]]*(?:\[\/img\])?/gi, '')
      .replace(/\[br\s*\/?\]/gi, ' ')
      .replace(/\[\/?(?:b|strong|i|em|u|s|strike|del)\]/gi, '')
      .replace(/\s+/g, ' ').trim();
  }

  // Для textarea в карточке: [br] показываем настоящим переносом строки.
  function descMarkupToEdit(md) {
    return normalizeDescMarkup(md).replace(/\s*\[br\]\s*/gi, '\n');
  }

  // Иконка или картинка предмета. При ошибке загрузки картинки обработчик
  // в bindArtFallback() подменит её встроенной SVG-иконкой.
  //
  // rot — предмет повёрнут клавишей R. Картинку при этом разворачиваем на 90°
  // в коробке, у которой стороны заранее поменяны местами: длинная сторона
  // предмета ложится вдоль длинной стороны плитки. Так изображение заполняет
  // плитку как до поворота и ничего не обрезается (overflow:hidden у .tile).
  // Размеры коробки .art-box проставляет applyArtRotate() при рендере;
  // без этого работают запасные правила из CSS.
  function artHtml(it, cls, rot) {
    if (it && it.img) {
      const c = 'art' + (cls ? ' ' + cls : '') + (rot ? ' rot' : '');
      const img = `<img class="${c}" src="${esc(it.img)}" alt="" loading="lazy" decoding="async" ` +
        `referrerpolicy="no-referrer" draggable="false" data-fb-icon="${esc(it.icon || DEFAULT_ICON)}">`;
      return rot ? `<span class="art-box">${img}</span>` : img;
    }
    const icon = svg(it ? it.icon : DEFAULT_ICON, !!rot);
    return rot ? `<span class="art-box">${icon}</span>` : icon;
  }

  /* =========================================================================
     5. Данные: состояние и YAML в тексте листа
     ========================================================================= */

  const state = {
    items: [],
    settings: {
      strength: null,      // null = из листа
      autoSize: true,      // ширина сумки следует за силой
      autoEquip: true,
      syncBack: true
    },
    coins: 0
  };

  let strengthAuto = 10;
  let dirty = false;
  let dirtyVersion = 0;

  // Любое изменение состояния ставит запись в очередь. Раньше save() молча
  // выходил, если в этот момент уже шла запись или только что был разбор
  // текста, и правки (иногда целая серия) не попадали в лист.
  function save() {
    dirty = true;
    dirtyVersion++;
    scheduleWriteBack();
  }

  function saneItem(it) {
    if (!it || typeof it !== 'object') return null;
    const w = clamp(Math.round(num(it.w, 1)), 1, 11);
    const h = clamp(Math.round(num(it.h, 1)), 1, 10);
    const rawId = typeof it.id === 'string' ? it.id.trim() : '';
    return {
      id: /^[A-Za-z0-9_-]{1,40}$/.test(rawId) ? rawId : uid(),
      name: String(it.name || 'Предмет').slice(0, 80),
      icon: it.icon && typeof it.icon === 'string' ? it.icon : DEFAULT_ICON,
      img: normalizeImgUrl(it.img),
      w, h,
      desc: String(it.desc || ''),
      descMd: String(it.descMd || ''),
      descHtml: String(it.descHtml || ''),
      descDirty: !!it.descDirty,
      wt: Math.max(0, num(it.wt, 0)),
      rot: !!it.rot,
      x: Math.max(0, Math.round(num(it.x, 0))),
      y: Math.max(0, Math.round(num(it.y, 0))),
      loc: it.loc === 'equip' ? 'equip' : 'bag',
      slotKey: it.loc === 'equip' && SLOT_BY_KEY[it.slotKey] ? it.slotKey : null,
      parent: typeof it.parent === 'string' ? it.parent : null,
      isContainer: !!it.isContainer,
      capW: clamp(Math.round(num(it.capW, 4)), 2, 8),
      capH: clamp(Math.round(num(it.capH, 3)), 2, 6),
      spill: false
    };
  }

  /* =========================================================================
     5. Хранилище: YAML прямо в тексте блока «Снаряжение»
     Никакого localStorage — единственный источник правды это текст листа.
     ========================================================================= */

  let rootCols = 7;
  let rootRows = 5;
  let lastSerialized = '';   // нормализованный текст, который мы сами прочитали/записали
  let loadedSheetKey = currentSheetKey(); // id листа, для которого разобран инвентарь
  let sheetLoaded = false;   // текст блока текущего листа уже прочитан

  function field(v) {
    return String(v == null ? '' : v).replace(/\s*\|\s*/g, '/').replace(/\s+/g, ' ').trim();
  }
  function parseWH(s) {
    const m = String(s || '').match(/(\d+)\s*[x×х]\s*(\d+)/i);
    return m ? { w: clamp(+m[1], 1, 11), h: clamp(+m[2], 1, 10) } : { w: 1, h: 1 };
  }
  // «2 фнт», «2,5 фнт», «2» — всё читаем как число. Единица нужна другим
  // скриптам, но на разбор влиять не должна.
  function parseWeight(v, d) {
    if (v == null || v === '') return d;
    const m = String(v).replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    return m ? Math.max(0, +m[0]) : d;
  }
  function parseAt(s) {
    const m = String(s || '').match(/(-?\d+)\s*[,:]\s*(-?\d+)/);
    return m ? { x: Math.max(0, +m[1] - 1), y: Math.max(0, +m[2] - 1) } : null;
  }

  function makeItem(p) {
    return saneItem({
      id: p.id,
      name: p.name,
      icon: p.icon || guessIcon(p.name),
      img: p.img || '',
      w: p.w || 1, h: p.h || 1,
      wt: p.wt || 0,
      desc: p.desc || '',
      descMd: p.descMd || '',
      descHtml: p.descHtml || '',
      x: p.x || 0, y: p.y || 0,
      rot: !!p.rot,
      loc: p.loc || 'bag',
      slotKey: p.slotKey || null,
      parent: p.parent || null,
      isContainer: !!p.isContainer,
      capW: p.capW, capH: p.capH,
      spill: !!p.spill
    });
  }

  /* --- разбор YAML-блока --- */

  function fmtW(n) {
    const v = Math.round((+n || 0) * 100) / 100;
    return String(v);
  }

  // В тексте листа вес всегда с единицей: «2 фнт». Так его проще читать
  // другим скриптам, а parseWeight понимает и старое «2».
  function fmtWeight(n) {
    return fmtW(n) + ' фнт';
  }

  function parseRot(v) {
    return /^(?:1|true|yes|y|да)$/i.test(String(v == null ? '' : v).trim());
  }

  function updateDescription(it, raw) {
    let s = String(raw == null ? '' : raw).replace(/^\s*(?:&gt;|>)\s*/, '').trim();
    if (!s) return;
    s = normalizeDescMarkup(rawToDescMarkup(s));
    if (!s) return;
    it.descMd = s;
    it.desc = markupToPlain(s);
    it.descHtml = markupToHtml(s);
  }

  function parseSheet(text, editorEl) {
    const raw = String(text || '').replace(/\u00a0/g, ' ');
    const items = [];
    const insideRaw = [];
    const descEntries = [];
    let section = null, cols = null, rows = null, str = null;

    // Хвостовые поля вида «img=URL» читаются в любом месте строки, поэтому
    // старые записи без картинок разбираются как раньше.
    const splitOpts = arr => {
      let img = '';
      const f = [];
      for (const tok of arr) {
        const om = /^img\s*=\s*(.+)$/i.exec(tok);
        if (om) { img = om[1].trim(); continue; }
        f.push(tok);
      }
      return { f, img };
    };
    // Если в поле иконки лежит ссылка — считаем её картинкой предмета.
    const withImage = (name, iconRaw, imgRaw) => {
      let icon = String(iconRaw == null ? '' : iconRaw).trim();
      let img = String(imgRaw == null ? '' : imgRaw).trim();
      if (!img && isLikelyImageUrl(icon)) { img = icon; icon = ''; }
      return { icon: icon || guessIcon(name), img: normalizeImgUrl(img) };
    };

    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      let m;
      if ((m = line.match(/^size:\s*(\d+)\s*[x×]\s*(\d+)/i))) {
        cols = clamp(+m[1], 3, 14); rows = clamp(+m[2], 3, 8);
        continue;
      }
      if ((m = line.match(/^strength:\s*(\d+)/i))) { str = clamp(+m[1], 1, 30); continue; }
      if ((m = line.match(/^([a-z]+):$/i))) { section = m[1].toLowerCase(); continue; }
      if (!section || !line.startsWith('- ')) {
        // Продолжение описания: многострочные описания лежат отдельными
        // абзацами после строки «- id | …».
        if (section === 'desc' && descEntries.length && line) {
          const last = descEntries[descEntries.length - 1];
          last.html = (last.html ? last.html + ' [br] ' : '') + line;
        }
        continue;
      }

      if (section === 'desc') {
        const i = line.indexOf(' | ');
        // Ключ — это id предмета, а не название: одинаковые названия
        // с разными описаниями не путаются.
        // Строка может оканчиваться на «|» без текста — описание продолжится
        // следующими абзацами.
        const key = i >= 0 ? line.slice(2, i).trim()
          : line.slice(2).replace(/\s*\|\s*$/, '').trim();
        const html = i >= 0 ? line.slice(i + 3).trim() : '';
        descEntries.push({ key, html });
        continue;
      }

      const parts = line.slice(2).split(' | ').map(x => x.trim());
      const spilled = parts[parts.length - 1] === '!';
      if (spilled) parts.pop();
      const opts = splitOpts(parts);
      const f = opts.f;

      if (section === 'equipment') {
        const [id, slot, name, size, wt, iconRaw, rot] = f;
        if (!name || !SLOT_BY_KEY[slot]) continue;
        const wh = parseWH(size);
        const art = withImage(name, iconRaw, opts.img);
        items.push(makeItem({
          id, name, w: wh.w, h: wh.h, wt: parseWeight(wt, 0), icon: art.icon, img: art.img,
          rot: parseRot(rot), loc: 'equip', slotKey: slot
        }));
      } else if (section === 'bag' || section === 'containers') {
        const isC = section === 'containers';
        let id, name, size, wt, at, iconRaw, cap, rot;
        if (isC) [id, name, size, wt, at, cap, iconRaw, rot] = f;
        else [id, name, size, wt, at, iconRaw, rot] = f;
        if (!name) continue;
        const wh = parseWH(size);
        const pos = parseAt(at);
        const capWH = isC ? parseWH(cap || '4x3') : null;
        const art = withImage(name, iconRaw, opts.img);
        items.push(makeItem({
          id, name, w: wh.w, h: wh.h, wt: parseWeight(wt, 0), icon: art.icon, img: art.img,
          rot: parseRot(rot),
          x: pos ? pos.x : 0, y: pos ? pos.y : 0,
          spill: spilled || !pos,
          isContainer: isC,
          capW: capWH ? capWH.w : 4, capH: capWH ? capWH.h : 3
        }));
      } else if (section === 'inside') {
        const [id, parentId, name, size, wt, at, iconRaw, rot] = f;
        if (!name || !parentId) continue;
        const wh = parseWH(size);
        const pos = parseAt(at);
        const art = withImage(name, iconRaw, opts.img);
        insideRaw.push({
          id, parentId, name, wh, wt: parseWeight(wt, 0), icon: art.icon, img: art.img,
          rot: parseRot(rot), pos, spilled: spilled || !pos
        });
      }
    }

    // id должен быть уникальным: битые/дублирующиеся строки чиним на месте
    const seen = new Set();
    const byId = new Map();
    const uniqueId = (id) => {
      let v = String(id || '').trim();
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(v) || seen.has(v)) v = uid();
      seen.add(v);
      return v;
    };
    for (const it of items) {
      it.id = uniqueId(it.id);
      byId.set(it.id, it);
    }

    // контейнеры и их содержимое
    for (const e of insideRaw) {
      const box = byId.get(e.parentId);
      if (!box || !box.isContainer) continue;
      const child = makeItem({
        id: uniqueId(e.id), name: e.name, w: e.wh.w, h: e.wh.h, wt: e.wt, icon: e.icon, img: e.img,
        rot: e.rot, x: e.pos ? e.pos.x : 0, y: e.pos ? e.pos.y : 0,
        parent: box.id, spill: e.spilled
      });
      seen.add(child.id);
      byId.set(child.id, child);
      items.push(child);
    }

    // описания привязываем к id предмета
    const textByKey = new Map();
    for (const e of descEntries) {
      if (!textByKey.has(e.key)) textByKey.set(e.key, []);
      textByKey.get(e.key).push(e.html);
    }
    const domEntries = editorEl ? descHtmlByLine(editorEl) : [];
    const domByKey = new Map();
    for (const e of domEntries) {
      if (!domByKey.has(e.key)) domByKey.set(e.key, []);
      domByKey.get(e.key).push(e.html);
    }

    const joinMd = list => (list || []).map(x => String(x || '').trim()).filter(Boolean).join('[br]');
    // Описание привязано к id предмета — одинаковые названия не путаются.
    for (const it of items) {
      const raw = joinMd(domByKey.get(it.id)) || joinMd(textByKey.get(it.id));
      if (raw) updateDescription(it, raw);
    }

    return {
      items,
      cols: cols || null,
      rows: rows || null,
      strength: str,
      coins: 0,
      lss: true
    };
  }

  // HTML описаний из DOM: после «- id |» может быть форматирование,
  // а дальше — ещё абзацы того же описания.
  function descHtmlByLine(editor) {
    const entries = [];
    let section = null, current = null;
    for (const el of editor.children) {
      const text = (el.innerText || el.textContent || '').replace(/\u00a0/g, ' ');
      const line = text.trim();
      if (!line) continue;
      const sm = line.match(/^([a-z]+):$/i);
      if (sm) { section = sm[1].toLowerCase(); current = null; continue; }
      if (section !== 'desc') continue;
      if (line.startsWith('- ')) {
        const sep = line.indexOf(' | ');
        const key = sep >= 0 ? line.slice(2, sep).trim()
          : line.slice(2).replace(/\s*\|\s*$/, '').trim();
        current = { key, html: sep >= 0 ? htmlFromOffset(el, sep + 3) : '' };
        entries.push(current);
      } else if (current) {
        const html = htmlFromOffset(el, 0);
        if (html) current.html = current.html ? current.html + ' [br] ' + html : html;
      }
    }
    return entries;
  }

  function htmlFromOffset(el, offset) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let acc = 0, node = null, off = 0;
    while (walker.nextNode()) {
      const n = walker.currentNode;
      const len = (n.nodeValue || '').length;
      if (acc + len > offset) { node = n; off = offset - acc; break; }
      acc += len;
    }
    if (!node) return '';
    const range = document.createRange();
    range.setStart(node, off);
    range.setEnd(el, el.childNodes.length);
    const div = document.createElement('div');
    div.appendChild(range.cloneContents());
    return div.innerHTML.trim();
  }

  /* --- сборка YAML из состояния --- */

  function rootBag() {
    return state.items.filter(i => i.loc === 'bag' && !i.parent);
  }
  function containerChildren(id) {
    return state.items.filter(i => i.parent === id);
  }

  function yamlDoc() {
    const out = [];
    const push = text => out.push({ text });
    // картинка — хвостовое поле img=URL, понимает и старый формат без него
    const imgTok = it => (it.img ? ` | img=${it.img}` : '');
    push('# Инвентарь персонажа');
    push(`size: ${rootCols}x${rootRows}`);
    push(`strength: ${effStrength()}`);
    push('equipment:');
    for (const s of SLOTS) {
      const it = equippedAt(s.key);
      if (!it) continue;
      push(`- ${it.id} | ${s.key} | ${field(it.name)} | ${it.w}x${it.h} | ${fmtWeight(it.wt)} | ${it.icon} | ${it.rot ? 1 : 0}` + imgTok(it));
    }
    push('bag:');
    for (const it of rootBag()) {
      if (it.isContainer) continue;
      push(`- ${it.id} | ${field(it.name)} | ${it.w}x${it.h} | ${fmtWeight(it.wt)} | ${it.x + 1},${it.y + 1} | ${it.icon} | ${it.rot ? 1 : 0}` + imgTok(it) + (it.spill ? ' | !' : ''));
    }
    const boxes = rootBag().filter(i => i.isContainer);
    if (boxes.length) {
      push('containers:');
      for (const c of boxes) {
        push(`- ${c.id} | ${field(c.name)} | ${c.w}x${c.h} | ${fmtWeight(c.wt)} | ${c.x + 1},${c.y + 1} | ${c.capW}x${c.capH} | ${c.icon} | ${c.rot ? 1 : 0}` + imgTok(c) + (c.spill ? ' | !' : ''));
      }
      push('inside:');
      for (const c of boxes) {
        for (const ch of containerChildren(c.id)) {
          push(`- ${ch.id} | ${c.id} | ${field(ch.name)} | ${ch.w}x${ch.h} | ${fmtWeight(ch.wt)} | ${ch.x + 1},${ch.y + 1} | ${ch.icon} | ${ch.rot ? 1 : 0}` + imgTok(ch) + (ch.spill ? ' | !' : ''));
        }
      }
    }
    const withDesc = state.items.filter(i => descMarkupOf(i));
    if (withDesc.length) {
      push('desc:');
      for (const it of withDesc) {
        // Описание привязано к id, а не к названию. Одинаковые предметы
        // с разными описаниями сохраняются каждый со своим текстом.
        push(`- ${it.id} | ${descMarkupOf(it)}`);
      }
    }
    return out;
  }

  // текст YAML (для сравнения и копирования)
  function yamlText(entries) {
    return (entries || yamlDoc()).map(e => e.text != null ? e.text : String(e.prefix || '') + String(e.md || '')).join('\n');
  }

  function parseEquipmentText(text, editorEl) {
    return parseSheet(text, editorEl);
  }

  function exportLSS() {
    return yamlText();
  }

  /* =========================================================================
     5a. Запись изменений обратно в текст блока

     Редактор листа — ProseMirror/Tiptap. Прямая замена детей contenteditable
     работает через раз: ProseMirror может не принять правку в свой документ и
     вернуть старый текст при следующем обновлении. Поэтому сначала ищем сам
     view редактора (Tiptap прячет его в React-дереве) и меняем документ
     транзакцией, затем пробуем обычный ввод, и только в конце — замену DOM.
     После записи текст проверяется, при неудаче запись повторяется.
     ========================================================================= */

  let writeTimer = null;
  let writeInFlight = false;
  let writeAttempts = 0;
  let writeWarnedAt = 0;
  const pmViewCache = new WeakMap();

  function scheduleWriteBack(delay) {
    if (!state.settings.syncBack) return;
    clearTimeout(writeTimer);
    writeTimer = setTimeout(doWriteBack, delay == null ? 700 : delay);
  }

  function editorOf(block) {
    if (!block || !block.querySelector) return null;
    return block.querySelector('.digital-text-block__textarea [contenteditable="true"]') ||
      block.querySelector('.digital-text-block__textarea[contenteditable="true"]') ||
      block.querySelector('[contenteditable="true"]');
  }

  function editorVisible(el) {
    try {
      const r = el.getBoundingClientRect();
      if (r.width < 10 || r.height < 10) return false;
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.opacity !== '0';
    } catch (err) { return false; }
  }

  // Объект ProseMirror EditorView можно узнать по dispatch/state/dom.
  // У Tiptap Editor он лежит в editor.view.
  function asPmView(x, editor) {
    if (!x || (typeof x !== 'object' && typeof x !== 'function')) return null;
    let v = null;
    try {
      if (x.dom && x.state && x.dispatch && x.state.doc && x.state.tr) v = x;
      else if (x.view && x.view.dom && x.view.state && x.view.dispatch && x.view.state.doc) v = x.view;
      else if (x.current) v = asPmView(x.current, editor);
    } catch (err) { return null; }
    if (!v) return null;
    try {
      if (v.dom === editor) return v;
      // editor может быть обёрткой .digital-text-block__textarea
      if (v.dom && !v.dom.contains(editor) && editor.contains(v.dom)) return v;
    } catch (err) { }
    return null;
  }

  function fiberOf(el) {
    try {
      for (const key of Object.keys(el)) {
        if (key.startsWith('__reactFiber$') || key.startsWith('__reactInternalInstance$')) return el[key];
      }
    } catch (err) { }
    return null;
  }

  // Ищем редактор не только в самом значении, но и на один уровень внутри:
  // Tiptap часто хранит его в объекте состояния/пропсов вида { editor }.
  function findPmViewValue(value, editor, depth) {
    const direct = asPmView(value, editor);
    if (direct) return direct;
    if (!value || typeof value !== 'object' || depth <= 0 || value.nodeType) return null;
    let keys;
    try { keys = Object.keys(value); } catch (err) { return null; }
    for (let i = 0; i < keys.length && i < 40; i++) {
      const key = keys[i];
      if (key === 'children' || key === 'return' || key === 'child' ||
        key === 'sibling' || key === 'stateNode' || key === 'alternate' || key === 'next') continue;
      let child;
      try { child = value[key]; } catch (err) { continue; }
      const found = asPmView(child, editor);
      if (found) return found;
    }
    return null;
  }

  // Поднимаемся по React-дереву от редактора: Tiptap хранит экземпляр в
  // пропсах EditorContent или в хуке компонента, который его создал.
  function pmViewFromFiber(editor) {
    let node = editor;
    for (let depth = 0; node && depth < 10; depth++, node = node.parentElement) {
      let fiber = fiberOf(node);
      for (let up = 0; fiber && up < 80; up++, fiber = fiber.return) {
        let view = findPmViewValue(fiber.memoizedProps, editor, 1) ||
          findPmViewValue(fiber.stateNode, editor, 1) ||
          findPmViewValue(fiber.memoizedState, editor, 1);
        if (view) return view;

        const props = fiber.memoizedProps;
        if (props && typeof props === 'object') {
          for (const key in props) {
            if (key === 'children' || key === 'ref') continue;
            view = findPmViewValue(props[key], editor, 1);
            if (view) return view;
          }
        }
        let hook = fiber.memoizedState;
        for (let h = 0; hook && h < 40; h++, hook = hook.next) {
          view = findPmViewValue(hook.memoizedState, editor, 1);
          if (view) return view;
        }
      }
    }
    return null;
  }

  function pmViewOf(editor) {
    const cached = pmViewCache.get(editor);
    if (cached && editor.isConnected) {
      try { if (cached.dom === editor || editor.contains(cached.dom)) return cached; } catch (err) { }
    }
    let view = null;
    try { view = pmViewFromFiber(editor); } catch (err) { view = null; }
    // На всякий случай: некоторые сборки ProseMirror кладут view в pmViewDesc.
    if (!view) {
      try {
        const desc = editor.pmViewDesc;
        if (desc && desc.view && desc.view.dom === editor) view = desc.view;
      } catch (err) { }
    }
    if (view) pmViewCache.set(editor, view);
    return view;
  }

  function writeViaPmView(view, text) {
    const schema = view.state.schema;
    const para = schema.nodes.paragraph;
    const top = schema.topNodeType || schema.nodes.doc;
    if (!para || !top) return false;
    const blocks = String(text).split('\n').map(line =>
      line ? para.create(null, schema.text(line)) : para.create(null)
    );
    const doc = top.create(null, blocks);
    const tr = view.state.tr.replaceWith(0, view.state.doc.content.size, doc.content);
    view.dispatch(tr);
    return true;
  }

  function writeViaInput(editor, text) {
    if (!editorVisible(editor)) return false;
    try {
      editor.focus({ preventScroll: true });
      const sel = window.getSelection();
      if (!sel) return false;
      const range = document.createRange();
      range.selectNodeContents(editor);
      sel.removeAllRanges();
      sel.addRange(range);
      return document.execCommand('insertText', false, text);
    } catch (err) { return false; }
  }

  function writeViaDom(editor, text) {
    const frag = document.createDocumentFragment();
    for (const line of String(text).split('\n')) {
      const p = document.createElement('p');
      if (line) p.textContent = line;
      frag.appendChild(p);
    }
    editor.replaceChildren(frag);
    try {
      editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
    } catch (err) {
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return 'dom';
  }

  // Возвращает способ записи: view | input | dom.
  function writeBlockToEditor(editor, text) {
    const src = String(text == null ? yamlText() : text);
    const view = pmViewOf(editor);
    if (view) {
      try { if (writeViaPmView(view, src)) return 'view'; } catch (err) { /* пробуем дальше */ }
    }
    try { if (writeViaInput(editor, src)) return 'input'; } catch (err) { }
    return writeViaDom(editor, src);
  }

  function warnWriteFailed() {
    const now = Date.now();
    if (now - writeWarnedAt < 20000) return;
    writeWarnedAt = now;
    console.warn('[LSS InvTetris] не удалось записать инвентарь в текст листа');
    toast('Лист не принял текст — попробуйте ещё раз');
  }

  // Похоже ли содержимое редактора на наш YAML-лист (а не на пустоту
  // посреди перерисовки).
  function looksLikeInventory(text) {
    return /(?:^|\n)\s*(?:#\s*Инвентарь|size\s*:|strength\s*:|equipment\s*:|bag\s*:)/i.test(String(text || ''));
  }

  function inventorySignature(items) {
    return (items || []).map(it => [
      it.id, it.name, it.loc, it.slotKey, it.x, it.y, it.rot,
      it.w, it.h, it.parent, it.wt, it.icon, it.img, descMarkupOf(it)
    ].join('\u0001')).join('\u0002');
  }

  function doWriteBack() {
    writeTimer = null;
    if (!state.settings.syncBack) return;
    if (!dirty) return;
    if (!sheetLoaded || loadedSheetKey !== currentSheetKey()) return;
    if (drag || (modalEl && modalEl.classList.contains('open'))) { scheduleWriteBack(900); return; }
    if (writeInFlight) { scheduleWriteBack(400); return; }

    const block = sourceEl && sourceEl.isConnected ? sourceEl : (findEquipmentBlock() || {}).container;
    const editor = editorOf(block);
    if (!editor || !editor.isConnected) {
      // Лист перерисовывается — повторим попытку, а не потеряем правку.
      if (writeAttempts++ < 10) scheduleWriteBack(500);
      else writeAttempts = 0;
      return;
    }

    const curRaw = readNodeText(editor);
    const cur = normalizeText(curRaw);
    const next = normalizeText(yamlText());

    if (cur === next) {
      lastSerialized = curRaw;
      dirty = false;
      writeAttempts = 0;
      return;
    }

    // Пустой редактор: если до этого в нём был текст, это перерисовка или
    // переход — не пишем сюда старую раскладку. Если лист и был пустым —
    // записывать можно (например, добавили первый предмет).
    if (!cur) {
      if (normalizeText(lastSerialized)) { scheduleWriteBack(900); return; }
    }

    // Текст блока правили не мы: руками в листе или это уже другой персонаж.
    // Перечитываем лист — затирать чужой текст нельзя.
    if (normalizeText(lastSerialized) !== cur) {
      const parsedNow = parseEquipmentText(curRaw, editor);
      const sameState = inventorySignature(parsedNow.items) === inventorySignature(state.items);
      if (!sameState && looksLikeInventory(curRaw)) {
        importFrom(curRaw, true, editor);
        writeAttempts = 0;
        return;
      }
      lastSerialized = curRaw;
    }

    if (next === cur) {
      dirty = false;
      writeAttempts = 0;
      return;
    }

    const expected = yamlText();
    const version = dirtyVersion;
    let method = 'dom';
    suppressSync(1800);
    writeInFlight = true;
    try {
      method = writeBlockToEditor(editor, expected);
    } catch (err) {
      console.warn('[LSS InvTetris] write error', err);
    }

    // Проверяем, что ProseMirror действительно принял текст. Если нет —
    // повторяем: иногда редактор успевает перерисоваться и вернуть старое.
    setTimeout(() => {
      writeInFlight = false;
      const sameSheet = loadedSheetKey === currentSheetKey();
      if (!sameSheet) return;                 // лист уже другой — запись не наша
      const stillSameEdit = version === dirtyVersion;
      const nowRaw = editor.isConnected ? readNodeText(editor) : '';
      const ok = normalizeText(nowRaw) === normalizeText(expected);
      if (ok) {
        lastSerialized = nowRaw;
        writeAttempts = 0;
        if (stillSameEdit) dirty = false;
        return;
      }
      if (!stillSameEdit) return;             // пользователь уже сделал новую правку
      writeAttempts++;
      if (method === 'view') pmViewCache.delete(editor);
      if (writeAttempts > 4) {
        writeAttempts = 0;
        warnWriteFailed();
        return;
      }
      scheduleWriteBack(method === 'view' ? 800 : 300);
    }, method === 'view' ? 120 : 50);
  }

  // раскладка после разбора: всё, что не поместилось, упаковываем
  function layoutParsed() {
    for (const it of state.items) {
      if (it.loc !== 'bag' || !it.spill) continue;
      if (it.parent) {
        const box = byId(it.parent);
        if (box) placeInside(box, it);
      } else {
        placeFirstFree(it, it.id);
      }
    }
    normalizeBag();
  }

  function rebuildFromText(text, editorEl) {
    if (!importFrom(text, true, editorEl)) {
      toast('В тексте «Снаряжения» нет предметов');
      return;
    }
    toast(`Собрано предметов: ${state.items.length}`);
  }

  /* =========================================================================
     6. Сетка: размеры, размещение, коллизии
     ========================================================================= */

  const effStrength = () => {
    const manual = state.settings.strength;
    const v = (manual == null || manual === '') ? strengthAuto : num(manual, strengthAuto);
    return clamp(v || 10, 1, 30);
  };

  // Текущий контейнер (рюкзак внутри сумки); null — корень
  let currentContainer = null;

  const containerAt = id => (id ? byId(id) : null);
  const curContainerItem = () => containerAt(currentContainer);
  const curParent = () => currentContainer;
  function bagItems() {
    return state.items.filter(i => i.loc === 'bag' && (i.parent || null) === currentContainer);
  }

  const strengthCols = s => clamp(CFG.baseCols + Math.floor(((s || 10) - 8) / 2), 3, 14);

  // Ширина сумки по текущей силе. Автопересчёт можно выключить в настройках:
  // тогда при повышении силы размер остаётся тем, что записан в тексте листа.
  const autoCols = () => strengthCols(effStrength());
  // Если в тексте size не совпадает с формулой силы, размер когда-то задали
  // вручную — не перетираем его автопересчётом.
  function inferAutoSize(parsed) {
    if (!parsed || !parsed.strength || !parsed.cols) return;
    state.settings.autoSize = parsed.cols === strengthCols(parsed.strength);
  }
  function syncAutoSize() {
    if (!state.settings.autoSize) return false;
    const cols = autoCols();
    if (cols === rootCols) return false;
    rootCols = cols;
    normalizeBag();
    return true;
  }
  const colsCount = () => {
    const box = curContainerItem();
    if (box) return clamp(num(box.capW, 4), 2, 8);
    return clamp(rootCols, 3, 20);
  };
  const rowsCount = () => {
    const box = curContainerItem();
    if (box) return clamp(num(box.capH, 3), 2, 6);
    return clamp(rootRows, 3, 10);
  };

  function dims(it) {
    return it.rot ? { w: it.h, h: it.w } : { w: it.w, h: it.h };
  }

  // Варианты укладки: сначала та ориентация, которую выбрал игрок (R),
  // и только потом вторая. Раньше после неудачного броска поворот молча
  // сбрасывался, и повёрнутый предмет «исчезал».
  function orientationVariants(it, preferRot) {
    if (it.w === it.h) return [{ w: it.w, h: it.h, rot: !!it.rot }];
    const flat = { w: it.w, h: it.h, rot: false };
    const turned = { w: it.h, h: it.w, rot: true };
    const prefer = preferRot == null ? !!it.rot : !!preferRot;
    return prefer ? [turned, flat] : [flat, turned];
  }

  function collides(x, y, w, h, ignoreId) {
    const cols = colsCount(), rows = rowsCount();
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return true;
    for (const o of state.items) {
      if (o === ignoreId || o.id === ignoreId) continue;
      if (o.loc !== 'bag' || o.spill) continue;
      if ((o.parent || null) !== currentContainer) continue;
      const d = dims(o);
      if (x < o.x + d.w && x + w > o.x && y < o.y + d.h && y + h > o.y) return true;
    }
    return false;
  }

  function placeFirstFree(it, ignoreId, preferRot) {
    const cols = colsCount(), rows = rowsCount();
    const variants = orientationVariants(it, preferRot);
    for (const v of variants) {
      if (v.w > cols || v.h > rows) continue;
      for (let y = 0; y <= rows - v.h; y++) {
        for (let x = 0; x <= cols - v.w; x++) {
          if (!collides(x, y, v.w, v.h, ignoreId)) {
            it.x = x; it.y = y; it.rot = v.rot; it.spill = false;
            return true;
          }
        }
      }
    }
    it.spill = true;
    return false;
  }

  // Полная перепаковка текущего уровня: крупные — первыми.
  function packAll() {
    const bag = bagItems();
    for (const it of bag) { it.spill = true; it.x = -1; it.y = -1; }
    const order = [...bag].sort((a, b) => (b.w * b.h) - (a.w * a.h) || a.name.localeCompare(b.name, 'ru'));
    for (const it of order) placeFirstFree(it, it.id);
    for (const it of bag) if (it.x < 0) it.spill = true;
  }

  // После смены силы/размера: сохранить, если влезает, иначе перепаковать.
  function normalizeBag() {
    const cols = colsCount(), rows = rowsCount();
    let needRepack = false;
    for (const it of bagItems()) {
      if (it.spill) { needRepack = true; continue; }
      const d = dims(it);
      if (it.x + d.w > cols || it.y + d.h > rows || collides(it.x, it.y, d.w, d.h, it.id)) needRepack = true;
    }
    if (needRepack) packAll();
    else for (const it of bagItems()) it.spill = false;
  }

  function enterContainer(id) {
    const box = containerAt(id);
    if (!box || !box.isContainer) return;
    hideTip();
    currentContainer = id;
    closeModal?.();
    render();
  }

  function leaveContainer() {
    hideTip();
    const box = curContainerItem();
    currentContainer = box && box.parent ? box.parent : null;
    render();
  }

  const byId = id => state.items.find(i => i.id === id) || null;
  const equippedAt = key => state.items.find(i => i.loc === 'equip' && i.slotKey === key) || null;

  /* =========================================================================
     7. Тема: подхватываем цвета и шрифты листа
     ========================================================================= */

  const theme = {
    paper: '#e6dfca', paper2: '#ddd4bc', ink: '#39405e', line: '#343d5c',
    accent: '#a8543f', ok: '#3f7a4f', bad: '#a4483f',
    surface: '#eae3d0',
    fontUi: "'PT Sans','Segoe UI',system-ui,-apple-system,sans-serif",
    fontDisplay: "'PT Serif',Georgia,'Times New Roman',serif",
    dark: false
  };

  function collectCustomProps() {
    const props = new Map();
    const visit = rules => {
      for (const r of rules) {
        if (r.cssRules) { try { visit(r.cssRules); } catch (e) { } }
        if (r.style) {
          for (let i = 0; i < r.style.length; i++) {
            const n = r.style[i];
            if (n.startsWith('--')) {
              const v = r.style.getPropertyValue(n).trim();
              if (v && !props.has(n)) props.set(n, v);
            }
          }
        }
      }
    };
    for (const sheet of document.styleSheets) {
      try { visit(sheet.cssRules); } catch (e) { /* cross-origin */ }
    }
    return props;
  }

  function luminance(color) {
    const rgb = toRgb(color);
    if (!rgb) return null;
    return relLum(rgb);
  }

  function relLum(rgb) {
    const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }

  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    if (la == null || lb == null) return 0;
    const hi = Math.max(la, lb), lo = Math.min(la, lb);
    return (hi + 0.05) / (lo + 0.05);
  }

  // Цвет -> [r,g,b,a]. Рисуем пиксель на канвасе: понимает любые современные
  // форматы (hex, rgb, hsl, oklch, color()), а не только rgb-строки.
  let _cv = null;
  function sample(color) {
    if (!color) return null;
    const raw = String(color).trim();
    if (!raw || raw === 'transparent' || !cssColor(raw)) return null;
    try {
      if (!_cv) { _cv = document.createElement('canvas'); _cv.width = _cv.height = 1; }
      const ctx = _cv.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = raw;
      ctx.fillRect(0, 0, 1, 1);
      const d = ctx.getImageData(0, 0, 1, 1).data;
      if (!d[3]) return null;
      return [d[0], d[1], d[2], d[3] / 255];
    } catch (e) { return null; }
  }

  function toRgb(color) {
    const s = sample(color);
    return s ? [s[0], s[1], s[2]] : null;
  }

  function isOpaque(color) {
    const s = sample(color);
    return !!s && s[3] > 0.6;
  }

  function harvestTheme(scopeEl) {
    try {
      const props = collectCustomProps();
      const exact = (...names) => {
        for (const n of names) {
          const v = props.get(n);
          if (v && cssColor(v) && isOpaque(v)) return v;
        }
        return null;
      };
      const find = (re) => {
        for (const [n, v] of props) if (re.test(n) && cssColor(v) && isOpaque(v)) return v;
        return null;
      };

      const bodyCS = getComputedStyle(document.body);
      const scopeCS = scopeEl ? getComputedStyle(scopeEl) : null;
      const themeRoot = document.querySelector('[data-theme]');
      const forcedDark = !!themeRoot && themeRoot.getAttribute('data-theme') === 'dark';
      const rootCS = themeRoot ? getComputedStyle(themeRoot) : null;

      // Фон берём у ближайшего непрозрачного предка панели: именно он виден
      // за панелью. Сам блок листа не смотрим — панель стоит рядом с ним, а не
      // на нём. Тема листа ([data-theme]) — запасной вариант: к моменту
      // запуска скрипта она может быть ещё светлой, а лист уже тёмным.
      let paper = null;
      if (scopeEl) {
        let node = scopeEl.parentElement || scopeEl;
        while (node && node !== document.documentElement) {
          const bg = getComputedStyle(node).backgroundColor;
          if (isOpaque(bg)) { paper = bg; break; }
          node = node.parentElement;
        }
      }
      if (!paper && rootCS && isOpaque(rootCS.backgroundColor)) paper = rootCS.backgroundColor;
      if (!paper && isOpaque(bodyCS.backgroundColor)) paper = bodyCS.backgroundColor;
      if (!paper && isOpaque(getComputedStyle(document.documentElement).backgroundColor)) {
        paper = getComputedStyle(document.documentElement).backgroundColor;
      }

      // тёмная тема сайта важнее случайного светлого предка
      if (forcedDark && (!paper || (luminance(paper) || 1) > 0.45)) {
        paper = '#1b1d24';
      }
      if (!paper) paper = exact('--paper', '--parchment', '--surface', '--bg', '--background') ||
        find(/paper|parchment|surface|panel/i) || '#e6dfca';

      let ink = null;
      // Берём родной цвет текста листа, но только если он читается на фоне.
      // У <html> часто остаётся браузерный чёрный: на тёмной теме он давал
      // «запасной» бежевый вместо настоящего светлого текста листа.
      const inkCandidates = [rootCS && rootCS.color, scopeCS && scopeCS.color, bodyCS.color]
        .filter(c => c && cssColor(c));
      for (const c of inkCandidates) {
        if (contrast(c, paper) >= 4.5) { ink = c; break; }
      }
      if (!ink) ink = inkCandidates[0] || null;
      if (!ink || !cssColor(ink)) {
        ink = exact('--ink', '--text', '--color-text', '--foreground', '--fg', '--on-surface') ||
          find(/(^--|-)ink$|text(?!-(muted|soft|faint|secondary))|foreground/i) || '#39405e';
      }
      let accent = exact('--accent', '--gold', '--primary', '--brand') || find(/accent|gold|brand/i);

      if (scopeCS && scopeCS.fontFamily) theme.fontUi = scopeCS.fontFamily;
      else if (bodyCS.fontFamily) theme.fontUi = bodyCS.fontFamily;

      const heading = document.querySelector('h1,h2,h3');
      if (heading) {
        const hcs = getComputedStyle(heading);
        if (hcs.fontFamily) theme.fontDisplay = hcs.fontFamily;
      }

      const paperLum = luminance(paper);
      const dark = forcedDark || (paperLum != null && paperLum < 0.45);

      if (dark && paperLum != null && paperLum > 0.45) paper = '#1b1d24';

      // контраст важнее «родного» цвета: иначе на тёмной теме получаем белым по бежевому
      if (contrast(ink, paper) < 4.5) ink = dark ? '#e8e2d3' : '#333a4f';
      if (contrast(ink, paper) < 4.5) ink = dark ? '#ffffff' : '#000000';

      if (!accent || contrast(accent, paper) < 2) accent = dark ? '#c9a86a' : '#a8543f';

      // Фон диалогов. У листа он свой (--c-modal-bg, у тёмной темы #272e43),
      // поэтому забираем его из живой темы, а не смешиваем на глаз.
      let surface = null;
      for (const cs of [scopeCS, rootCS, bodyCS]) {
        if (!cs) continue;
        for (const name of ['--c-modal-bg', '--c-surface', '--surface', '--c-surface-raised']) {
          const v = cs.getPropertyValue(name).trim();
          if (v && cssColor(v) && isOpaque(v)) { surface = v; break; }
        }
        if (surface) break;
      }
      if (!surface) surface = dark ? shade(paper, 12) : shade(paper, 2);

      theme.dark = dark;
      theme.paper = paper;
      theme.ink = ink;
      theme.accent = accent;
      theme.surface = surface;
      theme.paper2 = dark ? shade(paper, 10) : shade(paper, -4);
      theme.line = dark
        ? `color-mix(in srgb, ${ink} 38%, ${paper})`
        : `color-mix(in srgb, ${ink} 82%, ${paper})`;
    } catch (e) { /* остаёмся на значениях по умолчанию */ }
  }

  function shade(color, pct) {
    const rgb = toRgb(color);
    if (!rgb) return color;
    const f = 1 + pct / 100;
    return `rgb(${rgb.map(v => clamp(Math.round(v * f), 0, 255)).join(', ')})`;
  }

  // Сайт применяет тему не мгновенно: на быстрой перезагрузке скрипт успевает
  // разобрать ещё светлую страницу, а тёмный лист появляется позже. Поэтому
  // тему пересобираем при изменениях окружения панели. Подпись делает это
  // дёшево: полный обход стилей идёт только когда окружение правда изменилось.
  let themeSig = '';
  function themeSignature() {
    const nodes = [document.documentElement, document.body, document.querySelector('[data-theme]')];
    return nodes.filter(Boolean).map(el => {
      const cs = getComputedStyle(el);
      const cls = el.className && el.className.baseVal != null ? el.className.baseVal : el.className;
      return [el.tagName, el.getAttribute('data-theme') || '', String(cls || ''),
        cs.backgroundColor, cs.color].join('~');
    }).join('|');
  }

  function refreshTheme(scopeEl, force) {
    let sig;
    try { sig = themeSignature(); } catch (e) { sig = ''; }
    if (!force && sig && sig === themeSig) return false;
    themeSig = sig;
    harvestTheme(scopeEl || sourceEl || null);
    applyThemeVars();
    return true;
  }

  /* =========================================================================
     8. Стили (внутри Shadow DOM — не конфликтуют с листом)
     ========================================================================= */

  const CSS = `
  :host{
    all: initial;
    display: block;
    width: 100%;
    max-width: 100%;
    margin: 14px 0 18px;
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 13px;
    line-height: 1.35;
    --paper:#e6dfca; --paper-2:#ddd4bc; --ink:#39405e; --line:#343d5c;
    --accent:#a8543f; --ok:#3f7a4f; --bad:#a4483f;
    --surface: color-mix(in srgb, var(--ink) 8%, var(--paper));
    --font-ui:'PT Sans','Segoe UI',system-ui,sans-serif;
    --font-display:'PT Serif',Georgia,'Times New Roman',serif;
    --cell:44px; --gap:2px;
    --tex: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)' opacity='0.07'/%3E%3C/svg%3E");
  }
  *,*::before,*::after{ box-sizing:border-box; }
  button{ font:inherit; color:inherit; }

  .launcher{ display:none; }
  .panel{
    position:relative;
    background: transparent;
    border:1px solid color-mix(in srgb, var(--ink) 26%, transparent);
    border-radius: 4px;
    padding: 10px 12px;
    overflow:hidden;
    isolation:isolate;
    container-type: inline-size;
  }
  .panel::before{ content:none; }
  .panel > *{ position:relative; z-index:1; }

  /* --- шапка ---
     Как в листе: строка с названием и кнопками, под ней — блок
     «грузоподъёмность · размер · вес» во всю ширину. */
  .head{
    display:grid;
    grid-template-columns:auto minmax(0, 1fr) auto;
    align-items:center; gap:8px 12px;
  }
  .brand{
    display:flex; flex-direction:row; align-items:baseline; gap:8px;
    min-width:0;
    grid-column:1; grid-row:1;
  }
  .brand-title{
    font-family: var(--font-ui); font-size:11px; font-weight:700;
    line-height:16px; letter-spacing:.12em; text-transform:uppercase;
    color:var(--ink);
  }
  .brand-sub{
    font-size:11px; line-height:16px; letter-spacing:.02em;
    color:var(--ink); opacity:.45; white-space:nowrap;
  }

  /* Блок листа «Грузоподъёмность · Размер · Вес» встаёт в шапку между
     названием и кнопками и потому рисуется компактно (размеры текста
     заданы в light-CSS ниже). Если места мало, ряд переносится на свою
     строку и растягивается на всю ширину — как раньше.
     Это живые узлы листа (light DOM), поэтому значения обновляются самим
     сайтом и другими скриптами. */
  .stats{
    grid-column:2; grid-row:1; justify-self:center;
    min-width:0; max-width:100%;
    display:flex; align-items:center; justify-content:center;
  }
  .stats slot::slotted([slot="stats"]){
    display:flex; align-items:center; justify-content:center;
    width:auto; min-width:0; max-width:100%;
    overflow:visible;
  }

  .tools{ display:flex; gap:4px; grid-column:3; grid-row:1; justify-self:end; }
  .tools button{
    width:28px; height:28px; display:inline-flex; align-items:center; justify-content:center;
    border:1px solid color-mix(in srgb, var(--ink) 28%, transparent);
    background: transparent; border-radius:4px; cursor:pointer; padding:0;
    color:var(--ink);
    transition: background .12s, border-color .12s;
  }
  .tools button:hover{ background: color-mix(in srgb, var(--ink) 7%, transparent); border-color: color-mix(in srgb, var(--ink) 55%, transparent); }
  .tools button:active{ transform: translateY(1px); }
  .tools svg{ width:15px; height:15px; }

  /* --- кукла --- */
  .doll{
    display:grid;
    grid-template-columns: repeat(11, 1fr);
    grid-template-rows: repeat(5, 1fr);
    gap: 2px;
    width:100%; max-width: 600px;
    aspect-ratio: 11 / 5;
    margin: 12px auto 0;
  }
  .slot{
    position:relative; display:flex; align-items:center; justify-content:center;
    background: color-mix(in srgb, var(--ink) 3%, transparent);
    border:1px solid color-mix(in srgb, var(--ink) 22%, transparent);
    border-radius: 3px; overflow:hidden;
    transition: background-color .14s, box-shadow .14s, border-color .14s;
  }
  .slot-label{
    font-size:9px; letter-spacing:.06em; color: var(--ink); opacity:.35;
    text-align:center; padding:0 3px; pointer-events:none; user-select:none;
  }
  .slot.drop-ok{ border-color: var(--ok); background: color-mix(in srgb, var(--ok) 14%, transparent); }
  .slot.drop-bad{ border-color: var(--bad); background: color-mix(in srgb, var(--bad) 14%, transparent); }
  .slot-item{
    width:84%; height:84%; display:flex; align-items:center; justify-content:center;
    background:none; border:0; padding:0; cursor:grab; touch-action:none;
    color: var(--ink);
  }
  .slot-item:active{ cursor:grabbing; }
  .slot-item svg{ width:100%; height:100%; }
  .slot-item .art{ width:100%; height:100%; object-fit:contain; padding:2px; }
  /* Повёрнутый предмет (R): картинка тоже разворачивается на 90°.
     В слоте куклы за размеры отвечает не плитка, а сам слот, поэтому
     коробка .art-box здесь просто растягивается на весь слот. */
  .slot-item .art-box{ display:flex; align-items:center; justify-content:center; width:100%; height:100%; }
  .slot-item .art-box > svg{ width:100%; height:100%; transform:rotate(90deg); }
  .slot-item .art-box > .art{ width:100%; height:100%; object-fit:contain; padding:2px; transform:rotate(90deg); }
  .slot-item:hover{ color: var(--accent); }
  .slot-item.dragging{ opacity:.3; }

  /* --- сумка --- */
  .bag-head{
    display:flex; align-items:baseline; gap:10px; flex-wrap:wrap;
    margin: 12px 0 8px; padding-top: 8px;
    border-top:1px solid color-mix(in srgb, var(--ink) 14%, transparent);
  }
  .bag-head h4{
    margin:0; font-family:var(--font-ui); font-weight:700;
    font-size:10px; letter-spacing:.14em; text-transform:uppercase; opacity:.72;
  }
  .bag-hint{ font-size:10.5px; color:var(--ink); opacity:.45; }
  .bag-hint b{ font-weight:700; }
  .bag{
    position:relative; display:grid;
    grid-template-columns: repeat(var(--cols, 5), var(--cell));
    gap: var(--gap);
    background: transparent;
    border:1px solid color-mix(in srgb, var(--ink) 24%, transparent);
    border-radius:3px;
    padding: var(--gap); width: max-content; max-width:100%;
    margin: 0 auto; touch-action:none;
  }
  .cell{
    width: var(--cell); height: var(--cell);
    background: transparent;
    border:1px solid color-mix(in srgb, var(--ink) 12%, transparent);
    border-radius:2px;
  }
  /* --- предметы --- */
  .tile{
    position:absolute; display:flex; align-items:center; justify-content:center;
    background: color-mix(in srgb, var(--ink) 7%, transparent);
    border:1px solid color-mix(in srgb, var(--ink) 32%, transparent);
    border-radius:3px; cursor:grab; touch-action:none; overflow:hidden;
    color: var(--ink);
    transition: border-color .12s, background .12s;
  }
  .tile:hover{
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, transparent);
  }
  .tile:active{ cursor:grabbing; }
  .tile.dragging{ opacity:.3; }
  .tile svg{ width:64%; height:64%; opacity:.92; }
  .tile .art{ width:100%; height:100%; object-fit:contain; padding:2px; }
  .tile.wide svg{ width:52%; height:52%; }
  .tile.wide .art{ padding:2px; }
  .tile[data-big="1"] .art{ padding:2px; }
  /* Повёрнутый предмет (R): картинка разворачивается на 90° вместе с предметом
     и сохраняет тот же размер, что и до поворота.

     Просто повесить rotate на саму картинку нельзя: у .tile стоит
     overflow:hidden, и после поворота содержимое вылезает за узкую плитку
     (46×146) и обрезается. Поэтому картинку оборачиваем в .art-box, у
     которой стороны заранее поменяны местами (width = высота плитки,
     height = ширина плитки). После поворота содержимого коробка «встаёт»
     ровно по плитке. Точные пиксели ставит applyArtRotate(); здесь — запасной
     вариант на случай, если замер не удался. */
  .tile .art-box{
    display:flex; align-items:center; justify-content:center;
    flex:none; width:100%; height:100%;
  }
  .tile .art-box > svg, .tile .art-box > .art{
    flex:none; transform:rotate(90deg);
  }
  .tile .art-box > svg{ width:64%; height:64%; opacity:.92; }
  .tile.wide .art-box > svg{ width:52%; height:52%; }
  .tile .art-box > .art{ width:100%; height:100%; object-fit:contain; padding:2px; }  .tile .qty{
    position:absolute; right:2px; bottom:1px;
    font-family:var(--font-ui); font-size:9px; line-height:1.4;
    background: var(--ink); color: var(--paper); border-radius:3px; padding:0 3px;
  }
  .tile .nm{
    position:absolute; left:3px; right:3px; bottom:1px;
    font-size:8.5px; line-height:1.15; text-align:center; opacity:.55;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; pointer-events:none;
  }
  .tile[data-big="1"] .nm{ display:none; }

  /* --- превью и призрак --- */
  .preview{
    position:absolute; border:1px dashed color-mix(in srgb, var(--ink) 65%, transparent);
    background: color-mix(in srgb, var(--ink) 10%, transparent);
    border-radius:3px; pointer-events:none; display:none; z-index:6;
  }
  .preview.ok{ background: color-mix(in srgb, var(--ok) 26%, transparent); border-color: var(--ok); }
  .preview.bad{ background: color-mix(in srgb, var(--bad) 26%, transparent); border-color: var(--bad); }
  .ghost{
    position:fixed; z-index:2147483600; pointer-events:none;
    border-radius:4px;
    background: color-mix(in srgb, var(--paper) 88%, var(--ink) 12%);
    border:1px solid color-mix(in srgb, var(--ink) 32%, transparent);
    box-shadow: 0 8px 20px rgba(0,0,0,.28);
    display:flex; align-items:center; justify-content:center; color:var(--ink);
  }
  .ghost svg{ width:64%; height:64%; }
  .ghost .art{ width:100%; height:100%; object-fit:contain; padding:4px; }
  .ghost .art-box{ display:flex; align-items:center; justify-content:center; flex:none; width:100%; height:100%; }
  .ghost .art-box > svg{ width:64%; height:64%; transform:rotate(90deg); }
  .ghost .art-box > .art{ width:100%; height:100%; object-fit:contain; padding:4px; transform:rotate(90deg); }
  .ghost .qty{
    position:absolute; right:2px; bottom:1px;
    font-family:var(--font-display); font-size:9.5px; line-height:1.4;
    background: var(--ink); color: var(--paper); border-radius:3px; padding:0 3px;
  }

  /* --- «не влезает» --- */
  .spill{
    display:none; align-items:center; gap:6px; flex-wrap:wrap;
    margin-top:8px; padding:6px 8px; border:1px dashed var(--bad); border-radius:3px;
    color: var(--bad); font-size:11px;
  }
  .spill.on{ display:flex; }
  .spill .tile{ position:relative; width:34px; height:34px; border-color:var(--bad); }
  .spill .tile svg{ width:70%; height:70%; }
  .spill .tile .art{ width:100%; height:100%; object-fit:contain; padding:2px; }
  .spill .tile .art-box{ display:flex; align-items:center; justify-content:center; width:100%; height:100%; }
  .spill .tile .art-box > svg{ width:70%; height:70%; transform:rotate(90deg); }
  .spill .tile .art-box > .art{ width:100%; height:100%; object-fit:contain; padding:2px; transform:rotate(90deg); }
  .spill .lbl{ letter-spacing:.05em; }

  .foot{
    display:flex; justify-content:space-between; gap:10px; flex-wrap:wrap;
    margin-top:8px; font-size:10.5px; color:var(--ink); opacity:.55;
  }
  .foot kbd{
    font-family:var(--font-ui); font-size:9.5px; padding:0 3px;
    border:1px solid currentColor; border-radius:3px;
  }

  /* --- всплывающая подсказка --- */
  .tip{
    position:fixed; z-index:2147483600; display:none; pointer-events:none;
    background: var(--surface); color: var(--ink); border-radius:3px;
    border:1px solid color-mix(in srgb, var(--ink) 45%, transparent);
    padding:6px 9px; font-size:11.5px; line-height:1.35; max-width:240px;
    box-shadow: 3px 3px 0 rgba(0,0,0,.25);
  }
  .tip.on{ display:block; }
  .tip-head{ display:flex; align-items:center; justify-content:flex-start; gap:8px; }
  .tip b{ font-family:var(--font-ui); font-size:12.5px; font-weight:600; letter-spacing:.01em; }
  .tip-meta{ font-size:10px; opacity:.6; white-space:nowrap; flex:none; margin-left:auto; }
  .tip span{ display:block; opacity:.75; font-size:10.5px; }
  .tip .dim{ opacity:.55; }
  .tip .desc{ margin-top:5px; opacity:.85; }
  .tip-img{ width:30px; height:30px; object-fit:contain; border-radius:3px; flex:none; margin-right:2px; }
  .tip svg{ width:30px; height:30px; flex:none; margin-right:2px; }
  .tip .desc strong, .tip .desc b{ font-weight:600; }
  .tip .desc em, .tip .desc i{ font-style:italic; }
  .tip .desc a{ color:inherit; text-decoration:underline; }
  .tip .desc:last-child{ opacity:.8; }

  /* --- описание предмета --- */
  .desc-box{
    margin-top:10px; padding:8px 10px; max-height:240px; overflow:auto;
    border-left:2px solid color-mix(in srgb, var(--ink) 25%, transparent);
    font-size:12px; line-height:1.5; color:var(--ink); opacity:.9;
  }
  .desc-box p{ margin:0 0 6px; }
  .desc-box p:last-child{ margin-bottom:0; }
  .desc-box strong, .desc-box b{ font-weight:600; }
  .desc-box em, .desc-box i{ font-style:italic; }
  .desc-box a{ color: var(--accent); text-decoration: underline; }
  .desc-box a:hover{ text-decoration:none; }
  .desc-box ul, .desc-box ol{ margin:4px 0; padding-left:18px; }
  .desc-box blockquote{ margin:4px 0; padding-left:8px; border-left:2px solid color-mix(in srgb, var(--ink) 20%, transparent); }

  .desc-tools{ display:flex; gap:4px; margin:4px 0 6px; }
  .desc-tools button{
    min-width:28px; height:26px; padding:0 6px;
    border:1px solid color-mix(in srgb, var(--ink) 22%, transparent);
    background:transparent; border-radius:3px; color:var(--ink);
    cursor:pointer; font-size:12px; line-height:1;
  }
  .desc-tools button:hover{ background: color-mix(in srgb, var(--ink) 8%, transparent); }
  .desc-edit{
    min-height:90px; max-height:200px; overflow:auto;
    padding:8px 10px; border:1px solid color-mix(in srgb, var(--ink) 22%, transparent);
    border-radius:3px; font-size:12.5px; line-height:1.5; color:var(--ink);
    width:100%; resize:vertical; font-family:var(--font-ui);
    background: color-mix(in srgb, var(--paper) 55%, transparent);
  }
  .desc-edit:focus{ border-color: var(--accent); outline:none; }
  .desc-preview{
    margin-top:6px; padding:7px 9px; font-size:12.5px; line-height:1.5; color:var(--ink);
    border:1px dashed color-mix(in srgb, var(--ink) 22%, transparent); border-radius:3px;
    max-height:180px; overflow:auto;
  }
  .desc-preview:empty{ display:none; }
  .desc-preview p{ margin:0 0 6px; }
  .desc-preview p:last-child{ margin-bottom:0; }
  .desc-preview strong, .desc-preview b{ font-weight:600; }
  .desc-preview em, .desc-preview i{ font-style:italic; }
  .desc-preview u{ text-decoration:underline; }
  .desc-preview s{ text-decoration:line-through; }
  .img-preview{ margin-top:4px; }
  .img-preview img{
    max-width:96px; max-height:96px; object-fit:contain; border-radius:4px; padding:2px;
    border:1px solid color-mix(in srgb, var(--ink) 18%, transparent);
    background: color-mix(in srgb, var(--ink) 5%, transparent);
  }
  .desc-edit a{ color: var(--accent); text-decoration:underline; }
  .desc-edit strong{ font-weight:600; }
  .desc-edit em{ font-style:italic; }
  .desc-edit u{ text-decoration:underline; }
  .desc-edit s{ text-decoration:line-through; }

  /* --- выбор иконки --- */
  .icon-grid{
    display:grid; grid-template-columns:repeat(auto-fill, minmax(34px, 1fr)); gap:4px;
    max-height:160px; overflow:auto; margin-top:6px; padding:4px;
    border:1px solid color-mix(in srgb, var(--ink) 22%, transparent); border-radius:4px;
  }
  .icon-cell{
    display:flex; align-items:center; justify-content:center; width:100%; aspect-ratio:1;
    border:1px solid transparent; border-radius:3px;
    background:color-mix(in srgb, var(--ink) 7%, transparent); color:var(--ink);
    cursor:pointer; padding:4px;
  }
  .icon-cell svg{ width:20px; height:20px; }
  .icon-cell:hover{ border-color: var(--accent); }
  .icon-cell.active{ border-color: var(--accent); background: color-mix(in srgb, var(--accent) 18%, transparent); }

  /* --- хлебная крошка контейнера --- */
  .crumb{
    display:inline-flex; align-items:center; justify-content:center;
    width:22px; height:22px; padding:0; margin-right:6px; flex:none;
    border:1px solid color-mix(in srgb, var(--ink) 24%, transparent);
    border-radius:4px; background:transparent; color:var(--ink); cursor:pointer;
  }
  .crumb:hover{ background: color-mix(in srgb, var(--ink) 7%, transparent); }
  .crumb svg{ width:13px; height:13px; }
  .crumb[hidden]{ display:none !important; }
  .head .brand{ align-items:center; flex-wrap:wrap; }
  .in-container .bag-hint{ display:none; }

  /* --- пустой инвентарь --- */
  .empty{
    display:none; margin:10px 0 0; padding:14px 12px; text-align:center;
    border:1px dashed color-mix(in srgb, var(--ink) 40%, transparent);
    border-radius:3px; color:var(--ink); opacity:.8; font-size:12px; line-height:1.5;
  }
  .empty.on{ display:block; }
  .empty b{ font-family:var(--font-display); letter-spacing:.04em; }
  .empty button{ margin-top:8px; }

  /* --- модалки --- */
  .modal{
    position:fixed; inset:0; display:none; align-items:center; justify-content:center;
    padding:16px;
    background: color-mix(in srgb, #0c0e14 74%, transparent);
    -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px);
    z-index:2147483500;
  }
  .modal.open{ display:flex; }
  .card{
    width: min(520px, 100%); max-height: 86vh; overflow:auto;
    background: var(--surface);
    border:1px solid color-mix(in srgb, var(--ink) 20%, transparent);
    border-radius:4px;
    box-shadow: 0 14px 40px rgba(0,0,0,.42);
    padding:18px 22px 20px; color:var(--ink); font-size:13px;
  }
  .card h3{
    margin:0 0 3px; font-family:var(--font-ui); font-weight:700;
    font-size:13px; letter-spacing:.1em; text-transform:uppercase;
  }
  .card .sub{ font-size:11px; opacity:.55; margin-bottom:14px; }
  .card label{
    display:block; font-family:var(--font-ui); font-size:9px; font-weight:700;
    letter-spacing:.08em; line-height:12px; text-transform:uppercase;
    color:var(--ink); opacity:.75; margin:12px 0 4px;
  }
  .card input[type=text], .card input[type=number], .card select, .card textarea{
    width:100%; font-family:var(--font-ui); font-size:14px; font-weight:700;
    line-height:1.2; color:var(--ink);
    background: color-mix(in srgb, var(--ink) 5%, transparent);
    border:1px solid color-mix(in srgb, var(--ink) 28%, transparent);
    border-radius:6px; padding:7px 10px 6px; outline:none;
    transition: background .15s ease, border-color .15s ease;
  }
  .card input:focus, .card select:focus, .card textarea:focus{
    background: color-mix(in srgb, var(--ink) 10%, transparent);
    border-color: color-mix(in srgb, var(--ink) 45%, transparent);
  }
  .card input[type=checkbox]{
    width:15px; height:15px; margin:0 2px 0 0; vertical-align:-2px;
    accent-color: var(--accent);
  }
  .card textarea{ min-height:130px; resize:vertical; font-weight:400; font-size:12.5px; line-height:1.5; }
  .row{ display:flex; gap:8px; }
  .row > *{ flex:1; }
  .m-actions{ display:flex; gap:6px; flex-wrap:wrap; margin-top:16px; }
  .btn{
    display:inline-flex; align-items:center; gap:6px;
    border:1px solid color-mix(in srgb, var(--ink) 28%, transparent);
    background: color-mix(in srgb, var(--ink) 4%, transparent);
    color:var(--ink);
    border-radius:4px; padding:6px 12px; cursor:pointer; font-size:12.5px; font-weight:700;
    transition: background .12s, color .12s, border-color .12s;
  }
  .btn:hover{ background: color-mix(in srgb, var(--ink) 10%, transparent); border-color: color-mix(in srgb, var(--ink) 50%, transparent); }
  .btn.primary{
    background: color-mix(in srgb, var(--accent) 55%, var(--surface));
    border-color: color-mix(in srgb, var(--accent) 90%, var(--ink) 10%);
  }
  .btn.primary:hover{ background: color-mix(in srgb, var(--accent) 72%, var(--surface)); }
  .btn.danger{ border-color: #e64747; color: #e64747; background:transparent; }
  .btn.danger:hover{ background: #e64747; color: #fff; }
  .btn.ghost{ background: transparent; display:none; }
  .spacer{ flex:1; }

  .catalog{ display:grid; grid-template-columns: repeat(auto-fill, minmax(128px,1fr)); gap:6px; max-height:44vh; overflow:auto; margin-top:10px; padding-right:4px; }
  .cat-item{
    display:flex; align-items:center; gap:7px; padding:5px 7px; text-align:left;
    border:1px solid color-mix(in srgb, var(--ink) 28%, transparent); border-radius:3px;
    background: color-mix(in srgb, var(--ink) 4%, transparent); cursor:pointer; font-size:11.5px;
    color:var(--ink);
  }
  .cat-item:hover{ border-color: var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--paper)); }
  .cat-item svg{ width:20px; height:20px; flex:none; opacity:.85; }
  .cat-item span{ display:flex; flex-direction:column; min-width:0; }
  .cat-item em{ font-style:normal; font-size:9px; opacity:.55; letter-spacing:.04em; }
  .m-item-head{ display:flex; gap:10px; align-items:center; }
  .m-item-head .ic{ width:40px; height:40px; flex:none; color:var(--ink); }
  .m-item-head .ic svg{ width:100%; height:100%; }
  .m-item-head .ic .art{ width:100%; height:100%; object-fit:contain; }
  .m-item-head .ic .art-box{ display:flex; align-items:center; justify-content:center; width:100%; height:100%; }
  .m-item-head .ic .art-box > svg{ width:100%; height:100%; transform:rotate(90deg); }
  .m-item-head .ic .art-box > .art{ width:100%; height:100%; object-fit:contain; transform:rotate(90deg); }

  .toast{
    position:fixed; left:50%; bottom:26px; transform: translate(-50%, 12px);
    background: var(--ink); color: var(--paper); border-radius:4px;
    padding:7px 14px; font-size:12px; letter-spacing:.02em;
    opacity:0; pointer-events:none; transition: opacity .18s, transform .18s;
    z-index:2147483601; box-shadow: 3px 3px 0 rgba(0,0,0,.25);
  }
  .toast.on{ opacity:1; transform: translate(-50%, 0); }

  /* Узкая панель: статистика уходит на свою строку, а название и кнопки
     остаются в первой. Ширина панели не зависит от окна (лист живёт в
     колонке), поэтому спрашиваем размер у самой панели. */
  @container (max-width: 505px){
    .stats{ grid-column:1 / -1; grid-row:2; justify-self:stretch; }
  }
  @media (max-width: 560px){
    .panel{ padding:8px; }
    .brand-title{ letter-spacing:.08em; }
    .chips{ margin-left:0; }
    .doll{ max-width:none; }
    .bag-hint{ display:none; }
  }
  @media (prefers-reduced-motion: reduce){
    *{ transition:none !important; }
  }
  `;

  /* =========================================================================
     9. DOM и разметка
     ========================================================================= */

  let host = null, shadow = null, root = null;
  let overlayHost = null, overlayShadow = null, overlayRoot = null;
  let bagEl, dollEl, previewEl, spillEl, tipEl, emptyEl, modalEl, modalBodyEl, toastEl;
  let cellPx = 44;
  let sourceEl = null;
  let drag = null;
  let mounted = false;

  // Блок «грузоподъёмность · размер · вес» из шапки листа. Переносим его
  // в панель как живой light-DOM узел: значения продолжают обновлять сайт
  // и сторонние скрипты (например, Weight Tracker).
  let statsMount = null;
  let statsRow = null;
  let statsHome = null;   // { parent, next } — куда вернуть блок
  let statsPrevMargin = null;

  const UI = {
    head: null, chipStr: null, chipSlots: null, chipCoins: null, coinsWrap: null, sub: null
  };

  // Блок листа остаётся в обычном DOM (light DOM), поэтому правила теневого
  // дерева до него не достают. Держим для него отдельный <style> в <head>.
  // Важно не давать флекс-детям сжиматься: иначе значения переносятся на
  // вторую строку и «обрезаются» рамкой бокса.
  let lightStyleEl = null;
  function ensureLightStyles() {
    if (lightStyleEl && lightStyleEl.isConnected) return;
    lightStyleEl = document.getElementById('lss-inv-tetris-light');
    if (!lightStyleEl) {
      lightStyleEl = document.createElement('style');
      lightStyleEl.id = 'lss-inv-tetris-light';
      (document.head || document.documentElement).appendChild(lightStyleEl);
    }
    lightStyleEl.textContent = `
  #lss-inv-tetris [slot="stats"]{
    display:flex; align-items:center; justify-content:center;
    width:auto; min-width:0; max-width:100%;
  }
  #lss-inv-tetris [slot="stats"] > .mantine-Flex-root{
    display:flex !important; flex-wrap:wrap !important; align-items:center !important;
    justify-content:center !important; gap:3px 8px !important;
    width:auto !important; max-width:100% !important; margin:0 !important;
  }
  #lss-inv-tetris [slot="stats"] .digital-boxed-value{
    flex:0 0 auto !important; min-width:0 !important; max-width:100% !important;
    gap:2px !important;
  }
  #lss-inv-tetris [slot="stats"] .digital-boxed-value__box{
    white-space:nowrap !important; max-width:100% !important;
    height:26px !important; min-height:26px !important;
    font-size:12px !important; line-height:1 !important;
    padding:0 6px !important; border-radius:4px !important;
  }
  #lss-inv-tetris [slot="stats"] .digital-boxed-value__label{
    white-space:nowrap !important;
    font-size:8px !important; line-height:10px !important; letter-spacing:.02em !important;
  }
  #lss-inv-tetris [slot="stats"] .digital-coins{
    font-size:12px !important; line-height:26px !important;
  }
`;
  }

  function buildUI() {
    host = document.createElement('div');
    host.id = 'lss-inv-tetris';
    host.setAttribute('data-version', VERSION);
    shadow = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    wrap.innerHTML = `
      <div class="panel">
        <div class="head">
          <div class="brand">
            <button class="crumb" type="button" data-act="up" title="Выйти из контейнера" hidden>${svg('backpack')}</button>
            <span class="brand-title" id="title">Инвентарь</span>
            <span class="brand-sub" id="sub">Снаряжение</span>
          </div>
          <div class="stats" id="stats"><slot name="stats"></slot></div>
          <div class="tools">
            <button type="button" data-act="add" title="Добавить предмет">${svg('plus')}</button>
            <button type="button" data-act="pack" title="Упорядочить сумку">${svg('pack')}</button>
            <button type="button" data-act="settings" title="Настройки">${svg('settings')}</button>
          </div>
        </div>        <div class="doll" id="doll"></div>
        <div class="bag-head">
          <h4 id="bag-title">Сумка</h4>
          <span class="bag-hint">ЛКМ — перенести · ПКМ — изменить · <b>R</b> — повернуть</span>
        </div>
        <div class="bag" id="bag"></div>
        <div class="empty" id="empty">
          <b>Пока пусто</b><br>
          Вставьте YAML из блока «Снаряжение» или добавьте предметы вручную.
          <div><button class="btn primary" data-act="paste">Вставить список</button></div>
        </div>
        <div class="spill" id="spill"></div>
      </div>
      <div class="tip" id="tip"></div>
    `;
    shadow.appendChild(wrap);

    // Светлый слот для блока статистики листа. Узел остаётся в обычном DOM,
    // поэтому стили и обработчики сайта продолжают работать.
    statsMount = document.createElement('div');
    statsMount.className = 'stats-mount';
    statsMount.setAttribute('slot', 'stats');
    host.appendChild(statsMount);

    // Отдельный слой для модалок и тостов — чтобы верстка листа его не обрезала.
    overlayHost = document.createElement('div');
    overlayHost.id = 'lss-inv-tetris-overlay';
    overlayShadow = overlayHost.attachShadow({ mode: 'open' });
    const style2 = document.createElement('style');
    style2.textContent = CSS;
    overlayShadow.appendChild(style2);
    overlayRoot = document.createElement('div');
    overlayRoot.className = 'overlay';
    overlayRoot.innerHTML = `
      <div class="modal" id="modal"><div class="card" id="modal-body"></div></div>
      <div class="toast" id="toast"></div>
    `;
    overlayShadow.appendChild(overlayRoot);
    document.body.appendChild(overlayHost);
    ensureLightStyles();

    root = wrap;
    bagEl = wrap.querySelector('#bag');
    dollEl = wrap.querySelector('#doll');
    spillEl = wrap.querySelector('#spill');
    tipEl = wrap.querySelector('#tip');
    emptyEl = wrap.querySelector('#empty');
    modalEl = overlayRoot.querySelector('#modal');
    modalBodyEl = overlayRoot.querySelector('#modal-body');
    toastEl = overlayRoot.querySelector('#toast');
    UI.sub = wrap.querySelector('#sub');
    UI.title = wrap.querySelector('#title');
    UI.bagTitle = wrap.querySelector('#bag-title');

    applyThemeVars();
    bindEvents();
  }

  function applyThemeVars() {
    for (const el of [host, overlayHost]) {
      if (!el) continue;
      const s = el.style;
      s.setProperty('--paper', theme.paper);
      s.setProperty('--paper-2', theme.paper2 || theme.paper);
      s.setProperty('--ink', theme.ink);
      s.setProperty('--line', theme.line || theme.ink);
      s.setProperty('--accent', theme.accent || theme.ink);
      s.setProperty('--surface', theme.surface || theme.paper);
      s.setProperty('color-scheme', theme.dark ? 'dark' : 'light');
      s.setProperty('--font-ui', theme.fontUi);
      s.setProperty('--font-display', theme.fontDisplay);
    }
  }

  /* =========================================================================
     10. Рендер
     ========================================================================= */

  function computeCell(cols) {
    let avail = host.clientWidth || host.parentElement?.clientWidth || 560;
    if (!avail || avail < 120) avail = 560;
    // 28px — внутренние отступы панели, gap*(cols+1) — «чернильные» линии сетки
    const inner = avail - 28 - CFG.gap * (cols + 1);
    const raw = Math.floor(inner / cols);
    return clamp(raw, CFG.cellMin, CFG.cellMax);
  }

  function tileStyle(it) {
    const d = dims(it);
    const g = CFG.gap;
    return `left:${g + it.x * (cellPx + g)}px;top:${g + it.y * (cellPx + g)}px;` +
      `width:${d.w * cellPx + (d.w - 1) * g}px;height:${d.h * cellPx + (d.h - 1) * g}px;`;
  }

  function renderTile(it) {
    const d = dims(it);
    const big = d.w * d.h >= 6 ? ' data-big="1"' : '';
    const wide = d.w > d.h ? ' wide' : '';
    return `<div class="tile${wide}" data-item="${it.id}" data-source="bag" style="${tileStyle(it)}"${big} title="${esc(it.name)}">` +
      artHtml(it, null, it.rot) +
      (d.w * d.h >= 2 ? `<span class="nm">${esc(it.name)}</span>` : '') +
      `</div>`;
  }

  // Насколько картинка заполняет коробку. svg-иконки рисуются с полями (64%,
  // а у «широких» — 52%), картинки занимают всю площадь через object-fit:contain.
  function artFill(tile, el) {
    if (el && el.tagName === 'SVG') return tile.classList.contains('wide') ? 0.52 : 0.64;
    return 1;
  }

  // Коробка повёрнутой картинки (.art-box) получает стороны плитки наоборот,
  // в пикселях: ширину = высоте плитки, высоту = ширине. Плитка после R уже
  // переставлена (3×1 → 1×3), поэтому после rotate(90deg) картинка ложится
  // вдоль плитки и занимает ровно столько же места, сколько занимала до
  // поворота, — не «сжимается».
  //
  // Раньше здесь считались проценты от узкой плитки 1×3 (46×146), и иконка
  // выходила 29×93 вместо нормальной — предмет визуально уменьшался.
  // Рамка-вместилище — .tile в сетке или .ghost при перетаскивании.
  function applyArtRotate(tile) {
    if (!tile || !tile.classList) return;
    const holder = tile.querySelector('.art-box');
    if (!holder) return;
    const inner = holder.querySelector('svg, .art');
    const fill = artFill(tile, inner);
    const ts = getComputedStyle(tile);
    const tw = tile.clientWidth - (parseFloat(ts.paddingLeft) || 0) - (parseFloat(ts.paddingRight) || 0) -
      (parseFloat(ts.borderLeftWidth) || 0) - (parseFloat(ts.borderRightWidth) || 0);
    const th = tile.clientHeight - (parseFloat(ts.paddingTop) || 0) - (parseFloat(ts.paddingBottom) || 0) -
      (parseFloat(ts.borderTopWidth) || 0) - (parseFloat(ts.borderBottomWidth) || 0);
    if (!(tw > 0) || !(th > 0)) return;
    // стороны наоборот: после поворота содержимое встанет ровно по рамке
    holder.style.width = Math.round(th * fill) + 'px';
    holder.style.height = Math.round(tw * fill) + 'px';
  }

  function applyArtRotateAll() {
    if (!shadow) return;
    shadow.querySelectorAll('.tile').forEach(applyArtRotate);
  }

  function render() {
    if (!root) return;
    const cols = colsCount(), rows = rowsCount();

    cellPx = computeCell(cols);
    root.style.setProperty('--cell', cellPx + 'px');
    root.style.setProperty('--cols', cols);

    UI.sub.textContent = `${cols}×${rows}`;

    // контейнер: вместо куклы — хлебная крошка и имя
    const box = curContainerItem();
    const crumb = root.querySelector('.crumb');
    if (crumb) crumb.hidden = !box;
    UI.bagTitle.textContent = box ? box.name : 'Сумка';
    dollEl.style.display = box ? 'none' : '';
    root.classList.toggle('in-container', !!box);

    // кукла
    dollEl.innerHTML = SLOTS.map(s => {
      const it = equippedAt(s.key);
      return `<div class="slot${it ? ' filled' : ''}" data-slot="${s.key}" ` +
        `style="grid-column:${s.col};grid-row:${s.row}">` +
        (it
          ? `<button type="button" class="slot-item" data-item="${it.id}" data-source="equip" data-slotkey="${s.key}" title="${esc(it.name)}">${artHtml(it, null, it.rot)}</button>`
          : `<span class="slot-label">${s.label}</span>`) +
        `</div>`;
    }).join('');

    // сумка (текущий уровень/контейнер)
    const here = bagItems();
    let cells = '';
    for (let i = 0; i < cols * rows; i++) cells += '<div class="cell"></div>';
    const bagTiles = here.filter(i => !i.spill).map(renderTile).join('');
    bagEl.innerHTML = cells + bagTiles + '<div class="preview" id="preview"></div>';
    previewEl = bagEl.querySelector('#preview');

    // «не влезает»
    const spilled = here.filter(i => i.spill);
    if (spilled.length) {
      spillEl.classList.add('on');
      spillEl.innerHTML = `<span class="lbl">Не влезает:</span>` + spilled.map(it =>
        `<div class="tile" data-item="${it.id}" data-source="bag" data-spill="1" title="${esc(it.name)}">${artHtml(it, null, it.rot)}` +
        `</div>`).join('');
    } else {
      spillEl.classList.remove('on');
      spillEl.innerHTML = '';
    }

    // пустое состояние
    if (emptyEl) {
      emptyEl.classList.toggle('on', here.length === 0);
      emptyEl.innerHTML = box
        ? '<b>Контейнер пуст</b><br>Перетащите сюда предметы из сумки или добавьте новые.'
        : '<b>Пока пусто</b><br>Вставьте YAML из блока «Снаряжение» или добавьте предметы вручную.<div><button class="btn primary" data-act="paste">Вставить текст</button></div>';
    }

    // размеры повёрнутых картинок — после вставки в DOM, иначе clientWidth = 0
    applyArtRotateAll();
  }

  /* =========================================================================
     11. События
     ========================================================================= */

  // Ссылка на картинку может устареть или не открыться — в этом случае
  // плитка не должна оставаться пустой: подставляем встроенную иконку.
  function bindArtFallback(scope) {
    if (!scope) return;
    scope.addEventListener('error', e => {
      const img = e.target;
      if (!img || img.tagName !== 'IMG' || !img.classList || !img.classList.contains('art')) return;
      const icon = img.getAttribute('data-fb-icon') || DEFAULT_ICON;
      const tpl = document.createElement('template');
      tpl.innerHTML = svg(icon);
      const node = tpl.content.firstChild;
      if (node) {
        // поворот теперь живёт в обёртке .art-box: заменяем только картинку,
        // поэтому повёрнутый предмет остаётся повёрнутым
        const frame = img.closest('.tile, .ghost');
        img.replaceWith(node);
        // у svg-иконки другие поля — размеры повёрнутой картинки пересчитываем
        if (frame) applyArtRotate(frame);
      }
    }, true);
  }

  function bindEvents() {
    bindArtFallback(root);
    bindArtFallback(overlayRoot);

    root.addEventListener('click', e => {
      const act = e.target.closest('[data-act]');
      if (act) {
        const a = act.dataset.act;
        if (a === 'add') openAddDialog();
        else if (a === 'pack') { packAll(); save(); render(); toast('Сумка упакована'); }
        else if (a === 'paste') openTextDialog();
        else if (a === 'settings') openSettings();
        else if (a === 'up') { leaveContainer(); }
      }
    });

    overlayRoot.addEventListener('click', e => {
      const icon = e.target.closest('[data-icon]');
      if (icon) { pickIcon(icon.dataset.icon); return; }
      const mact = e.target.closest('[data-m]');
      if (mact) { modalAction(mact.dataset.m, mact); return; }
    });

    root.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('contextmenu', onContextMenu);
    root.addEventListener('dblclick', onDoubleClick);
    root.addEventListener('pointerover', onHover);
    root.addEventListener('pointerout', onHoverOut);
    root.addEventListener('pointermove', onHoverMove);

    modalEl.addEventListener('click', e => { if (e.target === modalEl) closeModal(); });
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', debounce(() => { if (mounted) render(); }, 120));
  }

  /* --- всплывающая подсказка --- */

  function tipDescHtml(it) {
    const md = descMarkupOf(it);
    if (!md) return '';
    const cut = md.length > 320 ? md.slice(0, 320).replace(/\s+\S*$/, '') + '…' : md;
    return markupToHtml(cut);
  }

  function tipHtml(it) {
    const wt = it.wt ? ` · ${fmtW(it.wt)} фнт` : '';
    const desc = tipDescHtml(it);
    return `<div class="tip-head">` +
      (it.img
        ? `<img class="art tip-img" src="${esc(it.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fb-icon="${esc(it.icon || DEFAULT_ICON)}">`
        : '') +
      `<b>${esc(it.name)}</b><span class="tip-meta">${it.w}×${it.h}${wt}</span></div>` +
      (desc ? `<span class="desc">${desc}</span>` : '') +
      (it.loc === 'equip' && it.slotKey ? `<span class="dim">${SLOT_BY_KEY[it.slotKey].label}</span>` : '');
  }

  function showTip(it, x, y) {
    if (!tipEl) return;
    tipEl.innerHTML = tipHtml(it);
    tipEl.classList.add('on');
    const r = tipEl.getBoundingClientRect();
    const left = Math.min(x + 14, window.innerWidth - r.width - 8);
    const top = Math.min(y + 16, window.innerHeight - r.height - 8);
    tipEl.style.left = Math.max(8, left) + 'px';
    tipEl.style.top = Math.max(8, top) + 'px';
  }

  function hideTip() {
    if (tipEl) tipEl.classList.remove('on');
  }

  function onHover(e) {
    const t = e.target.closest('[data-item]');
    if (!t) return;
    const it = byId(t.dataset.item);
    if (!it || drag) return;
    showTip(it, e.clientX, e.clientY);
  }
  function onHoverMove(e) {
    if (!tipEl || !tipEl.classList.contains('on')) return;
    const t = e.target.closest('[data-item]');
    if (!t) return;
    const r = tipEl.getBoundingClientRect();
    const left = Math.min(e.clientX + 14, window.innerWidth - r.width - 8);
    const top = Math.min(e.clientY + 16, window.innerHeight - r.height - 8);
    tipEl.style.left = Math.max(8, left) + 'px';
    tipEl.style.top = Math.max(8, top) + 'px';
  }
  function onHoverOut(e) {
    if (e.target.closest('[data-item]')) hideTip();
  }

  function onContextMenu(e) {
    const t = e.target.closest('[data-item]');
    if (!t) return;
    e.preventDefault();
    hideTip();
    const it = byId(t.dataset.item);
    if (it) openItemDialog(it);
  }

  function onDoubleClick(e) {
    const t = e.target.closest('[data-item]');
    if (!t) return;
    const it = byId(t.dataset.item);
    if (!it) return;
    if (it.isContainer) { enterContainer(it.id); return; }
    if (it.loc === 'equip') unequipToBag(it);
    else {
      const free = fitSlotFor(it);
      if (free) equipTo(it, free.key);
      else toast('Не подходит по размеру ни в один слот');
    }
    render(); save();
  }

  function rotateInPlace(it) {
    if (it.w === it.h) { toast('Квадратный предмет вращать не нужно'); return; }
    const was = it.rot;
    it.rot = !it.rot;
    const d = dims(it);
    if (collides(it.x, it.y, d.w, d.h, it.id) || it.x + d.w > colsCount() || it.y + d.h > rowsCount()) {
      it.rot = was;
      if (!placeFirstFree(it, it.id)) { it.rot = was; toast('Негде повернуть — попробуйте перетащить'); return; }
    }
    render(); save();
  }

  /* ---------- drag & drop ---------- */

  function onPointerDown(e) {
    if (e.button === 2) return;
    const tile = e.target.closest('[data-item]');
    if (!tile) return;
    const it = byId(tile.dataset.item);
    if (!it) return;
    e.preventDefault();

    const rect = tile.getBoundingClientRect();
    drag = {
      id: it.id, it,
      source: tile.dataset.source,
      slotKey: tile.dataset.slotkey || null,
      grabX: clamp(e.clientX - rect.left, 0, rect.width),
      grabY: clamp(e.clientY - rect.top, 0, rect.height),
      w: rect.width, h: rect.height,
      startX: e.clientX, startY: e.clientY,
      lastX: e.clientX, lastY: e.clientY,
      rotated: !!it.rot,
      moved: false,
      target: null,
      ghost: null
    };
    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  }

  function startDrag() {
    const d = dims({ w: drag.it.w, h: drag.it.h, rot: drag.rotated });
    const ghost = document.createElement('div');
    ghost.className = 'ghost';
    ghost.innerHTML = artHtml(drag.it, null, drag.rotated);
    // слой поверх страницы: внутри трансформированного слайда position:fixed «съезжает»
    (overlayRoot || document.body).appendChild(ghost);
    drag.ghost = ghost;
    drag.moved = true;
    sizeGhost();
    moveGhost(drag.lastX, drag.lastY);
    const tile = shadow.querySelector(`.tile[data-item="${drag.it.id}"], .slot-item[data-item="${drag.it.id}"]`);
    if (tile) tile.classList.add('dragging');
  }

  // Картинку в призраке держим в курсе поворота (R можно нажимать много раз).
  // Перерисовываем содержимое призрака целиком: у повёрнутого предмета оно
  // обёрнуто в .art-box, и просто переключить класс уже недостаточно.
  function syncGhostArt() {
    if (!drag || !drag.ghost) return;
    drag.ghost.innerHTML = artHtml(drag.it, null, drag.rotated);
    if (drag.rotated) {
      // призрак — те же размеры, что у плитки, поэтому пересчёт общий
      applyArtRotate(drag.ghost);
    } else {
      const holder = drag.ghost.querySelector('.art-box');
      if (holder) { holder.style.width = ''; holder.style.height = ''; }
    }
  }

  function sizeGhost() {
    const d = dims({ w: drag.it.w, h: drag.it.h, rot: drag.rotated });
    drag.ghost.style.width = (d.w * cellPx + (d.w - 1) * CFG.gap) + 'px';
    drag.ghost.style.height = (d.h * cellPx + (d.h - 1) * CFG.gap) + 'px';
    syncGhostArt();
  }

  function moveGhost(cx, cy) {
    drag.ghost.style.left = (cx - drag.grabX) + 'px';
    drag.ghost.style.top = (cy - drag.grabY) + 'px';
  }

  function onPointerMove(e) {
    if (!drag) return;
    e.preventDefault();
    drag.lastX = e.clientX; drag.lastY = e.clientY;
    if (!drag.moved) {
      if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < 4) return;
      startDrag();
    }
    moveGhost(e.clientX, e.clientY);
    drag.target = targetAt(e.clientX - drag.grabX + 2, e.clientY - drag.grabY + 2, e.clientX, e.clientY);
    updatePreview();
  }

  function targetAt(leftX, leftY, cx, cy) {
    const elAt = shadow.elementFromPoint ? shadow.elementFromPoint(cx, cy) : null;
    const slot = elAt && elAt.closest ? elAt.closest('[data-slot]') : null;
    if (slot) return { type: 'equip', key: slot.dataset.slot, el: slot };

    const r = bagEl.getBoundingClientRect();
    if (leftX >= r.left && leftX <= r.right && leftY >= r.top && leftY <= r.bottom) {
      const g = CFG.gap;
      const x = Math.round((leftX - r.left - g) / (cellPx + g));
      const y = Math.round((leftY - r.top - g) / (cellPx + g));
      return { type: 'bag', x: clamp(x, 0, colsCount() - 1), y: clamp(y, 0, rowsCount() - 1) };
    }
    return null;
  }

  function clearDropMarks() {
    shadow.querySelectorAll('.slot.drop-ok,.slot.drop-bad').forEach(el => el.classList.remove('drop-ok', 'drop-bad'));
    if (previewEl) { previewEl.style.display = 'none'; previewEl.className = 'preview'; }
  }

  // Снимаем «серый» вид с предметов, которые тащили: если сбросить предмет
  // в пустое место, render не вызывается и класс .dragging иначе залипает.
  function clearDragging() {
    if (!shadow) return;
    shadow.querySelectorAll('.dragging').forEach(el => el.classList.remove('dragging'));
  }

  function updatePreview() {
    clearDropMarks();
    if (!drag || !drag.target) return;
    const t = drag.target;
    const d = dims({ w: drag.it.w, h: drag.it.h, rot: drag.rotated });

    if (t.type === 'equip') {
      const ok = slotFits(t.key, d.w, d.h);
      t.el.classList.add(ok ? 'drop-ok' : 'drop-bad');
      return;
    }
    // сумка
    const ok = !collides(t.x, t.y, d.w, d.h, drag.source === 'bag' ? drag.it.id : null)
      && t.x + d.w <= colsCount() && t.y + d.h <= rowsCount();
    if (!previewEl) return;
    const g = CFG.gap;
    previewEl.style.display = 'block';
    previewEl.style.left = (g + t.x * (cellPx + g)) + 'px';
    previewEl.style.top = (g + t.y * (cellPx + g)) + 'px';
    previewEl.style.width = (d.w * cellPx + (d.w - 1) * g) + 'px';
    previewEl.style.height = (d.h * cellPx + (d.h - 1) * g) + 'px';
    previewEl.className = 'preview ' + (ok ? 'ok' : 'bad');
  }

  function onPointerUp() {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    if (!drag) return;
    const d = drag;
    drag = null;

    if (d.ghost) d.ghost.remove();
    clearDropMarks();
    clearDragging();

    if (!d.moved) return; // ЛКМ без движения — ничего (правка по ПКМ)

    // R — это выбор игрока, а не временное состояние призрака.
    d.it.rot = !!d.rotated;

    if (!d.target) {
      if (curParent()) {
        // вытащили из контейнера — возвращаем в корневую сумку
        d.it.parent = null;
        d.it.loc = 'bag';
        d.it.slotKey = null;
        placeInRoot(d.it);
        toast('Вернулось в сумку');
        render(); save();
      } else {
        // сбросили в пустое место — предмет остаётся где был, возвращаем вид
        render();
      }
      return;
    }

    if (d.target) {
      if (d.target.type === 'equip') dropOnEquip(d);
      else dropInBag(d);
    }
    render(); save();
  }

  function dropOnEquip(d) {
    const it = d.it;
    if (!slotFits(d.target.key, it.w, it.h)) {
      toast('Не влезает в этот слот по размеру');
      return;
    }
    if (d.source === 'equip' && d.slotKey === d.target.key) return;
    equipTo(it, d.target.key);
  }

  function dropInBag(d) {
    const it = d.it;
    const t = d.target;
    // Поворот, выбранный клавишей R, — часть намерения игрока. Фиксируем его
    // до укладки, чтобы аварийное «поставить в первое свободное» его не стёрло.
    it.rot = !!d.rotated;
    const dd = dims(it);
    if (d.source === 'equip') it.parent = curParent();

    // бросили на контейнер — кладём внутрь (но не контейнер в контейнер)
    const box = state.items.find(o => o !== it && o.isContainer && !o.parent && (o.parent || null) === curParent() &&
      t.x < o.x + o.w && t.x + dd.w > o.x && t.y < o.y + o.h && t.y + dd.h > o.y);
    if (box) {
      if (it.isContainer) { toast('Контейнер нельзя положить в контейнер'); return; }
      it.parent = box.id;
      it.loc = 'bag'; it.slotKey = null;
      placeInside(box, it);
      toast('В контейнере «' + box.name + '»');
      return;
    }

    if (t.x + dd.w > colsCount() || t.y + dd.h > rowsCount()) {
      if (!placeFirstFree(it, it.id, true)) toast('Не помещается');
    } else if (collides(t.x, t.y, dd.w, dd.h, it.id)) {
      if (!placeFirstFree(it, it.id, true)) toast('Здесь занято');
    } else {
      it.x = t.x; it.y = t.y; it.spill = false;
      it.loc = 'bag'; it.slotKey = null; it.parent = curParent();
    }
  }

  function equipTo(it, slotKey) {
    const slot = SLOT_BY_KEY[slotKey];
    if (!slot) return false;
    if (!slotFits(slotKey, it.w, it.h)) return false;
    const prev = equippedAt(slotKey);
    if (prev && prev.id !== it.id) {
      if (it.loc === 'equip') {
        // обмен между слотами
        prev.slotKey = it.slotKey;
      } else {
        const from = { x: it.x, y: it.y, rot: it.rot };
        prev.loc = 'bag'; prev.slotKey = null; prev.rot = from.rot;
        prev.x = from.x; prev.y = from.y;
        const pd = dims(prev);
        if (prev.x + pd.w > colsCount() || prev.y + pd.h > rowsCount() || collides(prev.x, prev.y, pd.w, pd.h, prev.id)) {
          if (!placeFirstFree(prev, prev.id)) { /* останется в overflow */ }
        }
      }
    }
    it.loc = 'equip'; it.slotKey = slotKey; it.parent = null; it.spill = false;
    return true;
  }

  function unequipToBag(it) {
    if (it.loc !== 'equip') return;
    const freeSlot = it.slotKey;
    it.loc = 'bag'; it.slotKey = null; it.parent = null; it.rot = it.rot;
    if (!placeFirstFree(it, it.id)) {
      it.slotKey = freeSlot; it.loc = 'equip';
      toast('В сумке нет места');
      return false;
    }
    return true;
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && modalEl.classList.contains('open')) { closeModal(); return; }
    if (!drag || !drag.moved) return;
    const k = e.key.toLowerCase();
    if (k === 'r' || k === 'к') {
      e.preventDefault();
      drag.rotated = !drag.rotated;
      sizeGhost();
      moveGhost(drag.lastX, drag.lastY);
      drag.target = targetAt(drag.lastX - drag.grabX + 2, drag.lastY - drag.grabY + 2, drag.lastX, drag.lastY);
      updatePreview();
    } else if (k === 'escape') {
      drag.ghost?.remove();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      drag = null;
      clearDropMarks();
      render();
    }
  }

  /* =========================================================================
     12. Модальные окна
     ========================================================================= */

  function openModal(html) {
    modalBodyEl.innerHTML = html;
    modalEl.classList.add('open');
  }
  function closeModal() { modalEl.classList.remove('open'); modalBodyEl.innerHTML = ''; }

  function modalAction(action, el) {
    const id = el.dataset.id;
    const it = id ? byId(id) : null;
    switch (action) {
      case 'save-item': {
        if (!it) return;
        it.name = (modalBodyEl.querySelector('#m-name')?.value || it.name).trim().slice(0, 80) || it.name;
        it.w = clamp(num(modalBodyEl.querySelector('#m-w')?.value, it.w), 1, 11);
        it.h = clamp(num(modalBodyEl.querySelector('#m-h')?.value, it.h), 1, 10);
        it.wt = Math.max(0, num(modalBodyEl.querySelector('#m-wt')?.value, it.wt || 0));
        if (pendingIcon) it.icon = pendingIcon;

        const imgInput = modalBodyEl.querySelector('#m-img');
        if (imgInput) it.img = normalizeImgUrl(imgInput.value);

        const descEd = modalBodyEl.querySelector('#m-desc');
        if (descEd) {
          const md = normalizeDescMarkup(descEd.value || '');
          const plain = markupToPlain(md);
          const changed = md !== (it.descMd || '') || plain !== (it.desc || '');
          it.descMd = md;
          it.desc = plain;
          it.descHtml = md ? markupToHtml(md) : '';
          if (changed) it.descDirty = true;
        }

        const contBox = modalBodyEl.querySelector('#m-container');
        if (contBox) {
          const wasContainer = it.isContainer;
          it.isContainer = contBox.checked;
          it.capW = clamp(num(modalBodyEl.querySelector('#m-capw')?.value, it.capW || 4), 2, 8);
          it.capH = clamp(num(modalBodyEl.querySelector('#m-caph')?.value, it.capH || 3), 2, 6);
          if (wasContainer && !it.isContainer) {
            for (const o of state.items) if (o.parent === it.id) o.parent = it.parent || null;
          }
          if (it.isContainer && it.parent) {
            it.parent = null;
            it.spill = true;
          }
        }

        if (it.loc === 'equip' && !slotFits(it.slotKey, it.w, it.h)) {
          it.loc = 'bag'; it.slotKey = null;
          placeFirstFree(it, it.id);
        }
        normalizeBag(); closeModal(); render(); save();
        break;
      }
      case 'open-container': if (it) { closeModal(); enterContainer(it.id); } break;
      case 'rotate': if (it) { closeModal(); rotateInPlace(it); } break;
      case 'unequip': if (it) { closeModal(); unequipToBag(it); render(); save(); } break;
      case 'equip': {
        if (!it) return;
        if (it.loc === 'equip') { unequipToBag(it); }
        else {
          const free = fitSlotFor(it);
          if (free) equipTo(it, free.key);
          else toast('Не подходит по размеру ни в один слот');
        }
        closeModal(); render(); save();
        break;
      }
      case 'remove': {
        if (!it) return;
        const doomed = new Set([it.id]);
        // выкидываем и содержимое контейнера (рекурсивно)
        let grew = true;
        while (grew) {
          grew = false;
          for (const o of state.items) {
            if (o.parent && doomed.has(o.parent) && !doomed.has(o.id)) { doomed.add(o.id); grew = true; }
          }
        }
        if (currentContainer && doomed.has(currentContainer)) currentContainer = null;
        state.items = state.items.filter(o => !doomed.has(o.id));
        closeModal(); packAll(); render(); save(); toast('Предмет убран');
        break;
      }
      case 'add-custom': {
        const name = (modalBodyEl.querySelector('#c-name')?.value || '').trim() || 'Предмет';
        const w = clamp(num(modalBodyEl.querySelector('#c-w')?.value, 1), 1, 11);
        const h = clamp(num(modalBodyEl.querySelector('#c-h')?.value, 1), 1, 10);
        const wt = Math.max(0, num(modalBodyEl.querySelector('#c-wt')?.value, 0));
        const copies = clamp(num(modalBodyEl.querySelector('#c-qty')?.value, 1), 1, 30);
        const isContainer = !!modalBodyEl.querySelector('#c-container')?.checked;
        const img = normalizeImgUrl(modalBodyEl.querySelector('#c-img')?.value || '');
        addItem({ name, w, h, wt, copies, isContainer, capW: 4, capH: 3, img, icon: pendingIcon || guessIcon(name) });
        pendingIcon = null;
        break;
      }
      case 'import-text': {
        const txt = modalBodyEl.querySelector('#t-text')?.value || '';
        closeModal();
        rebuildFromText(txt, editorOf(sourceEl));
        break;
      }
      case 'copy-text': {
        const txt = exportText();
        copy(txt);
        toast('Список скопирован');
        break;
      }
      case 'export-json': {
        const txt = JSON.stringify({ items: state.items, settings: state.settings }, null, 2);
        copy(txt);
        toast('JSON скопирован');
        break;
      }
      case 'import-json': {
        const raw = modalBodyEl.querySelector('#j-text')?.value || '';
        try {
          const data = JSON.parse(raw);
          if (!Array.isArray(data.items)) throw new Error('нет items');
          state.items = data.items.map(saneItem).filter(Boolean);
          if (data.settings) Object.assign(state.settings, data.settings);
          normalizeBag(); closeModal(); render(); save(); toast('Импортировано');
        } catch (err) { toast('Не получилось разобрать JSON'); }
        break;
      }
      case 'save-settings': {
        const strRaw = modalBodyEl.querySelector('#s-str')?.value;
        state.settings.strength = strRaw === '' || strRaw == null ? null : clamp(num(strRaw, 10), 1, 30);
        state.settings.autoSize = !!modalBodyEl.querySelector('#s-auto-size')?.checked;
        rootRows = clamp(num(modalBodyEl.querySelector('#s-rows')?.value, rootRows), 3, 10);
        if (state.settings.autoSize) rootCols = autoCols();
        state.settings.syncBack = !!modalBodyEl.querySelector('#s-sync')?.checked;
        closeModal();
        normalizeBag(); render(); save();
        remount();
        break;
      }
      case 'reset-layout': {
        packAll(); closeModal(); render(); save(); toast('Раскладка сброшена');
        break;
      }
      case 'reset-all': {
        state.items = []; state.coins = 0;
        closeModal(); render(); save(); toast('Инвентарь очищен');
        break;
      }
      case 'reread': {
        closeModal();
        const block = findEquipmentBlock();
        if (block && block.text.trim()) rebuildFromText(block.text, block.editor);
        else toast('Текст «Снаряжения» не найден');
        break;
      }
      case 'open-text': openTextDialog(); break;
      case 'close': closeModal(); break;
    }
  }

  let pendingIcon = null;
  let iconQuery = '';

  function iconGridHtml(selected) {
    const list = ICON_NAMES.filter(n => !iconQuery || (iconLabel(n) + ' ' + n).toLowerCase().includes(iconQuery));
    const cells = list.map(n =>
      `<button type="button" class="icon-cell${n === selected ? ' active' : ''}" data-icon="${n}" title="${esc(iconLabel(n))}">${svg(n)}</button>`
    ).join('');
    return `<div class="icon-grid">${cells || '<div class="sub">ничего не найдено</div>'}</div>`;
  }

  function refreshIconGrid(selected) {
    const box = modalBodyEl.querySelector('#icon-grid-box');
    if (box) box.innerHTML = iconGridHtml(selected);
  }

  function pickIcon(name) {
    pendingIcon = name;
    modalBodyEl.querySelectorAll('.icon-cell').forEach(el => el.classList.toggle('active', el.dataset.icon === name));
  }

  function iconPickerHtml(selected) {
    return `
      <label>Иконка</label>
      <input type="text" id="icon-search" placeholder="Поиск иконки: меч, зелье, еда…" value="${esc(iconQuery)}">
      <div id="icon-grid-box">${iconGridHtml(selected)}</div>
    `;
  }

  function openItemDialog(it) {
    pendingIcon = it.icon;
    iconQuery = '';
    const descMd = descMarkupToEdit(descMarkupOf(it));
    openModal(`
      <div class="m-item-head">
        <div class="ic">${artHtml(it, null, it.rot)}</div>
        <div>
          <h3>${esc(it.name)}</h3>
          <div class="sub">${it.w}×${it.h}${it.wt ? ' · ' + fmtW(it.wt) + ' фнт' : ''}${it.isContainer ? ' · контейнер' : ''}${it.loc === 'equip' ? ' · надето' : ''}</div>
        </div>
      </div>
      <label for="m-name">Название</label>
      <input type="text" id="m-name" value="${esc(it.name)}">
      <div class="row">
        <div><label for="m-w">Ширина</label><input type="number" id="m-w" min="1" max="11" value="${it.w}"></div>
        <div><label for="m-h">Высота</label><input type="number" id="m-h" min="1" max="10" value="${it.h}"></div>
        <div><label for="m-wt">Вес, фнт</label><input type="number" id="m-wt" min="0" step="0.5" value="${fmtW(it.wt || 0)}"></div>
      </div>
      <label for="m-img">Картинка предмета — ссылка (png, webp)</label>
      <input type="text" id="m-img" placeholder="https://example.com/item.png" value="${esc(it.img || '')}">
      <div class="img-preview" id="m-img-preview"></div>
      <label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:12px;margin-top:10px">
        <input type="checkbox" id="m-container"${it.isContainer ? ' checked' : ''}> контейнер (двойной клик — открыть)
      </label>
      <div class="row" id="m-caps" style="${it.isContainer ? '' : 'display:none'}">
        <div><label for="m-capw">Клеток в ширину</label><input type="number" id="m-capw" min="2" max="8" value="${it.capW || 4}"></div>
        <div><label for="m-caph">Клеток в высоту</label><input type="number" id="m-caph" min="2" max="6" value="${it.capH || 3}"></div>
      </div>
      <label>Описание <span class="sub" style="display:inline;font-size:10px">— теги [b] [i] [u] [s] [br]</span></label>
      <div class="desc-tools">
        <button type="button" data-dcmd="b" title="Жирный"><b>B</b></button>
        <button type="button" data-dcmd="i" title="Курсив"><i>I</i></button>
        <button type="button" data-dcmd="u" title="Подчёркнутый"><u>U</u></button>
        <button type="button" data-dcmd="s" title="Зачёркнутый"><s>S</s></button>
        <button type="button" data-dcmd="br" title="Перенос строки [br]">↵</button>
      </div>
      <textarea id="m-desc" class="desc-edit" placeholder="Текст описания. [b]жирный[/b], [i]курсив[/i], [br] перенос строки">${esc(descMd)}</textarea>
      <div class="desc-preview" id="m-desc-preview"></div>
      ${iconPickerHtml(it.icon)}
      <div class="m-actions">
        <button class="btn primary" data-m="save-item" data-id="${it.id}">Сохранить</button>
        ${it.isContainer ? `<button class="btn" data-m="open-container" data-id="${it.id}">Открыть</button>` : ''}
        ${it.w !== it.h ? `<button class="btn" data-m="rotate" data-id="${it.id}">Повернуть</button>` : ''}
        ${!it.isContainer ? `<button class="btn" data-m="equip" data-id="${it.id}">${it.loc === 'equip' ? 'В сумку' : 'Надеть'}</button>` : ''}
        <span class="spacer"></span>
        <button class="btn danger" data-m="remove" data-id="${it.id}">Удалить</button>
        <button class="btn ghost" data-m="close">Закрыть</button>
      </div>
    `);
    bindIconPicker();
    bindDescTools();
    bindImageField('m-img', 'm-img-preview');
    const cont = modalBodyEl.querySelector('#m-container');
    const caps = modalBodyEl.querySelector('#m-caps');
    if (cont && caps) cont.addEventListener('change', () => { caps.style.display = cont.checked ? '' : 'none'; });
  }

  // Текстовое поле описания: теги вставляются по выделению, снизу — превью.
  function bindDescTools() {
    const ta = modalBodyEl.querySelector('#m-desc');
    if (!ta) return;
    const prev = modalBodyEl.querySelector('#m-desc-preview');
    const refresh = () => {
      if (!prev) return;
      const html = markupToHtml(normalizeDescMarkup(ta.value));
      prev.innerHTML = html;
      prev.style.display = html ? '' : 'none';
    };
    const insert = text => {
      const s = ta.selectionStart, e = ta.selectionEnd;
      ta.setRangeText(text, s, e, 'end');
      ta.focus();
      refresh();
    };
    const wrap = (open, close) => {
      const s = ta.selectionStart, e = ta.selectionEnd;
      const sel = ta.value.slice(s, e) || 'текст';
      ta.setRangeText(open + sel + close, s, e, 'end');
      ta.focus();
      ta.setSelectionRange(s + open.length, s + open.length + sel.length);
      refresh();
    };
    ta.addEventListener('input', refresh);
    modalBodyEl.querySelectorAll('[data-dcmd]').forEach(btn => {
      btn.addEventListener('pointerdown', e => e.preventDefault());
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.dcmd;
        if (cmd === 'br') {
          insert('[br]');
        } else if (cmd === 'b') {
          wrap('[b]', '[/b]');
        } else if (cmd === 'i') {
          wrap('[i]', '[/i]');
        } else if (cmd === 'u') {
          wrap('[u]', '[/u]');
        } else if (cmd === 's') {
          wrap('[s]', '[/s]');
        }
      });
    });
    refresh();
  }

  // Поле «ссылка на картинку» с превью.
  function bindImageField(inputId, previewId) {
    const inp = modalBodyEl.querySelector('#' + inputId);
    const prev = modalBodyEl.querySelector('#' + previewId);
    if (!inp || !prev) return;
    const refresh = () => {
      const raw = inp.value.trim();
      const url = normalizeImgUrl(raw);
      if (!url) {
        prev.innerHTML = raw ? '<span class="sub">Некорректная ссылка</span>' : '';
        return;
      }
      prev.innerHTML = `<img src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
    };
    inp.addEventListener('input', refresh);
    inp.addEventListener('change', refresh);
    refresh();
  }

  function bindIconPicker() {
    const s = modalBodyEl.querySelector('#icon-search');
    if (s) s.addEventListener('input', () => { iconQuery = s.value.trim().toLowerCase(); refreshIconGrid(pendingIcon); });
  }

  function openAddDialog() {
    pendingIcon = null;
    iconQuery = '';
    openModal(`
      <h3>Новый предмет</h3>
      <div class="sub">Название, размер в клетках, вес, иконка и картинка</div>
      <label for="c-name">Название</label>
      <input type="text" id="c-name" placeholder="Например, Длинный меч">
      <div class="row">
        <div><label for="c-w">Ширина</label><input type="number" id="c-w" min="1" max="11" value="1"></div>
        <div><label for="c-h">Высота</label><input type="number" id="c-h" min="1" max="10" value="1"></div>
        <div><label for="c-qty">Сколько</label><input type="number" id="c-qty" min="1" max="30" value="1"></div>
        <div><label for="c-wt">Вес, фнт</label><input type="number" id="c-wt" min="0" step="0.5" value="0"></div>
      </div>
      <label for="c-img">Картинка предмета — ссылка (png, webp)</label>
      <input type="text" id="c-img" placeholder="https://example.com/item.png">
      <div class="img-preview" id="c-img-preview"></div>
      ${curParent() ? '' : `<label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:12px;margin-top:10px">
        <input type="checkbox" id="c-container"> контейнер (внутрь можно класть предметы)
      </label>`}
      ${iconPickerHtml(null)}
      <div class="m-actions">
        <button class="btn primary" data-m="add-custom">Добавить</button>
        <span class="spacer"></span>
        <button class="btn ghost" data-m="close">Закрыть</button>
      </div>
    `);
    bindIconPicker();
    bindImageField('c-img', 'c-img-preview');
  }

  function openSettings() {
    openModal(`
      <h3>Настройки</h3>
      <div class="sub">Сила определяет ширину сумки: 4 колонки +1 за каждые 2 силы сверх 8</div>
      <div class="row">
        <div><label for="s-str">Сила (пусто — авто)</label><input type="number" id="s-str" min="1" max="30" value="${state.settings.strength ?? ''}" placeholder="${strengthAuto}"></div>
        <div><label for="s-rows">Рядов</label><input type="number" id="s-rows" min="3" max="10" value="${rowsCount()}"></div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:12px;margin-top:12px">
        <input type="checkbox" id="s-auto-size"${state.settings.autoSize ? ' checked' : ''}> пересчитывать размер инвентаря при изменении силы
      </label>
      <label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:12px;margin-top:8px">
        <input type="checkbox" id="s-auto"${state.settings.autoEquip ? ' checked' : ''}> надевать подходящие предметы при разборе текста
      </label>
      <label style="display:flex;align-items:center;gap:8px;text-transform:none;letter-spacing:0;font-size:12px;margin-top:8px">
        <input type="checkbox" id="s-sync"${state.settings.syncBack ? ' checked' : ''}> записывать раскладку обратно в текст снаряжения
      </label>
      <div class="sub" style="margin-top:12px">Панель встраивается в лист под подписью «Снаряжение».</div>
      <div class="m-actions">
        <button class="btn primary" data-m="save-settings">Сохранить</button>
        <span class="spacer"></span>
        <button class="btn ghost" data-m="close">Закрыть</button>
      </div>
      <div class="m-actions" style="border-top:1px solid rgba(0,0,0,.12);padding-top:12px">
        <button class="btn" data-m="open-text">Текст и экспорт</button>
        <button class="btn" data-m="reread">Пересобрать из текста листа</button>
        <button class="btn" data-m="reset-layout">Сбросить раскладку</button>
        <button class="btn danger" data-m="reset-all">Очистить инвентарь</button>
      </div>
    `);
  }

  function openTextDialog() {
    openModal(`
      <h3>Текст снаряжения</h3>
      <div class="sub">Вставьте YAML из блока «Снаряжение» — предметы соберутся заново. Или скопируйте текущий.</div>
      <textarea id="t-text" placeholder="size: 7x5&#10;strength: 10&#10;equipment:&#10;- i1 | hand1 | Длинный меч | 1x3 | 3 фнт | sword | 0&#10;bag:&#10;- i2 | Яблоко | 1x1 | 0.5 фнт | 1,1 | apple | 0">${esc(exportText())}</textarea>
      <div class="m-actions">
        <button class="btn primary" data-m="import-text">Пересобрать</button>
        <button class="btn" data-m="copy-text">Копировать</button>
        <span class="spacer"></span>
        <button class="btn ghost" data-m="close">Закрыть</button>
      </div>
      <div class="sub" style="margin-top:10px">JSON для переноса раскладки:</div>
      <textarea id="j-text" style="min-height:80px" placeholder='{"items":[…]}'></textarea>
      <div class="m-actions">
        <button class="btn" data-m="export-json">Экспорт JSON</button>
        <button class="btn" data-m="import-json">Импорт JSON</button>
      </div>
    `);
  }

  /* =========================================================================
     13. Действия с предметами
     ========================================================================= */

  function addItem(data) {
    const copies = clamp(num(data.copies, 1), 1, 30);
    let failed = 0;
    for (let i = 0; i < copies; i++) {
      const it = saneItem({
        id: uid(), name: data.name, icon: data.icon, img: data.img, w: data.w, h: data.h,
        desc: data.desc || '', wt: data.wt || 0,
        isContainer: !!data.isContainer, capW: data.capW, capH: data.capH,
        x: 0, y: 0, loc: 'bag', parent: data.isContainer ? null : curParent()
      });
      state.items.push(it);
      if (!placeFirstFree(it, it.id)) failed++;
    }
    if (failed) toast(failed === copies ? 'Не влезает — освободите место' : 'Часть предметов не влезла');
    closeModal(); render(); save();
  }

  function rootCollides(x, y, w, h, ignoreId) {
    const cols = clamp(rootCols, 3, 20), rows = clamp(rootRows, 3, 10);
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return true;
    for (const o of state.items) {
      if (o.id === ignoreId || o.loc !== 'bag' || o.parent || o.spill) continue;
      const d = dims(o);
      if (x < o.x + d.w && x + w > o.x && y < o.y + d.h && y + h > o.y) return true;
    }
    return false;
  }

  function placeInRoot(it) {
    const cols = clamp(rootCols, 3, 20), rows = clamp(rootRows, 3, 10);
    const variants = orientationVariants(it);
    for (const v of variants) {
      if (v.w > cols || v.h > rows) continue;
      for (let y = 0; y <= rows - v.h; y++) {
        for (let x = 0; x <= cols - v.w; x++) {
          if (!rootCollides(x, y, v.w, v.h, it.id)) {
            it.x = x; it.y = y; it.rot = v.rot; it.spill = false;
            return true;
          }
        }
      }
    }
    it.spill = true;
    return false;
  }

  function insideCollides(boxId, x, y, w, h, ignoreId) {
    const box = byId(boxId);
    if (!box) return true;
    const cols = clamp(num(box.capW, 4), 2, 8), rows = clamp(num(box.capH, 3), 2, 6);
    if (x < 0 || y < 0 || x + w > cols || y + h > rows) return true;
    for (const o of state.items) {
      if (o.id === ignoreId || o.parent !== boxId || o.spill) continue;
      const d = dims(o);
      if (x < o.x + d.w && x + w > o.x && y < o.y + d.h && y + h > o.y) return true;
    }
    return false;
  }

  function placeInside(box, it) {
    if (!box || it.isContainer) return false;
    const cols = clamp(num(box.capW, 4), 2, 8), rows = clamp(num(box.capH, 3), 2, 6);
    const variants = orientationVariants(it);
    for (const v of variants) {
      if (v.w > cols || v.h > rows) continue;
      for (let y = 0; y <= rows - v.h; y++) {
        for (let x = 0; x <= cols - v.w; x++) {
          if (!insideCollides(box.id, x, y, v.w, v.h, it.id)) {
            it.x = x; it.y = y; it.rot = v.rot; it.spill = false;
            return true;
          }
        }
      }
    }
    it.spill = true;
    return false;
  }

  function exportText() {
    return exportLSS();
  }

  function copy(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text); return; }
    } catch (e) { }
    const ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { }
    ta.remove();
  }

  let toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('on'), 1900);
  }

  /* =========================================================================
     14. Монтирование в лист
     Панель встаёт перед блоком, у которого подпись «Снаряжение», и читает
     его digital-text-block__textarea.
     ========================================================================= */

  const EQUIPMENT_LABEL = 'снаряжение';

  // Текст редактора построчно. У скрытого блока innerText теряет переносы,
  // поэтому абзацы собираем из дочерних блоков.
  const TEXT_BLOCK_TAGS = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|TR)$/;
  function readNodeText(node) {
    const text = node.innerText;
    if (text && text.includes('\n')) return text.trim();
    const kids = [...node.childNodes];
    const hasBlocks = kids.some(n => n.nodeType === 1 && TEXT_BLOCK_TAGS.test(n.tagName));
    if (!hasBlocks) return (text || node.textContent || '').trim();
    return kids
      .map(n => n.nodeType === 1 ? readNodeText(n) : (n.nodeValue || '').trim())
      .filter(Boolean)
      .join('\n');
  }

  function isVisibleEl(el) {
    if (!el || !el.isConnected) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 60 || r.height < 12) return false;
    let node = el;
    for (let i = 0; i < 6 && node && node !== document.body; i++) {
      const cs = getComputedStyle(node);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      node = node.parentElement;
    }
    return true;
  }

  // Блок снаряжения ищем по подписи: digital-text-block__label с текстом
  // «Снаряжение». Читаем только digital-text-block__textarea, который стоит
  // после этой подписи в том же блоке.
  function findEquipmentBlock() {
    let withText = null;
    let any = null;
    for (const label of document.querySelectorAll('.digital-text-block__label')) {
      if (normalizeText(label.textContent).toLowerCase() !== EQUIPMENT_LABEL) continue;
      if (label.closest('#lss-inv-tetris')) continue;

      // подпись и textarea живут в одном блоке — ищем их общий контейнер
      let box = label.parentElement;
      while (box && box !== document.body && !box.querySelector('.digital-text-block__textarea')) {
        box = box.parentElement;
      }
      if (!box || box === document.body) continue;

      const area = [...box.querySelectorAll('.digital-text-block__textarea')]
        .find(el => label.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (!area) continue;

      const editor = area.querySelector('[contenteditable="true"]') || area;
      const candidate = {
        el: box,
        container: box,
        editor,
        text: readNodeText(editor)
      };
      if (!any) any = candidate;
      if (!candidate.text) continue;
      if (isVisibleEl(box)) return candidate;
      if (!withText) withText = candidate;
    }
    return withText || any;
  }

  function equipAllPossible() {
    if (!state.settings.autoEquip) return;
    for (const it of state.items) {
      if (it.loc === 'equip') continue;
      const free = fitSlotFor(it);
      if (free) { it.loc = 'equip'; it.slotKey = free.key; }
    }
  }

  // Текст листа — полный снимок состояния: чего в нём нет, то удалено.
  // Поэтому state.items заменяется целиком, в том числе на пустой список.
  // Раньше пустой/ещё не загруженный лист нового персонажа оставлял старые
  // предметы, и следующая запись переносила их в чужой текст.
  function importFrom(text, force, editorEl) {
    const raw = String(text == null ? '' : text);
    if (!force && state.items.length) return false;
    // Пустой редактор — это ещё не «пустой инвентарь»: лист мог не успеть
    // отрисоваться. Ждём настоящий текст (или смену листа).
    if (!raw.trim() && state.items.length) return false;

    const parsed = parseEquipmentText(raw, editorEl || editorOf(sourceEl));
    lastSerialized = editorEl ? readNodeText(editorEl) : raw;
    state.items = parsed.items;
    if (currentContainer && !state.items.some(i => i.id === currentContainer)) currentContainer = null;
    if (parsed.coins) state.coins = parsed.coins;
    if (parsed.cols) rootCols = parsed.cols;
    if (parsed.rows) rootRows = parsed.rows;
    if (parsed.strength) strengthAuto = parsed.strength;
    inferAutoSize(parsed);
    // При включённом автопересчёте ширина из текста не главная: её задаёт сила.
    if (state.settings.autoSize) rootCols = autoCols();
    layoutParsed(state.items);
    dirty = false;
    dirtyVersion++;
    writeAttempts = 0;
    render();
    return parsed.items.length > 0;
  }

  /* --- смена персонажа / листа --- */

  function currentSheetKey() {
    const m = String(location.pathname || '').match(/\/characters\/(?:digital|anima)\/([^/?#]+)/i);
    return m ? m[1] : String(location.pathname || '').replace(/\/+$/, '');
  }

  // id персонажа из шапки листа. Нужен на время перехода: адрес уже новый,
  // а DOM ещё показывает старый лист (или наоборот).
  function sheetKeyFromDom() {
    try {
      const links = document.querySelectorAll(
        '.digital-header a[href*="/characters/"], .digital__slide-equipment a.digital-coins[href*="/characters/"]'
      );
      for (const a of links) {
        const m = String(a.getAttribute('href') || '').match(/\/characters\/(?:digital|anima)\/([^/?#]+)/);
        if (m) return m[1];
      }
    } catch (err) { }
    return null;
  }

  function sheetDomReady() {
    const domKey = sheetKeyFromDom();
    if (!domKey || domKey === currentSheetKey()) return true;
    // Если DOM подозрительно долго показывает старый лист, доверяем адресу.
    return sheetSwitchAt > 0 && Date.now() - sheetSwitchAt > 4000;
  }

  let mountRetryTimer = null;
  let sheetSwitchAt = Date.now();

  // Лист может дорисоваться позже клика/перехода — несколько раз проверяем.
  function queueMountRetry(left) {
    if (!host) return;
    clearTimeout(mountRetryTimer);
    let budget = left == null ? 25 : left;
    const tick = () => {
      mountRetryTimer = null;
      if (!host) return;
      if (!sheetDomReady()) {
        if (budget-- > 0) mountRetryTimer = setTimeout(tick, 200);
        return;
      }
      const block = findEquipmentBlock();
      if (block && block.editor && block.editor.isConnected) { mount(); return; }
      if (budget-- > 0) mountRetryTimer = setTimeout(tick, 200);
    };
    mountRetryTimer = setTimeout(tick, 80);
  }

  // Полный сброс при переходе на другой лист: старые предметы не должны
  // ни показываться, ни записываться в новый текст.
  function beginSheetSwitch() {
    const key = currentSheetKey();
    if (key === loadedSheetKey && sheetLoaded) return false;
    loadedSheetKey = key;
    sheetLoaded = false;
    sheetSwitchAt = Date.now();
    dirty = false;
    dirtyVersion++;
    writeAttempts = 0;
    clearTimeout(writeTimer);
    writeTimer = null;
    writeInFlight = false;
    clearTimeout(mountRetryTimer);
    mountRetryTimer = null;
    state.items = [];
    state.coins = 0;
    currentContainer = null;
    lastSerialized = '';
    sourceEl = null;
    detachStats();
    strengthAuto = detectStrength() || 10;
    rootCols = autoCols();
    rootRows = clamp(CFG.rows, 3, 10);
    if (modalEl && modalEl.classList.contains('open')) closeModal();
    if (host) {
      if (host.parentElement !== document.body) {
        suppressSync();
        document.body.appendChild(host);
      }
      host.style.display = 'none';
    }
    mounted = false;
    render();
    return true;
  }

  let syncSuppress = 0;

  // Пока мы сами трогаем DOM, наблюдатель молчит — иначе лист «дёргается».
  function suppressSync(ms) {
    syncSuppress++;
    setTimeout(() => { syncSuppress = Math.max(0, syncSuppress - 1); }, ms || 600);
  }

  function hostBefore(box) {
    return host.parentElement === box.parentElement &&
      !!(host.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING);
  }

  function placeInline(block) {
    const box = block.container;
    if (!box || !box.parentElement) return false;

    if (!hostBefore(box)) {
      suppressSync();
      box.insertAdjacentElement('beforebegin', host);
    }
    host.classList.remove('open');
    host.style.display = '';
    sourceEl = box;
    // Панель встала в лист — теперь виден настоящий фон за ней. Пересобираем
    // тему: при первом запуске в этот момент она могла быть ещё «светлой».
    refreshTheme(box, true);

    // После смены персонажа читаем текст всегда: он может быть пустым, и
    // старую раскладку нужно выбросить, а не сохранить.
    if (!sheetLoaded || normalizeText(block.text) !== normalizeText(lastSerialized)) {
      importFrom(block.text, true, block.editor);
    }
    sheetLoaded = true;
    attachStats();
    return true;
  }

  function hideHost() {
    detachStats();
    if (host.parentElement !== document.body) {
      suppressSync();
      document.body.appendChild(host);
    }
    host.style.display = 'none';
    mounted = false;
  }

  /* --- блок «грузоподъёмность · размер · вес» --- */

  // На листе это первый flex-ряд вкладки «Снаряжение». Ищем только прямых
  // детей — чтобы не зацепить похожие ряды внутри описаний.
  function statsRowFromSheet() {
    const scope = (host && host.closest('.digital__slide-equipment')) ||
      document.querySelector('.digital__slide-equipment');
    if (!scope) return null;
    const rows = [...scope.children].filter(el =>
      el !== host && el.classList && el.classList.contains('mantine-Flex-root'));
    return rows.find(el =>
      el.querySelector('.digital-boxed-value, .boxed') ||
      /грузоподъёмность/i.test(el.textContent || '')) || null;
  }

  function attachStats() {
    if (!host || !statsMount || !statsMount.isConnected) return;
    const row = statsRowFromSheet();
    // Ряд уже на своём месте.
    if (statsRow && statsRow.isConnected && statsRow.parentElement === statsMount &&
      (!row || row === statsRow)) return;
    if (!row) return;

    suppressSync();
    if (statsRow && statsRow !== row && statsRow.parentElement === statsMount) statsRow.remove();
    if (!statsRow || statsRow !== row) {
      statsHome = { parent: row.parentElement, next: row.nextSibling };
      statsPrevMargin = row.style.marginBottom;
    }
    statsRow = row;
    // В шапке листа у ряда был нижний отступ — в панели он лишний.
    row.style.marginBottom = '0';
    if (row.parentElement !== statsMount) statsMount.appendChild(row);
  }

  // Возвращаем ряд листу: панель могут скрыть или переключить персонажа.
  function detachStats() {
    if (!statsRow) return;
    suppressSync();
    const home = statsHome;
    if (home && home.parent && home.parent.isConnected) {
      if (statsPrevMargin != null) statsRow.style.marginBottom = statsPrevMargin;
      if (home.next && home.next.parentNode === home.parent) home.parent.insertBefore(statsRow, home.next);
      else home.parent.appendChild(statsRow);
    } else {
      statsRow.remove();
    }
    statsRow = null;
    statsHome = null;
    statsPrevMargin = null;
  }

  function mount() {
    if (!host) return;
    // Ждём, пока DOM переключится на лист из адреса: иначе можно прочитать
    // текст старого персонажа и решить, что инвентарь не изменился.
    if (!sheetDomReady()) { queueMountRetry(); return; }
    const block = findEquipmentBlock();
    if (!block || !placeInline(block)) { hideHost(); queueMountRetry(4); return; }
    mounted = true;
    render();
  }

  function remount() {
    if (!host) return;
    host.remove();
    mounted = false;
    mount();
  }

  // Пересчитываем место, когда лист перерисовался или переключили вкладку
  const syncPlacement = debounce(() => {
    if (!host || drag) return;
    if (modalEl && modalEl.classList.contains('open')) return;

    if (currentSheetKey() !== loadedSheetKey) {
      beginSheetSwitch();
      queueMountRetry();
      return;
    }
    if (!sheetDomReady()) { queueMountRetry(); return; }

    const block = findEquipmentBlock();
    if (!block) {
      if (syncSuppress) return;
      if (host.style.display !== 'none') hideHost();
      return;
    }

    const textChanged = !sheetLoaded || normalizeText(block.text) !== normalizeText(lastSerialized);
    // Пока остывает наша собственная запись в лист, панель лишний раз не
    // переставляем, но чужую правку текста (ручную правку, смену персонажа)
    // читаем всегда — иначе она теряется, если попала в это окно.
    if (syncSuppress && !textChanged) return;

    // сила могла измениться в листе (повышение уровня и т.п.)
    const nowStrength = detectStrength();
    if (nowStrength && nowStrength !== strengthAuto) {
      strengthAuto = nowStrength;
      if (syncAutoSize()) {
        render();
      } else if (state.settings.strength == null) {
        normalizeBag(); render();
      }
    }

    // текст листа правили или это уже другой персонаж — перечитываем
    if (textChanged) {
      importFrom(block.text, true, block.editor);
      sheetLoaded = true;
    }

    // Панель могла ещё не стоять в листе (вкладка отрисовалась позже) —
    // ставим её в любом случае, даже если предметов в тексте нет.
    if (host.style.display === 'none') host.style.display = '';
    if (sourceEl !== block.container || !hostBefore(block.container)) placeInline(block);
    else {
      attachStats();
      // Тема могла «догнать» панель уже после монтирования (быстрая F5).
      refreshTheme(block.container, false);
    }
  }, 500);

  /* =========================================================================
     15. Автоопределение силы и монет
     ========================================================================= */

  function detectStrength() {
    // <a class="digital-ability__name-link">Сила<span class="digital-ability__score">20</span></a>
    try {
      for (const link of document.querySelectorAll('.digital-ability__name-link')) {
        const text = (link.textContent || '').trim();
        if (!/^сила/i.test(text)) continue;
        const scoreEl = link.querySelector('.digital-ability__score');
        const n = parseInt(scoreEl ? scoreEl.textContent : text.replace(/[^\d]/g, ''), 10);
        if (n >= 1 && n <= 40) return n;
      }
    } catch (e) { }
    return null;
  }

  /* =========================================================================
     16. Старт и наблюдение за SPA-переходами
     ========================================================================= */

  function boot() {
    const detected = detectStrength();
    if (detected) strengthAuto = detected;
    rootCols = autoCols();
    rootRows = clamp(CFG.rows, 3, 10);

    // текст снаряжения ищем до монтирования — он нужен для первого разбора
    const pre = findEquipmentBlock();
    if (pre) sourceEl = pre.container;

    buildUI();
    // Тему собираем заново уже после разметки: к этому моменту видно, какой
    // фон реально стоит за панелью (на быстрой перезагрузке — не сразу).
    themeSig = '';
    refreshTheme(sourceEl || null, true);

    // первый разбор текста. Читаем даже пустой лист — чтобы не записать в
    // него раскладку от предыдущего персонажа.
    if (!state.items.length && pre) {
      const parsed = parseEquipmentText(pre.text, pre.editor);
      state.items = parsed.items;
      if (parsed.coins) state.coins = parsed.coins;
      if (parsed.strength) strengthAuto = parsed.strength;
      if (parsed.cols) rootCols = parsed.cols;
      if (parsed.rows) rootRows = parsed.rows;
      inferAutoSize(parsed);
      if (state.settings.autoSize) rootCols = autoCols();
      layoutParsed(state.items);
      lastSerialized = pre.editor ? readNodeText(pre.editor) : pre.text;
    }
    // кошелёк: если в тексте монет не нашлось — смотрим на сам лист
    if (!state.coins) {
      const coinMatch = (document.body.innerText || '').match(/(\d{1,5})\s*(зм|gp|золот)/i);
      if (coinMatch) state.coins = +coinMatch[1];
    }

    mount();

    // лист может дорисовываться после загрузки — несколько повторных попыток
    const lateCheck = () => {
      // Лист мог переключиться на тёмную тему уже после старта — пересобираем.
      if (host && document.contains(host)) refreshTheme(sourceEl, true);
      const again = detectStrength();
      if (again && again !== strengthAuto) {
        strengthAuto = again;
        if (!syncAutoSize()) normalizeBag();
        render();
      }
      if (!host || !document.contains(host)) mount();
      else syncPlacement();
    };
    [1200, 3000, 6000].forEach(ms => setTimeout(lateCheck, ms));

    watchSpa();
    console.info(`[LSS InvTetris] v${VERSION} · предметов: ${state.items.length}`);
  }

  function watchSpa() {
    let lastHref = location.href;
    const onNav = () => {
      if (location.href === lastHref) return;
      lastHref = location.href;
      if (beginSheetSwitch()) queueMountRetry();
      else syncPlacement();
    };
    for (const m of ['pushState', 'replaceState']) {
      const orig = history[m];
      history[m] = function () {
        const r = orig.apply(this, arguments);
        setTimeout(onNav, 60);
        return r;
      };
    }
    window.addEventListener('popstate', onNav);
    window.addEventListener('pageshow', () => {
      lastHref = location.href;
      if (beginSheetSwitch()) queueMountRetry();
      else syncPlacement();
    });

    // лист перерисовывается, вкладки переключаются — следим за местом панели
    const mo = new MutationObserver(debounce((records) => {
      if (!host || syncSuppress) return;
      // Игнорируем только правки внутри самой панели. Изменения в редакторе
      // снаряжения — наоборот, главный сигнал: лист перерисовали, вкладку
      // открыли или загрузили другого персонажа. Раньше они тоже считались
      // «своими», и при смене персонажа инвентарь оставался старым.
      const own = records.every(r => r.target && host.contains(r.target));
      if (own) return;
      if (!document.contains(host)) { mounted = false; mount(); return; }
      syncPlacement();
    }, 400));
    mo.observe(document.body, { childList: true, subtree: true });
    // Смена темы листа — это правка атрибутов/классов на <html>, <body> или
    // на контейнере [data-theme]. Следим отдельным наблюдателем: у одного
    // MutationObserver повторный observe() на том же узле заменяет настройки,
    // и общий наблюдатель за детьми перестал бы получать записи.
    const moTheme = new MutationObserver(debounce(() => {
      if (!host || drag) return;
      syncPlacement();
    }, 300));
    const themeAttrs = { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] };
    moTheme.observe(document.documentElement, themeAttrs);
    if (document.body) moTheme.observe(document.body, themeAttrs);
    const themeRoot = document.querySelector('[data-theme]');
    if (themeRoot && themeRoot !== document.documentElement && themeRoot !== document.body) {
      moTheme.observe(themeRoot, themeAttrs);
    }

    // переключение вкладок часто не меняет DOM — ловим клики и фокус
    document.addEventListener('click', debounce(syncPlacement, 320), true);
    document.addEventListener('keyup', debounce(syncPlacement, 320));
  }

  /* =========================================================================
     17. Поехали
     ========================================================================= */

  // Отладочный доступ: удобно проверять раскладку и дергать состояние руками.
  window.__LSS_INV_TETRIS_DEBUG = {
    get state() { return state; },
    get cols() { return colsCount(); },
    get rows() { return rowsCount(); },
    get host() { return host; },
    get shadow() { return shadow; },
    get drag() { return drag; },
    get theme() { return Object.assign({}, theme); },
    get icons() { return Object.assign({}, iconBodies); },
    get iconLabels() { return Object.assign({}, iconLabels); },
    sample, isOpaque,
    byId, collides, packAll, render, save, mount, addItem, enterContainer, leaveContainer, yamlText,
    parseEquipmentText, exportLSS, findEquipmentBlock, detectStrength,
    markupToHtml, markupToPlain, descMarkupOf, normalizeDescMarkup, htmlToDescMarkup, normalizeImgUrl,
    importFrom, beginSheetSwitch, currentSheetKey, writeBlockToEditor,
    attachStats, detachStats, autoCols, syncAutoSize, inferAutoSize, refreshTheme, harvestTheme,
    get sheetLoaded() { return sheetLoaded; },
    get strength() { return strengthAuto; }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
