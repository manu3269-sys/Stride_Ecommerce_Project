import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import express from 'express';
import { z } from 'zod';
import { isMongoConnected, store } from '../config/store.js';
import {
  parseBody,
  requireAdmin,
  requireAuth,
  signToken,
  timingSafeEqualSecret,
} from '../middleware/auth.js';

export const apiRouter = express.Router();

const safeUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  phone: u.phone,
  createdAt: u.createdAt,
});

// ==================== HEALTH ====================
apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    database: isMongoConnected() ? 'mongodb' : 'preview-fallback',
  });
});

// ==================== AUTH ====================
const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(6).max(128),
  phone: z.string().trim().max(30).optional().default(''),
});

apiRouter.post('/auth/register', async (req, res) => {
  const parsed = parseBody(registerSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const existing = await store.findUserByEmail(parsed.data.email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const user = await store.createUser({
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    passwordHash,
    role: 'customer',
    phone: parsed.data.phone,
  });

  const token = signToken({ sub: user._id, role: user.role, email: user.email });
  res.status(201).json({ token, user: safeUser(user) });
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

apiRouter.post('/auth/login', async (req, res) => {
  const parsed = parseBody(loginSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const user = await store.findUserByEmail(parsed.data.email);
  if (!user) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signToken({ sub: user._id, role: user.role, email: user.email });
  res.json({ token, user: safeUser(user) });
});

// Admin status / first-run bootstrap / login
apiRouter.get('/auth/admin/status', async (_req, res) => {
  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const adminCount = await store.countAdmins();
  res.json({
    configured: envConfigured || adminCount > 0,
    envPasscodeMode: envConfigured,
  });
});

const adminBootstrapSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
});

apiRouter.post('/auth/admin/bootstrap', async (req, res) => {
  if (process.env.ADMIN_PASSCODE?.trim()) {
    res.status(403).json({ error: 'Admin passcode is configured via environment variables.' });
    return;
  }
  const existingAdmins = await store.countAdmins();
  if (existingAdmins > 0) {
    res.status(409).json({ error: 'Admin account has already been claimed.' });
    return;
  }

  const parsed = parseBody(adminBootstrapSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const emailTaken = await store.findUserByEmail(parsed.data.email);
  if (emailTaken) {
    res.status(409).json({ error: 'Email already registered. Use a dedicated admin email.' });
    return;
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const adminUser = await store.createUser({
    name: parsed.data.name,
    email: parsed.data.email.toLowerCase(),
    passwordHash,
    role: 'admin',
    phone: '',
  });

  const token = signToken({ sub: adminUser._id, role: 'admin', email: adminUser.email });
  res.status(201).json({ token, user: safeUser(adminUser) });
});

const adminLoginSchema = z.object({
  email: z.string().trim().email().max(120).optional().default('admin@stride.local'),
  password: z.string().min(1).max(128),
});

apiRouter.post('/auth/admin/login', async (req, res) => {
  const parsed = parseBody(adminLoginSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    if (!timingSafeEqualSecret(parsed.data.password, envPasscode)) {
      res.status(401).json({ error: 'Invalid admin credentials.' });
      return;
    }
    let admin = await store.findUserByEmail('admin@stride.local');
    if (!admin) {
      const dummyHash = await bcrypt.hash(envPasscode, 10);
      admin = await store.createUser({
        name: 'Stride Admin',
        email: 'admin@stride.local',
        passwordHash: dummyHash,
        role: 'admin',
        phone: '',
      });
    }
    const token = signToken({ sub: admin._id, role: 'admin', email: admin.email });
    res.json({ token, user: safeUser(admin) });
    return;
  }

  const user = await store.findUserByEmail(parsed.data.email);
  if (!user || user.role !== 'admin') {
    res.status(401).json({ error: 'Invalid admin credentials.' });
    return;
  }

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: 'Invalid admin credentials.' });
    return;
  }

  const token = signToken({ sub: user._id, role: 'admin', email: user.email });
  res.json({ token, user: safeUser(user) });
});

apiRouter.get('/auth/me', requireAuth, async (req, res) => {
  const user = await store.findUserById(req.authUser.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: safeUser(user) });
});

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

apiRouter.put('/auth/me', requireAuth, async (req, res) => {
  const parsed = parseBody(updateProfileSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const user = await store.findUserById(req.authUser.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const patch = {};
  if (parsed.data.name !== undefined) patch.name = parsed.data.name;
  if (parsed.data.phone !== undefined) patch.phone = parsed.data.phone;

  if (parsed.data.newPassword) {
    if (!parsed.data.currentPassword) {
      res.status(400).json({ error: 'Current password is required to set a new password.' });
      return;
    }
    const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
    if (!ok) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    patch.passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  }

  const updated = await store.updateUser(user._id, patch);
  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: safeUser(updated) });
});

// ==================== CATEGORIES ====================
apiRouter.get('/categories', async (_req, res) => {
  const categories = await store.listCategories();
  res.json({ categories });
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).optional().default(''),
});

