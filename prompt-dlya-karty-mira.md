# Промт для карты мира Этерии

Промт для генерации политической карты мира: два больших массива суши, Срединное море, семь княжеств, горы, леса, реки, дороги и морские пути.

Карты отдельных городов — в [prompty-dlya-kart-gorodov.md](prompty-dlya-kart-gorodov.md).

## Основной промт — чистая карта без подписей

Рекомендуемый вариант: сгенерировать карту без текста, а названия княжеств, столиц и морей нанести поверх в редакторе.

```text
Top-down fantasy political world map of Eteria, a wide flat atlas map of two great landmasses separated by a long central sea. The western landmass: the white-marble realm of Aurea in the centre and south-west, with rolling hills, fertile plains, old imperial roads and river valleys; the mountainous realm of Kheimrok in the north-west, with the jagged Imbar range, glaciers, snowy plateaus and narrow passes; the Ashen Lands in the east and south-east, with black basalt plateaus, smoking volcanoes, lava channels and ash valleys. The eastern landmass: the Great Forest of Verdania in the south-west, with giant trees, marshy river deltas and hidden forest paths; Riverland in the north and centre, built around two great rivers, their confluence, islands, wetlands and bridges; Sangvinia in the east, with golden plains, low hills and vineyards; Morskaya Utroba along the south-eastern coast, with jagged bays, long sand spits, islands, a great harbour and lighthouses. The central sea runs north to south between the landmasses, dotted with trade routes and small islands; the northern sea is cold and strewn with drift ice, the southern sea is warm with reefs, storms and an archipelago. Seven principalities marked in distinct muted political colours with clear borders, capital city icons, major roads, sea routes, mountain ranges, forests, rivers, swamps and volcanic terrain. A simple compass rose and an unlabelled scale bar sit in the corner. Flat top-down map, north at the top, not a globe, hand-drawn old-world atlas cartography, fine sepia ink linework, muted watercolor washes, aged parchment, clear coastlines, relief shading, high detail, wide 2:1 landscape, no text, no labels, no legend, no title, no modern borders, no modern buildings, no people, no frame.
```

## Вариант с русскими подписями

Для моделей, которые умеют писать по-русски (Gemini, GPT-image, DALL·E). Текст всё равно стоит проверить: генераторы часто путают буквы и названия.

```text
Top-down fantasy political world map of Eteria, a wide flat atlas map of two great landmasses separated by a long central sea. Western landmass: the white-marble realm of Aurea in the centre and south-west, with hills, fertile plains, old imperial roads and river valleys; the mountainous realm of Kheimrok in the north-west, with the jagged Imbar range, glaciers, snowy plateaus and narrow passes; the Ashen Lands in the east and south-east, with black basalt plateaus, smoking volcanoes, lava channels and ash valleys. Eastern landmass: the Great Forest of Verdania in the south-west, with giant trees, marshy river deltas and hidden forest paths; Riverland in the north and centre, built around two great rivers, their confluence, islands, wetlands and bridges; Sangvinia in the east, with golden plains, low hills and vineyards; Morskaya Utroba along the south-eastern coast, with jagged bays, long sand spits, islands, a great harbour and lighthouses. Central sea running north to south, northern sea with drift ice, southern sea with reefs, storms and an archipelago. Seven principalities in distinct muted colours, clear borders, capital city icons, major roads, sea routes, mountain ranges, forests, rivers, swamps and volcanic terrain. Add clean legible hand-lettered Russian labels: title «ЭТЕРИЯ»; principalities «Княжество Аурея», «Княжество Хаймрок», «Княжество Пепельные Земли», «Княжество Вердания», «Княжество Риверленд», «Княжество Сангвиния», «Княжество Морская Утроба»; capitals «Солнцеград», «Фростхольд», «Глубинная Кузня», «Оакхолм», «Сильвер-Кросс», «Вейлгард», «Волнистая Гавань»; seas «Срединное море», «Студёное море», «Южное море»; archipelago «Архипелаг Морской Утробы». Flat top-down map, north at the top, not a globe, hand-drawn old-world atlas cartography, fine sepia ink linework, muted watercolor washes, aged parchment, clear coastlines, relief shading, high detail, wide 2:1 landscape, no modern borders, no modern buildings, no people.
```

## Negative prompt

Для моделей с отдельным negative prompt. Для варианта с подписями уберите из списка `text`, `letters`, `labels`, `captions` и `title`.

```text
text, letters, labels, captions, title, legend, modern country names, modern borders, modern buildings, cars, asphalt, power lines, skyscrapers, photo, 3D render, globe, planet curvature, satellite view, UI, HUD, watermark, signature, frame, border, split panels, collage, blurred, low detail
```

## Подсказки

- **Соотношение сторон:** широкая карта, около 2:1. Для Midjourney: `--ar 2:1 --stylize 200`.
- **Референс:** если модель принимает изображение, приложите `eteriya-lor/eteriya-lor.png` как композиционный ориентир, но попросите «new interpretation, do not copy labels or existing borders literally».
- **Подписи:** основной промт лучше использовать без текста. Названия княжеств и столиц проще и надёжнее нанести в Photoshop, Figma или другом редакторе.
- **Проверка:** сверьте, что на карте есть оба массива суши, Срединное море между ними, ледники на севере, вулканы на юго-востоке западного материка, леса и болота на востоке, архипелаг на юго-востоке.
- **Масштаб:** на исходной карте линейка размечена до 600 км. Если нужна другая, задайте её после генерации.
- **Серия:** для единого стиля используйте ту же модель и seed, что и для карт городов.
