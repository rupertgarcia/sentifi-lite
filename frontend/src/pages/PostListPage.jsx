import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AlertCircle, BarChart3, ChevronRight, FileText, Plus } from "lucide-react";
import { fetchProjectById, fetchProjectPosts } from "../api/projects.api.js";
import { unwrap } from "../auth.js";
import ScrapeModal from "../components/ScrapeModal.jsx";
import ProjectAnalyticsTab from "../components/ProjectAnalyticsTab.jsx";
import { ProgressBar, formatDate } from "../components/ProjectCard.jsx";

export default function PostListPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "analytics" ? "analytics" : "posts";
  const setTab = (t) => setParams(t === "posts" ? {} : { tab: t }, { replace: true });

  const [project, setProject] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showScrape, setShowScrape] = useState(false);
  const [analyticsKey, setAnalyticsKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, list] = await Promise.all([
        fetchProjectById(projectId),
        fetchProjectPosts(projectId),
      ]);
      setProject(unwrap(p));
      const data = unwrap(list);
      setPosts(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not load this project.");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => { load(); }, [load]);

  return (
    <>
      <nav className="breadcrumb-ds" aria-label="Breadcrumb">
        <Link to="/projects">Projects</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span>{project?.title || "Project"}</span>
      </nav>

      <div className="page-head">
        <div>
          <h1>{project?.title || "Posts"}</h1>
          <p>{project?.description || "Scraped posts in this project."}</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setShowScrape(true)}>
          <Plus size={16} aria-hidden="true" /> Scrape post
        </button>
      </div>

      <div className="tab-strip" role="tablist" aria-label="Project views">
        <button type="button" role="tab" aria-selected={tab === "posts"} className={`tab-btn${tab === "posts" ? " active" : ""}`} onClick={() => setTab("posts")}>
          <FileText size={16} aria-hidden="true" /> Posts
        </button>
        <button type="button" role="tab" aria-selected={tab === "analytics"} className={`tab-btn${tab === "analytics" ? " active" : ""}`} onClick={() => setTab("analytics")}>
          <BarChart3 size={16} aria-hidden="true" /> Analytics
        </button>
      </div>

      {tab === "analytics" ? (
        <ProjectAnalyticsTab key={analyticsKey} projectId={projectId} />
      ) : loading ? (
        <div className="loading-block" role="status"><span className="spinner-ds" /> Loading posts…</div>
      ) : error ? (
        <div className="alert-ds error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error} <button type="button" className="btn btn-link p-0 align-baseline" onClick={load}>Retry</button></span>
        </div>
      ) : posts.length === 0 ? (
        <div className="card-ds empty-state">
          <span className="icon-wrap"><FileText size={22} aria-hidden="true" /></span>
          <h3>No posts scraped yet</h3>
          <p className="small-ds mb-3">Paste a public Facebook post URL to import its comments.</p>
          <button type="button" className="btn btn-primary" onClick={() => setShowScrape(true)}>
            <Plus size={16} aria-hidden="true" /> Scrape post
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <div className="table-responsive">
            <table className="table-ds">
              <thead>
                <tr>
                  <th>Post</th>
                  <th>Author</th>
                  <th style={{ minWidth: 180 }}>Progress</th>
                  <th className="num">Comments</th>
                  <th>Scraped</th>
                </tr>
              </thead>
              <tbody>
                {posts.map((post) => {
                  const total = post.total_comments ?? 0;
                  const tagged = post.tagged_comments ?? 0;
                  const go = () => navigate(`/projects/${projectId}/posts/${post.id}`);
                  return (
                    <tr key={post.id} onClick={go} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && go()}>
                      <td style={{ maxWidth: 420 }}>
                        <div className="text-truncate fw-medium">{post.content || "(No text content)"}</div>
                        <div className="text-truncate tiny-ds text-muted-ds mono">{post.post_url}</div>
                      </td>
                      <td>{post.author_name || "—"}</td>
                      <td>
                        <ProgressBar tagged={tagged} total={total} />
                        <div className="tiny-ds text-muted-ds mt-1">
                          {total > 0 ? `${Math.round((tagged / total) * 100)}% tagged` : "No comments"}
                        </div>
                      </td>
                      <td className="num">{tagged} / {total}</td>
                      <td className="small-ds text-secondary-ds">{formatDate(post.scraped_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ScrapeModal
        show={showScrape}
        projectId={projectId}
        onClose={() => setShowScrape(false)}
        onScraped={() => { setShowScrape(false); setAnalyticsKey((k) => k + 1); load(); }}
      />
    </>
  );
}
