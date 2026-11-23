from typing import Dict, List, Optional
from sqlalchemy.orm import Session
from app import models


def _serialize_comment(comment: models.Comment, children_map: Dict[str, List[dict]]) -> dict:
    return {
        "id": comment.id,
        "post_id": comment.post_id,
        "parent_comment_id": comment.parent_comment_id,
        "author_name": comment.author_name,
        "comment_text": comment.comment_text,
        "sentiment": comment.sentiment.value if comment.sentiment else None,
        "scraped_at": comment.scraped_at,
        "replies": children_map.get(comment.id, []),
    }


def get_nested_comments(db: Session, post_id: str) -> List[dict]:
    rows = (
        db.query(models.Comment)
        .filter(models.Comment.post_id == post_id)
        .order_by(models.Comment.scraped_at.asc())
        .all()
    )

    children_map: Dict[str, List[dict]] = {}
    top_level: List[models.Comment] = []

    for row in rows:
        if row.parent_comment_id:
            children_map.setdefault(row.parent_comment_id, []).append(
                _serialize_comment(row, children_map)
            )
        else:
            top_level.append(row)

    # Second pass so replies attached before a parent was processed are included
    built_children: Dict[str, List[dict]] = {}
    for row in rows:
        if row.parent_comment_id:
            built_children.setdefault(row.parent_comment_id, [])

    # Build recursively from bottom up using all rows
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

    was_untagged = comment.sentiment is None
    comment.sentiment = sentiment

    post = db.query(models.Post).filter(models.Post.id == comment.post_id).first()
    if post and was_untagged:
        post.tagged_comments = (post.tagged_comments or 0) + 1

    db.commit()
    db.refresh(comment)
    return comment