apiRouter.post('/categories', requireAuth, requireAdmin, async (req, res) => {
  const parsed = parseBody(categorySchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const slug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  try {
    const category = await store.createCategory({
      name: parsed.data.name,
      slug,
      description: parsed.data.description,
    });
    res.status(201).json({ category });
  } catch {
    res.status(409).json({ error: 'Category with that name already exists.' });
  }
});

apiRouter.delete('/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  const deleted = await store.deleteCategory(req.params.id);
  if (!deleted) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  res.json({ ok: true });
});

// ==================== PRODUCTS & REVIEWS ====================
apiRouter.get('/products', async (req, res) => {
  const includeDrafts = req.query.includeDrafts === 'true';
  let products = await store.listProducts(includeDrafts);

  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const inStock = req.query.inStock === 'true';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : '';

  if (search) {
    products = products.filter(
      (p) =>
        p.name.toLowerCase().includes(search) ||
        p.description.toLowerCase().includes(search) ||
        p.ingredients.toLowerCase().includes(search),
    );
  }
  if (category && category !== 'all') {
    products = products.filter((p) => p.categoryId === category || p.categoryName.toLowerCase() === category.toLowerCase());
  }
  if (inStock) {
    products = products.filter((p) => p.stock > 0);
  }
  if (sort === 'price_asc') {
    products = [...products].sort((a, b) => a.price - b.price);
  } else if (sort === 'price_desc') {
    products = [...products].sort((a, b) => b.price - a.price);
  } else if (sort === 'newest') {
    products = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  res.json({ products });
});

apiRouter.get('/products/:id', async (req, res) => {
  const product = await store.findProductById(req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const reviews = await store.listReviews(product._id);
  res.json({ product, reviews });
});

const productBodySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(5).max(1000),
  price: z.number().min(0.5).max(9999),
  compareAtPrice: z.number().min(0).max(9999).optional(),
  categoryId: z.string().trim().min(1),
  color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#ab9ac4'),
  ingredients: z.string().trim().max(400).optional().default(''),
  flavourId: z.number().int().min(0).max(4).nullable().optional().default(1),
  stock: z.number().int().min(0).max(100000),
  status: z.enum(['active', 'draft']).optional().default('active'),
  variants: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(60),
        sku: z.string().trim().min(1).max(40),
        priceDelta: z.number().min(0).max(9999),
        stock: z.number().int().min(0).max(100000),
      }),
    )
    .optional(),
});

