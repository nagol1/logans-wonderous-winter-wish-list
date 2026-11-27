"""
Refresh items from a public (View Only) Amazon wishlist into data/items.js.

Usage:
    python scripts/sync_amazon.py
    python scripts/sync_amazon.py 37OY72HIF22X7
"""

import datetime
import html as html_lib
import json
import re
import sys
import urllib.request
from pathlib import Path

BASE = "https://www.amazon.com"
DEFAULT_LIST_ID = "37OY72HIF22X7"
HEADERS = {
    "Accept-Language": "en-US,en;q=0.9",
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    ),
}


def fetch(url: str) -> str:
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", errors="replace")


def extract_tag_text(chunk: str, pattern: str):
    m = re.search(pattern, chunk, re.S | re.I)
    if not m:
        return None
    txt = re.sub(r"<[^>]+>", " ", m.group(1))
    return html_lib.unescape(" ".join(txt.split())).strip()


def guess_category(title: str, byline: str, is_idea: bool, note: str) -> str:
    text = f"{title} {byline} {note}".lower()
    if any(k in text for k in ("beanie", "hoodie", "shoe", "vans", "shirt", "jacket", "sock")):
        return "Apparel"
    if any(k in text for k in ("lego", "gundam", "model kit", "bandai")):
        return "LEGO & Models"
    if any(k in text for k in ("dice", "dnd", "d&d", "magic: the gathering", "tabletop", "polyhedral")):
        return "Tabletop & Dice"
    if any(k in text for k in ("hardcover", "paperback", "art of", "novel", "book", "percy jackson", "shadow slave", "litrpg")):
        return "Books & Art"
    return "Tech & Everyday"


def parse_page(page_html: str, list_url: str):
    chunks = re.split(r'(?=<li\b[^>]*class="[^"]*g-item-sortable)', page_html)
    items = []
    for ch in chunks[1:]:
        item_id_m = re.search(r'data-itemId="([^"]+)"', ch, re.I)
        price_attr = re.search(r'data-price="([^"]+)"', ch, re.I)
        asin_m = re.search(r"externalId:([A-Z0-9]{10})", ch) or re.search(r"/dp/([A-Z0-9]{10})", ch)
        is_idea = "NON_ASIN:" in ch or "wfa_idea" in ch

        am = re.search(r'<a[^>]*id="itemName_[^"]+"[^>]*>(.*?)</a>', ch, re.S)
        tag_open = re.search(r'<a[^>]*id="itemName_[^"]+"[^>]*>', ch, re.S)
        title_attr = None
        if tag_open:
            tm = re.search(r'title="([^"]*)"', tag_open.group(0))
            title_attr = tm.group(1) if tm else None
        if am:
            full_title = html_lib.unescape(
                " ".join(re.sub(r"<[^>]+>", "", title_attr or am.group(1)).split())
            ).strip()
        else:
            full_title = extract_tag_text(ch, r'id="itemName_[^"]+"[^>]*>(.*?)</span>') or ""

        comment = extract_tag_text(ch, r'id="itemComment_[^"]+"[^>]*>(.*?)</span>') or ""
        byline = extract_tag_text(ch, r'id="item-byline-[^"]+"[^>]*>(.*?)</span>') or ""

        img_m = re.search(r'id="itemImage_[^"]+".*?<img[^>]*src="([^"]+)"', ch, re.S)
        img_thumb = html_lib.unescape(img_m.group(1)) if img_m else None
        if is_idea or (img_thumb and "wfa_idea" in img_thumb):
            img_hi = None
            img_thumb = None
        else:
            img_hi = re.sub(r"\._[A-Z0-9,_]+_\.(jpg|jpeg|png)", r"._AC_SL600_.\1", img_thumb) if img_thumb else None

        price_m = re.search(r'class="a-offscreen">(\$[0-9,\.]+)<', ch)
        price_num = None
        if price_attr and price_attr.group(1) not in ("-Infinity", "Infinity", ""):
            try:
                price_num = float(price_attr.group(1))
            except ValueError:
                price_num = None
        price_str = price_m.group(1) if price_m else (f"${price_num:.2f}" if price_num is not None else None)

        asin = asin_m.group(1) if asin_m else None
        url = f"https://www.amazon.com/dp/{asin}" if asin else list_url

        display_title = full_title.split("|")[0].strip() if "|" in full_title else full_title
        idea_icon = None
        if is_idea:
            low_note = comment.lower()
            if "beanie" in low_note:
                display_title = "Knit Beanie"
                idea_icon = "beanie"
            elif "hoodie" in low_note:
                display_title = "Hoodie"
                idea_icon = "hoodie"
            else:
                display_title = "Custom Gift Idea"
                idea_icon = "gift"

        subtitle = re.sub(r"^by\s+", "", byline).replace(" (", " · ").rstrip(")") if byline else ("Custom Gift Idea" if is_idea else "")

        items.append({
            "id": item_id_m.group(1) if item_id_m else asin,
            "asin": asin,
            "isIdea": is_idea,
            "ideaIcon": idea_icon,
            "title": display_title,
            "fullTitle": full_title if not is_idea else comment or display_title,
            "subtitle": subtitle,
            "category": guess_category(display_title, byline, is_idea, comment),
            "price": price_str,
            "priceNum": price_num,
            "url": url,
            "image": img_hi,
            "imageThumb": img_thumb,
            "note": comment,
        })

    more_m = re.search(r'class="showMoreUrl"[^>]*value="([^"]+)"', page_html) or re.search(
        r'value="([^"]+)"[^>]*class="showMoreUrl"', page_html
    )
    next_url = html_lib.unescape(more_m.group(1)) if more_m else None
    if next_url and "paginationToken=&" in next_url:
        next_url = None
    return items, next_url


def main():
    list_id = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_LIST_ID
    list_url = f"{BASE}/hz/wishlist/ls/{list_id}?ref_=wl_share"

    all_items = []
    seen = set()
    url = f"{BASE}/hz/wishlist/slv/items?filter=unpurchased&paginationToken=&itemsLayout=LIST&sort=date-added&type=wishlist&lid={list_id}"

    page = 0
    while url and page < 20:
        page += 1
        page_html = fetch(url)
        page_items, next_rel = parse_page(page_html, list_url)
        for it in page_items:
            key = it["id"] or it["asin"] or it["title"]
            if key not in seen:
                seen.add(key)
                all_items.append(it)
        url = (BASE + next_rel) if next_rel and next_rel.startswith("/") else next_rel

    today = datetime.date.today()
    payload = {
        "title": "Christmas List",
        "subtitle": "A few gift ideas for the holidays — click any item to view or purchase on Amazon.",
        "season": f"Holiday {today.year}",
        "amazonListUrl": list_url,
        "lastUpdated": today.strftime("%B %d, %Y").replace(" 0", " "),
        "categories": [
            "Books & Art",
            "Tabletop & Dice",
            "LEGO & Models",
            "Tech & Everyday",
            "Apparel",
        ],
        "items": all_items,
    }

    out_path = Path(__file__).resolve().parent.parent / "data" / "items.js"
    js = (
        "/**\n"
        " * Christmas Wishlist Data (synced via scripts/sync_amazon.py)\n"
        " */\n"
        "window.WISHLIST_DATA = "
        + json.dumps(payload, indent=2)
        + ";\n"
    )
    out_path.write_text(js, encoding="utf-8")
    print(f"Synced {len(all_items)} items -> {out_path}")


if __name__ == "__main__":
    main()
