(function () {
  "use strict";

  if (!window.TSWC_API || !window.TSWCContent) return;

  var readKey = "tswc-read-announcements-v1";
  var toastKey = "tswc-seen-urgent-announcements-v1";
  var activeAnnouncements = [];
  var opener;

  function readIds(key) {
    try {
      var value = JSON.parse(window.localStorage.getItem(key) || "[]");
      return Array.isArray(value) ? value.filter(function (id) { return typeof id === "string"; }) : [];
    } catch (error) {
      return [];
    }
  }

  function saveIds(key, ids) {
    try {
      window.localStorage.setItem(key, JSON.stringify(ids.slice(-300)));
      return true;
    } catch (error) {
      return false;
    }
  }

  function addDevotionalLinks() {
    [document.querySelector(".desktop-nav"), document.querySelector(".mobile-nav")].forEach(function (nav) {
      if (!nav || nav.querySelector('[data-content-nav="devotional"]')) return;
      var link = document.createElement("a");
      link.href = "devotional.html";
      link.setAttribute("data-content-nav", "devotional");
      var label = document.createElement("span");
      label.textContent = "Devotional";
      link.appendChild(label);
      if (nav.classList.contains("desktop-nav")) {
        link.className = "nav-link";
        nav.appendChild(link);
      } else {
        var divider = nav.querySelector(".mobile-nav-divider");
        if (divider) nav.insertBefore(link, divider);
        else nav.appendChild(link);
      }
    });
  }

  function makePanel() {
    var root = document.createElement("div");
    root.id = "tswc-announcement-root";
    var button = document.createElement("button");
    button.type = "button";
    button.className = "announcement-trigger";
    button.setAttribute("aria-label", "Church updates");
    button.setAttribute("aria-expanded", "false");
    button.setAttribute("aria-controls", "announcementPanel");
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>';
    var badge = document.createElement("span");
    badge.className = "announcement-badge";
    badge.hidden = true;
    badge.setAttribute("aria-live", "polite");
    button.appendChild(badge);

    var panel = document.createElement("section");
    panel.id = "announcementPanel";
    panel.className = "announcement-panel";
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "false");
    panel.setAttribute("aria-labelledby", "announcementTitle");
    var heading = document.createElement("header");
    heading.className = "announcement-panel-header";
    var titleWrap = document.createElement("div");
    titleWrap.appendChild(window.TSWCContent.element("p", "content-eyebrow", "The Still Waters Church"));
    titleWrap.appendChild(window.TSWCContent.element("h2", "", "Church Updates"));
    var count = window.TSWCContent.element("p", "announcement-count", "");
    count.id = "announcementCount";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "announcement-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close church updates");
    heading.append(titleWrap, close);
    heading.querySelector("h2").id = "announcementTitle";
    panel.append(heading, count);
    var list = document.createElement("div");
    list.className = "announcement-list";
    list.id = "announcementList";
    list.setAttribute("aria-live", "polite");
    list.appendChild(window.TSWCContent.element("p", "announcement-empty", "Loading church updates…"));
    panel.appendChild(list);
    root.append(button, panel);
    document.body.appendChild(root);

    return { root: root, button: button, badge: badge, panel: panel, close: close, list: list, count: count };
  }

  function renderAnnouncements(items, elements) {
    elements.list.replaceChildren();
    if (!items.length) {
      elements.list.appendChild(window.TSWCContent.element("p", "announcement-empty", "There are no current church updates."));
      return;
    }
    items.forEach(function (item) {
      var article = window.TSWCContent.element("article",
        "announcement-card" + (item.Priority === "Urgent" || item.Category === "Urgent" ? " is-urgent" : "") +
        (item.Pinned ? " is-pinned" : ""));
      var meta = window.TSWCContent.element("div", "announcement-meta");
      meta.appendChild(window.TSWCContent.element("span", "announcement-category", item.Category || "General Notice"));
      if (item.Pinned) meta.appendChild(window.TSWCContent.element("span", "announcement-pinned", "Pinned"));
      article.appendChild(meta);
      article.appendChild(window.TSWCContent.element("h3", "", item.Title || ""));
      var description = window.TSWCContent.element("div", "announcement-description");
      window.TSWCContent.renderText(description, item.Description);
      article.appendChild(description);
      article.appendChild(window.TSWCContent.element("p", "announcement-dates",
        item.Start_Date === item.End_Date
          ? window.TSWCContent.dateLabel(item.Start_Date)
          : window.TSWCContent.dateLabel(item.Start_Date) + " – " + window.TSWCContent.dateLabel(item.End_Date)));

      var href = window.TSWCContent.safeLink(item.Button_URL);
      if (href && item.Button_Text) {
        var link = window.TSWCContent.element("a", "content-button content-button-secondary", item.Button_Text);
        link.href = href;
        if (new URL(href).origin !== window.location.origin) {
          link.target = "_blank";
          link.rel = "noopener noreferrer";
        }
        article.appendChild(link);
      }
      elements.list.appendChild(article);
    });
  }

  function init() {
    addDevotionalLinks();
    var elements = makePanel();
    var read = readIds(readKey);

    function updateBadge() {
      var unread = activeAnnouncements.filter(function (item) {
        return read.indexOf(item.Announcement_ID) === -1;
      }).length;
      elements.badge.textContent = unread > 99 ? "99+" : String(unread);
      elements.badge.hidden = unread === 0;
      elements.button.setAttribute("aria-label", unread
        ? "Church updates, " + unread + " unread"
        : "Church updates");
      elements.count.textContent = unread
        ? unread + " new announcement" + (unread === 1 ? "" : "s")
        : activeAnnouncements.length + " current announcement" + (activeAnnouncements.length === 1 ? "" : "s");
    }

    function openPanel() {
      opener = elements.button;
      elements.panel.hidden = false;
      elements.button.setAttribute("aria-expanded", "true");
      markAnnouncementsRead();
      updateBadge();
      elements.close.focus();
    }

    function markAnnouncementsRead() {
      read = activeAnnouncements.map(function (item) { return item.Announcement_ID; });
      saveIds(readKey, read);
      saveIds(toastKey, activeAnnouncements.filter(function (item) {
        return item.Priority === "Urgent" || item.Category === "Urgent";
      }).map(function (item) { return item.Announcement_ID; }));
    }

    function closePanel(restoreFocus) {
      elements.panel.hidden = true;
      elements.button.setAttribute("aria-expanded", "false");
      if (restoreFocus && opener) opener.focus();
    }

    elements.button.addEventListener("click", function () {
      if (elements.panel.hidden) openPanel();
      else closePanel(false);
    });
    elements.close.addEventListener("click", function () { closePanel(true); });
    document.addEventListener("click", function (event) {
      if (!elements.panel.hidden && !elements.root.contains(event.target)) closePanel(false);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !elements.panel.hidden) closePanel(true);
    });

    window.TSWC_API.getSettings().then(function (settings) {
      if (!settings.announcementsEnabled) return [];
      return window.TSWC_API.get("getAnnouncements");
    }).then(function (items) {
      activeAnnouncements = items || [];
      var activeIds = activeAnnouncements.map(function (item) { return item.Announcement_ID; });
      read = read.filter(function (id) { return activeIds.indexOf(id) !== -1; });
      saveIds(readKey, read);
      renderAnnouncements(activeAnnouncements, elements);
      if (!elements.panel.hidden) markAnnouncementsRead();
      updateBadge();
      if (elements.panel.hidden) showUrgentToast(activeAnnouncements);
    }).catch(function (error) {
      elements.list.replaceChildren(window.TSWCContent.element("p", "announcement-empty content-error",
        "Church updates could not be loaded. Please try again later."));
      console.error("Church announcements could not be loaded:", error);
    });
  }

  function showUrgentToast(items) {
    var seen = readIds(toastKey);
    var urgent = items.filter(function (item) {
      return (item.Priority === "Urgent" || item.Category === "Urgent") &&
        seen.indexOf(item.Announcement_ID) === -1;
    })[0];
    if (!urgent) return;

    seen.push(urgent.Announcement_ID);
    if (!saveIds(toastKey, seen)) return;
    var toast = document.createElement("div");
    toast.className = "announcement-toast";
    toast.setAttribute("role", "status");
    var text = window.TSWCContent.element("p", "", urgent.Title);
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss urgent update");
    close.textContent = "×";
    toast.append(text, close);
    document.body.appendChild(toast);
    close.addEventListener("click", function () { toast.remove(); });
    window.setTimeout(function () { toast.remove(); }, 8000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
