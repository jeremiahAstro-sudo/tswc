(function () {
  "use strict";

  var page = document.querySelector("[data-devotional-page]");
  if (!page || !window.TSWC_API || !window.TSWCContent) return;

  var status = document.getElementById("devotionalStatus");
  var article = document.getElementById("devotionalArticle");
  var queryId = new URLSearchParams(window.location.search).get("id");

  function make(tag, className, text) {
    return window.TSWCContent.element(tag, className, text);
  }

  function appendArticleText(target, value) {
    if (!String(value || "").trim()) return;
    var block = make("div", "devotional-article-copy");
    window.TSWCContent.renderText(block, value);
    target.appendChild(block);
  }

  function appendSection(target, title, value) {
    if (!String(value || "").trim()) return;
    var section = make("section", "devotional-article-section");
    section.appendChild(make("h3", "", title));
    appendArticleText(section, value);
    target.appendChild(section);
  }

  function shareText(data) {
    return [
      data.Title,
      [window.TSWCContent.dateLabel(data.Publish_Date), data.Author, data.Bible_Reference]
        .filter(Boolean).join(" · "),
      ["Bible passage", data.Bible_Text],
      ["Introduction", data.Introduction],
      ["Today's reflection", data.Main_Content],
      ["Key lesson", data.Key_Lesson],
      ["Reflection questions", data.Reflection_Questions],
      ["Prayer point", data.Prayer_Point]
    ].filter(function (part) {
      return Array.isArray(part) ? String(part[1] || "").trim() : String(part || "").trim();
    }).map(function (part) {
      return Array.isArray(part) ? part[0] + "\n" + part[1] : part;
    }).join("\n\n");
  }

  function show(data) {
    article.replaceChildren();
    if (window.TSWC_ACTIVITY) {
      window.TSWC_ACTIVITY.track(
        "devotional_view",
        data.Devotional_ID || data.Title || ""
      );
    }

    var header = make("header", "devotional-article-heading");
    header.appendChild(make("p", "devotional-article-kicker", "Daily Devotional"));
    header.appendChild(make("h2", "", data.Title || ""));
    var byline = make("p", "devotional-article-byline");
    [window.TSWCContent.dateLabel(data.Publish_Date), data.Author]
      .filter(Boolean)
      .forEach(function (value) {
        byline.appendChild(make("span", "", value));
      });
    if (byline.childNodes.length) header.appendChild(byline);
    if (data.Bible_Reference) {
      header.appendChild(make("p", "devotional-article-reference", data.Bible_Reference));
    }
    article.appendChild(header);

    var reading = make("div", "devotional-article-reading");
    if (String(data.Bible_Text || "").trim()) {
      var scripture = make("blockquote", "devotional-scripture");
      appendArticleText(scripture, data.Bible_Text);
      if (data.Bible_Reference) scripture.appendChild(make("cite", "", data.Bible_Reference));
      reading.appendChild(scripture);
    }
    appendSection(reading, "Introduction", data.Introduction);
    appendSection(reading, "Today's reflection", data.Main_Content);
    appendSection(reading, "Key lesson", data.Key_Lesson);
    appendSection(reading, "Reflection questions", data.Reflection_Questions);
    appendSection(reading, "Prayer point", data.Prayer_Point);

    var footer = make("footer", "devotional-article-footer");
    var archive = make("a", "devotional-bottom-link", "Explore the archive");
    archive.href = "devotional-archive.html";
    footer.appendChild(archive);
    var share = make("a", "devotional-bottom-link devotional-whatsapp-share");
    share.setAttribute("aria-label", "Share full devotional on WhatsApp");
    share.title = "Share full devotional on WhatsApp";
    var icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    icon.setAttribute("focusable", "false");
    var bubble = document.createElementNS("http://www.w3.org/2000/svg", "path");
    bubble.setAttribute("d", "M12 2.25a9.72 9.72 0 0 0-8.3 14.78L2.4 21.6l4.7-1.23A9.72 9.72 0 1 0 12 2.25Z");
    var phone = document.createElementNS("http://www.w3.org/2000/svg", "path");
    phone.setAttribute("d", "M8.25 7.65c-.2-.45-.42-.46-.61-.47h-.52c-.18 0-.47.07-.72.34s-.95.93-.95 2.27 1 2.64 1.14 2.82 1.93 3.09 4.77 4.2c2.35.92 2.83.74 3.34.69s1.64-.67 1.87-1.32.23-1.2.16-1.32-.26-.19-.55-.33-1.65-.82-1.9-.91-.45-.14-.64.14-.73.91-.89 1.09-.33.2-.61.07a7.63 7.63 0 0 1-2.24-1.38 8.4 8.4 0 0 1-1.55-1.93c-.16-.28-.02-.43.12-.57.13-.12.28-.33.42-.49.14-.17.19-.28.28-.47.1-.18.05-.35-.02-.49s-.64-1.55-.9-2.12Z");
    icon.append(bubble, phone);
    share.appendChild(icon);
    share.href = window.TSWCContent.shareUrl(shareText(data));
    share.target = "_blank";
    share.rel = "noopener noreferrer";
    footer.appendChild(share);
    reading.appendChild(footer);
    article.appendChild(reading);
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
