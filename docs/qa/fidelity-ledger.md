# Fidelity ledger: «Ксюша и Замок пяти тайн»

Дата проверки: 18 июля 2026 года.

Принятый визуальный источник: [`docs/design/concept-primary.png`](../design/concept-primary.png). Проверяемый рендер — настоящие Canvas-кадры приложения, а не отдельный макет.

## Метод проверки

- Сначала была запрошена встроенная Browser/IAB-сессия. В этом агенте она недоступна: рантайм вернул `No browser is available`, а после bootstrap-проверки `agent.browsers.list()` вернул пустой список `[]`.
- Поэтому обязательный интерактивный проход выполнен через Chromium/Playwright: перемещение, NPC, подарки и Капучинатор используют настоящие Canvas-клики, перед которыми `elementFromPoint` подтверждает владельца `CANVAS`. Для подарка E2E дополнительно сверяет accessibility-hotspot с именем только хранителя и его центр с координатой соответствующего отрисованного подарка, не раскрывая название заранее; для крысы bottom-center accessibility-проекция сверена с `WORLD.companions` и сама активация всё равно проходит через Canvas pointer hit-test.
- Проверены нативные viewport `1440 × 900` и `1280 × 720`, обычная и reduced-motion ветки, свободный порядок загадок, явное раскрытие подарка, постоянная карточка результата, «Остаться в замке», повторный разговор, reload без сохранения и отдельная кнопка полного restart. Отдельный `reducedMotion: 'no-preference'` smoke подтвердил смену idle-кадров обеих крыс; Enter/Escape и восстановление фокуса проверены через реальные accessibility-hotspots.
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
| Компаньоны Тронного зала | [`companions-1440x900.png`](companions-1440x900.png) | [`companions-1280x720.png`](companions-1280x720.png) |
| Зеркальная галерея | [`mirror-1440x900.png`](mirror-1440x900.png) | [`mirror-1280x720.png`](mirror-1280x720.png) |
| Каминная | [`fireplace-1440x900.png`](fireplace-1440x900.png) | [`fireplace-1280x720.png`](fireplace-1280x720.png) |
| Пятый reveal | [`final-reveal-1440x900.png`](final-reveal-1440x900.png) | [`final-reveal-1280x720.png`](final-reveal-1280x720.png) |
| Постоянная карточка подарка | [`gift-info-1440x900.png`](gift-info-1440x900.png) | [`gift-info-1280x720.png`](gift-info-1280x720.png) |
| Финальное поздравление | [`finale-1440x900.png`](finale-1440x900.png) | [`finale-1280x720.png`](finale-1280x720.png) |

## Закрытые находки Task 5–9

