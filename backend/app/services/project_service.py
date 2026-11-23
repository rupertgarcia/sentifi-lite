from typing import List, Optional
from sqlalchemy.orm import Session
from app import models, schemas


def list_projects(db: Session) -> List[models.Project]:
    return db.query(models.Project).order_by(models.Project.created_at.desc()).all()


def get_project_by_id(db: Session, project_id: str) -> Optional[models.Project]:
    return db.query(models.Project).filter(models.Project.id == project_id).first()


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