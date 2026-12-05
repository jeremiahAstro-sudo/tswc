(function () {
  "use strict";

  var status = document.getElementById("homeDevotionalStatus");
  var preview = document.getElementById("homeDevotionalPreview");
  if (!status || !preview || !window.TSWC_API) return;

  window.TSWC_API.getSettings().then(function (settings) {
    if (!settings.devotionalsEnabled) return null;
    return window.TSWC_API.get("getTodayDevotional");
  }).then(function (data) {
    if (!data) {
      status.textContent = "Today's devotional will be available here when it is published.";
      return;
    }
    if (window.TSWC_ACTIVITY) {
      window.TSWC_ACTIVITY.track(
        "devotional_view",
        data.Devotional_ID || data.Title || "Homepage devotional preview"
      );
    }
    document.getElementById("homeDevotionalTitle").textContent = data.Title || "";
    document.getElementById("homeDevotionalDate").textContent =
      [window.TSWCContent.dateLabel(data.Publish_Date), data.Author].filter(Boolean).join(" · ");
    var excerpt = data.Introduction || data.Main_Content || "";
    if (excerpt.length > 360) excerpt = excerpt.slice(0, 357).trimEnd() + "…";
    window.TSWCContent.renderText(document.getElementById("homeDevotionalExcerpt"), excerpt);
    preview.hidden = false;
    status.hidden = true;
  }).catch(function (error) {
    status.textContent = error.message || "Today's devotional could not be loaded.";
    status.classList.add("content-error");
    console.error("Homepage devotional could not be loaded:", error);
  });
})();