apiRouter.post('/products', requireAuth, requireAdmin, async (req, res) => {
  const parsed = parseBody(productBodySchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const categories = await store.listCategories();
  const cat = categories.find((c) => c._id === parsed.data.categoryId);
  if (!cat) {
    res.status(400).json({ error: 'Invalid category.' });
    return;
  }

  const baseSlug = parsed.data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  const slug = `${baseSlug}-${crypto.randomInt(100, 999)}`;

  const product = await store.createProduct({
    flavourId: parsed.data.flavourId ?? 1,
    name: parsed.data.name,
    slug,
    description: parsed.data.description,
    price: parsed.data.price,
    compareAtPrice: parsed.data.compareAtPrice,
    categoryId: cat._id,
    categoryName: cat.name,
    color: parsed.data.color,
    ingredients: parsed.data.ingredients,
    nutrition: {
      calories: 210,
      protein: '12 g',
      fat: '9 g',
      carbs: '22 g',
      fibre: '6 g',
      sugars: '8 g',
      salt: '0.2 g',
    },
    variants:
      parsed.data.variants && parsed.data.variants.length > 0
        ? parsed.data.variants
        : [{ label: 'Single Bar (50 g)', sku: `STR-${crypto.randomInt(1000, 9999)}`, priceDelta: 0, stock: parsed.data.stock }],
    stock: parsed.data.stock,
    status: parsed.data.status,
  });

  res.status(201).json({ product });
});

apiRouter.put('/products/:id', requireAuth, requireAdmin, async (req, res) => {
  const parsed = parseBody(productBodySchema.partial(), req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }

  const patch = { ...parsed.data };
  if (parsed.data.categoryId) {
    const categories = await store.listCategories();
    const cat = categories.find((c) => c._id === parsed.data.categoryId);
    if (!cat) {
      res.status(400).json({ error: 'Invalid category.' });
      return;
    }
    patch.categoryName = cat.name;
  }

  const updated = await store.updateProduct(req.params.id, patch);
  if (!updated) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json({ product: updated });
});

apiRouter.delete('/products/:id', requireAuth, requireAdmin, async (req, res) => {
  const ok = await store.deleteProduct(req.params.id);
  if (!ok) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json({ ok: true });
});

const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().min(3).max(500),
});

apiRouter.post('/products/:id/reviews', requireAuth, async (req, res) => {
  const parsed = parseBody(reviewSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const product = await store.findProductById(req.params.id);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const review = await store.createReview({
    userId: req.authUser.id,
    userName: req.authUser.name,
    productId: product._id,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  });
  res.status(201).json({ review });
});

// ==================== ADDRESSES (DELIVERY & BILLING) ====================
const addressSchema = z.object({
  type: z.enum(['delivery', 'billing', 'both']).default('both'),
  label: z.string().trim().min(1).max(40).default('Home'),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(30),
  line1: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80).default('United States'),
  isDefault: z.boolean().optional().default(false),
});

apiRouter.get('/addresses', requireAuth, async (req, res) => {
  const addresses = await store.listAddresses(req.authUser.id);
  res.json({ addresses });
});

