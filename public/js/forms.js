/* ========================================
   RMU Staff Welfare Fund - FORMS JS
   ======================================== */

'use strict';

/* ---- VALIDATION HELPERS ---- */
const Validate = {
  required: v => v.trim() !== '',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  phone: v => {
    // Ghana phone format: +233 followed by exactly 9 digits
    const cleaned = v.replace(/\s/g, '');
    return /^\+233\d{9}$/.test(cleaned);
  },
  minLength: (v, n) => v.trim().length >= n,
  maxLength: (v, n) => v.trim().length <= n,
  nin: v => /^\d{11}$/.test(v.replace(/\s/g, '')),
  fileType: (file, types) => types.includes(file.type),
  fileSize: (file, maxMB) => file.size <= maxMB * 1024 * 1024,
};

function showError(input, msg) {
  const group = input.closest('.form-group');
  if (!group) return;
  input.classList.add('error');
  input.classList.remove('success');
  let err = group.querySelector('.form-error');
  if (!err) { err = document.createElement('div'); err.className = 'form-error'; group.appendChild(err); }
  err.textContent = msg;
  err.classList.add('visible');
}

function showSuccess(input) {
  const group = input.closest('.form-group');
  if (!group) return;
  input.classList.remove('error');
  input.classList.add('success');
  const err = group.querySelector('.form-error');
  if (err) { err.textContent = ''; err.classList.remove('visible'); }
}

function clearValidation(input) {
  input.classList.remove('error', 'success');
  const group = input.closest('.form-group');
  if (group) {
    const err = group.querySelector('.form-error');
    if (err) { err.textContent = ''; err.classList.remove('visible'); }
  }
}

function validateField(input) {
  const val = input.value;
  const type = input.type;
  const required = input.hasAttribute('required') || input.dataset.required === 'true';

  if (required && !Validate.required(val)) {
    showError(input, input.dataset.errorRequired || 'This field is required.');
    return false;
  }
  if (val && type === 'email' && !Validate.email(val)) {
    showError(input, 'Please enter a valid email address.');
    return false;
  }
  if (val && input.dataset.type === 'phone' && !Validate.phone(val)) {
    showError(input, 'Phone number must be +233 followed by exactly 9 digits.');
    return false;
  }
  if (val && input.dataset.type === 'nin' && !Validate.nin(val)) {
    showError(input, 'NIN must be 11 digits.');
    return false;
  }
  if (val && input.dataset.minLength && !Validate.minLength(val, parseInt(input.dataset.minLength))) {
    showError(input, `Minimum ${input.dataset.minLength} characters required.`);
    return false;
  }
  if (required || val) showSuccess(input);
  return true;
}

function validateForm(form) {
  let valid = true;
  form.querySelectorAll('input[required], select[required], textarea[required], input[data-required], select[data-required]').forEach(input => {
    if (!validateField(input)) valid = false;
  });
  return valid;
}

// Attach blur validation to all form controls
document.addEventListener('focusout', e => {
  const t = e.target;
  if (t.matches('input, select, textarea') && t.closest('form')) {
    validateField(t);
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('input, select, textarea') && t.classList.contains('error')) {
    validateField(t);
  }
});

