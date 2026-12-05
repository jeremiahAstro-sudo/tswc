(function () {
  "use strict";

  var page = document.querySelector("[data-devotional-page]");
  if (!page || !window.TSWC_API || !window.TSWCContent) return;

  var status = document.getElementById("devotionalStatus");
  var article = document.getElementById("devotionalArticle");
  var heroDate = document.getElementById("devotionalHeroDate");
  var queryId = new URLSearchParams(window.location.search).get("id");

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

  function appendArticleText(target, value) {
    if (!String(value || "").trim()) return;
    var block = make("div", "devotional-article-copy");
    window.TSWCContent.renderText(block, value);
    target.appendChild(block);
  }

  function show(data) {
    article.replaceChildren();

    var dateText = window.TSWCContent.dateLabel(data.Publish_Date);
    var minutes = readingMinutes(data);
    if (heroDate) heroDate.textContent = dateText || "A daily moment with God";

    var heading = make("header", "devotional-article-heading");
    heading.appendChild(make("p", "devotional-article-kicker", "Today's devotional"));
    heading.appendChild(make("h2", "", data.Title || "A moment in the Word"));

    var byline = make("p", "devotional-article-byline");
    if (dateText) byline.appendChild(make("span", "", dateText));
    byline.appendChild(make("span", "", minutes + " minute read"));
    if (data.Author) byline.appendChild(make("span", "", "By " + data.Author));
    heading.appendChild(byline);

    if (data.Bible_Reference) {
      heading.appendChild(make("p", "devotional-article-reference", data.Bible_Reference));
    }
    article.appendChild(heading);

    var toolbar = make("div", "devotional-toolbar");
    var fontGroup = make("div", "devotional-toolbar-group");
    fontGroup.appendChild(make("span", "devotional-toolbar-label", "Reading size"));
    var fontSize = 1.04;
    var decrease = addButton(fontGroup, "A−", function () {
      fontSize = Math.max(.94, +(fontSize - .05).toFixed(2));
      article.style.setProperty("--devotional-reading-size", fontSize + "rem");
      decrease.disabled = fontSize <= .94;
      increase.disabled = fontSize >= 1.29;
    }, "Decrease text size");
    var increase = addButton(fontGroup, "A+", function () {
      fontSize = Math.min(1.29, +(fontSize + .05).toFixed(2));
      article.style.setProperty("--devotional-reading-size", fontSize + "rem");
      decrease.disabled = fontSize <= .94;
      increase.disabled = fontSize >= 1.29;
    }, "Increase text size");
    toolbar.appendChild(fontGroup);

    var actions = make("div", "devotional-toolbar-group");
    var scriptureButton = addButton(actions, "Copy scripture", function () {
      copyText((data.Bible_Reference ? data.Bible_Reference + "\n\n" : "") + (data.Bible_Text || ""), scriptureButton, "Copied");
    });
    addButton(actions, "Share", function () {
      var url = window.TSWCContent.shareUrl(
        (data.Title || "Daily devotional") + " — " + (data.Bible_Reference || ""),
        window.location.href
      );
      window.open(url, "_blank", "noopener,noreferrer");
    });
    addButton(actions, "Print", function () { window.print(); });
    toolbar.appendChild(actions);
    article.appendChild(toolbar);

    var reading = make("div", "devotional-article-reading");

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

    if (String(data.Bible_Text || "").trim()) {
      var scripture = make("blockquote", "devotional-scripture");
      window.TSWCContent.renderText(scripture, data.Bible_Text);
      if (data.Bible_Reference) scripture.appendChild(make("cite", "", data.Bible_Reference));
      reading.appendChild(scripture);
    }

    appendArticleText(reading, data.Introduction);
    appendArticleText(reading, data.Main_Content);
    appendArticleText(reading, data.Key_Lesson);
    appendArticleText(reading, data.Reflection_Questions);
    appendArticleText(reading, data.Prayer_Point);

    article.appendChild(reading);

    var footer = make("div", "devotional-article-footer");
    var archiveLink = make("a", "devotional-bottom-link", "More devotionals");
    archiveLink.href = "devotional-archive.html";
    footer.appendChild(archiveLink);
    var copyLink = make("button", "devotional-bottom-link", "Copy article link");
    copyLink.type = "button";
    copyLink.addEventListener("click", function () {
      copyText(window.location.href, copyLink, "Link copied");
    });
    footer.appendChild(copyLink);
    article.appendChild(footer);

    article.hidden = false;
    status.hidden = true;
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
