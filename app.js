/* Sales N More preview — shared core for all three design directions (A/B/C).
   The DOM contract (ids/classes) is identical across themes; only the stylesheet swaps. */
(function () {
  const D = window.SNM_DATA;
  if (!D || !D.products) return; // data failed to load — leave static content visible
  document.documentElement.classList.add("js");

  const $ = (s, r) => (r || document).querySelector(s);
  const money = (n) => "$" + n.toFixed(2);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const SHOP_URL = document.documentElement.dataset.shop || "shop.html";
  const THEME_LOCKED = !!document.documentElement.dataset.lock;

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

  /* ---------- Listing card (shared home + shop grids) ----------
     Renders one card per grouped listing (Shopify-style: a multi-variant
     product collapses to ONE card with an "N options" tag; every one of
     the underlying SKUs remains reachable via the product page's variant
     chips — nothing in D.listings is ever dropped). Real <a> link, no JS
     click-binding needed for navigation. */
  const PRODUCT_BASE = document.documentElement.dataset.productBase || "product/";

  function listingHref(l) { return PRODUCT_BASE + l.slug + "/"; }

  function listingCard(l) {
    const n = l.variants.length;
    const priceHTML = n > 1 && l.priceMin !== l.priceMax
      ? money(l.priceMin) + "&nbsp;&ndash;&nbsp;" + money(l.priceMax)
      : money(l.priceMin);
    return (
      '<a class="p-card rv" href="' + esc(listingHref(l)) + '">' +
      '<div class="p-img"><img src="' + esc(l.image) + '" alt="' + esc(l.brand + " " + l.name) + '" loading="lazy"></div>' +
      '<div class="p-body">' +
      '<span class="p-brand">' + esc(l.brand) + "</span>" +
      (n > 1 ? '<span class="p-options-tag">' + n + " options</span>" : "") +
      '<p class="p-name">' + esc(l.name) + "</p>" +
      '<div class="p-rating">' + starsHTML(l.rating, l.ratingCount) + "</div>" +
      '<div class="p-price">' + priceHTML + "</div>" +
      "</div></a>"
    );
  }

  /* ---------- Brand marquee (home) — two counter-scrolling rows ---------- */
  const mq = $("#brand-marquee");
  if (mq) {
    const tile = function (b, clone) {
      const label = b.hasProducts ? b.productCount + (b.productCount === 1 ? " product" : " products") : "Coming soon";
      return (
        '<a class="brand-tile" href="' + SHOP_URL + (b.hasProducts ? "#brand-" + b.slug : "") + '"' +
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
    D.listings.slice().sort(function (a, b) { return b.ratingCount - a.ratingCount; }).forEach(function (l) {
      if (!seen[l.brand]) { seen[l.brand] = 1; picks.push(l); }
    });
    feat.innerHTML = picks.slice(0, 4).map(listingCard).join("");
    observeReveals(feat);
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
      const items = D.listings.filter(function (l) { return l.brandSlug === b.slug; })
        .sort(function (x, y) { return y.ratingCount - x.ratingCount; });
      return (
        '<section class="brand-block rv" id="brand-' + esc(b.slug) + '">' +
        '<div class="bb-head">' +
        '<img class="bb-logo" src="logos/' + esc(b.logo || b.slug + '.svg') + '" alt="' + esc(b.name) + ' logo">' +
        '<div><h2 class="bb-name">' + esc(b.name) + "</h2>" +
        '<span class="bb-count">' + items.length + (items.length === 1 ? " product" : " products") + "</span></div>" +
        "</div>" +
        '<div class="shop-grid">' + items.map(listingCard).join("") + "</div>" +
        "</section>"
      );
    }).join("");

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

  /* ---------- Product detail page (PDP) hydration ----------
     The static HTML (generated by scripts/build_product_pages.py) already has
     correct, real content for the default variant baked in — this only adds
     interactivity (variant switching, image crossfade, sticky mobile bar,
     entrance animation) on top of it. Every price/title/desc/image element
     below is re-derived from D.listings (the single source of truth also
     used to build the static markup), so the two can never drift apart. */
  const pdpSlug = document.body && document.body.dataset.listingSlug;
  if (pdpSlug && D.listings) {
    const listing = D.listings.find(function (l) { return l.slug === pdpSlug; });
    if (listing) hydratePDP(listing);
  }

  function hydratePDP(listing) {
    const panel = $("#pdp-panel");
    const mainImg = $("#pdp-main-img");
    const thumbs = $("#pdp-thumbs");
    const title = $("#pdp-title");
    const rating = $("#pdp-rating");
    const price = $("#pdp-price");
    const buyBtn = $("#pdp-buy-btn");
    const chipsWrap = $("#pdp-variant-chips");
    const stickyBar = $("#pdp-sticky-bar");
    const scbPrice = $("#scb-price");
    const scbBuyBtn = $("#scb-buy-btn");
    if (!panel || !mainImg) return;

    const askedAsin = new URL(location).searchParams.get("variant");
    let current = (askedAsin && listing.variants.find(function (v) { return v.asin === askedAsin; })) || listing.variants[0];

    function priceHTML(v) {
      return (v.listPrice && v.listPrice > v.price ? '<span class="list-price">' + money(v.listPrice) + "</span>" : "") + money(v.price);
    }

    function renderThumbs(v, mainSrc) {
      const images = [v.image].concat(v.gallery || []).slice(0, 5);
      thumbs.innerHTML = images.length > 1
        ? images.map(function (u, i) {
            return '<button type="button" class="pm-thumb' + (u === mainSrc ? " active" : "") + '" data-img="' + esc(u) + '" aria-label="Image ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>';
          }).join("")
        : "";
    }

    let pendingImageSwap = null;

    function render(v, opts) {
      opts = opts || {};
      current = v;

      /* Buy link, price, and title update SYNCHRONOUSLY, never inside the crossfade's
         setTimeout — a customer who clicks a variant chip and immediately clicks
         Add to Cart must always land on the variant they just selected, not whatever
         was showing a moment before. Only the product photo itself gets the delayed
         crossfade treatment (purely visual, no purchase decision rides on it). */
      title.textContent = v.fullTitle || (listing.name + (v.label ? " — " + v.label : ""));
      rating.innerHTML = starsHTML(v.rating, v.ratingCount) + '<a class="pm-reviews-link" href="' + esc(v.buyUrl) + '#customerReviews" target="_blank" rel="nofollow noopener">Read reviews</a>';
      price.innerHTML = priceHTML(v);
      buyBtn.href = v.buyUrl;
      if (scbPrice) scbPrice.innerHTML = priceHTML(v);
      if (scbBuyBtn) scbBuyBtn.href = v.buyUrl;
      document.title = (v.fullTitle || listing.name) + " — Sales N More";
      if (chipsWrap) {
        chipsWrap.querySelectorAll(".variant-chip").forEach(function (c) {
          c.classList.toggle("active", c.dataset.asin === v.asin);
        });
      }
      if (opts.updateHistory !== false) {
        const u = new URL(location);
        if (listing.variants.length > 1) u.searchParams.set("variant", v.asin); else u.searchParams.delete("variant");
        history.replaceState(null, "", u);
      }

      const swapImage = function () {
        mainImg.src = v.image;
        mainImg.alt = esc(listing.brand + " " + listing.name);
        renderThumbs(v, v.image);
      };
      if (pendingImageSwap) { clearTimeout(pendingImageSwap); pendingImageSwap = null; }
      if (opts.crossfade) {
        mainImg.classList.add("fading");
        pendingImageSwap = setTimeout(function () {
          swapImage();
          mainImg.classList.remove("fading");
          pendingImageSwap = null;
        }, 300);
      } else {
        swapImage();
      }
    }

    render(current, { updateHistory: false });
    /* Add the pre-entrance hidden state only now, synchronously — never baked into the
       static HTML — so a no-JS visitor always sees the fully-visible, correct image
       (same technique already used by the site's .rv scroll-reveal: html.js is added
       synchronously first, before any hidden-state CSS can apply). */
    mainImg.classList.add("fading");

    if (chipsWrap) {
      chipsWrap.addEventListener("click", function (e) {
        const chip = e.target.closest(".variant-chip");
        if (!chip) return;
        const v = listing.variants.find(function (x) { return x.asin === chip.dataset.asin; });
        if (v && v !== current) render(v, { crossfade: true });
      });
    }
    if (thumbs) {
      thumbs.addEventListener("click", function (e) {
        const b = e.target.closest(".pm-thumb");
        if (!b) return;
        mainImg.classList.add("fading");
        setTimeout(function () {
          mainImg.src = b.dataset.img;
          mainImg.classList.remove("fading");
          thumbs.querySelectorAll(".pm-thumb").forEach(function (t) { t.classList.toggle("active", t === b); });
        }, 300);
      });
    }

    requestAnimationFrame(function () {
      panel.classList.add("show");
      mainImg.classList.remove("fading");
    });

    if (stickyBar) {
      const buyRow = $(".pdp-buy-row", panel);
      if (buyRow && "IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          stickyBar.classList.toggle("show", !entries[0].isIntersecting);
        }, { threshold: 0 }).observe(buyRow);
      }
    }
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
    if (THEME_LOCKED) return;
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