/* ---- MULTI-STEP FORM WIZARD ---- */
(function initWizard() {
  const form = document.getElementById('membership-form');
  if (!form) return;

  let currentStep = 1;
  const totalSteps = 4;

  function getStep(n) { return form.querySelector(`[data-step="${n}"]`); }
  function getIndicator(n) { return document.querySelector(`.step-indicator[data-step-num="${n}"]`); }

  function updateIndicators(step) {
    for (let i = 1; i <= totalSteps; i++) {
      const ind = getIndicator(i);
      if (!ind) continue;
      ind.classList.remove('active', 'completed');
      if (i < step) ind.classList.add('completed');
      else if (i === step) ind.classList.add('active');
      const circle = ind.querySelector('.step-circle');
      if (circle) {
        if (i < step) circle.innerHTML = '<i class="fa-solid fa-check" style="font-size:0.75rem"></i>';
        else circle.textContent = i;
      }
    }
  }

  function showStep(step) {
    for (let i = 1; i <= totalSteps; i++) {
      const s = getStep(i);
      if (s) s.classList.toggle('active', i === step);
    }
    updateIndicators(step);
    currentStep = step;
    window.scrollTo({ top: form.getBoundingClientRect().top + window.scrollY - 100, behavior: 'smooth' });
    updateProgressBar(step);
  }

  function updateProgressBar(step) {
    const bar = document.getElementById('form-progress-bar');
    if (bar) bar.style.width = `${((step - 1) / (totalSteps - 1)) * 100}%`;
  }

  function validateCurrentStep() {
    const stepEl = getStep(currentStep);
    if (!stepEl) return true;
    let valid = true;
    stepEl.querySelectorAll('input[required], select[required], textarea[required]').forEach(input => {
      if (!validateField(input)) valid = false;
    });
    // Checkbox required
    stepEl.querySelectorAll('input[type=checkbox][required]').forEach(cb => {
      if (!cb.checked) {
        showError(cb, 'You must check this box to proceed.');
        valid = false;
      } else showSuccess(cb);
    });
    return valid;
  }

  // Next buttons - allow navigation forward without validation
  form.querySelectorAll('[data-next-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (currentStep === 3) {
        // Generate review when moving to step 4
        generateReview();
      }
      // Allow moving forward without validation
      if (currentStep < totalSteps) showStep(currentStep + 1);
    });
  });

  // Prev buttons
  form.querySelectorAll('[data-prev-step]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (currentStep > 1) showStep(currentStep - 1);
    });
  });

  // Generate review
  function generateReview() {
    const review = document.getElementById('form-review');
    if (!review) return;
    const data = {};
    form.querySelectorAll('input:not([type=file]):not([type=checkbox]), select, textarea').forEach(input => {
      if (input.name && input.value) data[input.name] = input.value;
    });
    
    // Build full name from separate fields
    const fullName = [data.surname, data.firstName, data.otherNames].filter(Boolean).join(' ');
    
    const fields = {
      'Full Name': fullName || '—',
      'Date of Birth': data.dob || '—',
      'Gender': data.gender || '—',
      'Phone': data.phone || '—',
      'Email': data.email || '—',
      'Next of Kin': data.nokName || '—',
      'Next of Kin Phone': data.nokPhone || '—',
      'Next of Kin Relationship': data.nokRelationship || '—',
      'RMU Staff ID': data.employeeId || data.employee_id || '—',
      'Department/Unit': data.department || '—',
      'Job Title': data.jobTitle || data.job_title || '—',
      'Employment Type': data.employmentType || data.employment_type || '—',
      'Date of Employment': data.employmentDate || data.employment_date || '—',
      'Monthly Contribution': data.monthlyContribution ? `₵${data.monthlyContribution}` : '—',
      'Deduction Start Month': data.deductionStartMonth || '—',
    };
    let html = '<div class="review-grid">';
    Object.entries(fields).forEach(([k, v]) => {
      html += `<div class="review-item"><dt>${k}</dt><dd>${v}</dd></div>`;
    });
    html += '</div>';
    review.innerHTML = html;
  }

  // Validate all steps in the form
  function validateAllSteps() {
    let valid = true;
    let firstInvalidStep = null;
    
    // Check each step
    for (let step = 1; step <= totalSteps - 1; step++) { // Exclude review step (step 4)
      const stepEl = getStep(step);
      if (!stepEl) continue;
      
      let stepValid = true;
      
      // Validate required inputs
      stepEl.querySelectorAll('input[required], select[required], textarea[required]').forEach(input => {
        if (!validateField(input)) {
          stepValid = false;
          valid = false;
        }
      });
      
      // Validate required checkboxes
      stepEl.querySelectorAll('input[type=checkbox][required]').forEach(cb => {
        if (!cb.checked) {
          showError(cb, 'You must check this box to proceed.');
          stepValid = false;
          valid = false;
        } else {
          showSuccess(cb);
        }
      });
      
      // Track first invalid step
      if (!stepValid && firstInvalidStep === null) {
        firstInvalidStep = step;
      }
    }
    
    return { valid, firstInvalidStep };
  }

  // Submit
  const submitBtn = document.getElementById('form-submit');
  if (submitBtn) {
    submitBtn.addEventListener('click', async () => {
      // Validate all steps before submission
      const validation = validateAllSteps();
      
      if (!validation.valid) {
        // Show error message
        if (window.RSWF) {
          RSWF.toast.show('Incomplete Form', 'Please fill in all required fields before submitting.', 'error');
        }
        
        // Navigate to first invalid step
        if (validation.firstInvalidStep !== null) {
          showStep(validation.firstInvalidStep);
        }
        
        return;
      }

      submitBtn.disabled = true;
      submitBtn.innerHTML = '<span class="spinner spinner-sm"></span> Submitting...';

      try {
        // Collect form data
        const formData = new FormData(form);
        const data = {};
        
        // Convert FormData to JSON object
        formData.forEach((value, key) => {
          if (key !== 'passportPhoto' && key !== 'termsAgreed') {
            data[key] = value;
          }
        });

        // Submit to API
        const response = await fetch('/api/applications', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Failed to submit application');
        }

        // Show success with real reference number
        const successEl = document.getElementById('form-success');
        const formEl = document.getElementById('form-card');
        
        if (successEl) {
          successEl.classList.remove('hidden');
          const refEl = successEl.querySelector('.success-ref');
          if (refEl) refEl.textContent = result.referenceNumber;
        }
        if (formEl) formEl.classList.add('hidden');
        
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        if (window.RSWF) {
          RSWF.toast.show('Application Submitted!', 'Your application has been received successfully.', 'success');
        }

      } catch (error) {
        console.error('Submission error:', error);
        console.error('Error details:', error.message);
        submitBtn.disabled = false;
        submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit Application';
        
        // More specific error message
        let errorMessage = 'Unable to submit application. ';
        
        if (!navigator.onLine) {
          errorMessage += 'Please check your internet connection.';
        } else if (error.message.includes('Failed to fetch')) {
          errorMessage += 'Server is not responding. Please make sure the server is running.';
        } else {
          errorMessage += error.message || 'Please try again later.';
        }
        
        if (window.RSWF) {
          RSWF.toast.show('Submission Failed', errorMessage, 'error');
        } else {
          alert('Submission Failed: ' + errorMessage);
        }
      }
    });
  }

  showStep(1);
})();

