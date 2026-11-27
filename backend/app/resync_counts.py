"""One-off repair: recompute posts.total_comments / tagged_comments from comments.

Run from the backend folder with the venv active:
    python -m app.resync_counts
"""
from app import models
from app.database import SessionLocal
from app.services.comment_service import recalc_post_counts


def main() -> None:
    db = SessionLocal()
    try:
        for (post_id,) in db.query(models.Post.id).all():
            total, tagged = recalc_post_counts(db, post_id)
            print(f"{post_id}: {tagged}/{total}")
        db.commit()
    finally:
        db.close()


if __name__ == "__main__":
    main()
