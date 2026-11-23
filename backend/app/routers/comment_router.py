from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app import schemas
from app.database import get_db
from app.services import comment_service

router = APIRouter(prefix="/api/comments", tags=["comments"])


@router.patch("/{comment_id}/sentiment", response_model=schemas.CommentOut)
def tag_comment(
    comment_id: str,
    payload: schemas.SentimentUpdate,
    db: Session = Depends(get_db),
):
    updated = comment_service.update_comment_sentiment(
        db=db,
        comment_id=comment_id,
        sentiment=payload.sentiment,
    )
    if not updated:
        raise HTTPException(status_code=404, detail="Comment not found")

    return {
        "id": updated.id,
        "post_id": updated.post_id,
        "parent_comment_id": updated.parent_comment_id,
        "author_name": updated.author_name,
        "comment_text": updated.comment_text,
        "sentiment": updated.sentiment.value if updated.sentiment else None,
        "scraped_at": updated.scraped_at,
        "replies": [],
    }