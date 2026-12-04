(function () {
  "use strict";

  var list = document.getElementById("devotionalArchiveList");
  if (!list || !window.TSWC_API) return;

  var search = document.getElementById("archiveSearch");
  var month = document.getElementById("archiveMonth");
  var year = document.getElementById("archiveYear");
  var status = document.getElementById("archiveStatus");
  var pagination = document.getElementById("archivePagination");
  var page = 1;
  var debounce;

  function load() {
    status.textContent = "Loading devotionals…";
    status.hidden = false;
    pagination.replaceChildren();
    window.TSWC_API.getSettings().then(function (settings) {
      if (!settings.devotionalsEnabled) return { items: [], total: 0, page: 1, totalPages: 0 };
      return window.TSWC_API.get("getDevotionalArchive", {
        page: page,
        q: search.value.trim(),
        month: month.value,
        year: year.value
      });
    }).then(function (result) {
      list.replaceChildren();
      if (!result.items.length) {
        status.textContent = "No devotionals match your search yet.";
        return;
      }
      status.hidden = true;
      result.items.forEach(function (item) {
        var article = window.TSWCContent.element("article", "archive-card");
        var dateText = window.TSWCContent.dateLabel(item.Publish_Date);
        article.appendChild(window.TSWCContent.element("p", "content-eyebrow", dateText));
        article.appendChild(window.TSWCContent.element("h2", "", item.Title));
        if (item.Bible_Reference) article.appendChild(window.TSWCContent.element("p", "archive-reference", item.Bible_Reference));
        var excerpt = window.TSWCContent.element("div", "devotional-prose archive-excerpt");
        window.TSWCContent.renderText(excerpt, item.excerpt || "");
        article.appendChild(excerpt);
        var link = window.TSWCContent.element("a", "content-text-link", "Read devotional");
        link.href = "devotional.html?id=" + encodeURIComponent(item.Devotional_ID);
        article.appendChild(link);
        var share = window.TSWCContent.element("a", "content-text-link", "Share");
        var devotionalUrl = new URL("devotional.html?id=" + encodeURIComponent(item.Devotional_ID), window.location.href).href;
        share.href = window.TSWCContent.shareUrl(item.Title + " — " + item.Bible_Reference, devotionalUrl);
        share.target = "_blank";
        share.rel = "noopener noreferrer";
        article.appendChild(share);
        list.appendChild(article);
      });
      if (result.totalPages > 1) {
        var previous = window.TSWCContent.element("button", "content-button content-button-secondary", "Previous");
        previous.type = "button";
        previous.disabled = result.page <= 1;
        previous.addEventListener("click", function () { page -= 1; load(); });
        var next = window.TSWCContent.element("button", "content-button content-button-secondary", "Next");
        next.type = "button";
        next.disabled = result.page >= result.totalPages;
        next.addEventListener("click", function () { page += 1; load(); });
        pagination.append(previous, window.TSWCContent.element("span", "archive-page-count",
          "Page " + result.page + " of " + result.totalPages), next);
      }
    }).catch(function (error) {
      status.textContent = error.message || "We could not load the archive. Please try again later.";
      status.classList.add("content-error");
      console.error("Devotional archive could not be loaded:", error);
    });
  }

  function scheduleLoad() {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(function () { page = 1; load(); }, 250);
  }
  [search, month, year].forEach(function (control) {
    control.addEventListener("input", scheduleLoad);
    control.addEventListener("change", scheduleLoad);
  });
  load();
})();
