/* global bootstrap */

const PORTFOLIO_VIEW_MODE_KEY = "portfolioViewMode";
const VIEW_MODES = ["guest", "recruit"];
/** 与 index.html 内联恢复脚本保持一致 */
const INDEX_SCROLL_KEY = "portfolioIndexScrollY";
const ENTRY_ANIM_FLAG = "portfolioEntryFadeInLeftOnce";

function portfolioIsIndexPage() {
  const p = location.pathname.replace(/\\/g, "/");
  const seg = (p.split("/").pop() || "").toLowerCase();
  return seg === "" || seg === "index.html";
}

/**
 * 离开首页后再返回时恢复上次滚动位置（同标签 sessionStorage）
 */
function initIndexScrollPersistence() {
  if (!portfolioIsIndexPage()) return;

  if ("scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  function saveIndexScroll() {
    try {
      sessionStorage.setItem(INDEX_SCROLL_KEY, String(Math.round(window.scrollY || window.pageYOffset || 0)));
    } catch {
      /* ignore */
    }
  }

  function shouldSkipRestoreForHash() {
    const h = location.hash;
    return Boolean(h && h.length > 1 && h !== "#top");
  }

  function restoreIndexScroll() {
    if (shouldSkipRestoreForHash()) return;
    let y = 0;
    try {
      const raw = sessionStorage.getItem(INDEX_SCROLL_KEY);
      if (raw == null || raw === "") return;
      y = Math.max(0, parseInt(raw, 10) || 0);
    } catch {
      return;
    }
    const sh = Math.max(
      document.documentElement?.scrollHeight || 0,
      document.body?.scrollHeight || 0,
    );
    const maxY = Math.max(0, sh - window.innerHeight);
    const top = Math.min(y, maxY);
    try {
      window.scrollTo({ top, left: 0, behavior: "instant" });
    } catch {
      window.scrollTo(0, top);
    }
    const se = document.scrollingElement || document.documentElement;
    if (se) se.scrollTop = top;
    if (document.body) document.body.scrollTop = top;
  }

  window.addEventListener("pagehide", saveIndexScroll);
  window.addEventListener("beforeunload", saveIndexScroll);

  let scrollSaveScheduled = false;
  window.addEventListener(
    "scroll",
    () => {
      if (scrollSaveScheduled) return;
      scrollSaveScheduled = true;
      requestAnimationFrame(() => {
        scrollSaveScheduled = false;
        saveIndexScroll();
      });
    },
    { passive: true },
  );

  /* 首页首屏恢复由 index.html 内联脚本 + portfolio-scroll-restore-pending 处理，避免先露顶再跳；此处仅作兜底 */
  if (!document.documentElement.classList.contains("portfolio-scroll-restore-pending")) {
    restoreIndexScroll();
    requestAnimationFrame(() => restoreIndexScroll());
  }

  window.addEventListener("load", () => {
    if (!document.documentElement.classList.contains("portfolio-scroll-restore-pending")) {
      restoreIndexScroll();
    }
  });

  window.addEventListener("pageshow", (ev) => {
    if (ev.persisted) {
      requestAnimationFrame(() => restoreIndexScroll());
    }
  });
}

function getPortfolioViewMode() {
  try {
    const v = localStorage.getItem(PORTFOLIO_VIEW_MODE_KEY);
    return VIEW_MODES.includes(v) ? v : "recruit";
  } catch {
    return "recruit";
  }
}

const ABOUT_FLIP_MS = 620;
let aboutFlipRunning = false;

function finishPortfolioViewModeUI(mode) {
  updateViewModeToggleUI(mode);
  syncContactModalButton(mode);
  syncAboutPrivateAria(mode);
  dismissSocialModalIfGuest(mode);
}

function applyPortfolioViewModeImmediate(mode) {
  if (!VIEW_MODES.includes(mode)) return;
  try {
    localStorage.setItem(PORTFOLIO_VIEW_MODE_KEY, mode);
  } catch {
    /* ignore */
  }
  document.documentElement.setAttribute("data-view-mode", mode);
  document.documentElement.removeAttribute("data-about-anim");
  const stage = document.getElementById("aboutFlipStage");
  stage?.classList.remove("about-flip-stage--to-recruit", "about-flip-stage--to-guest");
  finishPortfolioViewModeUI(mode);
}

function runAboutFlipAnimation(mode) {
  const stage = document.getElementById("aboutFlipStage");
  if (!stage || aboutFlipRunning) return;
  aboutFlipRunning = true;
  const pill = document.getElementById("viewModePill");
  pill?.classList.add("is-locked");

  document.documentElement.setAttribute("data-about-anim", mode === "recruit" ? "to-recruit" : "to-guest");
  try {
    localStorage.setItem(PORTFOLIO_VIEW_MODE_KEY, mode);
  } catch {
    /* ignore */
  }
  document.documentElement.setAttribute("data-view-mode", mode);
  updateViewModeToggleUI(mode);
  syncContactModalButton(mode);
  syncAboutPrivateAria(mode);
  dismissSocialModalIfGuest(mode);
  stage.classList.remove("about-flip-stage--to-recruit", "about-flip-stage--to-guest");
  void stage.offsetWidth;
  stage.classList.add(mode === "recruit" ? "about-flip-stage--to-recruit" : "about-flip-stage--to-guest");

  window.setTimeout(() => {
    document.documentElement.removeAttribute("data-about-anim");
    stage.classList.remove("about-flip-stage--to-recruit", "about-flip-stage--to-guest");
    aboutFlipRunning = false;
    pill?.classList.remove("is-locked");
    finishPortfolioViewModeUI(mode);
  }, ABOUT_FLIP_MS);
}

