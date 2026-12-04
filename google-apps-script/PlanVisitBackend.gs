/*
 * The Still Waters Church - Plan Your Visit backend
 * Deploy as: Apps Script Web app
 * Execute as: Me
 * Who has access: Anyone
 */

var SHEET_NAME = "Church Visitors";

function doGet() {
  return jsonResponse(true, "Plan Your Visit backend is reachable.");
}

var HEADERS = [
  "Submission ID",
  "Submission Date",
  "Full Name",
  "Email Address",
  "Phone Number",
  "WhatsApp Number",
  "Preferred Contact Method",
  "First Time Visitor",
  "Preferred Visit Date",
  "Service Attending",
  "Number of Visitors",
  "Visiting With",
  "Additional Visitors",
  "Bringing Children",
  "Number of Children",
  "Children's Age Groups",
  "Children's Church Participation",
  "Family Special Requirements",
  "How They Heard About Church",
  "Assistance Required",
  "Prayer Request",
  "Welcome Team Contact Preference",
  "Additional Comments",
  "Communication Consent",
  "Information Confirmation"
];

function doPost(e) {
  var lock = LockService.getScriptLock();

  try {
    lock.waitLock(10000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse(false, "No submission data was received.");
    }

    var data = JSON.parse(e.postData.contents);

    var required = {
      submissionId: "Submission ID",
      fullName: "Full Name",
      email: "Email Address",
      phone: "Phone Number",
      contactMethod: "Preferred Contact Method",
      firstVisit: "First Time Visitor",
      visitDate: "Preferred Visit Date",
      serviceAttending: "Service Attending",
      numberOfVisitors: "How many people will be attending",
      communicationConsent: "Communication consent",
      informationConfirmation: "Information confirmation"
    };

    for (var key in required) {
      if (!String(data[key] || "").trim()) {
        return jsonResponse(false, "Missing required field: " + required[key]);
      }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email).trim())) {
      return jsonResponse(false, "Please provide a valid email address.");
    }

    var phoneDigits = String(data.phone).replace(/\D/g, "");
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      return jsonResponse(false, "Please provide a valid phone number.");
    }

    if (String(data.informationConfirmation).toLowerCase() !== "yes") {
      return jsonResponse(false, "Information confirmation is required.");
    }

    var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyy-MM-dd");
    if (String(data.visitDate) < today) {
      return jsonResponse(false, "Preferred visit date cannot be in the past.");
    }

    var sheet = getOrCreateSheet();

    if (submissionIdExists(sheet, String(data.submissionId))) {
      return jsonResponse(true, "This registration was already saved.", String(data.submissionId));
    }

    var submissionDate = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone(),
      "yyyy-MM-dd HH:mm:ss"
    );

    var row = [
      clean(data.submissionId),
      submissionDate,
      clean(data.fullName),
      clean(data.email),
      clean(data.phone),
      clean(data.whatsapp),
      clean(data.contactMethod),
      clean(data.firstVisit),
      clean(data.visitDate),
      clean(data.serviceAttending),
      clean(data.numberOfVisitors),
      clean(data.visitingWith),
      clean(data.additionalVisitors),
      clean(data.bringingChildren),
      clean(data.numberOfChildren),
      clean(data.ageGroups),
      clean(data.childrensChurch),
      clean(data.familyRequirements),
      clean(data.heardFrom),
      clean(data.assistanceRequired),
      clean(data.prayerRequest),
      clean(data.welcomeContact),
      clean(data.additionalComments),
      clean(data.communicationConsent),
      clean(data.informationConfirmation)
    ];

    sheet.appendRow(row);

    return jsonResponse(true, "Registration saved successfully.", String(data.submissionId));
  } catch (error) {
    return jsonResponse(false, "The registration could not be saved: " + error.message);
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

function getOrCreateSheet() {
  var spreadsheet = null;

  try {
    spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  } catch (ignored) {}

  if (!spreadsheet) {
    var configuredId = PropertiesService.getScriptProperties().getProperty("VISITOR_SPREADSHEET_ID");
    if (configuredId) {
      spreadsheet = SpreadsheetApp.openById(configuredId);
    }
  }

  if (!spreadsheet) {
    throw new Error("Please bind this script to the visitor spreadsheet or set the VISITOR_SPREADSHEET_ID script property.");
  }

  var sheet = spreadsheet.getSheetByName(SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(SHEET_NAME);

  var lastColumn = Math.max(sheet.getLastColumn(), HEADERS.length);
  var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);

  if (sheet.getLastRow() === 0) {
    headerRange.setValues([HEADERS]);
  } else {
    var existingHeaders = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
    if (existingHeaders.join("|") !== HEADERS.join("|")) {
      headerRange.setValues([HEADERS]);
    }
  }

  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, HEADERS.length);
  return sheet;
}

function submissionIdExists(sheet, submissionId) {
  if (!submissionId) return false;
  var values = sheet.getRange(2, 1, Math.max(sheet.getLastRow() - 1, 1), 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === submissionId) return true;
  }
  return false;
}

function clean(value) {
  if (value === undefined || value === null) return "";
  return String(value).replace(/[\u0000-\u001F\u007F]/g, " ").slice(0, 5000);
}

function jsonResponse(success, message, submissionId) {
  var payload = {
    success: success,
    message: message,
    submissionId: submissionId || ""
  };

  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
