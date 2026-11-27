from typing import Dict, List, Optional, Tuple
from sqlalchemy import func
from sqlalchemy.orm import Session
from app import models


def recalc_post_counts(db: Session, post_id: str) -> Tuple[int, int]:
    """
    Single source of truth: derive total/tagged from the comments table and
    write them to the post row in one atomic UPDATE. Idempotent and safe under
    concurrent requests (no read-modify-write of a Python-side counter).
    """
    total, tagged = (
        db.query(func.count(models.Comment.id), func.count(models.Comment.sentiment))
        .filter(models.Comment.post_id == post_id)
        .one()
    )
    db.query(models.Post).filter(models.Post.id == post_id).update(
        {"total_comments": total, "tagged_comments": tagged},
        synchronize_session=False,
    )
    return total, tagged


def get_nested_comments(db: Session, post_id: str) -> List[dict]:
    rows = (
        db.query(models.Comment)
        .filter(models.Comment.post_id == post_id)
        .order_by(models.Comment.scraped_at.asc())
        .all()
    )

    node_lookup: Dict[str, dict] = {
        row.id: {
            "id": row.id,
            "post_id": row.post_id,
            "parent_comment_id": row.parent_comment_id,
            "author_name": row.author_name,
            "comment_text": row.comment_text,
            "sentiment": row.sentiment.value if row.sentiment else None,
            "scraped_at": row.scraped_at,
            "replies": [],
        }
        for row in rows
    }

    roots: List[dict] = []
    for row in rows:
        node = node_lookup[row.id]
        if row.parent_comment_id and row.parent_comment_id in node_lookup:
            node_lookup[row.parent_comment_id]["replies"].append(node)
        else:
            roots.append(node)

    return roots


def update_comment_sentiment(
    db: Session,
    comment_id: str,
    sentiment: models.SentimentEnum,
) -> Optional[models.Comment]:
    comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if not comment:
        return None

    comment.sentiment = sentiment
    db.flush()  # make the new value visible to the COUNT below
    recalc_post_counts(db, comment.post_id)

    db.commit()
    db.refresh(comment)
    return comment
