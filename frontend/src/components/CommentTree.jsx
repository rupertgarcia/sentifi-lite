import SentimentPill from "./SentimentPill.jsx";

export const isTagged = (c) => !!c.sentiment && c.sentiment !== "UNTAGGED";
const kids = (c) => c.replies || c.children || [];

export function countTree(nodes) {
  let total = 0;
  let tagged = 0;
  for (const n of nodes || []) {
    total += 1;
    if (isTagged(n)) tagged += 1;
    const sub = countTree(kids(n));
    total += sub.total;
    tagged += sub.tagged;
  }
  return { total, tagged };
}

export function updateNode(nodes, id, sentiment) {
  return (nodes || []).map((n) => {
    const key = n.replies ? "replies" : "children";
    return {
      ...n,
      sentiment: n.id === id ? sentiment : n.sentiment,
      [key]: updateNode(kids(n), id, sentiment),
    };
  });
}

function CommentNode({ comment, onTag, pendingIds }) {
  const replies = kids(comment);
  const tagged = isTagged(comment);
  return (
    <div className="comment-node">
      <div className={`comment-body${tagged ? ` tagged-${comment.sentiment}` : ""}`}>
        <div className="d-flex justify-content-between align-items-center gap-2">
          <span className="comment-author">{comment.author_name || "Unknown"}</span>
          <span className={`badge-ds ${tagged ? "badge-primary" : "badge-neutral"}`}>
            {tagged ? comment.sentiment : "Untagged"}
          </span>
        </div>
        <p className="comment-text">{comment.comment_text}</p>
        <SentimentPill
          value={comment.sentiment}
          disabled={pendingIds.has(comment.id)}
          onChange={(s) => onTag(comment.id, s)}
        />
      </div>

      {replies.length > 0 && (
        <div className="comment-children">
          {replies.map((r) => (
            <CommentNode key={r.id} comment={r} onTag={onTag} pendingIds={pendingIds} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CommentTree({ comments, onTag, pendingIds = new Set() }) {
  return (
    <div>
      {comments.map((c) => (
        <CommentNode key={c.id} comment={c} onTag={onTag} pendingIds={pendingIds} />
      ))}
    </div>
  );
}
