import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const STEPS = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];

export function AccountModal({
  open,
  initialTab = 'orders',
  user,
  wishlistIds,
  onClose,
  onUserUpdated,
  onLogout,
  onToggleWishlist,
  onMoveWishlistToCart,
  onOpenAdmin,
}) {
  const [tab, setTab] = useState(initialTab);
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [allProducts, setAllProducts] = useState([]);
  const [loading, setLoading] = useState(false);

  // New address state
  const [addrType, setAddrType] = useState('both');
  const [addrLabel, setAddrLabel] = useState('Home');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [addrMsg, setAddrMsg] = useState('');
  const [addrErr, setAddrErr] = useState('');

  // Profile form state
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [profMsg, setProfMsg] = useState('');
  const [profErr, setProfErr] = useState('');

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [ordRes, addrRes, prodRes] = await Promise.all([
        api.myOrders(),
        api.listAddresses(),
        api.listProducts(),
      ]);
      setOrders(ordRes.orders);
      setAddresses(addrRes.addresses);
      setAllProducts(prodRes.products);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (user) {
        setProfName(user.name);
        setProfPhone(user.phone || '');
        setFullName(user.name);
        setPhone(user.phone || '');
        loadData();
      }
    }
  }, [open, initialTab, user, loadData]);

  if (!open || !user) return null;

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Cancel this order and restore item stock?')) return;
    try {
      const res = await api.cancelOrder(orderId);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? res.order : o)));
    } catch (err) {
      setAddrErr(err instanceof Error ? err.message : 'Unable to cancel order.');
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setAddrErr('');
    setAddrMsg('');
    try {
      const res = await api.createAddress({
        type: addrType,
        label: addrLabel,
        fullName,
        phone,
        line1,
        line2,
        city,
        state: stateVal,
        postalCode,
        country,
        isDefault: addresses.length === 0,
      });
      setAddresses((prev) => [res.address, ...prev]);
      setLine1('');
      setLine2('');
      setCity('');
      setStateVal('');
      setPostalCode('');
      setAddrMsg('Address saved to MongoDB.');
    } catch (err) {
      setAddrErr(err instanceof Error ? err.message : 'Failed to save address.');
    }
  };

  const handleDeleteAddress = async (id) => {
    if (!window.confirm('Delete this saved address?')) return;
    try {
      await api.deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a._id !== id));
    } catch {
      // ignore
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfErr('');
    setProfMsg('');
    try {
      const res = await api.updateMe({
        name: profName,
        phone: profPhone,
        ...(newPass ? { currentPassword: currPass, newPassword: newPass } : {}),
      });
      onUserUpdated(res.user);
      setCurrPass('');
      setNewPass('');
      setProfMsg('Profile updated.');
    } catch (err) {
      setProfErr(err instanceof Error ? err.message : 'Failed to update profile.');
    }
  };

  const wishedProducts = allProducts.filter((p) => wishlistIds.includes(p._id));

  return (
    <div className="s-modal-backdrop" onClick={onClose}>
      <div className="s-modal s-modal-lg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Customer account">
        <div className="s-modal-head">
          <div>
            <p className="mono s-kicker">
              {user.email} · {user.role.toUpperCase()}
            </p>
            <h2 className="disp s-modal-title">HI, {user.name.toUpperCase()}</h2>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {user.role === 'admin' && (
              <button type="button" className="s-btn-sm" onClick={() => { onClose(); onOpenAdmin(); }}>
                Admin Dashboard
              </button>
            )}
            <button type="button" className="s-btn-outline" onClick={onLogout}>
              Sign Out
            </button>
            <button type="button" className="s-close" onClick={onClose} aria-label="Close account">
              ×
            </button>
          </div>
        </div>

        <div className="s-tabs" role="tablist">
          {[
            ['orders', `My Orders (${orders.length})`],
            ['addresses', `Addresses (${addresses.length})`],
            ['wishlist', `Wishlist (${wishedProducts.length})`],
            ['profile', 'Profile Settings'],
          ].map(([key, label]) => (
            <button key={key} type="button" className={`s-tab ${tab === key ? 'active' : ''}`} onClick={() => setTab(key)}>
              {label}
            </button>
          ))}
        </div>

        {tab === 'orders' && (
          loading ? (
            <div className="s-empty">Loading orders...</div>
          ) : orders.length === 0 ? (
            <div className="s-empty">No orders placed yet. Add bars or a 3-pack and complete checkout!</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {orders.map((ord) => {
                const cancelled = ord.orderStatus === 'Cancelled';
                const stepIndex = STEPS.indexOf(ord.orderStatus);
                return (
                  <div key={ord._id} className="s-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div>
                        <strong style={{ fontSize: 16 }}>{ord.orderNumber}</strong>
                        <span className="mono" style={{ fontSize: 12, marginLeft: 10, opacity: 0.7 }}>
                          {new Date(ord.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <span className="s-status-tag mono">{ord.orderStatus}</span>
                        <span className="mono" style={{ fontWeight: 700 }}>${ord.total.toFixed(2)}</span>
                      </div>
                    </div>

                    {!cancelled && (
                      <div className="s-tracker">
                        {STEPS.map((st, idx) => (
                          <div key={st} className={`s-track-step ${idx <= stepIndex ? 'done' : ''}`}>
                            <div className="s-track-dot" />
                            <span className="mono" style={{ fontSize: 11 }}>{st}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="s-two-col" style={{ marginTop: 12, fontSize: 13 }}>
                      <div>
                        <div className="mono s-label">Delivery To</div>
                        <div>{ord.deliveryAddressSnapshot.fullName} · {ord.deliveryAddressSnapshot.line1}, {ord.deliveryAddressSnapshot.city}</div>
                      </div>
                      <div>
                        <div className="mono s-label">Billing Address</div>
                        <div>{ord.billingAddressSnapshot.fullName} · {ord.billingAddressSnapshot.line1}, {ord.billingAddressSnapshot.city}</div>
                      </div>
                    </div>

                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(28,26,31,0.1)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: 13 }}>
                      <span>
                        {ord.itemsSnapshot.map((i) => `${i.name} ×${i.qty}`).join(', ')} ·{' '}
                        <span className="mono">{ord.paymentRef} ({ord.paymentStatus})</span>
                      </span>
                      {(ord.orderStatus === 'Placed' || ord.orderStatus === 'Confirmed') && (
                        <button type="button" className="s-btn-outline" onClick={() => handleCancelOrder(ord._id)}>
                          Cancel Order
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {tab === 'addresses' && (
          <div className="s-two-col">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 className="disp" style={{ margin: '0 0 6px', fontSize: 18 }}>SAVED ADDRESSES</h3>
              {addresses.length === 0 ? (
                <div className="s-empty">No saved delivery or billing addresses yet.</div>
              ) : (
                addresses.map((a) => (
                  <div key={a._id} className="s-panel" style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ fontSize: 13, lineHeight: 1.5 }}>
                      <div className="mono" style={{ fontSize: 11, opacity: 0.7 }}>
                        {a.label.toUpperCase()} · {a.type.toUpperCase()}
                      </div>
                      <strong>{a.fullName}</strong>
                      <div>{a.line1}{a.line2 ? `, ${a.line2}` : ''}</div>
                      <div>{a.city}, {a.state} {a.postalCode} · {a.country}</div>
                      <div>{a.phone}</div>
                    </div>
                    <button type="button" className="s-btn-outline" style={{ alignSelf: 'start' }} onClick={() => handleDeleteAddress(a._id)}>
                      Delete
                    </button>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddAddress} className="s-panel">
              <h3 className="disp" style={{ margin: '0 0 10px', fontSize: 18 }}>ADD DELIVERY / BILLING ADDRESS</h3>
              <div className="s-form-grid">
                <select className="s-input" value={addrType} onChange={(e) => setAddrType(e.target.value)}>
                  <option value="both">Delivery &amp; Billing</option>
                  <option value="delivery">Delivery Only</option>
                  <option value="billing">Billing Only</option>
                </select>
                <input className="s-input" required placeholder="Label (e.g. Home, Office)" value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} />
                <input className="s-input" required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                <input className="s-input" required placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                <input className="s-input s-span-2" required placeholder="Address Line 1" value={line1} onChange={(e) => setLine1(e.target.value)} />
                <input className="s-input s-span-2" placeholder="Address Line 2 (optional)" value={line2} onChange={(e) => setLine2(e.target.value)} />
                <input className="s-input" required placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
                <input className="s-input" required placeholder="State" value={stateVal} onChange={(e) => setStateVal(e.target.value)} />
                <input className="s-input" required placeholder="Postal Code" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                <input className="s-input" required placeholder="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
              </div>
              {addrErr && <div className="s-error" style={{ marginTop: 10 }}>{addrErr}</div>}
              {addrMsg && <div className="s-notice" style={{ marginTop: 10 }}>{addrMsg}</div>}
              <button type="submit" className="s-btn-primary" style={{ marginTop: 12 }}>
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'wishlist' && (
          wishedProducts.length === 0 ? (
            <div className="s-empty">Your wishlist is empty. Tap the heart icon on any product in the catalogue to save it.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {wishedProducts.map((p) => (
                <div key={p._id} className="s-panel" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span style={{ width: 18, height: 18, borderRadius: 999, background: p.color }} />
                    <div>
                      <strong>{p.name}</strong>
                      <div className="mono" style={{ fontSize: 12, opacity: 0.7 }}>${p.price.toFixed(2)}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="s-btn-sm" onClick={() => onMoveWishlistToCart(p)}>
                      Add to Bag
                    </button>
                    <button type="button" className="s-btn-outline" onClick={() => onToggleWishlist(p._id)}>
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="s-panel" style={{ maxWidth: 480 }}>
            <h3 className="disp" style={{ margin: '0 0 12px', fontSize: 18 }}>PROFILE &amp; PASSWORD</h3>
            <div className="s-form">
              <label className="s-field">
                <span className="mono s-label">Full Name</span>
                <input className="s-input" required value={profName} onChange={(e) => setProfName(e.target.value)} />
              </label>
              <label className="s-field">
                <span className="mono s-label">Phone</span>
                <input className="s-input" value={profPhone} onChange={(e) => setProfPhone(e.target.value)} />
              </label>
              <label className="s-field">
                <span className="mono s-label">Current Password (only to change password)</span>
                <input className="s-input" type="password" value={currPass} onChange={(e) => setCurrPass(e.target.value)} />
              </label>
              <label className="s-field">
                <span className="mono s-label">New Password</span>
                <input className="s-input" type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} />
              </label>
              {profErr && <div className="s-error">{profErr}</div>}
              {profMsg && <div className="s-notice">{profMsg}</div>}
              <button type="submit" className="s-btn-primary">
                Save Changes
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
