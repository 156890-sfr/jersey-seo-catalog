const PAGE_SIZE = 24;

const state = {
  catalog: null,
  mode: "album", // "album" | "photo"
  search: "",
  league: "全部",
  team: "全部",
  kitType: "全部",
  version: "全部",
  viewFilter: "全部",
  sort: "batch-desc",
  page: 1,
  activeSlotByAlbum: {},
};

const els = {
  statAlbums: document.getElementById("statAlbums"),
  statPhotos: document.getElementById("statPhotos"),
  kpiPhotos: document.getElementById("kpiPhotos"),
  kpiAlbums: document.getElementById("kpiAlbums"),
  kpiPairs: document.getElementById("kpiPairs"),
  kpiFiltered: document.getElementById("kpiFiltered"),
  searchInput: document.getElementById("searchInput"),
  leagueFilters: document.getElementById("leagueFilters"),
  teamFilters: document.getElementById("teamFilters"),
  teamCountHint: document.getElementById("teamCountHint"),
  kitFilters: document.getElementById("kitFilters"),
  versionFilters: document.getElementById("versionFilters"),
  viewFilters: document.getElementById("viewFilters"),
  btnResetFilters: document.getElementById("btnResetFilters"),
  btnModeAlbum: document.getElementById("btnModeAlbum"),
  btnModePhoto: document.getElementById("btnModePhoto"),
  btnExportJson: document.getElementById("btnExportJson"),
  sortSelect: document.getElementById("sortSelect"),
  activeFilterSummary: document.getElementById("activeFilterSummary"),
  catalogGrid: document.getElementById("catalogGrid"),
  emptyState: document.getElementById("emptyState"),
  paginationBar: document.getElementById("paginationBar"),
  detailModal: document.getElementById("detailModal"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  modalClose: document.getElementById("modalClose"),
  modalBody: document.getElementById("modalBody"),
};

function jerseySvg(color, label) {
  return `
    <svg class="jersey-icon" aria-hidden="true" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M20 10L10 18L15 28L20 25V54H44V25L49 28L54 18L44 10C41 14 37 16 32 16C27 16 23 14 20 10Z"
        fill="${color}" fill-opacity="0.16" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
      <text x="32" y="38" text-anchor="middle" font-size="10" font-weight="700" fill="${color}">${label}</text>
    </svg>
  `;
}

function buildImgTag(photo) {
  const thumb = photo.webpThumb || photo.webpImage || photo.localImage || "";
  const full = photo.webpImage || photo.localImage || "";
  if (!thumb) return "";
  const wAttr = photo.width ? ` width="${photo.width}"` : "";
  const hAttr = photo.height ? ` height="${photo.height}"` : "";
  const srcsetAttr =
    photo.webpThumb && photo.webpImage && photo.width
      ? ` srcset="${photo.webpThumb} 480w, ${photo.webpImage} ${photo.width}w" sizes="(max-width: 900px) 100vw, 320px"`
      : "";
  return `<img src="${thumb}"${srcsetAttr} alt="${escapeHtml(photo.seoAlt)}"${wAttr}${hAttr} loading="lazy" decoding="async" data-open-photo="${photo.id}" style="cursor:zoom-in" onerror="this.remove()" />`;
}

function escapeHtml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function init() {
  const res = await fetch("./data/catalog.json?v=20261223");
  state.catalog = await res.json();

  const { meta } = state.catalog;
  els.statAlbums.textContent = meta.totalAlbums;
  els.statPhotos.textContent = meta.totalPhotos;
  els.kpiPhotos.textContent = meta.totalPhotos;
  els.kpiAlbums.textContent = meta.totalAlbums;
  els.kpiPairs.textContent = meta.completePairs;

  bindEvents();
  renderFilters();
  renderCatalog();
}

function bindEvents() {
  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value.trim().toLowerCase();
    state.page = 1;
    renderCatalog();
  });

  els.btnModeAlbum.addEventListener("click", () => switchMode("album"));
  els.btnModePhoto.addEventListener("click", () => switchMode("photo"));

  els.sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    state.page = 1;
    renderCatalog();
  });

  els.btnResetFilters.addEventListener("click", () => {
    state.search = "";
    state.league = "全部";
    state.team = "全部";
    state.kitType = "全部";
    state.version = "全部";
    state.viewFilter = "全部";
    state.page = 1;
    els.searchInput.value = "";
    renderFilters();
    renderCatalog();
  });

  els.btnExportJson.addEventListener("click", exportFilteredJson);
  els.modalBackdrop.addEventListener("click", closeModal);
  els.modalClose.addEventListener("click", closeModal);
}

