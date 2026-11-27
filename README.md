# Christmas List Website

A lightweight, static holiday wishlist site built from an Amazon wishlist. No frameworks or build tools required.

## Preview locally

- **Quickest:** Double-click `index.html` to open it straight in your browser.
- **Or run a local server:**
  ```powershell
  cd G:\christmas-list
  python -m http.server 8000
  ```
  Then open `http://localhost:8000`.

## Customizing the list

Open `data/items.js` in any text editor to:
- Change the heading (`title`), `subtitle`, or `season`
- Add direct links or photos for custom idea items (like the **Knit Beanie** and **Hoodie**, which Amazon redacts on public wishlist links)
- Add notes (sizes, color preferences, etc.) to any item

## Refreshing from Amazon

Whenever you add or remove items on Amazon, re-run:

```powershell
cd G:\christmas-list
python scripts/sync_amazon.py
```

## Publishing later

Since this is pure static HTML/CSS/JS, you can drag-and-drop the `G:\christmas-list` folder onto **Netlify Drop**, **Cloudflare Pages**, or push it to **GitHub Pages** for free hosting.
