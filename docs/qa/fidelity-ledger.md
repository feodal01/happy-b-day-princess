# Fidelity ledger: «Ксюша и Замок пяти тайн»

Дата проверки: 16 июля 2026 года.

Принятый визуальный источник: [`docs/design/concept-primary.png`](../design/concept-primary.png). Проверяемый рендер — настоящие Canvas-кадры приложения, а не отдельный макет.

## Метод проверки

- Сначала была запрошена встроенная Browser/IAB-сессия. В этом агенте она недоступна: рантайм вернул `No browser is available`, а после bootstrap-проверки `agent.browsers.list()` вернул пустой список `[]`.
- Поэтому обязательный интерактивный проход выполнен через Chromium/Playwright с настоящими кликами и наведениями по Canvas. Прозрачные accessibility-кнопки не использовались в основном потоке; перед каждым вводом `elementFromPoint` подтверждал, что координатой владеет `CANVAS`.
- Проверены нативные viewport `1440 × 900` и `1280 × 720`, обычная и reduced-motion ветки, свободный порядок загадок, «Остаться в замке», повторный разговор, reload без сохранения и отдельная кнопка полного restart.
- Слушатели были установлены до первого `goto`: итоговый проход не получил `pageerror`, console error, ответов `4xx/5xx` или запросов за пределы точного origin `http://127.0.0.1:5173`. Загружены все записи `public/assets/manifest.json`.

## Нативные контрольные кадры

| Поверхность | 1440 × 900 | 1280 × 720 |
|---|---|---|
| Титул | [`title-1440x900.png`](title-1440x900.png) | [`title-1280x720.png`](title-1280x720.png) |
| Вход через южные ворота | [`entry-1440x900.png`](entry-1440x900.png) | [`entry-1280x720.png`](entry-1280x720.png) |
| Основная игра | [`game-1440x900.png`](game-1440x900.png) | [`game-1280x720.png`](game-1280x720.png) |
| Зимний сад | [`garden-1440x900.png`](garden-1440x900.png) | [`garden-1280x720.png`](garden-1280x720.png) |
| Диалог Фрая | [`dialogue-1440x900.png`](dialogue-1440x900.png) | [`dialogue-1280x720.png`](dialogue-1280x720.png) |
| Тронный зал | [`throne-1440x900.png`](throne-1440x900.png) | [`throne-1280x720.png`](throne-1280x720.png) |
| Зеркальная галерея | [`mirror-1440x900.png`](mirror-1440x900.png) | [`mirror-1280x720.png`](mirror-1280x720.png) |
| Каминная | [`fireplace-1440x900.png`](fireplace-1440x900.png) | [`fireplace-1280x720.png`](fireplace-1280x720.png) |
| Пятый reveal | [`final-reveal-1440x900.png`](final-reveal-1440x900.png) | [`final-reveal-1280x720.png`](final-reveal-1280x720.png) |
| Финальное поздравление | [`finale-1440x900.png`](finale-1440x900.png) | [`finale-1280x720.png`](finale-1280x720.png) |

## Закрытые находки Task 5 и Task 6

| Finding | Status | Evidence |
|---|---|---|
| Collision vs raster | Closed | Exact real-Canvas clicks leave Ksyusha's cell unchanged at hall consoles, garden foliage, throne furniture, mirror chaise, fireplace low table, and the visible table center. |
| Table collision | Closed | The transparent `440×440` render frame is independent of three measured opaque-silhouette strips; fringe cell `45,37` is reachable while the visible center remains blocked. |
| Lower side doors | Closed | Existing painted openings accept center and edge clicks; the east upper-edge return lands at exact cell `67,32`; no new threshold art was added. |
| NPC placement | Closed | Jessie stands on open garden floor and Lena stands on the circular gallery rug. |
| Gift alignment | Closed | Five 84×84 gift centers match the five round table pads. |
| Character scale | Closed | Optical silhouette normalization uses Ksyusha `101×135`, Lena `99×132`, Zhenya `102×136`, Panda `100×114`, and Fry/Jessie `99×99`, with stable foot anchors. Refreshed `throne-*` and `mirror-*` frames at both viewports show Lena and Zhenya at a believable human scale beside Ksyusha without touching furniture. |
| Foreground panels | Closed | Only the south gate remains a foreground castle prop; Panda/Lena entrances are unobstructed. |
| Quest regression | Closed | Five gifts open in a non-list order and the finale appears only after the fifth unique gift. |

## Сопоставление концепта и рендера

