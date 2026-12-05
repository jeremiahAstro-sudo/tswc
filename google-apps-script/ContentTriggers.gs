function checkScheduledContent() {
  var today = contentToday_();
  var verses = contentRecords_("Daily_Verses").filter(function (item) {
    return item.Publish_Date === today &&
      ["published", "scheduled"].indexOf(String(item.Status).toLowerCase()) >= 0;
  });
  var devotionals = contentRecords_("Devotionals").filter(function (item) {
    return item.Publish_Date === today &&
      ["published", "scheduled"].indexOf(String(item.Status).toLowerCase()) >= 0;
  });
  var expired = contentRecords_("Announcements").filter(function (item) {
    return item.End_Date && item.End_Date < today &&
      ["published", "scheduled"].indexOf(String(item.Status).toLowerCase()) >= 0;
  }).length;
  var report = {
    checkedAt: Utilities.formatDate(new Date(), contentTimezone_(), "yyyy-MM-dd HH:mm:ss"),
    dailyVerseCount: verses.length,
    devotionalCount: devotionals.length,
    expiredAnnouncementCount: expired,
    validation: validateContentSheets()
  };
  if (verses.length === 0) console.warn("No eligible daily verse is scheduled for " + today + ".");
  if (devotionals.length === 0) console.warn("No eligible devotional is scheduled for " + today + ".");
  if (expired) console.log(expired + " expired announcement(s) are automatically excluded from public results.");
  return report;
}

function archiveExpiredAnnouncements() {
  var today = contentToday_();
  var expired = contentRecords_("Announcements").filter(function (item) {
    return item.End_Date && item.End_Date < today &&
      ["published", "scheduled"].indexOf(String(item.Status).toLowerCase()) >= 0;
  }).length;
  var result = { date: today, expiredAnnouncementCount: expired, changedRows: 0 };
  Logger.log(JSON.stringify(result));
  return result;
}

function systemHealthCheck() {
  var spreadsheet = contentSpreadsheet_();
  var required = Object.keys(TSWC_CONTENT_SHEETS).concat([
    "Settings",
    WEBSITE_VISITOR_LOG_SHEET
  ]);
  var missing = required.filter(function (name) {
    return !spreadsheet.getSheetByName(name);
  });
  var report = {
    spreadsheetName: spreadsheet.getName(),
    spreadsheetTimezone: spreadsheet.getSpreadsheetTimeZone(),
    missingSheets: missing,
    scriptTimezone: Session.getScriptTimeZone()
  };
  Logger.log(JSON.stringify(report));
  return report;
}

function installContentTriggers() {
  var handlerNames = ["checkScheduledContent", "archiveExpiredAnnouncements", "onContentSpreadsheetEdit"];
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (handlerNames.indexOf(trigger.getHandlerFunction()) >= 0) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  ScriptApp.newTrigger("checkScheduledContent").timeBased().everyDays(1).atHour(1).create();
  ScriptApp.newTrigger("archiveExpiredAnnouncements").timeBased().everyDays(1).atHour(2).create();
  ScriptApp.newTrigger("onContentSpreadsheetEdit").forSpreadsheet(contentSpreadsheet_()).onEdit().create();
  return "Daily content checks and spreadsheet cache invalidation triggers installed.";
}

function onContentSpreadsheetEdit(event) {
  if (!event || !event.range) return;
  var name = event.range.getSheet().getName();
  if (name === "Daily_Verses" || name === "Devotionals" ||
      name === "Announcements" || name === "Settings") {
    clearContentCache();
  }
}
