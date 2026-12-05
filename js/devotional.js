(function () {
  "use strict";

  var page = document.querySelector("[data-devotional-page]");
  if (!page || !window.TSWC_API || !window.TSWCContent) return;

  var status = document.getElementById("devotionalStatus");
  var article = document.getElementById("devotionalArticle");
  var heroDate = document.getElementById("devotionalHeroDate");
  var queryId = new URLSearchParams(window.location.search).get("id");
  var sectionCounter = 0;
  var progressFrame = false;

  function make(tag, className, text) {
    return window.TSWCContent.element(tag, className, text);
  }

  function countWords(value) {
    return String(value || "").trim().split(/\s+/).filter(Boolean).length;
  }

  function readingMinutes(data) {
    var total = [
      data.Bible_Text, data.Introduction, data.Main_Content,
      data.Key_Lesson, data.Reflection_Questions, data.Prayer_Point
    ].map(countWords).reduce(function (sum, value) { return sum + value; }, 0);
    return Math.max(1, Math.ceil(total / 220));
  }

  function addSection(target, config) {
    if (!String(config.value || "").trim()) return null;

    sectionCounter += 1;
    var section = make("section", "devotional-section" + (config.extraClass ? " " + config.extraClass : ""));
    section.id = config.id;

    var heading = make("div", "devotional-section-heading");
    heading.appendChild(make("span", "devotional-section-number", String(sectionCounter).padStart(2, "0")));
    heading.appendChild(make("h3", "", config.title));
    section.appendChild(heading);

    var prose = make("div", "devotional-prose");
    window.TSWCContent.renderText(prose, config.value);
    section.appendChild(prose);
    target.appendChild(section);

    return { id: config.id, title: config.title };
  }

  function addButton(group, label, action, ariaLabel) {
    var button = make("button", "devotional-tool-button", label);
    button.type = "button";
    if (ariaLabel) button.setAttribute("aria-label", ariaLabel);
    button.addEventListener("click", action);
    group.appendChild(button);
    return button;
  }

  function copyText(value, button, successLabel) {
    var original = button.textContent;
    function success() {
      button.textContent = successLabel || "Copied";
      window.setTimeout(function () { button.textContent = original; }, 1800);
    }
    function fallback() {
      var field = document.createElement("textarea");
      field.value = value;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      try {
        if (document.execCommand("copy")) success();
        else button.textContent = "Copy unavailable";
      } catch (error) {
        button.textContent = "Copy unavailable";
      }
      field.remove();
      window.setTimeout(function () { button.textContent = original; }, 1800);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(success).catch(fallback);
    } else {
      fallback();
    }
  }

  function buildSidebar(sectionItems, minutes) {
    var sidebar = make("aside", "devotional-sidebar");
    sidebar.setAttribute("aria-label", "Devotional reading tools");

    var progressCard = make("section", "devotional-side-card");
    progressCard.appendChild(make("p", "devotional-side-kicker", "Your reading"));
    var progressCopy = make("p", "devotional-progress-copy");
    progressCopy.appendChild(make("span", "", minutes + " min read"));
    var percent = make("strong", "", "0%");
    progressCopy.appendChild(percent);
    progressCard.appendChild(progressCopy);
    var track = make("div", "devotional-progress-track");
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", "Devotional reading progress");
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", "0");
    var fill = make("span", "");
    track.appendChild(fill);
    progressCard.appendChild(track);
    sidebar.appendChild(progressCard);

    var tocCard = make("section", "devotional-side-card devotional-toc-card");
    tocCard.appendChild(make("p", "devotional-side-kicker", "In this devotional"));
    var toc = make("nav", "devotional-toc");
    toc.setAttribute("aria-label", "Jump to a devotional section");
    sectionItems.forEach(function (item, index) {
      var link = make("a", "", "");
      link.href = "#" + item.id;
      link.appendChild(make("span", "", String(index + 1).padStart(2, "0")));
      link.appendChild(document.createTextNode(item.title));
      toc.appendChild(link);
    });
    tocCard.appendChild(toc);
    sidebar.appendChild(tocCard);

    var quote = make("blockquote", "devotional-side-quote");
    quote.appendChild(make("p", "", "“Be still, and know that I am God.”"));
    quote.appendChild(make("span", "", "Psalm 46:10"));
    sidebar.appendChild(quote);

    var archive = make("section", "devotional-side-card devotional-archive-card");
    archive.appendChild(make("p", "devotional-side-kicker", "Keep growing"));
    archive.appendChild(make("h3", "", "Continue your journey."));
    archive.appendChild(make("p", "", "Return to the devotional library and spend time with more of God's Word."));
    var archiveLink = make("a", "content-button content-button-secondary", "Browse the archive");
    archiveLink.href = "devotional-archive.html";
    archive.appendChild(archiveLink);
    sidebar.appendChild(archive);

    return { element: sidebar, percent: percent, fill: fill, track: track, toc: toc };
  }

  function setupReadingProgress(sidebar) {
    function update() {
      progressFrame = false;
      var rect = article.getBoundingClientRect();
      var total = article.offsetHeight - window.innerHeight;
      var travelled = Math.max(0, -rect.top);
      var value = total <= 0 ? 100 : Math.max(0, Math.min(100, Math.round((travelled / total) * 100)));
      sidebar.percent.textContent = value + "%";
      sidebar.fill.style.width = value + "%";
      sidebar.track.setAttribute("aria-valuenow", String(value));
    }

    function requestUpdate() {
      if (progressFrame) return;
      progressFrame = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    requestUpdate();

    if ("IntersectionObserver" in window) {
      var links = sidebar.toc.querySelectorAll("a");
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (link) {
            link.classList.toggle("is-active", link.getAttribute("href") === "#" + entry.target.id);
          });
        });
      }, { rootMargin: "-18% 0px -68% 0px", threshold: 0 });
      links.forEach(function (link) {
        var target = document.getElementById(link.getAttribute("href").slice(1));
        if (target) observer.observe(target);
      });
    }
  }

  function show(data) {
    article.replaceChildren();
    sectionCounter = 0;

    var dateText = window.TSWCContent.dateLabel(data.Publish_Date);
    var minutes = readingMinutes(data);
    if (heroDate) heroDate.textContent = dateText || "A daily moment with God";

    var progress = make("div", "devotional-reading-progress");
    progress.setAttribute("aria-hidden", "true");
    progress.appendChild(make("span", ""));
    article.appendChild(progress);

    var heading = make("header", "devotional-article-heading");
    heading.appendChild(make("p", "devotional-article-kicker", "Today's devotional"));
    heading.appendChild(make("h2", "", data.Title || "A moment in the Word"));
    var byline = make("p", "devotional-article-byline");
    if (dateText) byline.appendChild(make("span", "", dateText));
    byline.appendChild(make("span", "", minutes + " minute read"));
    if (data.Author) byline.appendChild(make("span", "", "By " + data.Author));
    heading.appendChild(byline);
    if (data.Bible_Reference) heading.appendChild(make("div", "devotional-reference-chip", data.Bible_Reference));
    article.appendChild(heading);

    var toolbar = make("div", "devotional-toolbar");
    var fontGroup = make("div", "devotional-toolbar-group");
    fontGroup.appendChild(make("span", "devotional-toolbar-label", "Text size"));
    var fontSize = 1.04;
    var decrease = addButton(fontGroup, "A−", function () {
      fontSize = Math.max(0.94, +(fontSize - 0.05).toFixed(2));
      article.style.setProperty("--devotional-reading-size", fontSize + "rem");
      decrease.disabled = fontSize <= 0.94;
      increase.disabled = fontSize >= 1.29;
    }, "Decrease devotional text size");
    var increase = addButton(fontGroup, "A+", function () {
      fontSize = Math.min(1.29, +(fontSize + 0.05).toFixed(2));
      article.style.setProperty("--devotional-reading-size", fontSize + "rem");
      decrease.disabled = fontSize <= 0.94;
      increase.disabled = fontSize >= 1.29;
    }, "Increase devotional text size");
    decrease.disabled = false;
    toolbar.appendChild(fontGroup);

    var actionGroup = make("div", "devotional-toolbar-group");
    actionGroup.appendChild(make("span", "devotional-toolbar-label", "Tools"));
    var scriptureButton = addButton(actionGroup, "Copy scripture", function () {
      copyText((data.Bible_Reference ? data.Bible_Reference + "\n\n" : "") + (data.Bible_Text || ""), scriptureButton, "Scripture copied");
    });
    var shareButton = addButton(actionGroup, "Share", function () {
      var shareUrl = window.TSWCContent.shareUrl((data.Title || "Daily devotional") + " — " + (data.Bible_Reference || ""), window.location.href);
      window.open(shareUrl, "_blank", "noopener,noreferrer");
    });
    var printButton = addButton(actionGroup, "Print", function () { window.print(); });
    toolbar.appendChild(actionGroup);
    article.appendChild(toolbar);

    var layout = make("div", "devotional-layout");
    var reading = make("div", "devotional-reading-column");

    var imageUrl = window.TSWCContent.safeLink(data.Featured_Image);
    if (imageUrl) {
      var image = document.createElement("img");
      image.className = "devotional-featured-image";
      image.src = imageUrl;
      image.alt = data.Title ? "Featured image for " + data.Title : "Daily devotional";
      image.loading = "lazy";
      image.decoding = "async";
      reading.appendChild(image);
    }

    var sectionItems = [];
    if (String(data.Bible_Text || "").trim()) {
      var scripture = make("section", "devotional-scripture-card");
      scripture.id = "devotional-scripture";
      scripture.appendChild(make("p", "devotional-scripture-label", "Read and receive"));
      scripture.appendChild(make("blockquote", "devotional-scripture-text", data.Bible_Text));
      if (data.Bible_Reference) scripture.appendChild(make("cite", "devotional-scripture-reference", data.Bible_Reference));
      reading.appendChild(scripture);
      sectionItems.push({ id: "devotional-scripture", title: "Scripture" });
    }

    [
      { id: "devotional-introduction", title: "Begin here", value: data.Introduction },
      { id: "devotional-reflection", title: "Today's reflection", value: data.Main_Content },
      { id: "devotional-key-lesson", title: "A truth to carry", value: data.Key_Lesson, extraClass: "devotional-key-lesson" },
      { id: "devotional-questions", title: "Take a moment", value: data.Reflection_Questions },
      { id: "devotional-prayer", title: "A prayer to pray", value: data.Prayer_Point, extraClass: "devotional-prayer-card" }
    ].forEach(function (item) {
      var added = addSection(reading, item);
      if (added) sectionItems.push(added);
    });

    var sidebar = buildSidebar(sectionItems, minutes);
    layout.appendChild(reading);
    layout.appendChild(sidebar.element);
    article.appendChild(layout);

    var bottom = make("div", "devotional-bottom-actions");
    var archiveLink = make("a", "devotional-bottom-link", "More devotionals  ↗");
    archiveLink.href = "devotional-archive.html";
    bottom.appendChild(archiveLink);

    var copyLink = make("button", "devotional-bottom-link", "Copy page link");
    copyLink.type = "button";
    copyLink.addEventListener("click", function () {
      copyText(window.location.href, copyLink, "Link copied");
    });
    bottom.appendChild(copyLink);
    article.appendChild(bottom);

    article.hidden = false;
    status.hidden = true;
    setupReadingProgress(sidebar);
  }

  window.TSWC_API.getSettings().then(function (settings) {
    if (!settings.devotionalsEnabled) return null;
    return queryId
      ? window.TSWC_API.get("getDevotionalById", { id: queryId })
      : window.TSWC_API.get("getTodayDevotional");
  }).then(function (data) {
    if (!data) {
      status.textContent = queryId
        ? "That devotional is not available. It may not have been published yet."
        : "Today's devotional is not available yet. You can explore previous devotionals in the archive.";
      status.hidden = false;
      return;
    }
    show(data);
  }).catch(function (error) {
    status.textContent = error.message || "We could not load the devotional. Please try again later.";
    status.classList.add("content-error");
    status.hidden = false;
    console.error("Devotional could not be loaded:", error);
  });
})();
