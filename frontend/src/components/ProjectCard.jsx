import { Link } from "react-router-dom";
import { ArrowRight, Calendar, MessageSquare } from "lucide-react";

export function ProgressBar({ tagged = 0, total = 0 }) {
  const pct = total > 0 ? Math.round((tagged / total) * 100) : 0;
  return (
    <div
      className={`progress-ds${pct === 100 ? " complete" : ""}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`${pct}% tagged`}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function formatDate(value) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function ProjectCard({ project }) {
  const total = project.total_comments ?? 0;
  const tagged = project.tagged_comments ?? 0;
  const pct = total > 0 ? Math.round((tagged / total) * 100) : 0;

  return (
    <article className="card-ds hoverable h-100 d-flex flex-column">
      <div className="d-flex justify-content-between align-items-start gap-2">
        <h3 className="mb-1">{project.title}</h3>
        <span className={`badge-ds ${pct === 100 && total > 0 ? "badge-success" : "badge-neutral"}`}>
          {total === 0 ? "No data" : pct === 100 ? "Complete" : `${pct}% tagged`}
        </span>
      </div>
      <p className="small-ds text-secondary-ds mb-3">
        {project.description || "No description provided."}
      </p>

      <div className="mt-auto">
        <ProgressBar tagged={tagged} total={total} />
        <div className="d-flex justify-content-between small-ds text-secondary-ds mt-2">
          <span className="d-inline-flex align-items-center gap-1">
            <MessageSquare size={14} aria-hidden="true" />
            <span className="tabular">{tagged} / {total} comments tagged</span>
          </span>
          <span className="d-inline-flex align-items-center gap-1">
            <Calendar size={14} aria-hidden="true" />
            {formatDate(project.created_at)}
          </span>
        </div>

        <div className="card-section">
          <Link to={`/projects/${project.id}`} className="btn btn-secondary-ds w-100">
            Open project <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
