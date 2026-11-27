import asyncio
import os
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Optional
from playwright.async_api import async_playwright
from app.scraper.utils import clean_text, normalize_url

# Persistent browser profile: log in to Facebook ONCE in the window that opens,
# and the session is reused on every later scrape (this is what lifts the
# logged-out ~10 comment cap). Use a dedicated/throwaway account.
PROFILE_DIR = Path(
    os.getenv("SENTIFI_FB_PROFILE", str(Path(__file__).resolve().parents[2] / ".fb_profile"))
)
MAX_COMMENTS = int(os.getenv("SENTIFI_MAX_COMMENTS", "2000"))
MAX_SECONDS = int(os.getenv("SENTIFI_MAX_SECONDS", "420"))
LOGIN_WAIT_SECONDS = 180
STALL_PASSES = 4

COMMENT_ARTICLE_SELECTOR = 'div[role="article"]'

# "View more comments", "View 12 replies", "View all 5 replies", "3 replies",
# "See previous comments" ...  (a bare "Reply" button does NOT match)
EXPAND_RE = re.compile(
    r"((view|see)\s+(all\s+|more\s+|previous\s+)?(\d[\d,]*\s+)?(more\s+|previous\s+)?(comments?|repl(y|ies)))"
    r"|(^\d[\d,]*\s+repl(y|ies)$)",
    re.I,
)

# UI chrome lines inside a comment article that are not comment text
NOISE_RE = re.compile(
    r"^(like|reply|share|edited|author|top fan|follow|following|hide|see translation|"
    r"most relevant|just now|·|\d+|\d+\s*(s|m|h|d|w|y|sec|secs|min|mins|hr|hrs|wk|wks)|"
    r"view \d+ repl(y|ies)|write a (public )?(comment|reply).*)$",
    re.I,
)

_EXTRACT_JS = """
() => {
  const arts = Array.from(document.querySelectorAll('div[role="article"]'));
  const index = new Map(arts.map((a, i) => [a, i]));
  return arts.map((el, i) => {
    let own = el.innerText || "";
    for (const child of el.querySelectorAll('div[role="article"]')) {
      const t = child.innerText;
      if (t) own = own.replace(t, "");
    }
    const parentEl = el.parentElement ? el.parentElement.closest('div[role="article"]') : null;
    return {
      i,
      text: own,
      aria: el.getAttribute("aria-label") || "",
      parent: parentEl ? index.get(parentEl) : null,
    };
  });
}
"""


async def _login_wall(page) -> bool:
    try:
        return await page.locator('input[name="pass"]:visible').count() > 0
    except Exception:
        return False


async def _ensure_logged_in(page, url: str, headless: bool) -> None:
    if not await _login_wall(page):
        return
    if headless:
        print("[scraper] Login wall detected in headless mode; comment count will be limited.")
        return
    print(f"[scraper] Not logged in. Log in to Facebook in the open window (waiting up to {LOGIN_WAIT_SECONDS}s)...")
    deadline = time.monotonic() + LOGIN_WAIT_SECONDS
    while time.monotonic() < deadline:
        await asyncio.sleep(2)
        if not await _login_wall(page):
            await asyncio.sleep(2)
            await page.goto(url, wait_until="domcontentloaded", timeout=45000)
            await asyncio.sleep(3)
            return
    print("[scraper] Login not completed; continuing logged out.")


async def _select_all_comments(page) -> None:
    """Switch the sort from 'Most relevant' to 'All comments' (best effort)."""
    try:
        trigger = page.locator(
            'div[role="button"]:has-text("Most relevant"), div[role="button"]:has-text("Top comments")'
        ).first
        if await trigger.count():
            await trigger.click(timeout=2000)
            await asyncio.sleep(0.8)
            option = page.locator('div[role="menuitem"]:has-text("All comments")').first
            if await option.count():
                await option.click(timeout=2000)
                await asyncio.sleep(1.5)
    except Exception:
        pass


