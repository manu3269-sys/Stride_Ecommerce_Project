import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import {
  AddressModel,
  CartModel,
  CategoryModel,
  OrderModel,
  ProductModel,
  ReviewModel,
  UserModel,
  WishlistModel,
} from '../models/schemas.js';

const FALLBACK_DIR = path.resolve(process.cwd(), '.data');
const FALLBACK_FILE = path.join(FALLBACK_DIR, 'stride-store.json');

let mongoConnected = false;
let fallbackState = {
  users: [],
  addresses: [],
  categories: [],
  products: [],
  carts: [],
  wishlists: [],
  orders: [],
  reviews: [],
};

function newId() {
  return new mongoose.Types.ObjectId().toString();
}

function saveFallback() {
  try {
    if (!fs.existsSync(FALLBACK_DIR)) {
      fs.mkdirSync(FALLBACK_DIR, { recursive: true });
    }
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(fallbackState, null, 2), 'utf-8');
  } catch {
    // ignore write failure
  }
}

function loadFallback() {
  try {
    if (fs.existsSync(FALLBACK_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf-8'));
      fallbackState = {
        users: parsed.users || [],
        addresses: parsed.addresses || [],
        categories: parsed.categories || [],
        products: parsed.products || [],
        carts: parsed.carts || [],
        wishlists: parsed.wishlists || [],
        orders: parsed.orders || [],
        reviews: parsed.reviews || [],
      };
    }
  } catch {
    // start fresh
  }
}

function normalizeDoc(doc) {
  const plain = typeof doc?.toObject === 'function' ? doc.toObject() : doc;
  return {
    ...plain,
    _id: String(plain._id),
    ...(plain.userId !== undefined ? { userId: String(plain.userId) } : {}),
    ...(plain.categoryId !== undefined ? { categoryId: String(plain.categoryId) } : {}),
    ...(plain.productId !== undefined ? { productId: String(plain.productId) } : {}),
  };
}

const SEED_CATEGORIES = [
  {
    name: 'Plant Protein Bars',
    slug: 'plant-protein-bars',
    description: 'Cold-pressed whole-food plant protein bars crafted with 12g protein.',
  },
  {
    name: 'Value Packs',
    slug: 'value-packs',
    description: 'Build-your-own multi-packs and variety bundles with built-in savings.',
  },
];

function buildSeedProducts(barsCatId, packsCatId) {
  return [
    {
      flavourId: 0,
      name: 'Peanut Cocoa',
      slug: 'peanut-cocoa',
      description: 'Roasted peanuts folded with rich raw cocoa, whole oats, and sweet dates. Pressed cold for a dense, fudge-like bite.',
      price: 2.99,
      compareAtPrice: 3.49,
      categoryId: barsCatId,
      categoryName: 'Plant Protein Bars',
      color: '#b79474',
      ingredients: 'Peanuts, oats, dates, cocoa, pea protein, sea salt.',
      nutrition: { calories: 210, protein: '12 g', fat: '9 g', carbs: '22 g', fibre: '6 g', sugars: '8 g', salt: '0.2 g' },
      variants: [
        { label: 'Single Bar (50 g)', sku: 'STR-PC-01', priceDelta: 0, stock: 60 },
        { label: 'Box of 6 Bars', sku: 'STR-PC-06', priceDelta: 13.0, stock: 25 },
      ],
      stock: 85,
      status: 'active',
    },
    {
      flavourId: 1,
      name: 'Berry Oat',
      slug: 'berry-oat',
      description: 'Wild blueberries and tart raspberries pressed into chewy toasted oats and almond butter. Bright, crisp, and steady energy.',
      price: 2.99,
      compareAtPrice: 3.49,
      categoryId: barsCatId,
      categoryName: 'Plant Protein Bars',
      color: '#ab9ac4',
      ingredients: 'Oats, blueberries, raspberries, dates, pea protein, almonds.',
      nutrition: { calories: 210, protein: '12 g', fat: '9 g', carbs: '22 g', fibre: '6 g', sugars: '8 g', salt: '0.2 g' },
      variants: [
        { label: 'Single Bar (50 g)', sku: 'STR-BO-01', priceDelta: 0, stock: 75 },
        { label: 'Box of 6 Bars', sku: 'STR-BO-06', priceDelta: 13.0, stock: 30 },
      ],
      stock: 105,
      status: 'active',
    },
    {
      flavourId: 2,
      name: 'Salted Caramel',
      slug: 'salted-caramel',
      description: 'Creamy cashews, golden caramel dates, vanilla bean, and flaky sea salt. Sweet-salty fuel without refined sugar.',
      price: 2.99,
      compareAtPrice: 3.49,
      categoryId: barsCatId,
      categoryName: 'Plant Protein Bars',
      color: '#d1ad6c',
      ingredients: 'Dates, cashews, oats, pea protein, sea salt, vanilla.',
      nutrition: { calories: 210, protein: '12 g', fat: '9 g', carbs: '22 g', fibre: '6 g', sugars: '8 g', salt: '0.2 g' },
      variants: [
        { label: 'Single Bar (50 g)', sku: 'STR-SC-01', priceDelta: 0, stock: 50 },
        { label: 'Box of 6 Bars', sku: 'STR-SC-06', priceDelta: 13.0, stock: 20 },
      ],
      stock: 70,
      status: 'active',
    },
    {
      flavourId: 3,
      name: 'Mint Chip',
      slug: 'mint-chip',
      description: 'Cool garden peppermint oil paired with dark chocolate chunks and toasted almonds. Clean, refreshing post-session recovery.',
      price: 2.99,
      compareAtPrice: 3.49,
      categoryId: barsCatId,
      categoryName: 'Plant Protein Bars',
      color: '#94bdb4',
      ingredients: 'Oats, dark chocolate, almonds, pea protein, peppermint oil.',
      nutrition: { calories: 210, protein: '12 g', fat: '9 g', carbs: '22 g', fibre: '6 g', sugars: '8 g', salt: '0.2 g' },
      variants: [
        { label: 'Single Bar (50 g)', sku: 'STR-MC-01', priceDelta: 0, stock: 55 },
        { label: 'Box of 6 Bars', sku: 'STR-MC-06', priceDelta: 13.0, stock: 22 },
      ],
      stock: 77,
      status: 'active',
    },
    {
      flavourId: 4,
      name: 'Strawberry',
      slug: 'strawberry',
      description: 'Sun-ripened strawberries, creamy cashews, and a bright squeeze of lemon. Light, fruity, and cold-pressed fresh.',
      price: 2.99,
      compareAtPrice: 3.49,
      categoryId: barsCatId,
      categoryName: 'Plant Protein Bars',
      color: '#d396a7',
      ingredients: 'Oats, strawberries, dates, cashews, pea protein, lemon.',
      nutrition: { calories: 210, protein: '12 g', fat: '9 g', carbs: '22 g', fibre: '6 g', sugars: '8 g', salt: '0.2 g' },
      variants: [
        { label: 'Single Bar (50 g)', sku: 'STR-SB-01', priceDelta: 0, stock: 65 },
        { label: 'Box of 6 Bars', sku: 'STR-SB-06', priceDelta: 13.0, stock: 24 },
      ],
      stock: 89,
      status: 'active',
    },
    {
      flavourId: 1,
      name: 'Custom 3-Pack Bundle',
      slug: 'custom-3-pack',
      description: 'Pick any three Stride bars and save $1.49 automatically. Ideal for sampling across flavours.',
      price: 7.48,
      compareAtPrice: 8.97,
      categoryId: packsCatId,
      categoryName: 'Value Packs',
      color: '#94bdb4',
      ingredients: 'Any 3 whole-food Stride plant protein bars (3 × 50 g).',
      nutrition: { calories: 210, protein: '12 g', fat: '9 g', carbs: '22 g', fibre: '6 g', sugars: '8 g', salt: '0.2 g' },
      variants: [
        { label: '3-Pack Bundle (3 × 50 g)', sku: 'STR-3PK-01', priceDelta: 0, stock: 120 },
      ],
      stock: 120,
      status: 'active',
    },
  ];
}

export async function initDatabase() {
  const uri = process.env.MONGODB_URI?.trim() || 'mongodb://127.0.0.1:27017/stride_ecommerce';
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 2500 });
    mongoConnected = true;
    await seedMongoIfNeeded();
    console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
    return 'mongodb';
  } catch (err) {
    mongoConnected = false;
    loadFallback();
    await seedFallbackIfNeeded();
    console.warn(
      `[db] MongoDB not reachable at ${uri}. Using local server persistence fallback (.data/stride-store.json).`,
      err instanceof Error ? err.message : '',
    );
    return 'preview-fallback';
  }
}

