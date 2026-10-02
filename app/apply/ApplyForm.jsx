'use client';

import { useState, useCallback } from 'react';
import Link from 'next/link';
import { api } from '@/src/lib/api';

const STEPS = [
  { num: 1, label: 'Personal' },
  { num: 2, label: 'Employment' },
  { num: 3, label: 'Contributions' },
  { num: 4, label: 'Review' },
];

const BLANK = {
  // Step 1
  surname: '', otherNames: '', dob: '', gender: '',
  phone: '+233 ', email: '',
  nokName: '', nokPhone: '+233 ', nokRelationship: '',
  // Step 2
  employeeId: '', department: '', jobTitle: '',
  employmentType: '', employmentDate: '',
  // Step 3
  monthlyContribution: '',
  deductionStartMonth: '',
  agreeTerms: false,
};

function StepIndicator({ current }) {
  return (
    <div className="step-progress" style={{ marginBottom: 32 }}>
      {STEPS.map((s, i) => {
        const state = s.num < current ? 'completed' : s.num === current ? 'active' : '';
        return (
          <div key={s.num} className={`step-indicator ${state}`}>
            <div className="step-circle">
              {s.num < current
                ? <i className="fa-solid fa-check" style={{ fontSize: 16 }} />
                : s.num}
            </div>
            <div className="step-info">
              <span className="step-info-number">Step {s.num}</span>
              <span className="step-info-label">{s.label}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ProgressBar({ current }) {
  const pct = ((current - 1) / (STEPS.length - 1)) * 100;
  return (
    <div className="form-progress-wrapper">
      <div className="form-progress-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Field({ label, required, error, children }) {
  return (
    <div className="form-group">
      <label className="form-label">
        {label} {required && <span className="required">*</span>}
      </label>
      {children}
      {error && <div className="form-error visible">{error}</div>}
    </div>
  );
}

export default function ApplyForm() {
  const [step,    setStep]    = useState(1);
  const [form,    setForm]    = useState(BLANK);
  const [errors,  setErrors]  = useState({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null); // reference number

  const set = useCallback(
    field => e => {
      const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      setForm(f => ({ ...f, [field]: val }));
      if (errors[field]) setErrors(er => { const n = {...er}; delete n[field]; return n; });
    },
    [errors]
  );

  // ── Validation per step ───────────────────────────────────────────────────
  function validateStep(n) {
    const e = {};
    if (n === 1) {
      if (!form.surname.trim())        e.surname        = 'Please enter your surname.';
      if (!form.otherNames.trim())     e.otherNames     = 'Please enter your other names.';
      if (!form.dob)                   e.dob            = 'Please enter your date of birth.';
      if (!form.gender)                e.gender         = 'Please select your gender.';
      if (!form.phone.trim() || form.phone === '+233 ') e.phone = 'Please enter a valid phone number.';
      if (!form.email.trim())          e.email          = 'Please enter your email address.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Please enter a valid email address.';
      if (!form.nokName.trim())        e.nokName        = 'Please enter next of kin name.';
      if (!form.nokPhone.trim() || form.nokPhone === '+233 ') e.nokPhone = 'Please enter next of kin phone.';
      if (!form.nokRelationship)       e.nokRelationship= 'Please select a relationship.';
    }
    if (n === 2) {
      if (!form.employeeId.trim())     e.employeeId     = 'Please enter your RMU Staff ID.';
      if (!form.department.trim())     e.department     = 'Please enter your department.';
      if (!form.jobTitle.trim())       e.jobTitle       = 'Please enter your job title.';
      if (!form.employmentType)        e.employmentType = 'Please select your employment type.';
      if (!form.employmentDate)        e.employmentDate = 'Please enter your date of employment.';
    }
    if (n === 3) {
      const contrib = parseFloat(form.monthlyContribution);
      if (!form.monthlyContribution || isNaN(contrib) || contrib < 50)
        e.monthlyContribution = 'Please enter a monthly contribution of at least GHC 50.';
      if (!form.deductionStartMonth)   e.deductionStartMonth = 'Please select a start month.';
      if (!form.agreeTerms)            e.agreeTerms     = 'You must agree to the terms and conditions.';
    }
    return e;
  }

  function nextStep() {
    const e = validateStep(step);
    if (Object.keys(e).length) { setErrors(e); return; }
    setErrors({});
    setStep(s => s + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function prevStep() {
    setErrors({});
    setStep(s => s - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submit(e) {
    e.preventDefault();
    const allErrors = {
      ...validateStep(1),
      ...validateStep(2),
      ...validateStep(3),
    };
    if (Object.keys(allErrors).length) { setErrors(allErrors); return; }

    setLoading(true);
    try {
      const payload = {
        full_name:             `${form.surname} ${form.otherNames}`.trim(),
        date_of_birth:         form.dob,
        gender:                form.gender,
        phone:                 form.phone,
        email:                 form.email,
        nok_name:              form.nokName,
        nok_phone:             form.nokPhone,
        nok_relationship:      form.nokRelationship,
        employee_id:           form.employeeId,
        department:            form.department,
        job_title:             form.jobTitle,
        employment_type:       form.employmentType,
        employment_date:       form.employmentDate,
        monthly_contribution:  parseFloat(form.monthlyContribution),
        deduction_start_month: form.deductionStartMonth,
      };
      const res = await api.post('/applications', payload);
      setSuccess(res.reference || res.reference_number || 'SUBMITTED');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setErrors({ submit: err.message });
    } finally {
      setLoading(false);
    }
  }

  // ── Success state ─────────────────────────────────────────────────────────
  if (success) {
    return (
      <div className="form-card">
        <div className="success-state">
          <div className="success-icon"><i className="fa-solid fa-circle-check" /></div>
          <h2>Application Submitted!</h2>
          <p>Your membership application has been successfully submitted.</p>
          <div className="success-ref">{success}</div>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-light)', marginTop: 8 }}>
            Please save your reference number for tracking purposes.
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 32, flexWrap: 'wrap' }}>
            <Link href="/" className="btn btn-primary"><i className="fa-solid fa-house" /> Go to Homepage</Link>
            <Link href="/login" className="btn btn-outline"><i className="fa-solid fa-right-to-bracket" /> Member Login</Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Form ──────────────────────────────────────────────────────────────────
  const currentYear = new Date().getFullYear();
  const minStartMonth = new Date().toISOString().slice(0, 7);

  return (
    <div>
      <ProgressBar current={step} />
      <StepIndicator current={step} />

      {errors.submit && (
        <div style={{ background: 'var(--error-bg)', border: '1px solid var(--error)', color: 'var(--error)', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
          {errors.submit}
        </div>
      )}

      <form onSubmit={submit} noValidate>

        {/* ── STEP 1: PERSONAL ───────────────────────────────────────────── */}
        {step === 1 && (
          <div className="form-card">
            <div className="form-card-header">
              <h2><i className="fa-solid fa-user" style={{ color: 'var(--primary-light)' }} /> Personal Information</h2>
              <p>Please provide your personal details accurately as they appear on your official documents.</p>
            </div>
            <div className="form-card-body">
              <div className="form-row">
                <Field label="Surname" required error={errors.surname}>
                  <input className={`form-control${errors.surname ? ' error' : ''}`} type="text" value={form.surname} onChange={set('surname')} placeholder="e.g. Mensah" />
                </Field>
                <Field label="Other Names" required error={errors.otherNames}>
                  <input className={`form-control${errors.otherNames ? ' error' : ''}`} type="text" value={form.otherNames} onChange={set('otherNames')} placeholder="e.g. Kwame Eyram" />
                </Field>
              </div>
              <div className="form-row">
                <Field label="Date of Birth" required error={errors.dob}>
                  <input className={`form-control${errors.dob ? ' error' : ''}`} type="date" value={form.dob} onChange={set('dob')} max={`${currentYear - 18}-12-31`} />
                </Field>
                <Field label="Gender" required error={errors.gender}>
                  <select className={`form-control${errors.gender ? ' error' : ''}`} value={form.gender} onChange={set('gender')}>
                    <option value="">Select gender</option>
                    <option>Male</option><option>Female</option><option>Prefer not to say</option>
                  </select>
                </Field>
              </div>
              <div className="form-row">
                <Field label="Phone Number" required error={errors.phone}>
                  <input className={`form-control${errors.phone ? ' error' : ''}`} type="tel" value={form.phone} onChange={set('phone')} placeholder="+233 243 129 246" />
                </Field>
                <Field label="Email Address" required error={errors.email}>
                  <input className={`form-control${errors.email ? ' error' : ''}`} type="email" value={form.email} onChange={set('email')} placeholder="your.email@organisation.com" />
                </Field>
              </div>

              <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '20px 0' }} />
              <h4 style={{ fontSize: '0.9375rem', marginBottom: 16, color: 'var(--primary)' }}>
                <i className="fa-solid fa-user-shield" /> Next of Kin Details
              </h4>

              <div className="form-row">
                <Field label="Next of Kin Name" required error={errors.nokName}>
                  <input className={`form-control${errors.nokName ? ' error' : ''}`} type="text" value={form.nokName} onChange={set('nokName')} placeholder="Full name" />
                </Field>
                <Field label="Next of Kin Phone" required error={errors.nokPhone}>
                  <input className={`form-control${errors.nokPhone ? ' error' : ''}`} type="tel" value={form.nokPhone} onChange={set('nokPhone')} placeholder="+233 243 129 246" />
                </Field>
              </div>
              <Field label="Relationship" required error={errors.nokRelationship}>
                <select className={`form-control${errors.nokRelationship ? ' error' : ''}`} value={form.nokRelationship} onChange={set('nokRelationship')}>
                  <option value="">Select relationship</option>
                  <option>Spouse</option><option>Parent</option><option>Sibling</option><option>Child</option><option>Other</option>
                </select>
              </Field>
            </div>
            <div className="form-card-footer">
              <span />
              <button type="button" className="btn btn-primary" onClick={nextStep}>
                Next: Employment Details <i className="fa-solid fa-arrow-right" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 2: EMPLOYMENT ─────────────────────────────────────────── */}
        {step === 2 && (
          <div className="form-card">
            <div className="form-card-header">
              <h2><i className="fa-solid fa-briefcase" style={{ color: 'var(--primary-light)' }} /> Employment Details</h2>
              <p>Please provide your current employment information.</p>
            </div>
            <div className="form-card-body">
              <div className="form-row">
                <Field label="RMU Staff ID" required error={errors.employeeId}>
                  <input className={`form-control${errors.employeeId ? ' error' : ''}`} type="text" value={form.employeeId} onChange={set('employeeId')} placeholder="e.g. TME000" style={{ textTransform: 'uppercase' }} />
                </Field>
                <Field label="Department / Unit" required error={errors.department}>
                  <input className={`form-control${errors.department ? ' error' : ''}`} type="text" value={form.department} onChange={set('department')} placeholder="e.g. Finance & Accounts" />
                </Field>
              </div>
              <div className="form-row">
                <Field label="Job Title" required error={errors.jobTitle}>
                  <input className={`form-control${errors.jobTitle ? ' error' : ''}`} type="text" value={form.jobTitle} onChange={set('jobTitle')} placeholder="e.g. Senior Analyst" />
                </Field>
                <Field label="Employment Type" required error={errors.employmentType}>
                  <select className={`form-control${errors.employmentType ? ' error' : ''}`} value={form.employmentType} onChange={set('employmentType')}>
                    <option value="">Select type</option>
                    <option value="Full-Time Permanent">Full-Time Permanent</option>
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Contract (12+ months)">Contract (12+ months)</option>
                    <option value="Temporary">Temporary</option>
                  </select>
                </Field>
              </div>
              <Field label="Date of Employment" required error={errors.employmentDate}>
                <input className={`form-control${errors.employmentDate ? ' error' : ''}`} type="date" value={form.employmentDate} onChange={set('employmentDate')} max={new Date().toISOString().split('T')[0]} />
              </Field>
            </div>
            <div className="form-card-footer">
              <button type="button" className="btn btn-outline" onClick={prevStep}>
                <i className="fa-solid fa-arrow-left" /> Previous
              </button>
              <button type="button" className="btn btn-primary" onClick={nextStep}>
                Next: Contributions <i className="fa-solid fa-arrow-right" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: CONTRIBUTIONS ──────────────────────────────────────── */}
        {step === 3 && (
          <div className="form-card">
            <div className="form-card-header">
              <h2><i className="fa-solid fa-money-bill-transfer" style={{ color: 'var(--primary-light)' }} /> Monthly Contribution</h2>
              <p>Enter the amount you wish to contribute to the Fund every month.</p>
            </div>
            <div className="form-card-body">
              <Field label="Monthly Contribution Amount (GHC)" required error={errors.monthlyContribution}>
                <div style={{ position: 'relative' }}>
                  <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: 'var(--primary)', fontSize: '1rem', pointerEvents: 'none' }}>&#8373;</span>
                  <input
                    className={`form-control${errors.monthlyContribution ? ' error' : ''}`}
                    type="number" min="50" step="10"
                    style={{ paddingLeft: 36 }}
                    value={form.monthlyContribution}
                    onChange={set('monthlyContribution')}
                    placeholder="e.g. 200"
                  />
                </div>
                <div className="form-hint">Minimum contribution is GHC 50 per month.</div>
              </Field>

              <Field label="Deduction Start Month" required error={errors.deductionStartMonth}>
                <input
                  className={`form-control${errors.deductionStartMonth ? ' error' : ''}`}
                  type="month" min={minStartMonth}
                  value={form.deductionStartMonth}
                  onChange={set('deductionStartMonth')}
                />
                <div className="form-hint">The month your first monthly deduction will begin.</div>
              </Field>

              <div style={{ marginTop: 24, background: 'var(--bg-lighter)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 20 }}>
                <p style={{ fontSize: '0.875rem', marginBottom: 16, fontWeight: 600 }}>Contribution Summary</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', marginBottom: 8 }}>
                  <span style={{ color: 'var(--text-medium)' }}>Monthly Contribution</span>
                  <strong style={{ color: 'var(--primary)' }}>
                    {form.monthlyContribution ? `GHC ${parseFloat(form.monthlyContribution).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '—'}
                  </strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--text-medium)' }}>Annual Total (estimated)</span>
                  <strong style={{ color: 'var(--primary)' }}>
                    {form.monthlyContribution ? `GHC ${(parseFloat(form.monthlyContribution) * 12).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : '—'}
                  </strong>
                </div>
              </div>

              <label className="form-check" style={{ marginTop: 24 }}>
                <input type="checkbox" checked={form.agreeTerms} onChange={set('agreeTerms')} />
                <span className="form-check-label">
                  I have read and agree to the{' '}
                  <Link href="/terms-and-conditions" target="_blank" style={{ color: 'var(--primary-light)', fontWeight: 600 }}>Terms &amp; Conditions</Link>
                  {' '}and{' '}
                  <Link href="/privacy-policy" target="_blank" style={{ color: 'var(--primary-light)', fontWeight: 600 }}>Privacy Policy</Link>
                  . I confirm that all information provided is accurate and complete.
                </span>
              </label>
              {errors.agreeTerms && <div className="form-error visible">{errors.agreeTerms}</div>}
            </div>
            <div className="form-card-footer">
              <button type="button" className="btn btn-outline" onClick={prevStep}>
                <i className="fa-solid fa-arrow-left" /> Previous
              </button>
              <button type="button" className="btn btn-primary" onClick={nextStep}>
                Review Application <i className="fa-solid fa-arrow-right" />
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: REVIEW ─────────────────────────────────────────────── */}
        {step === 4 && (
          <div className="form-card">
            <div className="form-card-header">
              <h2><i className="fa-solid fa-clipboard-check" style={{ color: 'var(--primary-light)' }} /> Review Your Application</h2>
              <p>Please review your details carefully before submitting.</p>
            </div>
            <div className="form-card-body">
              {[
                {
                  title: 'Personal Information',
                  fields: [
                    ['Surname',          form.surname],
                    ['Other Names',      form.otherNames],
                    ['Date of Birth',    form.dob],
                    ['Gender',           form.gender],
                    ['Phone',            form.phone],
                    ['Email',            form.email],
                    ['Next of Kin',      form.nokName],
                    ['NOK Phone',        form.nokPhone],
                    ['Relationship',     form.nokRelationship],
                  ],
                },
                {
                  title: 'Employment Details',
                  fields: [
                    ['RMU Staff ID',     form.employeeId],
                    ['Department',       form.department],
                    ['Job Title',        form.jobTitle],
                    ['Employment Type',  form.employmentType],
                    ['Employment Date',  form.employmentDate],
                  ],
                },
                {
                  title: 'Contribution',
                  fields: [
                    ['Monthly Amount',   form.monthlyContribution ? `GHC ${parseFloat(form.monthlyContribution).toLocaleString()}` : '—'],
                    ['Start Month',      form.deductionStartMonth],
                  ],
                },
              ].map(section => (
                <div key={section.title} className="review-section">
                  <h4>{section.title}</h4>
                  <dl className="review-grid">
                    {section.fields.map(([label, value]) => (
                      <div key={label} className="review-item">
                        <dt>{label}</dt>
                        <dd>{value || '—'}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
            <div className="form-card-footer">
              <button type="button" className="btn btn-outline" onClick={prevStep}>
                <i className="fa-solid fa-arrow-left" /> Edit
              </button>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading
                  ? <><span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> Submitting…</>
                  : <><i className="fa-solid fa-paper-plane" /> Submit Application</>}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
