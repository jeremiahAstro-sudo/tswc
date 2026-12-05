(function () {
  "use strict";

  var panel = document.getElementById("dailyVerseContent");
  if (!panel || !window.TSWC_API) return;

  var status = document.getElementById("dailyVerseStatus");
  var reference = document.getElementById("dailyVerseReference");
  var verse = document.getElementById("dailyVerseText");
  var message = document.getElementById("dailyVerseMessage");
  var reflection = document.getElementById("dailyVerseReflection");
  var prayer = document.getElementById("dailyVersePrayer");
  var date = document.getElementById("dailyVerseDate");
  var actions = document.getElementById("dailyVerseActions");
  var reflectionPanel = document.getElementById("dailyVerseReflectionPanel");

  var currentVerse = null;

  var scriptureCard = panel.closest(".daily-verse-layout") &&
    panel.closest(".daily-verse-layout").querySelector(":scope > div:first-child");
  var desktopPointer = window.matchMedia &&
    window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 761px) and (prefers-reduced-motion: no-preference)");

  if (scriptureCard && desktopPointer && desktopPointer.matches) {
    scriptureCard.addEventListener("pointermove", function (event) {
      var bounds = scriptureCard.getBoundingClientRect();
      scriptureCard.style.setProperty("--verse-pointer-x", (event.clientX - bounds.left) + "px");
      scriptureCard.style.setProperty("--verse-pointer-y", (event.clientY - bounds.top) + "px");
    });
    scriptureCard.addEventListener("pointerleave", function () {
      scriptureCard.style.removeProperty("--verse-pointer-x");
      scriptureCard.style.removeProperty("--verse-pointer-y");
    });
  }


  function showState(text, isError) {
    status.textContent = text;
    status.hidden = false;
    status.classList.toggle("content-error", Boolean(isError));
  }

  window.TSWC_API.getSettings().then(function (settings) {
    if (!settings.dailyVerseEnabled) {
      showState("Today's verse is not available right now.");
      return null;
    }
    return window.TSWC_API.get("getDailyVerse");
  }).then(function (data) {
    if (!data) {
      showState("A new verse for today will be available soon.");
      return;
    }
    currentVerse = data;
    if (window.TSWC_ACTIVITY) {
      window.TSWC_ACTIVITY.track(
        "verse_of_day_view",
        data.Verse_ID || data.Bible_Reference || ""
      );
    }
    status.hidden = true;
    date.textContent = window.TSWCContent.dateLabel(data.Publish_Date);
    reference.textContent = data.Bible_Reference || "";
    verse.textContent = data.Verse_Text || "";
    message.textContent = data.Short_Message || "";
    window.TSWCContent.renderText(reflection, data.Reflection);
    window.TSWCContent.renderText(prayer, data.Prayer_Point);
    reflectionPanel.hidden = false;
    panel.hidden = false;
    actions.hidden = false;
  }).catch(function (error) {
    showState(error.message || "We could not load today's verse. Please try again later.", true);
    console.error("Daily verse could not be loaded:", error);
  });

  document.getElementById("dailyVerseCopy").addEventListener("click", function () {
    if (!currentVerse) return;
    var text = [currentVerse.Bible_Reference, currentVerse.Verse_Text].filter(Boolean).join("\n");
    var button = this;
    function showCopied() {
      button.textContent = "Copied";
      window.setTimeout(function () { button.textContent = "Copy verse"; }, 1800);
    }
    function fallbackCopy() {
      var field;
      try {
        field = document.createElement("textarea");
        field.value = text;
        field.setAttribute("readonly", "");
        field.style.position = "fixed";
        field.style.opacity = "0";
        document.body.appendChild(field);
        field.select();
        return document.execCommand("copy");
      } catch (error) {
        console.error("Clipboard fallback failed:", error);
        return false;
      } finally {
        if (field && field.parentNode) field.remove();
      }
    }
    function showCopyError(error) {
      showState("Copy is unavailable in this browser. You can select the verse text instead.", true);
      console.error("Daily verse could not be copied:", error);
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) {
      if (fallbackCopy()) showCopied();
      else showCopyError(new Error("Clipboard access is unavailable."));
      return;
    }
    navigator.clipboard.writeText(text).then(showCopied).catch(function (error) {
      if (fallbackCopy()) showCopied();
      else showCopyError(error);
    });
  });

  document.getElementById("dailyVerseShare").addEventListener("click", function () {
    if (!currentVerse) return;
    var text = [currentVerse.Bible_Reference, currentVerse.Verse_Text, currentVerse.Short_Message]
      .filter(Boolean).join("\n\n");
    window.open(window.TSWCContent.shareUrl(text), "_blank", "noopener,noreferrer");
  });
})();