| Finding | Status | Evidence |
|---|---|---|
| Collision vs raster | Closed | Exact real-Canvas clicks leave Ksyusha's cell unchanged at hall consoles, both new throne-entry plants, garden foliage, throne furniture, mirror chaise, fireplace low table, and the visible table center. Four cells occupied by the removed Panda/Lena-door bushes are now reached as ordinary floor. |
| Table collision | Closed | The transparent `440×440` render frame is independent of three measured opaque-silhouette strips; fringe cell `45,37` is reachable while the visible center remains blocked. |
| Lower side doors | Closed | Existing painted openings accept center and edge clicks; the east upper-edge return lands at exact cell `67,32`; no new threshold art was added. |
| NPC placement | Closed | Jessie stands on open garden floor and Lena stands on the circular gallery rug. |
| Gift alignment | Closed | Five 84×84 gift centers match the five round table pads. |
| Character scale | Closed | Optical silhouette normalization uses Ksyusha `101×135`, Lena `99×132`, Zhenya `102×136`, Panda `100×114`, and Fry/Jessie `99×99`, with stable foot anchors. Refreshed `throne-*` and `mirror-*` frames at both viewports show Lena and Zhenya at a believable human scale beside Ksyusha without touching furniture. |
| Throne companions | Closed | Капучинатор: anchor `(1408,425)`, draw/hitbox `58×43` at `(1379,382)`; Паштет: anchor `(1824,425)`, draw/hitbox `64×48` at `(1792,377)`. On both viewports the real pointer point is owned by `CANVAS`, hover exposes the exact companion id, click opens the card immediately, and `no-preference` diagnostics change both `idle-0…3` frames. Petting switches Капучинатор to `kapuchinator-petted` and `data-companion-heart=kapuchinator`; [`companions-*`](companions-1440x900.png) shows the heart burst clear of Женя. Closing restores focus to «Погладить Капучинатора»; Enter opens Паштет, Escape closes and restores his focus. Progress remains `0 из 5` and all five gift states remain `enchanted`. |
| Fireplace chair and carpet corridor | Closed | Accepted collision rectangles are west chair `(2344,958,190×250)`, east-north chair `(2864,1216,160×184)`, east-south chair `(2944,1224,192×272)`, and low table `(2624,1394,184×160)`. The old west-chair cell `72,39` is reached as floor, `(2400,1100)` blocks at the moved chair, and the real Canvas route reaches `88,43 → 88,44 → 90,44` before `(2760,1480)` blocks at the table. [`fireplace-1440x900.png`](fireplace-1440x900.png) and [`fireplace-1280x720.png`](fireplace-1280x720.png) show the restored seam-free floor, wall-side chair, open west entrance, low table, and visible carpet corridor. The decoded polished raster still matches the approved RGBA SHA-256 `7159c136defe3ea9432293901ca3603349a71655231e6c75da3488b3773e6cbc`. |
| Foreground panels | Closed | Only the south gate remains a foreground castle prop; Panda/Lena entrances are unobstructed. |
| Entrance geometry | Closed | E2E first records Ksyusha at the exact outside start cell `50,67`, then captures her walk through the open portal without touching the crown. Clicking the crown at `(1600, 1680)` produces the gate message without moving her. |
| Fry idle | Closed | The exact render-model unit sequence excludes the unstable opposite-tail frame from Fry's idle loop; the talking loop remains unchanged. |
| Gift readability | Closed | Success text remains until `Раскрыть подарок`; locked and opened gift cards remain until their explicit button. An opened gift can be inspected again without changing progress. |
| Quest regression | Closed | Five gifts open in a non-list order; after the fifth reveal the finale is still absent until the gift card's `Продолжить` button is pressed. |

## Сопоставление концепта и рендера

