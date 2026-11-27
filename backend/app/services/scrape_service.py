import uuid
from typing import Dict, Optional
from sqlalchemy.orm import Session
from app import models
from app.scraper.fb_scraper import scrape_facebook_post
from app.scraper.utils import clean_text, hash_url, normalize_url
from app.services.comment_service import recalc_post_counts


async def process_post_scrape(
    db: Session,
    project_id: str,
    post_url: str,
    headless: bool = False,
) -> models.Post:
    normalized = normalize_url(post_url)
    url_hash = hash_url(normalized)

    existing = (
        db.query(models.Post)
        .filter(
            models.Post.project_id == project_id,
            models.Post.post_url_hash == url_hash,
        )
        .first()
    )
    if existing:
        raise ValueError("This post URL has already been scraped in this project.")

    scraped_data = await scrape_facebook_post(normalized, headless=headless)

    raw_comments = scraped_data.get("comments", [])
    if not raw_comments:
        # Don't save an empty post: it would block re-scraping (duplicate URL hash).
        raise ValueError(
            "No comments were found. Make sure you are logged in to Facebook in the "
            "scraper window and that the post is accessible, then try again."
        )

    post = models.Post(
        id=str(uuid.uuid4()),
        project_id=project_id,
        post_url=normalized,
        post_url_hash=url_hash,
        author_name=scraped_data.get("author_name"),
        content=scraped_data.get("content"),
        total_comments=0,
        tagged_comments=0,
    )
    db.add(post)
    db.flush()

    last_top_level_id: Optional[str] = None
    id_map: Dict[str, str] = {}

    for item in raw_comments:
        text = clean_text(item.get("comment_text"))
        if not text:
            continue

        new_comment_id = str(uuid.uuid4())
        is_reply = bool(item.get("is_reply"))

        parent_id: Optional[str] = id_map.get(item.get("parent_external_id") or "")
        if parent_id is None and is_reply:
            parent_id = last_top_level_id  # fallback when DOM gave no parent

        db.add(
            models.Comment(
                id=new_comment_id,
                post_id=post.id,
                parent_comment_id=parent_id,
                author_name=item.get("author_name") or "Facebook User",
                comment_text=text,
                sentiment=None,
            )
        )

        if item.get("external_id"):
            id_map[item["external_id"]] = new_comment_id
        if not is_reply:
            last_top_level_id = new_comment_id

    db.flush()
    recalc_post_counts(db, post.id)
    db.commit()
    db.refresh(post)
    return post
