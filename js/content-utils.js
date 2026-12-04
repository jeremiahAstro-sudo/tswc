(function () {
  "use strict";

  function appendInlineFormatting(parent, text) {
    var expression = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
    var value = String(text || "");
    var cursor = 0;
    var match;

    while ((match = expression.exec(value))) {
      parent.appendChild(document.createTextNode(value.slice(cursor, match.index)));
      var formatted = document.createElement(match[0].slice(0, 2) === "**" ? "strong" : "em");
      formatted.textContent = match[0].slice(formatted.tagName === "STRONG" ? 2 : 1, formatted.tagName === "STRONG" ? -2 : -1);
      parent.appendChild(formatted);
      cursor = expression.lastIndex;
    }
    parent.appendChild(document.createTextNode(value.slice(cursor)));
  }

  function renderText(container, value) {
    container.replaceChildren();
    String(value || "").trim().split(/\n\s*\n/).forEach(function (paragraph) {
      if (!paragraph.trim()) return;
      var element = document.createElement("p");
      paragraph.split("\n").forEach(function (line, index) {
        if (index) element.appendChild(document.createElement("br"));
        appendInlineFormatting(element, line);
      });
      container.appendChild(element);
    });
  }

  function dateLabel(isoDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoDate || ""))) return "";
    var parts = isoDate.split("-").map(Number);
    var date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12));
    return new Intl.DateTimeFormat("en", {
      dateStyle: "long",
      timeZone: "UTC"
    }).format(date);
  }

  function shareUrl(text, pageUrl) {
    var url = new URL("https://wa.me/");
    url.searchParams.set("text", text + "\n" + (pageUrl || window.location.href));
    return url.toString();
  }

  function safeLink(value) {
    try {
      var url = new URL(value, window.location.href);
      return (url.protocol === "https:" || url.protocol === "http:") &&
        (url.origin === window.location.origin || /^https?:$/.test(url.protocol))
        ? url.href
        : "";
    } catch (error) {
      return "";
    }
  }

  function element(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  window.TSWCContent = {
    renderText: renderText,
    dateLabel: dateLabel,
    shareUrl: shareUrl,
    safeLink: safeLink,
    element: element
  };
})();