/* ---- CONTACT FORM ---- */
(function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;
  
  // Auto-capitalize full name as user types
  const fullNameInput = form.querySelector('[name="fullName"]');
  if (fullNameInput) {
    fullNameInput.addEventListener('input', function(e) {
      // Capitalize first letter of each word
      const words = this.value.split(' ');
      const capitalized = words.map(word => {
        if (word.length > 0) {
          return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        }
        return word;
      }).join(' ');
      
      // Only update if different to avoid cursor jump
      if (this.value !== capitalized) {
        const cursorPos = this.selectionStart;
        this.value = capitalized;
        this.setSelectionRange(cursorPos, cursorPos);
      }
    });
  }
  
  // Email validation with custom message
  const emailInput = form.querySelector('[name="email"]');
  if (emailInput) {
    emailInput.addEventListener('invalid', function(e) {
      e.preventDefault();
      if (this.validity.typeMismatch || this.validity.patternMismatch) {
        this.setCustomValidity('Please enter a valid email address (e.g., name@example.com)');
      } else if (this.validity.valueMissing) {
        this.setCustomValidity('Email address is required');
      }
    });
    
    emailInput.addEventListener('input', function() {
      this.setCustomValidity(''); // Clear custom message on input
    });
  }
  
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (!validateForm(form)) {
      RSWF.toast.show('Please fix the errors', 'Fill in all required fields correctly.', 'error');
      return;
    }
    
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner spinner-sm"></span> Sending...';
    
    try {
      const formData = {
        fullName: form.querySelector('[name="fullName"]').value,
        email: form.querySelector('[name="email"]').value,
        phone: form.querySelector('[name="phone"]').value,
        subject: form.querySelector('[name="subject"]').value,
        message: form.querySelector('[name="message"]').value
      };
      
      const response = await fetch('/api/contact/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      
      const data = await response.json();
      
      if (response.ok) {
        form.reset();
        form.querySelectorAll('.form-control').forEach(clearValidation);
        RSWF.toast.show('Message Sent!', data.message || 'We will respond within 2 working days.', 'success');
      } else {
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Contact form error:', error);
      RSWF.toast.show('Error', error.message || 'Failed to send message. Please try again.', 'error');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Send Message';
    }
  });
})();