async def _click_all_expanders(page, per_pass: int = 30) -> int:
    """Click every visible expander (comments AND replies) in one pass."""
    clicked = 0
    loc = page.locator('div[role="button"], span[role="button"]').filter(has_text=EXPAND_RE)
    try:
        n = min(await loc.count(), per_pass)
    except Exception:
        return 0
    for i in range(n):
        btn = loc.nth(i)
        try:
            label = (await btn.inner_text(timeout=500)).strip()
            if len(label) > 60 or not EXPAND_RE.search(label):
                continue
            await btn.scroll_into_view_if_needed(timeout=1000)
            await btn.click(timeout=1500)
            clicked += 1
            await asyncio.sleep(0.4)
        except Exception:
            continue
    return clicked


async def _scroll(page) -> None:
    # The wheel scrolls whichever element is under the cursor (page or dialog).
    try:
        await page.mouse.move(640, 450)
        await page.mouse.wheel(0, 2500)
    except Exception:
        pass


async def _expand_everything(page, max_comments: int, max_seconds: int) -> None:
    articles = page.locator(COMMENT_ARTICLE_SELECTOR)
    await _select_all_comments(page)

    start = time.monotonic()
    last_n = -1
    stall = 0
    while time.monotonic() - start < max_seconds:
        clicked = await _click_all_expanders(page)
        await _scroll(page)
        await asyncio.sleep(1.2)

        n = await articles.count()
        if max_comments and n - 1 >= max_comments:
            break
        if clicked == 0 and n == last_n:
            stall += 1
            if stall >= STALL_PASSES:
                break
        else:
            stall = 0
        last_n = n


def _parse_lines(text: str) -> List[str]:
    lines = [clean_text(l) for l in (text or "").splitlines()]
    return [l for l in lines if l and not NOISE_RE.match(l)]


async def scrape_facebook_post(
    post_url: str,
    headless: bool = False,
    max_comments: int = MAX_COMMENTS,
    max_seconds: int = MAX_SECONDS,
) -> Dict[str, Any]:
    """
    Scrapes a Facebook post and its text-only comments/replies.
    Uses a persistent profile so a one-time manual login is reused.
    """
    normalized_url = normalize_url(post_url)
    PROFILE_DIR.mkdir(parents=True, exist_ok=True)

    async with async_playwright() as p:
        context = await p.chromium.launch_persistent_context(
            str(PROFILE_DIR),
            headless=headless,
            viewport={"width": 1280, "height": 900},
        )
        try:
            page = context.pages[0] if context.pages else await context.new_page()
            await page.goto(normalized_url, wait_until="domcontentloaded", timeout=45000)
            await asyncio.sleep(3)
            await _ensure_logged_in(page, normalized_url, headless)

            await _expand_everything(page, max_comments, max_seconds)
            raw = await page.evaluate(_EXTRACT_JS)
            print(f"[scraper] url={page.url} articles={len(raw)}")
        finally:
            await context.close()

    post_text: Optional[str] = None
    post_author = "Facebook Post"
    if raw:
        head = _parse_lines(raw[0]["text"])
        if head:
            post_author = head[0][:255]
        post_text = clean_text(" ".join(head)[:1000]) or None

    parent_of: Dict[int, Optional[int]] = {r["i"]: r["parent"] for r in raw}
    kept: Dict[int, str] = {}
    comments_out: List[Dict[str, Any]] = []
    seen = set()

    for r in raw[1:]:
        if max_comments and len(comments_out) >= max_comments:
            break
        lines = _parse_lines(r["text"])
        # author + at least one body line; author-only means a media-only comment
        if len(lines) < 2:
            continue
        author_name = lines[0]
        body = clean_text(" ".join(lines[1:]))
        if not body:
            continue

        # nearest kept ancestor (skip the post article at index 0 and dropped nodes)
        anc = parent_of.get(r["i"])
        while anc is not None and anc != 0 and anc not in kept:
            anc = parent_of.get(anc)
        parent_ext = kept.get(anc) if anc not in (None, 0) else None

        key = (author_name, body, parent_ext)
        if key in seen:
            continue
        seen.add(key)

        ext_id = f"c{r['i']}"
        kept[r["i"]] = ext_id
        comments_out.append(
            {
                "external_id": ext_id,
                "parent_external_id": parent_ext,
                "author_name": author_name[:255],
                "comment_text": body,
                # aria-label fallback if the DOM gave us no nesting info
                "is_reply": parent_ext is not None or "reply" in (r["aria"] or "").lower(),
            }
        )

    return {
        "post_url": normalized_url,
        "author_name": post_author,
        "content": post_text,
        "comments": comments_out,
    }
