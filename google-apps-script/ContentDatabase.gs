function contentSpreadsheet_() {
  var properties = PropertiesService.getScriptProperties();
  var spreadsheetId = properties.getProperty("TSWC_SPREADSHEET_ID") ||
    properties.getProperty("VISITOR_SPREADSHEET_ID");
  var spreadsheet = spreadsheetId
    ? SpreadsheetApp.openById(spreadsheetId)
    : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) {
    throw new Error("Configure TSWC_SPREADSHEET_ID or bind the Apps Script project to the central spreadsheet.");
  }
  return spreadsheet;
}

function initializeContentDatabase() {
  var spreadsheet = contentSpreadsheet_();

  Object.keys(TSWC_CONTENT_SHEETS).forEach(function (name) {
    var sheet = spreadsheet.getSheetByName(name);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(name);
      sheet.getRange(1, 1, 1, TSWC_CONTENT_SHEETS[name].length)
        .setValues([TSWC_CONTENT_SHEETS[name]]);
    } else if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, TSWC_CONTENT_SHEETS[name].length)
        .setValues([TSWC_CONTENT_SHEETS[name]]);
    } else {
      contentAssertHeaders_(sheet, TSWC_CONTENT_SHEETS[name]);
    }
    sheet.setFrozenRows(1);
  });

  var settings = spreadsheet.getSheetByName("Settings");
  if (!settings) {
    settings = spreadsheet.insertSheet("Settings");
    settings.getRange(1, 1, 1, 2).setValues([["Setting", "Value"]]);
  } else if (settings.getLastRow() === 0) {
    settings.getRange(1, 1, 1, 2).setValues([["Setting", "Value"]]);
  } else {
    contentAssertHeaders_(settings, ["Setting", "Value"]);
  }
  addMissingDefaultSettings_(settings);
  settings.setFrozenRows(1);
  ensureWebsiteVisitorLogsSheet_(true);
  clearContentCache();
  spreadsheet.setSpreadsheetTimeZone(contentTimezone_());

  return "Content sheets initialized in " + spreadsheet.getName() + ". Existing data was preserved.";
}

function contentAssertHeaders_(sheet, expected) {
  var actual = sheet.getRange(1, 1, 1, expected.length).getDisplayValues()[0];
  if (actual.join("\u001f") !== expected.join("\u001f")) {
    throw new Error("The existing " + sheet.getName() + " sheet has unexpected headers. No data was changed.");
  }
}

function addMissingDefaultSettings_(sheet) {
  var lastRow = sheet.getLastRow();
  var existing = lastRow > 1
    ? sheet.getRange(2, 1, lastRow - 1, 2).getDisplayValues()
    : [];
  var found = {};
  existing.forEach(function (row) {
    found[String(row[0]).trim()] = true;
  });
  var missing = [];
  Object.keys(TSWC_CONTENT_DEFAULT_SETTINGS).forEach(function (key) {
    if (!found[key]) missing.push([key, TSWC_CONTENT_DEFAULT_SETTINGS[key]]);
  });
  if (missing.length) {
    sheet.getRange(sheet.getLastRow() + 1, 1, missing.length, 2).setValues(missing);
  }
}

function contentRecords_(sheetName) {
  var spreadsheet = contentSpreadsheet_();
  var sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) throw new Error("Missing required sheet: " + sheetName + ". Run initializeContentDatabase().");
  var headers = TSWC_CONTENT_SHEETS[sheetName];
  contentAssertHeaders_(sheet, headers);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  return sheet.getRange(2, 1, lastRow - 1, headers.length).getValues().map(function (row) {
    var record = {};
    headers.forEach(function (header, index) {
      var value = row[index];
      record[header] = Object.prototype.toString.call(value) === "[object Date]"
        ? contentDate_(value)
        : contentText_(value, 30000);
    });
    return record;
  });
}

function contentSettings_() {
  return contentCached_("tswc:public-settings:v1", 600, function () {
    var spreadsheet = contentSpreadsheet_();
    var sheet = spreadsheet.getSheetByName("Settings");
    if (!sheet) throw new Error("Missing required sheet: Settings. Run initializeContentDatabase().");
    contentAssertHeaders_(sheet, ["Setting", "Value"]);
    var settings = {};
    if (sheet.getLastRow() > 1) {
      sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues()
        .forEach(function (row) {
          var key = String(row[0]).trim();
          if (Object.prototype.hasOwnProperty.call(TSWC_CONTENT_DEFAULT_SETTINGS, key)) {
            settings[key] = contentText_(row[1], 500);
          }
        });
    }
    Object.keys(TSWC_CONTENT_DEFAULT_SETTINGS).forEach(function (key) {
      if (!Object.prototype.hasOwnProperty.call(settings, key)) {
        settings[key] = TSWC_CONTENT_DEFAULT_SETTINGS[key];
      }
    });
    return settings;
  });
}

function contentSettingEnabled_(settings, key) {
  return String(settings[key] || "").toLowerCase() === "true";
}

function contentPageSize_(settings, requested) {
  var configured = Number(settings.Default_Archive_Page_Size);
  var desired = Number(requested);
  var size = desired > 0 ? desired : configured;
  return Math.max(1, Math.min(50, Math.floor(size || 10)));
}
