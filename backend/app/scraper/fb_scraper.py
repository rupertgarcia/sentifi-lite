import asyncio
import uuid
from typing import Any, Dict, List, Optional
from playwright.async_api import async_playwright
from app.scraper.utils import clean_text, normalize_url

# Tune these selectors as needed when testing against live Facebook pages
COMMENT_ARTICLE_SELECTOR = 'div[role="article"]'
EXPAND_BUTTON_KEYWORDS = [
    "view more comments",
    "view previous comments",
    "more comments",
    "view replies",
    "view 1 reply",
    "replies",
]


async def _click_expanders(page, max_clicks: int = 15) -> None:
    for _ in range(max_clicks):
        clicked = False
        buttons = page.locator('div[role="button"], span[role="button"]')
        count = await buttons.count()
        for i in range(min(count, 60)):
            btn = buttons.nth(i)
            try:
                label = (await btn.inner_text(timeout=500)).strip().lower()
                if any(kw in label for kw in EXPAND_BUTTON_KEYWORDS):
                    await btn.scroll_into_view_if_needed(timeout=1000)
                    await btn.click(timeout=1000)
                    await asyncio.sleep(0.8)
                    clicked = True
                    break
            except Exception:
                continue
        if not clicked:
            break


async def scrape_facebook_post(post_url: str, headless: bool = False) -> Dict[str, Any]:
    """
    Scrapes a Facebook post and its text-only comments/replies.
    Set headless=False locally if you need to log in or inspect how Facebook renders the page.
    """
    normalized_url = normalize_url(post_url)
    comments_out: List[Dict[str, Optional[str]]] = []

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=headless)
        context = await browser.new_context(
            viewport={"width": 1280, "height": 900},
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
        )
        page = await context.new_page()
        await page.goto(normalized_url, wait_until="domcontentloaded", timeout=45000)
        await asyncio.sleep(3)

        await _click_expanders(page)

        # Extract post content if available
        post_text: Optional[str] = None
        articles = page.locator(COMMENT_ARTICLE_SELECTOR)
        article_count = await articles.count()

        if article_count > 0:
            try:
                raw_post = await articles.first.inner_text(timeout=1500)
                post_text = clean_text(raw_post[:1000])
            except Exception:
                post_text = None

        seen_texts = set()
        for idx in range(1, article_count):
            article = articles.nth(idx)
            try:
                aria_label = (await article.get_attribute("aria-label")) or ""
                lines = [
                    clean_text(line)
                    for line in (await article.inner_text(timeout=1000)).splitlines()
                ]
                non_empty_lines = [line for line in lines if line]

                # Skip empty or media-only (image/GIF/sticker) items with no text
                if not non_empty_lines:
                    continue

                author_name = non_empty_lines[0] if len(non_empty_lines) > 1 else "Facebook User"
                body_lines = non_empty_lines[1:] if len(non_empty_lines) > 1 else non_empty_lines
                comment_body = clean_text(" ".join(body_lines))

                if not comment_body:
                    continue

                dedupe_key = f"{author_name}:{comment_body}"
                if dedupe_key in seen_texts:
                    continue
                seen_texts.add(dedupe_key)

                is_reply = "reply" in aria_label.lower()
                comments_out.append(
                    {
                        "external_id": str(uuid.uuid4()),
                        "author_name": author_name[:255],
                        "comment_text": comment_body,
                        "is_reply": is_reply,
                    }
                )
            except Exception:
                continue

        await browser.close()

    return {
        "post_url": normalized_url,
        "author_name": "Facebook Post",
        "content": post_text,
        "comments": comments_out,
    }