function setPortfolioViewMode(mode) {
  if (!VIEW_MODES.includes(mode)) return;
  const prev =
    document.documentElement.getAttribute("data-view-mode") || getPortfolioViewMode();
  const stage = document.getElementById("aboutFlipStage");
  const reduced = prefersReducedMotion();

  if (reduced || !stage || prev === mode) {
    applyPortfolioViewModeImmediate(mode);
    return;
  }

  runAboutFlipAnimation(mode);
}

function updateViewModeToggleUI(mode) {
  document.querySelectorAll(".view-mode-pill__btn").forEach((btn) => {
    const v = btn.getAttribute("data-view-mode-value");
    const on = v === mode;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
}

function syncContactModalButton(mode) {
  const btn = document.getElementById("footerContactBtn");
  if (!btn) return;
  if (mode === "guest") {
    btn.removeAttribute("data-bs-toggle");
    btn.removeAttribute("data-bs-target");
  } else {
    btn.setAttribute("data-bs-toggle", "modal");
    btn.setAttribute("data-bs-target", "#socialModal");
  }
}

function syncAboutPrivateAria(mode) {
  const reveal = document.querySelector(".about-reveal");
  if (reveal) {
    reveal.setAttribute("aria-hidden", mode === "guest" ? "true" : "false");
    if ("inert" in reveal) reveal.inert = mode === "guest";
  }
  const note = document.querySelector(".about-guest-placeholder");
  if (note) {
    note.setAttribute("aria-hidden", mode === "recruit" ? "true" : "false");
    if ("inert" in note) note.inert = mode === "recruit";
  }
}

function dismissSocialModalIfGuest(mode) {
  if (mode !== "guest" || typeof bootstrap === "undefined") return;
  const modalEl = document.getElementById("socialModal");
  if (!modalEl) return;
  const inst = bootstrap.Modal.getInstance(modalEl);
  if (inst) inst.hide();
}

function showGuestHint(message) {
  let el = document.getElementById("guestHintToast");
  if (!el) {
    el = document.createElement("div");
    el.id = "guestHintToast";
    el.className = "guest-hint-toast";
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.classList.add("is-visible");
  clearTimeout(showGuestHint._t);
  showGuestHint._t = setTimeout(() => el.classList.remove("is-visible"), 4000);
}

function injectViewModeToggle() {
  const collapse = document.getElementById("topNav");
  if (!collapse || document.getElementById("viewModePill")) return;

  const wrap = document.createElement("div");
  wrap.className = "view-mode-pill-wrap";
  wrap.id = "viewModePill";

  const group = document.createElement("div");
  group.className = "view-mode-pill";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "选择游客或求职浏览模式");

  const mkBtn = (value, label) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "view-mode-pill__btn";
    b.setAttribute("data-view-mode-value", value);
    b.setAttribute("aria-pressed", "false");
    b.textContent = label;
    b.addEventListener("click", () => setPortfolioViewMode(value));
    return b;
  };

  group.append(mkBtn("guest", "游客"), mkBtn("recruit", "求职"));
  wrap.appendChild(group);

  const ul = collapse.querySelector("ul.navbar-nav");
  if (ul && ul.nextSibling) {
    collapse.insertBefore(wrap, ul.nextSibling);
  } else {
    collapse.appendChild(wrap);
  }
}

function initPortfolioViewMode() {
  injectViewModeToggle();
  const mode = getPortfolioViewMode();
  setPortfolioViewMode(mode);

  document.querySelectorAll("[data-requires-recruit='true']").forEach((el) => {
    el.addEventListener(
      "click",
      (e) => {
        if (getPortfolioViewMode() === "guest") {
          e.preventDefault();
          showGuestHint("当前为游客模式，详细资料已隐藏。请切换为「求职」后再试。");
        }
      },
      true
    );
  });

  const contactBtn = document.getElementById("footerContactBtn");
  if (contactBtn) {
    contactBtn.addEventListener(
      "click",
      (e) => {
        if (getPortfolioViewMode() === "guest") {
          e.preventDefault();
          e.stopImmediatePropagation();
          showGuestHint("当前为游客模式，「联系我」入口已关闭。请切换为「求职」后再试。");
        }
      },
      true
    );
  }
}

function prefersReducedMotion() {
  return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function initEntryAnimations() {
  if (prefersReducedMotion()) return;
  let skip = false;
  try {
    skip = sessionStorage.getItem(ENTRY_ANIM_FLAG) === "1";
  } catch {
    skip = false;
  }
  if (skip) return;
  document.querySelectorAll("[data-animate='in-left']").forEach((el) => {
    el.classList.add("animate__animated", "animate__fadeInLeft");
  });
  try {
    sessionStorage.setItem(ENTRY_ANIM_FLAG, "1");
  } catch {
    /* ignore */
  }
}

function initZoomModal() {
  const modalEl = document.getElementById("zoomModal");
  if (!modalEl) return;

  modalEl.classList.remove("fade");

  const imgEl = modalEl.querySelector("[data-zoom-image]");
  const titleEl = modalEl.querySelector("[data-zoom-title]");
  const captionEl = modalEl.querySelector("[data-zoom-caption]");
  const dialogEl = modalEl.querySelector(".modal-dialog");
  const prevBtn = modalEl.querySelector("[data-zoom-prev]");
  const nextBtn = modalEl.querySelector("[data-zoom-next]");

  const modal = bootstrap.Modal.getOrCreateInstance(modalEl, {
    backdrop: true,
    focus: true,
  });

  let zoomSeriesState = null;

  /** 平移缩放：translate + scale，原点在画布左上角（视口内坐标） */
  let panTx = 0;
  let panTy = 0;
  let panScale = 1;
  let dragMouse = null;
  let touchPan = null;
  let pinch = null;

  function getZoomFrameEl() {
    if (!imgEl) return null;
    const vp = imgEl.closest("[data-zoom-viewport]");
    return vp ? vp.parentElement : imgEl.parentElement;
  }

  function ensureZoomPanWrap() {
    if (!imgEl || imgEl.closest("[data-zoom-viewport]")) return;
    const frame = imgEl.parentElement;
    if (!frame) return;
    const viewport = document.createElement("div");
    viewport.setAttribute("data-zoom-viewport", "");
    const canvas = document.createElement("div");
    canvas.setAttribute("data-zoom-canvas", "");
    frame.insertBefore(viewport, imgEl);
    viewport.appendChild(canvas);
    canvas.appendChild(imgEl);
  }

  function getZoomViewportCanvas() {
    if (!imgEl) return { viewport: null, canvas: null };
    const viewport = imgEl.closest("[data-zoom-viewport]");
    const canvas = imgEl.closest("[data-zoom-canvas]");
    return { viewport, canvas };
  }

  function applyPanZoomTransform() {
    const { viewport, canvas } = getZoomViewportCanvas();
    if (!canvas) return;
    canvas.style.transform = `translate3d(${panTx}px, ${panTy}px, 0) scale(${panScale})`;
    if (viewport) viewport.classList.toggle("is-zoomed", panScale > 1.005);
  }

  function resetPanZoomVisual() {
    panTx = 0;
    panTy = 0;
    panScale = 1;
    dragMouse = null;
    touchPan = null;
    pinch = null;
    applyPanZoomTransform();
    const { viewport } = getZoomViewportCanvas();
    if (viewport) {
      viewport.classList.remove("is-zoomed");
      if (!imgEl.closest(".ratio")) {
        viewport.style.height = "";
        viewport.style.minHeight = "";
      }
    }
  }

  function clearZoomDialogSizing() {
    if (!dialogEl) return;
    dialogEl.style.width = "";
    dialogEl.style.maxWidth = "";
  }

  /** contain：在弹窗显示前按 natural 尺寸与视口上限算好画幅与对话框宽度，避免打开后再撑开 */
  function layoutContainBeforeShow() {
    const { viewport } = getZoomViewportCanvas();
    if (!viewport || !imgEl) return;
    const iw = imgEl.naturalWidth;
    const ih = imgEl.naturalHeight;
    if (!iw || !ih) {
      recenterPanZoom();
      return;
    }
    const winW = window.innerWidth;
    const winH = window.innerHeight;
    const vvH = window.visualViewport?.height ?? winH;
    const maxDialogOuter = Math.min(winW * 0.98, 1400);
    const horizontalChrome = 56;
    const navReserve = Math.min(118, winW * 0.2);
    const innerMaxW = Math.max(160, maxDialogOuter - horizontalChrome);
    const capW = Math.max(80, innerMaxW - navReserve - 12);
    const headerCaptionReserve = 132;
    const capH = Math.max(80, Math.min(vvH * 0.88, winH * 0.88) - headerCaptionReserve);

    const s = Math.min(capW / iw, capH / ih, 1);
    const dw = Math.round(iw * s);
    const dh = Math.round(ih * s);

    viewport.style.minHeight = `${dh}px`;
    viewport.style.height = `${dh}px`;

    const dialogTargetW = Math.min(maxDialogOuter, Math.ceil(dw + navReserve + horizontalChrome + 12));
    if (dialogEl) {
      dialogEl.style.width = `${dialogTargetW}px`;
      dialogEl.style.maxWidth = `${dialogTargetW}px`;
    }

    const vpLogicalW = Math.max(dw, dialogTargetW - horizontalChrome - navReserve);
    panTx = Math.round((vpLogicalW - dw) / 2);
    panTy = 0;
    panScale = 1;
    applyPanZoomTransform();
  }

  function recenterPanZoom() {
    const { viewport, canvas } = getZoomViewportCanvas();
    if (!viewport || !canvas || !imgEl) return;
    const inRatio = Boolean(imgEl.closest(".ratio"));
    if (inRatio) {
      viewport.style.height = "";
      viewport.style.minHeight = "";
      panTx = 0;
      panTy = 0;
      panScale = 1;
    } else {
      panScale = 1;
      const dw = imgEl.offsetWidth || 0;
      const dh = imgEl.offsetHeight || 0;
      if (dw > 0 && dh > 0) {
        viewport.style.minHeight = `${dh}px`;
        viewport.style.height = `${dh}px`;
        const vw = viewport.clientWidth;
        const vh = viewport.clientHeight;
        panTx = (vw - dw) / 2;
        panTy = (vh - dh) / 2;
      } else {
        viewport.style.height = "";
        viewport.style.minHeight = "";
        panTx = 0;
        panTy = 0;
      }
    }
    applyPanZoomTransform();
  }

  function collectSeriesSlides(seriesId) {
    if (!seriesId) return [];
    const out = [];
    document.querySelectorAll("[data-zoom-series]").forEach((el) => {
      if (el.getAttribute("data-zoom-series") !== seriesId) return;
      const src = el.getAttribute("data-src") || el.querySelector("img")?.getAttribute("src") || "";
      if (!src) return;
      out.push({
        src,
        title: el.getAttribute("data-title") || el.getAttribute("aria-label") || "作品预览",
        caption: el.getAttribute("data-caption") || "",
        fit: el.getAttribute("data-zoom-fit") === "cover" ? "cover" : "contain",
      });
    });
    return out;
  }

  function syncZoomNav() {
    const active = Boolean(zoomSeriesState && zoomSeriesState.slides.length > 1);
    if (prevBtn) prevBtn.hidden = !active;
    if (nextBtn) nextBtn.hidden = !active;
  }

  function applyZoomLayout(fit) {
    if (!imgEl) return;
    const frame = getZoomFrameEl();
    if (!frame) return;
    const mode = fit === "contain" ? "contain" : "cover";
    if (mode === "contain") {
      frame.className = "zoom-modal-frame zoom-modal-frame--contain rounded-4 overflow-hidden border border-white";
      imgEl.removeAttribute("style");
    } else {
      clearZoomDialogSizing();
      frame.className = "ratio ratio-16x9 rounded-4 overflow-hidden border border-white";
      imgEl.setAttribute("style", "object-fit: cover; width:100%; height:100%;");
    }
    if (dialogEl) {
      dialogEl.classList.toggle("modal-xl", mode === "contain");
      dialogEl.classList.toggle("modal-lg", mode !== "contain");
    }
  }

  function applyZoomSlide(slide, { revealModal }) {
    if (!slide || !imgEl) return;

    void (async () => {
      resetPanZoomVisual();
      clearZoomDialogSizing();
      imgEl.src = slide.src || "";
      if (titleEl) titleEl.textContent = slide.title || "预览";
      if (captionEl) captionEl.textContent = slide.caption || "";
      applyZoomLayout(slide.fit === "contain" ? "contain" : "cover");

      try {
        if (typeof imgEl.decode === "function") {
          await imgEl.decode();
        } else if (!imgEl.complete) {
          await new Promise((resolve) => {
            imgEl.addEventListener("load", resolve, { once: true });
            imgEl.addEventListener("error", resolve, { once: true });
          });
        }
      } catch {
        /* ignore */
      }

      const isContain = slide.fit === "contain";
      if (isContain) {
        layoutContainBeforeShow();
      } else {
        recenterPanZoom();
      }

      if (revealModal) {
        modal.show();
      }

      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      recenterPanZoom();
    })();
  }

  modalEl.addEventListener("hidden.bs.modal", () => {
    zoomSeriesState = null;
    syncZoomNav();
    resetPanZoomVisual();
    clearZoomDialogSizing();
    applyZoomLayout("cover");
  });

  function openZoomFromItem(item) {
    const src = item.getAttribute("data-src") || item.querySelector("img")?.getAttribute("src") || "";
    const title = item.getAttribute("data-title") || item.getAttribute("aria-label") || "作品预览";
    const caption = item.getAttribute("data-caption") || "";
    const fit = item.getAttribute("data-zoom-fit") === "cover" ? "cover" : "contain";
    const seriesId = item.getAttribute("data-zoom-series");
    const slides = collectSeriesSlides(seriesId);
    let index = 0;
    if (slides.length > 0) {
      const i = slides.findIndex((s) => s.src === src);
      index = i >= 0 ? i : 0;
    }
    zoomSeriesState = slides.length > 1 ? { slides, index } : null;
    syncZoomNav();
    const slide = zoomSeriesState ? zoomSeriesState.slides[zoomSeriesState.index] : { src, title, caption, fit };
    applyZoomSlide(slide, { revealModal: true });
  }

  function stepZoomSeries(delta) {
    if (!zoomSeriesState || zoomSeriesState.slides.length <= 1) return;
    const n = zoomSeriesState.slides.length;
    zoomSeriesState.index = (zoomSeriesState.index + delta + n) % n;
    applyZoomSlide(zoomSeriesState.slides[zoomSeriesState.index], { revealModal: false });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      stepZoomSeries(-1);
    });
  }
  if (nextBtn) {
    nextBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      stepZoomSeries(1);
    });
  }

  modalEl.addEventListener("keydown", (e) => {
    if (!zoomSeriesState || zoomSeriesState.slides.length <= 1) return;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepZoomSeries(-1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      stepZoomSeries(1);
    }
  });

  document.querySelectorAll("[data-zoomable='true']").forEach((item) => {
    item.addEventListener("click", () => {
      openZoomFromItem(item);
    });
    item.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openZoomFromItem(item);
      }
    });
  });

  ensureZoomPanWrap();

  const { viewport: zoomViewport } = getZoomViewportCanvas();
  if (zoomViewport && !prefersReducedMotion()) {
    zoomViewport.addEventListener(
      "wheel",
      (e) => {
        const { viewport, canvas } = getZoomViewportCanvas();
        if (!viewport || !canvas) return;
        e.preventDefault();
        e.stopPropagation();
        const bounds = viewport.getBoundingClientRect();
        const x = e.clientX - bounds.left;
        const y = e.clientY - bounds.top;
        const factor = Math.exp(-e.deltaY * 0.0011);
        const nextScale = Math.min(5, Math.max(1, panScale * factor));
        if (Math.abs(nextScale - panScale) < 1e-9) return;
        const ratio = nextScale / panScale;
        panTx = x - (x - panTx) * ratio;
        panTy = y - (y - panTy) * ratio;
        panScale = nextScale;
        applyPanZoomTransform();
      },
      { passive: false },
    );

    zoomViewport.addEventListener("mousedown", (e) => {
      if (e.button !== 0) return;
      if (panScale <= 1) return;
      dragMouse = { x: e.clientX, y: e.clientY, tx: panTx, ty: panTy };
      e.preventDefault();
    });

    window.addEventListener("mousemove", (e) => {
      if (!dragMouse) return;
      panTx = dragMouse.tx + (e.clientX - dragMouse.x);
      panTy = dragMouse.ty + (e.clientY - dragMouse.y);
      applyPanZoomTransform();
    });

    window.addEventListener("mouseup", () => {
      dragMouse = null;
    });

    function touchDist(t0, t1) {
      const dx = t1.clientX - t0.clientX;
      const dy = t1.clientY - t0.clientY;
      return Math.hypot(dx, dy);
    }

    zoomViewport.addEventListener(
      "touchstart",
      (e) => {
        const { viewport } = getZoomViewportCanvas();
        if (!viewport) return;
        const b = viewport.getBoundingClientRect();
        if (e.touches.length === 2) {
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          pinch = {
            dist0: touchDist(t0, t1),
            scale0: panScale,
            midX: (t0.clientX + t1.clientX) / 2 - b.left,
            midY: (t0.clientY + t1.clientY) / 2 - b.top,
          };
          touchPan = null;
        } else if (e.touches.length === 1 && panScale > 1) {
          const t = e.touches[0];
          touchPan = { x: t.clientX, y: t.clientY, tx: panTx, ty: panTy };
          pinch = null;
        }
      },
      { passive: true },
    );

    zoomViewport.addEventListener(
      "touchmove",
      (e) => {
        const { viewport } = getZoomViewportCanvas();
        if (!viewport) return;
        const b = viewport.getBoundingClientRect();
        if (pinch && e.touches.length === 2) {
          e.preventDefault();
          const t0 = e.touches[0];
          const t1 = e.touches[1];
          const d = touchDist(t0, t1);
          if (pinch.dist0 < 1) return;
          const nextScale = Math.min(5, Math.max(1, pinch.scale0 * (d / pinch.dist0)));
          const mx = (t0.clientX + t1.clientX) / 2 - b.left;
          const my = (t0.clientY + t1.clientY) / 2 - b.top;
          const ratio = nextScale / panScale;
          panTx = mx - (mx - panTx) * ratio;
          panTy = my - (my - panTy) * ratio;
          panScale = nextScale;
          applyPanZoomTransform();
        } else if (touchPan && e.touches.length === 1 && panScale > 1) {
          e.preventDefault();
          const t = e.touches[0];
          panTx = touchPan.tx + (t.clientX - touchPan.x);
          panTy = touchPan.ty + (t.clientY - touchPan.y);
          applyPanZoomTransform();
        }
      },
      { passive: false },
    );

    zoomViewport.addEventListener(
      "touchend",
      (e) => {
        if (e.touches.length < 2) pinch = null;
        if (e.touches.length === 0) touchPan = null;
        if (e.touches.length === 1) {
          const t = e.touches[0];
          touchPan = { x: t.clientX, y: t.clientY, tx: panTx, ty: panTy };
        }
      },
      { passive: true },
    );
  }
}

