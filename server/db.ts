import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const uploadsDir = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

export const DB_PATH = path.join(dataDir, 'arrbriva.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;
`);

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      mobile TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer', 'admin')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT 'Home' CHECK(label IN ('Home', 'Work', 'Other')),
      full_name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      house_flat TEXT NOT NULL,
      building_name TEXT NOT NULL DEFAULT '',
      street TEXT NOT NULL,
      area TEXT NOT NULL,
      landmark TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      delivery_instructions TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id INTEGER NOT NULL REFERENCES categories(id),
      short_description TEXT NOT NULL DEFAULT '',
      full_description TEXT NOT NULL DEFAULT '',
      nutrition_info TEXT NOT NULL DEFAULT '',
      additional_info TEXT NOT NULL DEFAULT '',
      main_image TEXT NOT NULL DEFAULT '',
      gallery_images_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_best_seller INTEGER NOT NULL DEFAULT 0,
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      popularity_score INTEGER NOT NULL DEFAULT 50,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      pack_size TEXT NOT NULL,
      price REAL NOT NULL CHECK(price >= 0),
      original_price REAL,
      stock_qty INTEGER NOT NULL DEFAULT 0 CHECK(stock_qty >= 0),
      low_stock_threshold INTEGER NOT NULL DEFAULT 10,
      sku TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS carts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      guest_token TEXT UNIQUE,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      cart_id INTEGER NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(cart_id, variant_id)
    );

    CREATE TABLE IF NOT EXISTS wishlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wishlist_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wishlist_id INTEGER NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(wishlist_id, product_id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER NOT NULL REFERENCES users(id),
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_mobile TEXT NOT NULL,
      delivery_address_json TEXT NOT NULL,
      delivery_option TEXT NOT NULL DEFAULT 'Standard Delivery',
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      coupon_code TEXT,
      delivery_charge REAL NOT NULL DEFAULT 0,
      tax_amount REAL NOT NULL DEFAULT 0,
      grand_total REAL NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('razorpay', 'cod')),
      payment_status TEXT NOT NULL DEFAULT 'pending' CHECK(payment_status IN ('pending', 'paid', 'failed', 'refunded', 'cod_pending')),
      order_status TEXT NOT NULL DEFAULT 'Order Placed' CHECK(order_status IN ('Order Placed', 'Confirmed', 'Processing', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled')),
      cancellation_requested INTEGER NOT NULL DEFAULT 0,
      cancellation_reason TEXT,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      variant_id INTEGER NOT NULL REFERENCES product_variants(id),
      product_name TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      sku TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      line_total REAL NOT NULL,
      product_image TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      gateway TEXT NOT NULL,
      gateway_order_id TEXT,
      gateway_payment_id TEXT,
      gateway_signature TEXT,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'created',
      webhook_event_id TEXT UNIQUE,
      raw_response_json TEXT,
      refund_status TEXT,
      refund_amount REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      discount_type TEXT NOT NULL CHECK(discount_type IN ('percentage', 'fixed')),
      discount_value REAL NOT NULL CHECK(discount_value > 0),
      min_order_value REAL NOT NULL DEFAULT 0,
      max_discount REAL,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      usage_limit INTEGER,
      used_count INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS coupon_redemptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      coupon_id INTEGER NOT NULL REFERENCES coupons(id) ON DELETE CASCADE,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      discount_applied REAL NOT NULL,
      redeemed_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      reviewer_name TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      title TEXT NOT NULL DEFAULT '',
      comment TEXT NOT NULL,
      is_verified_purchase INTEGER NOT NULL DEFAULT 0,
      is_approved INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      consent_accepted INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS homepage_content (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS delivery_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pin_code TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      delivery_charge REAL NOT NULL DEFAULT 40,
      free_delivery_threshold REAL NOT NULL DEFAULT 500,
      min_order_value REAL NOT NULL DEFAULT 100,
      estimated_delivery_text TEXT NOT NULL DEFAULT 'Same-day or next-morning delivery',
      delivery_options_json TEXT NOT NULL DEFAULT '[]',
      cod_available INTEGER NOT NULL DEFAULT 1,
      is_serviceable INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
      change_qty INTEGER NOT NULL,
      previous_qty INTEGER NOT NULL,
      new_qty INTEGER NOT NULL,
      reason TEXT NOT NULL,
      reference_id TEXT,
      admin_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      mobile TEXT NOT NULL DEFAULT '',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS system_secrets (
      key TEXT PRIMARY KEY,
      value_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
    CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
  `);
}

interface SeedProduct {
  name: string;
  slug: string;
  categorySlug: string;
  shortDesc: string;
  fullDesc: string;
  nutritionInfo: string;
  additionalInfo: string;
  image: string;
  featured: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  popularity: number;
  variants: { packSize: string; price: number; originalPrice: number | null; stock: number; sku: string }[];
}

