import mongoose, { Schema } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['customer', 'admin'], default: 'customer' },
    phone: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const addressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['delivery', 'billing', 'both'], default: 'both' },
    label: { type: String, default: 'Home' },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true, default: 'United States' },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const categorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const productSchema = new Schema(
  {
    flavourId: { type: Number, default: null },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    categoryName: { type: String, required: true },
    color: { type: String, default: '#ab9ac4' },
    ingredients: { type: String, default: '' },
    nutrition: {
      calories: { type: Number, default: 210 },
      protein: { type: String, default: '12 g' },
      fat: { type: String, default: '9 g' },
      carbs: { type: String, default: '22 g' },
      fibre: { type: String, default: '6 g' },
      sugars: { type: String, default: '8 g' },
      salt: { type: String, default: '0.2 g' },
    },
    variants: [
      {
        label: { type: String, required: true },
        sku: { type: String, required: true },
        priceDelta: { type: Number, default: 0 },
        stock: { type: Number, default: 25 },
      },
    ],
    stock: { type: Number, required: true, min: 0, default: 50 },
    status: { type: String, enum: ['active', 'draft'], default: 'active' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const cartSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: [
      {
        itemId: { type: String, required: true },
        productId: { type: String, required: true },
        flavourId: { type: Number, default: null },
        kind: { type: String, enum: ['single', 'pack'], default: 'single' },
        name: { type: String, required: true },
        sub: { type: String, default: '' },
        variantLabel: { type: String, default: 'Single Bar (50 g)' },
        packFlavours: [{ type: Number }],
        price: { type: Number, required: true },
        color: { type: String, default: '#ab9ac4' },
        qty: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: true },
);

const wishlistSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    productIds: [{ type: String }],
  },
  { timestamps: true },
);

const orderAddressSub = new Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    line1: { type: String, required: true },
    line2: { type: String, default: '' },
    city: { type: String, required: true },
    state: { type: String, required: true },
    postalCode: { type: String, required: true },
    country: { type: String, required: true },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    deliveryAddressSnapshot: { type: orderAddressSub, required: true },
    billingAddressSnapshot: { type: orderAddressSub, required: true },
    sameAsDelivery: { type: Boolean, default: true },
    itemsSnapshot: [
      {
        productId: { type: String, required: true },
        flavourId: { type: Number, default: null },
        kind: { type: String, enum: ['single', 'pack'], default: 'single' },
        name: { type: String, required: true },
        sub: { type: String, default: '' },
        variantLabel: { type: String, default: 'Single Bar (50 g)' },
        packFlavours: [{ type: Number }],
        unitPrice: { type: Number, required: true },
        color: { type: String, default: '#ab9ac4' },
        qty: { type: Number, required: true },
        lineTotal: { type: Number, required: true },
      },
    ],
    subtotal: { type: Number, required: true },
    shippingFee: { type: Number, required: true },
    tax: { type: Number, required: true },
    total: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['mock_card', 'mock_upi', 'mock_cod'], required: true },
    paymentStatus: { type: String, enum: ['paid', 'pending', 'failed'], required: true },
    paymentRef: { type: String, required: true },
    orderStatus: {
      type: String,
      enum: ['Placed', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'],
      default: 'Placed',
    },
    statusHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: '' },
        updatedAt: { type: String, required: true },
      },
    ],
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

const reviewSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    productId: { type: Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);
export const AddressModel = mongoose.models.Address || mongoose.model('Address', addressSchema);
export const CategoryModel = mongoose.models.Category || mongoose.model('Category', categorySchema);
export const ProductModel = mongoose.models.Product || mongoose.model('Product', productSchema);
export const CartModel = mongoose.models.Cart || mongoose.model('Cart', cartSchema);
export const WishlistModel = mongoose.models.Wishlist || mongoose.model('Wishlist', wishlistSchema);
export const OrderModel = mongoose.models.Order || mongoose.model('Order', orderSchema);
export const ReviewModel = mongoose.models.Review || mongoose.model('Review', reviewSchema);
