# Этерия — статичный сайт путеводителя и кампании

Сайт собран из markdown-материалов проекта:

- `eteriya-lor` — путеводитель по миру;
- `teni-nad-konklavom` — кампания «Тени над Конклавом».

Открыть сайт можно без сервера: двойным щелчком по `index.html` или по ссылке `file:///Users/rudenkodmitry/Documents/gramax/default/Eteria/eteriya-site/index.html`.

## Что внутри

- 21 страница путеводителя и 118 страниц кампании;
- боковое дерево разделов, хлебные крошки и оглавление статьи;
- полнотекстовый поиск по всем 139 страницам, работающий офлайн;
- лайтбокс для иллюстраций;
- адаптивная вёрстка для десктопа, планшета и телефона;
- локальные шрифты: DiabloExocet Cyr для логотипа и заголовка, Yeseva One, Ruslan Display и Cinzel;
- оптимизированные WebP-копии всех 57 иллюстраций, включая 21 карту городов в главе 8.

## Как пересобрать

Из корня проекта:

```bash
python3 eteriya-site/build.py
```

Повторно оптимизировать все картинки:

```bash
python3 eteriya-site/build.py --force-images
```

Скрипт не изменяет исходные статьи. Он заново создаёт `index.html`, каталоги `guide/` и `campaign/`, поисковый индекс и обновляет `assets/media/` по мере необходимости.

### Зависимости

Python 3.10+ и пакеты:

- `PyYAML` — frontmatter;
- `Markdown` — markdown → HTML;
- `lxml` — постобработка HTML;
- `Pillow` — WebP-версии иллюстраций.

## Что умеет сборщик

- переносит `title` и `order` из frontmatter в навигацию;
- превращает `<note>` в оформленные врезки, а `<view>` — в карточки подразделов;
- переписывает относительные ссылки на `.md` и картинки;
- исправляет ссылки на `_index.md` и переходы между разделами;
- собирает поисковый индекс в `assets/js/search-index.js`;
- сохраняет исходный сюжет, механики и структуру статей.

## Поиск

Поиск открывается кнопкой в шапке, сочетанием `⌘K` / `Ctrl+K` или прямо по ссылке:

```text
index.html?q=Моргана
```

## Структура

```text
eteriya-site/
  index.html              — главная
  guide/                  — путеводитель
  campaign/               — кампания
  assets/
    css/site.css
    js/site.js
    js/search-index.js
    img/sigil.svg
    fonts/
    media/                — оптимизированные иллюстрации
  build.py                — сборщик
  requirements.txt        — Python-зависимости для CI
  .nojekyll               — отключает Jekyll-обработку GitHub Pages
  README.md
```

## Деплой на GitHub Pages

Автоматический деплой настроен в [`.github/workflows/deploy-pages.yml`](../.github/workflows/deploy-pages.yml).

- Запускается при push в `master` и вручную через **Actions → Deploy site to GitHub Pages → Run workflow**.
- Устанавливает Python 3.12 и зависимости из `eteriya-site/requirements.txt`.
- Заново собирает сайт командой `python eteriya-site/build.py`.
- Собирает чистый Pages Artifact (`index.html`, `guide/`, `campaign/`, `assets/`, `.nojekyll`) и публикует его через GitHub Pages.

В **Settings → Pages → Build and deployment → Source** должен быть выбран **GitHub Actions**. Workflow пытается включить Pages автоматически (`enablement: true`); если политика репозитория это запрещает, включите Pages вручную.

После публикации сайт доступен по адресу: <https://fso13.github.io/Eteria/>.

## Оформление

Тёмная «ночная» тема: карта Этерии на первом экране, пергаментно-золотые акценты, тёмно-синие панели и локальные шрифты. Оформление вдохновлено структурой и подачей сайта-примера, но вёрстка, тексты интерфейса и содержание — собственные.

## Лицензии

Для Yeseva One, Ruslan Display и Cinzel действует SIL Open Font License, тексты лицензий лежат рядом со шрифтами в `assets/fonts/`. DiabloExocet Cyr Heavy взят с ffont.ru; на странице источника указано, что шрифт размещён автором в открытом доступе (подробности и ссылка — в `assets/fonts/SOURCE-DiabloExocetCyr.txt`). Игровые материалы предназначены для домашних игр.
