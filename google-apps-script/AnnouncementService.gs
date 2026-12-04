function getAnnouncements_() {
  var settings = contentSettings_();
  if (!contentSettingEnabled_(settings, "Announcements_Enabled")) return [];
  var today = contentToday_();
  return contentCached_("tswc:announcements:" + today, 120, function () {
    return contentRecords_("Announcements").filter(function (item) {
      var status = String(item.Status).toLowerCase();
      return (status === "published" || status === "scheduled") &&
        item.Start_Date && item.Start_Date <= today &&
        item.End_Date && item.End_Date >= today;
    }).map(publicAnnouncement_).sort(function (a, b) {
      if (a.Pinned !== b.Pinned) return a.Pinned ? -1 : 1;
      function rank(item) {
        if (item.Priority === "Urgent" || item.Category === "Urgent") return 0;
        if (item.Category === "Next Service") return 1;
        if (item.Priority === "High") return 2;
        return 3;
      }
      return rank(a) - rank(b) ||
        a.Start_Date.localeCompare(b.Start_Date);
    });
  });
}

function getAnnouncementById_(id) {
  var safeId = contentText_(id, 100);
  var matches = getAnnouncements_().filter(function (item) {
    return item.Announcement_ID === safeId;
  });
  if (matches.length > 1) {
    throw contentError_("DUPLICATE_ID", "More than one announcement uses this ID.");
  }
  return matches[0] || null;
}

function publicAnnouncement_(item) {
  return {
    Announcement_ID: item.Announcement_ID,
    Title: item.Title,
    Description: item.Description,
    Category: item.Category,
    Start_Date: item.Start_Date,
    End_Date: item.End_Date,
    Priority: ["Normal", "High", "Urgent"].indexOf(item.Priority) >= 0
      ? item.Priority
      : "Normal",
    Pinned: String(item.Pinned).toLowerCase() === "true",
    Button_Text: item.Button_Text,
    Button_URL: contentPublicUrl_(item.Button_URL),
    Status: item.Status
  };
}
