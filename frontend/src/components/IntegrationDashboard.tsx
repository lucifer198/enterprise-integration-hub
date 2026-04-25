import { useState, useEffect, useCallback } from "react";
import StatusCard from "./StatusCard";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface IntegrationLog {
  service: string;
  status: string;
  message: string;
  duration_ms: number | null;
  timestamp: string;
}

interface Customer {
  id: number;
  name: string;
  email: string;
  company: string;
  created_at: string;
  integrations: IntegrationLog[];
}

interface Stats {
  total_customers: number;
  total_api_calls: number;
  successful_calls: number;
  failed_calls: number;
  success_rate: number;
  avg_duration_ms: number;
}

export default function IntegrationDashboard() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Customer | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, sRes] = await Promise.all([
        fetch(`${API_BASE}/api/customers`),
        fetch(`${API_BASE}/api/dashboard/stats`),
      ]);
      const cData = await cRes.json();
      const sData = await sRes.json();
      setCustomers(cData);
      setStats(sData);
      if (cData.length > 0 && !selected) setSelected(cData[0]);
    } catch { /* show stale data */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const overallStatus = (logs: IntegrationLog[]) => {
    const s = new Set(logs.map(l => l.status));
    if (s.has("failed") && s.has("success")) return "partial";
    if (s.has("failed")) return "failed";
    return "complete";
  };

  return (
    <div>
      {/* Page header */}
      <div className="page-header" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <div className="page-eyebrow"><span className="eyebrow-dot" /> Integration Dashboard</div>
          <h1 className="page-title">Onboarding activity</h1>
          <p className="page-subtitle">Real-time status across all API integrations.</p>
        </div>
        <button className="btn btn-ghost" onClick={fetchData} disabled={loading} style={{ marginTop: 8 }}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 4v5h5M16 16v-5h-5"/><path d="M20.49 9A9 9 0 1 0 18 18"/>
          </svg>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="stats-grid fade-up">
          <StatCard icon="👥" label="Total Customers" value={stats.total_customers} iconClass="blue"
            sub="all time" />
          <StatCard icon="⚡" label="API Calls Made" value={stats.total_api_calls} iconClass="amber"
            sub={`${stats.successful_calls} succeeded`} />
          <StatCard icon="✅" label="Success Rate" value={`${stats.success_rate}%`} iconClass="green"
            sub={`${stats.failed_calls} failed`} />
          <StatCard icon="⏱" label="Avg Duration" value={`${stats.avg_duration_ms}ms`} iconClass="blue"
            sub="per API call" />
        </div>
      )}

      {/* Main table + detail */}
      <div className="db-body">
        {/* Customer table */}
        <div className="card">
          <div className="card-header">
            <div>
              <p className="card-title">Customers</p>
              <p className="card-desc">{customers.length} total records</p>
            </div>
          </div>

          {loading && customers.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">⏳</div>
              <p className="empty-title">Loading customers…</p>
            </div>
          ) : customers.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <p className="empty-title">No customers yet</p>
              <p className="empty-body">Use the Onboard Customer tab to add your first entry.</p>
            </div>
          ) : (
            <div className="db-table">
              {/* Table header */}
              <div className="tbl-head">
                <span>Customer</span>
                <span>Company</span>
                <span>Status</span>
                <span>Date</span>
              </div>
              {customers.map((c, i) => {
                const status = overallStatus(c.integrations);
                const isActive = selected?.id === c.id;
                return (
                  <div
                    key={c.id}
                    className={`tbl-row fade-up ${isActive ? "tbl-row--active" : ""}`}
                    style={{ animationDelay: `${i * 40}ms` }}
                    onClick={() => setSelected(c)}
                  >
                    <div className="tbl-customer">
                      <div className="tbl-avatar" style={{ background: AVATAR_COLORS[i % AVATAR_COLORS.length] }}>
                        {c.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="tbl-name">{c.name}</p>
                        <p className="tbl-email">{c.email}</p>
                      </div>
                    </div>
                    <span className="tbl-company">{c.company}</span>
                    <span>
                      <span className={`badge badge-${status}`}>
                        <span className="bdot" /> {status}
                      </span>
                    </span>
                    <span className="tbl-date">
                      {new Date(c.created_at).toLocaleDateString([], { month: "short", day: "numeric" })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Detail panel */}
        <div className="card db-detail">
          {selected ? (
            <>
              <div className="card-header" style={{ flexDirection: "column", alignItems: "flex-start", gap: 12 }}>
                <div className="detail-top">
                  <div className="detail-avatar">
                    {selected.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="card-title" style={{ fontSize: "1rem" }}>{selected.name}</p>
                    <p className="card-desc">{selected.email}</p>
                    <p className="card-desc" style={{ marginTop: 2 }}>{selected.company}</p>
                  </div>
                </div>
              </div>
              <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <p className="detail-section-label">Integration logs</p>
                {selected.integrations.map((log, i) => (
                  <StatusCard key={`${log.service}-${log.timestamp}`} result={log as any} delay={i * 70} />
                ))}
                <div className="detail-meta">
                  <span>Onboarded</span>
                  <span>{new Date(selected.created_at).toLocaleString()}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">👆</div>
              <p className="empty-title">Select a customer</p>
              <p className="empty-body">Click any row to view their integration logs.</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        .db-body {
          display: grid;
          grid-template-columns: 1fr 380px;
          gap: 20px;
          align-items: start;
        }
        @media(max-width:960px){ .db-body{ grid-template-columns:1fr; } }

        .db-table { overflow: hidden; }

        .tbl-head {
          display: grid;
          grid-template-columns: 2fr 1.2fr 1fr 0.7fr;
          padding: 10px 20px;
          background: var(--gray-50);
          border-bottom: 1px solid var(--gray-100);
          font-size: 0.75rem; font-weight: 600;
          color: var(--gray-400); text-transform: uppercase; letter-spacing: 0.04em;
        }

        .tbl-row {
          display: grid;
          grid-template-columns: 2fr 1.2fr 1fr 0.7fr;
          align-items: center;
          padding: 13px 20px;
          border-bottom: 1px solid var(--gray-100);
          cursor: pointer;
          transition: background 0.1s;
        }
        .tbl-row:last-child { border-bottom: none; }
        .tbl-row:hover { background: var(--gray-50); }
        .tbl-row--active { background: var(--blue-50) !important; }

        .tbl-customer { display: flex; align-items: center; gap: 12px; }
        .tbl-avatar {
          width: 34px; height: 34px; border-radius: 50%;
          color: #fff; display: flex; align-items: center; justify-content: center;
          font-size: 0.875rem; font-weight: 700; flex-shrink: 0;
        }
        .tbl-name  { font-size: 0.875rem; font-weight: 600; color: var(--gray-800); }
        .tbl-email { font-size: 0.775rem; color: var(--gray-400); }
        .tbl-company { font-size: 0.875rem; color: var(--gray-600); font-weight: 500; }
        .tbl-date { font-size: 0.8rem; color: var(--gray-400); font-family: var(--font-mono); }

        .db-detail { max-height: 680px; overflow-y: auto; }

        .detail-top { display: flex; align-items: center; gap: 14px; }
        .detail-avatar {
          width: 48px; height: 48px; border-radius: 50%;
          background: var(--blue-600); color: #fff;
          display: flex; align-items: center; justify-content: center;
          font-size: 1.2rem; font-weight: 800; flex-shrink: 0;
        }
        .detail-section-label {
          font-size: 0.75rem; font-weight: 600; color: var(--gray-400);
          text-transform: uppercase; letter-spacing: 0.05em;
        }
        .detail-meta {
          display: flex; justify-content: space-between;
          padding-top: 12px; border-top: 1px solid var(--gray-100);
          font-size: 0.775rem; color: var(--gray-400); font-family: var(--font-mono);
        }
      `}</style>
    </div>
  );
}

const AVATAR_COLORS = ["#2563eb","#7c3aed","#db2777","#059669","#d97706","#dc2626","#0891b2"];

function StatCard({ icon, label, value, iconClass, sub }: {
  icon: string; label: string; value: string | number; iconClass: string; sub?: string;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <div className={`stat-icon ${iconClass}`}>{icon}</div>
      </div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-change">{sub}</div>}
    </div>
  );
}
