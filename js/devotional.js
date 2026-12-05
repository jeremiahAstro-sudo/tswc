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

  function countWords(value) {
    return String(value || "").trim().split(/\s+/).filter(Boolean).length;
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
    content.replaceChildren();
    var header = window.TSWCContent.element("header", "devotional-article-header");
    header.appendChild(window.TSWCContent.element("p", "content-eyebrow", "Daily Devotional"));
    header.appendChild(window.TSWCContent.element("h1", "", data.Title || ""));
    header.appendChild(window.TSWCContent.element("p", "devotional-byline",
      [window.TSWCContent.dateLabel(data.Publish_Date), data.Author].filter(Boolean).join(" · ")));
    header.appendChild(window.TSWCContent.element("p", "devotional-reference", data.Bible_Reference || ""));
    content.appendChild(header);

    var imageUrl = window.TSWCContent.safeLink(data.Featured_Image);
    if (imageUrl) {
      var image = document.createElement("img");
      image.className = "devotional-featured-image";
      image.src = imageUrl;
      image.alt = "";
      image.loading = "lazy";
      content.appendChild(image);
    }
    paragraph(content, "Bible passage", data.Bible_Text);
    paragraph(content, "Introduction", data.Introduction);
    paragraph(content, "Today's reflection", data.Main_Content);
    paragraph(content, "Key lesson", data.Key_Lesson);
    paragraph(content, "Reflection questions", data.Reflection_Questions);
    paragraph(content, "Prayer point", data.Prayer_Point);

    var share = window.TSWCContent.element("a", "content-button content-button-secondary", "Share on WhatsApp");
    share.href = window.TSWCContent.shareUrl(data.Title + " — " + data.Bible_Reference);
    share.target = "_blank";
    share.rel = "noopener noreferrer";
    content.appendChild(share);
    content.hidden = false;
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
