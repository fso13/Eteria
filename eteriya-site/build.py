#!/usr/bin/env python3
"""Собрать статичный сайт «Этерия» из markdown-статей проекта.

Запуск:
    python3 eteriya-site/build.py
    python3 eteriya-site/build.py --force-images

Скрипт не меняет исходные markdown-файлы. Он создаёт:
    eteriya-site/index.html
    eteriya-site/guide/...
    eteriya-site/campaign/...
    eteriya-site/assets/media/...
    eteriya-site/assets/js/search-index.js
"""

from __future__ import annotations

import copy
import html
import json
import posixpath
import re
import shutil
import sys
import textwrap
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional
from urllib.parse import unquote

import markdown
import yaml
from lxml import etree, html as lxml_html
from markdown.extensions.toc import slugify_unicode
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None

SITE = Path(__file__).resolve().parent
ROOT = SITE.parent
FORCE_IMAGES = "--force-images" in sys.argv

SECTION_DEFS = [
    {
        "key": "guide",
        "title": "Путеводитель по Этерии",
        "label": "Лор",
        "src": ROOT / "eteriya-lor",
        "out": SITE / "guide",
        "cover_src": ROOT / "eteriya-lor" / "_index.png",
    },
    {
        "key": "campaign",
        "title": "Тени над Конклавом",
        "label": "Приключение",
        "src": ROOT / "teni-nad-konklavom",
        "out": SITE / "campaign",
        "cover_src": ROOT / "teni-nad-konklavom" / "teni-nad-konklavom.png",
    },
]

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}

WARNINGS: list[str] = []
TOKEN_SEQ = 0


@dataclass
class Section:
    key: str
    title: str
    label: str
    src: Path
    out: Path
    cover_src: Path
    pages: list["Page"] = field(default_factory=list)
    root: Optional["Page"] = None


@dataclass
class Page:
    src: Path
    section: Section
    rel: Path
    url: str
    title: str
    order: float
    raw_body: str
    summary: str = ""
    content_html: str = ""
    toc_html: str = ""
    toc_tokens: list = field(default_factory=list)
    plain_text: str = ""
    reading_minutes: int = 1
    children: list["Page"] = field(default_factory=list)
    parent: Optional["Page"] = None
    ancestors: list["Page"] = field(default_factory=list)


SECTIONS = [Section(**d) for d in SECTION_DEFS]
EDITOR_URL = "editor/index.html"
PAGE_MAP: dict[Path, Page] = {}
DIR_INDEX_MAP: dict[Path, Page] = {}
IMAGE_URL_MAP: dict[Path, str] = {}


# ---------------------------------------------------------------------------
# Утилиты
# ---------------------------------------------------------------------------


