
(function () {
  "use strict";

  if (!window.TSWC_API || !window.TSWCContent) return;

  var readKey = "tswc-read-announcements-v1";
  var toastKey = "tswc-seen-urgent-announcements-v1";
  var pollIntervalMs = 120000;

  var activeAnnouncements = [];
  var read = [];
  var reportedDuplicateIds = Object.create(null);
  var elements = null;
  var opener = null;

  function readIds(key) {
    try {
      var value = JSON.parse(window.localStorage.getItem(key) || "[]");

      return Array.isArray(value)
        ? value.filter(function (id) {
            return typeof id === "string";
          })
        : [];
    } catch (error) {
      return [];
    }
  }

  function saveIds(key, ids) {
    try {
      window.localStorage.setItem(
        key,
        JSON.stringify(ids.slice(-300))
      );
      return true;
    } catch (error) {
      return false;
    }
  }

  function isUrgent(item) {
    return String(item.Priority || "").toLowerCase() === "urgent" ||
      String(item.Category || "").toLowerCase() === "urgent";
  }

  function isRead(item) {
    return read.indexOf(String(item.Announcement_ID)) !== -1;
  }

  function uniqueAnnouncements(items) {
    var seenIds = Object.create(null);

    return items.filter(function (item) {
      if (!item || !item.Announcement_ID) return false;

      var id = String(item.Announcement_ID);

      if (seenIds[id]) {
        if (!reportedDuplicateIds[id]) {
          console.warn(
            "Duplicate church announcement ID returned by the content API:",
            id
          );
          reportedDuplicateIds[id] = true;
        }

        return false;
      }

      seenIds[id] = true;
      return true;
    });
  }

  function addDevotionalLinks() {
    [
      document.querySelector(".desktop-nav"),
      document.querySelector(".mobile-nav")
    ].forEach(function (nav) {
      if (!nav || nav.querySelector('[data-content-nav="devotional"]')) {
        return;
      }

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

        if (divider) {
          nav.insertBefore(link, divider);
        } else {
          nav.appendChild(link);
        }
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

    button.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
      'stroke-linejoin="round">' +
      '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>' +
      '<path d="M10 21h4"/></svg>';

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

    titleWrap.appendChild(
      window.TSWCContent.element(
        "p",
        "content-eyebrow",
        "The Still Waters Church"
      )
    );

    titleWrap.appendChild(
      window.TSWCContent.element("h2", "", "Church Updates")
    );

    titleWrap.querySelector("h2").id = "announcementTitle";

    var close = document.createElement("button");
    close.type = "button";
    close.className = "announcement-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close church updates");

    heading.append(titleWrap, close);

    var count = window.TSWCContent.element(
      "div",
      "announcement-count",
      ""
    );

    count.id = "announcementCount";

    var list = document.createElement("div");
    list.className = "announcement-list";
    list.id = "announcementList";
    list.setAttribute("aria-live", "polite");

    list.appendChild(
      window.TSWCContent.element(
        "p",
        "announcement-empty",
        "Loading church updates..."
      )
    );

    panel.append(heading, count, list);
    root.append(button, panel);

    document.body.appendChild(root);

    return {
      root: root,
      button: button,
      badge: badge,
      panel: panel,
      close: close,
      list: list,
      count: count
    };
  }

  function updateBadge() {
    var unread = activeAnnouncements.filter(function (item) {
      return !isRead(item);
    }).length;

    elements.badge.textContent =
      unread > 99 ? "99+" : String(unread);

    elements.badge.hidden = unread === 0;

    elements.button.classList.toggle(
      "has-unread",
      unread > 0
    );

    elements.button.setAttribute(
      "aria-label",
      unread
        ? "Church updates, " + unread + " unread"
        : "Church updates"
    );

    elements.count.replaceChildren();

    var message = document.createElement("span");

    message.textContent = unread
      ? "You have " + unread + " new update" +
        (unread === 1 ? "" : "s")
      : activeAnnouncements.length
        ? "You're all caught up"
        : "Your latest church announcements";

    elements.count.appendChild(message);

    if (unread > 0) {
      var markAll = document.createElement("button");

      markAll.type = "button";
      markAll.className = "announcement-mark-all";
      markAll.textContent = "Mark all as read";

      markAll.addEventListener("click", markAllAsRead);

      elements.count.appendChild(markAll);
    }
  }

  function markOneAsRead(id) {
    id = String(id);

    if (read.indexOf(id) !== -1) return;

    read.push(id);
    saveIds(readKey, read);

    renderAnnouncements();
    updateBadge();
  }

  function markAllAsRead() {
    read = activeAnnouncements.map(function (item) {
      return String(item.Announcement_ID);
    });

    saveIds(readKey, read);

    // Also prevent already acknowledged urgent announcements
    // from appearing again as urgent pop-up alerts.
    var seen = readIds(toastKey);

    activeAnnouncements.filter(isUrgent).forEach(function (item) {
      var id = String(item.Announcement_ID);

      if (seen.indexOf(id) === -1) {
        seen.push(id);
      }
    });

    saveIds(toastKey, seen);

    renderAnnouncements();
    updateBadge();
  }

  function renderAnnouncements() {
    elements.list.replaceChildren();

    if (!activeAnnouncements.length) {
      elements.list.appendChild(
        window.TSWCContent.element(
          "p",
          "announcement-empty",
          "There are no current church updates. Please check back soon."
        )
      );

      return;
    }

    activeAnnouncements.forEach(function (item) {
      var id = String(item.Announcement_ID);
      var itemRead = isRead(item);
      var urgent = isUrgent(item);

      var classes = "announcement-card";

      classes += itemRead ? " is-read" : " is-unread";

      if (urgent) classes += " is-urgent";
      if (item.Pinned) classes += " is-pinned";

      var article = window.TSWCContent.element(
        "article",
        classes
      );

      article.setAttribute("data-announcement-id", id);

      var meta = window.TSWCContent.element(
        "div",
        "announcement-meta"
      );

      meta.appendChild(
        window.TSWCContent.element(
          "span",
          "announcement-category",
          item.Category || "General Notice"
        )
      );

      if (item.Pinned) {
        meta.appendChild(
          window.TSWCContent.element(
            "span",
            "announcement-pinned",
            "Pinned"
          )
        );
      }

      meta.appendChild(
        window.TSWCContent.element(
          "span",
          "announcement-read-status",
          itemRead ? "READ" : "NEW"
        )
      );

      article.appendChild(meta);

      var title = window.TSWCContent.element(
        "h3",
        "announcement-title",
        item.Title || "Church Announcement"
      );

      article.appendChild(title);

      var description = window.TSWCContent.element(
        "div",
        "announcement-description"
      );

      window.TSWCContent.renderText(
        description,
        item.Description
      );

      article.appendChild(description);

      var dates = window.TSWCContent.element(
        "p",
        "announcement-dates",
        item.Start_Date === item.End_Date
          ? window.TSWCContent.dateLabel(item.Start_Date)
          : window.TSWCContent.dateLabel(item.Start_Date) +
            " – " +
            window.TSWCContent.dateLabel(item.End_Date)
      );

      article.appendChild(dates);

      var actions = window.TSWCContent.element(
        "div",
        "announcement-actions"
      );

      var href = window.TSWCContent.safeLink(item.Button_URL);

      if (href && item.Button_Text) {
        var link = window.TSWCContent.element(
          "a",
          "content-button content-button-secondary",
          item.Button_Text
        );

        link.href = href;

        try {
          if (new URL(href, window.location.href).origin !==
              window.location.origin) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
          }
        } catch (error) {
          // Leave the validated link as supplied.
        }

        actions.appendChild(link);
      }

      var readButton = document.createElement("button");

      readButton.type = "button";
      readButton.className = "announcement-read-button";
      readButton.textContent = itemRead
        ? "Read"
        : "Mark as read";

      readButton.disabled = itemRead;

      readButton.addEventListener("click", function () {
        markOneAsRead(id);
      });

      actions.appendChild(readButton);
      article.appendChild(actions);

      elements.list.appendChild(article);
    });
  }

  function openPanel() {
    opener = elements.button;

    elements.panel.hidden = false;

    elements.button.setAttribute(
      "aria-expanded",
      "true"
    );

    elements.close.focus();
  }

  function closePanel(restoreFocus) {
    elements.panel.hidden = true;

    elements.button.setAttribute(
      "aria-expanded",
      "false"
    );

    if (restoreFocus && opener) {
      opener.focus();
    }
  }

  function showUrgentToast(items) {
    var seen = readIds(toastKey);

    var urgent = items.filter(function (item) {
      return isUrgent(item) &&
        seen.indexOf(String(item.Announcement_ID)) === -1;
    })[0];

    if (!urgent) return;

    seen.push(String(urgent.Announcement_ID));

    if (!saveIds(toastKey, seen)) return;

    var toast = document.createElement("div");

    toast.className = "announcement-toast";
    toast.setAttribute("role", "status");

    var text = window.TSWCContent.element(
      "p",
      "",
      urgent.Title || "Important church update"
    );

    var close = document.createElement("button");

    close.type = "button";
    close.setAttribute(
      "aria-label",
      "Dismiss urgent update"
    );

    close.textContent = "×";

    toast.append(text, close);
    document.body.appendChild(toast);

    close.addEventListener("click", function () {
      toast.remove();
    });

    window.setTimeout(function () {
      toast.remove();
    }, 8000);
  }

  function init() {
    addDevotionalLinks();

    elements = makePanel();
    read = readIds(readKey);

    elements.button.addEventListener("click", function () {
      if (elements.panel.hidden) {
        openPanel();
      } else {
        closePanel(false);
      }
    });

    elements.close.addEventListener("click", function () {
      closePanel(true);
    });

    document.addEventListener("click", function (event) {
      var eventPath = typeof event.composedPath === "function"
        ? event.composedPath()
        : [];

      if (
        !elements.panel.hidden &&
        eventPath.indexOf(elements.root) === -1 &&
        !elements.root.contains(event.target)
      ) {
        closePanel(false);
      }
    });

    document.addEventListener("keydown", function (event) {
      if (
        event.key === "Escape" &&
        !elements.panel.hidden
      ) {
        closePanel(true);
      }
    });

    var hasLoadedAnnouncements = false;

    function refreshAnnouncements() {
      return window.TSWC_API.getSettings()
        .then(function (settings) {
          if (!settings.announcementsEnabled) {
            return [];
          }

          return window.TSWC_API.get("getAnnouncements");
        })
        .then(function (items) {
          activeAnnouncements = Array.isArray(items)
            ? uniqueAnnouncements(items)
            : [];

          var activeIds = activeAnnouncements.map(function (item) {
            return String(item.Announcement_ID);
          });

          read = read.filter(function (id) {
            return activeIds.indexOf(id) !== -1;
          });

          saveIds(readKey, read);

          renderAnnouncements();
          updateBadge();
          hasLoadedAnnouncements = true;

          if (elements.panel.hidden) {
            showUrgentToast(activeAnnouncements);
          }
        })
        .catch(function (error) {
          if (!hasLoadedAnnouncements) {
            elements.list.replaceChildren(
              window.TSWCContent.element(
                "p",
                "announcement-empty content-error",
                "Church updates could not be loaded. Please try again later."
              )
            );
          }

          console.error(
            "Church announcements could not be loaded:",
            error
          );
        })
        .finally(function () {
          window.setTimeout(refreshAnnouncements, pollIntervalMs);
        });
    }

    refreshAnnouncements();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {
      once: true
    });
  } else {
    init();
  }
})();
