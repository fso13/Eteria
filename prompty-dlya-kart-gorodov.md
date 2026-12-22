# Промты для карт городов Этерии

Набор промтов для генерации карт всех населённых пунктов из главы 8 «Города»: от столиц до шахтёрских посёлков, крепостей и поместья.

Карта всего мира — в отдельном файле [prompt-dlya-karty-mira.md](prompt-dlya-karty-mira.md).

Готовые карты лежат в папке `карты городов` и уже встроены в [главу 8 «Города»](eteriya-lor/glava-8-goroda.md).

## Как пользоваться

- Промты написаны на английском: большинство моделей (Midjourney, Flux, Stable Diffusion, DALL·E, Gemini) точнее понимают именно его.
- Каждый промт — самостоятельный: его можно копировать целиком, без дополнительных блоков.
- Основная композиция — вид сверху, как у настольной карты. Для Оакхолма, Глубинной Кузни и Фростхольда используется разрез/три четверти, иначе не показать вертикальную структуру города.
- Текст, названия улиц, легенду и компас лучше не поручать модели: она почти всегда делает их нечитаемыми. Сгенерируйте карту без подписей и добавьте русские названия в Photoshop, Figma или другом редакторе.
- Для Midjourney добавьте в конец `--ar 3:2`. Для Stable Diffusion используйте общий negative prompt из конца файла. Для DALL·E, Gemini и ChatGPT достаточно самого промта.

## Города

| Город | Княжество | Что за карта |
|---|---|---|
| Солнцеград | Аурея | Беломраморная столица на холмах |
| Белый Мост | Аурея | Торговый город на слиянии рек |
| Кузня Вулкана | Аурея | Промышленный город у гор |
| Оакхолм | Вердания | Город в кронах гигантских деревьев |
| Тенистая Гавань | Вердания | Портовый город на сваях |
| Долина Камня | Вердания | Город в каньоне с карьерами |
| Волнистая Гавань | Морская Утроба | Столица каналов и мостов |
| Солёная Коса | Морская Утроба | Рыбацкий посёлок на песчаной косе |
| Маяк Старой Кости | Морская Утроба | Крепость-маяк на скалистом мысу |
| Глубинная Кузня | Пепельные Земли | Подземная столица-кузница |
| Угольный Утёс | Пепельные Земли | Шахтёрский посёлок на поверхности |
| Огненная Пропасть | Пепельные Земли | Лагерь у кратера вулкана |
| Фростхольд | Хаймрок | Город-крепость в горе |
| Сноуфолл | Хаймрок | Курорт и торговый пост на перевале |
| Айрон-Депозит | Хаймрок | Шахтёрский городок |
| Сильвер-Кросс | Риверленд | Столица на перекрёстке рек |
| Голден-Форд | Риверленд | Таможенная крепость у брода |
| Рид-Таун | Риверленд | Город на сваях среди болот |
| Вейлгард | Сангвиния | Унылая столица среди полей |
| Харвест-Холм | Сангвиния | Зерновой склад и невольничий рынок |
| Бладвин-Эстейт | Сангвиния | Поместье вампирской династии |

---

## 1. Солнцеград (Аурея)

**Что показать:** беломраморный город на холмах, белые стены, золотые купола, Собор Золотого Молота в центре, княжеский дворец к северу, Имперский рынок и ремесленные кварталы к югу, трущобы Каменное Дно за стенами.

```text
Top-down fantasy city map of Solntsegrad, a grand white-marble capital built across rolling hills. Concentric white defensive walls enclose broad boulevards, golden-domed temples, bell towers, colonnaded squares and aqueducts. In the centre rises the massive Cathedral of the Golden Hammer; to the north stands a princely palace complex with towers, courtyards and terraced gardens; to the south are the Imperial Market and dense artisan quarters. Outside the south-eastern walls lies a cramped slum of dark wooden roofs and narrow lanes, the Stone Bottom. Bright cream stone, gilded roofs, deep blue shadows and warm morning light. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 2. Белый Мост (Аурея)

**Что показать:** торговый город на слиянии двух рек, большие каменные мосты, причалы, склады, товарные дворы, лодочные и сухопутные дороги, пыльные рынки.

```text
Top-down fantasy city map of Bely Most, a busy river-trade town at the confluence of two wide rivers. Two great stone bridges cross the water; timber quays, cranes, warehouses, barge docks and horse markets crowd both banks. The old town sits between the rivers, with a customs square, guildhall, wagon yards, inns and dusty streets. A sprawling outer market spills beyond the wooden palisade. River water, pale stone, timber brown and straw gold. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 3. Кузня Вулкана (Аурея)