function switchMode(mode) {
  state.mode = mode;
  state.page = 1;
  els.btnModeAlbum.classList.toggle("active", mode === "album");
  els.btnModePhoto.classList.toggle("active", mode === "photo");
  renderFilters();
  renderCatalog();
}

function renderChipGroup(container, options, currentVal, onSelect) {
  container.innerHTML = "";
  options.forEach(([label, count]) => {
    const btn = document.createElement("button");
    btn.className = `chip ${currentVal === label ? "active" : ""}`;
    btn.textContent = count !== null ? `${label} (${count})` : label;
    btn.addEventListener("click", () => {
      onSelect(label);
      state.page = 1;
      renderFilters();
      renderCatalog();
    });
    container.appendChild(btn);
  });
}

function renderFilters() {
  const source = state.mode === "album" ? state.catalog.albums : state.catalog.photos;

  // Leagues
  const leagueCounts = {};
  source.forEach((item) => {
    leagueCounts[item.league] = (leagueCounts[item.league] || 0) + 1;
  });
  const leagueOpts = [["全部", source.length], ...Object.entries(leagueCounts).sort((a, b) => b[1] - a[1])];
  renderChipGroup(els.leagueFilters, leagueOpts, state.league, (val) => {
    state.league = val;
    state.team = "全部";
  });

  // Teams (scoped by league)
  const teamPool = state.league === "全部" ? source : source.filter((i) => i.league === state.league);
  const teamCounts = {};
  const teamColors = {};
  teamPool.forEach((item) => {
    teamCounts[item.team] = (teamCounts[item.team] || 0) + 1;
    teamColors[item.team] = item.teamColor;
  });
  const sortedTeams = Object.entries(teamCounts).sort((a, b) => b[1] - a[1]);
  els.teamCountHint.textContent = `(${sortedTeams.length})`;
  els.teamFilters.innerHTML = "";

  const allTeamBtn = document.createElement("button");
  allTeamBtn.className = `team-item ${state.team === "全部" ? "active" : ""}`;
  allTeamBtn.innerHTML = `<span>全部球队</span><span class="team-count">${teamPool.length}</span>`;
  allTeamBtn.addEventListener("click", () => {
    state.team = "全部";
    state.page = 1;
    renderFilters();
    renderCatalog();
  });
  els.teamFilters.appendChild(allTeamBtn);

  sortedTeams.forEach(([team, count]) => {
    const btn = document.createElement("button");
    btn.className = `team-item ${state.team === team ? "active" : ""}`;
    btn.innerHTML = `
      <span><span class="team-dot" style="background:${teamColors[team]}"></span>${escapeHtml(team)}</span>
      <span class="team-count">${count}</span>
    `;
    btn.addEventListener("click", () => {
      state.team = team;
      state.page = 1;
      renderFilters();
      renderCatalog();
    });
    els.teamFilters.appendChild(btn);
  });

  // Kit types
  const kitCounts = {};
  source.forEach((item) => {
    kitCounts[item.kitType] = (kitCounts[item.kitType] || 0) + 1;
  });
  renderChipGroup(
    els.kitFilters,
    [["全部", null], ...Object.entries(kitCounts).sort((a, b) => b[1] - a[1])],
    state.kitType,
    (val) => {
      state.kitType = val;
    }
  );

  // Versions
  const verCounts = {};
  source.forEach((item) => {
    verCounts[item.version] = (verCounts[item.version] || 0) + 1;
  });
  renderChipGroup(
    els.versionFilters,
    [["全部", null], ...Object.entries(verCounts).sort((a, b) => b[1] - a[1])],
    state.version,
    (val) => {
      state.version = val;
    }
  );

  // View filter
  const viewOpts =
    state.mode === "album"
      ? [["全部", null], ["双面齐全 (2/2)", null], ["含正面", null], ["含背面", null]]
      : [["全部", null], ["正面", null], ["背面", null]];
  renderChipGroup(els.viewFilters, viewOpts, state.viewFilter, (val) => {
    state.viewFilter = val;
  });
}