/* ---- LOGIN FORM ---- */
(function initLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  // Password toggle
  document.querySelectorAll('[data-toggle-password]').forEach(btn => {
    btn.addEventListener('click', () => {
      const inputId = btn.dataset.togglePassword;
      const input = document.getElementById(inputId);
      if (!input) return;
      if (input.type === 'password') {
        input.type = 'text';
        btn.innerHTML = '<i class="fa-solid fa-eye-slash"></i>';
      } else {
        input.type = 'password';
        btn.innerHTML = '<i class="fa-solid fa-eye"></i>';
      }
    });
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validateForm(form)) return;
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner spinner-sm"></span> Logging in...';
    setTimeout(() => {
      // Simulate login - redirect to dashboard
      window.location.href = '/staff';
    }, 1500);
  });

  // Forgot password
  const forgotLink = document.getElementById('forgot-password-link');
  const forgotModal = document.getElementById('forgot-password-modal');
  if (forgotLink && forgotModal) {
    forgotLink.addEventListener('click', e => {
      e.preventDefault();
      RSWF.modal.open('forgot-password-modal');
    });
  }
  const forgotForm = document.getElementById('forgot-password-form');
  if (forgotForm) {
    forgotForm.addEventListener('submit', e => {
      e.preventDefault();
      const emailInput = forgotForm.querySelector('input[type=email]');
      if (!validateField(emailInput)) return;
      const btn = forgotForm.querySelector('[type=submit]');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner spinner-sm"></span> Sending...';
      setTimeout(() => {
        RSWF.modal.close('forgot-password-modal');
        RSWF.toast.show('Reset Link Sent', 'Check your email for password reset instructions.', 'success');
        btn.disabled = false;
        btn.textContent = 'Send Reset Link';
        forgotForm.reset();
      }, 1500);
    });
  }
})();

/* ---- TEXT FORMATTING ---- */
(function initTextFormatting() {
  // Capitalize each word in name fields
  document.querySelectorAll('.text-capitalize').forEach(input => {
    input.addEventListener('input', function() {
      // Capitalize first letter of each word
      const words = this.value.split(' ');
      const capitalized = words.map(word => {
        if (word.length === 0) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      });
      this.value = capitalized.join(' ');
    });
  });
  
  // Convert to uppercase for staff ID fields
  document.querySelectorAll('.text-uppercase').forEach(input => {
    input.addEventListener('input', function() {
      this.value = this.value.toUpperCase();
    });
  });
})();