**Что показать:** город у подножия гор, плотины и водяные колёса, каналы, кузницы, дым, рудные склады, квартал инженеров, красное зарево.

```text
Top-down fantasy city map of Forge of Vulkan, a pre-industrial iron city at the foot of dark mountains. A mountain river feeds a chain of dams, canals and giant wooden waterwheels; foundries, brick workshops, chimney stacks, iron warehouses and the Guild of Engineers crowd the terraces. Workers' districts, wooden mine-cart tracks, aqueducts, quenching ponds and a great forge complex fill the valley. Charcoal, brick red, dull copper and ember-orange glow, heavy smoke. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 4. Оакхолм (Вердания)

**Что показать:** город в кронах огромных деревьев, круглые платформы, висячие мосты, дома в ветвях, святилища, воздушные сады; внизу корни, тропы и лесные пруды.

```text
Three-quarter cutaway fantasy city map of Oakholm, a capital built into the canopy of enormous ancient trees. Huge trunks rise through several levels of circular wooden platforms, rope bridges, treehouses, hanging gardens, shrines to Sylvana and open council terraces; lower down, narrow paths wind between roots and forest pools. The city looks grown rather than built, unfinished and organic. Living wood, moss green, leaf gold and soft forest light. Vertical cutaway fantasy map with several clearly connected levels, single panel, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear pathways and bridges, wooden platforms, surrounding forest, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 5. Тенистая Гавань (Вердания)

**Что показать:** поселение на сваях у тёмной реки, дощатые набережные, лесопилки, чёрные баржи, сплав леса, туман и камыши.

```text
Top-down fantasy city map of Tenistaya Gavan (Shady Harbor), a foggy stilt town on a dark slow river. Wooden boardwalks connect stilt houses, sawmills, timber yards, warehouses, log booms and crooked landing stages. Black timber barges and rafts gather along the quay; marshy banks, reeds, mudflats and misty channels surround the settlement. Wet dark wood, river green, grey fog and small warm lanterns. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 6. Долина Камня (Вердания)

**Что показать:** посёлок в каньоне, террасы домов, карьеры, входы в шахты, отвалы, вагонетки, узкая река и каменный мост.

```text
Top-down fantasy city map of Dolina Kamnya (Stone Valley), a quarry town inside a narrow rocky canyon. Terraced stone houses with slate roofs cling to the canyon walls; quarry pits, mine entrances, spoil heaps, winding paths, wooden cranes, a stone bridge and a thin river fill the floor. Mine-cart tracks and pulley systems link the levels. Cold grey stone, ochre dust, slate blue shadows. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 7. Волнистая Гавань (Морская Утроба)

**Что показать:** огромный порт с каналами, мостами, верфями, складами, рынками, богатыми особняками, контрабандными доками и маяком в устье.

```text
Top-down fantasy city map of Volnistaya Gavan (Wavy Harbor), a huge canal city and wealthy port. A broad sheltered harbour is lined with shipyards, wharves, warehouses, rope walks and guild halls; bridges cross a labyrinth of canals, linking merchant palaces, crowded markets, sailors' taverns and a smuggler's dock quarter. A lighthouse marks the harbour mouth. White stone, terracotta roofs, teal water, bright sails and gold accents. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 8. Солёная Коса (Морская Утроба)

**Что показать:** рыбацкий посёлок на длинной песчаной косе, дома из обломков кораблей, коптильни, сушилки для сетей, лодки, костры, соль и зелёный туман.

```text
Top-down fantasy city map of Solyonaya Kosa (Salt Spit), a poor fishing village stretched along a long narrow sandspit. Driftwood houses, fish-drying racks, smokehouses, net menders' yards, beached boats and low bonfires line the spit; salt pans and tide pools lie on one side, open sea on the other. Sea stacks, dunes, green fog and wheeling gulls. Weather-beaten grey wood, bone white sand, muted sea green. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 9. Маяк Старой Кости (Морская Утроба)

**Что показать:** мрачная крепость-маяк на скалистом мысу, башня-маяк, стены и бастионы, таможенный причал, рифы, туман и холодное море.