const SEED_PRODUCTS: SeedProduct[] = [
  // CATEGORY A — FRESH HERBS (9)
  {
    name: 'Parsley',
    slug: 'parsley',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Crisp flat-leaf parsley with bright, clean herbal notes.',
    fullDesc: 'Freshly harvested flat-leaf parsley bunches carefully trimmed and packed to preserve vibrant leaf colour and natural aroma. Ideal for garnishes, tabbouleh, sauces, and everyday Mediterranean cooking.',
    nutritionInfo: 'Rich in Vitamin K, Vitamin C, and natural plant antioxidants.',
    additionalInfo: 'Store refrigerated in a breathable wrap between 2°C and 4°C.',
    image: '/assets/products/parsley.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 78,
    variants: [
      { packSize: '100g', price: 45, originalPrice: 55, stock: 45, sku: 'ARB-HERB-PAR-100' },
      { packSize: '250g', price: 95, originalPrice: 115, stock: 30, sku: 'ARB-HERB-PAR-250' },
      { packSize: '500g', price: 175, originalPrice: null, stock: 18, sku: 'ARB-HERB-PAR-500' },
    ],
  },
  {
    name: 'Celery',
    slug: 'celery',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Crunchy, tender green celery stalks with leafy tops.',
    fullDesc: 'Crisp, hydrating celery stalks selected for firm snap and clean herbal flavour. Versatile for cold-pressed juices, mirepoix bases, soups, and crunchy snack platters.',
    nutritionInfo: 'Low calorie, high hydration, source of dietary fibre and potassium.',
    additionalInfo: 'Rinse before slicing; keep chilled in the crisper drawer.',
    image: '/assets/products/celery.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 74,
    variants: [
      { packSize: '100g', price: 55, originalPrice: null, stock: 40, sku: 'ARB-HERB-CEL-100' },
      { packSize: '250g', price: 115, originalPrice: 130, stock: 35, sku: 'ARB-HERB-CEL-250' },
      { packSize: '500g', price: 210, originalPrice: null, stock: 22, sku: 'ARB-HERB-CEL-500' },
    ],
  },
  {
    name: 'Coriander',
    slug: 'coriander',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Aromatic fresh coriander leaves with tender stems.',
    fullDesc: 'Fragrant, bright green coriander bunches hand-sorted for freshness and clean leaves. Essential for chutneys, curries, salsas, and finishing garnishes.',
    nutritionInfo: 'Contains Vitamin A, Vitamin C, and natural phytonutrients.',
    additionalInfo: 'Store stems wrapped in damp paper inside a chilled container.',
    image: '/assets/products/coriander.jpg',
    featured: false,
    bestSeller: true,
    newArrival: false,
    popularity: 92,
    variants: [
      { packSize: '100g', price: 30, originalPrice: null, stock: 75, sku: 'ARB-HERB-COR-100' },
      { packSize: '250g', price: 65, originalPrice: 75, stock: 50, sku: 'ARB-HERB-COR-250' },
      { packSize: '500g', price: 120, originalPrice: null, stock: 28, sku: 'ARB-HERB-COR-500' },
    ],
  },
  {
    name: 'Basil',
    slug: 'basil',
    categorySlug: 'fresh-herbs',
    shortDesc: 'A fragrant and flavourful herb, perfect for salads, pasta and everyday cooking.',
    fullDesc: 'Lush sweet basil leaves prized for their clove-like warmth and peppery sweetness. Carefully packed in cushioned trays to avoid bruising during delivery.',
    nutritionInfo: 'Natural source of Vitamin K and aromatic essential oils.',
    additionalInfo: 'Best kept at cool room temperature or gently chilled above 8°C.',
    image: '/assets/products/basil.jpg',
    featured: true,
    bestSeller: true,
    newArrival: false,
    popularity: 99,
    variants: [
      { packSize: '100g', price: 60, originalPrice: null, stock: 60, sku: 'ARB-HERB-BAS-100' },
      { packSize: '250g', price: 140, originalPrice: 160, stock: 34, sku: 'ARB-HERB-BAS-250' },
      { packSize: '500g', price: 260, originalPrice: null, stock: 16, sku: 'ARB-HERB-BAS-500' },
    ],
  },
  {
    name: 'Mint',
    slug: 'mint',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Cooling garden mint sprigs with brisk, refreshing aroma.',
    fullDesc: 'Crisp, aromatic mint leaves selected for bright colour and cooling flavour. Ideal for infused water, raitas, chutneys, teas, and fresh salads.',
    nutritionInfo: 'Provides antioxidants and soothing natural menthol oils.',
    additionalInfo: 'Keep chilled in a sealed container lined with dry kitchen paper.',
    image: '/assets/products/mint.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 85,
    variants: [
      { packSize: '100g', price: 35, originalPrice: null, stock: 65, sku: 'ARB-HERB-MIN-100' },
      { packSize: '250g', price: 75, originalPrice: 90, stock: 42, sku: 'ARB-HERB-MIN-250' },
      { packSize: '500g', price: 140, originalPrice: null, stock: 20, sku: 'ARB-HERB-MIN-500' },
    ],
  },
  {
    name: 'Rosemary',
    slug: 'rosemary',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Pine-scented woody rosemary sprigs for roasting and infusions.',
    fullDesc: 'Resinous, aromatic rosemary stems with needle-like leaves suited for roasted root vegetables, breads, marinades, and infused olive oils.',
    nutritionInfo: 'Contains natural polyphenols and aromatic botanical compounds.',
    additionalInfo: 'Refrigerate wrapped loosely in a damp cloth for extended freshness.',
    image: '/assets/products/rosemary.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 79,
    variants: [
      { packSize: '100g', price: 80, originalPrice: null, stock: 35, sku: 'ARB-HERB-ROS-100' },
      { packSize: '250g', price: 180, originalPrice: 200, stock: 22, sku: 'ARB-HERB-ROS-250' },
      { packSize: '500g', price: 340, originalPrice: null, stock: 12, sku: 'ARB-HERB-ROS-500' },
    ],
  },
  {
    name: 'Thyme',
    slug: 'thyme',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Delicate lemony-earthy thyme sprigs for slow cooking and sauces.',
    fullDesc: 'Fine-leafed fresh thyme stems packed with earthy, subtly floral depth. Excellent for stocks, roasted mushrooms, herb butter, and baked dishes.',
    nutritionInfo: 'Rich in Vitamin C, iron, and natural thymol.',
    additionalInfo: 'Strip leaves gently against the stem growth before cooking.',
    image: '/assets/products/thyme.jpg',
    featured: false,
    bestSeller: false,
    newArrival: true,
    popularity: 73,
    variants: [
      { packSize: '100g', price: 85, originalPrice: null, stock: 30, sku: 'ARB-HERB-THY-100' },
      { packSize: '250g', price: 190, originalPrice: null, stock: 18, sku: 'ARB-HERB-THY-250' },
      { packSize: '500g', price: 360, originalPrice: null, stock: 10, sku: 'ARB-HERB-THY-500' },
    ],
  },
  {
    name: 'Oregano',
    slug: 'oregano',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Robust, peppery fresh oregano leaves for Italian and grill dishes.',
    fullDesc: 'Vibrant green fresh oregano sprigs delivering warm, savoury character far brighter than dried flakes. Wonderful over pizzas, grilled vegetables, and vinaigrettes.',
    nutritionInfo: 'Source of Vitamin K and naturally occurring antioxidants.',
    additionalInfo: 'Store chilled and rinse right before chopping.',
    image: '/assets/products/oregano.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 71,
    variants: [
      { packSize: '100g', price: 75, originalPrice: null, stock: 32, sku: 'ARB-HERB-ORE-100' },
      { packSize: '250g', price: 170, originalPrice: 190, stock: 20, sku: 'ARB-HERB-ORE-250' },
      { packSize: '500g', price: 320, originalPrice: null, stock: 12, sku: 'ARB-HERB-ORE-500' },
    ],
  },
  {
    name: 'Sage',
    slug: 'sage',
    categorySlug: 'fresh-herbs',
    shortDesc: 'Velvety silver-green sage leaves with warm, earthy flavour.',
    fullDesc: 'Tender velvety culinary sage leaves prized for brown-butter sauces, gnocchi, savoury stuffings, and winter squash dishes.',
    nutritionInfo: 'Contains Vitamin K and aromatic essential oils.',
    additionalInfo: 'Keep dry and chilled in the crisper compartment.',
    image: '/assets/products/sage.jpg',
    featured: false,
    bestSeller: false,
    newArrival: true,
    popularity: 70,
    variants: [
      { packSize: '100g', price: 90, originalPrice: null, stock: 26, sku: 'ARB-HERB-SAG-100' },
      { packSize: '250g', price: 200, originalPrice: null, stock: 15, sku: 'ARB-HERB-SAG-250' },
      { packSize: '500g', price: 380, originalPrice: null, stock: 9, sku: 'ARB-HERB-SAG-500' },
    ],
  },

  // CATEGORY B — EXOTIC VEGETABLES (7)
  {
    name: 'Broccoli',
    slug: 'broccoli',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Tight, deep-green broccoli crowns with tender stems.',
    fullDesc: 'Firm, compact broccoli heads selected for deep emerald florets and crisp, sweet stalks. Suitable for steaming, stir-frying, roasting, and soups.',
    nutritionInfo: 'High in Vitamin C, Vitamin K, folate, and dietary fibre.',
    additionalInfo: 'Keep unwashed in a breathable bag in the refrigerator.',
    image: '/assets/products/broccoli.jpg',
    featured: true,
    bestSeller: true,
    newArrival: false,
    popularity: 96,
    variants: [
      { packSize: '250g', price: 120, originalPrice: 140, stock: 50, sku: 'ARB-VEG-BRO-250' },
      { packSize: '500g', price: 220, originalPrice: 250, stock: 35, sku: 'ARB-VEG-BRO-500' },
      { packSize: '1kg', price: 410, originalPrice: null, stock: 16, sku: 'ARB-VEG-BRO-1000' },
    ],
  },
  {
    name: 'Zucchini',
    slug: 'zucchini',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Glossy, tender green zucchini for grilling and spiralizing.',
    fullDesc: 'Smooth-skinned green zucchini harvested young for delicate seeds and creamy flesh. Ideal for grilling, sautéing, frittatas, and zucchini noodles.',
    nutritionInfo: 'Low calorie vegetable rich in potassium and Vitamin C.',
    additionalInfo: 'Store cool and dry; consume within 5–7 days for peak firmness.',
    image: '/assets/products/zucchini.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 82,
    variants: [
      { packSize: '250g', price: 85, originalPrice: null, stock: 44, sku: 'ARB-VEG-ZUC-250' },
      { packSize: '500g', price: 160, originalPrice: 180, stock: 30, sku: 'ARB-VEG-ZUC-500' },
      { packSize: '1kg', price: 300, originalPrice: null, stock: 14, sku: 'ARB-VEG-ZUC-1000' },
    ],
  },
  {
    name: 'English Cucumber',
    slug: 'english-cucumber',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Thin-skinned, crisp seedless English cucumber.',
    fullDesc: 'Long, slender English cucumbers with delicate skin that needs no peeling and minimal seeds. Refreshing crunch for salads, sandwiches, and detox drinks.',
    nutritionInfo: '95% water content with electrolytes and Vitamin K.',
    additionalInfo: 'Keep wrapped to retain crispness in the refrigerator.',
    image: '/assets/products/english-cucumber.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 84,
    variants: [
      { packSize: '250g', price: 65, originalPrice: null, stock: 55, sku: 'ARB-VEG-CUC-250' },
      { packSize: '500g', price: 120, originalPrice: null, stock: 36, sku: 'ARB-VEG-CUC-500' },
      { packSize: '1kg', price: 220, originalPrice: null, stock: 20, sku: 'ARB-VEG-CUC-1000' },
    ],
  },
  {
    name: 'Coloured Capsicum',
    slug: 'coloured-capsicum',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Vibrant trio of crisp red, yellow, and green bell peppers.',
    fullDesc: 'Thick-walled, naturally sweet coloured bell peppers selected for glossy skin and balanced crunch. Great for salads, fajitas, roasting, and stuffed peppers.',
    nutritionInfo: 'Exceptionally high in Vitamin C, beta-carotene, and Vitamin B6.',
    additionalInfo: 'Store unwashed in the vegetable drawer.',
    image: '/assets/products/coloured-capsicum.jpg',
    featured: false,
    bestSeller: false,
    newArrival: true,
    popularity: 87,
    variants: [
      { packSize: '250g', price: 110, originalPrice: 125, stock: 42, sku: 'ARB-VEG-CAP-250' },
      { packSize: '500g', price: 205, originalPrice: 230, stock: 28, sku: 'ARB-VEG-CAP-500' },
      { packSize: '1kg', price: 390, originalPrice: null, stock: 15, sku: 'ARB-VEG-CAP-1000' },
    ],
  },
  {
    name: 'Cherry Tomato',
    slug: 'cherry-tomato',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Sweet, juicy vine-ripened red cherry tomatoes.',
    fullDesc: 'Bite-sized scarlet cherry tomatoes bursting with sweet acidity. Packed in ventilated punnets to protect delicate skins for salads, pasta, and snacking.',
    nutritionInfo: 'Rich in lycopene, Vitamin C, and potassium.',
    additionalInfo: 'Keep at cool room temperature for peak sweetness or lightly chilled.',
    image: '/assets/products/cherry-tomato.jpg',
    featured: true,
    bestSeller: true,
    newArrival: false,
    popularity: 95,
    variants: [
      { packSize: '250g', price: 140, originalPrice: 160, stock: 48, sku: 'ARB-VEG-TOM-250' },
      { packSize: '500g', price: 260, originalPrice: null, stock: 30, sku: 'ARB-VEG-TOM-500' },
      { packSize: '1kg', price: 490, originalPrice: null, stock: 12, sku: 'ARB-VEG-TOM-1000' },
    ],
  },
  {
    name: 'Kale',
    slug: 'kale',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Crisp dark curly kale leaves packed with nutrients.',
    fullDesc: 'Hearty, vibrant curly kale bunches selected for crisp stems and ruffled deep-green leaves. Ideal for massaged kale salads, green smoothies, and baked chips.',
    nutritionInfo: 'Rich in Vitamins A, C, K, calcium, and plant antioxidants.',
    additionalInfo: 'Rinse thoroughly before use; keeps crisp chilled up to 6 days.',
    image: '/assets/products/kale.jpg',
    featured: false,
    bestSeller: false,
    newArrival: true,
    popularity: 83,
    variants: [
      { packSize: '200g', price: 130, originalPrice: null, stock: 36, sku: 'ARB-VEG-KAL-200' },
      { packSize: '400g', price: 240, originalPrice: 270, stock: 20, sku: 'ARB-VEG-KAL-400' },
    ],
  },
  {
    name: 'Spinach',
    slug: 'spinach',
    categorySlug: 'exotic-vegetables',
    shortDesc: 'Tender, clean baby spinach leaves for salads and sautés.',
    fullDesc: 'Delicate young spinach leaves harvested early for mild sweetness and tender stems. Ready for raw salads, omelettes, smoothies, and light sautés.',
    nutritionInfo: 'Source of iron, folate, magnesium, and Vitamin A.',
    additionalInfo: 'Keep refrigerated and consume within 3–4 days for peak texture.',
    image: '/assets/products/spinach.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 86,
    variants: [
      { packSize: '200g', price: 70, originalPrice: null, stock: 58, sku: 'ARB-VEG-SPI-200' },
      { packSize: '500g', price: 155, originalPrice: 175, stock: 32, sku: 'ARB-VEG-SPI-500' },
    ],
  },

  // CATEGORY C — READY-TO-EAT PRODUCTS (7)
  {
    name: 'Mixed Lettuce Box',
    slug: 'mixed-lettuce-box',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Triple-washed crisp green and red leaf lettuce blend.',
    fullDesc: 'A crisp, ready-to-serve medley of romaine, butterhead, oakleaf, and arugula leaves packed in a hygienic breathable box. Just open, toss, and dress.',
    nutritionInfo: 'Low calorie hydration greens with natural folate and fibre.',
    additionalInfo: 'Keep refrigerated at 2°C–4°C and consume within 3 days of delivery.',
    image: '/assets/products/mixed-lettuce-box.jpg',
    featured: true,
    bestSeller: true,
    newArrival: false,
    popularity: 94,
    variants: [
      { packSize: '200g', price: 180, originalPrice: 200, stock: 40, sku: 'ARB-RTE-MLB-200' },
      { packSize: '400g', price: 330, originalPrice: null, stock: 22, sku: 'ARB-RTE-MLB-400' },
    ],
  },
  {
    name: 'Microgreens Box',
    slug: 'microgreens-box',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Vibrant tender radish, broccoli, and sunflower microgreens.',
    fullDesc: 'Freshly clipped microgreens offering concentrated flavour, crisp crunch, and vivid garnish colour for bowls, avocado toast, soups, and salads.',
    nutritionInfo: 'Nutrient-dense young shoots rich in vitamins and antioxidants.',
    additionalInfo: 'Keep chilled and rinse gently right before plating.',
    image: '/assets/products/microgreens-box.jpg',
    featured: false,
    bestSeller: false,
    newArrival: true,
    popularity: 89,
    variants: [
      { packSize: '100g', price: 160, originalPrice: null, stock: 34, sku: 'ARB-RTE-MGB-100' },
      { packSize: '250g', price: 360, originalPrice: 400, stock: 16, sku: 'ARB-RTE-MGB-250' },
    ],
  },
  {
    name: 'Salad Combo Pack',
    slug: 'salad-combo-pack',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Prepped salad greens paired with cherry tomatoes, cucumber, and dressing.',
    fullDesc: 'Thoughtfully portioned ready-to-eat salad pack featuring crisp baby spinach, lettuce, sliced English cucumber, halved cherry tomatoes, julienned carrots, and vinaigrette.',
    nutritionInfo: 'Balanced plant-forward meal prep with fibre and vitamins.',
    additionalInfo: 'Includes sealed dressing cup; keep refrigerated until serving.',
    image: '/assets/products/salad-combo-pack.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 88,
    variants: [
      { packSize: '350g', price: 240, originalPrice: 270, stock: 28, sku: 'ARB-RTE-SCP-350' },
      { packSize: '700g', price: 450, originalPrice: null, stock: 14, sku: 'ARB-RTE-SCP-700' },
    ],
  },
  {
    name: 'Fresh Herb Combo',
    slug: 'fresh-herb-combo',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Curated culinary bundle of parsley, rosemary, thyme, and mint.',
    fullDesc: 'An all-in-one kitchen herb bundle combining four complementary fresh herbs in balanced culinary portions so nothing goes to waste.',
    nutritionInfo: 'Natural botanical essential oils and micronutrients.',
    additionalInfo: 'Refrigerate inside a sealed produce bag for up to 7 days.',
    image: '/assets/products/fresh-herb-combo.jpg',
    featured: false,
    bestSeller: false,
    newArrival: false,
    popularity: 81,
    variants: [
      { packSize: '200g', price: 150, originalPrice: 175, stock: 38, sku: 'ARB-RTE-FHC-200' },
      { packSize: '400g', price: 280, originalPrice: null, stock: 20, sku: 'ARB-RTE-FHC-400' },
    ],
  },
  {
    name: 'Healthy Salad Bowl',
    slug: 'healthy-salad-bowl',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Wholesome garden bowl with mixed greens, tomatoes, cucumber, and onions.',
    fullDesc: 'Chef-curated fresh vegetable salad bowl ready to enjoy for lunch or dinner. Crisp leaves, vibrant cherry tomatoes, cucumber coins, and shredded carrots.',
    nutritionInfo: 'Fresh raw vegetables providing dietary fibre and phytonutrients.',
    additionalInfo: 'Best consumed fresh within 48 hours of delivery.',
    image: '/assets/products/healthy-salad-bowl.jpg',
    featured: true,
    bestSeller: false,
    newArrival: true,
    popularity: 90,
    variants: [
      { packSize: '300g', price: 220, originalPrice: null, stock: 25, sku: 'ARB-RTE-HSB-300' },
      { packSize: '500g', price: 360, originalPrice: 395, stock: 15, sku: 'ARB-RTE-HSB-500' },
    ],
  },
  {
    name: 'Microgreens Collection',
    slug: 'microgreens-collection',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Three-tray assortment of purple radish, sunflower, and pea shoots.',
    fullDesc: 'A curated multi-variety microgreens collection showcasing contrasting textures and peppery-to-nutty flavours for gourmet plating and daily nutrition.',
    nutritionInfo: 'Concentrated source of Vitamin C, E, and beta-carotene.',
    additionalInfo: 'Harvested fresh; keep chilled between 2°C and 4°C.',
    image: '/assets/products/microgreens-collection.jpg',
    featured: true,
    bestSeller: false,
    newArrival: true,
    popularity: 86,
    variants: [
      { packSize: '250g', price: 290, originalPrice: 325, stock: 24, sku: 'ARB-RTE-MGC-250' },
      { packSize: '500g', price: 540, originalPrice: null, stock: 12, sku: 'ARB-RTE-MGC-500' },
    ],
  },
  {
    name: 'Fresh Salad Collection',
    slug: 'fresh-salad-collection',
    categorySlug: 'ready-to-eat',
    shortDesc: 'Artisanal salad greens, crisp vegetables, and microgreens assortment.',
    fullDesc: 'Our signature multi-texture salad collection bringing together tender romaine, arugula, sliced English cucumber, radish, cherry tomatoes, and fresh microgreens.',
    nutritionInfo: 'Complete fresh greens & crisp vegetable medley.',
    additionalInfo: 'Packed chilled in food-grade trays for immediate serving.',
    image: '/assets/products/fresh-salad-collection.jpg',
    featured: true,
    bestSeller: false,
    newArrival: false,
    popularity: 91,
    variants: [
      { packSize: '400g', price: 320, originalPrice: 360, stock: 22, sku: 'ARB-RTE-FSC-400' },
      { packSize: '800g', price: 590, originalPrice: null, stock: 10, sku: 'ARB-RTE-FSC-800' },
    ],
  },
];

