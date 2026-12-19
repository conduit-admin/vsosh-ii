/* ВсОШ по ИИ — главная: задачники, разделы с листками и проверка решений.

   Сборки нет: страница читает data/index.json прямо в браузере. Индекс,
   PDF, миниатюры и архив проверки пишет скрипт выкладки в knowledge
   (.claude/meta/push-vsosh-ii.py) — руками здесь правится только код.
   Строки, группы и разделы устроены как на 11-1, откуда взят этот код.
   Сами задачи — на странице задачников, treyl.html. */
(function () {
  "use strict";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function plural(n, one, few, many) {
    var d = n % 10, h = n % 100;
    if (d === 1 && h !== 11) return one;
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return few;
    return many;
  }

  /* Даты — числами, как на «Лучезарности»: «2026-10-20» → «20.10»,
     в подсказке — с годом. */
  function shortDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
    return m ? m[3] + "." + m[2] : "";
  }

  function longDate(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
    return m ? m[3] + "." + m[2] + "." + m[1] : "";
  }

  function files(n) {
    return n + " " + plural(n, "файл", "файла", "файлов");
  }

  /* Миниатюра — иллюстрация с обложки или, у архива, значок «>_».
     Нет её — точка на том же месте, чтобы названия стояли в линию. */
  function thumbOf(item) {
    if (!item.thumb) return el("span", "nothumb");
    var img = el("img", "thumb");
    img.src = item.thumb;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    return img;
  }

  /* Строка ведёт прямо в PDF, в новой вкладке. Под названием — подпись:
     у задачника число задач и метки. В группе название уже стоит в её шапке,
     и строка подписана одной подписью. */
  function row(item, inSet) {
    var a = el("a", "row");
    a.href = item.href;
    a.target = "_blank";
    a.rel = "noopener";

    a.appendChild(thumbOf(item));

    var label = el("span", "row-label");
    if (inSet) {
      label.appendChild(el("span", "row-title", item.kind || item.title));
    } else {
      label.appendChild(el("span", "row-title", item.title));
      if (item.kind) label.appendChild(el("span", "row-sub", item.kind));
    }
    if (label.childNodes.length === 1) a.classList.add("row-one");
    a.appendChild(label);

    var day = shortDate(item.date);
    if (day) {
      var aside = el("span", "row-aside", day);
      aside.title = "обновлено " + longDate(item.date);
      a.appendChild(aside);
    }
    return a;
  }

  /* ── группа: листок и то, что к нему ─────────────────────

     Как на 11-1: родной <details>, раскрывается без скрипта, клавиатурой
     и читалкой экрана. Какие группы открыты, помнит браузер читателя:
     это его удобство, а не данные, и в приватном окне всё закрыто. */
  function isOpen(id) {
    try { return localStorage.getItem("open:" + id) === "1"; } catch (e) { return false; }
  }

  function remember(id, on) {
    try {
      if (on) localStorage.setItem("open:" + id, "1");
      else localStorage.removeItem("open:" + id);
    } catch (e) { /* хранилище недоступно — помнить просто нечем */ }
  }

  /* Раскрывающаяся карточка: шапка с названием и шевроном, под ней —
     что угодно. Общая для групп листков и для инструкции. */
  function details(id, title, meta, body) {
    var box = el("details", "set");
    box.open = isOpen(id);
    var head = el("summary", "set-head");
    var name = el("span", "set-label");
    name.appendChild(el("span", "set-title", title));
    head.appendChild(name);
    if (meta) head.appendChild(el("span", "set-meta", meta));
    head.appendChild(el("span", "chev"));
    box.appendChild(head);
    box.appendChild(body);
    box.addEventListener("toggle", function () { remember(id, box.open); });
    return box;
  }

  /* Подпись группы — число файлов; у группы внешних ссылок (варианты
     этапов там, где их выложили) скрипт выкладки даёт свою, «3 ссылки». */
  function set(entry) {
    var meta = [entry.meta || files(entry.items.length)];
    if (entry.date) meta.push(shortDate(entry.date));
    var body = el("div", "set-body");
    entry.items.forEach(function (item) { body.appendChild(row(item, true)); });
    return details(entry.id, entry.title, meta.join(" · "), body);
  }

  function blockHead(title, count) {
    var head = el("div", "block-head");
    head.appendChild(el("h2", null, title));
    if (count != null) head.appendChild(el("span", "block-count", String(count)));
    return head;
  }

  /* Раздел — плашка и под ней по порядку: одиночные строки подряд
     собираются на один лист, каждая группа — своей карточкой. Число
     на плашке — файлы, а не строки. */
  function block(group) {
    var sec = el("section", "block");
    var count = group.items.reduce(function (n, e) {
      return n + (e.items ? e.items.length : 1);
    }, 0);
    sec.appendChild(blockHead(group.title, count));
    var stack = el("div", "stack");
    var panel = null;
    group.items.forEach(function (entry) {
      if (entry.items) {
        panel = null;
        stack.appendChild(set(entry));
        return;
      }
      if (!panel) {
        panel = el("div", "panel");
        stack.appendChild(panel);
      }
      panel.appendChild(row(entry));
    });
    sec.appendChild(stack);
    return sec;
  }

  /* ── задачники ──────────────────────────────────────────────

     Задачник — длинный список задач; на главной он одной строкой: название,
     число задач и первые метки. Строка ведёт на его страницу treyl.html#<задачник>
     в той же вкладке — это часть сайта, а не файл. Число на плашке —
     задачи всех задачников. */
  function trailsBlock(trails) {
    var sec = el("section", "block");
    var total = trails.reduce(function (n, t) { return n + (parseInt(t.kind, 10) || 0); }, 0);
    sec.appendChild(blockHead("Задачники", total || null));
    var stack = el("div", "stack");
    var panel = el("div", "panel");
    trails.forEach(function (t) {
      // Все метки доступны в самом задачнике. В оглавлении хватит
      // двух примеров, длинный перечень занимает пол-экрана.
      var kind = t.kind || "";
      var parts = kind.split(" · ");
      if (parts.length === 2) {
        var tags = parts[1].split(", ");
        if (tags.length > 3) kind = parts[0] + " · " + tags.slice(0, 2).join(", ") + "…";
      }
      var a = row(Object.assign({}, t, { kind: kind }));
      a.removeAttribute("target");
      a.removeAttribute("rel");
      panel.appendChild(a);
    });
    stack.appendChild(panel);
    sec.appendChild(stack);
    return sec;
  }

  /* ── проверка решений ────────────────────────────────────

     Строка архива — скачивание, а не переход: kontest.zip сразу
     сохраняется. Ниже — README проверки из того же архива: установка,
     как сдавать, правила. Он пишется в knowledge одним файлом, и здесь
     показывается он же, разобранный marked. Свёрнут, пока не откроют:
     нужен он при первой установке, а дальше мешал бы. */
  function readme(md) {
    var body = el("div", "md readme");
    if (window.marked) {
      body.innerHTML = window.marked.parse(md, { gfm: true, breaks: false });
      body.querySelectorAll("a[href^='http']").forEach(function (a) {
        a.target = "_blank";
        a.rel = "noopener";
      });
      /* Таблица — в обёртке с прокруткой, как в условиях задач: на телефоне
         широкая таблица иначе вылезала за рамку карточки. */
      body.querySelectorAll("table").forEach(function (t) {
        var wrap = el("div", "tbl");
        t.parentNode.insertBefore(wrap, t);
        wrap.appendChild(t);
      });
    } else {
      body.appendChild(el("pre", "md-raw", md));
    }
    return body;
  }

  function kontestBlock(k) {
    var sec = el("section", "block");
    sec.id = "proverka";
    sec.appendChild(blockHead(k.section || "Проверка решений"));
    var stack = el("div", "stack");
    var panel = el("div", "panel");
    var a = row(k);
    a.removeAttribute("target");
    a.removeAttribute("rel");
    a.setAttribute("download", "kontest.zip");
    panel.appendChild(a);
    stack.appendChild(panel);
    if (k.readme) stack.appendChild(details("ustanovka", "Установка и сдача", "", readme(k.readme)));
    sec.appendChild(stack);
    return sec;
  }

  /* ── фокус: вкладка одного раздела ─────────────────────────

     С 29.11.2026 главная открывается разделом-фокусом — сейчас это
     «Интенсив к МЭ»: план текстом, карточки дней и архив проверки,
     без которого не сдать. Всё остальное — во вкладке «Весь курс».
     Какой раздел в фокусе, решает скрипт выкладки (поле focus индекса);
     без фокуса доступны учебные дни и весь курс. Вкладка — в адресе:
     #kurs — весь курс, без хеша — фокус; так ссылку можно переслать.
     С 30.11.2026 прочие разделы скрипт выкладки может и скрыть: если кроме
     фокуса разделов нет, вкладок тоже нет — главная и есть фокус; задачники
     тогда открываются ссылками из плана. */
  var DATA = null;

  function onCourse() { return location.hash === "#kurs"; }

  function tabs(focus) {
    var bar = el("div", "trail-switch home-tabs");
    bar.setAttribute("role", "tablist");
    [[focus.title, false], ["Весь курс", true]].forEach(function (t) {
      var b = el("button", "pill", t[0]);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.setAttribute("aria-pressed", String(onCourse() === t[1]));
      b.addEventListener("click", function () {
        if (onCourse() === t[1]) return;
        history.replaceState(null, "", t[1] ? "#kurs" : location.pathname + location.search);
        render(DATA);
      });
      bar.appendChild(b);
    });
    return bar;
  }

  /* Раздел-фокус: под плашкой — план (вступление README раздела,
     разобранное marked), затем карточки дней. */
  function focusBlock(group) {
    var sec = block(group);
    if (group.intro) {
      var plan = el("div", "panel plan");
      plan.appendChild(readme(group.intro));
      var stack = sec.querySelector(".stack");
      stack.insertBefore(plan, stack.firstChild);
    }
    return sec;
  }

  function dayNavigation(active) {
    var nav = el("nav", "trail-switch home-tabs");
    nav.setAttribute("aria-label", "Разделы курса");
    [["days", "По дням"], ["kurs", "Весь курс"]].forEach(function (item) {
      var link = el("a", "pill", item[1]);
      link.href = "#" + item[0];
      if (item[0] === active) link.setAttribute("aria-current", "page");
      nav.appendChild(link);
    });
    return nav;
  }

  function dayList(days) {
    var section = el("section", "block");
    section.appendChild(blockHead("Учебные дни", days.length));
    var stack = el("div", "stack");
    days.forEach(function (day) {
      var card = el("article", "panel day-card");
      var head = el("div", "day-head");
      head.appendChild(thumbOf(day));
      var title = "День " + day.number + " · " + day.title;
      head.appendChild(el("h3", null, title));
      card.appendChild(head);
      var files = el("div", "day-files");
      function download(label, url, ext) {
        var link = el("a", "file-pill", label);
        link.href = url;
        link.download = day.file + "." + ext;
        link.setAttribute("aria-label", "Скачать " + label + " · " + title);
        files.appendChild(link);
      }
      download("Учебник PDF", day.pdf, "pdf");
      download("Блокнот IPYNB", day.notebook, "ipynb");
      card.appendChild(files);
      day.tasks.forEach(function (task) {
        var link = el("a", "row day-task");
        link.href = "treyl.html#" + task.id;
        link.appendChild(el("span", "zad-id", task.id));
        link.appendChild(el("span", "row-label", task.title));
        card.appendChild(link);
      });
      stack.appendChild(card);
    });
    section.appendChild(stack);
    section.appendChild(el("p", "day-note", "Распакуй архив с проверкой и положи оба файла дня рядом с kontest.py. Открой блокнот в Jupyter или PyCharm."));
    return section;
  }

  function render(data) {
    DATA = data;
    var main = document.getElementById("main");
    main.textContent = "";
    var groups = (data.groups || []).filter(function (g) { return g.items && g.items.length; });
    var trails = data.treyly || [];
    var focus = null;
    groups.forEach(function (g) { if (data.focus && g.id === data.focus) focus = g; });
    if (!focus && data.days && data.days.length) {
      var active = onCourse() ? "kurs" : "days";
      main.appendChild(dayNavigation(active));
      if (active === "days") {
        main.appendChild(dayList(data.days));
        if (data.kontest) main.appendChild(kontestBlock(data.kontest));
        return;
      }
    }
    if (focus) {
      var solo = groups.length === 1;
      if (!solo) main.appendChild(tabs(focus));
      if (solo || !onCourse()) {
        main.appendChild(focusBlock(focus));
        if (data.kontest) main.appendChild(kontestBlock(data.kontest));
        return;
      }
      groups = groups.filter(function (g) { return g !== focus; });
    }
    if (!groups.length && !trails.length && !data.kontest) {
      main.appendChild(el("p", "empty", "Пока здесь ничего нет."));
    }
    if (trails.length) main.appendChild(trailsBlock(trails));
    groups.forEach(function (g) { main.appendChild(block(g)); });
    if (data.kontest) main.appendChild(kontestBlock(data.kontest));
  }

  window.addEventListener("hashchange", function () { if (DATA) render(DATA); });

  function fail() {
    var main = document.getElementById("main");
    main.textContent = "";
    main.appendChild(el("p", "empty", "Список не загрузился. Обновите страницу."));
  }

  /* Логотипы в шапке — кнопки: нажатие запускает анимацию, знак ещё
     и меняет тему (assets/site.js). Класс снимается и ставится заново,
     чтобы анимация повторялась и при нажатии подряд. */
  document.querySelectorAll(".logo").forEach(function (btn) {
    btn.addEventListener("click", function () {
      btn.classList.remove("tap");
      void btn.offsetWidth;
      btn.classList.add("tap");
    });
    btn.addEventListener("animationend", function (e) {
      /* У «Цифры» пиксели кончают в разное время: ждём последний. */
      var end = btn.querySelector("[data-tap-end]");
      if (end && e.target !== end) return;
      btn.classList.remove("tap");
    });
  });

  /* Экран появляется сразу, без прихода — как на «Лучезарности» с 07.12:
     движение целого экрана делало сайт тяжелее. Отклик на нажатие —
     золотой контур, assets/site.js. */

  /* no-cache — сверяться с сервером при каждом открытии: список меняется,
     а Pages держит файлы в кэше по десять минут. */
  fetch("data/index.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(fail);
})();