export function isMongoConnected() {
  return mongoConnected;
}

async function seedMongoIfNeeded() {
  const catCount = await CategoryModel.countDocuments();
  let barsCat = await CategoryModel.findOne({ slug: 'plant-protein-bars' });
  let packsCat = await CategoryModel.findOne({ slug: 'value-packs' });

  if (catCount === 0 || !barsCat || !packsCat) {
    for (const c of SEED_CATEGORIES) {
      await CategoryModel.updateOne({ slug: c.slug }, { $setOnInsert: c }, { upsert: true });
    }
    barsCat = await CategoryModel.findOne({ slug: 'plant-protein-bars' });
    packsCat = await CategoryModel.findOne({ slug: 'value-packs' });
  }

  const prodCount = await ProductModel.countDocuments();
  if (prodCount === 0 && barsCat && packsCat) {
    const seeds = buildSeedProducts(String(barsCat._id), String(packsCat._id));
    await ProductModel.insertMany(seeds);
  }
}

async function seedFallbackIfNeeded() {
  if (fallbackState.categories.length === 0) {
    const now = new Date().toISOString();
    fallbackState.categories = SEED_CATEGORIES.map((c) => ({
      _id: newId(),
      ...c,
      createdAt: now,
    }));
  }
  if (fallbackState.products.length === 0) {
    const now = new Date().toISOString();
    const barsCat = fallbackState.categories.find((c) => c.slug === 'plant-protein-bars') || fallbackState.categories[0];
    const packsCat = fallbackState.categories.find((c) => c.slug === 'value-packs') || fallbackState.categories[0];
    fallbackState.products = buildSeedProducts(barsCat._id, packsCat._id).map((p) => ({
      _id: newId(),
      ...p,
      createdAt: now,
    }));
  }
  saveFallback();
}