function getFilteredItems() {
  const source = state.mode === "album" ? state.catalog.albums : state.catalog.photos;

  const filtered = source.filter((item) => {
    if (state.league !== "全部" && item.league !== state.league) return false;
    if (state.team !== "全部" && item.team !== state.team) return false;
    if (state.kitType !== "全部" && item.kitType !== state.kitType) return false;
    if (state.version !== "全部" && item.version !== state.version) return false;

    if (state.mode === "album") {
      if (state.viewFilter === "双面齐全 (2/2)" && !item.isCompletePair) return false;
      if (state.viewFilter === "含正面" && !item.viewsAvailable.includes("正面")) return false;
      if (state.viewFilter === "含背面" && !item.viewsAvailable.includes("背面")) return false;
    } else {
      if (state.viewFilter !== "全部" && item.view !== state.viewFilter) return false;
    }

    if (state.search) {
      const haystack =
        state.mode === "album"
          ? `${item.albumId} ${item.team} ${item.teamEn} ${item.kitType} ${item.photos.map((p) => p.summary).join(" ")}`.toLowerCase()
          : `${item.id} ${item.albumId} ${item.team} ${item.teamEn} ${item.kitType} ${item.summary}`.toLowerCase();
      if (!haystack.includes(state.search)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    const batchA = state.mode === "album" ? Math.max(...a.batches) : a.batch;
    const batchB = state.mode === "album" ? Math.max(...b.batches) : b.batch;
    if (state.sort === "batch-desc") return batchB - batchA;
    if (state.sort === "batch-asc") return batchA - batchB;
    if (state.sort === "team-asc") return a.team.localeCompare(b.team, "zh-CN");
    if (state.sort === "album-desc") return Number(b.albumId) - Number(a.albumId);
    return 0;
  });

  return filtered;
}

function renderCatalog() {
  const items = getFilteredItems();
  els.kpiFiltered.textContent = items.length;

  const activeParts = [
    state.league !== "全部" ? state.league : null,
    state.team !== "全部" ? state.team : null,
    state.kitType !== "全部" ? state.kitType : null,
    state.version !== "全部" ? state.version : null,
    state.viewFilter !== "全部" ? state.viewFilter : null,
    state.search ? `关键词 "${state.search}"` : null,
  ].filter(Boolean);

  els.activeFilterSummary.textContent =
    activeParts.length > 0
      ? `筛选条件：${activeParts.join(" · ")} — 共 ${items.length} 项`
      : `显示全部 ${items.length} ${state.mode === "album" ? "套相册" : "张成品"}`;

  if (items.length === 0) {
    els.catalogGrid.innerHTML = "";
    els.emptyState.classList.remove("hidden");
    els.paginationBar.innerHTML = "";
    return;
  }
  els.emptyState.classList.add("hidden");

  const totalPages = Math.ceil(items.length / PAGE_SIZE);
  if (state.page > totalPages) state.page = totalPages;
  const start = (state.page - 1) * PAGE_SIZE;
  const pageItems = items.slice(start, start + PAGE_SIZE);

  els.catalogGrid.innerHTML = pageItems
    .map((item) => (state.mode === "album" ? renderAlbumCard(item) : renderPhotoCard(item)))
    .join("");

  bindCardInteractions();
  renderPagination(totalPages);
}

function renderAlbumCard(album) {
  const activeIdx = state.activeSlotByAlbum[album.albumId] ?? 0;
  const activePhoto = album.photos[activeIdx] || album.photos[0];
  const imgTag = buildImgTag(activePhoto);

  return `
    <article class="card" data-album-id="${album.albumId}">
      <figure class="card-media">
        <span class="badge-top-left">${escapeHtml(album.league)} · ${escapeHtml(album.kitType)}</span>
        <span class="badge-top-right">${album.isCompletePair ? "双面齐全 2/2" : `${album.photoCount} 张`}</span>
        ${imgTag}
        <div class="jersey-preview" aria-hidden="true">
          ${jerseySvg(album.teamColor, activePhoto.view === "正面" ? "FRONT" : activePhoto.view === "背面" ? "BACK" : "KIT")}
          <span class="preview-id">${activePhoto.id} · ${activePhoto.resolution || "高清"}</span>
        </div>
        <div class="view-tabs">
          ${album.photos
            .map(
              (p, idx) => `
            <button class="view-tab ${idx === activeIdx ? "active" : ""}" data-album-switch="${album.albumId}" data-idx="${idx}">
              ${escapeHtml(p.view)} (_${p.slot})
            </button>`
            )
            .join("")}
        </div>
      </figure>
      <div class="card-body">
        <div class="card-title-row">
          <h3 class="card-title">${escapeHtml(album.team)}</h3>
          <span class="tag">${escapeHtml(album.version)}</span>
        </div>
        <div class="card-tags">
          <span class="tag">相册 ${album.albumId}</span>
          <span class="tag">${escapeHtml(album.shootStyle)}</span>
          <span class="tag">第 ${album.batches.join(", ")} 批</span>
        </div>
        <figcaption class="card-desc">${escapeHtml(activePhoto.summary)}</figcaption>
        <div class="seo-box">
          <div style="color:#64748b;margin-bottom:3px">优化前: <code>${activePhoto.id}.jpg</code>${activePhoto.jpgKb ? ` (${activePhoto.jpgKb} KB)` : ""}</div>
          <div class="seo-row">
            <span class="seo-code" title="${escapeHtml(activePhoto.seoFilename)}">优化后: ${escapeHtml(activePhoto.seoFilename)}${activePhoto.webpKb ? ` (${activePhoto.webpKb} KB)` : ""}</span>
            <button class="btn-mini" data-copy="${escapeHtml(activePhoto.seoFilename)}">复制</button>
          </div>
        </div>
        <div class="card-footer">
          <span>ALT: ${escapeHtml(activePhoto.seoAlt)}</span>
          <button class="btn-detail" data-open-photo="${activePhoto.id}">质检与 SEO 详情 →</button>
        </div>
      </div>
    </article>
  `;
}

function renderPhotoCard(photo) {
  const imgTag = buildImgTag(photo);

  return `
    <article class="card">
      <figure class="card-media">
        <span class="badge-top-left">${escapeHtml(photo.league)} · ${escapeHtml(photo.kitType)}</span>
        <span class="badge-top-right">第 ${photo.batch} 批 · ${escapeHtml(photo.view)}</span>
        ${imgTag}
        <div class="jersey-preview" aria-hidden="true">
          ${jerseySvg(photo.teamColor, photo.viewEn.toUpperCase())}
          <span class="preview-id">${photo.id} · ${photo.resolution || "高清"}</span>
        </div>
      </figure>
      <div class="card-body">
        <div class="card-title-row">
          <h3 class="card-title">${escapeHtml(photo.team)}</h3>
          <span class="tag">${escapeHtml(photo.version)}</span>
        </div>
        <div class="card-tags">
          <span class="tag">相册 ${photo.albumId}</span>
          <span class="tag">${escapeHtml(photo.shootStyle)}</span>
          <span class="tag">${escapeHtml(photo.status)}</span>
        </div>
        <figcaption class="card-desc">${escapeHtml(photo.summary)}</figcaption>
        <div class="seo-box">
          <div style="color:#64748b;margin-bottom:3px">优化前: <code>${photo.id}.jpg</code>${photo.jpgKb ? ` (${photo.jpgKb} KB)` : ""}</div>
          <div class="seo-row">
            <span class="seo-code" title="${escapeHtml(photo.seoFilename)}">优化后: ${escapeHtml(photo.seoFilename)}${photo.webpKb ? ` (${photo.webpKb} KB)` : ""}</span>
            <button class="btn-mini" data-copy="${escapeHtml(photo.seoFilename)}">复制</button>
          </div>
        </div>
        <div class="card-footer">
          <span>Part ${photo.part}</span>
          <button class="btn-detail" data-open-photo="${photo.id}">质检与 SEO 详情 →</button>
        </div>
      </div>
    </article>
  `;
}

function bindCardInteractions() {
  document.querySelectorAll("[data-album-switch]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const albumId = btn.dataset.albumSwitch;
      const idx = Number(btn.dataset.idx);
      state.activeSlotByAlbum[albumId] = idx;
      renderCatalog();
    });
  });

  document.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(btn.dataset.copy);
      const orig = btn.textContent;
      btn.textContent = "已复制";
      setTimeout(() => (btn.textContent = orig), 1000);
    });
  });

  document.querySelectorAll("[data-open-photo]").forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.dataset.openPhoto));
  });
}

