(function () {
  "use strict";

  // Insert the deployed Google Apps Script web app /exec URL here.
  var PLAN_VISIT_ENDPOINT = "https://script.google.com/macros/s/AKfycby6aoSBHJmJtlziK33JMb3FKcOivXTAG7p4qu2jcE812Wv18Ts5z6YFAd9wp5i4LKDS/exec";

  var stepNames = ["Personal", "Visit", "Family", "More Details", "Consent"];
  var currentStep = 0;
  var previousScroll = 0;
  var previousUrl = "";
  var isOpen = false;
  var isSubmitting = false;

  function createModal() {
    if (document.getElementById("planVisitOverlay")) return;

    var overlay = document.createElement("div");
    overlay.id = "planVisitOverlay";
    overlay.className = "pv-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "pvTitle");
    overlay.innerHTML = `
      <div class="pv-modal">
        <button type="button" class="pv-close" id="pvClose" aria-label="Close Plan Your Visit">×</button>
        <div class="pv-header">
          <div class="pv-eyebrow">Visitor Registration</div>
          <h2 id="pvTitle">Plan Your Visit</h2>
          <p>We'd love to know you're planning to worship with us. Please complete the form below so our welcome team can prepare to receive you.</p>
        </div>
        <div class="pv-progress" aria-label="Registration progress">
          ${stepNames.map(function (_, index) { return '<div class="pv-progress-step" data-pv-progress="' + index + '"><span></span></div>'; }).join("")}
        </div>
        <div class="pv-body">
          <form class="pv-form" id="pvForm" novalidate>
            <input type="hidden" name="submissionId" id="pvSubmissionId">

            <section class="pv-step pv-active" data-pv-step="0">
              <div class="pv-step-heading"><h3>Personal Information</h3><span>Section A · 1 of 5</span></div>
              <div class="pv-grid">
                <div class="pv-field pv-full"><label for="pvFullName">Full Name <span class="pv-required">*</span></label><input id="pvFullName" name="fullName" type="text" autocomplete="name" required><div class="pv-error" data-error-for="pvFullName"></div></div>
                <div class="pv-field"><label for="pvEmail">Email Address <span class="pv-required">*</span></label><input id="pvEmail" name="email" type="email" autocomplete="email" required><div class="pv-error" data-error-for="pvEmail"></div></div>
                <div class="pv-field"><label for="pvPhone">Phone Number <span class="pv-required">*</span></label><input id="pvPhone" name="phone" type="tel" autocomplete="tel" placeholder="e.g. +234 801 234 5678" required><div class="pv-error" data-error-for="pvPhone"></div></div>
                <div class="pv-field pv-full"><label for="pvWhatsapp">WhatsApp Number</label><input id="pvWhatsapp" name="whatsapp" type="tel" autocomplete="tel"><label class="pv-inline-check"><input id="pvWhatsappSame" type="checkbox"> Same as phone number</label><div class="pv-error" data-error-for="pvWhatsapp"></div></div>
                <div class="pv-field pv-full"><label for="pvContactMethod">Preferred Contact Method <span class="pv-required">*</span></label><select id="pvContactMethod" name="contactMethod" required><option value="">Select a contact method</option><option>Phone Call</option><option>WhatsApp</option><option>Email</option></select><div class="pv-error" data-error-for="pvContactMethod"></div></div>
              </div>
            </section>

            <section class="pv-step" data-pv-step="1">
              <div class="pv-step-heading"><h3>Visit Details</h3><span>Section B · 2 of 5</span></div>
              <div class="pv-grid">
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">Is this your first time visiting our church? <span class="pv-required">*</span></legend><div class="pv-options"><label class="pv-option"><input type="radio" name="firstVisit" value="Yes, this is my first visit" required><span>Yes, this is my first visit.</span></label><label class="pv-option"><input type="radio" name="firstVisit" value="No, I have visited before"><span>No, I have visited before.</span></label><label class="pv-option"><input type="radio" name="firstVisit" value="I am a returning member"><span>I am a returning member.</span></label></div><div class="pv-error" data-error-for="firstVisit"></div></fieldset>
                <div class="pv-field"><label for="pvVisitDate">Preferred Visit Date <span class="pv-required">*</span></label><input id="pvVisitDate" name="visitDate" type="date" required><div class="pv-error" data-error-for="pvVisitDate"></div></div>
                <div class="pv-field"><label for="pvService">Which service would you like to attend? <span class="pv-required">*</span></label><select id="pvService" name="service" required><option value="">Select a service</option><option>Sunday Worship Service</option><option>Midweek Service</option><option>Special Programme</option><option>Other</option></select><div class="pv-error" data-error-for="pvService"></div></div>
                <div class="pv-field pv-conditional" id="pvServiceOtherWrap"><label for="pvServiceOther">Please specify the service</label><input id="pvServiceOther" name="serviceOther" type="text"><div class="pv-error"></div></div>
                <div class="pv-field pv-full"><label for="pvVisitors">How many people will be attending with you? <span class="pv-required">*</span></label><select id="pvVisitors" name="numberOfVisitors" required><option value="">Select group size</option><option>Just me</option><option>2 people</option><option>3–4 people</option><option>5 or more people</option></select><div class="pv-error" data-error-for="pvVisitors"></div></div>
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">Are you coming with family or friends?</legend><div class="pv-options"><label class="pv-option"><input type="radio" name="visitingWith" value="Family"><span>Family</span></label><label class="pv-option"><input type="radio" name="visitingWith" value="Friends"><span>Friends</span></label><label class="pv-option"><input type="radio" name="visitingWith" value="Both"><span>Both</span></label><label class="pv-option"><input type="radio" name="visitingWith" value="No, I am coming alone"><span>No, I am coming alone.</span></label></div></fieldset>
                <div class="pv-field pv-full"><label for="pvAdditionalVisitors">Names of Additional Visitors</label><textarea id="pvAdditionalVisitors" name="additionalVisitors" placeholder="Optional"></textarea></div>
              </div>
            </section>

            <section class="pv-step" data-pv-step="2">
              <div class="pv-step-heading"><h3>Children and Family</h3><span>Section C · 3 of 5</span></div>
              <div class="pv-grid">
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">Will you be bringing children along?</legend><div class="pv-options"><label class="pv-option"><input type="radio" name="bringingChildren" value="Yes"><span>Yes</span></label><label class="pv-option"><input type="radio" name="bringingChildren" value="No"><span>No</span></label></div></fieldset>
                <div class="pv-grid pv-conditional" id="pvChildrenQuestions">
                  <div class="pv-field"><label for="pvChildCount">How many children will accompany you?</label><input id="pvChildCount" name="numberOfChildren" type="number" min="1" max="20"><div class="pv-error" data-error-for="pvChildCount"></div></div>
                  <fieldset class="pv-field" style="border:0;padding:0;margin:0"><legend class="pv-label">What are their age groups?</legend><div class="pv-options"><label class="pv-option"><input type="checkbox" name="ageGroups" value="Under 2 years"><span>Under 2 years</span></label><label class="pv-option"><input type="checkbox" name="ageGroups" value="2–4 years"><span>2–4 years</span></label><label class="pv-option"><input type="checkbox" name="ageGroups" value="5–8 years"><span>5–8 years</span></label><label class="pv-option"><input type="checkbox" name="ageGroups" value="9–12 years"><span>9–12 years</span></label><label class="pv-option"><input type="checkbox" name="ageGroups" value="13–17 years"><span>13–17 years</span></label></div></fieldset>
                  <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">Would you like your children to participate in Children's Church?</legend><div class="pv-options"><label class="pv-option"><input type="radio" name="childrensChurch" value="Yes"><span>Yes</span></label><label class="pv-option"><input type="radio" name="childrensChurch" value="No"><span>No</span></label><label class="pv-option"><input type="radio" name="childrensChurch" value="I would like more information"><span>I would like more information.</span></label></div></fieldset>
                  <div class="pv-field pv-full"><label for="pvFamilyRequirements">Special requirements or information</label><textarea id="pvFamilyRequirements" name="familyRequirements" placeholder="Optional"></textarea></div>
                </div>
              </div>
            </section>

            <section class="pv-step" data-pv-step="3">
              <div class="pv-step-heading"><h3>Additional Information</h3><span>Section D · 4 of 5</span></div>
              <div class="pv-grid">
                <div class="pv-field pv-full"><label for="pvHeard">How did you hear about our church?</label><select id="pvHeard" name="heardFrom"><option value="">Select an option</option><option>Friend or Family</option><option>Social Media</option><option>Google Search</option><option>Church Website</option><option>YouTube</option><option>Church Member Invitation</option><option>Other</option></select></div>
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">Is there anything specific you would like us to assist you with?</legend><div class="pv-options"><label class="pv-option"><input type="checkbox" name="assistance" value="Directions to the church"><span>Directions to the church</span></label><label class="pv-option"><input type="checkbox" name="assistance" value="Information about the service"><span>Information about the service</span></label><label class="pv-option"><input type="checkbox" name="assistance" value="Children's Church information"><span>Children's Church information</span></label><label class="pv-option"><input type="checkbox" name="assistance" value="Speaking with a church representative"><span>Speaking with a church representative</span></label><label class="pv-option"><input type="checkbox" name="assistance" value="Other"><span>Other</span></label></div></fieldset>
                <div class="pv-field pv-full"><label for="pvPrayer">Prayer request</label><textarea id="pvPrayer" name="prayerRequest" placeholder="Optional"></textarea></div>
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">Would you like someone from our welcome team to contact you before your visit?</legend><div class="pv-options"><label class="pv-option"><input type="radio" name="welcomeContact" value="Yes"><span>Yes</span></label><label class="pv-option"><input type="radio" name="welcomeContact" value="No"><span>No</span></label></div></fieldset>
                <div class="pv-field pv-full"><label for="pvComments">Additional Comments or Questions</label><textarea id="pvComments" name="additionalComments" placeholder="Optional"></textarea></div>
              </div>
            </section>

            <section class="pv-step" data-pv-step="4">
              <div class="pv-step-heading"><h3>Consent and Confirmation</h3><span>Section E · 5 of 5</span></div>
              <div class="pv-grid">
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0"><legend class="pv-label">May we contact you regarding your planned visit and provide relevant church updates? <span class="pv-required">*</span></legend><div class="pv-options"><label class="pv-option"><input type="radio" name="communicationConsent" value="Yes, I agree" required><span>Yes, I agree.</span></label><label class="pv-option"><input type="radio" name="communicationConsent" value="No, I do not agree"><span>No, I do not agree.</span></label></div><div class="pv-error" data-error-for="communicationConsent"></div></fieldset>
                <div class="pv-field pv-full"><label class="pv-option" style="align-items:center"><input id="pvInformationConfirm" type="checkbox" name="informationConfirmation" value="Yes" required><span>I confirm that the information provided is accurate. <span class="pv-required">*</span></span></label><div class="pv-error" data-error-for="pvInformationConfirm"></div></div>
              </div>
            </section>

            <div class="pv-submit-error" id="pvSubmitError" role="alert"></div>
            <div class="pv-footer">
              <button type="button" class="pv-button pv-button-secondary" id="pvBack">Back</button>
              <button type="button" class="pv-button pv-button-primary" id="pvNext">Continue <span>→</span></button>
              <button type="submit" class="pv-button pv-button-primary" id="pvSubmit" style="display:none">Submit Registration <span>↗</span></button>
            </div>
          </form>

          <div class="pv-success" id="pvSuccess" role="status" aria-live="polite">
            <div class="pv-check">✓</div>
            <h2>WE'RE EXPECTING YOU!</h2>
            <p class="pv-success-copy" id="pvSuccessCopy">Thank you for letting us know you're coming. We're excited to welcome you and look forward to sharing a wonderful time of worship and fellowship with you.</p>
            <div class="pv-confirmation-card"><div><span>Name</span><strong id="pvSuccessName">—</strong></div><div><span>Visit Date</span><strong id="pvSuccessDate">—</strong></div><div><span>Service</span><strong id="pvSuccessService">—</strong></div><div><span>Welcome Team</span><strong>Looks forward to receiving you</strong></div></div>
            <button type="button" class="pv-button pv-button-primary" id="pvSuccessClose">Close</button>
          </div>
        </div>
      </div>`;

    document.body.appendChild(overlay);

    var date = document.getElementById("pvVisitDate");
    var today = new Date();
    var offset = today.getTimezoneOffset() * 60000;
    date.min = new Date(today.getTime() - offset).toISOString().split("T")[0];

    document.getElementById("pvClose").addEventListener("click", closeModal);
    document.getElementById("pvSuccessClose").addEventListener("click", closeModal);
    document.getElementById("pvBack").addEventListener("click", previousStep);
    document.getElementById("pvNext").addEventListener("click", nextStep);
    document.getElementById("pvForm").addEventListener("submit", submitForm);

    overlay.addEventListener("mousedown", function (event) {
      if (event.target === overlay) closeModal();
    });

    document.getElementById("pvWhatsappSame").addEventListener("change", function (event) {
      var whatsapp = document.getElementById("pvWhatsapp");
      whatsapp.value = event.target.checked ? document.getElementById("pvPhone").value : "";
      whatsapp.disabled = event.target.checked;
    });

    document.getElementById("pvPhone").addEventListener("input", function () {
      if (document.getElementById("pvWhatsappSame").checked) document.getElementById("pvWhatsapp").value = this.value;
    });

    document.getElementById("pvService").addEventListener("change", function () {
      var visible = this.value === "Other";
      document.getElementById("pvServiceOtherWrap").classList.toggle("pv-visible", visible);
      document.getElementById("pvServiceOther").required = visible;
    });

    document.querySelectorAll('input[name="bringingChildren"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        var visible = this.value === "Yes";
        document.getElementById("pvChildrenQuestions").classList.toggle("pv-visible", visible);
        document.getElementById("pvChildCount").required = visible;
      });
    });

    updateStep();
  }

  function openModal(event) {
    if (event) event.preventEvent?.();
    if (event) event.preventDefault();
    createModal();
    previousScroll = window.scrollY;
    previousUrl = window.location.href;

    var overlay = document.getElementById("planVisitOverlay");
    isOpen = true;
    document.body.classList.add("pv-lock-scroll");
    overlay.classList.add("pv-open");
    overlay.setAttribute("aria-hidden", "false");
    window.setTimeout(function () { document.getElementById("pvFullName").focus(); }, 330);
  }

  function closeModal() {
    var overlay = document.getElementById("planVisitOverlay");
    if (!overlay) return;
    isOpen = false;
    overlay.classList.remove("pv-open");
    overlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("pv-lock-scroll");

    window.setTimeout(function () {
      if (previousUrl) {
        try {
          var currentUrl = new URL(window.location.href);
          var previous = new URL(previousUrl);
          if (currentUrl.pathname !== previous.pathname) window.location.href = previousUrl;
          else window.scrollTo(0, previousScroll);
        } catch (error) {
          window.scrollTo(0, previousScroll);
        }
      }
      document.querySelector('[data-pv-opener]')?.focus?.();
    }, 280);
  }

  function updateStep() {
    document.querySelectorAll(".pv-step").forEach(function (step) {
      step.classList.toggle("pv-active", Number(step.getAttribute("data-pv-step")) === currentStep);
    });
    document.querySelectorAll("[data-pv-progress]").forEach(function (step) {
      var index = Number(step.getAttribute("data-pv-progress"));
      step.classList.toggle("pv-active", index === currentStep);
      step.classList.toggle("pv-complete", index < currentStep);
    });
    var back = document.getElementById("pvBack");
    var next = document.getElementById("pvNext");
    var submit = document.getElementById("pvSubmit");
    back.style.visibility = currentStep === 0 ? "hidden" : "visible";
    next.style.display = currentStep === stepNames.length - 1 ? "none" : "inline-flex";
    submit.style.display = currentStep === stepNames.length - 1 ? "inline-flex" : "none";
    document.querySelector(".pv-body").scrollTop = 0;
  }

  function previousStep() {
    if (currentStep > 0) { currentStep -= 1; updateStep(); }
  }

  function setError(fieldOrName, message) {
    var field = typeof fieldOrName === "string" ? document.querySelector('[name="' + fieldOrName + '"]') : fieldOrName;
    if (!field) return;
    var wrapper = field.closest(".pv-field") || field.closest("fieldset") || field.parentElement;
    if (wrapper) wrapper.classList.add("pv-invalid");

    var error = wrapper ? wrapper.querySelector(".pv-error") : null;
    if (!error) error = document.querySelector('[data-error-for="' + fieldOrName + '"]');
    if (error) error.textContent = message;
  }

  function clearErrors(step) {
    step.querySelectorAll(".pv-invalid").forEach(function (field) { field.classList.remove("pv-invalid"); });
    step.querySelectorAll(".pv-error").forEach(function (error) { error.textContent = ""; });
  }

  function validatePhone(value) {
    var digits = value.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15;
  }

  function validateStep(step) {
    clearErrors(step);
    var valid = true;
    var fields = step.querySelectorAll("input[required], select[required], textarea[required]");

    fields.forEach(function (field) {
      if (field.type === "radio") {
        var radioGroup = step.querySelectorAll('input[name="' + field.name + '"]');
        var checked = Array.prototype.some.call(radioGroup, function (radio) { return radio.checked; });
        if (!checked) { setError(field.name, "Please select an option."); valid = false; }
      } else if (field.type === "checkbox") {
        if (!field.checked) { setError(field.id || field.name, "Please confirm this to continue."); valid = false; }
      } else if (!field.value.trim()) {
        setError(field.id || field.name, "This field is required."); valid = false;
      } else if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim())) {
        setError(field.id || field.name, "Enter a valid email address."); valid = false;
      } else if (field.type === "tel" && !validatePhone(field.value)) {
        setError(field.id || field.name, "Enter a valid phone number."); valid = false;
      } else if (field.type === "date") {
        var min = field.min;
        if (field.value < min) { setError(field.id || field.name, "Please choose today or a future date."); valid = false; }
      } else if (field.type === "number" && Number(field.value) < Number(field.min || 0)) {
        setError(field.id || field.name, "Enter a valid number."); valid = false;
      }
    });

    var firstInvalid = step.querySelector(".pv-invalid input, .pv-invalid select, .pv-invalid textarea");
    if (firstInvalid) firstInvalid.focus();
    return valid;
  }

  function nextStep() {
    var step = document.querySelector('.pv-step[data-pv-step="' + currentStep + '"]');
    if (!validateStep(step)) return;
    if (currentStep < stepNames.length - 1) { currentStep += 1; updateStep(); }
  }

  function checkedValues(form, name) {
    return Array.prototype.map.call(form.querySelectorAll('input[name="' + name + '"]:checked'), function (input) { return input.value; }).join(", ");
  }

  function radioValue(form, name) {
    var checked = form.querySelector('input[name="' + name + '"]:checked');
    return checked ? checked.value : "";
  }

  function makeSubmissionId() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return "PV-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  }

  function submitForm(event) {
    event.preventDefault();
    if (isSubmitting) return;

    var form = document.getElementById("pvForm");
    var step = document.querySelector('.pv-step[data-pv-step="' + currentStep + '"]');
    if (!validateStep(step)) return;

    var submit = document.getElementById("pvSubmit");
    var errorBox = document.getElementById("pvSubmitError");
    errorBox.classList.remove("pv-show");

    if (!PLAN_VISIT_ENDPOINT) {
      errorBox.textContent = "Submission is not connected yet. Please insert the deployed Google Apps Script endpoint URL in js/plan-visit.js.";
      errorBox.classList.add("pv-show");
      return;
    }

    var submissionId = document.getElementById("pvSubmissionId").value || makeSubmissionId();
    document.getElementById("pvSubmissionId").value = submissionId;

    var service = form.elements.service.value;
    var payload = {
      submissionId: submissionId,
      fullName: form.elements.fullName.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      whatsapp: document.getElementById("pvWhatsapp").value.trim(),
      contactMethod: form.elements.contactMethod.value,
      firstVisit: radioValue(form, "firstVisit"),
      visitDate: form.elements.visitDate.value,
      serviceAttending: service === "Other" ? (form.elements.serviceOther.value.trim() || "Other") : service,
      numberOfVisitors: form.elements.numberOfVisitors.value,
      visitingWith: radioValue(form, "visitingWith"),
      additionalVisitors: form.elements.additionalVisitors.value.trim(),
      bringingChildren: radioValue(form, "bringingChildren"),
      numberOfChildren: form.elements.numberOfChildren.value,
      ageGroups: checkedValues(form, "ageGroups"),
      childrensChurch: radioValue(form, "childrensChurch"),
      familyRequirements: form.elements.familyRequirements.value.trim(),
      heardFrom: form.elements.heardFrom.value,
      assistanceRequired: checkedValues(form, "assistance"),
      prayerRequest: form.elements.prayerRequest.value.trim(),
      welcomeContact: radioValue(form, "welcomeContact"),
      additionalComments: form.elements.additionalComments.value.trim(),
      communicationConsent: radioValue(form, "communicationConsent"),
      informationConfirmation: form.elements.informationConfirmation.checked ? "Yes" : "No"
    };

    isSubmitting = true;
    submit.disabled = true;
    submit.innerHTML = "Submitting…";

    var controller = new AbortController();
    var timeoutId = window.setTimeout(function () { controller.abort(); }, 30000);

    fetch(PLAN_VISIT_ENDPOINT, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal
    }).then(function (response) {
      return response.text().then(function (text) {
        if (response.status === 401 || response.status === 403) {
          throw new Error("The Google Apps Script endpoint is not allowing public submissions. The deployment must be set to Anyone.");
        }
        if (!response.ok) {
          throw new Error("The server returned HTTP " + response.status + ".");
        }

        var result;
        try { result = JSON.parse(text); }
        catch (parseError) {
          if (/accounts\.google\.com|sign.?in/i.test(text)) {
            throw new Error("The endpoint redirected to Google sign-in. Redeploy it with Who has access set to Anyone.");
          }
          throw new Error("The server did not return a readable confirmation.");
        }

        if (!result || result.success !== true) {
          throw new Error(result && result.message ? result.message : "Submission was not saved.");
        }
        return result;
      });
    }).then(function (result) {
      showSuccess(payload);
      document.getElementById("pvSubmissionId").value = result.submissionId || document.getElementById("pvSubmissionId").value;
    }).catch(function (error) {
      var message = error && error.name === "AbortError"
        ? "The registration took too long. Please try again."
        : (error.message || "Please check your connection and try again.");
      errorBox.textContent = "We couldn't save your registration. " + message;
      errorBox.classList.add("pv-show");
    }).finally(function () {
      window.clearTimeout(timeoutId);
      isSubmitting = false;
      submit.disabled = false;
      submit.innerHTML = 'Submit Registration <span>↗</span>';
    });
  }

  function showSuccess(payload) {
    var firstName = payload.fullName.split(/\s+/)[0] || payload.fullName;
    document.getElementById("pvForm").style.display = "none";
    document.querySelector(".pv-progress").style.display = "none";
    document.querySelector(".pv-header").style.display = "none";

    var dateText = "—";
    if (payload.visitDate) {
      var date = new Date(payload.visitDate + "T12:00:00");
      dateText = date.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    }

    document.getElementById("pvSuccessName").textContent = firstName;
    document.getElementById("pvSuccessDate").textContent = dateText;
    document.getElementById("pvSuccessService").textContent = payload.serviceAttending;
    document.getElementById("pvSuccess").classList.add("pv-active");
  }

  function isPlanVisitLink(link) {
    if (!link || link.tagName !== "A") return false;
    var text = (link.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
    return text.indexOf("plan a visit") !== -1 || text.indexOf("plan your visit") !== -1;
  }

  document.addEventListener("click", function (event) {
    var link = event.target.closest ? event.target.closest("a") : null;
    if (isPlanVisitLink(link) || event.target.closest("[data-plan-visit]")) openModal(event);
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && isOpen) closeModal();
  });

  createModal();
}());
