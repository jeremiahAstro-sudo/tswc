(function () {
  "use strict";

  var page = document.querySelector("[data-devotional-page]");
  if (!page || !window.TSWC_API) return;

  var status = document.getElementById("devotionalStatus");
  var content = document.getElementById("devotionalArticle");
  var queryId = new URLSearchParams(window.location.search).get("id");

  function paragraph(target, title, value) {
    if (!String(value || "").trim()) return;
    var section = window.TSWCContent.element("section", "devotional-section");
    section.appendChild(window.TSWCContent.element("h2", "", title));
    var text = window.TSWCContent.element("div", "devotional-prose");
    window.TSWCContent.renderText(text, value);
    section.appendChild(text);
    target.appendChild(section);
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
        : "Today's devotional is not available yet. You can read previous devotionals in the archive.";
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
