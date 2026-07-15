# Birthday Castle Visual System

This document locks the visual contract for «Ксюша и Замок пяти тайн». Generated artwork is raster-only; all visible interface copy, buttons, labels, focus states, and progress values are rendered by the application.

## Palette

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#2f1f2a` | Primary text, deepest outlines |
| `wood-deep` | `#6f3f38` | Dialogue frame and dark carved wood |
| `wood-mid` | `#9a5c52` | Wood highlights and secondary borders |
| `cream` | `#f6ddb9` | Floors, parchment, dialogue interior |
| `rose` | `#df8fad` | Princess and celebratory accents |
| `rose-deep` | `#a45b73` | Buttons, rugs, and active accents |
| `gold` | `#d6aa61` | Trim, stars, and ornament |
| `ivory` | `#fff3df` | High-contrast text and focus ring |
| `plum` | `#4a2d36` | UI shadow and deep burgundy detail |

Interaction-only accent: hover glow `#f3ce78`.

## Locked rendering tokens

| Token | Locked value |
| --- | --- |
| World size | `3200 × 2000` logical pixels |
| Vertical room walls | `x=992`, `x=2208` |
| Throne/hall boundary | `y=620` |
| Side-room split | `y=740` (`37%`) |
| Upper side portals | `door-library: x=992, y=620–718`; `door-mirror-gallery: x=2208, y=620–718` |
| Lower side portals | `door-winter-garden: x=992, y=1068–1164`; `door-fireplace: x=2208, y=1068–1164` |
| Throne portal | `door-throne: y=620, x=1490–1710` |
| Source-to-world art scale | `2` |
| Raster scaling | `image-rendering: pixelated` |
| Hero draw height | `104px` |
| Lena draw height | `88px` |
| Zhenya draw height | `88px` |
| Panda draw height | `88px` |
| Fry draw height | `76px` |
| Jessie draw height | `76px` |
| Dialogue height | `38vh` |
| Wood-panel border | `8px` |
| Button minimum height | `48px` |
| Camera follow half-life | `140ms` |
| Hover glow | `#f3ce78` |
| Keyboard focus outline | `3px solid #fff3df` |

The minimum supported viewport is `1280 × 720`; the reference viewport is `1440 × 900`. The dialogue remains between the approved 36–42 percent range at the locked `38vh`. Pixel-art images must not use bilinear smoothing. Movement, collision, interaction anchors, and foreground occlusion are defined from data rather than inferred from raster pixels.

## Asset rules

- `public/assets/manifest.json` is the source of truth for dimensions, grid geometry, frame names, anchors, and draw sizes.
- `world.geometry.doors` in the manifest is the source of truth for all five portal IDs, connected rooms, orientation, wall coordinate, and exact `from`/`to` spans.
- Source rectangles are always derived as `x = column × frame.width`, `y = row × frame.height`; hard-coded ad hoc rectangles are forbidden.
- Character anchors are normalized to the point between the feet. Character frames in a sheet share one scale and a stable bottom anchor.
- Keyed atlases are RGBA PNGs with transparent corners. Opaque world and title images are RGB PNGs.
- The base and title images use deterministic center crops and nearest-neighbor scaling. Sprite sheets use nearest-neighbor fitting within each declared cell.
- The castle is a continuous floor. The static collision grid, object footprints, and foreground masks are separate from the artwork.
- The sixteen `castle-props` frames are partitioned exhaustively and without overlap: `dynamicPropFrameIds` is only `hall-table`; `foregroundOnlyFrameIds` is `foreground-wall-cap-west`, `foreground-wall-cap-east`, and `closed-south-gate`; `bakedReferenceFrameIds` is the other twelve frames, including `interior-double-door`.
- Every world object requires `visualMode: baked | prop | foreground`, `assetFrameId`, `worldPosition`, `anchor`, `drawSize`, `footprint`, and `depthPolicy`. Baked objects never emit draw commands, dynamic props draw before actors, and foreground objects draw after actors.

## Code-native UI

- Dialogue: carved `wood-deep` outer panel, `8px` wood border, cream reading surface, muted-gold corners, roses, and small star ornaments.
- Speaker plaque: always visible above the dialogue body. Store names in normal title case; uppercase presentation may be applied with CSS.
- Buttons: at least `48px` high, mouse- and keyboard-operable, and visibly focused with `3px solid #fff3df`.
- Progress: compact wood plaque at top left. Sound control: top right.
- Hovering a character applies the `#f3ce78` glow and a wooden name plaque.
- `prefers-reduced-motion` shortens camera flights and particles without skipping required labels or state transitions.

## Allowed visible copy