export function seedInitialData(): void {
  const catCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get() as { cnt: number };
  if (catCount.cnt === 0) {
    const insertCat = db.prepare(
      'INSERT INTO categories (name, slug, description, image_url, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)'
    );
    insertCat.run(
      'Fresh Herbs',
      'fresh-herbs',
      'Parsley, Basil, Mint & more culinary herbs packed for aroma.',
      '/assets/products/basil.jpg',
      1
    );
    insertCat.run(
      'Exotic Vegetables',
      'exotic-vegetables',
      'Broccoli, Zucchini, Cherry Tomatoes & crisp leafy greens.',
      '/assets/products/broccoli.jpg',
      2
    );
    insertCat.run(
      'Ready-to-Eat Products',
      'ready-to-eat',
      'Salad Boxes, Microgreens & curated fresh combo packs.',
      '/assets/products/mixed-lettuce-box.jpg',
      3
    );
  }

  const prodCount = db.prepare('SELECT COUNT(*) as cnt FROM products').get() as { cnt: number };
  if (prodCount.cnt === 0) {
    const getCat = db.prepare('SELECT id FROM categories WHERE slug = ?');
    const insertProd = db.prepare(`
      INSERT INTO products (
        name, slug, category_id, short_description, full_description,
        nutrition_info, additional_info, main_image, gallery_images_json,
        is_active, is_featured, is_best_seller, is_new_arrival, popularity_score
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)
    `);
    const insertVariant = db.prepare(`
      INSERT INTO product_variants (
        product_id, pack_size, price, original_price, stock_qty, low_stock_threshold, sku, is_active
      ) VALUES (?, ?, ?, ?, ?, 8, ?, 1)
    `);

    for (const item of SEED_PRODUCTS) {
      const cat = getCat.get(item.categorySlug) as { id: number };
      const res = insertProd.run(
        item.name,
        item.slug,
        cat.id,
        item.shortDesc,
        item.fullDesc,
        item.nutritionInfo,
        item.additionalInfo,
        item.image,
        JSON.stringify([item.image]),
        item.featured ? 1 : 0,
        item.bestSeller ? 1 : 0,
        item.newArrival ? 1 : 0,
        item.popularity
      );
      const productId = Number(res.lastInsertRowid);
      for (const v of item.variants) {
        insertVariant.run(productId, v.packSize, v.price, v.originalPrice, v.stock, v.sku);
      }
    }
  }

  const zoneCount = db.prepare('SELECT COUNT(*) as cnt FROM delivery_zones').get() as { cnt: number };
  if (zoneCount.cnt === 0) {
    const defaultOptions = JSON.stringify([
      {
        id: 'standard',
        label: 'Standard Fresh Delivery',
        description: 'Delivered within 4–8 hours or next morning slot',
        extra_charge: 0,
      },
      {
        id: 'express',
        label: 'Express Chilled Slot',
        description: 'Priority 2-hour delivery window',
        extra_charge: 35,
      },
    ]);
    const insertZone = db.prepare(`
      INSERT INTO delivery_zones (
        pin_code, city, state, delivery_charge, free_delivery_threshold,
        min_order_value, estimated_delivery_text, delivery_options_json,
        cod_available, is_serviceable
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    insertZone.run('410501', 'Pune (Khed)', 'Maharashtra', 40, 500, 100, 'Same-day or next-morning delivery', defaultOptions);
    insertZone.run('411001', 'Pune', 'Maharashtra', 40, 500, 100, 'Same-day delivery (2–6 PM)', defaultOptions);
    insertZone.run('400001', 'Mumbai', 'Maharashtra', 45, 600, 150, 'Next-morning chilled delivery', defaultOptions);
    insertZone.run('560001', 'Bengaluru', 'Karnataka', 45, 600, 150, 'Next-morning chilled delivery', defaultOptions);
    insertZone.run('110001', 'New Delhi', 'Delhi', 50, 650, 150, 'Next-morning chilled delivery', defaultOptions);
  }

  const couponCount = db.prepare('SELECT COUNT(*) as cnt FROM coupons').get() as { cnt: number };
  if (couponCount.cnt === 0) {
    const insertCoupon = db.prepare(`
      INSERT INTO coupons (
        code, description, discount_type, discount_value, min_order_value,
        max_discount, category_id, usage_limit, used_count, expires_at, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, 0, ?, 1)
    `);
    insertCoupon.run('WELCOME10', '10% off orders above ₹250 (up to ₹100)', 'percentage', 10, 250, 100, 500, '2027-12-31T23:59:59Z');
    insertCoupon.run('FRESH50', 'Flat ₹50 off orders above ₹400', 'fixed', 50, 400, null, 500, '2027-12-31T23:59:59Z');
  }

  const hpCount = db.prepare('SELECT COUNT(*) as cnt FROM homepage_content').get() as { cnt: number };
  if (hpCount.cnt === 0) {
    const defaultHomepage = {
      announcement_bar: {
        enabled: true,
        text: 'Freshness delivered to your doorstep — Free delivery on orders above ₹500',
        link_text: 'Shop Now',
        link_url: '/shop',
      },
      hero: {
        headline: 'Freshness, Delivered to Your Door.',
        description:
          'Discover premium fresh herbs, exotic vegetables and thoughtfully prepared ready-to-eat salads.',
        primary_cta_text: 'Shop Now',
        primary_cta_url: '/shop',
        secondary_cta_text: 'Explore Collection',
        secondary_cta_url: '/category/ready-to-eat',
        slides: [
          {
            image: '/src/assets/images/hero_fresh_greens_1796572189868.jpg',
            alt: 'Fresh basil, kale, and spinach leaves with water droplets',
            caption: 'Fresh Herbs & Leafy Greens',
          },
          {
            image: '/src/assets/images/promo_healthy_salads_1796572190322.jpg',
            alt: 'Ready-to-eat fresh salad bowl with microgreens and cherry tomatoes',
            caption: 'Ready-to-Eat Salad Bowls',
          },
        ],
      },
      promo_banner: {
        headline: 'Healthy Salads. Made Simple.',
        description:
          'Fresh, ready-to-eat salads, crisp lettuce boxes, and vibrant microgreens prepared for your daily lifestyle.',
        cta_text: 'Explore Salads',
        cta_url: '/category/ready-to-eat',
        image: '/src/assets/images/promo_healthy_salads_1796572190322.jpg',
      },
      featured_collections: [
        {
          title: 'Fresh Herbs Collection',
          subtitle: '9 culinary herbs harvested for aroma',
          slug: 'fresh-herbs',
          filter_category: 'fresh-herbs',
          filter_query: '',
          image: '/assets/products/fresh-herb-combo.jpg',
        },
        {
          title: 'Exotic Vegetables Collection',
          subtitle: 'Crisp broccoli, zucchini & cherry tomatoes',
          slug: 'exotic-vegetables',
          filter_category: 'exotic-vegetables',
          filter_query: '',
          image: '/assets/products/coloured-capsicum.jpg',
        },
        {
          title: 'Fresh Salad Collection',
          subtitle: 'Prepped lettuce boxes & salad bowls',
          slug: 'fresh-salad-collection',
          filter_category: 'ready-to-eat',
          filter_query: 'salad',
          image: '/assets/products/fresh-salad-collection.jpg',
        },
        {
          title: 'Microgreens Collection',
          subtitle: 'Vibrant trays & crisp young shoots',
          slug: 'microgreens-collection',
          filter_category: 'ready-to-eat',
          filter_query: 'microgreens',
          image: '/assets/products/microgreens-collection.jpg',
        },
      ],
      why_arrbriva: [
        {
          title: 'Fresh Quality',
          description: 'Cleanly handled fresh greens and crisp seasonal produce.',
          icon: 'sprout',
        },
        {
          title: 'Carefully Selected Produce',
          description: 'Sorted for colour, crispness, and everyday culinary utility.',
          icon: 'award',
        },
        {
          title: 'Convenient Shopping',
          description: 'Flexible pack sizes, clear pricing, and seamless checkout.',
          icon: 'shopping-bag',
        },
        {
          title: 'Delivered to Your Door',
          description: 'Scheduled doorstep delivery in serviceable PIN zones.',
          icon: 'truck',
        },
      ],
      testimonials: [],
      newsletter: {
        headline: 'Stay Fresh with ARRBRIVA',
        description:
          'Receive seasonal harvest updates, new salad arrivals, and store offers.',
        consent_text:
          'By subscribing, you consent to receive store updates from ARRBRIVA. You can unsubscribe at any time.',
      },
    };
    db.prepare('INSERT INTO homepage_content (key, value_json) VALUES (?, ?)').run(
      'main',
      JSON.stringify(defaultHomepage)
    );
  }

  const ssCount = db.prepare('SELECT COUNT(*) as cnt FROM store_settings').get() as { cnt: number };
  if (ssCount.cnt === 0) {
    const defaultSettings = {
      store_name: 'ARRBRIVA',
      tagline: 'Nature | Food | Spices | Fashion',
      logo_url: '/assets/arrbriva-logo-transparent.png',
      contact_email: 'support@arrbriva.example',
      contact_phone: 'Configure in Admin > Store Settings',
      business_address: 'Configure business address in Admin > Store Settings',
      gstin: '',
      currency_symbol: '₹',
      currency_code: 'INR',
      tax_rate_percent: 0,
      cod_enabled: true,
      default_delivery_charge: 40,
      default_free_delivery_threshold: 500,
      default_min_order_value: 100,
      social_links: {
        instagram: 'https://instagram.com',
        youtube: 'https://youtube.com',
        twitter: 'https://x.com',
      },
      about_content: {
        headline: 'About ARRBRIVA',
        intro:
          'ARRBRIVA brings fresh culinary herbs, exotic vegetables, and ready-to-eat salad products together in one focused digital storefront.',
        paragraphs: [
          'Our current online store focuses exclusively on three fresh food collections: Fresh Herbs (9 essential culinary varieties), Exotic Vegetables (7 crisp everyday staples), and Ready-to-Eat Products (7 washed lettuce boxes, microgreens trays, and salad bowls).',
          'Every item is offered in transparent pack sizes with clear pricing and straightforward doorstep delivery across serviceable PIN codes.',
        ],
      },
      faqs: [
        {
          id: 'faq-1',
          question: 'How do I place an order?',
          answer:
            'Browse our Fresh Herbs, Exotic Vegetables, or Ready-to-Eat categories, choose your preferred pack size, add items to your cart, and proceed through our 5-step checkout using a serviceable PIN code.',
        },
        {
          id: 'faq-2',
          question: 'What payment methods are supported?',
          answer:
            'We support Razorpay online payments (UPI, debit/credit cards, and net banking when configured) as well as Cash on Delivery in eligible PIN zones.',
        },
        {
          id: 'faq-3',
          question: 'Where do you deliver?',
          answer:
            'We deliver to PIN codes configured as serviceable in our delivery network. You can check your PIN code directly during checkout or on the Order Tracking & Shipping pages.',
        },
        {
          id: 'faq-4',
          question: 'How can I track an order?',
          answer:
            'Sign in to My Account > My Orders or visit the Track Order page and enter your order number (e.g., ARB-YYYYMMDD-XXXX) to view the latest fulfillment status.',
        },
        {
          id: 'faq-5',
          question: 'How do I cancel an order?',
          answer:
            'Orders in Order Placed, Confirmed, or Processing status can be cancelled or flagged for cancellation from your Order Details page.',
        },
        {
          id: 'faq-6',
          question: 'What should I do if my order arrives damaged?',
          answer:
            'Please contact our support team via the Contact Us page or request help directly from your Order Details view with your order number so our team can assist per our Return & Refund Policy.',
        },
      ],
      policies: {
        shipping:
          'Deliveries are fulfilled across serviceable PIN codes configured in Store & Delivery Settings. Orders meeting the zone free-delivery threshold ship free; standard delivery fees apply otherwise. Estimated delivery slots are displayed at checkout.',
        returns:
          'Because fresh herbs, exotic vegetables, and ready-to-eat salads are perishable food items, please inspect your delivery upon receipt. If items arrive damaged or incorrect, report the issue through your Order Details page or Contact Us within the window defined by store management for review, replacement, or refund.',
        privacy:
          'ARRBRIVA collects only the account, delivery address, and order details necessary to process purchases, coordinate delivery, and support customer service requests. Payment processing is handled via Razorpay or Cash on Delivery; sensitive card/UPI credentials are never stored on ARRBRIVA servers.',
        terms:
          'All prices are listed in Indian Rupees (INR) and are subject to stock availability at order confirmation. ARRBRIVA reserves the right to verify serviceable PIN codes, coupon eligibility, and order quantities before dispatch.',
      },
    };
    db.prepare('INSERT INTO store_settings (key, value_json) VALUES (?, ?)').run(
      'main',
      JSON.stringify(defaultSettings)
    );
  }
}
