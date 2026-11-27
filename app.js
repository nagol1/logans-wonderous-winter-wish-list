(function () {
  const data = window.WISHLIST_DATA;
  if (!data || !Array.isArray(data.items)) {
    return;
  }

  const state = {
    category: "All",
    priceRange: "all",
    sort: "default",
    query: ""
  };

  // DOM references
  const seasonLabel = document.getElementById("seasonLabel");
  const totalCountLabel = document.getElementById("totalCountLabel");
  const siteTitle = document.getElementById("siteTitle");
  const siteSubtitle = document.getElementById("siteSubtitle");
  const amazonListLink = document.getElementById("amazonListLink");
  const lastUpdatedLabel = document.getElementById("lastUpdatedLabel");
  const printBtn = document.getElementById("printBtn");

  const categoryNav = document.getElementById("categoryNav");
  const searchInput = document.getElementById("searchInput");
  const priceFilter = document.getElementById("priceFilter");
  const sortSelect = document.getElementById("sortSelect");
  const resultsSummary = document.getElementById("resultsSummary");
  const resetFiltersBtn = document.getElementById("resetFiltersBtn");
  const giftGrid = document.getElementById("giftGrid");
  const emptyState = document.getElementById("emptyState");
  const emptyResetBtn = document.getElementById("emptyResetBtn");

  // Modal references
  const detailModal = document.getElementById("detailModal");
  const modalCloseBtn = document.getElementById("modalCloseBtn");
  const modalMedia = document.getElementById("modalMedia");
  const modalCategory = document.getElementById("modalCategory");
  const modalTitle = document.getElementById("modalTitle");
  const modalSubtitle = document.getElementById("modalSubtitle");
  const modalPrice = document.getElementById("modalPrice");
  const modalNote = document.getElementById("modalNote");
  const modalFullTitle = document.getElementById("modalFullTitle");
  const modalAmazonBtn = document.getElementById("modalAmazonBtn");

  // Populate masthead
  document.title = data.title || "Christmas List";
  seasonLabel.textContent = data.season || "Holiday";
  siteTitle.textContent = data.title || "Christmas List";
  siteSubtitle.textContent = data.subtitle || "";
  totalCountLabel.textContent = `${data.items.length} ${data.items.length === 1 ? "Item" : "Items"}`;
  lastUpdatedLabel.textContent = data.lastUpdated || "";

  if (data.amazonListUrl) {
    amazonListLink.href = data.amazonListUrl;
  } else {
    amazonListLink.hidden = true;
  }

  // Minimal line-art SVGs for custom idea items
  function getIdeaSvg(kind) {
    if (kind === "beanie") {
      return `
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="32" cy="12" r="4"/>
          <path d="M16 38C16 25 22.5 16 32 16C41.5 16 48 25 48 38"/>
          <rect x="13" y="38" width="38" height="10" rx="3"/>
          <path d="M21 38V48M28.5 38V48M35.5 38V48M43 38V48" stroke-opacity="0.55"/>
          <path d="M24 22C23 27 22.5 32 22.5 38M40 22C41 27 41.5 32 41.5 38M32 16V38" stroke-opacity="0.35"/>
        </svg>
      `;
    }
    if (kind === "hoodie") {
      return `
        <svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M23 16C23 11.5 27 9 32 9C37 9 41 11.5 41 16C41 20 37.5 22 32 22C26.5 22 23 20 23 16Z"/>
          <path d="M23 18L13 24L9 43L17 45L20 31V53H44V31L47 45L55 43L51 24L41 18"/>
          <path d="M29 22V29M35 22V29" stroke-opacity="0.7"/>
          <path d="M24 44H40L38.5 37H25.5L24 44Z" stroke-opacity="0.55"/>
        </svg>
      `;
    }
    return `
      <svg width="56" height="56" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="12" y="24" width="40" height="28" rx="2"/>
        <path d="M10 24H54V18H10V24Z"/>
        <path d="M32 18V52"/>
        <path d="M32 18C28 11 20 11 21 16C21.5 18 26 18 32 18Z"/>
        <path d="M32 18C36 11 44 11 43 16C42.5 18 38 18 32 18Z"/>
      </svg>
    `;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderCategories() {
    const counts = { All: data.items.length };
    data.items.forEach((item) => {
      counts[item.category] = (counts[item.category] || 0) + 1;
    });

    const categories = ["All", ...(data.categories || [])];
    categoryNav.innerHTML = "";

    categories.forEach((cat) => {
      if (cat !== "All" && !counts[cat]) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-tab" + (state.category === cat ? " is-active" : "");
      btn.setAttribute("aria-pressed", state.category === cat ? "true" : "false");
      btn.innerHTML = `<span>${escapeHtml(cat)}</span><span class="cat-count">${counts[cat] || 0}</span>`;
      btn.addEventListener("click", () => {
        state.category = cat;
        renderCategories();
        renderGrid();
      });
      categoryNav.appendChild(btn);
    });
  }

  function matchesPrice(item, range) {
    if (range === "all") return true;
    if (typeof item.priceNum !== "number") return false;
    if (range === "under-20") return item.priceNum < 20;
    if (range === "20-40") return item.priceNum >= 20 && item.priceNum <= 40;
    if (range === "over-40") return item.priceNum > 40;
    return true;
  }

  function getFilteredItems() {
    const q = state.query.trim().toLowerCase();

    const filtered = data.items.filter((item) => {
      if (state.category !== "All" && item.category !== state.category) {
        return false;
      }
      if (!matchesPrice(item, state.priceRange)) {
        return false;
      }
      if (q) {
        const haystack = [
          item.title,
          item.fullTitle,
          item.subtitle,
          item.category,
          item.note
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = filtered.slice();
    if (state.sort === "price-asc") {
      sorted.sort((a, b) => {
        const pa = typeof a.priceNum === "number" ? a.priceNum : Number.POSITIVE_INFINITY;
        const pb = typeof b.priceNum === "number" ? b.priceNum : Number.POSITIVE_INFINITY;
        return pa - pb;
      });
    } else if (state.sort === "price-desc") {
      sorted.sort((a, b) => {
        const pa = typeof a.priceNum === "number" ? a.priceNum : -1;
        const pb = typeof b.priceNum === "number" ? b.priceNum : -1;
        return pb - pa;
      });
    } else if (state.sort === "title-asc") {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    }

    return sorted;
  }

  function buildMediaElement(item, container) {
    container.innerHTML = "";
    container.classList.toggle("is-idea", Boolean(item.isIdea || !item.image));

    if (item.isIdea || !item.image) {
      container.innerHTML = `
        ${getIdeaSvg(item.ideaIcon)}
        <span class="idea-caption">Custom Idea</span>
      `;
      return;
    }

    const img = document.createElement("img");
    img.src = item.image;
    img.alt = item.title;
    img.loading = "lazy";
    img.decoding = "async";
    img.addEventListener("error", () => {
      if (item.imageThumb && img.src !== item.imageThumb) {
        img.src = item.imageThumb;
      } else {
        container.classList.add("is-idea");
        container.innerHTML = `
          ${getIdeaSvg("gift")}
          <span class="idea-caption">Preview Unavailable</span>
        `;
      }
    });
    container.appendChild(img);
  }

  function openModal(item) {
    buildMediaElement(item, modalMedia);
    modalCategory.textContent = item.category;
    modalTitle.textContent = item.title;
    modalSubtitle.textContent = item.subtitle || "";
    modalSubtitle.hidden = !item.subtitle;

    const storeName = item.store || "Amazon";

    if (item.price) {
      modalPrice.textContent = item.price;
      modalPrice.hidden = false;
    } else {
      modalPrice.textContent = item.isIdea ? "Price varies by store" : `Check price on ${storeName}`;
      modalPrice.hidden = false;
    }

    if (item.note) {
      modalNote.innerHTML = `<strong>Note:</strong> ${escapeHtml(item.note)}`;
      modalNote.hidden = false;
    } else {
      modalNote.hidden = true;
    }

    if (item.fullTitle && item.fullTitle !== item.title) {
      modalFullTitle.textContent = item.fullTitle;
      modalFullTitle.hidden = false;
    } else {
      modalFullTitle.hidden = true;
    }

    modalAmazonBtn.href = item.url || data.amazonListUrl || "#";
    modalAmazonBtn.innerHTML = item.isIdea
      ? `See on Amazon List <span aria-hidden="true">↗</span>`
      : `View on ${escapeHtml(storeName)} <span aria-hidden="true">↗</span>`;

    detailModal.hidden = false;
    document.body.style.overflow = "hidden";
    modalCloseBtn.focus();
  }

  function closeModal() {
    detailModal.hidden = true;
    document.body.style.overflow = "";
  }

  function renderGrid() {
    const items = getFilteredItems();
    const isFiltered =
      state.category !== "All" ||
      state.priceRange !== "all" ||
      state.query.trim() !== "" ||
      state.sort !== "default";

    resetFiltersBtn.hidden = !isFiltered;

    if (items.length === data.items.length) {
      resultsSummary.textContent = `Showing all ${items.length} items`;
    } else {
      resultsSummary.textContent = `Showing ${items.length} of ${data.items.length} items`;
    }

    giftGrid.innerHTML = "";
    emptyState.hidden = items.length > 0;
    giftGrid.hidden = items.length === 0;

    const fragment = document.createDocumentFragment();

    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "gift-card";

      const mediaBtn = document.createElement("button");
      mediaBtn.type = "button";
      mediaBtn.className = "card-media-btn";
      mediaBtn.setAttribute("aria-label", `Inspect details for ${item.title}`);
      buildMediaElement(item, mediaBtn);
      mediaBtn.addEventListener("click", () => openModal(item));

      const body = document.createElement("div");
      body.className = "card-body";

      const storeName = item.store || "Amazon";
      const priceHtml = item.price
        ? `<span class="card-price">${escapeHtml(item.price)}</span>`
        : `<span class="card-price is-unknown">${item.isIdea ? "Any store" : `See ${escapeHtml(storeName)}`}</span>`;

      const noteHtml = item.note
        ? `<div class="card-note"><strong>Note</strong>${escapeHtml(item.note)}</div>`
        : "";

      const linkUrl = item.url || data.amazonListUrl || "#";
      const linkLabel = item.isIdea ? "View on list" : `View on ${escapeHtml(storeName)}`;

      body.innerHTML = `
        <div class="card-meta-row">
          <span class="card-category">${escapeHtml(item.category)}</span>
          ${priceHtml}
        </div>
        <h2 class="card-title">
          <a href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.title)}</a>
        </h2>
        ${item.subtitle ? `<p class="card-subtitle">${escapeHtml(item.subtitle)}</p>` : ""}
        ${noteHtml}
        <div class="card-footer">
          <a class="btn-amazon" href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">
            ${linkLabel} <span aria-hidden="true">↗</span>
          </a>
          <button type="button" class="btn-details">Details</button>
        </div>
      `;

      body.querySelector(".btn-details").addEventListener("click", () => openModal(item));

      card.appendChild(mediaBtn);
      card.appendChild(body);
      fragment.appendChild(card);
    });

    giftGrid.appendChild(fragment);
  }

  function resetFilters() {
    state.category = "All";
    state.priceRange = "all";
    state.sort = "default";
    state.query = "";
    searchInput.value = "";
    priceFilter.value = "all";
    sortSelect.value = "default";
    renderCategories();
    renderGrid();
  }

  // Event listeners
  searchInput.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderGrid();
  });

  priceFilter.addEventListener("change", (e) => {
    state.priceRange = e.target.value;
    renderGrid();
  });

  sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderGrid();
  });

  resetFiltersBtn.addEventListener("click", resetFilters);
  emptyResetBtn.addEventListener("click", resetFilters);

  printBtn.addEventListener("click", () => window.print());

  modalCloseBtn.addEventListener("click", closeModal);
  detailModal.addEventListener("click", (e) => {
    if (e.target === detailModal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !detailModal.hidden) closeModal();
  });

  // Initial render
  renderCategories();
  renderGrid();
})();
