import { useEffect, useRef, useState } from "react";
import { ShoppingBag, Trash2, Minus, Plus, X, ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import "./CartDrawer.css";

export default function CartDrawer({
  isOpen,
  onClose,
  items = [],
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}) {
  const [activeTab, setActiveTab] = useState("review"); // "review" | "coords"
  const [couponInput, setCouponInput] = useState("");
  const [discountRate, setDiscountRate] = useState(0);
  const [couponStatus, setCouponStatus] = useState(null);

  const [customerName, setCustomerName] = useState("");
  const [deliveryPhone, setDeliveryPhone] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");

  // null | "primary" | "direct"  -> which checkout button is loading
  const [loadingAction, setLoadingAction] = useState(null);
  const navTimer = useRef(null);

  const navigate = useNavigate();

  function handleGoToCheckout(source) {
    if (loadingAction) return; // block double clicks
    setLoadingAction(source);

    // short pause so the client can see the button is working
    navTimer.current = setTimeout(() => {
      onClose?.();
      navigate("/checkout", {
        state: {
          fullName: customerName,
          phone: deliveryPhone,
          deliveryAddress,
        },
      });
      setLoadingAction(null);
    }, 600);
  }

  // clear the timer if the component unmounts
  useEffect(() => {
    return () => clearTimeout(navTimer.current);
  }, []);

  // reset loading if the drawer is closed
  useEffect(() => {
    if (!isOpen) {
      clearTimeout(navTimer.current);
      setLoadingAction(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);

  const totalUnits = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  const subtotal = items.reduce((sum, item) => {
    const price = Number(item.price) || 0;
    const qty = Number(item.quantity) || 1;
    return sum + price * qty;
  }, 0);

  const discountAmount = Math.round(subtotal * discountRate);
  const estimatedPay = Math.max(0, subtotal - discountAmount);

  function handleApplyCoupon(e) {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;

    if (code === "CLEAN10" || code === "WORTHIT") {
      setDiscountRate(0.1);
      setCouponStatus({
        type: "ok",
        text: `Code ${code} applied — 10% off subtotal.`,
      });
    } else {
      setDiscountRate(0);
      setCouponStatus({
        type: "err",
        text: "Invalid code. Try CLEAN10 for 10% off.",
      });
    }
  }

  function handlePrimaryAction() {
    if (activeTab === "review") {
      setActiveTab("coords");
      return;
    }
    handleGoToCheckout("primary");
  }

  const isLoading = loadingAction !== null;

  return (
    <>
      {isOpen && (
        <div className="cw-backdrop" onClick={onClose} aria-hidden="true" />
      )}

      <aside
        className={`cw-drawer${isOpen ? " is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
      >
        {/* Top Header */}
        <div className="cw-header">
          <div className="cw-header__left">
            <span className="cw-header__badge" aria-hidden="true">
              <ShoppingBag size={16} />
            </span>
            <div>
              <h2 className="cw-title">DISPATCH BAG</h2>
              <p className="cw-subtitle">{totalUnits} CART READY</p>
            </div>
          </div>

          <button
            type="button"
            className="cw-close-btn"
            onClick={onClose}
            aria-label="Close bag"
          >
            <X />
          </button>
        </div>

        {/* Step Tabs */}
        <div className="cw-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "review"}
            className={`cw-tab${activeTab === "review" ? " is-active" : ""}`}
            onClick={() => setActiveTab("review")}
            disabled={isLoading}
          >
            1. REVIEW BAG
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "coords"}
            className={`cw-tab${activeTab === "coords" ? " is-active" : ""}`}
            onClick={() => setActiveTab("coords")}
            disabled={isLoading}
          >
            02. DISPATCH COORDS
          </button>
        </div>

        {/* Drawer Body */}
        <div className="cw-body">
          {activeTab === "review" ? (
            <>
              {items.length === 0 ? (
                <p className="cw-empty">
                  Your bag is empty. Add a piece from the drop to get started.
                </p>
              ) : (
                <div className="cw-items">
                  {items.map((item, index) => {
                    const qty = Number(item.quantity) || 1;
                    const unitPrice = Number(item.price) || 0;
                    const imgSrc =
                      item.image || item.img || item.imageUrl || item.photo || "";

                    return (
                      <div
                        key={`${item.id ?? item.name ?? "piece"}-${item.size ?? "std"}-${index}`}
                        className="cw-item"
                      >
                        <div className="cw-item__img-wrap">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={item.name || item.title || "Clean Waves item"}
                              className="cw-item__img"
                            />
                          ) : (
                            <span className="cw-item__placeholder">NO IMG</span>
                          )}
                        </div>

                        <div className="cw-item__main">
                          <div>
                            <div className="cw-item__top">
                              <span className="cw-item__category">
                                {item.category || "CLEAN WAVES"}
                              </span>
                              <button
                                type="button"
                                className="cw-trash-btn"
                                onClick={() => onRemoveItem?.(index)}
                                aria-label={`Remove ${item.name || "item"}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>

                            <p className="cw-item__name">
                              {item.name || item.title || "Clean Waves Piece"}
                            </p>

                            <div className="cw-item__meta">
                              {item.size && <span>SIZE: {item.size}</span>}
                              <span>PRICE: ₦{unitPrice.toLocaleString()}</span>
                            </div>
                          </div>

                          <div className="cw-qty-row">
                            <div className="cw-qty-box">
                              <button
                                type="button"
                                className="cw-qty-btn"
                                onClick={() => onUpdateQty?.(index, qty - 1)}
                                aria-label="Decrease quantity"
                              >
                                <Minus size={13} />
                              </button>
                              <span className="cw-qty-val">{qty}</span>
                              <button
                                type="button"
                                className="cw-qty-btn"
                                onClick={() => onUpdateQty?.(index, qty + 1)}
                                aria-label="Increase quantity"
                              >
                                <Plus size={13} />
                              </button>
                            </div>

                            {items.length > 1 && index === items.length - 1 && (
                              <button
                                type="button"
                                className="cw-clear-btn"
                                onClick={onClearCart}
                              >
                                CLEAR ALL
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          ) : (
            <div className="cw-coords">
              <div className="cw-field">
                <label htmlFor="cw-name">Full Name</label>
                <input
                  id="cw-name"
                  type="text"
                  placeholder="Bryan Chard"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <div className="cw-field">
                <label htmlFor="cw-phone">Phone Number</label>
                <input
                  id="cw-phone"
                  type="tel"
                  placeholder="+234 8045234578"
                  value={deliveryPhone}
                  onChange={(e) => setDeliveryPhone(e.target.value)}
                  disabled={isLoading}
                />
              </div>

              <div className="cw-field">
                <label htmlFor="cw-address">Delivery Address (Optional)</label>
                <input
                  id="cw-address"
                  type="text"
                  placeholder="City Park, NY, Britty (Optional)"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  disabled={isLoading}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Totals & Primary CTA */}
        {items.length > 0 && (
          <div className="cw-footer">
            <div className="cw-summary-row">
              <span>SUBTOTAL:</span>
              <span>₦{subtotal.toLocaleString()}</span>
            </div>

            {discountAmount > 0 && (
              <div className="cw-summary-row cw-summary-row--discount">
                <span>DISCOUNT:</span>
                <span>-₦{discountAmount.toLocaleString()}</span>
              </div>
            )}

            <div className="cw-summary-row cw-summary-row--total">
              <span>ESTIMATED PAY:</span>
              <span>₦{estimatedPay.toLocaleString()}</span>
            </div>

            <button
              type="button"
              className={`cw-checkout-btn${
                loadingAction === "primary" ? " is-loading" : ""
              }`}
              onClick={handlePrimaryAction}
              disabled={isLoading}
              aria-busy={loadingAction === "primary"}
            >
              {loadingAction === "primary" ? (
                <>
                  <span className="cw-btn-spinner" aria-hidden="true" />
                  <span>OPENING CHECKOUT...</span>
                </>
              ) : (
                <>
                  <ShoppingBag size={15} />
                  <span>
                    {activeTab === "review"
                      ? "PROCEED TO DISPATCH COORDS"
                      : "CONTINUE TO CHECKOUT"}
                  </span>
                </>
              )}
            </button>

            {activeTab === "review" && (
              <button
                type="button"
                className={`cw-direct-btn${
                  loadingAction === "direct" ? " is-loading" : ""
                }`}
                onClick={() => handleGoToCheckout("direct")}
                disabled={isLoading}
                aria-busy={loadingAction === "direct"}
              >
                {loadingAction === "direct" ? (
                  <>
                    <span className="cw-btn-spinner" aria-hidden="true" />
                    <span>OPENING CHECKOUT...</span>
                  </>
                ) : (
                  <>
                    <span>GO STRAIGHT TO CHECKOUT</span>
                    <ArrowRight size={14} />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  );
}