def normalized_space(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def clean_title(value) -> str:
    text = str(value or "")
    text = text.replace("\\_", " ")
    text = text.replace("\\", "")
    text = text.replace("\u00a0", " ")
    return normalized_space(text)


def parse_order(value) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return 9999.0


def split_frontmatter(text: str) -> tuple[dict, str]:
    text = text.lstrip("\ufeff")
    match = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not match:
        return {}, text
    try:
        front = yaml.safe_load(match.group(1)) or {}
    except yaml.YAMLError:
        front = {}
    return front, text[match.end():]


def rel_url(from_url: str, to_url: str) -> str:
    """Путь от одной страницы сайта к другой (или к ассету)."""
    from_dir = posixpath.dirname(from_url) or "."
    return posixpath.relpath(to_url, from_dir)


def site_root_prefix(page_url: str) -> str:
    return posixpath.relpath(".", posixpath.dirname(page_url) or ".")


def next_token(kind: str) -> str:
    global TOKEN_SEQ
    TOKEN_SEQ += 1
    return f"ZZZET{kind}{TOKEN_SEQ}ZZZ"


def truncate(text: str, limit: int = 205) -> str:
    text = normalized_space(text)
    if len(text) <= limit:
        return text
    cut = text[:limit].rsplit(" ", 1)[0].rstrip(" ,.;:—–-")
    return cut + "…"


def parse_attrs(attrs_text: str) -> dict[str, str]:
    attrs = {}
    for match in re.finditer(r'([\w-]+)\s*=\s*"([^"]*)"', attrs_text):
        attrs[match.group(1).lower()] = html.unescape(match.group(2))
    for match in re.finditer(r"([\w-]+)\s*=\s*'([^']*)'", attrs_text):
        attrs[match.group(1).lower()] = html.unescape(match.group(2))
    return attrs


BLOCK_TAGS = {
    "p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "tr", "td", "th",
    "div", "blockquote", "section", "table", "ul", "ol", "br", "hr",
}


def html_plain_text(root) -> str:
    """Текст HTML с пробелами между блоками, чтобы заголовки и ячейки не слипались."""
    parts: list[str] = []

    def walk(element) -> None:
        tag = element.tag.lower() if isinstance(element.tag, str) else ""
        if tag in BLOCK_TAGS:
            parts.append(" ")
        if element.text:
            parts.append(element.text)
        for child in element:
            walk(child)
            if child.tail:
                parts.append(child.tail)
        if tag in BLOCK_TAGS:
            parts.append(" ")

    walk(root)
    return normalized_space("".join(parts))


def plain_text_from_markdown(text: str) -> str:
    md = markdown.Markdown(extensions=["tables", "sane_lists"])
    rendered = md.convert(text)
    try:
        root = lxml_html.fromstring("<div>" + rendered + "</div>")
    except etree.ParserError:
        return ""
    return html_plain_text(root)


# ---------------------------------------------------------------------------
# Сбор страниц
# ---------------------------------------------------------------------------


def output_url(section: Section, src: Path) -> tuple[Path, str]:
    rel = src.resolve().relative_to(section.src.resolve())
    if rel.name == "_index.md":
        out_rel = rel.parent / "index.html"
    else:
        out_rel = rel.with_suffix(".html")
    return rel, f"{section.key}/{out_rel.as_posix()}"


def collect_pages() -> None:
    for section in SECTIONS:
        for src in sorted(section.src.rglob("*.md")):
            if ".git" in src.parts:
                continue
            front, body = split_frontmatter(src.read_text(encoding="utf-8"))
            rel, url = output_url(section, src)
            title = clean_title(front.get("title")) or clean_title(rel.stem.replace("_", " "))
            page = Page(
                src=src.resolve(),
                section=section,
                rel=rel,
                url=url,
                title=title,
                order=parse_order(front.get("order")),
                raw_body=body,
            )
            page.summary = extract_summary(body)
            section.pages.append(page)
            PAGE_MAP[page.src] = page
            if rel.name == "_index.md":
                DIR_INDEX_MAP[src.parent.resolve()] = page

        section.root = DIR_INDEX_MAP.get(section.src.resolve())
        if section.root is None:
            raise SystemExit(f"Нет _index.md в {section.src}")

        for page in section.pages:
            if page is section.root:
                continue
            parent_dir = page.src.parent.parent if page.src.name == "_index.md" else page.src.parent
            parent = DIR_INDEX_MAP.get(parent_dir.resolve())
            if parent is None:
                parent = section.root
            page.parent = parent
            parent.children.append(page)

        for page in section.pages:
            page.children.sort(key=lambda item: (item.order, item.title))
            chain = []
            parent = page.parent
            while parent is not None:
                chain.append(parent)
                parent = parent.parent
            page.ancestors = list(reversed(chain))


def extract_summary(body: str) -> str:
    # Основная сводка — первая заметка с заголовком «Коротко...».
    for match in re.finditer(r"<note\b([^>]*)>(.*?)</note>", body, re.S | re.I):
        attrs = parse_attrs(match.group(1))
        if "коротко" in attrs.get("title", "").lower():
            text = plain_text_from_markdown(match.group(2))
            if text:
                return truncate(text)

    # Если заметки нет — берём первый содержательный абзац.
    clean = re.sub(r"<note\b[^>]*>.*?</note>", " ", body, flags=re.S | re.I)
    clean = re.sub(r"<view\b[^>]*/>", " ", clean, flags=re.I)
    clean = re.sub(r"<(?:image|img)\b[^>]*>", " ", clean, flags=re.I)
    for block in re.split(r"\n\s*\n", clean):
        block = block.strip()
        if not block:
            continue
        if block.startswith(("#", "!", "|", "<", "---", ">")):
            continue
        text = plain_text_from_markdown(block)
        if text:
            return truncate(text)
    return ""


# ---------------------------------------------------------------------------
# Картинки
# ---------------------------------------------------------------------------


def optimize_image(src: Path, dst: Path, max_dim: int) -> None:
    if dst.exists() and not FORCE_IMAGES and dst.stat().st_mtime >= src.stat().st_mtime:
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(src)
    image = ImageOps.exif_transpose(image)
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA" if "A" in image.getbands() else "RGB")
    if max(image.size) > max_dim:
        image.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
    image.save(dst, "WEBP", quality=84, method=6)


def collect_images() -> None:
    for section in SECTIONS:
        for src in sorted(section.src.rglob("*")):
            if not src.is_file() or src.suffix.lower() not in IMAGE_EXTS:
                continue
            rel = src.resolve().relative_to(section.src.resolve())
            target_rel = rel.with_suffix(".webp")
            dst = SITE / "assets" / "media" / section.key / target_rel
            max_dim = 5000 if src.name == "eteriya-lor.png" else 1800
            optimize_image(src, dst, max_dim)
            IMAGE_URL_MAP[src.resolve()] = f"assets/media/{section.key}/{target_rel.as_posix()}"
        print(f"  · картинки: {section.key} — {sum(1 for p in section.src.rglob('*') if p.is_file() and p.suffix.lower() in IMAGE_EXTS)} файлов")


# ---------------------------------------------------------------------------
# Ссылки и HTML-вставки
# ---------------------------------------------------------------------------


MD_LINK_RE = re.compile(r"(!?\[[^\]]*\]\()([^)\s]+)(\s+\"[^\"]*\")?(\))")
RAW_IMAGE_RE = re.compile(r"<(image|img)\b([^>]*?)/?>", re.I)
VIEW_RE = re.compile(r"<view\b[^>]*/>", re.I)
NOTE_OPEN_RE = re.compile(r"<note\b([^>]*)>", re.I)
NOTE_CLOSE_RE = re.compile(r"</note>", re.I)


def resolve_image_url(target: str, page: Page) -> Optional[str]:
    target = (target or "").strip()
    if not target or target.startswith(("http://", "https://", "data:", "mailto:")):
        return None
    path_part = target.split("#", 1)[0]
    path_part = unquote(path_part)
    if not path_part:
        return None
    absolute = (page.src.parent / path_part).resolve()
    url = IMAGE_URL_MAP.get(absolute)
    if url is None:
        return None
    return rel_url(page.url, url)


def resolve_link_url(target: str, page: Page) -> str:
    target = (target or "").strip()
    if not target or target.startswith(("#", "http://", "https://", "mailto:", "tel:")):
        return target
    if re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:", target):
        return target

    path_part, sep, fragment = target.partition("#")
    if not path_part:
        return target
    path_part = unquote(path_part)
    absolute = (page.src.parent / path_part).resolve()

    target_url = None
    target_page = PAGE_MAP.get(absolute)
    if target_page is not None:
        target_url = target_page.url
    elif absolute.is_dir():
        index_page = DIR_INDEX_MAP.get(absolute.resolve())
        if index_page is not None:
            target_url = index_page.url
    else:
        target_url = IMAGE_URL_MAP.get(absolute)

    if target_url is None:
        WARNINGS.append(f"Не найден локальный адрес: {target!r} из {page.src.relative_to(ROOT)}")
        return target

    result = rel_url(page.url, target_url)
    if sep:
        result += "#" + fragment
    return result


def rewrite_markdown_links(text: str, page: Page) -> str:
    def repl(match: re.Match) -> str:
        target = resolve_link_url(match.group(2), page)
        return f"{match.group(1)}{target}{match.group(3) or ''}{match.group(4)}"

    return MD_LINK_RE.sub(repl, text)


def rewrite_raw_images(text: str, page: Page) -> str:
    def repl(match: re.Match) -> str:
        attrs = parse_attrs(match.group(2))
        src = attrs.get("src", "")
        resolved = resolve_image_url(src, page)
        if resolved is None:
            if src:
                WARNINGS.append(f"Не найдена картинка: {src!r} из {page.src.relative_to(ROOT)}")
            return match.group(0)
        classes = ["article-image"]
        align = attrs.get("float", "").strip().lower()
        if align in ("left", "right", "center"):
            classes.append("float-" + align)
        if attrs.get("class"):
            classes.append(attrs["class"])
        style = ""
        width = attrs.get("width", "").strip()
        if width:
            style = f' style="max-width: {html.escape(width, quote=True)};"'
        alt = attrs.get("alt", "")
        return (
            f'<img src="{html.escape(resolved, quote=True)}" '
            f'alt="{html.escape(alt, quote=True)}" '
            f'class="{" ".join(classes)}" decoding="async"{style}>'
        )

    return RAW_IMAGE_RE.sub(repl, text)


def render_children_html(page: Page) -> str:
    if not page.children:
        return ""
    cards = []
    for child in page.children:
        href = rel_url(page.url, child.url)
        label = child_kind(child)
        summary = child.summary or ""
        cards.append(
            '<a class="child-card" href="{href}">'
            '<span class="child-kicker">{label}</span>'
            '<span class="child-title">{title}</span>'
            '<span class="child-summary">{summary}</span>'
            "</a>".format(
                href=html.escape(href, quote=True),
                label=html.escape(label),
                title=html.escape(child.title),
                summary=html.escape(summary),
            )
        )
    return '<div class="child-grid">' + "".join(cards) + "</div>"


def child_kind(page: Page) -> str:
    if page.children:
        return "Раздел"
    if re.match(r"^Глава\b", page.title):
        return "Глава"
    if re.match(r"^Квест\b", page.title):
        return "Квест"
    if page.section.key == "guide" and page.order >= 10:
        return "Дополнение"
    if re.match(r"^(Бестиарий|Награды|Лавки|НПС|Народы|Переход)", page.title):
        return "Материал"
    return "Статья"


def replace_views(text: str) -> tuple[str, list[str]]:
    tokens = []

    def repl(_match: re.Match) -> str:
        token = next_token("VIEW")
        tokens.append(token)
        return token

    return VIEW_RE.sub(repl, text), tokens


def extract_top_notes(text: str) -> tuple[str, list[tuple[str, str, str]]]:
    """Вырезать заметки верхнего уровня, сохранив вложенные заметки внутри них."""
    output: list[str] = []
    notes: list[tuple[str, str, str]] = []
    position = 0

    while True:
        opening = NOTE_OPEN_RE.search(text, position)
        if not opening:
            output.append(text[position:])
            break
        output.append(text[position:opening.start()])
        depth = 1
        scan_from = opening.end()
        closing = None
        while depth > 0:
            next_open = NOTE_OPEN_RE.search(text, scan_from)
            next_close = NOTE_CLOSE_RE.search(text, scan_from)
            if next_close is None:
                raise ValueError("Незакрытая заметка <note>")
            if next_open is not None and next_open.start() < next_close.start():
                depth += 1
                scan_from = next_open.end()
            else:
                depth -= 1
                scan_from = next_close.end()
                if depth == 0:
                    closing = next_close
                    break
        assert closing is not None
        token = next_token("NOTE")
        notes.append((token, opening.group(1), text[opening.end():closing.start()]))
        output.append(token)
        position = closing.end()

    return "".join(output), notes


def wrap_note(attrs_text: str, inner_html: str) -> str:
    attrs = parse_attrs(attrs_text)
    note_type = re.sub(r"[^a-z0-9_-]", "", (attrs.get("type") or "note").lower()) or "note"
    title = attrs.get("title", "").strip()
    title_html = f'<div class="note-title">{html.escape(title)}</div>' if title else ""
    return f'<div class="note note-{note_type}">{title_html}{inner_html}</div>'


def resolve_tokens(html_text: str, mapping: dict[str, str]) -> str:
    for token, replacement in mapping.items():
        pattern = r"<p>\s*" + re.escape(token) + r"\s*</p>"
        html_text = re.sub(pattern, lambda _m: replacement, html_text)
        html_text = html_text.replace(token, replacement)
    return html_text


# ---------------------------------------------------------------------------
# Markdown → HTML
# ---------------------------------------------------------------------------


def make_markdown(with_toc: bool = True) -> markdown.Markdown:
    extensions = ["tables", "sane_lists", "attr_list"]
    config = {}
    if with_toc:
        extensions.append("toc")
        config = {"toc": {"slugify": slugify_unicode, "toc_depth": "2-3"}}
    return markdown.Markdown(extensions=extensions, extension_configs=config)


def render_with_notes(
    text: str,
    *,
    with_toc: bool = True,
    view_map: Optional[dict[str, str]] = None,
) -> tuple[str, str, list]:
    outer, notes = extract_top_notes(text)
    note_map: dict[str, str] = {}
    for token, attrs, inner in notes:
        inner = textwrap.dedent(inner)
        inner_html, _, _ = render_with_notes(inner, with_toc=False, view_map=view_map)
        note_map[token] = wrap_note(attrs, inner_html)

    md = make_markdown(with_toc=with_toc)
    rendered = md.convert(outer)
    tokens = dict(note_map)
    if view_map:
        tokens.update(view_map)
    rendered = resolve_tokens(rendered, tokens)
    toc_html = md.toc if with_toc else ""
    toc_tokens = md.toc_tokens if with_toc else []
    return rendered, toc_html, toc_tokens


def postprocess_content(html_text: str) -> tuple[str, str]:
    try:
        wrapper = lxml_html.fragment_fromstring(html_text, create_parent="div")
    except (etree.ParserError, ValueError):
        return html_text, plain_text_from_markdown(html_text)

    for table in wrapper.xpath(".//table"):
        parent = table.getparent()
        if parent is not None and "table-wrap" in (parent.get("class") or "").split():
            continue
        box = lxml_html.Element("div", {"class": "table-wrap"})
        table.addprevious(box)
        box.append(table)

    for image in wrapper.xpath(".//img"):
        image.set("decoding", "async")
        if not image.get("alt"):
            image.set("alt", "")
        classes = (image.get("class") or "").split()
        if "article-image" not in classes:
            classes.append("article-image")
            image.set("class", " ".join(classes))

    for link in wrapper.xpath(".//a[@href]"):
        href = link.get("href") or ""
        if href.startswith(("http://", "https://")):
            link.set("target", "_blank")
            link.set("rel", "noopener noreferrer")

    plain_root = copy.deepcopy(wrapper)
    for child_grid in plain_root.xpath('.//*[contains(concat(" ", normalize-space(@class), " "), " child-grid ")]'):
        parent = child_grid.getparent()
        if parent is not None:
            parent.remove(child_grid)
    plain = html_plain_text(plain_root)

    parts = []
    if wrapper.text:
        parts.append(wrapper.text)
    for child in wrapper:
        parts.append(etree.tostring(child, encoding="unicode", method="html"))
    return "".join(parts), plain


def render_page(page: Page) -> None:
    text = page.raw_body.replace("\r\n", "\n")

    # В статье уже есть H1 страницы; H1 из текста считаем разделом.
    text = re.sub(r"(?m)^# ", "## ", text)
    text = re.sub(r"(?m)^#{1,6}\s*$\n?", "", text)
    text = re.sub(r"\\\n", "  \n", text)

    text = rewrite_markdown_links(text, page)
    text = rewrite_raw_images(text, page)
    text, view_tokens = replace_views(text)
    view_html = render_children_html(page)
    view_map = {token: view_html for token in view_tokens}

    content, toc_html, toc_tokens = render_with_notes(text, with_toc=True, view_map=view_map)
    content, plain = postprocess_content(content)

    page.content_html = content
    page.toc_html = toc_html if toc_tokens else ""
    page.toc_tokens = toc_tokens
    page.plain_text = plain
    page.reading_minutes = max(1, round(len(re.findall(r"\w+", plain)) / 220))


# ---------------------------------------------------------------------------
# Поиск
# ---------------------------------------------------------------------------


def flatten_toc(tokens: list) -> list[str]:
    result = []
    for token in tokens:
        name = token.get("name")
        if name:
            result.append(name)
        result.extend(flatten_toc(token.get("children") or []))
    return result


def write_search_index() -> None:
    entries = []
    for section in SECTIONS:
        for page in section.pages:
            entries.append(
                {
                    "u": page.url,
                    "t": page.title,
                    "s": section.key,
                    "x": page.plain_text,
                    "h": flatten_toc(page.toc_tokens),
                }
            )
    entries.append(
        {
            "u": EDITOR_URL,
            "t": "Редактор приключений",
            "s": "editor",
            "x": "Соберите ветвящийся квест в визуальном графе: сцены, НПС, реплики, проверки, условия, финалы, прохождение, экспорт и импорт. Полная кампания «Тени над Конклавом» уже внутри.",
            "h": ["Графы квестов", "НПС и реплики", "Прохождение", "Экспорт и импорт"],
        }
    )
    payload = json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
    (SITE / "assets" / "js" / "search-index.js").write_text(
        "window.ETERIA_SEARCH=" + payload + ";\n",
        encoding="utf-8",
    )
    print(f"  · поисковый индекс: {len(entries)} страниц, {len(payload) / 1024:.0f} КБ")


# ---------------------------------------------------------------------------
# HTML-шаблоны
# ---------------------------------------------------------------------------


def page_icon_svg() -> str:
    return (
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" '
        'stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="7.2"/>'
        '<path d="m16.2 16.2 4.3 4.3"/></svg>'
    )


def menu_svg() -> str:
    return (
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" '
        'stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
    )


def head_html(
    *,
    title: str,
    description: str,
    css_href: str,
    favicon_href: str,
    root: str,
    body_class: str,
) -> str:
    return f"""<!DOCTYPE html>
<html lang="ru" data-root="{html.escape(root, quote=True)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(title)}</title>
  <meta name="description" content="{html.escape(description, quote=True)}">
  <meta name="theme-color" content="#080d15">
  <link rel="icon" type="image/svg+xml" href="{html.escape(favicon_href, quote=True)}">
  <link rel="stylesheet" href="{html.escape(css_href, quote=True)}">
</head>
<body class="{html.escape(body_class, quote=True)}">
"""


def topbar_html(
    *,
    home_href: str,
    guide_href: str,
    campaign_href: str,
    editor_href: str,
    sigil_href: str,
    active: str,
    show_menu: bool,
) -> str:
    def nav_link(href: str, key: str, label: str) -> str:
        active_class = " is-active" if active == key else ""
        aria = ' aria-current="page"' if active == key else ""
        return f'<a class="nav-link{active_class}" href="{html.escape(href, quote=True)}"{aria}>{html.escape(label)}</a>'

    menu = ""
    if show_menu:
        menu = (
            '<button class="icon-btn menu-btn" id="menu-toggle" type="button" '
            'aria-controls="sidebar" aria-expanded="false" aria-label="Открыть содержание">'
            + menu_svg()
            + "</button>"
        )

    return f"""  <a class="skip-link" href="#main">Перейти к содержанию</a>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="{html.escape(home_href, quote=True)}">
        <img class="brand-sigil" src="{html.escape(sigil_href, quote=True)}" alt="" width="38" height="38">
        <span class="brand-text">
          <span class="brand-name">ЭТЕРИЯ</span>
          <span class="brand-sub">Лор и приключения</span>
        </span>
      </a>
      <nav class="top-nav" aria-label="Основная навигация">
        {nav_link(home_href, "home", "Главная")}
        {nav_link(guide_href, "guide", "Путеводитель")}
        {nav_link(campaign_href, "campaign", "Тени над Конклавом")}
        {nav_link(editor_href, "editor", "Редактор")}
      </nav>
      <div class="top-actions">
        {menu}
        <button class="search-trigger" type="button" data-search-open aria-label="Открыть поиск">
          {page_icon_svg()}
          <span>Поиск</span>
          <kbd>⌘ K</kbd>
        </button>
      </div>
    </div>
  </header>
"""


def sidebar_html(
    page: Page,
    *,
    section_href: str,
    section_title: str,
    editor_href: str,
) -> str:
    tree = render_tree(page.section.root.children, page)
    tool = ""
    if page.section.key == "campaign":
        tool = (
            '      <a class="side-tool" href="'
            + html.escape(editor_href, quote=True)
            + '">\n'
            + '        <span class="side-tool-kicker">Инструмент мастера</span>\n'
            + '        <span class="side-tool-title">Редактор приключений</span>\n'
            + '        <span class="side-tool-note">Графы квестов, НПС и развилки →</span>\n'
            + '      </a>\n'
        )
    return f"""  <aside class="sidebar" id="sidebar" aria-label="Содержание раздела">
    <div class="sidebar-close-row">
      <button class="icon-btn" id="nav-close" type="button" aria-label="Закрыть содержание">×</button>
    </div>
    <div class="sidebar-card">
      <div class="eyebrow">Раздел</div>
      <a class="side-section" href="{html.escape(section_href, quote=True)}">{html.escape(section_title)}</a>
{tool}      <nav class="tree" aria-label="Страницы раздела">{tree}</nav>
    </div>
  </aside>
"""

def render_tree(nodes: list[Page], current: Page) -> str:
    def render_node(node: Page) -> str:
        href = rel_url(current.url, node.url)
        active = node is current
        classes = "tree-link" + (" is-active" if active else "")
        aria = ' aria-current="page"' if active else ""
        link = (
            f'<a class="{classes}" href="{html.escape(href, quote=True)}"{aria}>'
            f"{html.escape(node.title)}</a>"
        )
        if not node.children:
            return link
        is_open = node is current or any(ancestor is node for ancestor in current.ancestors)
        opened = " open" if is_open else ""
        children = "".join(render_node(child) for child in node.children)
        return (
            f'<details class="tree-group"{opened}><summary>{link}</summary>'
            f'<div class="tree-children">{children}</div></details>'
        )

    return "".join(render_node(node) for node in nodes)


def breadcrumbs_html(page: Page, home_href: str) -> str:
    parts = ['<a href="' + html.escape(home_href, quote=True) + '">Главная</a>']
    for ancestor in page.ancestors:
        parts.append(
            '<span class="sep">/</span><a href="'
            + html.escape(rel_url(page.url, ancestor.url), quote=True)
            + '">'
            + html.escape(ancestor.title)
            + "</a>"
        )
    parts.append(
        '<span class="sep">/</span><span class="current" aria-current="page">'
        + html.escape(page.title)
        + "</span>"
    )
    return '<nav class="breadcrumbs" aria-label="Хлебные крошки">' + "".join(parts) + "</nav>"


def overlays_html() -> str:
    return f"""  <div class="nav-backdrop" id="nav-backdrop"></div>
  <div class="search-overlay" id="search-overlay" hidden>
    <div class="search-backdrop" data-search-close></div>
    <section class="search-panel" role="dialog" aria-modal="true" aria-labelledby="search-title">
      <header class="search-head">
        <div class="eyebrow" id="search-title">Поиск по Этерии</div>
        <button class="icon-btn" id="search-close" type="button" aria-label="Закрыть поиск">×</button>
      </header>
      <div class="search-field-wrap">
        {page_icon_svg()}
        <input id="search-input" type="search" autocomplete="off" spellcheck="false"
               placeholder="Богиня, город, заговор, имя..." aria-label="Поисковый запрос">
        <kbd>Esc</kbd>
      </div>
      <div class="search-status" id="search-status" aria-live="polite"></div>
      <div class="search-results" id="search-results"></div>
      <div class="search-footer">Работает офлайн · ищет по названиям, заголовкам и тексту всех статей</div>
    </section>
  </div>
  <div class="lightbox" id="lightbox" hidden>
    <button class="lightbox-close" id="lightbox-close" type="button" aria-label="Закрыть изображение">×</button>
    <img id="lightbox-img" alt="">
  </div>
"""


def footer_html(
    *,
    home_href: str,
    guide_href: str,
    campaign_href: str,
    editor_href: str,
    sigil_href: str,
) -> str:
    return f"""  <footer class="site-footer">
    <div class="footer-inner">
      <div>
        <a class="footer-brand" href="{html.escape(home_href, quote=True)}">
          <img src="{html.escape(sigil_href, quote=True)}" alt="" width="28" height="28">
          ЭТЕРИЯ
        </a>
        <p class="footer-note">Путеводитель по миру и кампания «Тени над Конклавом». Неофициальный материал для домашних игр.</p>
      </div>
      <nav class="footer-links" aria-label="Навигация в подвале">
        <a href="{html.escape(home_href, quote=True)}">Главная</a>
        <a href="{html.escape(guide_href, quote=True)}">Путеводитель</a>
        <a href="{html.escape(campaign_href, quote=True)}">Тени над Конклавом</a>
        <a href="{html.escape(editor_href, quote=True)}">Редактор приключений</a>
      </nav>
    </div>
  </footer>
"""


def article_page_html(page: Page) -> str:
    root_name = site_root_prefix(page.url)
    css_href = rel_url(page.url, "assets/css/site.css")
    js_href = rel_url(page.url, "assets/js/site.js")
    search_href = rel_url(page.url, "assets/js/search-index.js")
    favicon_href = rel_url(page.url, "assets/img/sigil.svg")
    home_href = rel_url(page.url, "index.html")
    guide_href = rel_url(page.url, "guide/index.html")
    campaign_href = rel_url(page.url, "campaign/index.html")
    editor_href = rel_url(page.url, EDITOR_URL)
    section_href = rel_url(page.url, page.section.root.url)
    sigil_href = rel_url(page.url, "assets/img/sigil.svg")

    body_class = f"section-{page.section.key}" + ("" if page.toc_html else " no-toc")

    head = head_html(
        title=f"{page.title} — Этерия",
        description=page.summary or f"{page.title} в мире Этерии.",
        css_href=css_href,
        favicon_href=favicon_href,
        root=root_name,
        body_class=body_class,
    )
    topbar = topbar_html(
        home_href=home_href,
        guide_href=guide_href,
        campaign_href=campaign_href,
        editor_href=editor_href,
        sigil_href=sigil_href,
        active=page.section.key,
        show_menu=True,
    )
    sidebar = sidebar_html(
        page,
        section_href=section_href,
        section_title=page.section.title,
        editor_href=editor_href,
    )
    toc = ""
    if page.toc_html:
        toc = (
            '  <aside class="page-toc" aria-label="На этой странице">'
            '<div class="toc-card">'
            '<div class="eyebrow">На этой странице</div>'
            + page.toc_html
            + "</div></aside>\n"
        )
    footer = footer_html(
        home_href=home_href,
        guide_href=guide_href,
        campaign_href=campaign_href,
        editor_href=editor_href,
        sigil_href=sigil_href,
    )

    return (
        head
        + topbar
        + f"""<main class="page-grid" id="main">
{sidebar}  <article class="article-card">
    <header class="article-head">
      {breadcrumbs_html(page, home_href)}
      <div class="eyebrow">{html.escape(page.section.title)}</div>
      <h1>{html.escape(page.title)}</h1>
      <div class="article-meta">
        <span class="section-pill">{html.escape(page.section.label)}</span>
        <span class="dot">·</span>
        <span>{page.reading_minutes} мин чтения</span>
      </div>
    </header>
    <div class="article-body">
{page.content_html}
    </div>
  </article>
{toc}</main>
"""
        + footer
        + "\n"
        + overlays_html()
        + f"""  <script src="{html.escape(search_href, quote=True)}"></script>
  <script src="{html.escape(js_href, quote=True)}"></script>
</body>
</html>
"""
    )


def home_page_html() -> str:
    guide = SECTIONS[0]
    campaign = SECTIONS[1]
    home_url = "index.html"
    home_href = "index.html"
    css_href = "assets/css/site.css"
    js_href = "assets/js/site.js"
    search_href = "assets/js/search-index.js"
    favicon_href = "assets/img/sigil.svg"
    sigil_href = "assets/img/sigil.svg"

    map_src = (ROOT / "eteriya-lor" / "eteriya-lor.png").resolve()
    map_url = IMAGE_URL_MAP[map_src]
    guide_cover = IMAGE_URL_MAP[guide.cover_src.resolve()]
    campaign_cover = IMAGE_URL_MAP[campaign.cover_src.resolve()]

    guide_count = len(guide.pages) - 1
    campaign_count = len(campaign.pages) - 1
    total_pages = len(guide.pages) + len(campaign.pages)
    guide_chapters = len([p for p in guide.root.children if p.title.startswith("Глава")])
    guide_appendices = len([p for p in guide.root.children if p.order >= 10])
    campaign_chapters = len([p for p in campaign.root.children if p.title.startswith("Глава")])
    illustrations = len(IMAGE_URL_MAP)

    def find_page(section: Section, rel: str) -> Page:
        for page in section.pages:
            if page.rel.as_posix() == rel:
                return page
        raise KeyError(rel)

    def feature_card(num: int, page: Page) -> str:
        href = rel_url(home_url, page.url)
        return (
            f'<a class="feature-card" href="{html.escape(href, quote=True)}">'
            f'<span class="feature-num">{num:02d}</span>'
            f'<span class="feature-title">{html.escape(page.title)}</span>'
            f'<span class="feature-desc">{html.escape(page.summary)}</span>'
            f'<span class="feature-arrow" aria-hidden="true">→</span>'
            f"</a>"
        )

    featured = [
        find_page(guide, "glava-1-predaniya-ob-eterii.md"),
        find_page(guide, "glava-2-geografiya-eterii.md"),
        find_page(guide, "glava-3-panteon.md"),
        find_page(guide, "glava-4-legendy-i-mify.md"),
        find_page(campaign, "glava-1/_index.md"),
        find_page(campaign, "pobochnye-kvesty/_index.md"),
    ]

    features = "".join(feature_card(i + 1, page) for i, page in enumerate(featured))

    guide_href = rel_url(home_url, guide.root.url)
    campaign_href = rel_url(home_url, campaign.root.url)
    editor_href = EDITOR_URL
    geography_page = find_page(guide, "glava-2-geografiya-eterii.md")
    geography_href = rel_url(home_url, geography_page.url)

    topbar = topbar_html(
        home_href=home_href,
        guide_href=guide_href,
        campaign_href=campaign_href,
        editor_href=editor_href,
        sigil_href=sigil_href,
        active="home",
        show_menu=False,
    )
    head = head_html(
        title="Этерия — лор и приключения",
        description="Путеводитель по миру Этерии и кампания «Тени над Конклавом»: история, география, пантеон, города, интриги и приключения.",
        css_href=css_href,
        favicon_href=favicon_href,
        root=".",
        body_class="section-home",
    )
    footer = footer_html(
        home_href=home_href,
        guide_href=guide_href,
        campaign_href=campaign_href,
        editor_href=editor_href,
        sigil_href=sigil_href,
    )

    map_panel = f"""
    <section class="home-section" aria-labelledby="map-title">
      <div class="map-panel">
        <a class="map-art" href="{html.escape(geography_href, quote=True)}" aria-label="Открыть главу о географии Этерии">
          <img src="{html.escape(map_url, quote=True)}" alt="Карта Этерии" decoding="async">
        </a>
        <div class="map-copy">
          <div class="eyebrow">Карта и земли</div>
          <h2 id="map-title">Семь княжеств, одна Завеса</h2>
          <p>От Серебряного моря до Пепельных Земель: границы, дороги, спорные земли и тени, которые прячутся за официальными рубежами. Карта — обзорная; подробности ждут в главе о географии.</p>
          <a class="btn" href="{html.escape(geography_href, quote=True)}">Открыть главу о географии →</a>
        </div>
      </div>
    </section>
"""

    return (
        head
        + topbar
        + f"""<main id="main">
  <section class="home-hero">
    <div class="home-hero-inner">
      <div class="home-kicker">Путеводитель и приключение</div>
      <h1>ЭТЕРИЯ</h1>
      <p class="home-lead">Мир семи княжеств, старых богов и слишком дорогих клятв. Лор, который можно читать как книгу, и кампания, которую можно вести за столом.</p>
      <div class="home-actions">
        <a class="btn btn-primary" href="{html.escape(guide_href, quote=True)}">Открыть путеводитель</a>
        <a class="btn" href="{html.escape(campaign_href, quote=True)}">Начать приключение</a>
        <a class="btn" href="{html.escape(editor_href, quote=True)}">Редактор приключений</a>
      </div>
      <form class="hero-search" id="hero-search" role="search">
        <input type="search" name="q" placeholder="Поиск по Этерии..." aria-label="Поиск по Этерии">
        <button type="submit">Искать</button>
      </form>
      <ul class="home-stats">
        <li>{total_pages} страниц</li>
        <li>{guide_chapters} глав лора</li>
        <li>{campaign_chapters} глав кампании</li>
        <li>{illustrations} иллюстраций</li>
      </ul>
    </div>
  </section>

  <section class="home-section" aria-labelledby="paths-title">
    <div class="home-section-head">
      <div class="eyebrow">Два пути</div>
      <h2 id="paths-title">Куда вы отправитесь?</h2>
      <p>Можно начать с устройства мира, а можно сразу открыть кампанию. Путеводитель пригодится за столом: правители, города, вера, законы и тайны, которые в приключении остаются на фоне.</p>
    </div>
    <div class="path-grid">
      <a class="path-card" href="{html.escape(guide_href, quote=True)}">
        <span class="path-art" style="background-image: url('{html.escape(guide_cover, quote=True)}');" role="img" aria-label="Обложка путеводителя по Этерии"></span>
        <span class="path-body">
          <span class="path-tag">Лор</span>
          <span class="path-title">Путеводитель по Этерии</span>
          <span class="path-desc">История, география, пантеон, легенды, государство, власть, вера, города и лавки. Всё, что нужно, чтобы вести игру в Этерии.</span>
          <span class="path-stats"><span>{guide_count} статей</span><span>{guide_chapters} глав</span><span>{guide_appendices} дополнения</span></span>
          <span class="path-go">Открыть путеводитель →</span>
        </span>
      </a>
      <a class="path-card" href="{html.escape(campaign_href, quote=True)}">
        <span class="path-art" style="background-image: url('{html.escape(campaign_cover, quote=True)}');" role="img" aria-label="Обложка кампании «Тени над Конклавом»"></span>
        <span class="path-body">
          <span class="path-tag">Приключение</span>
          <span class="path-title">Тени над Конклавом</span>
          <span class="path-desc">Пять глав расследования и войны: от первого следа в Солнцеграде до финального ритуала в Соборе. С побочными квестами, бестиарием и наградами.</span>
          <span class="path-stats"><span>{campaign_count} статей</span><span>{campaign_chapters} глав</span><span>побочные квесты</span></span>
          <span class="path-go">Начать приключение →</span>
        </span>
      </a>
    </div>
  </section>

  <section class="home-section" aria-labelledby="begin-title">
    <div class="home-section-head">
      <div class="eyebrow">С чего начать</div>
      <h2 id="begin-title">Шесть дверей в Этерию</h2>
      <p>Если не хочется читать всё подряд, вот шесть точек входа: четыре главы о мире и две — о кампании.</p>
    </div>
    <div class="home-features">
      {features}
    </div>
  </section>
{map_panel}
  <section class="home-section" aria-labelledby="editor-title">
    <div class="editor-callout">
      <div class="editor-callout-copy">
        <div class="eyebrow">Инструмент мастера</div>
        <h2 id="editor-title">Редактор приключений</h2>
        <p>Соберите квест в наглядный граф: сцены, НПС, реплики, проверки, условия и финалы. Полная кампания «Тени над Конклавом» уже внутри — откройте любой квест, измените ветку и пройдите её в режиме проверки.</p>
      </div>
      <a class="btn btn-primary" href="{html.escape(editor_href, quote=True)}">Открыть редактор →</a>
    </div>
  </section>
  <section class="home-quote" aria-label="Слова Люциана вал'Мора">
    <div class="home-quote-inner">
      <div class="eyebrow">Из речи Архиканцлера</div>
      <blockquote>«Мы называем это миром. Не потому, что любим друг друга, а потому, что помним, какой ценой обходится любовь к оружию. Я не прошу вас доверять мне. Я прошу лишь не забывать, что альтернатива мне уже стоит у ваших границ».</blockquote>
      <cite>Люциан вал'Мор, Архиканцлер Конклава</cite>
    </div>
  </section>
</main>
"""
        + footer
        + "\n"
        + overlays_html()
        + f"""  <script src="{html.escape(search_href, quote=True)}"></script>
  <script src="{html.escape(js_href, quote=True)}"></script>
</body>
</html>
"""
    )


# ---------------------------------------------------------------------------
# Сборка
# ---------------------------------------------------------------------------


def reset_pages() -> None:
    for section in SECTIONS:
        if section.out.exists():
            shutil.rmtree(section.out)


def main() -> None:
    print("Сборка сайта «Этерия»")
    reset_pages()
    collect_pages()
    total_pages = sum(len(section.pages) for section in SECTIONS)
    print(f"  · страниц: {total_pages}")
    collect_images()

    for section in SECTIONS:
        for page in section.pages:
            render_page(page)
        print(f"  · отрендерено: {section.key} — {len(section.pages)} страниц")

    # Создаём каталоги и страницы.
    for section in SECTIONS:
        section.out.mkdir(parents=True, exist_ok=True)
        for page in section.pages:
            target = SITE / page.url
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(article_page_html(page), encoding="utf-8")

    (SITE / "index.html").write_text(home_page_html(), encoding="utf-8")
    write_search_index()

    unique_warnings = sorted(set(WARNINGS))
    if unique_warnings:
        print(f"  · предупреждений: {len(unique_warnings)}")
        for warning in unique_warnings[:40]:
            print("    !", warning)
        if len(unique_warnings) > 40:
            print("    ! … и ещё", len(unique_warnings) - 40)
    else:
        print("  · предупреждений нет")

    print("Готово: eteriya-site/index.html")


if __name__ == "__main__":
    main()
