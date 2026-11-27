from typing import Dict, List, Optional
from sqlalchemy import func
from sqlalchemy.orm import Session
from app import models, schemas

SENTIMENT_KEYS = ("positive", "negative", "neutral", "troll")


def _attach_comment_totals(db: Session, projects: List[models.Project]) -> List[models.Project]:
    """Adds transient post_count / total_comments / tagged_comments attributes
    (read by ProjectOut) computed directly from the comments table."""
    for p in projects:
        p.post_count = 0
        p.total_comments = 0
        p.tagged_comments = 0
    if not projects:
        return projects

    rows = (
        db.query(
            models.Post.project_id,
            func.count(func.distinct(models.Post.id)),
            func.count(models.Comment.id),
            func.count(models.Comment.sentiment),
        )
        .outerjoin(models.Comment, models.Comment.post_id == models.Post.id)
        .group_by(models.Post.project_id)
        .all()
    )
    by_id = {r[0]: r for r in rows}
    for p in projects:
        r = by_id.get(p.id)
        if r:
            p.post_count, p.total_comments, p.tagged_comments = int(r[1]), int(r[2]), int(r[3])
    return projects


def list_projects(db: Session) -> List[models.Project]:
    projects = db.query(models.Project).order_by(models.Project.created_at.desc()).all()
    return _attach_comment_totals(db, projects)


def get_project_by_id(db: Session, project_id: str) -> Optional[models.Project]:
    return db.query(models.Project).filter(models.Project.id == project_id).first()


def get_project_with_totals(db: Session, project_id: str) -> Optional[models.Project]:
    project = get_project_by_id(db, project_id)
    if project:
        _attach_comment_totals(db, [project])
    return project


def create_project(db: Session, payload: schemas.ProjectCreate) -> models.Project:
    project = models.Project(
        title=payload.title.strip(),
        description=payload.description.strip() if payload.description else None,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


def list_project_posts(db: Session, project_id: str) -> List[models.Post]:
    return (
        db.query(models.Post)
        .filter(models.Post.project_id == project_id)
        .order_by(models.Post.scraped_at.desc())
        .all()
    )


def get_post_by_id(db: Session, post_id: str) -> Optional[models.Post]:
    return db.query(models.Post).filter(models.Post.id == post_id).first()


def _empty_counts() -> Dict[str, int]:
    return {"positive": 0, "negative": 0, "neutral": 0, "troll": 0, "untagged": 0, "total": 0, "tagged": 0}


def get_project_analytics(db: Session, project_id: str) -> dict:
    """One GROUP BY query over the project's comments (replies included)."""
    posts = list_project_posts(db, project_id)
    per_post: Dict[str, Dict[str, int]] = {p.id: _empty_counts() for p in posts}
    totals = _empty_counts()

    rows = (
        db.query(models.Comment.post_id, models.Comment.sentiment, func.count(models.Comment.id))
        .join(models.Post, models.Post.id == models.Comment.post_id)
        .filter(models.Post.project_id == project_id)
        .group_by(models.Comment.post_id, models.Comment.sentiment)
        .all()
    )
    for post_id, sentiment, n in rows:
        key = sentiment.value.lower() if sentiment else "untagged"
        for bucket in (per_post.setdefault(post_id, _empty_counts()), totals):
            bucket[key] += n
            bucket["total"] += n
            if sentiment:
                bucket["tagged"] += n

    return {
        "project_id": project_id,
        "totals": totals,
        "posts": [
            {
                "post_id": p.id,
                "author_name": p.author_name,
                "content": (p.content or "")[:160] or None,
                "post_url": p.post_url,
                **per_post[p.id],
            }
            for p in posts
        ],
    }