function openModal(photoId) {
  const photo = state.catalog.photos.find((p) => p.id === photoId);
  if (!photo) return;

  const fullSrc = photo.webpImage || photo.localImage;
  const sizeInfo = photo.webpKb
    ? `WebP: ${photo.webpKb} KB (原 JPG: ${photo.jpgKb} KB, 缩略图: ${photo.thumbKb} KB)`
    : "";

  const imgPreview = fullSrc
    ? `<div style="margin:12px 0;text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px;overflow:auto;max-height:440px">
         <img src="${fullSrc}" alt="${escapeHtml(photo.seoAlt)}" style="max-width:100%;max-height:400px;object-fit:contain;cursor:zoom-in" onclick="this.style.maxWidth = this.style.maxWidth === 'none' ? '100%' : 'none'; this.style.maxHeight = this.style.maxHeight === 'none' ? '400px' : 'none';" title="点击切换 100% 原图细节" />
       </div>`
    : "";

  els.modalBody.innerHTML = `
    <h2 style="margin-top:0">${escapeHtml(photo.team)} · ${escapeHtml(photo.kitType)} (${escapeHtml(photo.view)})</h2>
    <p style="color:#64748b;font-size:13px">编号：<code>${photo.id}</code> ｜ 相册：<code>${photo.albumId}</code> ｜ 第 ${photo.batch} 批（Part ${photo.part}）｜ 分辨率：${photo.resolution || "未标注"} ${sizeInfo ? `｜ ${sizeInfo}` : ""}</p>
    ${imgPreview}
    <h4>SEO / GEO / AEO 推荐字段</h4>
    <div class="seo-box" style="margin-bottom:14px">
      <div style="margin-bottom:6px"><strong>优化后 WebP 文件名：</strong><code>${escapeHtml(photo.seoFilename)}</code></div>
      <div style="margin-bottom:6px"><strong>建议 ALT 文案：</strong><code>${escapeHtml(photo.seoAlt)}</code></div>
      <div><strong>HTML 示例：</strong><code>&lt;img src="/images-seo/${escapeHtml(photo.seoFilename)}" alt="${escapeHtml(photo.seoAlt)}" width="${photo.width || ''}" height="${photo.height || ''}" loading="lazy"&gt;</code></div>
    </div>
    <h4>商品图视觉特征</h4>
    <p style="font-size:13.5px">${escapeHtml(photo.summary)}</p>
    <h4>原始验收与质检日志（折叠备份）</h4>
    <div class="raw-log">${escapeHtml(photo.rawLog)}</div>
  `;
  els.detailModal.classList.remove("hidden");
}

function closeModal() {
  els.detailModal.classList.add("hidden");
}

function renderPagination(totalPages) {
  if (totalPages <= 1) {
    els.paginationBar.innerHTML = "";
    return;
  }
  const btns = [];
  btns.push(`<button class="page-btn" ${state.page === 1 ? "disabled" : ""} data-page="${state.page - 1}">上一页</button>`);
  const start = Math.max(1, state.page - 2);
  const end = Math.min(totalPages, state.page + 2);
  for (let p = start; p <= end; p++) {
    btns.push(`<button class="page-btn ${p === state.page ? "active" : ""}" data-page="${p}">${p}</button>`);
  }
  btns.push(`<button class="page-btn" ${state.page === totalPages ? "disabled" : ""} data-page="${state.page + 1}">下一页</button>`);
  btns.push(`<span style="font-size:12px;color:#64748b">第 ${state.page} / ${totalPages} 页</span>`);
  els.paginationBar.innerHTML = btns.join("");

  els.paginationBar.querySelectorAll("[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.page = Number(btn.dataset.page);
      renderCatalog();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });
}

function exportFilteredJson() {
  const data = getFilteredItems();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jersey-catalog-${state.mode}-${data.length}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

init();
