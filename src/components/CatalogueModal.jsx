import React, { useCallback, useEffect, useState } from 'react';
import { FLAVOURS, spriteStyle } from '../data/flavours.js';
import { api } from '../services/api.js';

export function CatalogueModal({
  open,
  user,
  wishlistIds,
  onClose,
  onAddToCart,
  onToggleWishlist,
  onRequireAuth,
}) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [loading, setLoading] = useState(false);

  const [selected, setSelected] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [reviews, setReviews] = useState([]);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [revMsg, setRevMsg] = useState('');
  const [revErr, setRevErr] = useState('');

  const fetchCatalogue = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        api.listProducts({
          search: search || undefined,
          category: category !== 'all' ? category : undefined,
          sort: sort !== 'featured' ? sort : undefined,
          inStock: inStockOnly || undefined,
        }),
        api.listCategories(),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
    } catch {
      // ignore transient error
    } finally {
      setLoading(false);
    }
  }, [category, inStockOnly, search, sort]);

  useEffect(() => {
    if (open) {
      fetchCatalogue();
    } else {
      setSelected(null);
    }
  }, [open, fetchCatalogue]);

  const openDetail = async (p) => {
    setSelected(p);
    setSelectedVariantIdx(0);
    setRevMsg('');
    setRevErr('');
    try {
      const res = await api.getProduct(p._id);
      setSelected(res.product);
      setReviews(res.reviews);
    } catch {
      setReviews([]);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selected) return;
    if (!user) {
      onRequireAuth();
      return;
    }
    setRevErr('');
    setRevMsg('');
    try {
      const res = await api.postReview(selected._id, { rating, comment });
      setReviews((prev) => [res.review, ...prev]);
      setComment('');
      setRevMsg('Review saved to database.');
    } catch (err) {
      setRevErr(err instanceof Error ? err.message : 'Failed to post review.');
    }
  };

  if (!open) return null;

  const getSpriteForProduct = (p) => {
    const fIdx = p.flavourId !== null && p.flavourId >= 0 && p.flavourId <= 4 ? p.flavourId : 1;
    return spriteStyle(FLAVOURS[fIdx].box, 4);
  };

  return (
    <div className="s-modal-backdrop" onClick={onClose}>
      <div className="s-modal s-modal-lg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Product catalogue">
        <div className="s-modal-head">
          <div>
            <p className="mono s-kicker">{selected ? selected.categoryName : 'Full Store Catalogue'}</p>
            <h2 className="disp s-modal-title">{selected ? selected.name : 'ALL STRIDE PRODUCTS'}</h2>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {selected && (
              <button type="button" className="s-btn-outline" onClick={() => setSelected(null)}>
                ← Back to catalogue
              </button>
            )}
            <button type="button" className="s-close" onClick={onClose} aria-label="Close catalogue">
              ×
            </button>
          </div>
        </div>

        {!selected ? (
          <>
            <div className="s-filter-bar">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search flavours, ingredients..."
                className="s-input"
                style={{ flex: '1 1 220px' }}
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="s-input"
                style={{ flex: '0 1 190px' }}
                aria-label="Filter by category"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                className="s-input"
                style={{ flex: '0 1 170px' }}
                aria-label="Sort products"
              >
                <option value="featured">Featured</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="newest">Newest</option>
              </select>
              <label className="s-check">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                />
                <span className="mono" style={{ fontSize: 12 }}>In stock only</span>
              </label>
            </div>

            {loading ? (
              <div className="s-empty">Loading catalogue from database...</div>
            ) : products.length === 0 ? (
              <div className="s-empty">No products match your search filters.</div>
            ) : (
              <div className="s-cat-grid">
                {products.map((p) => {
                  const wished = wishlistIds.includes(p._id);
                  const out = p.stock <= 0;
                  const defaultVariant = p.variants[0]?.label || 'Single Bar (50 g)';
                  return (
                    <div key={p._id} className="s-cat-card">
                      <div
                        className="s-cat-visual"
                        style={{ backgroundColor: p.color }}
                        onClick={() => openDetail(p)}
                      >
                        <div className="s-cat-spr spr" style={getSpriteForProduct(p)} />
                        <button
                          type="button"
                          className={`s-wish-btn ${wished ? 'active' : ''}`}
                          aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!user) onRequireAuth();
                            else onToggleWishlist(p._id);
                          }}
                        >
                          {wished ? '♥' : '♡'}
                        </button>
                      </div>

                      <div className="s-cat-body">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                          <button type="button" className="s-link-title" onClick={() => openDetail(p)}>
                            {p.name}
                          </button>
                          <span className="mono" style={{ fontWeight: 500, fontSize: 14 }}>
                            ${p.price.toFixed(2)}
                          </span>
                        </div>
                        <p className="s-cat-desc">{p.description}</p>
                        <div className="s-cat-foot">
                          <span className="mono" style={{ fontSize: 11, opacity: 0.72 }}>
                            {out ? 'Out of stock' : `${p.stock} in stock`}
                          </span>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button type="button" className="s-btn-outline" onClick={() => openDetail(p)}>
                              Details
                            </button>
                            <button
                              type="button"
                              disabled={out}
                              className="s-btn-sm"
                              onClick={() => onAddToCart(p, defaultVariant, p.price)}
                            >
                              {out ? 'Sold out' : '+ Add'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="s-detail-grid">
            <div className="s-detail-visual" style={{ backgroundColor: selected.color }}>
              <div className="s-detail-spr spr" style={getSpriteForProduct(selected)} />
            </div>

            <div className="s-detail-info">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="mono" style={{ fontSize: 12, opacity: 0.7 }}>
                  {selected.stock > 0 ? `${selected.stock} UNITS IN STOCK` : 'OUT OF STOCK'}
                </span>
                <button
                  type="button"
                  className="s-btn-outline"
                  onClick={() => {
                    if (!user) onRequireAuth();
                    else onToggleWishlist(selected._id);
                  }}
                >
                  {wishlistIds.includes(selected._id) ? '♥ Saved in Wishlist' : '♡ Save to Wishlist'}
                </button>
              </div>

              <p style={{ margin: '12px 0 18px', lineHeight: 1.6, fontSize: 15 }}>{selected.description}</p>

              {selected.variants.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <span className="mono s-label" style={{ display: 'block', marginBottom: 8 }}>Select Pack / Size</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {selected.variants.map((v, idx) => (
                      <button
                        key={v.sku}
                        type="button"
                        className={`s-tab ${selectedVariantIdx === idx ? 'active' : ''}`}
                        onClick={() => setSelectedVariantIdx(idx)}
                      >
                        {v.label} — ${(selected.price + v.priceDelta).toFixed(2)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="s-nutri-box">
                <div className="mono" style={{ fontSize: 11, fontWeight: 500, marginBottom: 6 }}>
                  INGREDIENTS &amp; NUTRITION (PER BAR)
                </div>
                <p style={{ margin: '0 0 10px', fontSize: 13, opacity: 0.85 }}>{selected.ingredients}</p>
                <div className="s-nutri-grid mono">
                  <span>Calories: {selected.nutrition.calories}</span>
                  <span>Protein: {selected.nutrition.protein}</span>
                  <span>Fat: {selected.nutrition.fat}</span>
                  <span>Carbs: {selected.nutrition.carbs}</span>
                  <span>Fibre: {selected.nutrition.fibre}</span>
                  <span>Sugars: {selected.nutrition.sugars}</span>
                </div>
              </div>

              {(() => {
                const v = selected.variants[selectedVariantIdx] || {
                  label: 'Single Bar (50 g)',
                  priceDelta: 0,
                };
                const unitPrice = Number((selected.price + v.priceDelta).toFixed(2));
                return (
                  <button
                    type="button"
                    disabled={selected.stock <= 0}
                    className="s-btn-primary"
                    style={{ marginTop: 16 }}
                    onClick={() => onAddToCart(selected, v.label, unitPrice)}
                  >
                    {selected.stock > 0 ? `Add to Bag — $${unitPrice.toFixed(2)}` : 'Out of Stock'}
                  </button>
                );
              })()}

              <div style={{ marginTop: 28, borderTop: '1px solid rgba(28,26,31,0.12)', paddingTop: 18 }}>
                <h3 className="disp" style={{ margin: '0 0 12px', fontSize: 18 }}>
                  REVIEWS ({reviews.length})
                </h3>
                <form onSubmit={handleReviewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span className="mono" style={{ fontSize: 12 }}>Rating:</span>
                    <select value={rating} onChange={(e) => setRating(Number(e.target.value))} className="s-input" style={{ width: 110 }}>
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>{n} ★</option>
                      ))}
                    </select>
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={user ? 'Share your review...' : 'Sign in to post a review...'}
                    className="s-input"
                  />
                  {revErr && <div className="s-error">{revErr}</div>}
                  {revMsg && <div className="s-notice">{revMsg}</div>}
                  <button type="submit" className="s-btn-outline" style={{ alignSelf: 'flex-start' }}>
                    Post Review
                  </button>
                </form>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {reviews.map((r) => (
                    <div key={r._id} style={{ padding: '10px 12px', background: 'rgba(255,255,255,0.55)', borderRadius: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <strong>{r.userName}</strong>
                        <span className="mono">{'★'.repeat(r.rating)}</span>
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: 13 }}>{r.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
