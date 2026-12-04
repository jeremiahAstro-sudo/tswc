function handleContentRequest_(action, params) {
  try {
    var data;
    switch (action) {
      case "getDailyVerse":
        data = getDailyVerse_();
        break;
      case "getTodayDevotional":
        data = getTodayDevotional_();
        break;
      case "getDevotionalArchive":
        data = getDevotionalArchive_(params || {});
        break;
      case "getDevotionalById":
        data = getDevotionalById_(params && params.id);
        break;
      case "getAnnouncements":
        data = getAnnouncements_();
        break;
      case "getAnnouncementById":
        data = getAnnouncementById_(params && params.id);
        break;
      case "getPublicSettings":
        data = publicSettings_();
        break;
      default:
        return contentJson_({
          success: false,
          message: "The requested action is not available.",
          errorCode: "ACTION_NOT_FOUND"
        });
    }
    return contentJson_({
      success: true,
      message: "Request completed successfully.",
      data: data
    });
  } catch (error) {
    console.error("Public content request failed (" + action + "): " + error.message);
    var knownCode = error.contentCode;
    return contentJson_({
      success: false,
      message: knownCode ? error.message : "Unable to retrieve content.",
      errorCode: knownCode || "SERVER_ERROR"
    });
  }
}

function publicSettings_() {
  var settings = contentSettings_();
  return {
    timezone: contentTimezone_(),
    churchName: settings.Church_Name,
    dailyVerseEnabled: contentSettingEnabled_(settings, "Daily_Verse_Enabled"),
    devotionalsEnabled: contentSettingEnabled_(settings, "Devotionals_Enabled"),
    announcementsEnabled: contentSettingEnabled_(settings, "Announcements_Enabled"),
    defaultArchivePageSize: contentPageSize_(settings, settings.Default_Archive_Page_Size)
  };
}
