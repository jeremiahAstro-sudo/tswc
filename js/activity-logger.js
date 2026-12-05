(function () {
  "use strict";

  if (!window.TSWC_API_URL) return;

  var visitorKey = "tswc-analytics-visitor-v1";
  var sessionKey = "tswc-analytics-session-v1";
  var sessionStartKey = "tswc-analytics-session-start-v1";
  var lastActivityKey = "tswc-analytics-last-activity-v1";
  var sessionTimeoutMs = 30 * 60 * 1000;
  var pageStartedAt = Date.now();
  var queue = [];
  var sending = false;
  var warnedAboutFailure = false;
  var pageExitTracked = false;

  function readStorage(storageName, key) {
    try {
      return window[storageName].getItem(key) || "";
    } catch (error) {
      return "";
    }
  }

  function writeStorage(storageName, key, value) {
    try {
      window[storageName].setItem(key, value);
    } catch (error) {
      // Analytics remains optional when browser storage is unavailable.
    }
  }

  function randomId() {
    var bytes = new Uint8Array(16);

    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (var index = 0; index < bytes.length; index += 1) {
        bytes[index] = Math.floor(Math.random() * 256);
      }
    }

    return Array.prototype.map.call(bytes, function (byte) {
      return byte.toString(16).padStart(2, "0");
    }).join("");
  }

  function getVisitorId() {
    var id = readStorage("localStorage", visitorKey);

    if (!/^[a-f0-9]{32}$/.test(id)) {
      id = randomId();
      writeStorage("localStorage", visitorKey, id);
    }

    return id;
  }

  function getSession() {
    var now = Date.now();
    var id = readStorage("sessionStorage", sessionKey);
    var start = readStorage("sessionStorage", sessionStartKey);
    var lastActivity = Number(
      readStorage("sessionStorage", lastActivityKey)
    );
    var expired = !lastActivity || now - lastActivity > sessionTimeoutMs;
    var isNew = !/^[a-f0-9]{32}$/.test(id) || !start || expired;

    if (isNew) {
      id = randomId();
      start = new Date(now).toISOString();
      writeStorage("sessionStorage", sessionKey, id);
      writeStorage("sessionStorage", sessionStartKey, start);
    }

    writeStorage("sessionStorage", lastActivityKey, String(now));
    return { id: id, start: start, isNew: isNew };
  }

  var visitorId = getVisitorId();
  var session = getSession();
  var pageUrl = window.location.pathname || "/";
  var userAgent = navigator.userAgent || "";
  var browser = detectBrowser(userAgent);
  var operatingSystem = detectOperatingSystem(userAgent);
  var campaignSource = getCampaignSource();
  var deviceType = getDeviceType(userAgent);
  var referrer = getReferrerOrigin(document.referrer);
  var screenSize = window.screen
    ? window.screen.width + "x" + window.screen.height
    : "";
  var language = /^[a-zA-Z0-9-]{1,20}$/.test(navigator.language || "")
    ? navigator.language
    : "";

  function getCampaignSource() {
    var params = new URLSearchParams(window.location.search);
    var values = [
      ["source", params.get("utm_source")],
      ["medium", params.get("utm_medium")],
      ["campaign", params.get("utm_campaign")],
      ["content", params.get("utm_content")]
    ].filter(function (entry) {
      return Boolean(entry[1]);
    }).map(function (entry) {
      return entry[0] + "=" + entry[1].slice(0, 60);
    });

    return values.join("; ").slice(0, 300);
  }

  function getReferrerOrigin(value) {
    try {
      return value ? new URL(value).origin : "";
    } catch (error) {
      return "";
    }
  }

  function getDeviceType(agent) {
    if (/ipad|tablet|playbook|silk/i.test(agent)) return "Tablet";
    if (/android/i.test(agent) && !/mobile/i.test(agent)) return "Tablet";
    if (/mobile|iphone|ipod|android/i.test(agent) ||
        (window.screen && window.screen.width <= 767)) {
      return "Mobile";
    }
    return "Desktop";
  }

  function detectBrowser(agent) {
    if (/edg\//i.test(agent)) return "Edge";
    if (/opr\//i.test(agent)) return "Opera";
    if (/firefox\//i.test(agent)) return "Firefox";
    if (/chrome\//i.test(agent) && !/chromium/i.test(agent)) return "Chrome";
    if (/safari\//i.test(agent) && !/chrome\//i.test(agent)) return "Safari";
    return "Other";
  }

  function detectOperatingSystem(agent) {
    if (/windows/i.test(agent)) return "Windows";
    if (/android/i.test(agent)) return "Android";
    if (/iphone|ipad|ipod/i.test(agent)) return "iOS";
    if (/macintosh|mac os/i.test(agent)) return "macOS";
    if (/linux/i.test(agent)) return "Linux";
    return "Other";
  }

  function track(activityType, activityDetails, timeOnPage) {
    if (typeof activityType !== "string") return;

    var now = Date.now();
    var lastActivity = Number(
      readStorage("sessionStorage", lastActivityKey)
    );

    if (activityType !== "page_exit" && lastActivity &&
        now - lastActivity > sessionTimeoutMs) {
      session.id = randomId();
      session.start = new Date(now).toISOString();
      writeStorage("sessionStorage", sessionKey, session.id);
      writeStorage("sessionStorage", sessionStartKey, session.start);
      queue.push(createEvent("website_visit", "", 0, now));
    }

    if (activityType !== "page_exit") {
      writeStorage("sessionStorage", lastActivityKey, String(now));
    }
    queue.push(createEvent(activityType, activityDetails, timeOnPage, now));

    if (queue.length > 100) queue.shift();
    if (queue.length >= 10) flush();
  }

  function createEvent(activityType, activityDetails, timeOnPage, now) {
    var elapsed = typeof timeOnPage === "number"
      ? timeOnPage
      : Math.floor((now - pageStartedAt) / 1000);

    return {
      eventId: randomId(),
      activityType: activityType,
      activityDetails: String(activityDetails || "").slice(0, 300),
      pageName: String(document.title || "Website page").slice(0, 150),
      pageUrl: pageUrl,
      referrer: referrer,
      deviceType: deviceType,
      browser: browser,
      operatingSystem: operatingSystem,
      screenSize: screenSize,
      language: language,
      sessionId: session.id,
      sessionStart: session.start,
      timeOnPage: Math.min(86400, Math.max(0, elapsed)),
      campaignSource: campaignSource
    };
  }

  function flush() {
    if (sending || !queue.length) return;
    sending = true;

    var batch = queue.splice(0, 20);
    var body = JSON.stringify({
      action: "logWebsiteActivity",
      visitorId: visitorId,
      sessionId: session.id,
      events: batch
    });
    var blob = new Blob([body], {
      type: "text/plain;charset=UTF-8"
    });

    if (navigator.sendBeacon && navigator.sendBeacon(window.TSWC_API_URL, blob)) {
      sending = false;
      if (queue.length) window.setTimeout(flush, 0);
      return;
    }

    fetch(window.TSWC_API_URL, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: body,
      keepalive: true
    }).then(function (response) {
      if (!response.ok) {
        throw new Error("The activity service returned HTTP " + response.status + ".");
      }
      return response.json();
    }).then(function (result) {
      if (!result || result.success !== true) {
        throw new Error(
          result && result.message
            ? result.message
            : "The activity service returned an invalid response."
        );
      }
      sending = false;
      if (queue.length) window.setTimeout(flush, 0);
    }).catch(function (error) {
      queue = batch.concat(queue).slice(-100);
      sending = false;
      if (!warnedAboutFailure) {
        console.warn("Website activity logging is temporarily unavailable.", error);
        warnedAboutFailure = true;
      }
    });
  }

  function clickedElement(target) {
    return target && target.closest
      ? target.closest("a, button, [role='button'], [data-plan-visit]")
      : null;
  }

  function trackClick(event) {
    var element = clickedElement(event.target);
    if (!element) return;

    var customType = element.getAttribute("data-activity-type");
    if (customType) {
      track(
        customType,
        element.getAttribute("data-activity-details") || ""
      );
      return;
    }
    if (element.closest("#tswc-announcement-root")) return;

    var label = (
      element.getAttribute("aria-label") ||
      element.getAttribute("title") ||
      element.textContent ||
      ""
    ).replace(/\s+/g, " ").trim().slice(0, 100);
    var normalizedLabel = label.toLowerCase();
    var href = element.getAttribute("href") || "";

    if (/^mailto:|^tel:/i.test(href) ||
        /^(contact us|email us|call us)/i.test(normalizedLabel)) {
      track("contact_click", label);
      return;
    }

    if (normalizedLabel.indexOf("watch live") !== -1 ||
        /youtube\.com\/.*streams/i.test(href)) {
      track("watch_live_click", label || "Watch live");
      return;
    }

    if (normalizedLabel.indexOf("plan your visit") !== -1 ||
        normalizedLabel.indexOf("plan a visit") !== -1 ||
        element.hasAttribute("data-plan-visit")) {
      track("plan_visit_click", label || "Plan Your Visit");
      return;
    }

    if (element.tagName === "A" && href) {
      try {
        var targetUrl = new URL(element.href, window.location.href);
        if (targetUrl.origin === window.location.origin &&
            targetUrl.pathname !== window.location.pathname) {
          track("page_navigation", targetUrl.pathname);
          return;
        }
      } catch (error) {
        // Ignore invalid destinations.
      }
    }

    if (/\b(donate|give|register|join|contact|service|sermon|devotional)\b/i.test(label)) {
      track("important_button_click", label);
    }
  }

  window.TSWC_ACTIVITY = {
    track: track
  };

  document.addEventListener("click", trackClick);

  if (session.isNew) track("website_visit", "");
  track("page_view", "");

  window.setInterval(flush, 15000);
  window.addEventListener("pagehide", function () {
    if (pageExitTracked) return;
    pageExitTracked = true;
    track("page_exit", "", Math.floor((Date.now() - pageStartedAt) / 1000));
    flush();
  });
})();