| Зона | Свидетельство в концепте | Свидетельство в рендере | Найденное расхождение и исправление | Итог |
|---|---|---|---|---|
| Вступительный вход и южные ворота | Южный вход встроен в общую стену замка и сохраняет каменные опоры, огни и цветы | `entry-*` фиксирует настоящий Canvas-кадр при `intro-entry/entering`, `gateOpenness=1`: за Ксюшей открыт тёмный проход, а обе опоры с огнями и горшками остаются на исходных координатах | `castle-base` уже содержит закрытые деревянные створки, а `closed-south-gate` объединяет статичный декор и железную решётку. Простое поднятие всего frame заставляло опоры исчезать и оставляло baked-дверь. Теперь центральная дверь перекрывается арочным portal-mask позади актёров; боковые source-slices остаются неподвижны, а только центральные прутья и герб поднимаются внутри clip. Перед речью полный исходный composite восстанавливается без отличий | Закрыто кодом; нативные кадры фиксирует финальный E2E-прогон |
| Геометрия комнат и масштаб камеры | Единый правдоподобный замок-шкатулка с общими стенами и пятью прямыми дверями вокруг холла | `game-*` показывает крупный следящий кадр холла; E2E реально проходит все пять дверей и получает точные названия комнат | Концепт показывает обзор этажа, а игра — одну крупную Sims-подобную комнатную композицию. Это намеренное принятое различие: мир `3200 × 2000` больше viewport, чтобы мебель и персонажи читались крупно | Соответствует принятому направлению, исправимых расхождений нет |
| Размер мебели и слои | Крупная царская мебель, круглый стол, колонны, камин, растения и два трона | `throne-*` явно показывает два отдельных кресла; `dialogue-*` — крупную меблированную Каминную; Canvas depth-sort и collision-тесты покрывают каждый объект | Стол первоначально был мал для пяти подарков: его instance-size увеличен до `440 × 440`, подарки разнесены и проверены внутри видимой столешницы. Тронный зал закреплён с двумя креслами | Закрыто |
| Палитра и освещение | Тёплые розово-персиковые пастельные тона, бордовое дерево, приглушённое золото и свечи | Во всех `game-*`, `dialogue-*` и `throne-*` сохранены locked-токены и тёплые baked lights | Холодных или случайных UI-цветов не найдено; финальный общий свет ограничен малой прозрачностью, локальные источники остаются читаемыми | Соответствует |
| Силуэт Ксюши | Пышное розовое платье, русые волосы с розовыми прядями, корона | `game-*`, `dialogue-*` и `throne-*` сохраняют полный силуэт, направление и walk/idle кадры | В раннем диалоге Ксюша накладывалась на Фрая. Все пять endpoint переработаны: расстояние anchor-ов `80–112px`, проекции спрайтов не пересекаются ни с NPC, ни с мебелью | Закрыто |
| Читаемость NPC | Каждый хранитель различим в своей комнате, имя появляется в деревянной плашке | `throne-*` показывает точную плашку «Женя»; E2E наводится на всех пятерых и сверяет diagnostic id, renderer-тест — точный `fillText` имени и glow `#f3ce78` | Невидимый pointer-layer первоначально перехватывал мышь; теперь hotspots остаются клавиатурными, а primary pointer идёт в Canvas | Закрыто |
| Деревянный диалог, inset и имя | Широкая деревянная панель внизу, кремовая вкладка, центральная name plaque, розы и звёзды | `dialogue-*` показывает полный текст загадки, «ФРАЙ», две крупные кнопки и декоративные элементы без clipping | Добавлены закреплённые CSS-розы и малые звёзды. Исправлены focus-on-open/restore и единое aria-live объявление вместо озвучивания каждого кадра typewriter | Закрыто |
| Прогресс и звук | Небольшая деревянная плашка слева и квадратный sound control справа | Оба viewport сохраняют `Раскрыто тайн: N из 5` и кнопку с постоянным accessible name «Звук» | Тексты не прыгают при mute: состояние передаётся через `aria-pressed`; toast-уведомления больше не блокируют Canvas | Закрыто |
| Состояния подарков | Пять чёрных зачарованных коробок на круглом столе, затем персональные открытые подарки | `game-*` фиксирует пять чёрных коробок; `final-reveal-*` — пять различных открытых состояний | Старые anchors частично выходили за видимую столешницу и накладывались. Новые позиции имеют межцентровое расстояние не меньше `100px`, полные bounds лежат внутри draw-area | Закрыто |
| Hover и клавиатурный focus | Золотое выделение активного персонажа и понятная плашка | `throne-*` фиксирует hover; unit renderer проверяет все пять имён и буквальный золотой `#f3ce78`; modal/dialogue focus regressions проходят | Добавлены буквальные проверки цвета/имени, focus trap финала, inert фон и безопасное восстановление фокуса | Закрыто |
| Reveal и финал | Звезда летит к подарку, чары снимаются, после пятого подарка — усиленная магия и поздравление | `final-reveal-*` фиксирует stable `label` stage с локальным светом, пятью цветными орбитами, лепестками/конфетти и всеми открытыми коробками; `finale-*` показывает полное окно без clipping | Ранний рендер давал только общий overlay, частицы могли быть вне камеры, а орбиты закрывали текст. Добавлены отдельные window/candle/stained-glass targets, viewport-bound particles и орбита ниже plaque; прямоугольный свет смягчён inner glow | Закрыто |
| Титульный экран и copy | Сказочный замок в тёплом закате, минимум интерфейса | `title-*` содержит ровно две видимые строки заголовка и кнопку «Войти в сказку» | Первый QA-кадр ошибочно поймал LoadingScreen; E2E теперь ждёт точный heading и button до screenshot | Закрыто |

## Осознанное разрешение противоречия сценария

После выбора «Остаться в замке» финальное окно закономерно закрыто, поэтому его кнопка restart уже недоступна. Основная browser-ветка проверяет `stay → completed character → reload → title → 0 из 5`, то есть отсутствие persistence. Отдельная reduced-motion ветка проходит пять загадок, нажимает «Начать сказку заново» непосредственно в финальном окне и вновь входит с `0 из 5`. Новый HUD-контрол, которого нет в принятом дизайне, не добавлялся.

Открытых исправимых расхождений после последнего `view_image`-сравнения нет.
