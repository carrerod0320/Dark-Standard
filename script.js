document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "drkstndrd_bag";
  let bag = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];

  const bagDrawer = document.getElementById("bag-drawer");
  const overlay = document.getElementById("overlay");
  const openBagBtn = document.getElementById("open-bag-btn");
  const closeBagBtn = document.getElementById("close-bag-btn");
  const bagItemsContainer = document.getElementById("bag-items");
  const bagCount = document.getElementById("bag-count");
  const bagSubtotal = document.getElementById("bag-subtotal");
  const bagNote = document.getElementById("bag-note");
  const checkoutBtn = document.getElementById("checkout-btn");

  // Map product names to their Stripe URLs so previously saved cart items also work
  const stripeLinkMap = {};
  document.querySelectorAll(".product-card").forEach((card) => {
    stripeLinkMap[card.dataset.name] = card.dataset.stripe;
  });

  bag = bag.map((item) => ({
    ...item,
    stripeUrl: item.stripeUrl || stripeLinkMap[item.name] || "",
  }));

  function saveBag() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bag));
  }

  function toggleBag(open) {
    if (open) {
      bagDrawer.classList.add("open");
      overlay.classList.add("active");
    } else {
      bagDrawer.classList.remove("open");
      overlay.classList.remove("active");
    }
  }

  openBagBtn.addEventListener("click", () => toggleBag(true));
  closeBagBtn.addEventListener("click", () => toggleBag(false));
  overlay.addEventListener("click", () => toggleBag(false));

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
    addBtn.addEventListener("click", () => {
      const name = card.dataset.name;
      const price = Number(card.dataset.price);
      const stripeUrl = card.dataset.stripe;
      const activeColorBtn = card.querySelector(".color-btn.active");
      const selectedColor = activeColorBtn ? activeColorBtn.dataset.color : "Standard";
      const selectedSize = card.querySelector(".size-btn.active").textContent;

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
    });
  });

  function buildCheckoutUrl(item) {
    const baseUrl = item.stripeUrl || stripeLinkMap[item.name];
    const ref = `${item.color}_Size_${item.size}_Qty_${item.qty}`;
    return `${baseUrl}?client_reference_id=${encodeURIComponent(ref)}`;
  }

  function renderBag() {
    bagItemsContainer.innerHTML = "";
    let totalItems = 0;
    let subtotal = 0;

    if (bag.length === 0) {
      bagItemsContainer.innerHTML = '<p class="empty-msg">Your bag is currently empty.</p>';
      bagCount.textContent = "0";
      bagSubtotal.textContent = "$0";
      bagNote.textContent = "TAX & SHIPPING CALCULATED AT STRIPE CHECKOUT";
      checkoutBtn.style.display = "block";
      return;
    }

    bag.forEach((item, index) => {
      totalItems += item.qty;
      subtotal += item.price * item.qty;
      const itemCheckoutUrl = buildCheckoutUrl(item);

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
        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.45rem;">
          <a href="${itemCheckoutUrl}" target="_blank" rel="noopener noreferrer" style="color: #070708; background: #f4f4f5; font-size: 0.85rem; font-weight: 800; letter-spacing: 0.1em; text-decoration: none; border: 1px solid #f4f4f5; padding: 0.25rem 0.65rem;">CHECKOUT</a>
          <button type="button" class="remove-item-btn" data-index="${index}">REMOVE</button>
        </div>
      `;
      bagItemsContainer.appendChild(row);
    });

    bagCount.textContent = totalItems;
    bagSubtotal.textContent = `$${subtotal}`;

    if (bag.length > 1) {
      bagNote.textContent = "USE THE WHITE CHECKOUT BUTTON NEXT TO EACH ITEM TO COMPLETE PAYMENT";
      checkoutBtn.style.display = "none";
    } else {
      bagNote.textContent = "TAX & SHIPPING CALCULATED AT STRIPE CHECKOUT";
      checkoutBtn.style.display = "block";
    }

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

  checkoutBtn.addEventListener("click", () => {
    if (bag.length === 0) {
      alert("Add an item from Phase 01 to your bag first.");
      return;
    }
    window.location.href = buildCheckoutUrl(bag[0]);
  });
});
