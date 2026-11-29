import express from "express";
import dotenv from "dotenv";
import multer from "multer";
import Razorpay from "razorpay";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, "data");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const IMAGE_DIR = path.join(__dirname, "public", "images");

for (const dir of [DATA_DIR, IMAGE_DIR]) fs.mkdirSync(dir, { recursive: true });
if (!fs.existsSync(PRODUCTS_FILE)) fs.writeFileSync(PRODUCTS_FILE, "[]");
if (!fs.existsSync(ORDERS_FILE)) fs.writeFileSync(ORDERS_FILE, "[]");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({
  storage: multer.diskStorage({
    destination: IMAGE_DIR,
    filename: (_, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safe = crypto.randomBytes(8).toString("hex") + ext;
      cb(null, safe);
    }
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    cb(null, allowed.includes(file.mimetype));
  }
});

const readJson = file => JSON.parse(fs.readFileSync(file, "utf8"));
const writeJson = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2));

function adminAuth(req, res, next) {
  const password = req.headers["x-admin-password"];
  if (!process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

const razorpay = process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  ? new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    })
  : null;

// Public product API
app.get("/api/products", (_, res) => {
  res.json(readJson(PRODUCTS_FILE));
});

// Admin product API
app.get("/api/admin/products", adminAuth, (_, res) => {
  res.json(readJson(PRODUCTS_FILE));
});

app.post("/api/admin/products", adminAuth, upload.single("image"), (req, res) => {
  const { name, price, category, description } = req.body;
  const numericPrice = Number(price);

  if (!name || !numericPrice || numericPrice < 1 || !category) {
    return res.status(400).json({ error: "Name, valid price and category are required." });
  }

  const products = readJson(PRODUCTS_FILE);
  const product = {
    id: crypto.randomUUID(),
    name: name.trim(),
    price: numericPrice,
    category: category.trim(),
    description: (description || "").trim(),
    image: req.file ? `/images/${req.file.filename}` : ""
  };

  products.push(product);
  writeJson(PRODUCTS_FILE, products);
  res.json(product);
});

app.delete("/api/admin/products/:id", adminAuth, (req, res) => {
  const products = readJson(PRODUCTS_FILE);
  const product = products.find(p => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: "Product not found." });

  const updated = products.filter(p => p.id !== req.params.id);
  writeJson(PRODUCTS_FILE, updated);

  if (product.image) {
    const imagePath = path.join(__dirname, "public", product.image.replace(/^\//, ""));
    if (fs.existsSync(imagePath)) fs.unlinkSync(imagePath);
  }

  res.json({ success: true });
});

// Create Razorpay order
app.post("/api/create-order", async (req, res) => {
  try {
    if (!razorpay) return res.status(503).json({ error: "Payment is not configured." });

    const amount = Number(req.body.amount);
    if (!Number.isInteger(amount) || amount < 100) {
      return res.status(400).json({ error: "Invalid payment amount." });
    }

    const order = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `receipt_${Date.now()}`
    });

    res.json(order);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Could not create payment order." });
  }
});

// Verify payment and store order
app.post("/api/verify-payment", (req, res) => {
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      return res.status(503).json({ error: "Payment is not configured." });
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      customer,
      items,
      amount
    } = req.body;

    const expected = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (expected !== razorpay_signature) {
      return res.status(400).json({ success: false, error: "Invalid payment signature." });
    }

    const orders = readJson(ORDERS_FILE);
    orders.push({
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      paymentId: razorpay_payment_id,
      paymentOrderId: razorpay_order_id,
      amount,
      customer,
      items,
      status: "Paid"
    });
    writeJson(ORDERS_FILE, orders);

    res.json({ success: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Payment verification failed." });
  }
});

app.get("/api/admin/orders", adminAuth, (_, res) => {
  res.json(readJson(ORDERS_FILE).reverse());
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`Website: http://localhost:${PORT}`);
  console.log(`Admin:   http://localhost:${PORT}/admin/`);
});