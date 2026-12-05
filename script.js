document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "drkstndrd_bag";
  // Paste your Render URL below once deployed (leave empty string "" if not deployed yet)
  const RENDER_BACKEND_URL = "";

  let bag = [];
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    bag = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(bag)) bag = [];
  } catch (err) {
    bag = [];
    localStorage.removeItem(STORAGE_KEY);
  }

  const bagDrawer = document.getElementById("bag-drawer");
  const overlay = document.getElementById("overlay");
  const bagItemsContainer = document.getElementById("bag-items");
  const bagCount = document.getElementById("bag-count");
  const bagSubtotal = document.getElementById("bag-subtotal");
  const checkoutBtn = document.getElementById("checkout-btn");

  // Map product names to their designated Stripe Payment Links as fallback
  const stripeLinkMap = {};
  document.querySelectorAll(".product-card").forEach((card) => {
    stripeLinkMap[card.dataset.name] = card.dataset.stripe || "";
  });

  function saveBag() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bag));
  }

  if (window.location.search.includes("success=true")) {
    bag = [];
    saveBag();
    alert("ORDER CONFIRMED — Thank you for shopping DARK STANDARD.");
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  function toggleBag(open) {
    if (!bagDrawer || !overlay) return;
    if (open) {
      bagDrawer.classList.add("open");
      overlay.classList.add("active");
    } else {
      bagDrawer.classList.remove("open");
      overlay.classList.remove("active");
    }
  }

  function updateSelectedSpec(card) {
    const specEl = card.querySelector(".selected-spec");
    if (!specEl) return;
    const activeColor = card.querySelector(".color-btn.active");
    const activeSize = card.querySelector(".size-btn.active");
    const colorName = activeColor ? activeColor.dataset.color : "Standard";
    const sizeName = activeSize ? activeSize.textContent.trim() : "S";
    specEl.textContent = `${colorName.toUpperCase()} // SIZE ${sizeName}`;
  }

  function renderBag() {
    if (!bagItemsContainer || !bagCount || !bagSubtotal) return;
    bagItemsContainer.innerHTML = "";
    let totalItems = 0;
    let subtotal = 0;

    if (bag.length === 0) {
      bagItemsContainer.innerHTML = '<p class="empty-msg">Your bag is currently empty.</p>';
      bagCount.textContent = "0";
      bagSubtotal.textContent = "$0";
      return;
    }

    bag.forEach((item, index) => {
      totalItems += item.qty;
      subtotal += item.price * item.qty;

      const row = document.createElement("div");
      row.className = "bag-item-row";
      row.innerHTML = `
        <div>
          <p class="bag-item-title">${item.name}</p>
          <p class="bag-item-meta">${item.color.toUpperCase()} &bull; SIZE: ${item.size} &bull; $${item.price * item.qty}</p>
          <div class="qty-controls">
            <button type="button" class="qty-btn" data-index="${index}" data-delta="-1">-</button>
            <span class="qty-val">${item.qty}</span>
            <button type="button" class="qty-btn" data-index="${index}" data-delta="1">+</button>
          </div>
        </div>
        <button type="button" class="remove-item-btn" data-index="${index}">REMOVE</button>
      `;
      bagItemsContainer.appendChild(row);
    });

    bagCount.textContent = totalItems;
    bagSubtotal.textContent = `$${subtotal}`;
  }

  // Delegated click handler so every button and toggle responds reliably
  document.addEventListener("click", async (e) => {
    // Open / Close Bag
    if (e.target.closest("#open-bag-btn")) {
      toggleBag(true);
      return;
    }
    if (e.target.closest("#close-bag-btn") || e.target.id === "overlay") {
      toggleBag(false);
      return;
    }

    // Front / Back View Toggle
    const viewBtn = e.target.closest(".view-btn");
    if (viewBtn) {
      const card = viewBtn.closest(".product-card");
      const targetView = viewBtn.dataset.view;
      card.querySelectorAll(".view-btn").forEach((b) => b.classList.remove("active"));
      viewBtn.classList.add("active");

      card.querySelectorAll(".view-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.dataset.view === targetView);
      });
      return;
    }

    // Colorway Design Toggle
    const colorBtn = e.target.closest(".color-btn");
    if (colorBtn) {
      const card = colorBtn.closest(".product-card");
      card.querySelectorAll(".color-btn").forEach((b) => b.classList.remove("active"));
      colorBtn.classList.add("active");

      const imgBox = card.querySelector(".product-img-box");
      if (imgBox && colorBtn.dataset.bg) {
        imgBox.style.background = colorBtn.dataset.bg;
      }
      updateSelectedSpec(card);
      return;
    }

    // Size Toggle
    const sizeBtn = e.target.closest(".size-btn");
    if (sizeBtn) {
      const card = sizeBtn.closest(".product-card");
      card.querySelectorAll(".size-btn").forEach((b) => b.classList.remove("active"));
      sizeBtn.classList.add("active");
      updateSelectedSpec(card);
      return;
    }

    // Add to Bag
    const addBtn = e.target.closest(".add-btn");
    if (addBtn) {
      const card = addBtn.closest(".product-card");
      const name = card.dataset.name;
      const price = Number(card.dataset.price);
      const stripeUrl = card.dataset.stripe || "";
      const activeColor = card.querySelector(".color-btn.active");
      const selectedColor = activeColor ? activeColor.dataset.color : "Standard";
      const selectedSize = activeSize ? activeSize.textContent.trim() : "M";

      const existing = bag.find(
        (item) =>
          item.name === name &&
          item.color === selectedColor &&
          item.size === selectedSize
      );

      if (existing) {
        existing.qty += 1;
      } else {
        bag.push({
          name,
          price,
          color: selectedColor,
          size: selectedSize,
          qty: 1,
          stripeUrl,
        });
      }

      saveBag();
      renderBag();
      toggleBag(true);
      return;
    }

    // Quantity +/- inside Bag
    const qtyBtn = e.target.closest(".qty-btn");
    if (qtyBtn) {
      const idx = Number(qtyBtn.dataset.index);
      const delta = Number(qtyBtn.dataset.delta);
      if (bag[idx]) {
        bag[idx].qty += delta;
        if (bag[idx].qty <= 0) {
          bag.splice(idx, 1);
        }
        saveBag();
        renderBag();
      }
      return;
    }

    // Remove item inside Bag
    const removeBtn = e.target.closest(".remove-item-btn");
    if (removeBtn) {
      const idx = Number(removeBtn.dataset.index);
      bag.splice(idx, 1);
      saveBag();
      renderBag();
      return;
    }

    // Single Proceed to Checkout Button
    if (e.target.closest("#checkout-btn")) {
      if (bag.length === 0) {
        alert("Add an item from Phase 01 to your bag first.");
        return;
      }

      checkoutBtn.textContent = "LOADING STRIPE...";
      checkoutBtn.disabled = true;

      let apiEndpoint = "/create-checkout-session";
      const isLocalFile = window.location.protocol === "file:";
      const isGithubPages = window.location.hostname.includes("github.io");

      if (isLocalFile) {
        apiEndpoint = "http://localhost:3000/create-checkout-session";
      } else if (isGithubPages && RENDER_BACKEND_URL) {
        apiEndpoint = `${RENDER_BACKEND_URL.replace(/\/$/, "")}/create-checkout-session`;
      } else if (isGithubPages && !RENDER_BACKEND_URL) {
        apiEndpoint = "";
      }

      if (apiEndpoint) {
        try {
          const response = await fetch(apiEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ items: bag }),
          });

          const data = await response.json();
          if (data.url) {
            window.location.href = data.url;
            return;
          }
        } catch (err) {
          // Fall through to Payment Link fallback if server isn't running
        }
      }

      // Fallback to the product's designated Stripe Payment Link for single-item orders
      if (bag.length === 1) {
        const item = bag[0];
        const link = item.stripeUrl || stripeLinkMap[item.name];
        if (link) {
          const ref = `${item.color}_Size_${item.size}_Qty_${item.qty}`;
          window.location.href = `${link}?client_reference_id=${encodeURIComponent(ref)}`;
          return;
        }
      }

      alert("To total multiple different products in one Stripe checkout, deploy server.js on Render and paste your Render URL into RENDER_BACKEND_URL at the top of script.js.");
      checkoutBtn.textContent = "PROCEED TO CHECKOUT";
      checkoutBtn.disabled = false;
    }
  });

  renderBag();
});
