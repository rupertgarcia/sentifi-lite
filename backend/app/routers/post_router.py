from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import schemas
from app.database import get_db
from app.services import comment_service, project_service

router = APIRouter(tags=["posts"])


@router.get("/api/projects/{project_id}/posts", response_model=List[schemas.PostOut])
def get_posts_for_project(project_id: str, db: Session = Depends(get_db)):
    project = project_service.get_project_by_id(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project_service.list_project_posts(db, project_id)


@router.get("/api/posts/{post_id}", response_model=schemas.PostOut)
def get_single_post(post_id: str, db: Session = Depends(get_db)):
    post = project_service.get_post_by_id(db, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return post


@router.get("/api/posts/{post_id}/comments", response_model=List[schemas.CommentOut])
def get_post_comments(post_id: str, db: Session = Depends(get_db)):
    post = project_service.get_post_by_id(db, post_id)
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    return comment_service.get_nested_comments(db, post_id)