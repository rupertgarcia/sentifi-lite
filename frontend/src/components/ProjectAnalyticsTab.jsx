import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, BarChart3 } from "lucide-react";
import { fetchProjectAnalytics } from "../api/analytics.api.js";
import { unwrap } from "../auth.js";

export const SEGMENTS = [
  { key: "positive", label: "Positive", color: "var(--success)" },
  { key: "negative", label: "Negative", color: "var(--error)" },
  { key: "neutral", label: "Neutral", color: "var(--text-secondary)" },
  { key: "troll", label: "Troll", color: "var(--warning)" },
  { key: "untagged", label: "Untagged", color: "var(--border-strong)" },
];

const pct = (n, total) => (total > 0 ? Math.round((n / total) * 1000) / 10 : 0);
const fmtPct = (n, total) => `${pct(n, total).toFixed(1)}%`;

function StackedBar({ counts, size = "lg" }) {
  const total = counts.total || 0;
  const summary = SEGMENTS.map((s) => `${s.label} ${fmtPct(counts[s.key] || 0, total)}`).join(", ");
  return (
    <div className={`stack-bar ${size}`} role="img" aria-label={total ? summary : "No comments"}>
      {total > 0 &&
        SEGMENTS.map((s) =>
          counts[s.key] ? (
            <span
              key={s.key}
              style={{ width: `${pct(counts[s.key], total)}%`, background: s.color }}
              title={`${s.label}: ${counts[s.key]} (${fmtPct(counts[s.key], total)})`}
            />
          ) : null
        )}
    </div>
  );
}

export default function ProjectAnalyticsTab({ projectId }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(unwrap(await fetchProjectAnalytics(projectId)));
    } catch {
      setError("Could not load analytics.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <div className="loading-block" role="status"><span className="spinner-ds" /> Loading analytics…</div>;
  }
  if (error) {
    return (
      <div className="alert-ds error" role="alert">
        <AlertCircle size={16} aria-hidden="true" />
        <span>{error} <button type="button" className="btn btn-link p-0 align-baseline" onClick={load}>Retry</button></span>
      </div>
    );
  }

  const totals = data?.totals || { total: 0, tagged: 0 };
  if (!totals.total) {
    return (
      <div className="card-ds empty-state">
        <span className="icon-wrap"><BarChart3 size={22} aria-hidden="true" /></span>
        <h3>No comments to analyze</h3>
        <p className="small-ds mb-0">Scrape a post into this project to see sentiment analytics.</p>
      </div>
    );
  }

  const completion = pct(totals.tagged, totals.total);

  return (
    <div className="d-flex flex-column gap-4">
      <section className="card-ds" aria-label="Sentiment distribution">
        <div className="d-flex justify-content-between align-items-baseline flex-wrap gap-2 mb-3">
          <h2 className="h3 mb-0">Sentiment distribution</h2>
          <span className="small-ds text-secondary-ds tabular">{totals.total} comments across {data.posts.length} posts</span>
        </div>
        <StackedBar counts={totals} />
        <ul className="legend list-unstyled mb-0 mt-3">
          {SEGMENTS.map((s) => (
            <li key={s.key}>
              <span className="swatch" style={{ background: s.color }} aria-hidden="true" />
              {s.label}
            </li>
          ))}
        </ul>
      </section>

      <div className="row g-3">
        {SEGMENTS.map((s) => (
          <div className="col-6 col-md-4 col-xl" key={s.key}>
            <div className="card-ds stat-tile h-100">
              <div className="tiny-ds text-muted-ds d-flex align-items-center gap-2">
                <span className="swatch" style={{ background: s.color }} aria-hidden="true" />
                {s.label.toUpperCase()}
              </div>
              <div className="stat-value tabular">{totals[s.key] || 0}</div>
              <div className="small-ds text-secondary-ds tabular">{fmtPct(totals[s.key] || 0, totals.total)}</div>
            </div>
          </div>
        ))}
      </div>

      <section className="card-ds" aria-label="Tagging completion">
        <div className="d-flex justify-content-between align-items-center mb-2">
          <h2 className="h3 mb-0">Tagging completion</h2>
          <span className="small-ds tabular text-secondary-ds">{totals.tagged} / {totals.total} tagged ({completion.toFixed(1)}%)</span>
        </div>
        <div
          className={`progress-ds${completion === 100 ? " complete" : ""}`}
          role="progressbar"
          aria-valuenow={Math.round(completion)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Tagging completion"
        >
          <span style={{ width: `${completion}%` }} />
        </div>
      </section>

      <section aria-label="Per-post breakdown">
        <h2 className="h3 mb-3">Per-post breakdown</h2>
        <div className="table-wrap">
          <div className="table-responsive">
            <table className="table-ds">
              <thead>
                <tr>
                  <th>Post</th>
                  <th style={{ minWidth: 200 }}>Distribution</th>
                  {SEGMENTS.map((s) => <th key={s.key} className="num">{s.label}</th>)}
                  <th className="num">Tagged</th>
                </tr>
              </thead>
              <tbody>
                {data.posts.map((p) => {
                  const go = () => navigate(`/projects/${projectId}/posts/${p.post_id}`);
                  return (
                    <tr key={p.post_id} onClick={go} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && go()}>
                      <td style={{ maxWidth: 320 }}>
                        <div className="text-truncate fw-medium">{p.content || p.author_name || "(No text content)"}</div>
                        <div className="text-truncate tiny-ds text-muted-ds mono">{p.post_url}</div>
                      </td>
                      <td><StackedBar counts={p} size="sm" /></td>
                      {SEGMENTS.map((s) => <td key={s.key} className="num">{p[s.key] || 0}</td>)}
                      <td className="num">{p.tagged}/{p.total}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