apiRouter.post('/addresses', requireAuth, async (req, res) => {
  const parsed = parseBody(addressSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const address = await store.createAddress({
    ...parsed.data,
    userId: req.authUser.id,
  });
  res.status(201).json({ address });
});

apiRouter.put('/addresses/:id', requireAuth, async (req, res) => {
  const parsed = parseBody(addressSchema.partial(), req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const updated = await store.updateAddress(req.params.id, req.authUser.id, parsed.data);
  if (!updated) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  res.json({ address: updated });
});

apiRouter.delete('/addresses/:id', requireAuth, async (req, res) => {
  const ok = await store.deleteAddress(req.params.id, req.authUser.id);
  if (!ok) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  res.json({ ok: true });
});

// ==================== CART & WISHLIST ====================
const cartItemSchema = z.object({
  itemId: z.string().trim().min(1).max(80),
  productId: z.string().trim().min(1).max(80),
  flavourId: z.number().int().min(0).max(4).nullable().optional().default(null),
  kind: z.enum(['single', 'pack']).default('single'),
  name: z.string().trim().min(1).max(120),
  sub: z.string().trim().max(240).optional().default(''),
  variantLabel: z.string().trim().max(80).optional().default('Single Bar (50 g)'),
  packFlavours: z.array(z.number().int().min(0).max(4)).max(3).optional(),
  price: z.number().min(0).max(9999),
  color: z.string().trim().max(20).optional().default('#ab9ac4'),
  qty: z.number().int().min(1).max(99),
});

apiRouter.get('/cart', requireAuth, async (req, res) => {
  const items = await store.getCart(req.authUser.id);
  res.json({ items });
});

apiRouter.put('/cart', requireAuth, async (req, res) => {
  const parsed = parseBody(z.object({ items: z.array(cartItemSchema).max(50) }), req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const items = await store.saveCart(req.authUser.id, parsed.data.items);
  res.json({ items });
});

apiRouter.delete('/cart', requireAuth, async (req, res) => {
  await store.saveCart(req.authUser.id, []);
  res.json({ items: [] });
});

apiRouter.get('/wishlist', requireAuth, async (req, res) => {
  const productIds = await store.getWishlist(req.authUser.id);
  res.json({ productIds });
});

apiRouter.post('/wishlist/toggle', requireAuth, async (req, res) => {
  const parsed = parseBody(z.object({ productId: z.string().trim().min(1).max(80) }), req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const current = await store.getWishlist(req.authUser.id);
  const exists = current.includes(parsed.data.productId);
  const next = exists
    ? current.filter((id) => id !== parsed.data.productId)
    : [...current, parsed.data.productId];
  await store.setWishlist(req.authUser.id, next);
  res.json({ productIds: next, added: !exists });
});

// ==================== CHECKOUT & ORDERS ====================
const addressInputSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(6).max(30),
  line1: z.string().trim().min(3).max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(3).max(20),
  country: z.string().trim().min(2).max(80).default('United States'),
});

const checkoutSchema = z.object({
  items: z.array(cartItemSchema).min(1).max(50),
  deliveryAddressId: z.string().trim().optional(),
  deliveryAddress: addressInputSchema.optional(),
  saveDeliveryAddress: z.boolean().optional().default(true),
  sameAsDelivery: z.boolean().default(true),
  billingAddressId: z.string().trim().optional(),
  billingAddress: addressInputSchema.optional(),
  saveBillingAddress: z.boolean().optional().default(true),
  paymentMethod: z.enum(['mock_card', 'mock_upi', 'mock_cod']),
  simulateResult: z.enum(['success', 'fail']).optional().default('success'),
});

apiRouter.post('/orders/checkout', requireAuth, async (req, res) => {
  const parsed = parseBody(checkoutSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const data = parsed.data;
  const userId = req.authUser.id;

  // 1. Resolve delivery address
  let deliverySnap = null;
  if (data.deliveryAddressId) {
    const saved = await store.findAddressById(data.deliveryAddressId);
    if (!saved || saved.userId !== userId) {
      res.status(400).json({ error: 'Selected delivery address not found.' });
      return;
    }
    deliverySnap = {
      fullName: saved.fullName,
      phone: saved.phone,
      line1: saved.line1,
      line2: saved.line2,
      city: saved.city,
      state: saved.state,
      postalCode: saved.postalCode,
      country: saved.country,
    };
  } else if (data.deliveryAddress) {
    deliverySnap = data.deliveryAddress;
    if (data.saveDeliveryAddress) {
      await store.createAddress({
        userId,
        type: data.sameAsDelivery ? 'both' : 'delivery',
        label: 'Delivery',
        ...data.deliveryAddress,
        isDefault: false,
      });
    }
  }

  if (!deliverySnap) {
    res.status(400).json({ error: 'Delivery address is required.' });
    return;
  }

  // 2. Resolve billing address
  let billingSnap = null;
  if (data.sameAsDelivery) {
    billingSnap = { ...deliverySnap };
  } else if (data.billingAddressId) {
    const saved = await store.findAddressById(data.billingAddressId);
    if (!saved || saved.userId !== userId) {
      res.status(400).json({ error: 'Selected billing address not found.' });
      return;
    }
    billingSnap = {
      fullName: saved.fullName,
      phone: saved.phone,
      line1: saved.line1,
      line2: saved.line2,
      city: saved.city,
      state: saved.state,
      postalCode: saved.postalCode,
      country: saved.country,
    };
  } else if (data.billingAddress) {
    billingSnap = data.billingAddress;
    if (data.saveBillingAddress) {
      await store.createAddress({
        userId,
        type: 'billing',
        label: 'Billing',
        ...data.billingAddress,
        isDefault: false,
      });
    }
  }

  if (!billingSnap) {
    res.status(400).json({ error: 'Billing address is required when different from delivery address.' });
    return;
  }

  // 3. Validate products, compute server-authoritative pricing & check stock
  const itemsSnapshot = [];
  const stockDeductions = [];

  for (const rawItem of data.items) {
    let product = await store.findProductById(rawItem.productId);
    if (!product && rawItem.kind === 'pack') {
      product = await store.findProductBySlug('custom-3-pack');
    }
    if (!product && rawItem.flavourId !== null && rawItem.flavourId !== undefined) {
      product = await store.findProductByFlavourId(rawItem.flavourId);
    }

    if (!product || product.status !== 'active') {
      res.status(400).json({ error: `Product "${rawItem.name}" is unavailable.` });
      return;
    }

    const matchedVariant = product.variants.find((v) => v.label === rawItem.variantLabel);
    const unitPrice = Number((product.price + (matchedVariant ? matchedVariant.priceDelta : 0)).toFixed(2));

    if (product.stock < rawItem.qty) {
      res.status(400).json({ error: `Insufficient stock for "${product.name}". Only ${product.stock} left.` });
      return;
    }

    itemsSnapshot.push({
      productId: product._id,
      flavourId: rawItem.flavourId ?? product.flavourId,
      kind: rawItem.kind,
      name: rawItem.kind === 'pack' ? 'Custom 3-Pack Bundle' : product.name,
      sub: rawItem.sub || rawItem.variantLabel,
      variantLabel: rawItem.variantLabel,
      packFlavours: rawItem.packFlavours,
      unitPrice,
      color: rawItem.color || product.color,
      qty: rawItem.qty,
      lineTotal: Number((unitPrice * rawItem.qty).toFixed(2)),
    });
    stockDeductions.push({ productId: product._id, qty: rawItem.qty });
  }

  // 4. Mock payment simulation
  if (data.simulateResult === 'fail') {
    res.status(402).json({
      error: 'Mock payment declined (simulated). Switch simulation mode to Success or choose another payment method.',
      paymentStatus: 'failed',
    });
    return;
  }

  // 5. Deduct stock safely
  const deducted = [];
  for (const d of stockDeductions) {
    const ok = await store.adjustProductStock(d.productId, -d.qty);
    if (!ok) {
      for (const prev of deducted) {
        await store.adjustProductStock(prev.productId, prev.qty);
      }
      res.status(400).json({ error: 'Stock changed during checkout. Please review your cart and try again.' });
      return;
    }
    deducted.push(d);
  }

  const subtotal = Number(itemsSnapshot.reduce((acc, it) => acc + it.lineTotal, 0).toFixed(2));
  const shippingFee = subtotal >= 25 ? 0 : 3.99;
  const tax = Number((subtotal * 0.08).toFixed(2));
  const total = Number((subtotal + shippingFee + tax).toFixed(2));

  const paymentRef = `MOCK-${data.paymentMethod.replace('mock_', '').toUpperCase()}-${crypto.randomInt(100000, 999999)}`;
  const paymentStatus = data.paymentMethod === 'mock_cod' ? 'pending' : 'paid';

  const order = await store.createOrder({
    userId,
    customerName: req.authUser.name,
    customerEmail: req.authUser.email,
    deliveryAddressSnapshot: deliverySnap,
    billingAddressSnapshot: billingSnap,
    sameAsDelivery: data.sameAsDelivery,
    itemsSnapshot,
    subtotal,
    shippingFee,
    tax,
    total,
    paymentMethod: data.paymentMethod,
    paymentStatus,
    paymentRef,
    orderStatus: 'Placed',
    statusHistory: [
      {
        status: 'Placed',
        note: `Order placed via ${data.paymentMethod.replace('mock_', 'Mock ').toUpperCase()}.`,
        updatedAt: new Date().toISOString(),
      },
    ],
  });

  await store.saveCart(userId, []);

  res.status(201).json({ order });
});

apiRouter.get('/orders/my', requireAuth, async (req, res) => {
  const orders = await store.listOrdersByUser(req.authUser.id);
  res.json({ orders });
});

apiRouter.get('/orders/:id', requireAuth, async (req, res) => {
  const order = await store.findOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.userId !== req.authUser.id && req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized to view this order.' });
    return;
  }
  res.json({ order });
});

apiRouter.patch('/orders/:id/cancel', requireAuth, async (req, res) => {
  const order = await store.findOrderById(req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.userId !== req.authUser.id && req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Not authorized to cancel this order.' });
    return;
  }
  if (order.orderStatus !== 'Placed' && order.orderStatus !== 'Confirmed') {
    res.status(400).json({ error: `Orders in "${order.orderStatus}" status cannot be cancelled.` });
    return;
  }

  for (const item of order.itemsSnapshot) {
    await store.adjustProductStock(item.productId, item.qty);
  }
  const updated = await store.updateOrderStatus(order._id, 'Cancelled', 'Cancelled by customer.');
  res.json({ order: updated });
});

// ==================== ADMIN ROUTES ====================
apiRouter.get('/admin/overview', requireAuth, requireAdmin, async (_req, res) => {
  const [products, orders, customerCount, categories] = await Promise.all([
    store.listProducts(true),
    store.listAllOrders(),
    store.countCustomers(),
    store.listCategories(),
  ]);

  const activeOrders = orders.filter((o) => o.orderStatus !== 'Cancelled');
  const totalRevenue = Number(activeOrders.reduce((sum, o) => sum + o.total, 0).toFixed(2));
  const lowStock = products.filter((p) => p.stock <= 15);
  const byStatus = {
    Placed: 0,
    Confirmed: 0,
    Shipped: 0,
    Delivered: 0,
    Cancelled: 0,
  };
  for (const o of orders) {
    byStatus[o.orderStatus] = (byStatus[o.orderStatus] || 0) + 1;
  }

  res.json({
    metrics: {
      totalRevenue,
      totalOrders: orders.length,
      totalProducts: products.length,
      totalCategories: categories.length,
      customerCount,
      lowStockCount: lowStock.length,
    },
    byStatus,
    lowStock,
    recentOrders: orders.slice(0, 6),
  });
});

apiRouter.get('/admin/orders', requireAuth, requireAdmin, async (req, res) => {
  let orders = await store.listAllOrders();
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  if (status && status !== 'all') {
    orders = orders.filter((o) => o.orderStatus === status);
  }
  res.json({ orders });
});

const statusUpdateSchema = z.object({
  status: z.enum(['Placed', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled']),
  note: z.string().trim().max(200).optional().default(''),
});

apiRouter.patch('/admin/orders/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const parsed = parseBody(statusUpdateSchema, req.body);
  if (!parsed.ok) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const existing = await store.findOrderById(req.params.id);
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (parsed.data.status === 'Cancelled' && existing.orderStatus !== 'Cancelled') {
    for (const item of existing.itemsSnapshot) {
      await store.adjustProductStock(item.productId, item.qty);
    }
  }

  const note = parsed.data.note || `Status updated to ${parsed.data.status} by admin.`;
  const updated = await store.updateOrderStatus(req.params.id, parsed.data.status, note);
  res.json({ order: updated });
});