No production raster listed in the manifest contains game text. The documentation-only concept at `docs/design/concept-primary.png` is not listed in the manifest and may retain generated placeholder UI. The following narrative and control copy is the approved visible-copy set.

### Title, names, controls, and status

- `Ксюша и Замок пяти тайн`
- `Войти в сказку`
- `Ксюша`, `Лена`, `Фрай`, `Джесси`, `Женя`, `Панда`
- `Раскрыто тайн: N из 5`, where `N` is the unique revealed-character count from `0` through `5`
- `Я отгадала!`
- `Мне нужно подумать`
- `Тайна раскрыта!`
- `Остаться в замке`
- `Начать сказку заново`
- `За воротами подождёт обычный мир — сегодня все дороги ведут к тайнам замка`

### Introduction

> Ксюша, с днём рождения! Сегодня этот замок проснулся только для тебя. В его залах тебя ждут пять хранителей и пять загадок. Каждая приведёт к подарку, спрятанному уже не в замке, а в нашем мире. Найди ответ, скажи его мне, а когда тайна раскроется — нажми «Я отгадала!». Тогда чёрные чары спадут с одного подарка. Я тоже приготовил загадку и буду ждать тебя в Тронном зале. Удачи, моя принцесса!

### Fry

- Greeting: `М-р-р, принцесса пожаловала в мою Каминную. Я берегу тайну, из которой можно собрать целое королевство`.
- Riddle:

  > Где целые царства рассыпаны в части,<br>
  > но могут собраться по щучьему счастью?<br>
  > Там башни и замки уснули до срока —<br>
  > ищи среди старых картонных чертогов.

- Reveal: `М-р-р, безупречно. Чёрные чары не выдержали твоей догадки`.
- Repeat: `Моя тайна уже раскрыта, принцесса. Можешь наградить хранителя почёсыванием за ухом`.

### Panda

- Greeting: `Добро пожаловать, Ксюша. Иногда самый верный ответ тихо отдыхает среди старых историй`.
- Riddle:

  > Там сотни историй уснули без слов,<br>
  > обложка к обложке — их сказочный кров.<br>
  > Не в стройном ряду сторожат корешки —<br>
  > одна на другой отдыхают тома.

- Reveal: `Верный ответ. Одна добрая история уже спешит к тебе`.
- Repeat: `Эта история уже нашла свою героиню. Пусть следующая страница будет счастливой`.

### Lena

- Greeting: `Ксюша! Я знала, что ты заглянешь. Моя загадка сияет почти так же ярко, как ты сегодня`.
- Riddle:

  > Из крошечных искр там картины рождались,<br>
  > цветы и пейзажи под пальцами сливались.<br>
  > Готовые чудеса отдыхают за дверцей —<br>
  > ищи новый секрет с ними по соседству.

- Reveal: `Именно! Я ни секунды не сомневалась, что ты догадаешься`.
- Repeat: `Наш секрет уже твой. С днём рождения, Ксюша!`.

### Jessie

- Greeting: `Гав! Я всё обнюхала и нашла очень хорошо спрятанный секрет. Попробуешь взять след?`.
- Riddle:

  > На нём отдыхают, смеются, мечтают,<br>
  > а ночью порою постель получают.<br>
  > У мягкого стража есть тайное дно —<br>
  > приподнято сердце, сокровище в нём.

- Reveal: `Гав! След взят! Скорее смотри, как загорается подарок`.
- Repeat: `Этот след уже взят! Но я готова ещё раз порадоваться вместе с тобой`.

### Zhenya

- Greeting: `А вот и моя любимая искательница приключений. Для тебя у меня самая близкая сердцу тайна`.
- Riddle:

  > Не в комнате спрятан волшебный секрет,<br>
  > у полок и ящиков доступа нет.<br>
  > Хранит его тот, кто зовёт тебя «Ксю»<br>
  > и шепчет всерьёз: «Я безумно люблю».

- Reveal: `Ты нашла ответ, моя Ксю. Пусть раскроется ещё одно маленькое чудо`.
- Repeat: `Моя тайна уже у тебя, а я всё равно буду ждать тебя здесь, моя Ксю`.

### Gift labels

- `Набор LEGO`
- `Книга про Майкла`
- `Алмазная мозаика`
- `Дарсонваль`
- `Ювелирный сертификат`

### Finale

> Ксюша, с днём рождения, моя принцесса!<br>
> Все пять тайн раскрыты, но главное сокровище этого замка — ты.<br>
> Пусть впереди будет ещё тысяча приключений, уютных вечеров, смелых мечтаний и поводов улыбаться.<br>
> Я люблю тебя. Твой Женя ❤️

Additional narrative copy requires a design-spec update. Short technical loading, asset-error, and retry copy may be added only for recovery states because the approved design requires those states but does not prescribe their wording.
