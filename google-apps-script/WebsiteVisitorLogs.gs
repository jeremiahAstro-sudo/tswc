var WEBSITE_VISITOR_LOG_SHEET = "Website_Visitor_Logs";
var WEBSITE_VISITOR_LOG_HEADERS = [
  "Log_ID",
  "Session_ID",
  "Visitor_ID",
  "Visit_Date",
  "Visit_Time",
  "Timestamp",
  "Page_Name",
  "Page_URL",
  "Referrer",
  "Activity_Type",
  "Activity_Details",
  "Device_Type",
  "Browser",
  "Operating_System",
  "Screen_Size",
  "Language",
  "Session_Start",
  "Session_End",
  "Time_On_Page",
  "Campaign_Source"
];

var WEBSITE_ACTIVITY_TYPES = [
  "website_visit",
  "page_view",
  "page_navigation",
  "devotional_view",
  "verse_of_day_view",
  "announcement_open",
  "announcement_action",
  "announcement_dismiss",
  "announcement_read",
  "watch_live_click",
  "plan_visit_click",
  "plan_visit_submitted",
  "contact_click",
  "important_button_click",
  "page_exit"
];

function ensureWebsiteVisitorLogsSheet_(formatExisting) {
  var spreadsheet = contentSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(WEBSITE_VISITOR_LOG_SHEET);
  var created = false;

  if (!sheet) {
    sheet = spreadsheet.insertSheet(WEBSITE_VISITOR_LOG_SHEET);
    sheet.getRange(1, 1, 1, WEBSITE_VISITOR_LOG_HEADERS.length)
      .setValues([WEBSITE_VISITOR_LOG_HEADERS]);
    created = true;
  } else if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, WEBSITE_VISITOR_LOG_HEADERS.length)
      .setValues([WEBSITE_VISITOR_LOG_HEADERS]);
    created = true;
  } else {
    contentAssertHeaders_(sheet, WEBSITE_VISITOR_LOG_HEADERS);
  }

  sheet.setFrozenRows(1);

  var properties = PropertiesService.getScriptProperties();
  var formattedSheetId = properties.getProperty(
    "TSWC_WEBSITE_LOG_FORMATTED_SHEET_ID"
  );

  if (created || formatExisting ||
      formattedSheetId !== String(sheet.getSheetId())) {
    formatWebsiteVisitorLogsSheet_(sheet);
    properties.setProperty(
      "TSWC_WEBSITE_LOG_FORMATTED_SHEET_ID",
      String(sheet.getSheetId())
    );
  }

  return sheet;
}

function formatWebsiteVisitorLogsSheet_(sheet) {
  var widths = [
    220, 190, 190, 110, 105, 175, 190, 240, 230, 170,
    300, 110, 120, 150, 125, 110, 175, 175, 120, 300
  ];

  sheet.getRange(1, 1, 1, WEBSITE_VISITOR_LOG_HEADERS.length)
    .setBackground("#0b1830")
    .setFontColor("#ffffff")
    .setFontWeight("bold")
    .setWrap(true)
    .setVerticalAlignment("middle");
  sheet.setRowHeight(1, 38);
  widths.forEach(function (width, index) {
    sheet.setColumnWidth(index + 1, width);
  });

  var rows = Math.max(sheet.getMaxRows() - 1, 1);
  sheet.getRange(2, 4, rows, 1).setNumberFormat("yyyy-mm-dd");
  sheet.getRange(2, 5, rows, 1).setNumberFormat("hh:mm:ss");
  sheet.getRange(2, 6, rows, 1).setNumberFormat("yyyy-mm-dd hh:mm:ss");
  sheet.getRange(2, 17, rows, 2).setNumberFormat("yyyy-mm-dd hh:mm:ss");
  sheet.getRange(2, 19, rows, 1).setNumberFormat("0");
}

function recordWebsiteActivity_(payload) {
  if (typeof payload !== "object" || payload === null ||
      !Array.isArray(payload.events) || payload.events.length < 1 ||
      payload.events.length > 20) {
    throw new Error("The activity batch must contain between 1 and 20 events.");
  }
  if (JSON.stringify(payload).length > 50000) {
    throw new Error("The activity batch is too large.");
  }

  var visitorId = validateWebsiteActivityId_(payload.visitorId, "visitor ID");
  var sessionId = validateWebsiteActivityId_(payload.sessionId, "session ID");
  var normalized = [];
  var requestIds = Object.create(null);

  payload.events.forEach(function (event) {
    var cleanEvent = validateWebsiteActivityEvent_(event);
    if (requestIds[cleanEvent.logId]) return;
    requestIds[cleanEvent.logId] = true;
    normalized.push({
      logId: cleanEvent.logId,
      sessionId: cleanEvent.sessionId,
      visitorId: visitorId,
      event: cleanEvent
    });
  });

  var cache = CacheService.getScriptCache();
  var cacheKeys = normalized.map(function (item) {
    return websiteActivityCacheKey_(item.logId);
  });
  var cached = cacheKeys.length ? cache.getAll(cacheKeys) : {};
  var pending = normalized.filter(function (item) {
    return !cached[websiteActivityCacheKey_(item.logId)];
  });

  if (!pending.length) return 0;

  var sheet = ensureWebsiteVisitorLogsSheet_(false);
  var now = new Date();
  var rows = pending.map(function (item) {
    var event = item.event;
    var sessionStart = new Date(event.sessionStart);
    var secondsOnPage = event.timeOnPage;

    return [
      item.logId,
      item.sessionId,
      item.visitorId,
      now,
      now,
      now,
      event.pageName,
      event.pageUrl,
      event.referrer,
      event.activityType,
      event.activityDetails,
      event.deviceType,
      event.browser,
      event.operatingSystem,
      event.screenSize,
      event.language,
      sessionStart,
      now,
      secondsOnPage,
      event.campaignSource
    ];
  });

  sheet.getRange(
    sheet.getLastRow() + 1,
    1,
    rows.length,
    WEBSITE_VISITOR_LOG_HEADERS.length
  ).setValues(rows);

  var keysToCache = {};
  pending.forEach(function (item) {
    keysToCache[websiteActivityCacheKey_(item.logId)] = "1";
  });
  cache.putAll(keysToCache, 21600);

  return rows.length;
}