/* ---- PHONE NUMBER PREFIX ---- */
(function initPhonePrefix() {
  // Handle phone number fields with Ghana prefix
  document.querySelectorAll('input[type="tel"][data-type="phone"]').forEach(input => {
    const prefix = '+233 ';
    
    // Initialize with prefix if empty
    if (!input.value) {
      input.value = prefix;
    }
    
    // Handle focus - move cursor after prefix
    input.addEventListener('focus', function() {
      if (this.value === prefix) {
        setTimeout(() => {
          this.setSelectionRange(prefix.length, prefix.length);
        }, 0);
      }
    });
    
    // Handle input - prevent deletion of prefix and allow only digits
    input.addEventListener('input', function(e) {
      if (!this.value.startsWith(prefix)) {
        this.value = prefix;
      }
      
      // Remove any non-digit characters after the prefix
      const afterPrefix = this.value.substring(prefix.length);
      const digitsOnly = afterPrefix.replace(/\D/g, '');
      
      // Limit to 9 digits after prefix
      const limited = digitsOnly.substring(0, 9);
      this.value = prefix + limited;
      
      // Keep cursor after prefix if user tries to go before it
      if (this.selectionStart < prefix.length) {
        this.setSelectionRange(prefix.length, prefix.length);
      }
      
      // Validate and show error if needed
      validatePhoneInput(this);
    });
    
    // Handle keydown - prevent backspace/delete from removing prefix
    input.addEventListener('keydown', function(e) {
      if ((e.key === 'Backspace' || e.key === 'Delete') && this.selectionStart <= prefix.length) {
        e.preventDefault();
        this.setSelectionRange(prefix.length, prefix.length);
      }
    });
    
    // Handle click - don't allow cursor before prefix
    input.addEventListener('click', function() {
      if (this.selectionStart < prefix.length) {
        this.setSelectionRange(prefix.length, prefix.length);
      }
    });
    
    // Handle blur - validate phone number
    input.addEventListener('blur', function() {
      validatePhoneInput(this);
    });
  });
  
  // Phone validation function
  function validatePhoneInput(input) {
    const prefix = '+233 ';
    const phoneNumber = input.value.substring(prefix.length);
    
    // Clear previous validation
    clearValidation(input);
    
    if (phoneNumber.length === 0) {
      // Empty is handled by required validation
      return;
    }
    
    // Check if contains non-digits
    if (/\D/.test(phoneNumber)) {
      showError(input, 'Phone number must contain only digits.');
      return;
    }
    
    // Check if exactly 9 digits
    if (phoneNumber.length > 0 && phoneNumber.length < 9) {
      showError(input, 'Phone number must be exactly 9 digits.');
      return;
    }
    
    if (phoneNumber.length === 9) {
      showSuccess(input);
    }
  }
})();

/* ---- FILE UPLOAD ---- */
(function initFileUploads() {
  document.querySelectorAll('.file-upload-area').forEach(area => {
    const input = area.querySelector('input[type=file]');
    const preview = area.nextElementSibling;

    area.addEventListener('click', () => input?.click());
    area.addEventListener('dragover', e => { e.preventDefault(); area.classList.add('dragover'); });
    area.addEventListener('dragleave', () => area.classList.remove('dragover'));
    area.addEventListener('drop', e => {
      e.preventDefault();
      area.classList.remove('dragover');
      if (input && e.dataTransfer.files[0]) {
        handleFile(input, e.dataTransfer.files[0], area);
      }
    });

    input?.addEventListener('change', () => {
      if (input.files[0]) handleFile(input, input.files[0], area);
    });

    function handleFile(input, file, area) {
      const allowed = ['image/jpeg', 'image/png', 'application/pdf'];
      if (!allowed.includes(file.type)) {
        RSWF.toast.show('Invalid File', 'Please upload a JPG, PNG, or PDF file.', 'error');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        RSWF.toast.show('File Too Large', 'Maximum file size is 5MB.', 'error');
        return;
      }
      const previewEl = area.parentElement.querySelector('.file-preview');
      if (previewEl) {
        previewEl.innerHTML = `<i class="fa-solid fa-file text-primary"></i><span>${file.name}</span><span style="font-size:0.75rem;color:var(--text-light)">${(file.size/1024).toFixed(0)} KB</span><button type="button" class="remove-file" title="Remove"><i class="fa-solid fa-xmark"></i></button>`;
        previewEl.classList.remove('hidden');
        previewEl.querySelector('.remove-file').addEventListener('click', () => {
          input.value = '';
          previewEl.classList.add('hidden');
        });
      }
    }
  });
})();
