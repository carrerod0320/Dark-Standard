document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "drkstndrd_bag";
  const BACKEND_URL = "https://onrender.com";

  let bag = [];
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    bag = saved ? JSON.parse(saved) : [];
    if (!Array.isArray(bag)) {
      bag = [];
    }
  } catch (err) {
    bag = [];
    localStorage.removeItem(STORAGE_KEY);
  }

  const bagDrawer = document.getElementById("bag-drawer");
  const overlay = document.getElementById("overlay");
  const openBagBtn = document.getElementById("open-bag-btn");
  const closeBagBtn = document.getElementById("close-bag-btn");
  const bagItemsContainer = document.getElementById("bag-items");
  const bagCount = document.getElementById("bag-count");
  const bagSubtotal = document.getElementById("bag-subtotal");
  const checkoutBtn = document.getElementById("checkout-btn");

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

  if (openBagBtn) {
    openBagBtn.addEventListener("click", () => toggleBag(true));
  }
  if (closeBagBtn) {
    closeBagBtn.addEventListener("click", () => toggleBag(false));
  }
  if (overlay) {
    overlay.addEventListener("click", () => toggleBag(false));
  }

  // Controls per product card
  document.querySelectorAll(".product-card").forEach((card) => {
    // Front / Back View Toggle
    const viewButtons = card.querySelectorAll(".view-btn");
    const viewPanels = card.querySelectorAll(".view-panel");
    viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetView = btn.dataset.view;
        viewButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");

        viewPanels.forEach((panel) => {
          if (panel.dataset.view === targetView) {
            panel.classList.add("active");
          } else {
            panel.classList.remove("active");
          }
        });
      });
    });

    // Colorway selection
    const colorButtons = card.querySelectorAll(".color-btn");
    colorButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        colorButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      });
    });

    // Size selection
    const sizeButtons = card.querySelectorAll(".size-btn");
    sizeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        sizeButtons.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
      });
    });

    // Add item to bag
    const addBtn = card.querySelector(".add-btn");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        const name = card.dataset.name;
        const price = Number(card.dataset.price);
        const activeColorBtn = card.querySelector(".color-btn.active");
        const selectedColor = activeColorBtn ? activeColorBtn.dataset.color : "Standard";
        const activeSizeBtn = card.querySelector(".size-btn.active");
        const selectedSize = activeSizeBtn ? activeSizeBtn.textContent : "M";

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
          });
        }

        saveBag();
        renderBag();
        toggleBag(true);
      });
    }
  });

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

    document.querySelectorAll(".qty-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const idx = Number(e.target.dataset.index);
        const delta = Number(e.target.dataset.delta);
        bag[idx].qty += delta;
        if (bag[idx].qty <= 0) {
          bag.splice(idx, 1);
        }
        saveBag();
        renderBag();
      });
    });

    document.querySelectorAll(".remove-item-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        const idx = Number(e.target.dataset.index);
        bag.splice(idx, 1);
        saveBag();
        renderBag();
      });
    });
  }

  renderBag();

  if (checkoutBtn) {
    checkoutBtn.addEventListener("click", async () => {
      if (bag.length === 0) {
        alert("Add an item from Phase 01 to your bag first.");
        return;
      }

      checkoutBtn.textContent = "LOADING STRIPE...";
      checkoutBtn.disabled = true;

      let apiEndpoint = "/create-checkout-session";
      if (window.location.protocol === "file:") {
        apiEndpoint = "http://localhost:3000/create-checkout-session";
      } else if (window.location.hostname.includes("github.io")) {
        apiEndpoint = `${BACKEND_URL}/create-checkout-session`;
      }

      try {
        const response = await fetch(apiEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items: bag }),
        });

        const data = await response.json();

        if (data.url) {
          window.location.href = data.url;
        } else {
          alert("Stripe Error: " + (data.error || "Check STRIPE_SECRET_KEY in your server environment."));
          checkoutBtn.textContent = "PROCEED TO CHECKOUT";
          checkoutBtn.disabled = false;
        }
      } catch (error) {
        alert("Checkout server is not connected yet. Deploy server.js on Render so PROCEED TO CHECKOUT can total multiple items.");
        checkoutBtn.textContent = "PROCEED TO CHECKOUT";
        checkoutBtn.disabled = false;
      }
    });
  }
});
