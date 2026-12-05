import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const ALL_STATUSES = ['Placed', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];

export function AdminModal({ open, user, onClose, onCatalogueChanged }) {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('all');
  const [prodSearch, setProdSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Product form (create or edit)
  const [editingId, setEditingId] = useState(null);
  const [pName, setPName] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pPrice, setPPrice] = useState('2.99');
  const [pStock, setPStock] = useState('60');
  const [pCategoryId, setPCategoryId] = useState('');
  const [pColor, setPColor] = useState('#ab9ac4');
  const [pIngredients, setPIngredients] = useState('');
  const [pStatus, setPStatus] = useState('active');

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    setError('');
    try {
      const [ov, pr, ca, ords] = await Promise.all([
        api.adminOverview(),
        api.listProducts({ includeDrafts: true }),
        api.listCategories(),
        api.adminOrders(orderFilter),
      ]);
      setOverview(ov);
      setProducts(pr.products);
      setCategories(ca.categories);
      setOrders(ords.orders);
      if (!pCategoryId && ca.categories.length > 0) {
        setPCategoryId(ca.categories[0]._id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [orderFilter, pCategoryId, user]);

  useEffect(() => {
    if (open && user?.role === 'admin') {
      loadAll();
    }
  }, [open, user, loadAll]);

  if (!open || !user || user.role !== 'admin') return null;

  const resetProductForm = () => {
    setEditingId(null);
    setPName('');
    setPDesc('');
    setPPrice('2.99');
    setPStock('60');
    setPColor('#ab9ac4');
    setPIngredients('');
    setPStatus('active');
    if (categories.length > 0) setPCategoryId(categories[0]._id);
  };

  const startEditProduct = (p) => {
    setEditingId(p._id);
    setPName(p.name);
    setPDesc(p.description);
    setPPrice(String(p.price));
    setPStock(String(p.stock));
    setPCategoryId(p.categoryId);
    setPColor(p.color || '#ab9ac4');
    setPIngredients(p.ingredients || '');
    setPStatus(p.status);
    setNotice('');
    setError('');
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const price = Number(pPrice);
    const stock = Number(pStock);
    if (!Number.isFinite(price) || price < 0.5) {
      setError('Price must be at least $0.50.');
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setError('Stock must be a non-negative whole number.');
      return;
    }
    try {
      if (editingId) {
        await api.updateProduct(editingId, {
          name: pName,
          description: pDesc,
          price,
          stock,
          categoryId: pCategoryId,
          color: pColor,
          ingredients: pIngredients,
          status: pStatus,
        });
        setNotice(`Updated "${pName}".`);
      } else {
        await api.createProduct({
          name: pName,
          description: pDesc,
          price,
          stock,
          categoryId: pCategoryId,
          color: pColor,
          ingredients: pIngredients,
          status: pStatus,
        });
        setNotice(`Created "${pName}".`);
      }
      resetProductForm();
      await loadAll();
      onCatalogueChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save product.');
    }
  };

  const handleDeleteProduct = async (p) => {
    if (!window.confirm(`Delete "${p.name}" from the catalogue?`)) return;
    setError('');
    setNotice('');
    try {
      await api.deleteProduct(p._id);
      setNotice(`Removed "${p.name}".`);
      await loadAll();
      onCatalogueChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await api.createCategory({ name: catName, description: catDesc });
      setCatName('');
      setCatDesc('');
      setNotice('Category created.');
      await loadAll();
      onCatalogueChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create category.');
    }
  };

  const handleDeleteCategory = async (c) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    setError('');
    setNotice('');
    try {
      await api.deleteCategory(c._id);
      setNotice(`Deleted category "${c.name}".`);
      await loadAll();
      onCatalogueChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    setError('');
    setNotice('');
    try {
      const res = await api.adminUpdateOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.order : o)));
      setNotice(`Updated order ${res.order.orderNumber} to ${nextStatus}.`);
      const ov = await api.adminOverview();
      setOverview(ov);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status.');
    }
  };

  const filteredProducts = products.filter((p) => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.categoryName.toLowerCase().includes(q);
  });

  return (
    <div className="s-modal-backdrop" onClick={onClose}>
      <div
        className="s-modal s-modal-lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Admin management dashboard"
      >
        <div className="s-modal-head">
          <div>
            <p className="mono s-kicker">Store Admin Console · {user.email}</p>
            <h2 className="disp s-modal-title">ADMIN DASHBOARD</h2>
          </div>
          <button type="button" className="s-close" onClick={onClose} aria-label="Close admin dashboard">
            ×
          </button>
        </div>

        <div className="s-tabs" role="tablist">
          <button type="button" className={`s-tab ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            Overview
          </button>
          <button type="button" className={`s-tab ${tab === 'inventory' ? 'active' : ''}`} onClick={() => setTab('inventory')}>
            Products &amp; Categories ({products.length})
          </button>
          <button type="button" className={`s-tab ${tab === 'orders' ? 'active' : ''}`} onClick={() => setTab('orders')}>
            All Orders ({orders.length})
          </button>
        </div>

        {error && <div className="s-error" style={{ marginBottom: 12 }}>{error}</div>}
        {notice && <div className="s-notice" style={{ marginBottom: 12 }}>{notice}</div>}

        {loading && !overview ? (
          <div className="s-empty">Loading store telemetry...</div>
        ) : tab === 'overview' && overview ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="s-kpi-grid">
              <div className="s-panel">
                <div className="mono s-label">Total Revenue</div>
                <div className="disp" style={{ fontSize: 30, marginTop: 6 }}>
                  ${overview.metrics.totalRevenue.toFixed(2)}
                </div>
              </div>
              <div className="s-panel">
                <div className="mono s-label">Total Orders</div>
                <div className="disp" style={{ fontSize: 30, marginTop: 6 }}>
                  {overview.metrics.totalOrders}
                </div>
              </div>
              <div className="s-panel">
                <div className="mono s-label">Products / Categories</div>
                <div className="disp" style={{ fontSize: 30, marginTop: 6 }}>
                  {overview.metrics.totalProducts} / {overview.metrics.totalCategories}
                </div>
              </div>
              <div className="s-panel">
                <div className="mono s-label">Customers / Low Stock</div>
                <div className="disp" style={{ fontSize: 30, marginTop: 6 }}>
                  {overview.metrics.customerCount} / {overview.metrics.lowStockCount}
                </div>
              </div>
            </div>

            <div className="s-two-col">
              <div className="s-panel">
                <h3 className="disp" style={{ margin: '0 0 10px', fontSize: 18 }}>ORDERS BY STATUS</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {ALL_STATUSES.map((st) => (
                    <span key={st} className="s-status-tag mono">
                      {st}: {overview.byStatus[st] || 0}
                    </span>
                  ))}
                </div>
                <h3 className="disp" style={{ margin: '18px 0 8px', fontSize: 18 }}>LOW STOCK (&le; 15)</h3>
                {overview.lowStock.length === 0 ? (
                  <p className="mono" style={{ fontSize: 12, opacity: 0.7 }}>All catalogue products are well stocked.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {overview.lowStock.map((p) => (
                      <div key={p._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                        <span>{p.name}</span>
                        <span className="mono" style={{ fontWeight: 700 }}>{p.stock} left</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="s-panel">
                <h3 className="disp" style={{ margin: '0 0 10px', fontSize: 18 }}>RECENT ORDERS</h3>
                {overview.recentOrders.length === 0 ? (
                  <p className="mono" style={{ fontSize: 12, opacity: 0.7 }}>No orders placed yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {overview.recentOrders.map((o) => (
                      <div key={o._id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, paddingBottom: 8, borderBottom: '1px solid rgba(28,26,31,0.08)' }}>
                        <div>
                          <strong>{o.orderNumber}</strong> · {o.customerName}
                          <div className="mono" style={{ fontSize: 11, opacity: 0.7 }}>{o.orderStatus} · {o.paymentRef}</div>
                        </div>
                        <span className="mono" style={{ fontWeight: 700 }}>${o.total.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : tab === 'inventory' ? (
          <div className="s-two-col">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h3 className="disp" style={{ margin: 0, fontSize: 18 }}>CATALOGUE INVENTORY</h3>
                <input
                  type="search"
                  className="s-input"
                  style={{ maxWidth: 200 }}
                  placeholder="Filter inventory..."
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filteredProducts.map((p) => (
                  <div key={p._id} className="s-panel" style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 16, height: 16, borderRadius: 999, background: p.color, flexShrink: 0 }} />
                      <div style={{ fontSize: 13 }}>
                        <strong>{p.name}</strong>{' '}
                        <span className="mono" style={{ fontSize: 11, opacity: 0.7 }}>({p.status.toUpperCase()})</span>
                        <div className="mono" style={{ fontSize: 11, opacity: 0.75 }}>
                          ${p.price.toFixed(2)} · Stock: {p.stock} · {p.categoryName}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      <button type="button" className="s-btn-outline" onClick={() => startEditProduct(p)}>
                        Edit
                      </button>
                      <button type="button" className="s-btn-outline" onClick={() => handleDeleteProduct(p)}>
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <form onSubmit={handleSaveProduct} className="s-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <h3 className="disp" style={{ margin: 0, fontSize: 18 }}>
                    {editingId ? 'EDIT PRODUCT' : 'ADD PRODUCT'}
                  </h3>
                  {editingId && (
                    <button type="button" className="s-btn-outline" onClick={resetProductForm}>
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div className="s-form-grid">
                  <input className="s-input s-span-2" required placeholder="Product Name *" value={pName} onChange={(e) => setPName(e.target.value)} />
                  <textarea className="s-input s-span-2" required rows={2} placeholder="Description *" value={pDesc} onChange={(e) => setPDesc(e.target.value)} />
                  <input className="s-input" type="number" step="0.01" min="0.5" required placeholder="Price *" value={pPrice} onChange={(e) => setPPrice(e.target.value)} />
                  <input className="s-input" type="number" min="0" required placeholder="Stock *" value={pStock} onChange={(e) => setPStock(e.target.value)} />
                  <select className="s-input" value={pCategoryId} onChange={(e) => setPCategoryId(e.target.value)}>
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                  <select className="s-input" value={pStatus} onChange={(e) => setPStatus(e.target.value)}>
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                  </select>
                  <label className="s-field">
                    <span className="mono s-label">Accent Hex</span>
                    <input className="s-input" type="text" pattern="^#[0-9a-fA-F]{6}$" value={pColor} onChange={(e) => setPColor(e.target.value)} />
                  </label>
                  <input className="s-input" placeholder="Ingredients" value={pIngredients} onChange={(e) => setPIngredients(e.target.value)} />
                </div>

                <button type="submit" className="s-btn-primary" style={{ marginTop: 12 }}>
                  {editingId ? 'Update Product' : 'Create Product'}
                </button>
              </form>

              <div className="s-panel">
                <h3 className="disp" style={{ margin: '0 0 10px', fontSize: 18 }}>CATEGORIES</h3>
                <form onSubmit={handleCreateCategory} style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                  <input className="s-input" required placeholder="New Category Name" value={catName} onChange={(e) => setCatName(e.target.value)} />
                  <button type="submit" className="s-btn-sm">Add</button>
                </form>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {categories.map((c) => (
                    <div key={c._id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                      <span>{c.name}</span>
                      <button type="button" className="s-btn-outline" onClick={() => handleDeleteCategory(c)}>
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <span className="mono" style={{ fontSize: 12 }}>Filter by status:</span>
              <select className="s-input" style={{ maxWidth: 220 }} value={orderFilter} onChange={(e) => setOrderFilter(e.target.value)}>
                <option value="all">All Orders</option>
                {ALL_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>

            {orders.length === 0 ? (
              <div className="s-empty">No orders found for this filter.</div>
            ) : (
              orders.map((o) => (
                <div key={o._id} className="s-panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{o.orderNumber}</strong> · {o.customerName} ({o.customerEmail})
                      <div className="mono" style={{ fontSize: 11, opacity: 0.7 }}>
                        {new Date(o.createdAt).toLocaleString()} · {o.paymentRef} ({o.paymentStatus})
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <span className="mono" style={{ fontWeight: 700 }}>${o.total.toFixed(2)}</span>
                      <select
                        className="s-input"
                        style={{ width: 148 }}
                        value={o.orderStatus}
                        aria-label={`Order status for ${o.orderNumber}`}
                        onChange={(e) => handleOrderStatusChange(o._id, e.target.value)}
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="s-two-col" style={{ marginTop: 10, fontSize: 12 }}>
                    <div>
                      <span className="mono s-label">Delivery: </span>
                      {o.deliveryAddressSnapshot.fullName}, {o.deliveryAddressSnapshot.line1}, {o.deliveryAddressSnapshot.city}, {o.deliveryAddressSnapshot.state} {o.deliveryAddressSnapshot.postalCode}
                    </div>
                    <div>
                      <span className="mono s-label">Billing: </span>
                      {o.billingAddressSnapshot.fullName}, {o.billingAddressSnapshot.line1}, {o.billingAddressSnapshot.city}, {o.billingAddressSnapshot.state} {o.billingAddressSnapshot.postalCode}
                    </div>
                  </div>

                  <div className="mono" style={{ marginTop: 8, fontSize: 12, opacity: 0.85 }}>
                    Items: {o.itemsSnapshot.map((it) => `${it.name} (${it.variantLabel}) ×${it.qty}`).join(' · ')}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
