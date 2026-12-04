
(function () {
  "use strict";

  // Existing deployed Google Apps Script endpoint — unchanged.
  var PLAN_VISIT_ENDPOINT = "https://script.google.com/macros/s/AKfycby6aoSBHJmJtlziK33JMb3FKcOivXTAG7p4qu2jcE812Wv18Ts5z6YFAd9wp5i4LKDS/exec";

  var stepNames = ["Personal", "Visit", "Family", "More Details", "Consent"];
  var currentStep = 0;
  var previousScroll = 0;
  var previousOpener = null;
  var isOpen = false;
  var isSubmitting = false;
  var hasSubmittedSuccessfully = false;

  function createModal() {
    if (document.getElementById("planVisitOverlay")) return;

    var overlay = document.createElement("div");
    overlay.id = "planVisitOverlay";
    overlay.className = "pv-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "pvTitle");
    overlay.setAttribute("aria-hidden", "true");

    overlay.innerHTML = `
      <div class="pv-modal">
        <button type="button" class="pv-close" id="pvClose" aria-label="Close Plan Your Visit">×</button>

        <div class="pv-header">
          <div class="pv-eyebrow">Your Welcome Starts Here</div>
          <h2 id="pvTitle">Plan Your Visit</h2>
          <p>We would love to welcome you to The Still Waters Church. Tell us a little about your visit so we can make your experience special.</p>
        </div>

        <div class="pv-progress" aria-label="Registration progress">
          ${stepNames.map(function (_, index) {
            return '<div class="pv-progress-step" data-pv-progress="' + index + '" aria-label="' + stepNames[index] + '"><span></span></div>';
          }).join("")}
        </div>

        <div class="pv-body">
          <form class="pv-form" id="pvForm" novalidate>
            <input type="hidden" name="submissionId" id="pvSubmissionId">

            <!-- STEP 1: PERSONAL INFORMATION -->
            <section class="pv-step pv-active" data-pv-step="0">
              <div class="pv-step-heading">
                <h3>Let's get to know you</h3>
                <span>01 / 05</span>
              </div>

              <div class="pv-grid">
                <div class="pv-field pv-full">
                  <label for="pvFullName">Full Name <span class="pv-required">*</span></label>
                  <input id="pvFullName" name="fullName" type="text" autocomplete="name" placeholder="Enter your full name" required>
                  <div class="pv-error" data-error-for="pvFullName"></div>
                </div>

                <div class="pv-field">
                  <label for="pvEmail">Email Address <span class="pv-required">*</span></label>
                  <input id="pvEmail" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>
                  <div class="pv-error" data-error-for="pvEmail"></div>
                </div>

                <div class="pv-field">
                  <label for="pvPhone">Phone Number <span class="pv-required">*</span></label>
                  <input id="pvPhone" name="phone" type="tel" autocomplete="tel" placeholder="+234 801 234 5678" required>
                  <div class="pv-error" data-error-for="pvPhone"></div>
                </div>

                <div class="pv-field pv-full">
                  <label for="pvWhatsapp">WhatsApp Number</label>
                  <input id="pvWhatsapp" name="whatsapp" type="tel" autocomplete="tel" placeholder="If different from your phone number">
                  <label class="pv-inline-check">
                    <input id="pvWhatsappSame" type="checkbox">
                    Same as phone number
                  </label>
                  <div class="pv-error" data-error-for="pvWhatsapp"></div>
                </div>

                <div class="pv-field pv-full">
                  <label for="pvContactMethod">Preferred Contact Method <span class="pv-required">*</span></label>
                  <select id="pvContactMethod" name="contactMethod" required>
                    <option value="">How should we reach you?</option>
                    <option>Phone Call</option>
                    <option>WhatsApp</option>
                    <option>Email</option>
                  </select>
                  <div class="pv-error" data-error-for="pvContactMethod"></div>
                </div>
              </div>
            </section>

            <!-- STEP 2: VISIT DETAILS -->
            <section class="pv-step" data-pv-step="1">
              <div class="pv-step-heading">
                <h3>Tell us about your visit</h3>
                <span>02 / 05</span>
              </div>

              <div class="pv-grid">
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                  <legend class="pv-label">Is this your first time visiting our church? <span class="pv-required">*</span></legend>
                  <div class="pv-options">
                    <label class="pv-option"><input type="radio" name="firstVisit" value="Yes, this is my first visit" required><span>Yes, this is my first visit.</span></label>
                    <label class="pv-option"><input type="radio" name="firstVisit" value="No, I have visited before"><span>No, I have visited before.</span></label>
                    <label class="pv-option"><input type="radio" name="firstVisit" value="I am a returning member"><span>I am a returning member.</span></label>
                  </div>
                  <div class="pv-error" data-error-for="firstVisit"></div>
                </fieldset>

                <div class="pv-field">
                  <label for="pvVisitDate">Preferred Visit Date <span class="pv-required">*</span></label>
                  <input id="pvVisitDate" name="visitDate" type="date" required>
                  <div class="pv-error" data-error-for="pvVisitDate"></div>
                </div>

                <div class="pv-field">
                  <label for="pvService">Which service would you like to attend? <span class="pv-required">*</span></label>
                  <select id="pvService" name="service" required>
                    <option value="">Select a service</option>
                    <option>Sunday Worship Service</option>
                    <option>Midweek Service</option>
                    <option>Special Programme</option>
                    <option>Other</option>
                  </select>
                  <div class="pv-error" data-error-for="pvService"></div>
                </div>

                <div class="pv-field pv-conditional" id="pvServiceOtherWrap">
                  <label for="pvServiceOther">Please specify the service <span class="pv-required">*</span></label>
                  <input id="pvServiceOther" name="serviceOther" type="text" placeholder="Enter service name">
                  <div class="pv-error" data-error-for="pvServiceOther"></div>
                </div>

                <div class="pv-field pv-full">
                  <label for="pvVisitors">How many people will be attending with you? <span class="pv-required">*</span></label>
                  <select id="pvVisitors" name="numberOfVisitors" required>
                    <option value="">Select group size</option>
                    <option>Just me</option>
                    <option>2 people</option>
                    <option>3–4 people</option>
                    <option>5 or more people</option>
                  </select>
                  <div class="pv-error" data-error-for="pvVisitors"></div>
                </div>

                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                  <legend class="pv-label">Are you coming with family or friends?</legend>
                  <div class="pv-options">
                    <label class="pv-option"><input type="radio" name="visitingWith" value="Family"><span>Family</span></label>
                    <label class="pv-option"><input type="radio" name="visitingWith" value="Friends"><span>Friends</span></label>
                    <label class="pv-option"><input type="radio" name="visitingWith" value="Both"><span>Both</span></label>
                    <label class="pv-option"><input type="radio" name="visitingWith" value="No, I am coming alone"><span>I'm coming alone</span></label>
                  </div>
                </fieldset>

                <div class="pv-field pv-full">
                  <label for="pvAdditionalVisitors">Names of Additional Visitors</label>
                  <textarea id="pvAdditionalVisitors" name="additionalVisitors" placeholder="You can enter the names of people coming with you (optional)"></textarea>
                </div>
              </div>
            </section>

            <!-- STEP 3: CHILDREN AND FAMILY -->
            <section class="pv-step" data-pv-step="2">
              <div class="pv-step-heading">
                <h3>Coming with your family?</h3>
                <span>03 / 05</span>
              </div>

              <div class="pv-grid">
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                  <legend class="pv-label">Will you be bringing children along?</legend>
                  <div class="pv-options">
                    <label class="pv-option"><input type="radio" name="bringingChildren" value="Yes"><span>Yes</span></label>
                    <label class="pv-option"><input type="radio" name="bringingChildren" value="No"><span>No</span></label>
                  </div>
                </fieldset>

                <div class="pv-grid pv-conditional" id="pvChildrenQuestions">
                  <div class="pv-field">
                    <label for="pvChildCount">How many children will accompany you?</label>
                    <input id="pvChildCount" name="numberOfChildren" type="number" min="1" max="20" placeholder="Number of children">
                    <div class="pv-error" data-error-for="pvChildCount"></div>
                  </div>

                  <fieldset class="pv-field" style="border:0;padding:0;margin:0">
                    <legend class="pv-label">What are their age groups?</legend>
                    <div class="pv-options">
                      <label class="pv-option"><input type="checkbox" name="ageGroups" value="Under 2 years"><span>Under 2 years</span></label>
                      <label class="pv-option"><input type="checkbox" name="ageGroups" value="2–4 years"><span>2–4 years</span></label>
                      <label class="pv-option"><input type="checkbox" name="ageGroups" value="5–8 years"><span>5–8 years</span></label>
                      <label class="pv-option"><input type="checkbox" name="ageGroups" value="9–12 years"><span>9–12 years</span></label>
                      <label class="pv-option"><input type="checkbox" name="ageGroups" value="13–17 years"><span>13–17 years</span></label>
                    </div>
                  </fieldset>

                  <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                    <legend class="pv-label">Would you like your children to participate in Children's Church?</legend>
                    <div class="pv-options">
                      <label class="pv-option"><input type="radio" name="childrensChurch" value="Yes"><span>Yes</span></label>
                      <label class="pv-option"><input type="radio" name="childrensChurch" value="No"><span>No</span></label>
                      <label class="pv-option"><input type="radio" name="childrensChurch" value="I would like more information"><span>I'd like more information.</span></label>
                    </div>
                  </fieldset>

                  <div class="pv-field pv-full">
                    <label for="pvFamilyRequirements">Special requirements or information</label>
                    <textarea id="pvFamilyRequirements" name="familyRequirements" placeholder="Let us know if there's anything we should prepare for (optional)"></textarea>
                  </div>
                </div>
              </div>
            </section>

            <!-- STEP 4: ADDITIONAL INFORMATION -->
            <section class="pv-step" data-pv-step="3">
              <div class="pv-step-heading">
                <h3>Anything else we should know?</h3>
                <span>04 / 05</span>
              </div>

              <div class="pv-grid">
                <div class="pv-field pv-full">
                  <label for="pvHeard">How did you hear about our church?</label>
                  <select id="pvHeard" name="heardFrom">
                    <option value="">Select an option</option>
                    <option>Friend or Family</option>
                    <option>Social Media</option>
                    <option>Google Search</option>
                    <option>Church Website</option>
                    <option>YouTube</option>
                    <option>Church Member Invitation</option>
                    <option>Other</option>
                  </select>
                </div>

                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                  <legend class="pv-label">Is there anything specific you would like us to assist you with?</legend>
                  <div class="pv-options">
                    <label class="pv-option"><input type="checkbox" name="assistance" value="Directions to the church"><span>Directions to the church</span></label>
                    <label class="pv-option"><input type="checkbox" name="assistance" value="Information about the service"><span>Information about the service</span></label>
                    <label class="pv-option"><input type="checkbox" name="assistance" value="Children's Church information"><span>Children's Church information</span></label>
                    <label class="pv-option"><input type="checkbox" name="assistance" value="Speaking with a church representative"><span>Speaking with a church representative</span></label>
                    <label class="pv-option"><input type="checkbox" name="assistance" value="Other"><span>Other</span></label>
                  </div>
                </fieldset>

                <div class="pv-field pv-full">
                  <label for="pvPrayer">Prayer Request</label>
                  <textarea id="pvPrayer" name="prayerRequest" placeholder="Is there anything you would like us to pray with you about? (Optional)"></textarea>
                </div>

                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                  <legend class="pv-label">Would you like someone from our welcome team to contact you before your visit?</legend>
                  <div class="pv-options">
                    <label class="pv-option"><input type="radio" name="welcomeContact" value="Yes"><span>Yes, please contact me.</span></label>
                    <label class="pv-option"><input type="radio" name="welcomeContact" value="No"><span>No, thank you.</span></label>
                  </div>
                </fieldset>

                <div class="pv-field pv-full">
                  <label for="pvComments">Additional Comments or Questions</label>
                  <textarea id="pvComments" name="additionalComments" placeholder="Anything else you'd like us to know? (Optional)"></textarea>
                </div>
              </div>
            </section>

            <!-- STEP 5: CONSENT -->
            <section class="pv-step" data-pv-step="4">
              <div class="pv-step-heading">
                <h3>One last thing</h3>
                <span>05 / 05</span>
              </div>

              <div class="pv-grid">
                <fieldset class="pv-field pv-full" style="border:0;padding:0;margin:0">
                  <legend class="pv-label">May we contact you regarding your planned visit and provide relevant church updates? <span class="pv-required">*</span></legend>
                  <div class="pv-options">
                    <label class="pv-option"><input type="radio" name="communicationConsent" value="Yes, I agree" required><span>Yes, I agree.</span></label>
                    <label class="pv-option"><input type="radio" name="communicationConsent" value="No, I do not agree"><span>No, I do not agree.</span></label>
                  </div>
                  <div class="pv-error" data-error-for="communicationConsent"></div>
                </fieldset>

                <div class="pv-field pv-full">
                  <label class="pv-option" style="align-items:center">
                    <input id="pvInformationConfirm" type="checkbox" name="informationConfirmation" value="Yes" required>
                    <span>I confirm that the information provided is accurate. <span class="pv-required">*</span></span>
                  </label>
                  <div class="pv-error" data-error-for="pvInformationConfirm"></div>
                </div>
              </div>
            </section>

            <div class="pv-submit-error" id="pvSubmitError" role="alert"></div>

            <div class="pv-footer">
              <button type="button" class="pv-button pv-button-secondary" id="pvBack">Back</button>
              <button type="button" class="pv-button pv-button-primary" id="pvNext">Continue <span>→</span></button>
              <button type="submit" class="pv-button pv-button-primary" id="pvSubmit" style="display:none">Submit Registration <span>↗</span></button>
            </div>
          </form>

          <!-- SUCCESS SCREEN -->
          <div class="pv-success" id="pvSuccess" role="status" aria-live="polite">
            <div class="pv-check" aria-hidden="true">✓</div>

            <div class="pv-eyebrow">Your visit is on our calendar</div>

            <h2 id="pvSuccessTitle">We're expecting you!</h2>

            <p class="pv-success-copy" id="pvSuccessCopy">
              Thank you for letting us know you're coming. We're excited to welcome you and look forward to sharing a wonderful time of worship and fellowship with you.
            </p>

            <div class="pv-confirmation-card">
              <div>
                <span>Name</span>
                <strong id="pvSuccessName">—</strong>
              </div>
              <div>
                <span>Visit Date</span>
                <strong id="pvSuccessDate">—</strong>
              </div>
              <div>
                <span>Service</span>
                <strong id="pvSuccessService">—</strong>
              </div>
              <div>
                <span>Welcome Team</span>
                <strong>Looks forward to receiving you</strong>
              </div>
            </div>

            <button type="button" class="pv-button pv-button-primary" id="pvSuccessClose">Close</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    setMinimumVisitDate();

    document.getElementById("pvClose").addEventListener("click", closeModal);
    document.getElementById("pvSuccessClose").addEventListener("click", closeModal);
    document.getElementById("pvBack").addEventListener("click", previousStep);
    document.getElementById("pvNext").addEventListener("click", nextStep);
    document.getElementById("pvForm").addEventListener("submit", submitForm);

    overlay.addEventListener("mousedown", function (event) {
      if (event.target === overlay) closeModal();
    });

    setupConditionalFields();
    setupInputHelpers();
    updateStep();
  }

  function setMinimumVisitDate() {
    var dateInput = document.getElementById("pvVisitDate");
    var today = new Date();
    var offset = today.getTimezoneOffset() * 60000;

    dateInput.min = new Date(today.getTime() - offset)
      .toISOString()
      .split("T")[0];
  }

  function setupInputHelpers() {
    var whatsapp = document.getElementById("pvWhatsapp");
    var phone = document.getElementById("pvPhone");
    var sameCheckbox = document.getElementById("pvWhatsappSame");

    sameCheckbox.addEventListener("change", function () {
      whatsapp.value = this.checked ? phone.value : "";
      whatsapp.disabled = this.checked;
    });

    phone.addEventListener("input", function () {
      if (sameCheckbox.checked) {
        whatsapp.value = this.value;
      }
    });

    // Remove field error styling as the visitor corrects an input.
    document.getElementById("pvForm").addEventListener("input", function (event) {
      clearFieldError(event.target);
    });

    document.getElementById("pvForm").addEventListener("change", function (event) {
      clearFieldError(event.target);
    });
  }

  function setupConditionalFields() {
    var service = document.getElementById("pvService");
    var serviceWrap = document.getElementById("pvServiceOtherWrap");
    var serviceOther = document.getElementById("pvServiceOther");

    service.addEventListener("change", function () {
      var visible = this.value === "Other";

      serviceWrap.classList.toggle("pv-visible", visible);
      serviceOther.required = visible;

      if (!visible) {
        serviceOther.value = "";
        clearFieldError(serviceOther);
      }
    });

    document.querySelectorAll('input[name="bringingChildren"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        var visible = this.value === "Yes";
        var childrenWrap = document.getElementById("pvChildrenQuestions");
        var childCount = document.getElementById("pvChildCount");

        childrenWrap.classList.toggle("pv-visible", visible);
        childCount.required = visible;

        if (!visible) {
          childrenWrap.querySelectorAll("input, textarea").forEach(function (field) {
            if (field.type === "radio" || field.type === "checkbox") {
              field.checked = false;
            } else {
              field.value = "";
            }
            clearFieldError(field);
          });
        }
      });
    });
  }

  function openModal(event) {
    if (event) event.preventDefault();

    createModal();

    var overlay = document.getElementById("planVisitOverlay");

    if (isOpen) return;

    if (hasSubmittedSuccessfully) {
      resetAfterSuccess();
    }

    previousScroll = window.scrollY;
    previousOpener = event && event.target
      ? event.target.closest("a, button, [data-plan-visit]")
      : document.activeElement;

    isOpen = true;

    document.body.classList.add("pv-lock-scroll");
    overlay.classList.add("pv-open");
    overlay.setAttribute("aria-hidden", "false");

    window.setTimeout(function () {
      var activeStep = document.querySelector('.pv-step[data-pv-step="' + currentStep + '"]');
      var firstField = activeStep
        ? activeStep.querySelector("input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])")
        : null;

      if (firstField) firstField.focus();
      else document.getElementById("pvClose").focus();
    }, 330);
  }

  function closeModal() {
    var overlay = document.getElementById("planVisitOverlay");

    if (!overlay || !isOpen) return;

    isOpen = false;
    overlay.classList.remove("pv-open");
    overlay.setAttribute("aria-hidden", "true");

    document.body.classList.remove("pv-lock-scroll");

    window.setTimeout(function () {
      window.scrollTo(0, previousScroll);

      if (previousOpener && typeof previousOpener.focus === "function") {
        previousOpener.focus();
      }
    }, 300);
  }

  function resetAfterSuccess() {
    var form = document.getElementById("pvForm");

    form.reset();

    document.getElementById("pvForm").style.display = "block";
    document.querySelector(".pv-progress").style.display = "grid";
    document.querySelector(".pv-header").style.display = "block";

    document.getElementById("pvSuccess").classList.remove("pv-active");
    document.getElementById("pvWhatsapp").disabled = false;

    document.getElementById("pvServiceOtherWrap").classList.remove("pv-visible");
    document.getElementById("pvServiceOther").required = false;

    document.getElementById("pvChildrenQuestions").classList.remove("pv-visible");
    document.getElementById("pvChildCount").required = false;

    document.getElementById("pvSubmitError").classList.remove("pv-show");
    document.getElementById("pvSubmitError").textContent = "";

    form.querySelectorAll(".pv-invalid").forEach(function (field) {
      field.classList.remove("pv-invalid");
    });

    form.querySelectorAll(".pv-error").forEach(function (error) {
      error.textContent = "";
    });

    document.getElementById("pvSubmissionId").value = "";

    currentStep = 0;
    hasSubmittedSuccessfully = false;

    updateStep();
  }

  function updateStep() {
    document.querySelectorAll(".pv-step").forEach(function (step) {
      step.classList.toggle(
        "pv-active",
        Number(step.getAttribute("data-pv-step")) === currentStep
      );
    });

    document.querySelectorAll("[data-pv-progress]").forEach(function (step) {
      var index = Number(step.getAttribute("data-pv-progress"));

      step.classList.toggle("pv-active", index === currentStep);
      step.classList.toggle("pv-complete", index < currentStep);
      step.setAttribute("aria-current", index === currentStep ? "step" : "false");
    });

    var back = document.getElementById("pvBack");
    var next = document.getElementById("pvNext");
    var submit = document.getElementById("pvSubmit");

    back.style.visibility = currentStep === 0 ? "hidden" : "visible";

    next.style.display = currentStep === stepNames.length - 1
      ? "none"
      : "inline-flex";

    submit.style.display = currentStep === stepNames.length - 1
      ? "inline-flex"
      : "none";

    var body = document.querySelector(".pv-body");
    if (body) body.scrollTop = 0;

    var errorBox = document.getElementById("pvSubmitError");
    if (errorBox) {
      errorBox.classList.remove("pv-show");
      errorBox.textContent = "";
    }
  }

  function previousStep() {
    if (currentStep > 0 && !isSubmitting) {
      currentStep -= 1;
      updateStep();
    }
  }

  function clearFieldError(field) {
    if (!field) return;

    var wrapper = field.closest(".pv-field");
    if (wrapper) {
      wrapper.classList.remove("pv-invalid");

      var error = wrapper.querySelector(".pv-error");
      if (error) error.textContent = "";
    }
  }

  function setError(fieldOrName, message) {
    var field = typeof fieldOrName === "string"
      ? document.querySelector('[name="' + fieldOrName + '"]') ||
        document.getElementById(fieldOrName)
      : fieldOrName;

    if (!field) return;

    var wrapper = field.closest(".pv-field") ||
      field.closest("fieldset") ||
      field.parentElement;

    if (wrapper) wrapper.classList.add("pv-invalid");

    var error = wrapper ? wrapper.querySelector(".pv-error") : null;

    if (!error && typeof fieldOrName === "string") {
      error = document.querySelector('[data-error-for="' + fieldOrName + '"]');
    }

    if (error) error.textContent = message;
  }

  function clearErrors(step) {
    step.querySelectorAll(".pv-invalid").forEach(function (field) {
      field.classList.remove("pv-invalid");
    });

    step.querySelectorAll(".pv-error").forEach(function (error) {
      error.textContent = "";
    });
  }

  function validatePhone(value) {
    var digits = value.replace(/\D/g, "");
    return digits.length >= 7 && digits.length <= 15;
  }

  function validateStep(step) {
    clearErrors(step);

    var valid = true;
    var processedRadioGroups = {};

    var fields = step.querySelectorAll(
      "input[required], select[required], textarea[required]"
    );

    fields.forEach(function (field) {
      // Validate each radio group once, rather than once per radio.
      if (field.type === "radio") {
        if (processedRadioGroups[field.name]) return;

        processedRadioGroups[field.name] = true;

        var radioGroup = step.querySelectorAll(
          'input[name="' + field.name + '"]'
        );

        var checked = Array.prototype.some.call(radioGroup, function (radio) {
          return radio.checked;
        });

        if (!checked) {
          setError(field.name, "Please select an option.");
          valid = false;
        }

        return;
      }

      if (field.type === "checkbox") {
        if (!field.checked) {
          setError(field.id || field.name, "Please confirm this to continue.");
          valid = false;
        }

        return;
      }

      if (!field.value.trim()) {
        setError(field.id || field.name, "This field is required.");
        valid = false;
        return;
      }

      if (
        field.type === "email" &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value.trim())
      ) {
        setError(field.id || field.name, "Enter a valid email address.");
        valid = false;
        return;
      }

      if (field.type === "tel" && !validatePhone(field.value)) {
        setError(field.id || field.name, "Enter a valid phone number.");
        valid = false;
        return;
      }

      if (field.type === "date" && field.value < field.min) {
        setError(field.id || field.name, "Please choose today or a future date.");
        valid = false;
        return;
      }

      if (field.type === "number") {
        var number = Number(field.value);
        var min = Number(field.min || 0);
        var max = field.max ? Number(field.max) : Infinity;

        if (!Number.isFinite(number) || number < min || number > max) {
          setError(field.id || field.name, "Enter a valid number.");
          valid = false;
        }
      }
    });

    var firstInvalid = step.querySelector(
      ".pv-invalid input, .pv-invalid select, .pv-invalid textarea"
    );

    if (firstInvalid) firstInvalid.focus();

    return valid;
  }

  function nextStep() {
    if (isSubmitting) return;

    var step = document.querySelector(
      '.pv-step[data-pv-step="' + currentStep + '"]'
    );

    if (!validateStep(step)) return;

    if (currentStep < stepNames.length - 1) {
      currentStep += 1;
      updateStep();
    }
  }

  function checkedValues(form, name) {
    return Array.prototype.map.call(
      form.querySelectorAll('input[name="' + name + '"]:checked'),
      function (input) {
        return input.value;
      }
    ).join(", ");
  }

  function radioValue(form, name) {
    var checked = form.querySelector(
      'input[name="' + name + '"]:checked'
    );

    return checked ? checked.value : "";
  }

  function makeSubmissionId() {
    if (window.crypto && window.crypto.randomUUID) {
      return window.crypto.randomUUID();
    }

    return "PV-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  }

  function submitForm(event) {
    event.preventDefault();

    if (isSubmitting) return;

    var form = document.getElementById("pvForm");
    var step = document.querySelector(
      '.pv-step[data-pv-step="' + currentStep + '"]'
    );

    if (!validateStep(step)) return;

    var submit = document.getElementById("pvSubmit");
    var errorBox = document.getElementById("pvSubmitError");

    errorBox.classList.remove("pv-show");
    errorBox.textContent = "";

    if (!PLAN_VISIT_ENDPOINT) {
      errorBox.textContent =
        "Submission is not connected yet. Please insert the deployed Google Apps Script endpoint URL in js/plan-visit.js.";

      errorBox.classList.add("pv-show");
      return;
    }

    // Reuse the same ID if a visitor retries a failed submission.
    var submissionId =
      document.getElementById("pvSubmissionId").value || makeSubmissionId();

    document.getElementById("pvSubmissionId").value = submissionId;

    var service = form.elements.service.value;

    // IMPORTANT: These property names are preserved for your existing backend.
    var payload = {
      submissionId: submissionId,
      fullName: form.elements.fullName.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      whatsapp: document.getElementById("pvWhatsapp").value.trim(),
      contactMethod: form.elements.contactMethod.value,
      firstVisit: radioValue(form, "firstVisit"),
      visitDate: form.elements.visitDate.value,
      serviceAttending: service === "Other"
        ? (form.elements.serviceOther.value.trim() || "Other")
        : service,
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
      informationConfirmation: form.elements.informationConfirmation.checked
        ? "Yes"
        : "No"
    };

    isSubmitting = true;
    submit.disabled = true;
    submit.textContent = "Submitting…";

    var controller = new AbortController();

    var timeoutId = window.setTimeout(function () {
      controller.abort();
    }, 30000);

    fetch(PLAN_VISIT_ENDPOINT, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      headers: {
        "Content-Type": "text/plain;charset=utf-8"
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
      .then(function (response) {
        return response.text().then(function (text) {
          if (response.status === 401 || response.status === 403) {
            throw new Error(
              "The Google Apps Script endpoint is not allowing public submissions. The deployment must be set to Anyone."
            );
          }

          if (!response.ok) {
            throw new Error("The server returned HTTP " + response.status + ".");
          }

          var result;

          try {
            result = JSON.parse(text);
          } catch (parseError) {
            if (/accounts\.google\.com|sign.?in/i.test(text)) {
              throw new Error(
                "The endpoint redirected to Google sign-in. Redeploy it with Who has access set to Anyone."
              );
            }

            throw new Error("The server did not return a readable confirmation.");
          }

          if (!result || result.success !== true) {
            throw new Error(
              result && result.message
                ? result.message
                : "Submission was not saved."
            );
          }

          return result;
        });
      })
      .then(function (result) {
        document.getElementById("pvSubmissionId").value =
          result.submissionId || submissionId;

        showSuccess(payload);
      })
      .catch(function (error) {
        var message = error && error.name === "AbortError"
          ? "The registration took too long. Please try again. If you continue to experience this problem, contact the church."
          : (error.message || "Please check your connection and try again.");

        errorBox.textContent = "We couldn't save your registration. " + message;
        errorBox.classList.add("pv-show");
      })
      .finally(function () {
        window.clearTimeout(timeoutId);

        isSubmitting = false;
        submit.disabled = false;
        submit.innerHTML = 'Submit Registration <span>↗</span>';
      });
  }

  function showSuccess(payload) {
    var firstName = payload.fullName.trim().split(/\s+/)[0] || "Friend";

    // Personalised greeting. textContent prevents HTML injection.
    document.getElementById("pvSuccessTitle").textContent =
      "Hi " + firstName + ", we're expecting you!";

    document.getElementById("pvSuccessCopy").textContent =
      "Thank you for planning your visit, " + firstName +
      ". We're excited to welcome you to The Still Waters Church. " +
      "Our welcome team looks forward to sharing a wonderful time of worship and fellowship with you.";

    document.getElementById("pvForm").style.display = "none";
    document.querySelector(".pv-progress").style.display = "none";
    document.querySelector(".pv-header").style.display = "none";

    var dateText = "—";

    if (payload.visitDate) {
      var date = new Date(payload.visitDate + "T12:00:00");

      dateText = date.toLocaleDateString(undefined, {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });
    }

    document.getElementById("pvSuccessName").textContent = firstName;
    document.getElementById("pvSuccessDate").textContent = dateText;
    document.getElementById("pvSuccessService").textContent =
      payload.serviceAttending || "—";

    document.getElementById("pvSuccess").classList.add("pv-active");

    hasSubmittedSuccessfully = true;

    // Move focus to the confirmation heading for keyboard users.
    document.getElementById("pvSuccessTitle").setAttribute("tabindex", "-1");
    document.getElementById("pvSuccessTitle").focus();
  }

  function isPlanVisitLink(link) {
    if (!link || link.tagName !== "A") return false;

    var text = (link.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

    return (
      text.indexOf("plan a visit") !== -1 ||
      text.indexOf("plan your visit") !== -1
    );
  }

  // Open the modal from existing Plan a Visit links or data attributes.
  document.addEventListener("click", function (event) {
    var link = event.target.closest
      ? event.target.closest("a")
      : null;

    var trigger = event.target.closest
      ? event.target.closest("[data-plan-visit]")
      : null;

    if (isPlanVisitLink(link) || trigger) {
      openModal(event);
    }
  });

  // Keyboard support: Escape closes the modal; Tab stays inside it.
  document.addEventListener("keydown", function (event) {
    if (!isOpen) return;

    if (event.key === "Escape") {
      closeModal();
      return;
    }

    if (event.key !== "Tab") return;

    var overlay = document.getElementById("planVisitOverlay");

    var focusable = overlay.querySelectorAll(
      'button:not([disabled]):not([style*="display: none"]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), a[href]'
    );

    var visibleFocusable = Array.prototype.filter.call(
      focusable,
      function (element) {
        return element.offsetWidth || element.offsetHeight ||
          element === document.activeElement;
      }
    );

    if (!visibleFocusable.length) return;

    var first = visibleFocusable[0];
    var last = visibleFocusable[visibleFocusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  createModal();

}());
