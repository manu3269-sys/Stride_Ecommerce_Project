import React, { useEffect, useState } from 'react';
import { api } from '../services/api.js';

const emptyAddr = (user) => ({
  fullName: user?.name || '',
  phone: user?.phone || '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  country: 'United States',
});

export function CheckoutModal({
  open,
  user,
  items,
  onClose,
  onOrderPlaced,
  onOpenOrders,
  onRequireAuth,
}) {
  const [addresses, setAddresses] = useState([]);
  const [deliveryId, setDeliveryId] = useState('new');
  const [deliveryForm, setDeliveryForm] = useState(emptyAddr(user));
  const [saveDelivery, setSaveDelivery] = useState(true);

  const [sameAsDelivery, setSameAsDelivery] = useState(true);
  const [billingId, setBillingId] = useState('new');
  const [billingForm, setBillingForm] = useState(emptyAddr(user));
  const [saveBilling, setSaveBilling] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState('mock_card');
  const [simulateResult, setSimulateResult] = useState('success');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (!open) {
      setConfirmedOrder(null);
      setError('');
      return;
    }
    if (!user) return;
    setDeliveryForm((prev) => ({
      ...prev,
      fullName: prev.fullName || user.name,
      phone: prev.phone || user.phone,
    }));
    setBillingForm((prev) => ({
      ...prev,
      fullName: prev.fullName || user.name,
      phone: prev.phone || user.phone,
    }));

    api
      .listAddresses()
      .then((res) => {
        setAddresses(res.addresses);
        const del = res.addresses.find((a) => a.type === 'delivery' || a.type === 'both');
        const bil = res.addresses.find((a) => a.type === 'billing');
        setDeliveryId(del ? del._id : 'new');
        setBillingId(bil ? bil._id : 'new');
      })
      .catch(() => {
        setAddresses([]);
      });
  }, [open, user]);

  if (!open) return null;

  const subtotal = Number(items.reduce((sum, it) => sum + it.price * it.qty, 0).toFixed(2));
  const shippingFee = subtotal >= 25 ? 0 : 3.99;
  const tax = Number((subtotal * 0.08).toFixed(2));
  const total = Number((subtotal + shippingFee + tax).toFixed(2));

  const validateAddr = (a, label) => {
    if (a.fullName.trim().length < 2) return `${label}: Full name is required.`;
    if (a.phone.trim().length < 6) return `${label}: Phone number is required.`;
    if (a.line1.trim().length < 3) return `${label}: Street address is required.`;
    if (a.city.trim().length < 2) return `${label}: City is required.`;
    if (a.state.trim().length < 2) return `${label}: State/Region is required.`;
    if (a.postalCode.trim().length < 3) return `${label}: Postal code is required.`;
    return null;
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setError('');

    if (deliveryId === 'new') {
      const msg = validateAddr(deliveryForm, 'Delivery Address');
      if (msg) {
        setError(msg);
        return;
      }
    }
    if (!sameAsDelivery && billingId === 'new') {
      const msg = validateAddr(billingForm, 'Billing Address');
      if (msg) {
        setError(msg);
        return;
      }
    }

    setLoading(true);
    try {
      const res = await api.checkout({
        items,
        deliveryAddressId: deliveryId !== 'new' ? deliveryId : undefined,
        deliveryAddress: deliveryId === 'new' ? deliveryForm : undefined,
        saveDeliveryAddress: deliveryId === 'new' ? saveDelivery : false,
        sameAsDelivery,
        billingAddressId: !sameAsDelivery && billingId !== 'new' ? billingId : undefined,
        billingAddress: !sameAsDelivery && billingId === 'new' ? billingForm : undefined,
        saveBillingAddress: !sameAsDelivery && billingId === 'new' ? saveBilling : false,
        paymentMethod,
        simulateResult,
      });
      setConfirmedOrder(res.order);
      onOrderPlaced(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="s-modal-backdrop" onClick={onClose}>
      <div className="s-modal s-modal-lg" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Checkout">
        <div className="s-modal-head">
          <div>
            <p className="mono s-kicker">{confirmedOrder ? 'Order Confirmed' : 'Secure Checkout'}</p>
            <h2 className="disp s-modal-title">
              {confirmedOrder ? `ORDER ${confirmedOrder.orderNumber}` : 'DELIVERY, BILLING & PAYMENT'}
            </h2>
          </div>
          <button type="button" className="s-close" onClick={onClose} aria-label="Close checkout">
            ×
          </button>
        </div>

        {!user ? (
          <div className="s-empty">
            <p style={{ marginBottom: 14 }}>Please sign in or register as a customer to save your billing address and place your order.</p>
            <button type="button" className="s-btn-primary" style={{ maxWidth: 260, margin: '0 auto' }} onClick={onRequireAuth}>
              Sign In / Register
            </button>
          </div>
        ) : confirmedOrder ? (
          <div className="s-confirm-box">
            <div className="s-notice">
              Saved to database. Reference: <strong>{confirmedOrder.paymentRef}</strong> · Payment:{' '}
              <strong>{confirmedOrder.paymentStatus.toUpperCase()}</strong> · Status:{' '}
              <strong>{confirmedOrder.orderStatus}</strong>
            </div>

            <div className="s-two-col" style={{ marginTop: 18 }}>
              <div className="s-panel">
                <div className="mono s-label">Delivery Address</div>
                <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.55 }}>
                  <strong>{confirmedOrder.deliveryAddressSnapshot.fullName}</strong>
                  <br />
                  {confirmedOrder.deliveryAddressSnapshot.line1}
                  {confirmedOrder.deliveryAddressSnapshot.line2 ? `, ${confirmedOrder.deliveryAddressSnapshot.line2}` : ''}
                  <br />
                  {confirmedOrder.deliveryAddressSnapshot.city}, {confirmedOrder.deliveryAddressSnapshot.state}{' '}
                  {confirmedOrder.deliveryAddressSnapshot.postalCode}
                  <br />
                  {confirmedOrder.deliveryAddressSnapshot.country} · {confirmedOrder.deliveryAddressSnapshot.phone}
                </p>
              </div>

              <div className="s-panel">
                <div className="mono s-label">Billing Address</div>
                <p style={{ margin: '6px 0 0', fontSize: 14, lineHeight: 1.55 }}>
                  <strong>{confirmedOrder.billingAddressSnapshot.fullName}</strong>
                  <br />
                  {confirmedOrder.billingAddressSnapshot.line1}
                  {confirmedOrder.billingAddressSnapshot.line2 ? `, ${confirmedOrder.billingAddressSnapshot.line2}` : ''}
                  <br />
                  {confirmedOrder.billingAddressSnapshot.city}, {confirmedOrder.billingAddressSnapshot.state}{' '}
                  {confirmedOrder.billingAddressSnapshot.postalCode}
                  <br />
                  {confirmedOrder.billingAddressSnapshot.country} · {confirmedOrder.billingAddressSnapshot.phone}
                </p>
              </div>
            </div>

            <div className="s-panel" style={{ marginTop: 16 }}>
              <div className="mono s-label" style={{ marginBottom: 8 }}>Order Items</div>
              {confirmedOrder.itemsSnapshot.map((it, idx) => (
                <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '6px 0' }}>
                  <span>{it.name} ({it.variantLabel}) × {it.qty}</span>
                  <span className="mono">${it.lineTotal.toFixed(2)}</span>
                </div>
              ))}
              <div style={{ borderTop: '1px solid rgba(28,26,31,0.14)', marginTop: 10, paddingTop: 10, display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                <span>Total Paid ({confirmedOrder.paymentMethod.replace('mock_', 'Mock ').toUpperCase()})</span>
                <span className="mono">${confirmedOrder.total.toFixed(2)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
              <button
                type="button"
                className="s-btn-primary"
                onClick={() => {
                  onClose();
                  onOpenOrders();
                }}
              >
                Track My Orders
              </button>
              <button type="button" className="s-btn-outline" onClick={onClose}>
                Continue Shopping
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="s-empty">Your bag is empty. Add bars or a 3-pack before checking out.</div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="s-checkout-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              {/* DELIVERY ADDRESS */}
              <div className="s-panel">
                <h3 className="disp" style={{ margin: '0 0 10px', fontSize: 18 }}>1. DELIVERY ADDRESS</h3>
                {addresses.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                    {addresses.map((a) => (
                      <label key={a._id} className={`s-radio-card ${deliveryId === a._id ? 'selected' : ''}`}>
                        <input
                          type="radio"
                          name="deliveryAddr"
                          checked={deliveryId === a._id}
                          onChange={() => setDeliveryId(a._id)}
                        />
                        <div>
                          <strong>{a.fullName}</strong> <span className="mono" style={{ fontSize: 11 }}>({a.label})</span>
                          <div style={{ fontSize: 13, opacity: 0.8 }}>
                            {a.line1}, {a.city}, {a.state} {a.postalCode}
                          </div>
                        </div>
                      </label>
                    ))}
                    <label className={`s-radio-card ${deliveryId === 'new' ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="deliveryAddr"
                        checked={deliveryId === 'new'}
                        onChange={() => setDeliveryId('new')}
                      />
                      <span>+ Enter a new delivery address</span>
                    </label>
                  </div>
                )}

                {deliveryId === 'new' && (
                  <div className="s-form-grid">
                    <input className="s-input" placeholder="Full Name *" value={deliveryForm.fullName} onChange={(e) => setDeliveryForm({ ...deliveryForm, fullName: e.target.value })} />
                    <input className="s-input" placeholder="Phone *" value={deliveryForm.phone} onChange={(e) => setDeliveryForm({ ...deliveryForm, phone: e.target.value })} />
                    <input className="s-input s-span-2" placeholder="Address Line 1 *" value={deliveryForm.line1} onChange={(e) => setDeliveryForm({ ...deliveryForm, line1: e.target.value })} />
                    <input className="s-input s-span-2" placeholder="Apartment / Suite (optional)" value={deliveryForm.line2} onChange={(e) => setDeliveryForm({ ...deliveryForm, line2: e.target.value })} />
                    <input className="s-input" placeholder="City *" value={deliveryForm.city} onChange={(e) => setDeliveryForm({ ...deliveryForm, city: e.target.value })} />
                    <input className="s-input" placeholder="State / Province *" value={deliveryForm.state} onChange={(e) => setDeliveryForm({ ...deliveryForm, state: e.target.value })} />
                    <input className="s-input" placeholder="Postal Code *" value={deliveryForm.postalCode} onChange={(e) => setDeliveryForm({ ...deliveryForm, postalCode: e.target.value })} />
                    <input className="s-input" placeholder="Country *" value={deliveryForm.country} onChange={(e) => setDeliveryForm({ ...deliveryForm, country: e.target.value })} />
                    <label className="s-check s-span-2">
                      <input type="checkbox" checked={saveDelivery} onChange={(e) => setSaveDelivery(e.target.checked)} />
                      <span className="mono" style={{ fontSize: 12 }}>Save delivery address to my account</span>
                    </label>
                  </div>
                )}
              </div>

              {/* BILLING ADDRESS */}
              <div className="s-panel">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                  <h3 className="disp" style={{ margin: 0, fontSize: 18 }}>2. BILLING ADDRESS</h3>
                  <label className="s-check">
                    <input
                      type="checkbox"
                      checked={sameAsDelivery}
                      onChange={(e) => setSameAsDelivery(e.target.checked)}
                    />
                    <span className="mono" style={{ fontSize: 12 }}>Same as delivery address</span>
                  </label>
                </div>

                {!sameAsDelivery && (
                  <>
                    {addresses.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                        {addresses.map((a) => (
                          <label key={a._id} className={`s-radio-card ${billingId === a._id ? 'selected' : ''}`}>
                            <input
                              type="radio"
                              name="billingAddr"
                              checked={billingId === a._id}
                              onChange={() => setBillingId(a._id)}
                            />
                            <div>
                              <strong>{a.fullName}</strong> <span className="mono" style={{ fontSize: 11 }}>({a.label})</span>
                              <div style={{ fontSize: 13, opacity: 0.8 }}>
                                {a.line1}, {a.city}, {a.state} {a.postalCode}
                              </div>
                            </div>
                          </label>
                        ))}
                        <label className={`s-radio-card ${billingId === 'new' ? 'selected' : ''}`}>
                          <input
                            type="radio"
                            name="billingAddr"
                            checked={billingId === 'new'}
                            onChange={() => setBillingId('new')}
                          />
                          <span>+ Enter a new billing address</span>
                        </label>
                      </div>
                    )}

                    {billingId === 'new' && (
                      <div className="s-form-grid">
                        <input className="s-input" placeholder="Billing Full Name *" value={billingForm.fullName} onChange={(e) => setBillingForm({ ...billingForm, fullName: e.target.value })} />
                        <input className="s-input" placeholder="Billing Phone *" value={billingForm.phone} onChange={(e) => setBillingForm({ ...billingForm, phone: e.target.value })} />
                        <input className="s-input s-span-2" placeholder="Billing Street Line 1 *" value={billingForm.line1} onChange={(e) => setBillingForm({ ...billingForm, line1: e.target.value })} />
                        <input className="s-input s-span-2" placeholder="Billing Line 2 (optional)" value={billingForm.line2} onChange={(e) => setBillingForm({ ...billingForm, line2: e.target.value })} />
                        <input className="s-input" placeholder="Billing City *" value={billingForm.city} onChange={(e) => setBillingForm({ ...billingForm, city: e.target.value })} />
                        <input className="s-input" placeholder="Billing State *" value={billingForm.state} onChange={(e) => setBillingForm({ ...billingForm, state: e.target.value })} />
                        <input className="s-input" placeholder="Billing Postal Code *" value={billingForm.postalCode} onChange={(e) => setBillingForm({ ...billingForm, postalCode: e.target.value })} />
                        <input className="s-input" placeholder="Billing Country *" value={billingForm.country} onChange={(e) => setBillingForm({ ...billingForm, country: e.target.value })} />
                        <label className="s-check s-span-2">
                          <input type="checkbox" checked={saveBilling} onChange={(e) => setSaveBilling(e.target.checked)} />
                          <span className="mono" style={{ fontSize: 12 }}>Save billing address to my account</span>
                        </label>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* MOCK PAYMENT */}
              <div className="s-panel">
                <h3 className="disp" style={{ margin: '0 0 8px', fontSize: 18 }}>3. MOCK PAYMENT</h3>
                <div className="s-notice" style={{ marginBottom: 12 }}>
                  TEST / SANDBOX PAYMENT ONLY — Never enter real card credentials. Orders and billing snapshots are persisted to MongoDB.
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {[
                    ['mock_card', 'Mock Test Card'],
                    ['mock_upi', 'Mock Instant UPI'],
                    ['mock_cod', 'Mock Cash on Delivery'],
                  ].map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      className={`s-tab ${paymentMethod === val ? 'active' : ''}`}
                      onClick={() => setPaymentMethod(val)}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="mono" style={{ fontSize: 12 }}>Simulation outcome:</span>
                  <select
                    value={simulateResult}
                    onChange={(e) => setSimulateResult(e.target.value)}
                    className="s-input"
                    style={{ width: 220 }}
                  >
                    <option value="success">Approve Mock Payment</option>
                    <option value="fail">Decline Mock Payment (Test Error)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* ORDER SUMMARY SIDEBAR */}
            <div className="s-panel" style={{ alignSelf: 'start' }}>
              <h3 className="disp" style={{ margin: '0 0 12px', fontSize: 18 }}>ORDER SUMMARY</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {items.map((it) => (
                  <div key={it.itemId} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}>
                    <div>
                      <strong>{it.name}</strong>
                      <div className="mono" style={{ fontSize: 11, opacity: 0.7 }}>
                        {it.sub || it.variantLabel} × {it.qty}
                      </div>
                    </div>
                    <span className="mono">${(it.price * it.qty).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div style={{ borderTop: '1px solid rgba(28,26,31,0.14)', marginTop: 14, paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal</span>
                  <span className="mono">${subtotal.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Shipping (Free $25+)</span>
                  <span className="mono">{shippingFee === 0 ? 'FREE' : `$${shippingFee.toFixed(2)}`}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Estimated Tax (8%)</span>
                  <span className="mono">${tax.toFixed(2)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 16, borderTop: '1.5px solid var(--ink)', paddingTop: 10, marginTop: 6 }}>
                  <span>Total</span>
                  <span className="mono">${total.toFixed(2)}</span>
                </div>
              </div>

              {error && <div className="s-error" style={{ marginTop: 12 }}>{error}</div>}

              <button type="submit" disabled={loading} className="s-btn-primary" style={{ marginTop: 14 }}>
                {loading ? 'Processing Mock Payment...' : `Complete Mock Order — $${total.toFixed(2)}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