// ==================== STORE OPERATIONS ====================

export const store = {
  // Users
  async findUserByEmail(email) {
    const clean = email.trim().toLowerCase();
    if (mongoConnected) {
      const doc = await UserModel.findOne({ email: clean });
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.users.find((u) => u.email === clean) || null;
  },

  async findUserById(id) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findById(id);
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.users.find((u) => u._id === id) || null;
  },

  async countAdmins() {
    if (mongoConnected) {
      return UserModel.countDocuments({ role: 'admin' });
    }
    return fallbackState.users.filter((u) => u.role === 'admin').length;
  },

  async countCustomers() {
    if (mongoConnected) {
      return UserModel.countDocuments({ role: 'customer' });
    }
    return fallbackState.users.filter((u) => u.role === 'customer').length;
  },

  async createUser(data) {
    if (mongoConnected) {
      const doc = await UserModel.create(data);
      return normalizeDoc(doc);
    }
    const user = { ...data, _id: newId(), createdAt: new Date().toISOString() };
    fallbackState.users.push(user);
    saveFallback();
    return user;
  },

  async updateUser(id, patch) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return doc ? normalizeDoc(doc) : null;
    }
    const idx = fallbackState.users.findIndex((u) => u._id === id);
    if (idx === -1) return null;
    fallbackState.users[idx] = { ...fallbackState.users[idx], ...patch };
    saveFallback();
    return fallbackState.users[idx];
  },

  // Addresses
  async listAddresses(userId) {
    if (mongoConnected) {
      const docs = await AddressModel.find({ userId }).sort({ isDefault: -1, createdAt: -1 });
      return docs.map((d) => normalizeDoc(d));
    }
    return fallbackState.addresses
      .filter((a) => a.userId === userId)
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));
  },

  async findAddressById(id) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await AddressModel.findById(id);
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.addresses.find((a) => a._id === id) || null;
  },

  async createAddress(data) {
    if (data.isDefault) {
      if (mongoConnected) {
        await AddressModel.updateMany({ userId: data.userId, type: data.type }, { $set: { isDefault: false } });
      } else {
        fallbackState.addresses.forEach((a) => {
          if (a.userId === data.userId && a.type === data.type) a.isDefault = false;
        });
      }
    }
    if (mongoConnected) {
      const doc = await AddressModel.create(data);
      return normalizeDoc(doc);
    }
    const addr = { ...data, _id: newId(), createdAt: new Date().toISOString() };
    fallbackState.addresses.unshift(addr);
    saveFallback();
    return addr;
  },

  async updateAddress(id, userId, patch) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await AddressModel.findOneAndUpdate({ _id: id, userId }, { $set: patch }, { new: true });
      return doc ? normalizeDoc(doc) : null;
    }
    const idx = fallbackState.addresses.findIndex((a) => a._id === id && a.userId === userId);
    if (idx === -1) return null;
    fallbackState.addresses[idx] = { ...fallbackState.addresses[idx], ...patch };
    saveFallback();
    return fallbackState.addresses[idx];
  },

  async deleteAddress(id, userId) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await AddressModel.deleteOne({ _id: id, userId });
      return res.deletedCount > 0;
    }
    const before = fallbackState.addresses.length;
    fallbackState.addresses = fallbackState.addresses.filter((a) => !(a._id === id && a.userId === userId));
    saveFallback();
    return fallbackState.addresses.length < before;
  },

  // Categories
  async listCategories() {
    if (mongoConnected) {
      const docs = await CategoryModel.find().sort({ createdAt: 1 });
      return docs.map((d) => normalizeDoc(d));
    }
    return [...fallbackState.categories];
  },

  async createCategory(data) {
    if (mongoConnected) {
      const doc = await CategoryModel.create(data);
      return normalizeDoc(doc);
    }
    const cat = { ...data, _id: newId(), createdAt: new Date().toISOString() };
    fallbackState.categories.push(cat);
    saveFallback();
    return cat;
  },

  async deleteCategory(id) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await CategoryModel.deleteOne({ _id: id });
      return res.deletedCount > 0;
    }
    const before = fallbackState.categories.length;
    fallbackState.categories = fallbackState.categories.filter((c) => c._id !== id);
    saveFallback();
    return fallbackState.categories.length < before;
  },

  // Products
  async listProducts(includeDrafts = false) {
    if (mongoConnected) {
      const filter = includeDrafts ? {} : { status: 'active' };
      const docs = await ProductModel.find(filter).sort({ flavourId: 1, createdAt: 1 });
      return docs.map((d) => normalizeDoc(d));
    }
    return fallbackState.products.filter((p) => includeDrafts || p.status === 'active');
  },

  async findProductById(id) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ProductModel.findById(id);
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.products.find((p) => p._id === id) || null;
  },

  async findProductByFlavourId(flavourId) {
    if (mongoConnected) {
      const doc = await ProductModel.findOne({ flavourId, slug: { $ne: 'custom-3-pack' } });
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.products.find((p) => p.flavourId === flavourId && p.slug !== 'custom-3-pack') || null;
  },

  async findProductBySlug(slug) {
    if (mongoConnected) {
      const doc = await ProductModel.findOne({ slug });
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.products.find((p) => p.slug === slug) || null;
  },

  async createProduct(data) {
    if (mongoConnected) {
      const doc = await ProductModel.create(data);
      return normalizeDoc(doc);
    }
    const prod = { ...data, _id: newId(), createdAt: new Date().toISOString() };
    fallbackState.products.push(prod);
    saveFallback();
    return prod;
  },

  async updateProduct(id, patch) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await ProductModel.findByIdAndUpdate(id, { $set: patch }, { new: true });
      return doc ? normalizeDoc(doc) : null;
    }
    const idx = fallbackState.products.findIndex((p) => p._id === id);
    if (idx === -1) return null;
    fallbackState.products[idx] = { ...fallbackState.products[idx], ...patch };
    saveFallback();
    return fallbackState.products[idx];
  },

  async deleteProduct(id) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      const res = await ProductModel.deleteOne({ _id: id });
      return res.deletedCount > 0;
    }
    const before = fallbackState.products.length;
    fallbackState.products = fallbackState.products.filter((p) => p._id !== id);
    saveFallback();
    return fallbackState.products.length < before;
  },

  async adjustProductStock(id, delta) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return false;
      if (delta < 0) {
        const res = await ProductModel.findOneAndUpdate(
          { _id: id, stock: { $gte: Math.abs(delta) } },
          { $inc: { stock: delta } },
          { new: true },
        );
        return Boolean(res);
      }
      const res = await ProductModel.findByIdAndUpdate(id, { $inc: { stock: delta } }, { new: true });
      return Boolean(res);
    }
    const prod = fallbackState.products.find((p) => p._id === id);
    if (!prod) return false;
    if (prod.stock + delta < 0) return false;
    prod.stock += delta;
    saveFallback();
    return true;
  },

  // Reviews
  async listReviews(productId) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(productId)) return [];
      const docs = await ReviewModel.find({ productId }).sort({ createdAt: -1 });
      return docs.map((d) => normalizeDoc(d));
    }
    return fallbackState.reviews.filter((r) => r.productId === productId);
  },

  async createReview(data) {
    if (mongoConnected) {
      const doc = await ReviewModel.create(data);
      return normalizeDoc(doc);
    }
    const rev = { ...data, _id: newId(), createdAt: new Date().toISOString() };
    fallbackState.reviews.unshift(rev);
    saveFallback();
    return rev;
  },

  // Cart
  async getCart(userId) {
    if (mongoConnected) {
      const doc = await CartModel.findOne({ userId });
      return doc ? normalizeDoc(doc).items : [];
    }
    return fallbackState.carts.find((c) => c.userId === userId)?.items || [];
  },

  async saveCart(userId, items) {
    if (mongoConnected) {
      const doc = await CartModel.findOneAndUpdate(
        { userId },
        { $set: { items } },
        { upsert: true, new: true },
      );
      return normalizeDoc(doc).items;
    }
    const existing = fallbackState.carts.find((c) => c.userId === userId);
    if (existing) {
      existing.items = items;
      existing.updatedAt = new Date().toISOString();
    } else {
      fallbackState.carts.push({
        _id: newId(),
        userId,
        items,
        updatedAt: new Date().toISOString(),
      });
    }
    saveFallback();
    return items;
  },

  // Wishlist
  async getWishlist(userId) {
    if (mongoConnected) {
      const doc = await WishlistModel.findOne({ userId });
      return doc ? normalizeDoc(doc).productIds : [];
    }
    return fallbackState.wishlists.find((w) => w.userId === userId)?.productIds || [];
  },

  async setWishlist(userId, productIds) {
    if (mongoConnected) {
      const doc = await WishlistModel.findOneAndUpdate(
        { userId },
        { $set: { productIds } },
        { upsert: true, new: true },
      );
      return normalizeDoc(doc).productIds;
    }
    const existing = fallbackState.wishlists.find((w) => w.userId === userId);
    if (existing) {
      existing.productIds = productIds;
      existing.updatedAt = new Date().toISOString();
    } else {
      fallbackState.wishlists.push({
        _id: newId(),
        userId,
        productIds,
        updatedAt: new Date().toISOString(),
      });
    }
    saveFallback();
    return productIds;
  },

  // Orders
  async createOrder(data) {
    const orderNumber = `STR-${crypto.randomInt(10000, 99999)}`;
    if (mongoConnected) {
      const doc = await OrderModel.create({ ...data, orderNumber });
      return normalizeDoc(doc);
    }
    const ord = {
      ...data,
      orderNumber,
      _id: newId(),
      createdAt: new Date().toISOString(),
    };
    fallbackState.orders.unshift(ord);
    saveFallback();
    return ord;
  },

  async listOrdersByUser(userId) {
    if (mongoConnected) {
      const docs = await OrderModel.find({ userId }).sort({ createdAt: -1 });
      return docs.map((d) => normalizeDoc(d));
    }
    return fallbackState.orders.filter((o) => o.userId === userId);
  },

  async listAllOrders() {
    if (mongoConnected) {
      const docs = await OrderModel.find().sort({ createdAt: -1 });
      return docs.map((d) => normalizeDoc(d));
    }
    return [...fallbackState.orders];
  },

  async findOrderById(id) {
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await OrderModel.findById(id);
      return doc ? normalizeDoc(doc) : null;
    }
    return fallbackState.orders.find((o) => o._id === id) || null;
  },

  async updateOrderStatus(id, status, note) {
    const entry = { status, note, updatedAt: new Date().toISOString() };
    if (mongoConnected) {
      if (!mongoose.isValidObjectId(id)) return null;
      const doc = await OrderModel.findByIdAndUpdate(
        id,
        {
          $set: { orderStatus: status },
          $push: { statusHistory: entry },
        },
        { new: true },
      );
      return doc ? normalizeDoc(doc) : null;
    }
    const ord = fallbackState.orders.find((o) => o._id === id);
    if (!ord) return null;
    ord.orderStatus = status;
    ord.statusHistory.push(entry);
    saveFallback();
    return ord;
  },
};