```text
Top-down fantasy city map of Mayak Staroy Kosti (Old Bone Lighthouse), a grim fortress and lighthouse on a rocky cape. A tall stone keep-lighthouse rises inside curtain walls with bastions, signal fires, an armory and a cramped customs harbor. A narrow pier and fortified gate watch the channel; reefs, shipwrecks and sea stacks lie offshore. Cold blue stone, white foam, grey fog and a single warm beacon. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 10. Глубинная Кузня (Пепельные Земли)

**Что показать:** подземный город-кузница в исполинской вулканической пещере, ярусы, мосты над лавой, огромные горны, механизмы, арсенал, каналы с магмой.

```text
Cutaway fantasy city map of Glubinnaya Kuznya (Deep Forge), a duergar city inside a colossal volcanic cavern. Tiered districts of carved basalt halls, great forge halls, foundries, armories, bridge spans and galleries hang over rivers of glowing lava; huge gears, chains, chimneys, lava channels, slave barracks and the Iron Hill Arsenal are built into the cavern walls. Black basalt, iron grey, soot and ember red, orange glow. Oblique cutaway fantasy map with several clearly connected levels, single panel, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear connections and bridges, forge structures, surrounding cavern rock, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 11. Угольный Утёс (Пепельные Земли)

**Что показать:** грязный шахтёрский посёлок у подножия горы, шахтные копры и стволы, отвалы, чёрные бараки, надзирательская башня, угольные склады, дым.

```text
Top-down fantasy city map of Ugolny Utyos (Coal Cliff), a grim mining settlement at the foot of a mountain. Shacks of blackened timber and tar-paper, colliery headframes, shafts, slag heaps, wooden mine-cart tracks and coal piles cluster around the pit. Fenced slave barracks, an overseer's tower, a warehouse and a repair shed sit beside the main road. Soot black, dull brown, coal dust and faint amber lanterns. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 12. Огненная Пропасть (Пепельные Земли)

**Что показать:** лагерь у кратера активного вулкана, шахтные входы, лавовые трещины, шлаковые отвалы, примитивные бараки, подъёмники и тропы среди пепла.

```text
Top-down fantasy city map of Ognennaya Propast (Fiery Abyss), a mining camp on the rim of an active volcano. Terraced work yards, rough shelters, mine entrances, rope hoists, lava fissures, slag heaps and a crater vent sit among ash fields and basalt ridges; narrow paths wind past a watchtower and a primitive shrine. Charcoal grey, ash white, lava orange-red and a red sky glow. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 13. Фростхольд (Хаймрок)

**Что показать:** многоуровневая крепость, вырубленная в горе, ледяные сады, ветряные мельницы, большие залы кланов, мосты через ущелья, снег и синий камень.

```text
Three-quarter cutaway fantasy city map of Frosthold, an impregnable mountain capital carved into the highest peak. Multi-level districts of blue-grey stone halls, great clan houses, forge chimneys, ice gardens, windmills, stairways, bridges over chasms and signal towers rise inside the mountain. Snow drifts, frozen waterfalls and defensive walls cover the terraces. Cold blue stone, white snow, dark pine green and warm hearth gold. Vertical cutaway fantasy map with several clearly connected levels, single panel, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear stairways and bridges, stone halls, surrounding mountain rock and snow, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 14. Сноуфолл (Хаймрок)

**Что показать:** перевал, серпантин дороги, заснеженные трактиры, конюшни, горячие источники с паром, сани, склад, сторожевая башня и горные склоны.

```text
Top-down fantasy city map of Snowfall, a mountain pass trading post. A switchback caravan road climbs between snow-covered ridges; timber inns, stables, a hot-spring pool with rising steam, a watchtower, sledge yards, warehouses and a small clan hall gather around a central pass square. Pine forest, cliffs and avalanche slopes surround the settlement. White snow, warm lantern gold, charcoal wood and cold blue shadows. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 15. Айрон-Депозит (Хаймрок)

**Что показать:** шахтёрский городок на склоне горы, шахтные стволы, леса и подъёмники, дробильни, вагонетки, рудный склад, бараки, синяя сталь в породе.

```text
Top-down fantasy city map of Iron Deposit, a mining town clinging to a steep mountainside. Terraced workers' barracks, mine shafts, timber scaffolding, ore crushers, wooden mine-cart tracks, spoil heaps and a guild hall wrap around the mouth of a rich blue-steel vein. Chutes, winches, a smelter and a stockpile yard connect the levels. Cold grey stone, rust red, snow patches and bright blue metallic veins. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 16. Сильвер-Кросс (Риверленд)

**Что показать:** столица на перекрёстке двух больших рек, десятки мостов, плавучие рынки, банки, гильдейские дворцы, аукционный дом, склады, причалы и трущобы.

```text
Top-down fantasy city map of Silver Cross, a wealthy capital at the crossing of two great rivers. Dozens of bridges, river islands, floating markets, banks, guild palaces, auction houses, warehouses, docks and crowded slums spread along the banks. Grander districts sit on higher ground; barges, cranes, shipyards and river gates fill the waterfront. Pale stone, warm gold roofs, river blue and white sails. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 17. Голден-Форд (Риверленд)

