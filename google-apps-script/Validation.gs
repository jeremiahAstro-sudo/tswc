function validateContentSheets() {
  var report = { checkedAt: Utilities.formatDate(new Date(), TSWC_CONTENT_TIMEZONE, "yyyy-MM-dd HH:mm:ss"), issues: [] };
  var configuredTimezone = contentTimezone_();
  try {
    Utilities.formatDate(new Date(), configuredTimezone, "yyyy-MM-dd");
  } catch (timezoneError) {
    report.issues.push("Settings.Timezone is not a valid timezone: " + configuredTimezone + ".");
  }
  [
    { sheet: "Daily_Verses", id: "Verse_ID", date: "Publish_Date", required: ["Verse_ID", "Publish_Date", "Bible_Reference", "Verse_Text", "Short_Message", "Reflection", "Prayer_Point", "Status"] },
    { sheet: "Devotionals", id: "Devotional_ID", date: "Publish_Date", required: ["Devotional_ID", "Publish_Date", "Title", "Bible_Reference", "Bible_Text", "Introduction", "Main_Content", "Key_Lesson", "Reflection_Questions", "Prayer_Point", "Author", "Status"] },
    { sheet: "Announcements", id: "Announcement_ID", required: ["Announcement_ID", "Title", "Description", "Category", "Start_Date", "End_Date", "Priority", "Pinned", "Status"] }
  ].forEach(function (definition) {
    var rows = contentRecords_(definition.sheet);
    var ids = {};
    var activeDates = {};
    rows.forEach(function (row, index) {
      var rowNumber = index + 2;
      if (!row[definition.id]) {
        report.issues.push(definition.sheet + " row " + rowNumber + ": missing " + definition.id + ".");
      } else if (ids[row[definition.id]]) {
        report.issues.push(definition.sheet + " rows " + ids[row[definition.id]] + " and " + rowNumber + ": duplicate ID " + row[definition.id] + ".");
      } else {
        ids[row[definition.id]] = rowNumber;
      }
      definition.required.forEach(function (field) {
        if (!row[field]) report.issues.push(definition.sheet + " row " + rowNumber + ": missing " + field + ".");
      });
      var status = String(row.Status).toLowerCase();
      if (row.Status && ["draft", "scheduled", "published", "archived"].indexOf(status) === -1) {
        report.issues.push(definition.sheet + " row " + rowNumber + ": unsupported status " + row.Status + ".");
      }
      if (definition.sheet === "Announcements") {
        if (row.Category && ["Next Service", "General Notice", "Event", "Urgent"].indexOf(row.Category) === -1) {
          report.issues.push("Announcements row " + rowNumber + ": unsupported category " + row.Category + ".");
        }
        if (row.Priority && ["Normal", "High", "Urgent"].indexOf(row.Priority) === -1) {
          report.issues.push("Announcements row " + rowNumber + ": unsupported priority " + row.Priority + ".");
        }
        if (row.Pinned && ["true", "false"].indexOf(String(row.Pinned).toLowerCase()) === -1) {
          report.issues.push("Announcements row " + rowNumber + ": Pinned must be TRUE or FALSE.");
        }
      }
      if (definition.date) {
        if (row[definition.date] && status !== "archived" && status !== "draft") {
          var key = row[definition.date];
          if (activeDates[key]) {
            report.issues.push(definition.sheet + " rows " + activeDates[key] + " and " + rowNumber + ": duplicate active publication date " + key + ".");
          } else {
            activeDates[key] = rowNumber;
          }
        }
      }
      if (definition.sheet === "Announcements" && row.Start_Date && row.End_Date && row.End_Date < row.Start_Date) {
        report.issues.push("Announcements row " + rowNumber + ": End_Date is before Start_Date.");
      }
    });
  });
  Logger.log(JSON.stringify(report));
  return report;
}
