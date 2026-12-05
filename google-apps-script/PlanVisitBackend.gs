/*
 * The Still Waters Church - Plan Your Visit backend
 * Deploy as: Apps Script Web app
 * Execute as: Me
 * Who has access: Anyone
 */

var SHEET_NAME = "Church Visitors";

function doGet(e) {
  var action = e && e.parameter ? String(e.parameter.action || "") : "";
  if (action) return handleContentRequest_(action, e.parameter);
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
  var data = null;

  try {
    lock.waitLock(10000);

    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse(false, "No submission data was received.");
    }

    data = JSON.parse(e.postData.contents);

    if (data && data.action === "logWebsiteActivity") {
      var recorded = recordWebsiteActivity_(data);
      return ContentService
        .createTextOutput(JSON.stringify({
          success: true,
          message: "Website activity recorded.",
          accepted: recorded
        }))
        .setMimeType(ContentService.MimeType.JSON);
    }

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

    var submissionId = String(data.submissionId);

    if (submissionIdExists(sheet, submissionId)) {
      try {
        sendVisitorNotification(sheet, data, findSubmissionDate(sheet, submissionId));
      } catch (emailError) {
        console.error("Visitor notification failed for duplicate submission " + submissionId + ": " + emailError);
      }
      return jsonResponse(true, "This registration was already saved.", submissionId);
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

    try {
      sendVisitorNotification(sheet, data, submissionDate);
    } catch (emailError) {
      console.error("Visitor notification failed for submission " + submissionId + ": " + emailError);
    }

    return jsonResponse(true, "Registration saved successfully.", submissionId);
  } catch (error) {
    var message = data && data.action === "logWebsiteActivity"
      ? "Website activity could not be recorded: " + error.message
      : "The registration could not be saved: " + error.message;
    return jsonResponse(false, message);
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

function sendVisitorNotification(sheet, data, submissionDate) {
  var submissionId = String(data.submissionId || "").trim();
  if (!submissionId) return;

  var scriptProperties = PropertiesService.getScriptProperties();
  var notificationProperty = "VISITOR_NOTIFICATION_SENT:" + submissionId;

  if (scriptProperties.getProperty(notificationProperty) === "true") {
    return;
  }

  var recipient1 = String(scriptProperties.getProperty("VISITOR_NOTIFICATION_EMAIL_1") || "").trim();
  var recipient2 = String(scriptProperties.getProperty("VISITOR_NOTIFICATION_EMAIL_2") || "").trim();
  var recipients = [recipient1, recipient2].filter(function (address) { return address.length > 0; }).join(", ");

  if (!recipient1 || !recipient2) {
    throw new Error("Both VISITOR_NOTIFICATION_EMAIL_1 and VISITOR_NOTIFICATION_EMAIL_2 Script Properties must be configured.");
  }

  var sheetUrl = sheet.getParent().getUrl();
  var fullName = clean(data.fullName);
  var subject = "New Church Visitor Registration – " + fullName;

  var html = "<div style='font-family:Arial,sans-serif;color:#263444;max-width:680px;'>" +
    "<h2 style='color:#0b1830;'>New Church Visitor Registration</h2>" +
    "<table style='width:100%;border-collapse:collapse;'>" +
    notificationRow("Full Name", fullName) +
    notificationRow("Email Address", clean(data.email)) +
    notificationRow("Phone Number", clean(data.phone)) +
    notificationRow("WhatsApp Number", clean(data.whatsapp) || "Not provided") +
    notificationRow("Preferred Contact Method", clean(data.contactMethod)) +
    notificationRow("First-Time Visitor Status", clean(data.firstVisit)) +
    notificationRow("Preferred Visit Date", clean(data.visitDate)) +
    notificationRow("Service Attending", clean(data.serviceAttending)) +
    notificationRow("Number of Visitors", clean(data.numberOfVisitors)) +
    notificationRow("Visiting With", clean(data.visitingWith) || "Not specified") +
    notificationRow("Additional Visitors", clean(data.additionalVisitors) || "None") +
    notificationRow("Bringing Children", clean(data.bringingChildren) || "Not specified") +
    notificationRow("Number of Children", clean(data.numberOfChildren) || "Not applicable") +
    notificationRow("Children's Age Groups", clean(data.ageGroups) || "Not applicable") +
    notificationRow("Children's Church Participation", clean(data.childrensChurch) || "Not applicable") +
    notificationRow("Family Special Requirements", clean(data.familyRequirements) || "None") +
    notificationRow("How They Heard About the Church", clean(data.heardFrom) || "Not specified") +
    notificationRow("Assistance Requested", clean(data.assistanceRequired) || "None") +
    notificationRow("Welcome Team Contact Preference", clean(data.welcomeContact) || "Not specified") +
    notificationRow("Submission Date and Time", clean(submissionDate)) +
    notificationRow("Submission ID", submissionId) +
    "</table>" +
    "<p style='margin-top:20px;'><a href='" + escapeHtml(sheetUrl) + "' style='display:inline-block;padding:10px 16px;background:#38bdf8;color:#0b1830;text-decoration:none;font-weight:bold;border-radius:6px;'>Open Church Visitors Sheet</a></p>" +
    "</div>";

  MailApp.sendEmail({
    to: recipients,
    subject: subject,
    htmlBody: html,
    name: "The Still Waters Church"
  });

  scriptProperties.setProperty(notificationProperty, "true");
}

function notificationRow(label, value) {
  return "<tr><td style='border-bottom:1px solid #dde4e8;padding:9px 8px;width:38%;font-weight:bold;color:#0b1830;vertical-align:top;'>" +
    escapeHtml(label) + "</td><td style='border-bottom:1px solid #dde4e8;padding:9px 8px;'>" +
    escapeHtml(value) + "</td></tr>";
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function findSubmissionDate(sheet, submissionId) {
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return "";

  var values = sheet.getRange(2, 1, lastRow - 1, 2).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === submissionId) {
      var dateValue = values[i][1];
      if (Object.prototype.toString.call(dateValue) === "[object Date]") {
        return Utilities.formatDate(dateValue, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
      }
      return String(dateValue || "");
    }
  }
  return "";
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
