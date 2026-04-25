import { useState } from "react";
import StatusCard from "./StatusCard";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface IntegrationResult {
  service: string;
  status: "success" | "failed" | "skipped";
  message: string;
  timestamp: string;
  duration_ms: number | null;
}

interface OnboardingResponse {
  customer_id: number;
  customer_name: string;
  customer_email: string;
  overall_status: "complete" | "partial" | "failed";
  integrations: IntegrationResult[];
  triggered_at: string;
}

interface Props { onSuccess: () => void; }

const STEPS = [
  { label: "HubSpot CRM",        icon: "🟠", desc: "Creating CRM contact" },
  { label: "SendGrid Email",      icon: "📧", desc: "Sending welcome email" },
  { label: "Slack Notification",  icon: "💬", desc: "Posting team alert" },
];

export default function OnboardingForm({ onSuccess }: Props) {
  const [form, setForm] = useState({ name: "", email: "", company: "", phone: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OnboardingResponse | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.name.trim())    e.name    = "Full name is required";
    if (!form.email.trim())   e.email   = "Email address is required";
    else if (!/\S+@\S+\.\S+/.test(form.email)) e.email = "Enter a valid email";
    if (!form.company.trim()) e.company = "Company is required";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm(p => ({ ...p, [name]: value }));
    if (errors[name]) setErrors(p => ({ ...p, [name]: "" }));
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true); setApiError(null); setResult(null);
    try {
      const res = await fetch(`${API_BASE}/api/onboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const b = await res.json();
        throw new Error(b.detail || `Server error ${res.status}`);
      }
      const data: OnboardingResponse = await res.json();
      setResult(data);
      if (data.overall_status !== "failed") onSuccess();
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : "Unexpected error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const statusLabel = { complete: "All systems go", partial: "Partially complete", failed: "Onboarding failed" };

  return (
    <div>
      {/* Page header */}
      <div className="page-header">
        <div className="page-eyebrow">
          <span className="eyebrow-dot" />
          Customer Onboarding
        </div>
        <h1 className="page-title">Onboard a new customer</h1>
        <p className="page-subtitle">
          Triggers HubSpot, SendGrid, and Slack simultaneously — fully logged.
        </p>
      </div>

      <div className="of-layout">
        {/* ── Left: Form ── */}
        <div className="of-left">
          <div className="card">
            <div className="card-header">
              <div>
                <p className="card-title">Customer details</p>
                <p className="card-desc">Fill in the new customer's information below.</p>
              </div>
            </div>
            <div className="card-body">
              <div className="of-fields">
                <div className="of-row">
                  <div className="field">
                    <label className="field-label">Full name <sup>*</sup></label>
                    <input
                      className={`field-input${errors.name ? " field-error" : ""}`}
                      name="name" value={form.name} onChange={handleChange}
                      placeholder="e.g. Sai Krishna Kapa" disabled={loading}
                    />
                    {errors.name && <span className="field-err-msg">{errors.name}</span>}
                  </div>
                  <div className="field">
                    <label className="field-label">Email address <sup>*</sup></label>
                    <input
                      className={`field-input${errors.email ? " field-error" : ""}`}
                      name="email" type="email" value={form.email} onChange={handleChange}
                      placeholder="sai@company.com" disabled={loading}
                    />
                    {errors.email && <span className="field-err-msg">{errors.email}</span>}
                  </div>
                </div>
                <div className="of-row">
                  <div className="field">
                    <label className="field-label">Company <sup>*</sup></label>
                    <input
                      className={`field-input${errors.company ? " field-error" : ""}`}
                      name="company" value={form.company} onChange={handleChange}
                      placeholder="Acme Corporation" disabled={loading}
                    />
                    {errors.company && <span className="field-err-msg">{errors.company}</span>}
                  </div>
                  <div className="field">
                    <label className="field-label">Phone <span className="optional-tag">optional</span></label>
                    <input
                      className="field-input"
                      name="phone" value={form.phone} onChange={handleChange}
                      placeholder="+1 (555) 000-0000" disabled={loading}
                    />
                  </div>
                </div>

                {apiError && (
                  <div className="alert alert-error">
                    <span>⚠</span> {apiError}
                  </div>
                )}

                <button className="btn btn-primary full" onClick={handleSubmit} disabled={loading}>
                  {loading ? (
                    <><span className="spinner" /> Running integrations…</>
                  ) : (
                    <>
                      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="5,3 19,10 5,17 5,3"/><line x1="3" y1="10" x2="5" y2="10"/>
                      </svg>
                      Trigger onboarding
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Pipeline diagram */}
          <div className="pipeline-card">
            <p className="pipeline-label">Integration pipeline</p>
            <div className="pipeline-steps">
              {STEPS.map((step, i) => (
                <div key={step.label} className="pipeline-item">
                  <div className={`pipeline-node ${loading ? "pipeline-node--running" : ""}`}
                    style={{ animationDelay: `${i * 0.2}s` }}>
                    <span>{step.icon}</span>
                  </div>
                  <div className="pipeline-info">
                    <span className="pipeline-name">{step.label}</span>
                    <span className="pipeline-desc">{loading ? step.desc : "Ready"}</span>
                  </div>
                  {i < STEPS.length - 1 && <div className="pipeline-connector" />}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Right: Result ── */}
        <div className="of-right">
          {result ? (
            <div className="result-panel fade-up">
              <div className="result-top">
                <span className={`badge badge-${result.overall_status}`}>
                  <span className="bdot" /> {statusLabel[result.overall_status]}
                </span>
                <span className="result-id">#{result.customer_id}</span>
              </div>

              <div className="result-customer">
                <div className="rc-avatar">{result.customer_name.charAt(0).toUpperCase()}</div>
                <div>
                  <p className="rc-name">{result.customer_name}</p>
                  <p className="rc-email">{result.customer_email}</p>
                </div>
              </div>

              <div className="result-divider" />

              <p className="result-section-label">Integration results</p>
              <div className="result-cards">
                {result.integrations.map((r, i) => (
                  <StatusCard key={r.service} result={r} delay={i * 80} />
                ))}
              </div>

              {result.overall_status !== "failed" && (
                <p className="redirect-note">
                  <span className="spinner-sm" /> Redirecting to dashboard…
                </p>
              )}
            </div>
          ) : (
            <div className="result-placeholder">
              <div className="rp-inner">
                <div className="rp-icon">
                  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                    <path d="M14 2L2 8l12 6 12-6L14 2z" stroke="#9aa3b2" strokeWidth="1.5" strokeLinejoin="round"/>
                    <path d="M2 14l12 6 12-6" stroke="#9aa3b2" strokeWidth="1.5" strokeLinejoin="round"/>
                    <path d="M2 20l12 6 12-6" stroke="#c8cdd8" strokeWidth="1.5" strokeLinejoin="round"/>
                  </svg>
                </div>
                <p className="rp-title">Results will appear here</p>
                <p className="rp-body">Submit the form to trigger HubSpot, SendGrid, and Slack at the same time.</p>

                <div className="rp-services">
                  {STEPS.map(s => (
                    <div key={s.label} className="rp-service-chip">
                      <span>{s.icon}</span> {s.label}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .of-layout {
          display: grid;
          grid-template-columns: 1fr 420px;
          gap: 24px;
          align-items: start;
        }
        @media(max-width:960px){ .of-layout{ grid-template-columns:1fr; } }

        .of-left  { display: flex; flex-direction: column; gap: 16px; }
        .of-fields { display: flex; flex-direction: column; gap: 18px; }
        .of-row   { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        @media(max-width:600px){ .of-row{ grid-template-columns:1fr; } }

        .field-error { border-color: var(--danger) !important; }
        .field-error:focus { box-shadow: 0 0 0 3px rgba(239,68,68,0.12) !important; }
        .field-err-msg { font-size: 0.775rem; color: var(--danger); font-weight: 500; }
        .field-label sup { color: var(--danger); margin-left: 1px; }
        .optional-tag {
          font-size: 0.72rem; font-weight: 400; color: var(--gray-400);
          background: var(--gray-100); padding: 1px 6px; border-radius: 4px;
          margin-left: 6px; vertical-align: middle;
        }

        /* Pipeline */
        .pipeline-card {
          background: var(--white);
          border: 1px solid var(--gray-200);
          border-radius: var(--r-xl);
          padding: 20px 24px;
          box-shadow: var(--shadow-sm);
        }
        .pipeline-label {
          font-size: 0.775rem; font-weight: 600; color: var(--gray-500);
          text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 18px;
        }
        .pipeline-steps {
          display: flex; align-items: center; gap: 0;
        }
        .pipeline-item {
          display: flex; align-items: center; flex: 1; gap: 0;
        }
        .pipeline-item:last-child { flex: initial; }
        .pipeline-node {
          width: 44px; height: 44px; border-radius: 50%;
          background: var(--gray-50); border: 1.5px solid var(--gray-200);
          display: flex; align-items: center; justify-content: center;
          font-size: 1.1rem; flex-shrink: 0;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .pipeline-node--running {
          border-color: var(--blue-300, #93c5fd);
          box-shadow: 0 0 0 4px rgba(59,130,246,0.1);
          animation: node-pulse 1.2s ease-in-out infinite;
        }
        @keyframes node-pulse {
          0%,100% { box-shadow: 0 0 0 3px rgba(59,130,246,0.1); }
          50%      { box-shadow: 0 0 0 7px rgba(59,130,246,0.05); }
        }
        .pipeline-info {
          display: none;
        }
        .pipeline-connector {
          flex: 1; height: 1.5px; background: var(--gray-200); min-width: 20px;
        }

        /* Result panel */
        .result-panel {
          background: var(--white);
          border: 1px solid var(--gray-200);
          border-radius: var(--r-xl);
          box-shadow: var(--shadow-md);
          padding: 24px;
          display: flex; flex-direction: column; gap: 16px;
        }
        .result-top { display: flex; align-items: center; justify-content: space-between; }
        .result-id {
          font-family: var(--font-mono); font-size: 0.75rem;
          color: var(--gray-400); font-weight: 500;
        }
        .result-customer { display: flex; align-items: center; gap: 14px; }
        .rc-avatar {
          width: 44px; height: 44px; border-radius: 50%;
          background: var(--blue-600); color: #fff;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.1rem; font-weight: 800; flex-shrink: 0;
        }
        .rc-name { font-size: 1rem; font-weight: 700; color: var(--gray-900); letter-spacing: -0.015em; }
        .rc-email { font-size: 0.8125rem; color: var(--gray-400); }
        .result-divider { height: 1px; background: var(--gray-100); }
        .result-section-label {
          font-size: 0.775rem; font-weight: 600; color: var(--gray-500);
          text-transform: uppercase; letter-spacing: 0.04em;
        }
        .result-cards { display: flex; flex-direction: column; gap: 8px; }
        .redirect-note {
          display: flex; align-items: center; justify-content: center; gap: 8px;
          font-size: 0.8125rem; color: var(--gray-400);
          padding-top: 4px;
        }
        .spinner-sm {
          width: 12px; height: 12px;
          border: 1.5px solid var(--gray-300); border-top-color: var(--blue-500);
          border-radius: 50%; animation: spin 0.7s linear infinite; flex-shrink: 0;
        }

        /* Placeholder */
        .result-placeholder {
          background: var(--white);
          border: 1.5px dashed var(--gray-200);
          border-radius: var(--r-xl);
          display: flex; align-items: center; justify-content: center;
          min-height: 420px;
        }
        .rp-inner {
          display: flex; flex-direction: column; align-items: center;
          text-align: center; gap: 10px; padding: 40px 32px;
        }
        .rp-icon {
          width: 60px; height: 60px;
          background: var(--gray-50); border: 1px solid var(--gray-200);
          border-radius: var(--r-xl);
          display: flex; align-items: center; justify-content: center;
          margin-bottom: 6px;
        }
        .rp-title { font-size: 0.9375rem; font-weight: 700; color: var(--gray-700); }
        .rp-body  { font-size: 0.85rem; color: var(--gray-400); max-width: 240px; line-height: 1.55; }
        .rp-services {
          display: flex; flex-direction: column; gap: 6px; margin-top: 8px;
          width: 100%;
        }
        .rp-service-chip {
          display: flex; align-items: center; gap: 8px;
          background: var(--gray-50); border: 1px solid var(--gray-200);
          border-radius: var(--r-md);
          padding: 8px 14px;
          font-size: 0.85rem; font-weight: 600; color: var(--gray-600);
        }
      `}</style>
    </div>
  );
}
