function getTodayDevotional_() {
  var settings = contentSettings_();
  if (!contentSettingEnabled_(settings, "Devotionals_Enabled")) return null;
  var today = contentToday_();
  return contentCached_("tswc:today-devotional:" + today, 300, function () {
    var matches = contentRecords_("Devotionals").filter(function (entry) {
      var status = String(entry.Status).toLowerCase();
      return entry.Publish_Date === today &&
        (status === "published" || status === "scheduled");
    });
    if (matches.length > 1) {
      throw contentError_("DUPLICATE_DATE", "More than one active devotional is assigned to today.");
    }
    return matches.length ? publicDevotional_(matches[0]) : null;
  });
}

function getDevotionalById_(id) {
  var settings = contentSettings_();
  if (!contentSettingEnabled_(settings, "Devotionals_Enabled")) return null;
  var safeId = contentText_(id, 100);
  if (!safeId) return null;
  return contentCached_("tswc:devotional:" + safeId, 300, function () {
    var today = contentToday_();
    var matches = contentRecords_("Devotionals").filter(function (entry) {
      var status = String(entry.Status).toLowerCase();
      return entry.Devotional_ID === safeId &&
        entry.Publish_Date <= today &&
        (status === "published" || status === "scheduled" || status === "archived");
    });
    if (matches.length > 1) {
      throw contentError_("DUPLICATE_ID", "More than one devotional uses this ID.");
    }
    return matches.length ? publicDevotional_(matches[0]) : null;
  });
}

function getDevotionalArchive_(params) {
  var settings = contentSettings_();
  if (!contentSettingEnabled_(settings, "Devotionals_Enabled")) {
    return { items: [], page: 1, pageSize: 10, total: 0, totalPages: 0 };
  }
  var query = contentText_(params.q || "", 120).toLowerCase();
  var month = contentText_(params.month || "", 7);
  var year = contentText_(params.year || "", 4);
  var page = Math.max(1, Math.floor(Number(params.page) || 1));
  var pageSize = contentPageSize_(settings, params.pageSize);
  var cacheKey = "tswc:archive:" + [query, month, year, page, pageSize].join(":");

  return contentCached_(cacheKey, 300, function () {
    var today = contentToday_();
    var entries = contentRecords_("Devotionals").filter(function (entry) {
      var status = String(entry.Status).toLowerCase();
      if (entry.Publish_Date > today ||
          (status !== "published" && status !== "scheduled" && status !== "archived")) {
        return false;
      }
      if (month && entry.Publish_Date.slice(0, 7) !== month) return false;
      if (year && entry.Publish_Date.slice(0, 4) !== year) return false;
      var searchable = [
        entry.Title, entry.Bible_Reference, entry.Bible_Text, entry.Introduction,
        entry.Main_Content, entry.Key_Lesson, entry.Reflection_Questions,
        entry.Prayer_Point, entry.Author
      ].join(" ").toLowerCase();
      return !query || searchable.indexOf(query) !== -1;
    }).sort(function (a, b) {
      return b.Publish_Date.localeCompare(a.Publish_Date) ||
        a.Title.localeCompare(b.Title);
    });

    var total = entries.length;
    var start = (page - 1) * pageSize;
    return {
      items: entries.slice(start, start + pageSize).map(function (entry) {
        var item = publicDevotional_(entry);
        item.excerpt = contentText_(entry.Introduction || entry.Main_Content, 280);
        item.Main_Content = "";
        item.Bible_Text = "";
        item.Reflection_Questions = "";
        item.Prayer_Point = "";
        item.Key_Lesson = "";
        return item;
      }),
      page: page,
      pageSize: pageSize,
      total: total,
      totalPages: Math.ceil(total / pageSize)
    };
  });
}

function publicDevotional_(entry) {
  return {
    Devotional_ID: entry.Devotional_ID,
    Publish_Date: entry.Publish_Date,
    Title: entry.Title,
    Bible_Reference: entry.Bible_Reference,
    Bible_Text: entry.Bible_Text,
    Introduction: entry.Introduction,
    Main_Content: entry.Main_Content,
    Key_Lesson: entry.Key_Lesson,
    Reflection_Questions: entry.Reflection_Questions,
    Prayer_Point: entry.Prayer_Point,
    Author: entry.Author,
    Featured_Image: contentPublicUrl_(entry.Featured_Image),
    Status: entry.Status
  };
}
