/* Sales N More — shared front-end for the site (Design B / Modern Charcoal). */
(function () {
  const D = window.SNM_DATA;
  if (!D || !D.products) return; // data failed to load — leave static content visible
  document.documentElement.classList.add("js");

  const $ = (s, r) => (r || document).querySelector(s);
  const money = (n) => "$" + n.toFixed(2);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const SHOP_URL = document.documentElement.dataset.shop || "shop.html";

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

  /* Optional override o = { label, asin }: pins the card to ONE variant of a
     multi-variant listing (custom display name, that variant's single price and
     image, href preselecting it) — used by the owner-curated Featured grid. */
  function listingCard(l, o) {
    o = o || {};
    const v = o.asin && l.variants.find(function (x) { return x.asin === o.asin; });
    const n = l.variants.length;
    const priceHTML = v
      ? money(v.price)
      : (n > 1 && l.priceMin !== l.priceMax
          ? money(l.priceMin) + "&nbsp;&ndash;&nbsp;" + money(l.priceMax)
          : money(l.priceMin));
    const href = listingHref(l) + (v ? "?variant=" + v.asin : "");
    const name = o.label || l.name;
    const img = v ? v.image : l.image;
    const rating = v ? v.rating : l.rating;
    const ratingCount = v ? v.ratingCount : l.ratingCount;
    return (
      '<a class="p-card rv" href="' + esc(href) + '">' +
      '<div class="p-img"><img src="' + esc(img) + '" alt="' + esc(l.brand + " " + name) + '" loading="lazy"></div>' +
      '<div class="p-body">' +
      '<span class="p-brand">' + esc(l.brand) + "</span>" +
      (n > 1 && !v ? '<span class="p-options-tag">' + n + " options</span>" : "") +
      '<p class="p-name">' + esc(name) + "</p>" +
      '<div class="p-rating">' + starsHTML(rating, ratingCount) + "</div>" +
      '<div class="p-price">' + priceHTML + "</div>" +
      "</div></a>"
    );
  }

  /* ---------- Brand marquee (home) — two counter-scrolling rows ---------- */
  const mq = $("#brand-marquee");
  if (mq) {
    const tile = function (b, clone) {
      return (
        '<a class="brand-tile" href="' + SHOP_URL + (b.hasProducts ? "#brand-" + b.slug : "") + '"' +
        (clone ? ' tabindex="-1" aria-hidden="true"' : ' aria-label="' + esc(b.name) + '"') + ">" +
        '<span class="bt-sheen" aria-hidden="true"></span>' +
        (b.logo
          ? '<img src="logos/' + (b.logo || b.slug + '.svg') + '" alt="' + (clone ? "" : esc(b.name) + " logo") + '">'
          : '<span class="bt-text">' + esc(b.name) + '</span>') + "</a>"
      );
    };
    /* Each row = one real strip + three aria-hidden clones. The clones give the track
       enough width for a seamless loop on wide screens (track = 4 strips, keyframes
       translate -50% = exactly 2 strips). Reduced-motion CSS hides all .mq-dup spans,
       so the static fallback shows each brand exactly once — never pre-double the
       real strip itself. */
    const row = function (list, dir) {
      const strip = list.map(function (b) { return tile(b, false); }).join("");
      const clone = '<span class="mq-dup" aria-hidden="true">' + list.map(function (b) { return tile(b, true); }).join("") + "</span>";
      return '<div class="mq-row mq-' + dir + '"><div class="mq-track">' + strip + clone + clone + clone + "</div></div>";
    };
    const brands = D.brands;
    const half = Math.ceil(brands.length / 2);
    mq.innerHTML = row(brands.slice(0, half), "left") + row(brands.slice(half), "right");
    /* Swipeable marquee: JS drives the scroll (CSS keyframes are turned off below),
       so a finger can drag either row, fling it, and auto-scroll resumes on release.
       Falls back to the CSS animation when reduced-motion or old browsers. */
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && "PointerEvent" in window) {
      Array.prototype.forEach.call(mq.querySelectorAll(".mq-row"), function (rowEl) {
        const track = rowEl.querySelector(".mq-track");
        const dirRight = rowEl.classList.contains("mq-right");
        track.style.animation = "none";
        rowEl.style.touchAction = "pan-y";
        rowEl.style.cursor = "grab";
        let period = 0, x = 0, vx = 0, dragging = false, hover = false, moved = 0, lastX = 0, lastT = 0;
        const measure = function () {
          const dup = track.querySelector(".mq-dup");
          period = dup ? dup.offsetLeft : track.scrollWidth / 4;
        };
        measure();
        window.addEventListener("resize", measure);
        const speed = function () { return period > 0 ? (2 * period) / (dirRight ? 60 : 48) : 40; };
        if (dirRight) x = -period; /* right row starts shifted, drifts toward 0 like the old keyframes */
        let prev = performance.now();
        const frame = function (now) {
          const dt = Math.min((now - prev) / 1000, 0.1);
          prev = now;
          if (!dragging) {
            if (Math.abs(vx) > 1) { x += vx * dt; vx *= Math.pow(0.001, dt); } /* fling decay */
            else if (!hover) x += (dirRight ? 1 : -1) * speed() * dt;
          }
          if (period > 0) { x = ((x % period) + period) % period - period; } /* wrap into [-period, 0) */
          track.style.transform = "translateX(" + x + "px)";
          requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
        rowEl.addEventListener("mouseenter", function () { hover = true; });
        rowEl.addEventListener("mouseleave", function () { hover = false; });
        rowEl.addEventListener("pointerdown", function (e) {
          dragging = true; moved = 0; vx = 0; lastX = e.clientX; lastT = e.timeStamp;
          rowEl.style.cursor = "grabbing";
          rowEl.setPointerCapture(e.pointerId);
        });
        rowEl.addEventListener("pointermove", function (e) {
          if (!dragging) return;
          const dx = e.clientX - lastX;
          moved += Math.abs(dx);
          x += dx;
          const dtms = e.timeStamp - lastT;
          if (dtms > 0) vx = 0.8 * vx + 0.2 * (dx / (dtms / 1000));
          lastX = e.clientX; lastT = e.timeStamp;
        });
        const release = function () { dragging = false; rowEl.style.cursor = "grab"; };
        rowEl.addEventListener("pointerup", release);
        rowEl.addEventListener("pointercancel", release);
        /* a real drag shouldn't count as a tap on a brand tile */
        rowEl.addEventListener("click", function (e) { if (moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
      });
    }
  }

  /* ---------- Featured products (home) — owner-curated (Kenny, 2026-08-05) ----------
     Fixed picks, not a heuristic. TQ-20 is one variant of the 7-option Infinity
     Target listing, so its entry pins that variant for a clean name + single price. */
  const feat = $("#featured-grid");
  if (feat) {
    const FEATURED = [
      { slug: "gun-butter-pen-oiler-1-4-fl-oz" },
      { slug: "boulder-ball-boulder-ball-3d-climbing-ball" },
      { slug: "goon-tape-raid-tape-grip-tape" },
      { slug: "infinite-defense-self-healing-infinity-target", label: "TQ-20 Infinity Target", asin: "B0CPGMKLRL" }
    ];
    feat.innerHTML = FEATURED.map(function (f) {
      const l = D.listings.find(function (x) { return x.slug === f.slug; });
      return l ? listingCard(l, f) : "";
    }).join("");
    observeReveals(feat);
  }

  /* ---------- Shop page — brand sections + jump nav ----------
     build_product_pages.py bakes the chips/sections/coming-soon statically into
     shop.html (crawlable product links); when that baked content is present we
     skip the rebuild and only attach behavior. The JS build below is the fallback
     for a shop.html that hasn't been through the generator. */
  const sections = $("#shop-sections");
  if (sections) {
    const nav = $("#shop-nav-list");
    if (!sections.querySelector(".brand-block")) {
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
          '<section class="brand-block rv' + (items.length <= 2 ? " thin" : "") + '" id="brand-' + esc(b.slug) + '">' +
          '<div class="bb-head">' +
          (b.logo
            ? '<img class="bb-logo" src="logos/' + esc(b.logo || b.slug + '.svg') + '" alt="' + esc(b.name) + ' logo">'
            : '<span class="bb-logo-text">' + esc(b.name) + '</span>') +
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
    if (listing) {
      try {
        hydratePDP(listing);
      } catch (err) {
        /* Hydration must never leave the product invisible — the static HTML is
           complete and correct on its own, so on any error just reveal it. */
        const p = $("#pdp-panel"), im = $("#pdp-main-img");
        if (p) p.classList.add("show");
        if (im) im.classList.remove("fading");
      }
    }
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
      // No discount/strikethrough display — always show the plain price, never listPrice.
      return money(v.price);
    }

    function renderThumbs(v, mainSrc) {
      if (!thumbs) return; // single-image products have no thumb strip at all
      const images = [v.image].concat(v.gallery || []).slice(0, 5);
      thumbs.innerHTML = images.length > 1
        ? images.map(function (u, i) {
            return '<button type="button" class="pm-thumb' + (u === mainSrc ? " active" : "") + '" data-img="' + esc(u) + '" aria-label="Image ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>';
          }).join("")
        : "";
    }

    /* Per-variant description + feature bullets — the variants of one listing can be
       genuinely different products (Gun Butter vs Knife Butter), so the copy must
       follow the selected variant, not stay frozen on the default's. */
    function renderCopy(v) {
      const p = (D.products || []).find(function (x) { return x.asin === v.asin; }) || {};
      const feats = p.features || [];
      const featsEl = $("#pdp-feats");
      if (featsEl) {
        featsEl.innerHTML = feats.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("");
        featsEl.hidden = !feats.length;
      }
      let sd = p.shortDesc || "";
      if (sd && feats.length && feats[0].toLowerCase().indexOf(sd.slice(0, 28).toLowerCase()) !== -1) sd = "";
      let descEl = $("#pdp-desc");
      if (!descEl && sd && featsEl) {
        descEl = document.createElement("p");
        descEl.className = "pm-desc";
        descEl.id = "pdp-desc";
        featsEl.parentNode.insertBefore(descEl, featsEl);
      }
      if (descEl) { descEl.textContent = sd; descEl.hidden = !sd; }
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
      /* Clean display name (never the keyword-stuffed Amazon title): listing name +
         variant label, with a doubled brand prefix stripped ("Infant Dry Infant Dry…"). */
      let base = listing.name;
      if (base.toLowerCase().indexOf(listing.brand.toLowerCase() + " ") === 0) base = base.slice(listing.brand.length + 1);
      const dispName = base + (v.label && listing.variants.length > 1 && v.label !== base ? " — " + v.label : "");
      title.textContent = dispName;
      rating.innerHTML = starsHTML(v.rating, v.ratingCount) + '<a class="pm-reviews-link" href="' + esc(v.buyUrl) + '#customerReviews" target="_blank" rel="nofollow noopener">Read reviews</a>';
      price.innerHTML = priceHTML(v);
      buyBtn.href = v.buyUrl;
      if (scbPrice) scbPrice.innerHTML = priceHTML(v);
      if (scbBuyBtn) scbBuyBtn.href = v.buyUrl;
      renderCopy(v);
      document.title = dispName + " | " + listing.brand + " | Sales N More";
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
        mainImg.alt = listing.brand + " " + listing.name; // DOM property — no HTML-escaping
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
        /* Shares pendingImageSwap with render() so a thumb click followed quickly by a
           variant switch (or another thumb) can never resurrect a stale image swap. */
        if (pendingImageSwap) clearTimeout(pendingImageSwap);
        mainImg.classList.add("fading");
        pendingImageSwap = setTimeout(function () {
          mainImg.src = b.dataset.img;
          mainImg.classList.remove("fading");
          thumbs.querySelectorAll(".pm-thumb").forEach(function (t) { t.classList.toggle("active", t === b); });
          pendingImageSwap = null;
        }, 300);
      });
    }

    /* setTimeout, not requestAnimationFrame: rAF is suspended in background/hidden
       tabs, which would leave the panel invisible until the tab is refocused. */
    setTimeout(function () {
      panel.classList.add("show");
      mainImg.classList.remove("fading");
    }, 0);

    if (stickyBar) {
      const buyRow = $(".pdp-buy-row", panel);
      if (buyRow && "IntersectionObserver" in window) {
        new IntersectionObserver(function (entries) {
          stickyBar.classList.toggle("show", !entries[0].isIntersecting);
        }, { threshold: 0 }).observe(buyRow);
      }
    }
  }

  /* ---------- Contact form ----------
     Posts to FormSubmit.co (no backend to host, no account needed to wire up —
     first submission sends info@salesnmorellc.com a one-time confirmation link
     to activate the address, per https://formsubmit.co). If the fetch fails
     (offline, blocked, JS disabled), the form's own action/method attributes
     still submit it as a normal POST + redirect, so nothing is form-only-JS. */
  const form = $("#contact-form");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      const st = $("#form-status");
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      st.hidden = false;
      st.classList.remove("form-status--error");
      st.textContent = "Sending…";
      fetch(form.action, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
        .then(function (res) {
          if (!res.ok) throw new Error("bad status");
          form.reset();
          form.querySelectorAll("input, textarea").forEach(function (el) { el.disabled = true; });
          st.textContent = "Thanks — your message was sent. We'll get back to you shortly.";
        })
        .catch(function () {
          st.classList.add("form-status--error");
          st.textContent = "Something went wrong sending that — please email info@salesnmorellc.com directly.";
          btn.disabled = false;
        });
    });
  }

  /* ---------- Mobile nav ---------- */
  const burger = $(".burger");
  if (burger) {
    const nav = $(".nav");
    const setOpen = function (open) {
      nav.classList.toggle("open", open);
      burger.setAttribute("aria-expanded", open);
    };
    burger.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
    // Same-page anchor taps scroll but don't navigate — close the menu so it doesn't sit over the target.
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) { setOpen(false); burger.focus(); }
    });
  }

  observeReveals();
  setTimeout(function () {
    document.querySelectorAll(".rv:not(.is-in)").forEach(function (el) {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("is-in");
    });
  }, 700);
})();