function initActiveNav() {
  const path = location.pathname.replace(/\\/g, "/");
  const current = path.split("/").pop() || "index.html";
  document.querySelectorAll("[data-nav]").forEach((a) => {
    const href = (a.getAttribute("href") || "").split("/").pop();
    if (href && href === current) a.classList.add("active");
  });
}

function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}

function initPageFlowers() {
  const hero = document.querySelector(".hero");
  const layer = document.getElementById("heroFlowersLayer");
  const flowers = layer ? Array.from(layer.querySelectorAll(".page-flower")) : [];
  if (!hero || !layer || flowers.length !== 3) return;

  const gap = 22;
  /** 额外净空：边缘接近尚未重叠时即开始排斥 */
  const proximityComfort = 28;
  /** 沿路径飞行时：显示位置跟上目标的时间常数（秒） */
  const smoothTauSec = 0.2;
  /** 因防重叠被推开时：更舒缓地靠近目标，避免突然甩位 */
  const smoothTauSeparationSec = 0.52;
  const edgePad = 8;
  let areaRatios = [1, 1, 1];
  const state = new Map();
  let rafId = 0;
  let reduced = prefersReducedMotion();
  let lastHeroW = 0;
  let lastHeroH = 0;

  function recordHeroDims() {
    const { w, h } = heroSize();
    lastHeroW = w;
    lastHeroH = h;
  }

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** 三朵花边长比 7:4:1（面积权 49:16:1）；洗牌决定哪朵大/中/小，点击再洗即随机换角色。 */
  function shuffleFlowerSizeRoles() {
    areaRatios = shuffleInPlace([49, 16, 1]);
  }

  function heroSize() {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    return { w: Math.max(1, w), h: Math.max(1, h) };
  }

  function applySizesFromRatios() {
    const { w, h } = heroSize();
    const heroArea = w * h;
    const targetSum = heroArea * 0.5;
    const sumR = areaRatios[0] + areaRatios[1] + areaRatios[2];
    const minS = Math.max(40, Math.min(w, h) * 0.07);
    const maxS = Math.min(w, h) * 0.46;

    let sides = areaRatios.map((r) => Math.sqrt((targetSum * r) / sumR));

    for (let iter = 0; iter < 12; iter++) {
      sides = sides.map((s) => Math.min(maxS, Math.max(minS, s)));
      const sumSq = sides[0] ** 2 + sides[1] ** 2 + sides[2] ** 2;
      if (sumSq < 1e-4) break;
      const k = Math.sqrt(targetSum / sumSq);
      sides = sides.map((s) => s * k);
    }

    sides = sides.map((s) => Math.min(maxS, Math.max(minS, s)));

    flowers.forEach((el, i) => {
      el.style.setProperty("--flower-size", `${Math.round(sides[i])}px`);
    });
  }

  function halfExtents(el) {
    const r = el.getBoundingClientRect();
    return { hw: r.width / 2, hh: r.height / 2 };
  }

  function radiusForSep(hw, hh) {
    return Math.max(hw, hh);
  }

  function randomBoundaryPoint(w, h, m) {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) return { x: m, y: m + Math.random() * Math.max(1, h - 2 * m) };
    if (side === 1) return { x: w - m, y: m + Math.random() * Math.max(1, h - 2 * m) };
    if (side === 2) return { x: m + Math.random() * Math.max(1, w - 2 * m), y: m };
    return { x: m + Math.random() * Math.max(1, w - 2 * m), y: h - m };
  }

  function randomInteriorPoint(w, h, m) {
    const rw = Math.max(1, w - 2 * m);
    const rh = Math.max(1, h - 2 * m);
    return { x: m + Math.random() * rw, y: m + Math.random() * rh };
  }

  function legFrom(sx, sy, el, now) {
    const { w, h } = heroSize();
    const { hw, hh } = halfExtents(el);
    const m = Math.max(hw, hh) + 14;
    const minSpan = Math.min(w, h) * 0.32;
    let ex;
    let ey;
    for (let tries = 0; tries < 28; tries++) {
      const b = randomBoundaryPoint(w, h, m);
      if (Math.hypot(b.x - sx, b.y - sy) >= minSpan) {
        ex = b.x;
        ey = b.y;
        break;
      }
    }
    if (ex === undefined) {
      ex = Math.max(m, w - m);
      ey = Math.max(m, h - m);
    }
    return {
      sx,
      sy,
      ex,
      ey,
      t0: now,
      duration: 10000 + Math.random() * 8000,
      rotDir: Math.random() < 0.5 ? 1 : -1,
    };
  }

  function clampPose(p, w, h) {
    const m = radiusForSep(p.hw, p.hh) + edgePad;
    p.x = Math.max(m, Math.min(w - m, p.x));
    p.y = Math.max(m, Math.min(h - m, p.y));
  }

  /** 把花朵中心推离首页主标题区域，避免大图块叠在字上（与 CSS 高层级配合） */
  function repelFlowersFromTitleArea(poses) {
    const title = document.querySelector(".hero-title");
    if (!title) return;
    const hr = hero.getBoundingClientRect();
    const tr = title.getBoundingClientRect();
    const margin = 56;
    const l = tr.left - hr.left - margin;
    const t = tr.top - hr.top - margin;
    const r = tr.right - hr.left + margin;
    const b = tr.bottom - hr.top + margin;

    poses.forEach((p) => {
      const rad = radiusForSep(p.hw, p.hh);
      const nx = Math.max(l, Math.min(r, p.x));
      const ny = Math.max(t, Math.min(b, p.y));
      const d = Math.hypot(p.x - nx, p.y - ny);
      if (d < rad + 12) {
        const push = rad + 12 - d + 8;
        let ux = p.x - nx;
        let uy = p.y - ny;
        if (Math.abs(ux) < 1e-4 && Math.abs(uy) < 1e-4) {
          ux = p.x - (l + r) * 0.5;
          uy = p.y - (t + b) * 0.5;
        }
        const len = Math.hypot(ux, uy) || 1;
        p.x += (ux / len) * push;
        p.y += (uy / len) * push;
      }
    });
  }

  /** 计算分离后的目标位置：含接近净空；完全重合时用固定角避免随机跳变 */
  function separatePoses(poses) {
    const n = poses.length;
    const clearance = gap + proximityComfort;
    for (let pass = 0; pass < 28; pass++) {
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const a = poses[i];
          const b = poses[j];
          const ra = radiusForSep(a.hw, a.hh);
          const rb = radiusForSep(b.hw, b.hh);
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          const minD = ra + rb + clearance;
          if (dist < 1e-4) {
            const ia = flowers.indexOf(a.el);
            const ib = flowers.indexOf(b.el);
            const ang = (((ia * 137 + ib * 89) % 360) * Math.PI) / 180;
            dx = Math.cos(ang);
            dy = Math.sin(ang);
            dist = 1;
          }
          if (dist >= minD) continue;
          /** 略减小单次推开量、略增迭代，目标位更渐进，配合屏幕平滑后更不「弹」 */
          const push = (minD - dist) * 0.24;
          const ux = dx / dist;
          const uy = dy / dist;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }
  }

  function placeFlower(el, x, y, rotDeg) {
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.transform = `translate(-50%, -50%) rotate(${rotDeg}deg)`;
  }

  /** 随机初始中心点 + 分离 + 夹紧，再为每朵花生成第一段路径 */
  function initLegs(now) {
    const { w, h } = heroSize();
    applySizesFromRatios();

    const poses = flowers.map((el) => {
      const { hw, hh } = halfExtents(el);
      const m = Math.max(hw, hh) + 14;
      const p = randomInteriorPoint(w, h, m);
      return { el, x: p.x, y: p.y, hw, hh };
    });

    for (let iter = 0; iter < 20; iter++) {
      separatePoses(poses);
      poses.forEach((p) => clampPose(p, w, h));
    }
    for (let iter = 0; iter < 8; iter++) {
      repelFlowersFromTitleArea(poses);
      separatePoses(poses);
      poses.forEach((p) => clampPose(p, w, h));
    }

    flowers.forEach((el, i) => {
      const p = poses[i];
      const L = legFrom(p.x, p.y, el, now + i * 700);
      state.set(el, { ...L, rx: p.x, ry: p.y });
      placeFlower(el, p.x, p.y, 0);
    });
    recordHeroDims();
  }

  function staticLayoutReduced() {
    cancelAnimationFrame(rafId);
    rafId = 0;
    const { w, h } = heroSize();
    applySizesFromRatios();
    const poses = flowers.map((el) => {
      const { hw, hh } = halfExtents(el);
      return { el, x: w * (0.2 + Math.random() * 0.6), y: h * (0.18 + Math.random() * 0.64), hw, hh };
    });
    for (let iter = 0; iter < 24; iter++) {
      separatePoses(poses);
      poses.forEach((p) => clampPose(p, w, h));
    }
    for (let iter = 0; iter < 8; iter++) {
      repelFlowersFromTitleArea(poses);
      separatePoses(poses);
      poses.forEach((p) => clampPose(p, w, h));
    }
    poses.forEach((p) => placeFlower(p.el, p.x, p.y, 0));
    recordHeroDims();
  }

  /** 减少动画模式下点击：只改大小，位置沿用当前坐标并做分离 */
  function applySizesKeepPositionsReduced() {
    const { w, h } = heroSize();
    applySizesFromRatios();
    const poses = flowers.map((el) => {
      const left = parseFloat(el.style.left);
      const top = parseFloat(el.style.top);
      const { hw, hh } = halfExtents(el);
      const x = Number.isFinite(left) ? left : w / 2;
      const y = Number.isFinite(top) ? top : h / 2;
      return { el, x, y, hw, hh };
    });
    for (let iter = 0; iter < 24; iter++) {
      separatePoses(poses);
      poses.forEach((p) => clampPose(p, w, h));
    }
    for (let iter = 0; iter < 8; iter++) {
      repelFlowersFromTitleArea(poses);
      separatePoses(poses);
      poses.forEach((p) => clampPose(p, w, h));
    }
    poses.forEach((p) => placeFlower(p.el, p.x, p.y, 0));
    recordHeroDims();
  }

  let tickPrevNow = performance.now();

  function tick(now) {
    if (reduced) return;
    const dt = Math.min(1 / 24, Math.max(0, (now - tickPrevNow) / 1000));
    tickPrevNow = now;

    const { w, h } = heroSize();
    const items = [];

    flowers.forEach((el) => {
      const st = state.get(el);
      if (!st) return;
      let t = (now - st.t0) / st.duration;
      while (t >= 1) {
        const next = legFrom(st.ex, st.ey, el, now);
        Object.assign(st, next);
        t = (now - st.t0) / st.duration;
      }
      const { hw, hh } = halfExtents(el);
      let nx;
      let ny;
      let rot;
      if (t < 0) {
        nx = st.sx;
        ny = st.sy;
        rot = 0;
      } else {
        const e = easeInOut(t);
        nx = st.sx + (st.ex - st.sx) * e;
        ny = st.sy + (st.ey - st.sy) * e;
        rot = t * 360 * st.rotDir;
      }
      items.push({ el, st, nx, ny, hw, hh, rot });
    });

    const work = items.map((it) => ({
      el: it.el,
      x: it.nx,
      y: it.ny,
      hw: it.hw,
      hh: it.hh,
    }));
    separatePoses(work);
    work.forEach((p) => clampPose(p, w, h));
    repelFlowersFromTitleArea(work);
    separatePoses(work);
    work.forEach((p) => clampPose(p, w, h));

    items.forEach((it, i) => {
      const st = it.st;
      let tx = work[i].x;
      let ty = work[i].y;
      if (typeof st.rx !== "number" || typeof st.ry !== "number") {
        st.rx = it.nx;
        st.ry = it.ny;
      }
      const sepDelta = Math.hypot(tx - it.nx, ty - it.ny);
      const tau = sepDelta > 2.5 ? smoothTauSeparationSec : smoothTauSec;
      const smoothAlpha = 1 - Math.exp(-dt / tau);
      st.rx += (tx - st.rx) * smoothAlpha;
      st.ry += (ty - st.ry) * smoothAlpha;
      const m = radiusForSep(it.hw, it.hh) + edgePad;
      st.rx = Math.max(m, Math.min(w - m, st.rx));
      st.ry = Math.max(m, Math.min(h - m, st.ry));
      placeFlower(it.el, st.rx, st.ry, it.rot);
    });

    rafId = requestAnimationFrame(tick);
  }

  function startMotion() {
    cancelAnimationFrame(rafId);
    reduced = prefersReducedMotion();
    if (reduced) {
      staticLayoutReduced();
      return;
    }
    requestAnimationFrame((now) => {
      initLegs(now);
      tickPrevNow = now;
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(tick);
    });
  }

  /** 窗口变化：保持当前三档比例与飞行进度，只缩放坐标与像素尺寸 */
  function adaptHeroResize() {
    reduced = prefersReducedMotion();
    const { w, h } = heroSize();
    if (reduced) {
      staticLayoutReduced();
      return;
    }
    if (lastHeroW < 8 || lastHeroH < 8) {
      startMotion();
      return;
    }
    const sx = w / lastHeroW;
    const sy = h / lastHeroH;
    flowers.forEach((el) => {
      const st = state.get(el);
      if (!st) return;
      st.sx *= sx;
      st.ex *= sx;
      st.sy *= sy;
      st.ey *= sy;
      if (typeof st.rx === "number") st.rx *= sx;
      if (typeof st.ry === "number") st.ry *= sy;
    });
    applySizesFromRatios();
    recordHeroDims();
  }

  shuffleFlowerSizeRoles();
  startMotion();

  flowers.forEach((el) => {
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      shuffleFlowerSizeRoles();
      if (prefersReducedMotion()) {
        applySizesKeepPositionsReduced();
        return;
      }
      applySizesFromRatios();
    });
  });

  let resizeTimer;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => adaptHeroResize(), 100);
  }
  window.addEventListener("resize", onResize);

  const ro = new ResizeObserver(() => onResize());
  ro.observe(hero);

  const mq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  if (mq && mq.addEventListener) {
    mq.addEventListener("change", () => startMotion());
  } else if (mq && mq.addListener) {
    mq.addListener(() => startMotion());
  }
}

