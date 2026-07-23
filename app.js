/* Sales N More preview — shared core for all three design directions (A/B/C).
   The DOM contract (ids/classes) is identical across themes; only the stylesheet swaps. */
(function () {
  const D = window.SNM_DATA;
  if (!D || !D.products) return; // data failed to load — leave static content visible
  document.documentElement.classList.add("js");

  const $ = (s, r) => (r || document).querySelector(s);
  const money = (n) => "$" + n.toFixed(2);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

  /* Scroll reveal (respects prefers-reduced-motion via CSS). Defined before first use. */
  const io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (en, i) {
        if (en.isIntersecting) {
          en.target.style.transitionDelay = Math.min(i * 55, 240) + "ms";
          en.target.classList.add("is-in");
          io.unobserve(en.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  function observeReveals(root) {
    (root || document).querySelectorAll(".rv:not(.is-in)").forEach(function (el) { io.observe(el); });
  }

  function starsHTML(rating, count) {
    if (!count) return '<span class="p-newlabel">New</span>';
    return (
      '<span class="stars" role="img" aria-label="' + rating + ' out of 5 stars, ' + count + ' reviews">' +
      '<span class="stars-fill" style="width:' + Math.max(0, Math.min(100, (rating / 5) * 100)) + '%"></span></span>' +
      '<span aria-hidden="true">' + rating.toFixed(1) + " (" + count.toLocaleString() + ")</span>"
    );
  }

  function productCard(p) {
    return (
      '<article class="p-card rv" data-asin="' + esc(p.asin) + '">' +
      '<div class="p-img"><img src="' + esc(p.image) + '" alt="' + esc(p.brand + " " + p.name) + '" loading="lazy"></div>' +
      '<div class="p-body">' +
      '<span class="p-brand">' + esc(p.brand) + "</span>" +
      '<p class="p-name"><button type="button" class="p-link">' + esc(p.name) + "</button></p>" +
      '<div class="p-rating">' + starsHTML(p.rating, p.ratingCount) + "</div>" +
      '<div class="p-price">' + money(p.price) + "</div>" +
      "</div></article>"
    );
  }

  const byAsin = {};
  D.products.forEach(function (p) { byAsin[p.asin] = p; });

  function bindCards(root) {
    (root || document).querySelectorAll(".p-card[data-asin]").forEach(function (c) {
      c.addEventListener("click", function () { openModal(byAsin[c.dataset.asin]); });
    });
  }

  /* ---------- Product detail modal ---------- */
  let lastFocus = null;
  const modal = document.createElement("div");
  modal.className = "pm-overlay";
  modal.setAttribute("hidden", "");
  modal.innerHTML = '<div class="pm" role="dialog" aria-modal="true" aria-labelledby="pm-title"><button class="pm-close" aria-label="Close">&times;</button><div class="pm-inner"></div></div>';
  document.body.appendChild(modal);

  function renderModal(p, imgIdx) {
    const images = [p.image].concat(p.gallery || []).slice(0, 5);
    const mainImg = images[Math.min(imgIdx || 0, images.length - 1)];
    const thumbs = images.length > 1
      ? '<div class="pm-thumbs">' + images.map(function (u, i) {
          return '<button type="button" class="pm-thumb' + (i === (imgIdx || 0) ? " active" : "") + '" data-img="' + i + '" aria-label="Image ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>';
        }).join("") + "</div>"
      : "";
    const feats = (p.features && p.features.length)
      ? '<ul class="pm-feats">' + p.features.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + "</ul>"
      : "";
    $(".pm-inner", modal).innerHTML =
      '<div class="pm-media"><img src="' + esc(mainImg) + '" alt="' + esc(p.brand + " " + p.name) + '">' + thumbs + "</div>" +
      '<div class="pm-info">' +
      '<span class="p-brand">' + esc(p.brand) + "</span>" +
      '<h3 class="pm-title" id="pm-title">' + esc(p.name) + "</h3>" +
      '<div class="p-rating">' + starsHTML(p.rating, p.ratingCount) + '<a class="pm-reviews-link" href="' + esc(p.buyUrl) + '#customerReviews" target="_blank" rel="nofollow noopener">Read reviews</a></div>' +
      (p.shortDesc ? '<p class="pm-desc">' + esc(p.shortDesc) + "</p>" : "") +
      feats +
      '<div class="pm-buy-row">' +
      '<div class="pm-price">' + money(p.price) + "</div>" +
      '<a class="btn btn-gold pm-buy" href="' + esc(p.buyUrl) + '" target="_blank" rel="nofollow noopener">Buy</a>' +
      "</div>" +
      "</div>";
    modal.querySelectorAll(".pm-thumb").forEach(function (b) {
      b.addEventListener("click", function () { renderModal(p, +b.dataset.img); });
    });
  }

  function openModal(p) {
    if (!p) return;
    lastFocus = document.activeElement;
    renderModal(p, 0);
    modal.removeAttribute("hidden");
    document.body.classList.add("pm-open");
    requestAnimationFrame(function () { modal.classList.add("show"); $(".pm-close", modal).focus(); });
  }
  function closeModal() {
    modal.classList.remove("show");
    document.body.classList.remove("pm-open");
    setTimeout(function () { modal.setAttribute("hidden", ""); }, 200);
    if (lastFocus) lastFocus.focus();
  }
  modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
  $(".pm-close", modal).addEventListener("click", closeModal);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hasAttribute("hidden")) closeModal();
    if (e.key === "Tab" && !modal.hasAttribute("hidden")) {
      const f = modal.querySelectorAll("button, a, [tabindex]");
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- Brand marquee (home) — two counter-scrolling rows ---------- */
  const mq = $("#brand-marquee");
  if (mq) {
    const tile = function (b, clone) {
      const label = b.hasProducts ? b.productCount + (b.productCount === 1 ? " product" : " products") : "Coming soon";
      return (
        '<a class="brand-tile" href="shop.html' + (b.hasProducts ? "#brand-" + b.slug : "") + '"' +
        (clone ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="' + esc(b.name) + '"') + ">" +
        '<span class="bt-sheen" aria-hidden="true"></span>' +
        '<img src="logos/' + (b.logo || b.slug + '.svg') + '" alt="' + (clone ? "" : esc(b.name) + " logo") + '">' +
        '<span class="bt-label">' + label + "</span></a>"
      );
    };
    const row = function (list, dir) {
      const strip = list.map(function (b) { return tile(b, false); }).join("");
      const clone = list.map(function (b) { return tile(b, true); }).join("");
      return '<div class="mq-row mq-' + dir + '"><div class="mq-track">' + strip + '<span class="mq-dup" aria-hidden="true">' + clone + "</span></div></div>";
    };
    const brands = D.brands;
    const half = Math.ceil(brands.length / 2);
    mq.innerHTML = row(brands.slice(0, half).concat(brands.slice(0, half)), "left") +
                   row(brands.slice(half).concat(brands.slice(half)), "right");
    mq.closest(".marquee").addEventListener("pointerdown", function (e) {
      if (e.pointerType === "touch") this.classList.toggle("paused");
    });
  }

  /* ---------- Hero floating brand logos (home) ---------- */
  const hl = $("#hero-logos");
  if (hl) {
    const picks = D.brands.filter(function (b) { return b.hasProducts; }).slice(0, 5);
    const pos = [
      { t: 8, l: 20, s: 1 }, { t: 30, l: 62, s: .86 }, { t: 52, l: 12, s: .92 },
      { t: 66, l: 58, s: .8 }, { t: 40, l: 36, s: 1.05 }
    ];
    hl.innerHTML = picks.map(function (b, i) {
      const p = pos[i] || pos[0];
      return '<span class="hl-chip" style="top:' + p.t + "%;left:" + p.l + "%;--s:" + p.s + ";--d:" + (i * 0.7) + 's">' +
        '<img src="logos/' + (b.logo || b.slug + '.svg') + '" alt="' + esc(b.name) + '"></span>';
    }).join("");
  }

  /* ---------- Featured products (home) — top reviewed, one per brand for variety ---------- */
  const feat = $("#featured-grid");
  if (feat) {
    const seen = {}, picks = [];
    D.products.slice().sort(function (a, b) { return b.ratingCount - a.ratingCount; }).forEach(function (p) {
      if (!seen[p.brand]) { seen[p.brand] = 1; picks.push(p); }
    });
    feat.innerHTML = picks.slice(0, 4).map(productCard).join("");
    bindCards(feat);
  }

  /* ---------- Shop page — brand sections + jump nav ---------- */
  const sections = $("#shop-sections");
  if (sections) {
    const nav = $("#shop-nav-list");
    const active = D.brands.filter(function (b) { return b.hasProducts; });
    if (nav) {
      nav.innerHTML = active.map(function (b) {
        return '<a class="chip" href="#brand-' + esc(b.slug) + '">' + esc(b.name) + "</a>";
      }).join("");
    }
    sections.innerHTML = active.map(function (b) {
      const items = D.products.filter(function (p) { return p.brandSlug === b.slug; })
        .sort(function (x, y) { return y.ratingCount - x.ratingCount; });
      return (
        '<section class="brand-block rv" id="brand-' + esc(b.slug) + '">' +
        '<div class="bb-head">' +
        '<img class="bb-logo" src="logos/' + esc(b.logo || b.slug + '.svg') + '" alt="' + esc(b.name) + ' logo">' +
        '<div><h2 class="bb-name">' + esc(b.name) + "</h2>" +
        '<span class="bb-count">' + items.length + (items.length === 1 ? " product" : " products") + "</span></div>" +
        "</div>" +
        '<div class="shop-grid">' + items.map(productCard).join("") + "</div>" +
        "</section>"
      );
    }).join("");
    bindCards(sections);

    const soon = $("#coming-soon");
    if (soon) {
      const cs = D.brands.filter(function (b) { return !b.hasProducts; });
      soon.innerHTML =
        '<h2 class="cs-title">More brands, on the way</h2>' +
        '<div class="cs-row">' + cs.map(function (b) {
          return '<div class="cs-tile"><img src="logos/' + esc(b.logo || b.slug + '.svg') + '" alt="' + esc(b.name) + ' logo"><span>Coming soon</span></div>';
        }).join("") + "</div>";
    }

    // scroll-spy: highlight active brand chip
    if (nav) {
      const spy = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (en.isIntersecting) {
            nav.querySelectorAll(".chip").forEach(function (c) {
              c.classList.toggle("active", c.getAttribute("href") === "#" + en.target.id);
            });
          }
        });
      }, { rootMargin: "-40% 0px -55% 0px" });
      sections.querySelectorAll(".brand-block").forEach(function (s) { spy.observe(s); });
    }
    observeReveals(sections);
  }

  /* ---------- Contact form (preview only) ---------- */
  const form = $("#contact-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      form.querySelectorAll("input, textarea, button").forEach(function (el) { el.disabled = true; });
      const st = $("#form-status");
      st.hidden = false;
      st.textContent = "Thanks — this is a design preview, no message was sent.";
    });
  }

  /* ---------- Mobile nav ---------- */
  const burger = $(".burger");
  if (burger) {
    burger.addEventListener("click", function () {
      $(".nav").classList.toggle("open");
      burger.setAttribute("aria-expanded", $(".nav").classList.contains("open"));
    });
  }

  /* ---------- Theme switcher (A/B/C) ---------- */
  (function themeSwitch() {
    const names = { a: "Gold Editorial", b: "Modern Charcoal", c: "Crisp Minimal" };
    const cur = document.documentElement.dataset.theme || "a";
    const wrap = document.createElement("div");
    wrap.className = "theme-switch";
    wrap.innerHTML =
      '<span class="ts-label">Design</span>' +
      ["a", "b", "c"].map(function (k) {
        return '<button type="button" class="ts-btn' + (k === cur ? " active" : "") + '" data-t="' + k + '" title="' + names[k] + '">' + k.toUpperCase() + "</button>";
      }).join("");
    document.body.appendChild(wrap);
    wrap.addEventListener("click", function (e) {
      const b = e.target.closest(".ts-btn");
      if (!b) return;
      const t = b.dataset.t;
      document.documentElement.dataset.theme = t;
      const link = document.getElementById("theme-css");
      if (link) link.href = "theme-" + t + ".css";
      try { localStorage.setItem("snm-theme", t); } catch (err) {}
      const u = new URL(location); u.searchParams.set("theme", t); history.replaceState(null, "", u);
      wrap.querySelectorAll(".ts-btn").forEach(function (x) { x.classList.toggle("active", x === b); });
    });
  })();

  observeReveals();
  setTimeout(function () {
    document.querySelectorAll(".rv:not(.is-in)").forEach(function (el) {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-in");
    });
  }, 700);
})();
