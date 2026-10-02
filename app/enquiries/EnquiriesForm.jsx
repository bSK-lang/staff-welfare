'use client';

import { useState } from 'react';
import { api } from '@/src/lib/api';

const SUBJECTS = [
  'General Enquiry',
  'Membership Application',
  'Benefits Query',
  'Contribution Issues',
  'Complaint / Feedback',
  'Other',
];

export default function EnquiriesForm() {
  const [form, setForm] = useState({
    fullName: '', email: '', phone: '+233 ', subject: '', message: '',
  });
  const [errors,  setErrors]  = useState({});
  const [loading, setLoading] = useState(false);
  const [sent,    setSent]    = useState(false);

  const set = field => e => {
    setForm(f => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors(er => { const n = {...er}; delete n[field]; return n; });
  };

  function validate() {
    const e = {};
    if (!form.fullName.trim())  e.fullName = 'Please enter your full name.';
    if (!form.email.trim())     e.email    = 'Please enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) e.email = 'Please enter a valid email.';
    if (!form.subject)          e.subject  = 'Please select a subject.';
    if (!form.message.trim())   e.message  = 'Please enter your message.';
    else if (form.message.trim().length < 10) e.message = 'Message must be at least 10 characters.';
    return e;
  }

  async function submit(e) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    try {
      await api.post('/contact/submit', {
        full_name: form.fullName,
        email:     form.email,
        phone:     form.phone !== '+233 ' ? form.phone : undefined,
        subject:   form.subject,
        message:   form.message,
      });
      setSent(true);
    } catch (err) {
      setErrors({ submit: err.message });
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div style={{
        background: 'var(--success-bg)', border: '1px solid rgba(56,161,105,0.3)',
        borderRadius: 'var(--radius)', padding: 20, display: 'flex', gap: 12, alignItems: 'flex-start',
      }}>
        <i className="fa-solid fa-circle-check" style={{ color: 'var(--success)', fontSize: '1.25rem', marginTop: 2 }} />
        <div>
          <strong>Message Sent Successfully!</strong>
          <p style={{ fontSize: '0.875rem', marginTop: 4 }}>
            Thank you for getting in touch. We will respond within 2 working days.
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Contact form">
      {errors.submit && (
        <div style={{ background: 'var(--error-bg)', border: '1px solid var(--error)', color: 'var(--error)', padding: '12px 16px', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>
          {errors.submit}
        </div>
      )}

      <div className="form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="cFullName">
            Full Name <span className="required">*</span>
          </label>
          <input
            id="cFullName" className={`form-control${errors.fullName ? ' error' : ''}`}
            type="text" value={form.fullName} onChange={set('fullName')}
            placeholder="Your full name"
          />
          {errors.fullName && <div className="form-error visible">{errors.fullName}</div>}
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="cEmail">
            Email Address <span className="required">*</span>
          </label>
          <input
            id="cEmail" className={`form-control${errors.email ? ' error' : ''}`}
            type="email" value={form.email} onChange={set('email')}
            placeholder="your@email.com"
          />
          {errors.email && <div className="form-error visible">{errors.email}</div>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label className="form-label" htmlFor="cPhone">Phone Number</label>
          <input
            id="cPhone" className="form-control" type="tel"
            value={form.phone} onChange={set('phone')}
            placeholder="+233 243 129 246"
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="cSubject">
            Subject <span className="required">*</span>
          </label>
          <select
            id="cSubject" className={`form-control${errors.subject ? ' error' : ''}`}
            value={form.subject} onChange={set('subject')}
          >
            <option value="">Select a subject</option>
            {SUBJECTS.map(s => <option key={s}>{s}</option>)}
          </select>
          {errors.subject && <div className="form-error visible">{errors.subject}</div>}
        </div>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="cMessage">
          Message <span className="required">*</span>
        </label>
        <textarea
          id="cMessage" className={`form-control${errors.message ? ' error' : ''}`}
          rows={6} value={form.message} onChange={set('message')}
          placeholder="Please describe your enquiry in detail..."
        />
        {errors.message && <div className="form-error visible">{errors.message}</div>}
      </div>

      <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={loading}>
        {loading
          ? <><span className="spinner spinner-sm" style={{ borderTopColor: '#fff' }} /> Sending…</>
          : <><i className="fa-solid fa-paper-plane" /> Send Message</>}
      </button>
    </form>
  );
}