| Зона | Свидетельство в концепте | Свидетельство в рендере | Найденное расхождение и исправление | Итог |
|---|---|---|---|---|
| Вступительный вход и южные ворота | Южный вход встроен в общую стену замка и сохраняет каменные опоры, огни и цветы | `entry-*` фиксирует настоящий Canvas-кадр при `intro-entry/entering`, `gateOpenness=1`: Ксюша входит снизу через тёмный проход, не касаясь короны ворот | Старт перенесён за нижнюю границу мира, а конечная точка — на свободный пол выше короны. Центральная дверь перекрывается арочным portal-mask позади актёров; боковые source-slices остаются неподвижны, а только центральные прутья и герб поднимаются внутри clip. Треугольная геометрия клика и ступенчатая collision-маска повторяют силуэт короны без лишнего прямоугольного запрета | Закрыто; нативные кадры и точный crown-click фиксирует финальный E2E-прогон |
| Геометрия комнат и масштаб камеры | Единый правдоподобный замок-шкатулка с общими стенами и пятью прямыми дверями вокруг холла | `game-*` показывает крупный следящий кадр холла; E2E реально проходит все пять дверей и получает точные названия комнат | Концепт показывает обзор этажа, а игра — одну крупную Sims-подобную комнатную композицию. Это намеренное принятое различие: мир `3200 × 2000` больше viewport, чтобы мебель и персонажи читались крупно | Соответствует принятому направлению, исправимых расхождений нет |
| Размер мебели и слои | Крупная царская мебель, круглый стол, колонны, камин, растения и два трона | `throne-*` явно показывает два отдельных кресла и две небольшие клумбы по бокам открытого прохода; `fireplace-*` — крупную Каминную с креслом у стены и свободной полосой ковра | Стол имеет отдельную измеренную collision-маску. Старые plant anchors `(1392,820)` и `(1808,820)` теперь доступны как пол; новые растения стоят в `(1448,726)` и `(1752,726)` с заблокированными центрами `(1448,684)` и `(1752,684)`, не заходя в дверной интервал `x=1490…1710`. Два baked-куста у проходов Панды/Лены удалены с фона | Закрыто |
| Палитра и освещение | Тёплые розово-персиковые пастельные тона, бордовое дерево, приглушённое золото и свечи | Во всех `game-*`, `dialogue-*` и `throne-*` сохранены locked-токены и тёплые baked lights | Холодных или случайных UI-цветов не найдено; финальный общий свет ограничен малой прозрачностью, локальные источники остаются читаемыми | Соответствует |
| Силуэт Ксюши | Пышное розовое платье, русые волосы с розовыми прядями, корона | `game-*`, `dialogue-*` и `throne-*` сохраняют полный силуэт, направление и walk/idle кадры | В раннем диалоге Ксюша накладывалась на Фрая. Все пять endpoint переработаны: расстояние anchor-ов `80–112px`, проекции спрайтов не пересекаются ни с NPC, ни с мебелью | Закрыто |
| Читаемость NPC | Каждый хранитель различим в своей комнате, имя появляется в деревянной плашке | `throne-*` показывает точную плашку «Женя»; E2E наводится на всех пятерых и сверяет diagnostic id, renderer-тест — точный `fillText` имени и glow `#f3ce78` | Hotspots остаются клавиатурными, а primary pointer идёт в Canvas. У Фрая idle-цикл использует `1 → 2 → 3 → 2`, поэтому хвост и корпус больше не перескакивают на противоположную сторону; talking-кадры не изменены | Закрыто |
| Деревянный диалог, inset и имя | Широкая деревянная панель внизу, кремовая вкладка, центральная name plaque, розы и звёзды | `dialogue-*` показывает полный текст загадки, «ФРАЙ», две крупные кнопки и декоративные элементы без clipping | Добавлены закреплённые CSS-розы и малые звёзды. Исправлены focus-on-open/restore и единое aria-live объявление вместо озвучивания каждого кадра typewriter | Закрыто |
| Прогресс и звук | Небольшая деревянная плашка слева и квадратный sound control справа | Оба viewport сохраняют `Раскрыто тайн: N из 5` и кнопку с постоянным accessible name «Звук» | Тексты не прыгают при mute: состояние передаётся через `aria-pressed`; toast-уведомления больше не блокируют Canvas | Закрыто |
| Состояния подарков | Пять чёрных зачарованных коробок на круглом столе, затем персональные открытые подарки | `game-*` фиксирует пять чёрных коробок; `final-reveal-*` — пять различных открытых состояний; `gift-info-*` — точное название уже открытого подарка | Старые anchors частично выходили за видимую столешницу и накладывались. Новые позиции лежат внутри draw-area. Клик по закрытому подарку объясняет условие, клик по открытому повторяет его название; оба сообщения закрываются только явной кнопкой и не меняют счётчик | Закрыто |
| Hover и клавиатурный focus | Золотое выделение активного персонажа и понятная плашка | `throne-*` фиксирует hover; unit renderer проверяет все пять имён и буквальный золотой `#f3ce78`; modal/dialogue focus regressions проходят | Добавлены буквальные проверки цвета/имени, focus trap финала, inert фон и безопасное восстановление фокуса | Закрыто |
| Reveal и финал | Звезда летит к подарку, чары снимаются, после пятого подарка — усиленная магия и поздравление | `final-reveal-*` фиксирует stable `label` stage с локальным светом, пятью цветными орбитами, лепестками/конфетти и всеми открытыми коробками; `gift-info-*` сохраняет результат для спокойного чтения; `finale-*` показывает полное окно без clipping | Текст хранителя больше не запускает анимацию автоматически: после полного success-текста остаётся кнопка `Раскрыть подарок`. По завершении анимации постоянная карточка повторяет точное название. На пятом подарке поздравление открывается только после её `Продолжить` | Закрыто |
| Титульный экран и copy | Сказочный замок в тёплом закате, минимум интерфейса | `title-*` содержит ровно две видимые строки заголовка и кнопку «Войти в сказку» | Первый QA-кадр ошибочно поймал LoadingScreen; E2E теперь ждёт точный heading и button до screenshot | Закрыто |

## Осознанное разрешение противоречия сценария

После выбора «Остаться в замке» финальное окно закономерно закрыто, поэтому его кнопка restart уже недоступна. Основная browser-ветка проверяет `stay → completed character → reload → title → 0 из 5`, то есть отсутствие persistence. Отдельная reduced-motion ветка проходит пять загадок, нажимает «Начать сказку заново» непосредственно в финальном окне и вновь входит с `0 из 5`. Новый HUD-контрол, которого нет в принятом дизайне, не добавлялся.

Открытых исправимых расхождений после последнего `view_image`-сравнения нет.
