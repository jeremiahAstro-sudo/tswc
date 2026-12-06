
(function () {
  "use strict";

  if (!window.TSWC_API || !window.TSWCContent) return;

  var readKey = "tswc-read-announcements-v1";
  var seenPriorityKey = "tswc-dismissed-priority-announcements-v2";
  var bellPositionKey = "tswc-notification-bell-top-v1";
  var pollIntervalMs = 120000;
  var priorityPreviewDurationMs = 120000;

  var activeAnnouncements = [];
  var read = [];
  var priorityQueue = [];
  var queuedPriorityIds = Object.create(null);
  var activePriorityId = "";
  var priorityPreviewTimer = null;
  var reportedDuplicateIds = Object.create(null);
  var elements = null;
  var opener = null;
  var timezone = "Africa/Lagos";

  function readIds(key) {
    var values = [];
    ["localStorage", "sessionStorage"].forEach(function (storageName, index) {
      try {
        var storage = window[storageName];
        var stored = storage.getItem(index ? "fallback:" + key : key);
        var parsed = JSON.parse(stored || "[]");
        if (Array.isArray(parsed)) values = values.concat(parsed);
      } catch (error) {
        // Continue with the other browser storage when one is unavailable.
      }
    });

    return values.filter(function (id, index) {
      return typeof id === "string" && values.indexOf(id) === index;
    });
  }

  function saveIds(key, ids) {
    var savedIds = key === seenPriorityKey ? ids : ids.slice(-300);
    var value = JSON.stringify(savedIds);

    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      try {
        window.sessionStorage.setItem("fallback:" + key, value);
        return true;
      } catch (storageError) {
        return false;
      }
    }
  }

  function isUrgent(item) {
    return String(item.Priority || "").toLowerCase() === "urgent" ||
      String(item.Category || "").toLowerCase() === "urgent";
  }

  function isHighPriority(item) {
    var priority = String(item.Priority || "").toLowerCase();
    return priority === "high" || priority === "urgent";
  }

  function isActive(item) {
    var status = String(item.Status || "").toLowerCase();

    if (status !== "published" && status !== "scheduled") return false;

    var today;

    try {
      today = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
    } catch (error) {
      today = new Date().toISOString().slice(0, 10);
    }

    return /^\d{4}-\d{2}-\d{2}$/.test(String(item.Start_Date || "")) &&
      /^\d{4}-\d{2}-\d{2}$/.test(String(item.End_Date || "")) &&
      item.Start_Date <= today &&
      item.End_Date >= today;
  }

  function trackActivity(type, details) {
    if (window.TSWC_ACTIVITY) {
      window.TSWC_ACTIVITY.track(type, details);
    }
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

    var preview = document.createElement("aside");
    preview.className = "announcement-preview";
    preview.hidden = true;
    preview.setAttribute("aria-live", "polite");

    var previewHeader = document.createElement("div");
    previewHeader.className = "announcement-preview-header";

    var priority = window.TSWCContent.element(
      "span",
      "announcement-preview-priority",
      ""
    );

    var previewClose = document.createElement("button");
    previewClose.type = "button";
    previewClose.className = "announcement-close";
    previewClose.textContent = "×";
    previewClose.setAttribute("aria-label", "Dismiss announcement preview");
    previewHeader.append(priority, previewClose);

    var previewTitle = window.TSWCContent.element(
      "h2",
      "announcement-preview-title",
      ""
    );

    var previewDescription = window.TSWCContent.element(
      "div",
      "announcement-preview-description"
    );

    var previewActions = window.TSWCContent.element(
      "div",
      "announcement-preview-actions"
    );

    preview.append(
      previewHeader,
      previewTitle,
      previewDescription,
      previewActions
    );
    root.append(button, panel);
    root.appendChild(preview);

    document.body.appendChild(root);

    return {
      root: root,
      button: button,
      badge: badge,
      panel: panel,
      close: close,
      list: list,
      count: count,
      preview: preview,
      previewPriority: priority,
      previewClose: previewClose,
      previewTitle: previewTitle,
      previewDescription: previewDescription,
      previewActions: previewActions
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

    var announcement = activeAnnouncements.filter(function (item) {
      return String(item.Announcement_ID) === id;
    })[0];
    if (announcement && isHighPriority(announcement)) {
      removeQueuedPriority(id);
      if (activePriorityId === id) {
        finishPriorityPreview(id, true);
      } else {
        saveHandledPriorityId(id);
      }
    }

    trackActivity("announcement_read", id);

    renderAnnouncements();
    updateBadge();
  }

  function markAllAsRead() {
    read = activeAnnouncements.map(function (item) {
      return String(item.Announcement_ID);
    });

    saveIds(readKey, read);

    activeAnnouncements.filter(isHighPriority).forEach(function (item) {
      var id = String(item.Announcement_ID);
      removeQueuedPriority(id);
      saveHandledPriorityId(id);
    });

    if (activePriorityId && isRead({ Announcement_ID: activePriorityId })) {
      finishPriorityPreview(activePriorityId, true);
    }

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
      var high = String(item.Priority || "").toLowerCase() === "high";

      var classes = "announcement-card";

      classes += itemRead ? " is-read" : " is-unread";

      if (urgent) classes += " is-urgent";
      else if (high) classes += " is-high";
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
    hidePriorityPreview();

    elements.button.setAttribute(
      "aria-expanded",
      "true"
    );

    trackActivity("announcement_open", "bell");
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

    showPriorityPreview();
  }

  function shortDescription(value) {
    var text = String(value || "").replace(/\s+/g, " ").trim();
    if (text.length <= 240) return text;

    var shortened = text.slice(0, 237);
    var lastSpace = shortened.lastIndexOf(" ");
    return (lastSpace > 160 ? shortened.slice(0, lastSpace) : shortened) + "…";
  }

  function saveHandledPriorityId(id) {
    var handled = readIds(seenPriorityKey);
    if (handled.indexOf(id) !== -1) return;

    handled.push(id);
    saveIds(seenPriorityKey, handled);
  }

  function removeQueuedPriority(id) {
    priorityQueue = priorityQueue.filter(function (queuedId) {
      return queuedId !== id;
    });
    delete queuedPriorityIds[id];
  }

  function enqueuePriorityAnnouncements() {
    var handled = readIds(seenPriorityKey);

    activeAnnouncements.forEach(function (item) {
      var id = String(item.Announcement_ID);
      if (!isHighPriority(item) || !isActive(item) ||
          handled.indexOf(id) !== -1 ||
          id === activePriorityId ||
          queuedPriorityIds[id]) {
        return;
      }

      priorityQueue.push(id);
      queuedPriorityIds[id] = true;
    });
  }

  function reconcilePriorityAnnouncements() {
    var eligible = Object.create(null);

    activeAnnouncements.forEach(function (item) {
      if (isHighPriority(item) && isActive(item)) {
        eligible[String(item.Announcement_ID)] = true;
      }
    });

    priorityQueue = priorityQueue.filter(function (id) {
      if (eligible[id]) return true;
      delete queuedPriorityIds[id];
      return false;
    });

    if (activePriorityId && !eligible[activePriorityId]) {
      finishPriorityPreview(activePriorityId, false);
    }

    enqueuePriorityAnnouncements();
    showPriorityPreview();
  }

  function finishPriorityPreview(id, markHandled) {
    if (id !== activePriorityId) return;

    if (priorityPreviewTimer !== null) {
      window.clearTimeout(priorityPreviewTimer);
      priorityPreviewTimer = null;
    }

    if (markHandled) saveHandledPriorityId(id);

    activePriorityId = "";
    elements.preview.hidden = true;
    elements.preview.removeAttribute("data-announcement-id");
    showPriorityPreview();
  }

  function hidePriorityPreview() {
    elements.preview.hidden = true;
  }

  function showPriorityPreview() {
    if (!elements || !elements.panel.hidden) return;

    if (activePriorityId) {
      elements.preview.hidden = false;
      return;
    }

    while (priorityQueue.length) {
      var id = priorityQueue.shift();
      delete queuedPriorityIds[id];

      var announcement = activeAnnouncements.filter(function (item) {
        return String(item.Announcement_ID) === id &&
          isHighPriority(item) &&
          isActive(item);
      })[0];

      if (!announcement ||
          readIds(seenPriorityKey).indexOf(id) !== -1) {
        continue;
      }

      activePriorityId = id;
      break;
    }

    if (!activePriorityId) return;

    var currentId = activePriorityId;
    var activeAnnouncement = activeAnnouncements.filter(function (item) {
      return String(item.Announcement_ID) === currentId;
    })[0];
    if (!activeAnnouncement) {
      activePriorityId = "";
      showPriorityPreview();
      return;
    }

    elements.preview.classList.toggle(
      "is-urgent",
      String(activeAnnouncement.Priority).toLowerCase() === "urgent"
    );
    elements.preview.classList.toggle(
      "is-high",
      String(activeAnnouncement.Priority).toLowerCase() === "high"
    );
    var urgentPriority =
      String(activeAnnouncement.Priority).toLowerCase() === "urgent";
    elements.preview.setAttribute("role", urgentPriority ? "alert" : "status");
    elements.preview.setAttribute(
      "aria-live",
      urgentPriority ? "assertive" : "polite"
    );
    elements.preview.setAttribute("data-announcement-id", currentId);
    elements.preview.setAttribute(
      "aria-label",
      (activeAnnouncement.Priority || "High") + " priority announcement"
    );
    elements.previewPriority.textContent =
      String(activeAnnouncement.Priority).toLowerCase() === "urgent"
        ? "Urgent"
        : "High priority";
    elements.previewTitle.textContent =
      activeAnnouncement.Title || "Important church update";
    window.TSWCContent.renderText(
      elements.previewDescription,
      shortDescription(activeAnnouncement.Description)
    );
    elements.previewActions.replaceChildren();

    var href = window.TSWCContent.safeLink(activeAnnouncement.Button_URL);

    if (href && activeAnnouncement.Button_Text) {
      var action = window.TSWCContent.element(
        "a",
        "content-button",
        activeAnnouncement.Button_Text
      );
      action.href = href;
      action.setAttribute("data-activity-type", "announcement_action");
      action.setAttribute("data-activity-details", currentId);

      try {
        if (new URL(href, window.location.href).origin !==
            window.location.origin) {
          action.target = "_blank";
          action.rel = "noopener noreferrer";
        }
      } catch (error) {
        // The link has already passed safeLink validation.
      }

      action.addEventListener("click", function () {
        finishPriorityPreview(currentId, true);
      });

      elements.previewActions.appendChild(action);
    }

    elements.preview.hidden = false;
    trackActivity("announcement_open", currentId);
    priorityPreviewTimer = window.setTimeout(function () {
      finishPriorityPreview(currentId, true);
    }, priorityPreviewDurationMs);
  }

  function closePriorityPreview() {
    var id = activePriorityId;
    if (!id) return;

    trackActivity("announcement_dismiss", id);
    finishPriorityPreview(id, true);
  }

  function isMobileBellMode() {
    if (window.matchMedia) {
      return window.matchMedia(
        "(max-width: 600px) and (pointer: coarse)"
      ).matches;
    }

    return window.innerWidth <= 600 &&
      (navigator.maxTouchPoints > 0 || "ontouchstart" in window);
  }

  function bellViewportHeight() {
    return window.innerHeight ||
      document.documentElement.clientHeight ||
      elements.button.getBoundingClientRect().bottom;
  }

  function bellTopBounds() {
    var buttonHeight = elements.button.getBoundingClientRect().height;
    var viewportHeight = bellViewportHeight();
    var maxTop = Math.max(8, viewportHeight - buttonHeight - 8);
    var navigation = document.querySelector(
      ".hero-nav, .content-site-header"
    );
    var navigationBottom = navigation
      ? Math.max(0, navigation.getBoundingClientRect().bottom)
      : 0;
    var mobileNavigation = document.querySelector(".mobile-nav.active");

    if (mobileNavigation) {
      navigationBottom = Math.max(
        navigationBottom,
        mobileNavigation.getBoundingClientRect().bottom
      );
    }

    var minTop = Math.max(80, navigationBottom + 12);
    minTop = Math.min(minTop, maxTop);

    return {
      min: minTop,
      max: maxTop
    };
  }

  function boundedBellTop(top) {
    var bounds = bellTopBounds();
    return Math.max(bounds.min, Math.min(bounds.max, top));
  }

  function setBellTop(top, persist) {
    var boundedTop = boundedBellTop(top);
    var buttonHeight = elements.button.getBoundingClientRect().height;
    elements.root.style.bottom =
      Math.max(0, bellViewportHeight() - buttonHeight - boundedTop) + "px";

    if (persist) {
      try {
        window.localStorage.setItem(bellPositionKey, String(boundedTop));
      } catch (error) {
        // Keep the position for this page even when storage is unavailable.
      }
    }

    return boundedTop;
  }

  function restoreBellPosition() {
    if (!isMobileBellMode()) {
      elements.root.style.removeProperty("bottom");
      return;
    }

    try {
      var storedTop = window.localStorage.getItem(bellPositionKey);
      var savedTop = Number(storedTop);
      if (storedTop !== null && storedTop.trim() && isFinite(savedTop)) {
        setBellTop(savedTop, false);
      }
    } catch (error) {
      // The default CSS position remains available without localStorage.
    }
  }

  function enableMobileBellDragging() {
    var gesture = null;
    var suppressNextClick = false;
    var movementThreshold = 8;

    elements.button.addEventListener("pointerdown", function (event) {
      if (!isMobileBellMode() || !event.isPrimary ||
          (event.pointerType === "mouse" && event.button !== 0)) {
        return;
      }

      gesture = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTop: elements.button.getBoundingClientRect().top,
        lastTop: elements.button.getBoundingClientRect().top,
        axis: null,
        recognized: false,
        movedVertically: false
      };

      if (elements.button.setPointerCapture) {
        elements.button.setPointerCapture(gesture.pointerId);
      }
    });

    elements.button.addEventListener("pointermove", function (event) {
      if (!gesture || event.pointerId !== gesture.pointerId) return;

      var deltaX = event.clientX - gesture.startX;
      var deltaY = event.clientY - gesture.startY;
      if (!gesture.recognized &&
          Math.max(Math.abs(deltaX), Math.abs(deltaY)) < movementThreshold) {
        return;
      }

      if (!gesture.recognized) {
        gesture.recognized = true;
        gesture.axis = Math.abs(deltaY) > Math.abs(deltaX)
          ? "vertical"
          : "horizontal";
        suppressNextClick = true;
        if (elements.button.setPointerCapture) {
          elements.button.setPointerCapture(gesture.pointerId);
        }
      }

      if (event.cancelable) event.preventDefault();

      if (gesture.axis === "vertical") {
        gesture.movedVertically = true;
        gesture.lastTop = setBellTop(gesture.startTop + deltaY, false);
      }
    });

    function finishGesture(event) {
      if (!gesture || (event && event.pointerId !== gesture.pointerId)) return;

      if (gesture.recognized && gesture.movedVertically) {
        setBellTop(gesture.lastTop, true);
      }

      if (gesture.recognized && elements.button.releasePointerCapture &&
          elements.button.hasPointerCapture &&
          elements.button.hasPointerCapture(gesture.pointerId)) {
        elements.button.releasePointerCapture(gesture.pointerId);
      }

      if (gesture.recognized) {
        window.setTimeout(function () {
          suppressNextClick = false;
        }, 0);
      }

      gesture = null;
    }

    elements.button.addEventListener("pointerup", finishGesture);
    elements.button.addEventListener("pointercancel", finishGesture);
    elements.button.addEventListener("lostpointercapture", finishGesture);
    elements.button.addEventListener("click", function (event) {
      if (!suppressNextClick) return;

      suppressNextClick = false;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);

    window.addEventListener("resize", restoreBellPosition);
    restoreBellPosition();
  }

  function init() {
    addDevotionalLinks();

    elements = makePanel();
    read = readIds(readKey);

    enableMobileBellDragging();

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

    elements.previewClose.addEventListener("click", closePriorityPreview);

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

          timezone = settings.timezone || timezone;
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
          reconcilePriorityAnnouncements();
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
