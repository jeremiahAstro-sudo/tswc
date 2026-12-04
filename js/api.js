(function () {
  "use strict";

  var API_URL = "https://script.google.com/macros/s/AKfycby6aoSBHJmJtlziK33JMb3FKcOivXTAG7p4qu2jcE812Wv18Ts5z6YFAd9wp5i4LKDS/exec";
  var settingsRequest = null;

  function get(action, params) {
    if (!API_URL) return Promise.reject(new Error("The church content API is not configured."));

    var url = new URL(API_URL);
    url.searchParams.set("action", action);
    Object.keys(params || {}).forEach(function (key) {
      if (params[key] !== undefined && params[key] !== null && params[key] !== "") {
        url.searchParams.set(key, params[key]);
      }
    });

    var controller = new AbortController();
    var timeout = window.setTimeout(function () {
      controller.abort();
    }, 15000);

    return fetch(url.toString(), {
      method: "GET",
      mode: "cors",
      redirect: "follow",
      signal: controller.signal
    }).then(function (response) {
      if (!response.ok) throw new Error("The content service returned HTTP " + response.status + ".");
      return response.json();
    }).then(function (result) {
      if (!result || result.success !== true) {
        var error = new Error(result && result.message ? result.message : "The content service returned an invalid response.");
        error.code = result && result.errorCode ? result.errorCode : "INVALID_RESPONSE";
        throw error;
      }
      return result.data;
    }).catch(function (error) {
      if (error.name === "AbortError") {
        throw new Error("The content service took too long to respond. Please try again.");
      }
      throw error;
    }).finally(function () {
      window.clearTimeout(timeout);
    });
  }

  function getSettings() {
    if (!settingsRequest) {
      settingsRequest = get("getPublicSettings").catch(function (error) {
        settingsRequest = null;
        throw error;
      });
    }
    return settingsRequest;
  }

  window.TSWC_API_URL = API_URL;
  window.TSWC_API = {
    get: get,
    getSettings: getSettings
  };
})();