**Что показать:** крепость у брода, стены, таможенные дворы, очередь телег, мост или укреплённый брод, склады, конфискат, пикеты и золотые поля по берегам.

```text
Top-down fantasy city map of Golden Ford, a fortress customs post controlling a river crossing. A walled stone fort and toll bridge command the ford; wagon queues, customs yards, stables, warehouses, a confiscation yard and rows of clerks' booths line the road. A watchtower and palisade guard the approaches. River water, dry golden fields, grey walls and dusty ochre. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 18. Рид-Таун (Риверленд)

**Что показать:** город на сваях среди болот, дощатые настилы, алхимические мастерские, травяные сады, лодочные пристани, тайные каналы, туман и камыши.

```text
Top-down fantasy city map of Reed Town, a stilt settlement in a vast marsh. Muddy channels and boardwalks wind between stilt huts, alchemical workshops, herb-drying sheds, hidden boat landings and watch posts; cypress trees, reed beds, mist and labyrinthine water lanes surround the town. Murky green-brown water, wet timber, pale lantern light. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 19. Вейлгард (Сангвиния)

**Что показать:** огромный обнищавший город среди бескрайних полей, обветшалый дворец, мрачный собор, казармы, бараки крепостных, поместья, центральный зерновой склад.

```text
Top-down fantasy city map of Veilgard, a huge impoverished capital surrounded by flat grain fields. A tarnished palace on a low rise, a dark cathedral, grim barracks, serf huts, fenced estates and a central grain warehouse fill the city; a wide dusty road leads through the outer quarter. Grey sky, faded ochre roofs, black stone and dried-blood red accents. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 20. Харвест-Холм (Сангвиния)

**Что показать:** укреплённый зерновой комплекс на холме, длинные амбары, зернохранилища, аукционная площадь с клетками, загоны, казармы, сторожевые башни и поля.

```text
Top-down fantasy city map of Harvest Hill, a fortified granary complex and slave market on a low hill. Long grain barns, granaries, an auction square with cages, stockades, guard barracks, wagon yards, watchtowers and walled fields are arranged around a central threshing floor. Golden wheat, dusty earth, black iron and bleak timber. Top-down orthographic plan view, single-panel fantasy city map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear street network, individual roof footprints, surrounding terrain, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

## 21. Бладвин-Эстейт (Сангвиния)

**Что показать:** готический замок с виноградниками, двором, часовней, склепом, винными погребами, службами, садами, воротами и террасами.

```text
Top-down estate map of Bloodwine Estate, a gothic vampire castle surrounded by terraced vineyards. A dark castle with towers, courtyards, chapel, crypt and wine cellars rises above a walled manor; vineyard rows, a wine press, servants' cottages, stables, gardens and a gatehouse cover the grounds. Dark stone, deep burgundy vines, cold mist and moonlit grey. Top-down orthographic plan view, single-panel fantasy estate map, hand-drawn tabletop RPG cartography, fine dark-brown ink linework, muted watercolor washes on aged parchment, clear road and path network, roof footprints, walls and gates, surrounding vineyards, subtle cast shadows, high detail, wide 3:2 landscape, no text, no labels, no legend, no compass rose, no title, no border, no frame, no people, no modern elements.
```

---

## Общий negative prompt

Для моделей с отдельным negative prompt (Stable Diffusion, Flux, ComfyUI):

```text
text, letters, labels, captions, title, legend, compass rose, scale bar, watermark, signature, frame, border, UI, HUD, modern buildings, cars, asphalt, power lines, skyscrapers, photo, 3D render, ground-level view, tilted perspective, cropped city, split panels, collage, blurred, low detail
```

## Подсказки по генерации

- **Единая серия.** Начните с одного города, подберите удачный стиль, а затем используйте ту же модель, seed и одинаковый стиль для остальных. Так карты будут выглядеть как набор из одного атласа.
- **Масштаб.** Для столиц просите «весь город в кадре» и «окрестности»; для посёлков — «небольшое поселение, занимающее четверть кадра, вокруг лес/горы/поле».
- **Подписи.** Сгенерируйте карту без текста, затем нанесите названия районов и ключевых мест вручную. Это надёжнее, чем бороться с выдуманными буквами.
- **Проверка.** Ищите на карте обязательные объекты: собор, дворец, рынок, трущобы, ворота, реку, порт, шахты. Если чего-то нет — добавьте это в начало промта и повторите.
- **Варианты.** Для каждой карты можно сделать два варианта: «дневной» и «ночной/осадный» — второй хорошо подходит для ключевых сцен кампании.
- **Размер.** Для печати и настольного использования генерируйте в 3:2, затем апскейльте до 300 DPI.
