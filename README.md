
Все представленные юзерскрипты используются с помощью расширений для браузера, типа Tampermonkey ([подробнее](https://www.tampermonkey.net/))

# Tetris Inventory - Тетрис-инвентарь (из PoE, Diablo и т.п.)

![](https://raw.githubusercontent.com/Lizardeon/LongStoryShort_extensions/refs/heads/main/TetrisInventory.png)

Рисует снаряжение как инвентарь-тетрис — paperdoll со слотами, сумка-сетка, перетаскивание, поворот, контейнеры.

### Использование YAML в текстовом блоке "Снаряжение"

Скрипт считывает текст YAML из блока с названием "Снаряжение", и выше него "рендерит" блок с paperdoll'ом.

![](https://raw.githubusercontent.com/Lizardeon/LongStoryShort_extensions/refs/heads/main/TetrisInventory2.png)

Изменения пишутся в `.digital-text-block__textarea` (ProseMirror) сами, через ~0.7 с после действия. Текст пересобирается целиком из YAML; описания вставляются обычным текстом с тегами (`[b]`, `[i]`), поэтому форматирование переживает перезагрузку. Если текст правили руками — инвентарь перечитывается, не затирается.

Пример структуры:
```yaml
# Инвентарь персонажа
size: 8x5
strength: 16
equipment:
- i1a2b | hand1 | Короткий меч | 1x3 | 2 фнт | sword | 0 | img=https://example.com/sword.png
- i3c4d | torso | Кольчужный доспех | 3x3 | 30 фнт | shirt | 0
- i5e6f | ring1 | Золотое кольцо | 1x1 | 0.5 фнт | gem | 0
bag:
- i7g8h | двуручный меч | 1x1 | 0 фнт | 3,4 | sword | 0
- i9i0j | Яблоко | 1x1 | 0.5 фнт | 2,3 | apple | 0
- i1k2l | Кинжал | 1x2 | 1 фнт | 1,1 | sword | 1
containers:
- i3m4n | Рюкзак | 2x2 | 2 фнт | 3,3 | 4x3 | backpack | 0
inside:
- i5o6p | i3m4n | Зелье | 1x1 | 0.5 фнт | 1,1 | flask-conical | 0
desc:
- i1k2l | [b]Лёгкое [Light].[/b] Можно атаковать бонусным действием.
- i9i0j | [i]Сладкое[/i] яблоко.
```

### Описание предметов (теги)

Текст блока «Снаряжение» — обычный текст, поэтому HTML-теги в нём не живут (редактор листа либо съедает их, либо показывает как есть). Форматирование описаний хранится простыми тегами в квадратных скобках:

| Тег | Что делает |
| --- | --- |
| `[b]…[/b]` | жирный (синоним `[strong]`) |
| `[i]…[/i]` | курсив (синоним `[em]`) |
| `[u]…[/u]` | подчёркнутый |
| `[s]…[/s]` | зачёркнутый |
| `[br]` | перенос строки |

В карточке предмета удобнее не печатать теги руками: есть кнопки `B`, `I`, `U`, `S` и `↵` — они вставляют теги вокруг выделения. Ниже поля ввода показывается превью.

### Иконки
Набор иконок задан списком `ICONS` в начале скрипта. Строка списка — `[системное название (англ.), рус. название, svg path иконки]`:
```js
['sword', 'меч', '<path d="m11 19-6-6m0 8-2-2…"/>'],
```
Чтобы добавить свою иконку, достаточно дописать такую строку: она сразу попадёт в выбор иконок и в автоподбор по названию предмета.

### Ограничения
- Виджеты-ресурсы, спойлеры и т.п. внутри блока не сохраняются как интерактивные узлы: при чтении скриптом они преобразуются в текст вроде `[Ресурс]` или превращаются в _что-то_.
- Картинки предметов загружаются по ссылке с сети (например с imgbb.com); если ссылка недоступна, показывается встроенная иконка.

[Скачать](https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-Tetris_Inventory.user.js)

---

# Weight Tracker - Трекер веса снаряжения

![](https://raw.githubusercontent.com/Lizardeon/LongStoryShort_extensions/refs/heads/main/WeightTracker.png)

Отслеживание веса во вкладке Снаряжение (и он отслеживает только конкретные моменты в текстовом поле "Снаряжение", типа `X фнт × Y шт`, `X фнт`, `X фнт x Y`).

Изменить всё, что будет писаться и как отображаться можно в `getEncumbranceState` (можно через нейронку делать, если лень разбираться).
То что написано сейчас, сделано чисто под меня и мои тестовые игры.

[Скачать](https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-Weight_Tracker.user.js)

---

# Concentration Tracker - Трекер концентрации

![](https://raw.githubusercontent.com/Lizardeon/LongStoryShort_extensions/refs/heads/main/ConcentrationTracker.png)

При нажатии на "К" отмечает концентрацию на заклинании... и всё... и если кликнуть концентрацию по другому заклинанию, то отметка снимается с прошлого заклинания.

[Скачать](https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-Concentration_Tracker.user.js)

---

# NavPanelHide

![](https://raw.githubusercontent.com/Lizardeon/LongStoryShort_extensions/refs/heads/main/NavPanelHide.png)

Прячет навигационную панель... И всё.

[Скачать](https://github.com/Lizardeon/LongStoryShort_extensions/raw/refs/heads/main/LongStoryShort-NavPanelHide.user.js)

