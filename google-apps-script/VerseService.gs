function getDailyVerse_() {
  var settings = contentSettings_();
  if (!contentSettingEnabled_(settings, "Daily_Verse_Enabled")) return null;
  var today = contentToday_();
  return contentCached_("tswc:daily-verse:" + today, 300, function () {
    var matches = contentRecords_("Daily_Verses").filter(function (verse) {
      var status = String(verse.Status).toLowerCase();
      return verse.Publish_Date === today &&
        (status === "published" || status === "scheduled");
    });
    if (matches.length > 1) {
      throw contentError_("DUPLICATE_DATE", "More than one active verse is assigned to today.");
    }
    if (!matches.length) return null;
    var verse = matches[0];
    return {
      Verse_ID: verse.Verse_ID,
      Publish_Date: verse.Publish_Date,
      Bible_Reference: verse.Bible_Reference,
      Verse_Text: verse.Verse_Text,
      Short_Message: verse.Short_Message,
      Reflection: verse.Reflection,
      Prayer_Point: verse.Prayer_Point,
      Status: verse.Status
    };
  });
}