/**
 * 视口及略下方区域内的 lazy 图提升为 eager，并给前几张 fetchpriority=high，
 * 减轻整页同时拉取的压力，又避免跳转后首屏长时间空白。
 */
function promoteLazyImagesNearViewport() {
  const vh = window.innerHeight || document.documentElement.clientHeight || 800;
  const margin = Math.min(560, Math.round(vh * 0.55));
  const imgs = Array.from(document.querySelectorAll('img[loading="lazy"]')).filter((img) => {
    if (img.hasAttribute("data-zoom-image")) return false;
    const src = img.getAttribute("src");
    if (!src || src.startsWith("data:")) return false;
    return true;
  });

  let highPriBudget = 6;
  for (const img of imgs) {
    const r = img.getBoundingClientRect();
    if (r.width < 2 && r.height < 2) continue;
    const near = r.top < vh + margin && r.bottom > -margin;
    if (!near) continue;
    img.loading = "eager";
    if (highPriBudget > 0) {
      const cur = (img.getAttribute("fetchpriority") || "").toLowerCase();
      if (cur !== "low") {
        try {
          img.fetchPriority = "high";
        } catch {
          img.setAttribute("fetchpriority", "high");
        }
        highPriBudget -= 1;
      }
    }
  }
}

function schedulePromoteLazyImagesNearViewport() {
  promoteLazyImagesNearViewport();
  requestAnimationFrame(() => {
    promoteLazyImagesNearViewport();
    requestAnimationFrame(promoteLazyImagesNearViewport);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  schedulePromoteLazyImagesNearViewport();
  initPortfolioViewMode();
  initIndexScrollPersistence();
  initEntryAnimations();
  initZoomModal();
  initActiveNav();
  initPageFlowers();
});

if (document.readyState !== "loading") {
  schedulePromoteLazyImagesNearViewport();
}

window.addEventListener("pageshow", () => {
  schedulePromoteLazyImagesNearViewport();
});

