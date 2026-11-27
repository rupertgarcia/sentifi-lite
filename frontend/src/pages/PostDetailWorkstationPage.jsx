import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, ChevronRight, ExternalLink, MessageSquare } from "lucide-react";
import { fetchPostById, fetchPostComments, updateCommentSentiment } from "../api/comments.api.js";
import { unwrap } from "../auth.js";
import CommentTree, { countTree, updateNode } from "../components/CommentTree.jsx";
import { ProgressBar, formatDate } from "../components/ProjectCard.jsx";

export default function PostDetailWorkstationPage() {
  const { projectId, postId } = useParams();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [pendingIds, setPendingIds] = useState(() => new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [p, c] = await Promise.all([fetchPostById(postId), fetchPostComments(postId)]);
      setPost(unwrap(p));
      const data = unwrap(c);
      setComments(Array.isArray(data) ? data : []);
    } catch {
      setError("Could not load this post.");
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => { load(); }, [load]);

  const { total, tagged } = useMemo(() => countTree(comments), [comments]);

  const handleTag = async (commentId, sentiment) => {
    const snapshot = comments;
    setSaveError("");
    setComments((prev) => updateNode(prev, commentId, sentiment)); // optimistic
    setPendingIds((s) => new Set(s).add(commentId));
    try {
      await updateCommentSentiment(commentId, sentiment);
    } catch {
      setComments(snapshot);
      setSaveError("Could not save that tag. The change was reverted.");
    } finally {
      setPendingIds((s) => {
        const next = new Set(s);
        next.delete(commentId);
        return next;
      });
    }
  };

  return (
    <>
      <nav className="breadcrumb-ds" aria-label="Breadcrumb">
        <Link to="/projects">Projects</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link to={`/projects/${projectId}`}>Posts</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span>Workstation</span>
      </nav>

      {loading ? (
        <div className="loading-block" role="status"><span className="spinner-ds" /> Loading workstation…</div>
      ) : error ? (
        <div className="alert-ds error" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{error} <button type="button" className="btn btn-link p-0 align-baseline" onClick={load}>Retry</button></span>
        </div>
      ) : (
        <>
          <section className="card-ds mb-3">
            <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
              <div>
                <h1 className="h2 mb-1">{post?.author_name || "Post"}</h1>
                <div className="small-ds text-muted-ds">Scraped {formatDate(post?.scraped_at)}</div>
              </div>
              {post?.post_url && (
                <a href={post.post_url} target="_blank" rel="noreferrer" className="btn btn-secondary-ds">
                  <ExternalLink size={16} aria-hidden="true" /> View original
                </a>
              )}
            </div>
            <div className="card-section">
              <p className="mb-0" style={{ whiteSpace: "pre-wrap" }}>{post?.content || "(No text content)"}</p>
            </div>
          </section>

          <div className="sticky-progress">
            <div className="card-ds py-3 px-4">
              <div className="d-flex justify-content-between align-items-center mb-2 small-ds">
                <span className="d-inline-flex align-items-center gap-2 fw-medium">
                  {total > 0 && tagged === total
                    ? <CheckCircle2 size={16} className="text-success" aria-hidden="true" />
                    : <MessageSquare size={16} aria-hidden="true" />}
                  Tagging progress
                </span>
                <span className="tabular text-secondary-ds">{tagged} / {total} tagged</span>
              </div>
              <ProgressBar tagged={tagged} total={total} />
            </div>
          </div>

          {saveError && (
            <div className="alert-ds error mt-3" role="alert">
              <AlertCircle size={16} aria-hidden="true" /> <span>{saveError}</span>
            </div>
          )}

          <section className="mt-3" aria-label="Comments">
            {comments.length === 0 ? (
              <div className="card-ds empty-state">
                <span className="icon-wrap"><MessageSquare size={22} aria-hidden="true" /></span>
                <h3>No comments to tag</h3>
                <p className="small-ds mb-0">This post has no text comments.</p>
              </div>
            ) : (
              <CommentTree comments={comments} onTag={handleTag} pendingIds={pendingIds} />
            )}
          </section>
        </>
      )}
    </>
  );
}
