# Stride — Full-Stack Plant Protein Bar Storefront & E-Commerce Platform

Stride combines an interactive Three.js 3D bar storefront (intro video & stamp, 3D flavour arc carousel, scroll-driven 180° flip & 20-piece ingredient storm, traveller bar transition, and custom 3-pack builder with fly-to-cart physics) with a full-stack Express + MongoDB e-commerce backend compatible with **MongoDB Compass**.

---

## Features

- **3D Storefront Preserved**: All four interactive Stride sections (`#flavors`, `#inside`, `#shop`, `#range`) and WebGL bar physics run seamlessly.
- **Customer Accounts & Role-Based Access**:
  - Customer registration, login, profile updates, and password management (bcrypt password hashing + JWT Bearer authentication).
  - Admin Portal protected by role verification, with first-run inline admin setup or optional `ADMIN_PASSCODE` environment variable.
- **Catalogue, Search, Filtering, Variants & Reviews**:
  - Browse all flavours & packs, search by name/ingredient, filter by category & stock, sort by price/newest, select variants, toggle wishlist items, and post customer reviews.
- **Saved Delivery & Billing Addresses + Mock Checkout**:
  - Manage saved delivery, billing, or dual-purpose addresses.
  - Checkout includes Delivery Address selection/entry, Billing Address (`Same as delivery address` toggle or independent billing address), server-authoritative pricing & stock validation, and clearly labelled **Mock Payment** simulation (`Mock Test Card`, `Mock Instant UPI`, `Mock Cash on Delivery`, plus approve/decline outcome testing).
- **Order Tracking & Admin Management**:
  - 4-step customer order progress tracker (`Placed` → `Confirmed` → `Shipped` → `Delivered`) and self-service cancellation with automatic stock restoration.
  - Admin Dashboard with revenue/order/stock KPIs, inventory & category CRUD, and live order status updates.

---

## Tech Stack

- **Frontend**: React 19, JavaScript (ESM + JSX), Vite 8, Three.js (`0.160.0`), Tailwind CSS v4
- **Backend**: Node.js 22, Express 4, Zod request validation, bcryptjs, jsonwebtoken
- **Database**: MongoDB + Mongoose ODM (viewable directly in **MongoDB Compass**)

---

## Local Setup with MongoDB Compass

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Start MongoDB locally & connect MongoDB Compass**:
   - Ensure MongoDB Community Server is running on `mongodb://127.0.0.1:27017`.
   - Open **MongoDB Compass** and connect to:
     ```
     mongodb://127.0.0.1:27017/stride_ecommerce
     ```

3. **Configure environment variables**:
   Create a `.env` file in the project root (see `.env.example`):
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/stride_ecommerce
   JWT_SECRET=replace_with_a_long_random_secret
   # Optional: leave blank to claim the first-run admin account via the Admin modal
   ADMIN_PASSCODE=
   ```

4. **Run the full-stack server**:
   ```bash
   npm run dev
   ```
   The Express server + Vite frontend run on `http://localhost:3000`. Seeded categories and products (`stride_ecommerce` collections: `users`, `addresses`, `categories`, `products`, `carts`, `wishlists`, `orders`, `reviews`) are automatically created on startup and immediately inspectable in MongoDB Compass.

5. **Production build & start**:
   ```bash
   npm run build
   npm start
   ```

---

## Database Schema Overview (`stride_ecommerce`)

- **users**: `_id`, `name`, `email`, `passwordHash`, `role` (`customer` | `admin`), `phone`, `createdAt`
- **addresses**: `_id`, `userId`, `type` (`delivery` | `billing` | `both`), `label`, `fullName`, `phone`, `line1`, `line2`, `city`, `state`, `postalCode`, `country`, `isDefault`, `createdAt`
- **categories**: `_id`, `name`, `slug`, `description`, `createdAt`
- **products**: `_id`, `flavourId`, `name`, `slug`, `description`, `price`, `compareAtPrice`, `categoryId`, `categoryName`, `color`, `ingredients`, `nutrition`, `variants[]`, `stock`, `status`, `createdAt`
- **carts**: `_id`, `userId`, `items[]`, `updatedAt`
- **wishlists**: `_id`, `userId`, `productIds[]`, `updatedAt`
- **orders**: `_id`, `orderNumber`, `userId`, `customerName`, `customerEmail`, `deliveryAddressSnapshot`, `billingAddressSnapshot`, `sameAsDelivery`, `itemsSnapshot[]`, `subtotal`, `shippingFee`, `tax`, `total`, `paymentMethod`, `paymentStatus`, `paymentRef`, `orderStatus`, `statusHistory[]`, `createdAt`
- **reviews**: `_id`, `userId`, `userName`, `productId`, `rating`, `comment`, `createdAt`

---

## Key API Endpoints

- `GET /api/health` — Server and database connection status (`mongodb` or `preview-fallback`)
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/me`
- `GET /api/auth/admin/status`, `POST /api/auth/admin/bootstrap`, `POST /api/auth/admin/login`
- `GET/POST/DELETE /api/categories`
- `GET/POST/PUT/DELETE /api/products`, `GET /api/products/:id`, `POST /api/products/:id/reviews`
- `GET/POST/PUT/DELETE /api/addresses`
- `GET/PUT/DELETE /api/cart`, `GET /api/wishlist`, `POST /api/wishlist/toggle`
- `POST /api/orders/checkout`, `GET /api/orders/my`, `GET /api/orders/:id`, `PATCH /api/orders/:id/cancel`
- `GET /api/admin/overview`, `GET /api/admin/orders`, `PATCH /api/admin/orders/:id/status`

---

## First-Run Admin Walkthrough

1. Click **Admin Dashboard** (in the Shop section bar) or switch to the **Admin** tab inside **Sign In**.
2. If `ADMIN_PASSCODE` is unset and no admin exists yet, complete the **Claim Admin Account** form once to create your admin credentials in MongoDB.
3. Subsequent logins use your email and password (or `ADMIN_PASSCODE` if configured via environment variables).
