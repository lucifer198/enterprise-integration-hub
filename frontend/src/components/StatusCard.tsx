interface IntegrationResult {
  service: string;
  status: "success" | "failed" | "skipped";
  message: string;
  timestamp: string;
  duration_ms: number | null;
}

const SERVICE_META: Record<string, { icon: string; color: string }> = {
  "HubSpot CRM":        { icon: "🟠", color: "#ff7a59" },
  "SendGrid Email":     { icon: "📧", color: "#1a82e2" },
  "Slack Notification": { icon: "💬", color: "#4a154b" },
};

export default function StatusCard({ result, delay = 0 }: { result: IntegrationResult; delay?: number }) {
  const meta = SERVICE_META[result.service] ?? { icon: "🔌", color: "#6b7585" };
  const isSuccess = result.status === "success";
  const isFailed  = result.status === "failed";

  return (
    <div
      className="sc-root fade-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* Left accent bar */}
      <div
        className="sc-accent"
        style={{ background: isSuccess ? "var(--success)" : isFailed ? "var(--danger)" : "var(--warn)" }}
      />

      <div className="sc-body">
        {/* Header row */}
        <div className="sc-header">
          <div className="sc-service-row">
            <span className="sc-icon">{meta.icon}</span>
            <span className="sc-service-name">{result.service}</span>
          </div>
          <span className={`badge badge-${result.status}`}>
            <span className="bdot" />
            {result.status}
          </span>
        </div>

        {/* Message */}
        <p className="sc-message">{result.message}</p>

        {/* Footer */}
        <div className="sc-footer">
          <span className="sc-time">
            {new Date(result.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
          </span>
          {result.duration_ms !== null && (
            <span className="sc-duration">{result.duration_ms}ms</span>
          )}
        </div>
      </div>

      <style>{`
        .sc-root {
          display: flex;
          background: var(--white);
          border: 1px solid var(--gray-200);
          border-radius: var(--r-lg);
          box-shadow: var(--shadow-xs);
          overflow: hidden;
          transition: box-shadow 0.15s;
        }
        .sc-root:hover { box-shadow: var(--shadow-sm); }

        .sc-accent { width: 3px; flex-shrink: 0; }

        .sc-body { flex: 1; padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; }

        .sc-header {
          display: flex; align-items: center; justify-content: space-between; gap: 12px;
        }
        .sc-service-row { display: flex; align-items: center; gap: 8px; }
        .sc-icon { font-size: 1rem; line-height: 1; }
        .sc-service-name {
          font-size: 0.875rem; font-weight: 700; color: var(--gray-800);
          letter-spacing: -0.01em;
        }

        .sc-message {
          font-family: var(--font-mono);
          font-size: 0.76rem;
          color: var(--gray-500);
          line-height: 1.55;
          word-break: break-word;
        }

        .sc-footer {
          display: flex; align-items: center; justify-content: space-between;
          padding-top: 6px;
          border-top: 1px solid var(--gray-100);
        }
        .sc-time {
          font-family: var(--font-mono); font-size: 0.72rem; color: var(--gray-300);
        }
        .sc-duration {
          font-family: var(--font-mono); font-size: 0.72rem;
          color: var(--blue-600);
          background: var(--blue-50);
          padding: 1px 7px; border-radius: 4px; font-weight: 500;
        }
      `}</style>
    </div>
  );
}