function validateWebsiteActivityEvent_(event) {
  if (typeof event !== "object" || event === null || Array.isArray(event)) {
    throw new Error("Each activity event must be an object.");
  }

  var logId = validateWebsiteActivityId_(event.eventId, "event ID");
  var activityType = websiteActivityString_(
    event.activityType,
    50,
    "activity type",
    true
  );
  if (WEBSITE_ACTIVITY_TYPES.indexOf(activityType) === -1) {
    throw new Error("The activity type is not supported.");
  }

  var deviceType = websiteActivityString_(
    event.deviceType,
    20,
    "device type",
    true
  );
  if (["Desktop", "Tablet", "Mobile"].indexOf(deviceType) === -1) {
    throw new Error("The device type is not supported.");
  }

  var pageUrl = websiteActivityString_(event.pageUrl, 500, "page URL", true);
  if (pageUrl.charAt(0) !== "/" || pageUrl.indexOf("//") === 0 ||
      pageUrl.indexOf("?") >= 0 || pageUrl.indexOf("#") >= 0 ||
      pageUrl.indexOf("\\") >= 0) {
    throw new Error("The page URL must be a local path without query data.");
  }

  var referrer = websiteActivityString_(
    event.referrer,
    300,
    "referrer",
    false
  );
  if (referrer && !/^https?:\/\/[^/?#]+$/i.test(referrer)) {
    throw new Error("The referrer must contain only an HTTP or HTTPS origin.");
  }

  var screenSize = websiteActivityString_(
    event.screenSize,
    20,
    "screen size",
    false
  );
  if (screenSize && !/^\d{1,5}x\d{1,5}$/.test(screenSize)) {
    throw new Error("The screen size is invalid.");
  }

  var language = websiteActivityString_(
    event.language,
    20,
    "language",
    false
  );
  if (language && !/^[a-zA-Z0-9-]+$/.test(language)) {
    throw new Error("The browser language is invalid.");
  }

  var sessionStart = websiteActivityString_(
    event.sessionStart,
    40,
    "session start",
    true
  );
  if (!/^\d{4}-\d{2}-\d{2}T/.test(sessionStart) ||
      isNaN(new Date(sessionStart).getTime())) {
    throw new Error("The session start timestamp is invalid.");
  }

  var timeOnPage = event.timeOnPage;
  if (typeof timeOnPage !== "number" || !isFinite(timeOnPage) ||
      timeOnPage < 0 || timeOnPage > 86400) {
    throw new Error("The time on page must be between 0 and 86400 seconds.");
  }

  return {
    logId: logId,
    activityType: activityType,
    activityDetails: websiteActivityString_(
      event.activityDetails,
      300,
      "activity details",
      false
    ),
    pageName: websiteActivityString_(event.pageName, 150, "page name", true),
    pageUrl: pageUrl,
    referrer: referrer,
    deviceType: deviceType,
    browser: websiteActivityString_(event.browser, 80, "browser", false),
    operatingSystem: websiteActivityString_(
      event.operatingSystem,
      80,
      "operating system",
      false
    ),
    screenSize: screenSize,
    language: language,
    sessionId: validateWebsiteActivityId_(event.sessionId, "session ID"),
    sessionStart: sessionStart,
    timeOnPage: Math.round(timeOnPage),
    campaignSource: websiteActivityString_(
      event.campaignSource,
      300,
      "campaign source",
      false
    )
  };
}

function validateWebsiteActivityId_(value, label) {
  if (typeof value !== "string" || !/^[a-f0-9]{32}$/.test(value)) {
    throw new Error("The " + label + " is invalid.");
  }
  return value;
}

function websiteActivityString_(value, maxLength, label, required) {
  if (value === undefined || value === null) {
    if (required) throw new Error("The " + label + " is required.");
    return "";
  }
  if (typeof value !== "string") {
    throw new Error("The " + label + " must be text.");
  }

  var text = value.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  if (required && !text) throw new Error("The " + label + " is required.");
  return text.slice(0, maxLength);
}

function websiteActivityCacheKey_(eventId) {
  return "tswc:website-activity:" + eventId;
}
