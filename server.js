const express = require("express");
const Stripe = require("stripe");

try {
  process.loadEnvFile();
} catch (err) {
  // Ignore when .env is absent in cloud hosting
}

const app = express();

const OFFICIAL_CATALOG = {
  "DRKSTNDRD Heavyweight Pump Cover": 42,
  "DS Sculpt Compression Top": 38,
  "5-Inch Iron Lifting Shorts": 40,
  "Raw Cut High-Density Stringer": 32,
  "DRKSTNDRD Open-Hem Baggy Sweats": 58,
  "DRKSTNDRD Heavyweight Hoodie": 68,
  "DRKSTNDRD Cuffed Taper Sweats": 56,
};

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.static(__dirname));
app.use(express.json());

app.post("/create-checkout-session", async (req, res) => {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      return res.status(400).json({
        error: "Missing STRIPE_SECRET_KEY in Render Environment Variables.",
      });
    }

    const stripe = new Stripe(secretKey);
    const items = req.body.items || [];
    if (items.length === 0) {
      return res.status(400).json({ error: "Your bag is empty." });
    }

    const lineItems = items.map((item) => {
      const verifiedPrice = OFFICIAL_CATALOG[item.name];
      if (!verifiedPrice) {
        throw new Error(`Invalid product: ${item.name}`);
      }

      const safeQty = Math.max(1, Math.min(20, Math.floor(Number(item.qty) || 1)));

      return {
        price_data: {
          currency: "usd",
          product_data: {
            name: `${item.name} - ${item.color} / Size ${item.size}`,
          },
          unit_amount: Math.round(verifiedPrice * 100),
        },
        quantity: safeQty,
      };
    });

    let returnBase = "http://localhost:3000";
    if (req.headers.origin && req.headers.origin.includes("github.io")) {
      returnBase = "https://github.io";
    } else if (req.headers.origin && req.headers.origin.startsWith("http")) {
      returnBase = req.headers.origin;
    }

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      shipping_address_collection: {
        allowed_countries: ["US"],
      },
      phone_number_collection: {
        enabled: true,
      },
      success_url: `${returnBase}/?success=true`,
      cancel_url: `${returnBase}/`,
    });

    res.json({ url: session.url });
  } catch (err) {
    console.error("Stripe Checkout Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Dark Standard running on port ${PORT}`);
});
