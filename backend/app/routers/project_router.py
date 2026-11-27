from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app import schemas
from app.database import get_db
from app.services import project_service, scrape_service

router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=List[schemas.ProjectOut])
def get_projects(db: Session = Depends(get_db)):
    return project_service.list_projects(db)


@router.post("", response_model=schemas.ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(payload: schemas.ProjectCreate, db: Session = Depends(get_db)):
    if not payload.title.strip():
        raise HTTPException(status_code=400, detail="Project title is required")
    return project_service.create_project(db, payload)


@router.get("/{project_id}", response_model=schemas.ProjectOut)
def get_project(project_id: str, db: Session = Depends(get_db)):
    project = project_service.get_project_with_totals(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project


@router.get("/{project_id}/analytics", response_model=schemas.ProjectAnalytics)
def get_project_analytics(project_id: str, db: Session = Depends(get_db)):
    project = project_service.get_project_by_id(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    return project_service.get_project_analytics(db, project_id)


@router.post("/{project_id}/scrape", response_model=schemas.PostOut, status_code=status.HTTP_201_CREATED)
async def scrape_post_into_project(
    project_id: str,
    payload: schemas.ScrapeRequest,
    db: Session = Depends(get_db),
):
    project = project_service.get_project_by_id(db, project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    try:
        return await scrape_service.process_post_scrape(
            db=db,
            project_id=project_id,
            post_url=payload.post_url,
            headless=False,
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Scrape failed: {exc}")
