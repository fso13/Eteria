/* ЭТЕРИЯ — навигация, поиск, лайтбокс и оглавление */
(function () {
  "use strict";

  var root = document.documentElement.getAttribute("data-root") || ".";
  var body = document.body;

  function qs(sel, ctx) { return (ctx || document).querySelector(sel); }
  function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function safeText(el, text) {
    el.textContent = text == null ? "" : String(text);
    return el;
  }

  function joinRoot(url) {
    if (!url) return root;
    if (root === ".") return url;
    return root.replace(/\/$/, "") + "/" + url.replace(/^\//, "");
  }

  /* ============================================================
     Общий фон и мобильное кто-кто
     ============================================================ */

  var menuButton = document.getElementById("menu-toggle");
  var sidebar = document.getElementById("sidebar");
  var navBackdrop = document.getElementById("nav-backdrop");
  var navClose = document.getElementById("nav-close");

  function setNav(open) {
    if (!sidebar) return;
    sidebar.classList.toggle("is-open", open);
    if (navBackdrop) navBackdrop.classList.toggle("is-open", open);
    body.classList.toggle("nav-open", open);
    if (menuButton) menuButton.setAttribute("aria-expanded", open ? "true" : "false");
  }

  if (menuButton) {
    menuButton.addEventListener("click", function () {
      setNav(!sidebar.classList.contains("is-open"));
    });
  }
  if (navClose) navClose.addEventListener("click", function () { setNav(false); });
  if (navBackdrop) navBackdrop.addEventListener("click", function () { setNav(false); });

  // Ссылки внутри <summary> должны вести на страницу, а не переключать ветку.
  qsa(".tree-group > summary > a").forEach(function (link) {
    link.addEventListener("click", function (event) { event.stopPropagation(); });
  });

  // На телефоне после перехода по дереву меню закрывается.
  qsa(".sidebar a").forEach(function (link) {
    link.addEventListener("click", function () {
      if (window.matchMedia("(max-width: 1040px)").matches) setNav(false);
    });
  });

  /* ============================================================
     Поиск
     ============================================================ */

  var searchOverlay = document.getElementById("search-overlay");
  var searchInput = document.getElementById("search-input");
  var searchResults = document.getElementById("search-results");
  var searchStatus = document.getElementById("search-status");
  var searchClose = document.getElementById("search-close");
  var searchButtons = qsa("[data-search-open]");
  var searchData = (window.ETERIA_SEARCH || []).slice();
  var currentResults = [];
  var activeSearchIndex = -1;
  var lastFocus = null;

  var sectionLabels = {
    guide: "Путеводитель по Этерии",
    campaign: "Тени над Конклавом",
    editor: "Редактор приключений"
  };

  function norm(value) {
    return String(value || "").toLowerCase().replace(/ё/g, "е");
  }

  function getSearch() {
    return searchData;
  }

  function openSearch(initialValue) {
    if (!searchOverlay) return;
    lastFocus = document.activeElement;
    searchOverlay.hidden = false;
    body.classList.add("search-open");
    if (searchInput) {
      searchInput.value = typeof initialValue === "string" ? initialValue : "";
      searchInput.focus();
      searchInput.select();
    }
    renderSearch(searchInput ? searchInput.value : "");
  }

  function closeSearch() {
    if (!searchOverlay) return;
    searchOverlay.hidden = true;
    body.classList.remove("search-open");
    if (lastFocus && typeof lastFocus.focus === "function") lastFocus.focus();
  }

  searchButtons.forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.preventDefault();
      openSearch("");
    });
  });

  if (searchClose) searchClose.addEventListener("click", closeSearch);
  qsa("[data-search-close]").forEach(function (el) {
    el.addEventListener("click", closeSearch);
  });

  if (searchOverlay && searchInput) {
    var searchTimer = null;
    searchInput.addEventListener("input", function () {
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () { renderSearch(searchInput.value); }, 80);
    });

    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (!currentResults.length) return;
        if (event.key === "ArrowDown") {
          activeSearchIndex = Math.min(activeSearchIndex + 1, currentResults.length - 1);
        } else {
          activeSearchIndex = Math.max(activeSearchIndex - 1, 0);
        }
        updateActiveResult();
      } else if (event.key === "Enter") {
        if (activeSearchIndex >= 0 && currentResults[activeSearchIndex]) {
          event.preventDefault();
          window.location.href = currentResults[activeSearchIndex].href;
        }
      }
    });
  }

  function searchScore(page, tokens, query) {
    var title = norm(page.t);
    var headings = norm((page.h || []).join(" "));
    var text = norm(page.x);
    var score = 0;
    for (var i = 0; i < tokens.length; i++) {
      var token = tokens[i];
      if (!token) continue;
      if (title.indexOf(token) !== -1) {
        score += 60;
      } else if (headings.indexOf(token) !== -1) {
        score += 20;
      } else if (text.indexOf(token) !== -1) {
        score += 5;
      } else {
        return -1;
      }
    }
    if (title.indexOf(query) !== -1) score += 120;
    if (title.indexOf(query) === 0) score += 40;
    if (title === query) score += 80;
    return score;
  }

  function makeSnippet(text, tokens) {
    var source = String(text || "").replace(/\s+/g, " ").trim();
    if (!source) return "";
    var lower = norm(source);
    var at = -1;
    for (var i = 0; i < tokens.length; i++) {
      var found = lower.indexOf(tokens[i]);
      if (found !== -1 && (at === -1 || found < at)) at = found;
    }
    if (at === -1) return source.slice(0, 180) + (source.length > 180 ? "…" : "");
    var start = Math.max(0, at - 64);
    var end = Math.min(source.length, at + 186);
    return (start > 0 ? "…" : "") + source.slice(start, end) + (end < source.length ? "…" : "");
  }

  function highlightNode(node, text, tokens) {
    var source = String(text || "");
    if (!tokens.length) {
      node.appendChild(document.createTextNode(source));
      return;
    }
    var lower = norm(source);
    var ranges = [];
    tokens.forEach(function (token) {
      if (!token) return;
      var from = 0;
      var found;
      while ((found = lower.indexOf(token, from)) !== -1) {
        ranges.push([found, found + token.length]);
        from = found + Math.max(1, token.length);
      }
    });
    ranges.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var merged = [];
    ranges.forEach(function (range) {
      var last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) {
        last[1] = Math.max(last[1], range[1]);
      } else {
        merged.push(range.slice());
      }
    });
    var pos = 0;
    merged.forEach(function (range) {
      if (range[0] > pos) node.appendChild(document.createTextNode(source.slice(pos, range[0])));
      var mark = document.createElement("mark");
      mark.textContent = source.slice(range[0], range[1]);
      node.appendChild(mark);
      pos = range[1];
    });
    if (pos < source.length) node.appendChild(document.createTextNode(source.slice(pos)));
  }

  function updateActiveResult() {
    qsa(".search-result", searchResults).forEach(function (el, index) {
      el.classList.toggle("is-active", index === activeSearchIndex);
    });
    var active = qs(".search-result.is-active", searchResults);
    if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
  }

  function renderSearch(rawQuery) {
    if (!searchResults) return;
    var query = norm(String(rawQuery || "").trim());
    var tokens = query.split(/\s+/).filter(function (t) { return t.length > 1; });
    var pages = getSearch();

    searchResults.innerHTML = "";
    currentResults = [];
    activeSearchIndex = -1;

    if (!query) {
      safeText(searchStatus, "Начните вводить запрос: например, «Этериус», «Моргана», «Собор» или «Ключи».");
      var hint = document.createElement("div");
      hint.className = "search-empty";
      hint.innerHTML = "Поиск идёт по названиям, заголовкам и тексту всех статей.<br>Можно ввести несколько слов — найдутся страницы, где встречаются все.";
      searchResults.appendChild(hint);
      return;
    }

    if (!tokens.length) {
      safeText(searchStatus, "Слишком короткий запрос. Введите хотя бы два символа.");
      return;
    }

    var found = [];
    pages.forEach(function (page) {
      var score = searchScore(page, tokens, query);
      if (score >= 0) found.push({ page: page, score: score, href: joinRoot(page.u) });
    });

    found.sort(function (a, b) {
      return b.score - a.score || String(a.page.t).localeCompare(String(b.page.t), "ru");
    });

    currentResults = found.slice(0, 60);

    if (!found.length) {
      safeText(searchStatus, "Ничего не найдено. Попробуйте другое слово или более короткий запрос.");
      var empty = document.createElement("div");
      empty.className = "search-empty";
      safeText(empty, "В архиве Этерии нет страницы, где встречаются все эти слова.");
      searchResults.appendChild(empty);
      return;
    }

    safeText(searchStatus, "Найдено " + found.length + " " + plural(found.length, "статья", "статьи", "статей") + ".");

    currentResults.forEach(function (item, index) {
      var page = item.page;
      var link = document.createElement("a");
      link.className = "search-result";
      link.href = item.href;
      link.dataset.index = String(index);

      var section = document.createElement("span");
      section.className = "search-section";
      section.textContent = sectionLabels[page.s] || "Этерия";
      link.appendChild(section);

      var title = document.createElement("span");
      title.className = "search-title";
      link.appendChild(title);
      highlightNode(title, page.t, tokens);

      var snippet = document.createElement("span");
      snippet.className = "search-snippet";
      link.appendChild(snippet);
      highlightNode(snippet, makeSnippet(page.x, tokens), tokens);

      link.addEventListener("click", function () {
        closeSearch();
      });
      searchResults.appendChild(link);
    });
  }

  function plural(number, one, few, many) {
    var mod10 = number % 10;
    var mod100 = number % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  // Геройская форма поиска на главной.
  var heroSearchForm = document.getElementById("hero-search");
  if (heroSearchForm) {
    heroSearchForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var input = heroSearchForm.querySelector("input");
      openSearch(input ? input.value : "");
    });
  }

  /* ============================================================
     Лайтбокс
     ============================================================ */

  var lightbox = document.getElementById("lightbox");
  var lightboxImage = document.getElementById("lightbox-img");
  var lightboxClose = document.getElementById("lightbox-close");

  function openLightbox(image) {
    if (!lightbox || !lightboxImage) return;
    lightboxImage.src = image.currentSrc || image.src;
    lightboxImage.alt = image.alt || "";
    lightbox.hidden = false;
    body.classList.add("lightbox-open");
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    body.classList.remove("lightbox-open");
    if (lightboxImage) lightboxImage.removeAttribute("src");
  }

  qsa(".article-body img").forEach(function (image) {
    image.style.cursor = "zoom-in";
    image.addEventListener("click", function (event) {
      if (image.closest("a")) {
        // Ссылка на карту остаётся доступной текстом, но изображение открывается в лайтбоксе.
        event.preventDefault();
      }
      openLightbox(image);
    });
  });

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) closeLightbox();
    });
  }

  /* ============================================================
     Глобальные клавиши
     ============================================================ */

  document.addEventListener("keydown", function (event) {
    var key = event.key ? event.key.toLowerCase() : "";

    if ((event.ctrlKey || event.metaKey) && key === "k") {
      event.preventDefault();
      if (searchOverlay && !searchOverlay.hidden) closeSearch();
      else openSearch("");
      return;
    }

    if (event.key === "Escape") {
      if (searchOverlay && !searchOverlay.hidden) {
        closeSearch();
      } else if (lightbox && !lightbox.hidden) {
        closeLightbox();
      } else if (sidebar && sidebar.classList.contains("is-open")) {
        setNav(false);
      }
    }
  });

  /* ============================================================
     Подсветка текущего раздела в оглавлении статьи
     ============================================================ */

  var tocLinks = qsa(".page-toc a");
  var headings = qsa(".article-body h2[id], .article-body h3[id]");
  if (tocLinks.length && headings.length) {
    var tocMap = {};
    tocLinks.forEach(function (link) {
      var raw = link.getAttribute("href") || "";
      if (raw.charAt(0) !== "#") return;
      var key = raw.slice(1);
      try { key = decodeURIComponent(key); } catch (e) {}
      tocMap[key] = link;
    });

    var ticking = false;
    var updateToc = function () {
      ticking = false;
      var active = null;
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].getBoundingClientRect().top <= 138) active = headings[i];
        else break;
      }
      if (!active && headings.length) active = headings[0];
      tocLinks.forEach(function (link) { link.classList.remove("is-active"); });
      if (active && tocMap[active.id]) {
        tocMap[active.id].classList.add("is-active");
        tocMap[active.id].setAttribute("aria-current", "location");
      }
    };
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(updateToc);
    }, { passive: true });
    updateToc();
  }

  // Прямая ссылка на поиск: index.html?q=Моргана (удобно для закладок и проверки).
  try {
    var initialQuery = new URLSearchParams(window.location.search).get("q");
    if (initialQuery) window.setTimeout(function () { openSearch(initialQuery); }, 0);
  } catch (e) {}
})();
