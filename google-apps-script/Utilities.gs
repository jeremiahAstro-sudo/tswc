function contentJson_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function contentError_(code, message) {
  var error = new Error(message);
  error.contentCode = code;
  return error;
}

function contentToday_() {
  return Utilities.formatDate(new Date(), contentTimezone_(), "yyyy-MM-dd");
}

function contentTimezone_() {
  var settings = contentSettings_();
  return contentText_(settings.Timezone, 100) || TSWC_CONTENT_TIMEZONE;
}

function contentDate_(value) {
  if (Object.prototype.toString.call(value) === "[object Date]" && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, contentTimezone_(), "yyyy-MM-dd");
  }
  var text = String(value == null ? "" : value).trim();
  var isoDate = text.match(/^(\d{4}-\d{2}-\d{2})(?:[T\s].*)?$/);
  if (isoDate) return isoDate[1];
  if (!text) return "";
  var parsed = new Date(text);
  return isNaN(parsed.getTime())
    ? ""
    : Utilities.formatDate(parsed, contentTimezone_(), "yyyy-MM-dd");
}

function contentText_(value, maxLength) {
  return String(value == null ? "" : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLength || 30000);
}

function contentCacheGet_(key) {
  try {
    var cached = CacheService.getScriptCache().get(contentCacheVersionedKey_(key));
    return cached ? JSON.parse(cached) : undefined;
  } catch (error) {
    console.error("Content cache read failed for " + key + ": " + error.message);
    return undefined;
  }
}

function contentCachePut_(key, value, seconds) {
  try {
    CacheService.getScriptCache().put(contentCacheVersionedKey_(key), JSON.stringify(value), seconds);
  } catch (error) {
    console.error("Content cache write failed for " + key + ": " + error.message);
  }
}

function contentCacheVersionedKey_(key) {
  var version = PropertiesService.getScriptProperties().getProperty("TSWC_CONTENT_CACHE_VERSION") || "1";
  return "tswc:" + version + ":" + key;
}

function clearContentCache() {
  var properties = PropertiesService.getScriptProperties();
  var current = Number(properties.getProperty("TSWC_CONTENT_CACHE_VERSION") || 1);
  properties.setProperty("TSWC_CONTENT_CACHE_VERSION", String(current + 1));
  return "Content cache version advanced.";
}

function contentCached_(key, seconds, producer) {
  var cached = contentCacheGet_(key);
  if (cached !== undefined) return cached;
  var value = producer();
  contentCachePut_(key, value, seconds);
  return value;
}

function contentPublicUrl_(value) {
  var url = contentText_(value, 1000);
  if (/^https?:\/\/[^\s]+$/i.test(url)) return url;
  if (url.charAt(0) === "/" && url.charAt(1) !== "/" && url.indexOf("\\") === -1) return url;
  if (/^[A-Za-z0-9][A-Za-z0-9._/-]*(?:\.html)?(?:[?#][^\s]*)?$/.test(url) &&
      url.split("/").indexOf("..") === -1) return url;
  return "";
}
