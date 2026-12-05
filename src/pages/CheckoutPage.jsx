import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {
  ArrowLeft,
  CreditCard,
  MessageCircle,
  Lock,
  CheckCircle2,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { auth, db } from "../firebase/config";
import "./CheckoutPage.css";

const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || "";
const PAYSTACK_VERIFY_URL = import.meta.env.VITE_PAYSTACK_VERIFY_URL || "";
const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || "2348000000000";

export default function CheckoutPage({ cart = [], onClearCart }) {
  const navigate = useNavigate();
  const location = useLocation();
  const initialCoords = location.state || {};

  const [user, setUser] = useState(null);
  const [fullName, setFullName] = useState(initialCoords.fullName || "");
  const [phone, setPhone] = useState(initialCoords.phone || "");
  const [deliveryAddress, setDeliveryAddress] = useState(
    initialCoords.deliveryAddress || ""
  );
  const [paymentMethod, setPaymentMethod] = useState("paystack"); // "paystack" | "transfer"
  const [error, setError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [statusText, setStatusText] = useState(""); // text shown inside the loading button
  const [orderSuccess, setOrderSuccess] = useState(null);
  const confirmingRef = useRef(false); // true once Paystack reports a payment

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (currentUser?.displayName) {
        setFullName((prev) => prev || currentUser.displayName);
      }
    });
    return () => unsub();
  }, []);

  const totalUnits = cart.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  const totalAmount = cart.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 1),
    0
  );

  function validateForm() {
    if (cart.length === 0) {
      setError("Your dispatch bag is empty.");
      return false;
    }
    if (!fullName.trim()) {
      setError("Please enter your full name.");
      return false;
    }
    if (!phone.trim()) {
      setError("Please enter your phone number.");
      return false;
    }
    setError("");
    return true;
  }

  function buildOrderItems() {
    return cart.map((item) => {
      const quantity = Number(item.quantity || 1);
      const price = Number(item.price || 0);
      return {
        id: item.id || "",
        name: item.name || item.title || "Clean Waves Piece",
        category: item.category || "Uncategorized",
        size: item.size || "M",
        quantity,
        price,
        lineTotal: price * quantity,
        imageUrl: item.imageUrl || item.image || item.img || item.photo || "",
      };
    });
  }

  async function saveOrderToFirestore({ method, status, reference }) {
    const orderPayload = {
      userId: user?.uid || "guest",
      customerEmail: user?.email || "",
      fullName: fullName.trim(),
      phone: phone.trim(),
      deliveryAddress: deliveryAddress.trim() || "Not provided",
      items: buildOrderItems(),
      totalUnits,
      totalAmount,
      currency: "NGN",
      paymentMethod: method,
      paymentStatus: status,
      reference,
      createdAt: serverTimestamp(),
    };

    const docRef = await addDoc(collection(db, "orders"), orderPayload);
    return docRef.id;
  }

  async function verifyPaymentOnServer(reference) {
    if (!PAYSTACK_VERIFY_URL) {
      return { verified: true, status: "paid" };
    }

    const res = await fetch(PAYSTACK_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reference,
        expectedAmount: totalAmount,
      }),
    });

    if (!res.ok) {
      throw new Error("Payment verification failed on server.");
    }

    const data = await res.json();
    if (!data.verified) {
      throw new Error(data.message || "Transaction could not be verified.");
    }

    return data;
  }

  function buildWhatsAppMessage(reference) {
    const formattedItems = buildOrderItems()
      .map(
        (item, index) =>
          `${index + 1}. *${item.name}*\n` +
          `   • Category: ${item.category}\n` +
          `   • Size: ${item.size} | Qty: ${item.quantity}\n` +
          `   • Unit Price: ₦${item.price.toLocaleString()} | Subtotal: ₦${item.lineTotal.toLocaleString()}`
      )
      .join("\n\n");

    const lines = [
      `*CLEAN WAVES — BANK TRANSFER ORDER ALERT*`,
      `Order Ref: *${reference}*`,
      `Payment Method: *Direct Bank Transfer*`,
      ``,
      `*Customer Details:*`,
      `• Full Name: ${fullName.trim()}`,
      `• Phone Number: ${phone.trim()}`,
      `• Delivery Address: ${deliveryAddress.trim() || "Optional (Not provided)"}`,
      ``,
      `*Product Details (Stock Alert):*`,
      formattedItems,
      ``,
      `*Total Pieces:* ${totalUnits}`,
      `*Total Amount:* *₦${totalAmount.toLocaleString()}*`,
      ``,
      `Please confirm item availability and send the bank transfer account details.`,
    ];

    return encodeURIComponent(lines.join("\n"));
  }

  function handlePaystackCheckout() {
    if (!validateForm()) return;

    if (!window.PaystackPop) {
      setError("Paystack checkout failed to load. Please refresh and try again.");
      return;
    }

    if (!PAYSTACK_PUBLIC_KEY) {
      setError(
        "Paystack public key is missing in .env (VITE_PAYSTACK_PUBLIC_KEY)."
      );
      return;
    }

    setProcessing(true);
    setStatusText("Opening Paystack...");
    const reference = `CW-${crypto.randomUUID()}`;
    const customerEmail = user?.email || "customer@cleanwaves.store";

    const handler = window.PaystackPop.setup({
      key: PAYSTACK_PUBLIC_KEY,
      email: customerEmail,
      amount: Math.round(totalAmount * 100),
      currency: "NGN",
      ref: reference,
      metadata: {
        custom_fields: [
          {
            display_name: "Customer Name",
            variable_name: "customer_name",
            value: fullName.trim(),
          },
          {
            display_name: "Phone Number",
            variable_name: "phone_number",
            value: phone.trim(),
          },
          {
            display_name: "Delivery Address",
            variable_name: "delivery_address",
            value: deliveryAddress.trim() || "Not provided",
          },
        ],
      },
      callback: function (response) {
        const txRef = response.reference || reference;
        confirmingRef.current = true;
        setProcessing(true);
        setStatusText("Confirming your payment...");

        verifyPaymentOnServer(txRef)
          .then((verification) =>
            saveOrderToFirestore({
              method: "paystack",
              status: verification.status || "paid",
              reference: txRef,
            })
          )
          .then(() => {
            onClearCart?.();
            setOrderSuccess({
              method: "Paystack",
              reference: txRef,
              total: totalAmount,
              whatsappUrl: null,
            });
          })
          .catch((err) => {
            console.error("Paystack order completion error:", err);
            setError(
              `Payment ref ${txRef} needs confirmation (${err.message}). Contact support with your reference.`
            );
          })
          .finally(() => {
            confirmingRef.current = false;
            setProcessing(false);
            setStatusText("");
          });
      },
      onClose: function () {
        // Popup closes after a successful payment too; keep loading while confirming
        if (confirmingRef.current) return;
        setProcessing(false);
        setStatusText("");
      },
    });

    handler.openIframe();
  }

  async function handleBankTransferWhatsApp() {
    if (!validateForm()) return;

    setProcessing(true);
    setStatusText("Preparing WhatsApp order...");
    const reference = `CW-WA-${crypto.randomUUID()}`;

    try {
      await saveOrderToFirestore({
        method: "bank_transfer_whatsapp",
        status: "pending_transfer",
        reference,
      });

      const encodedText = buildWhatsAppMessage(reference);
      const cleanPhone = WHATSAPP_NUMBER.replace(/\D/g, "");
      const whatsappUrl = `https://wa.me/${cleanPhone}?text=${encodedText}`;

      onClearCart?.();
      setOrderSuccess({
        method: "Bank Transfer (WhatsApp)",
        reference,
        total: totalAmount,
        whatsappUrl,
      });

      const popup = window.open(whatsappUrl, "_blank", "noopener,noreferrer");
      if (!popup) {
        window.location.assign(whatsappUrl);
      }
    } catch (err) {
      console.error("WhatsApp order error:", err);
      setError(
        "Could not prepare your order. Please check your connection and try again."
      );
    } finally {
      setProcessing(false);
      setStatusText("");
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (processing) return; // block double clicks
    if (paymentMethod === "paystack") {
      handlePaystackCheckout();
    } else {
      handleBankTransferWhatsApp();
    }
  }

  /* ---------------- Success screen ---------------- */
  if (orderSuccess) {
    return (
      <section className="dsp-success">
        <CheckCircle2 size={48} className="dsp-success__icon" />
        <h1>Dispatch Order Logged</h1>
        <p className="dsp-success__ref">
          Reference: <strong>{orderSuccess.reference}</strong> · Method:{" "}
          <strong>{orderSuccess.method}</strong>
        </p>
        <p className="dsp-success__text">
          {orderSuccess.method === "Paystack"
            ? "Your payment was received and your pieces are queued for dispatch."
            : "Your full order details were prepared for WhatsApp so the admin can confirm stock and share transfer details."}
        </p>

        <div className="dsp-success__actions">
          {orderSuccess.whatsappUrl && (
            <a
              href={orderSuccess.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="dsp-btn dsp-btn--auto"
            >
              <span>Open WhatsApp</span>
              <ExternalLink size={15} />
            </a>
          )}

          <button
            type="button"
            className={`dsp-btn dsp-btn--auto ${
              orderSuccess.whatsappUrl ? "dsp-btn--ghost" : ""
            }`}
            onClick={() => navigate("/")}
          >
            Back to Storefront
          </button>
        </div>
      </section>
    );
  }

  /* ---------------- Checkout screen ---------------- */
  return (
    <section className="dsp-checkout">
      <button type="button" className="dsp-back" onClick={() => navigate(-1)}>
        <ArrowLeft size={18} />
        <span>Back</span>
      </button>

      <h1 className="dsp-title">Dispatch Checkout</h1>
      <p className="dsp-subtitle">
        Enter your dispatch information and choose how you want to complete
        payment.
      </p>

      {cart.length === 0 ? (
        <div className="dsp-empty">
          <p>Your dispatch bag is currently empty.</p>
          <button
            type="button"
            className="dsp-btn dsp-btn--auto"
            onClick={() => navigate("/")}
          >
            Browse Drops
          </button>
        </div>
      ) : (
        <div className="dsp-grid">
          {/* Left column: details + payment */}
          <form onSubmit={handleSubmit} className="dsp-card dsp-form">
            <h2 className="dsp-heading">1. Personal & Dispatch Details</h2>

            {error && (
              <p className="dsp-error" role="alert">
                {error}
              </p>
            )}

            <div className="dsp-field">
              <label htmlFor="checkout-name" className="dsp-label">
                Full Name *
              </label>
              <input
                id="checkout-name"
                type="text"
                className="dsp-input"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={processing}
                required
              />
            </div>

            <div className="dsp-field">
              <label htmlFor="checkout-phone" className="dsp-label">
                Phone Number *
              </label>
              <input
                id="checkout-phone"
                type="tel"
                className="dsp-input"
                placeholder="e.g. 0801 234 5678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={processing}
                required
              />
            </div>

            <div className="dsp-field">
              <label htmlFor="checkout-address" className="dsp-label">
                Delivery Address{" "}
                <span className="dsp-optional">(Optional)</span>
              </label>
              <textarea
                id="checkout-address"
                rows={3}
                className="dsp-input"
                placeholder="Street, city, landmark (optional)"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                disabled={processing}
              />
            </div>

            <h2 className="dsp-heading dsp-heading--spaced">2. Payment Method</h2>

            <div className="dsp-methods">
              <button
                type="button"
                className={`dsp-method ${
                  paymentMethod === "paystack" ? "is-active" : ""
                }`}
                onClick={() => setPaymentMethod("paystack")}
                disabled={processing}
              >
                <CreditCard size={20} className="dsp-method__icon" />
                <div>
                  <strong>Pay with Paystack</strong>
                  <span>
                    Instant checkout via Paystack bank transfer, card, or USSD.
                  </span>
                </div>
              </button>

              <button
                type="button"
                className={`dsp-method dsp-method--transfer ${
                  paymentMethod === "transfer" ? "is-active" : ""
                }`}
                onClick={() => setPaymentMethod("transfer")}
                disabled={processing}
              >
                <MessageCircle
                  size={20}
                  className="dsp-method__icon dsp-method__icon--green"
                />
                <div>
                  <strong>Bank Transfer (Confirm on WhatsApp)</strong>
                  <span>
                    Sends your full product & order summary to Clean Waves on
                    WhatsApp so stock is flagged immediately.
                  </span>
                </div>
              </button>
            </div>

            <button
              type="submit"
              className={`dsp-btn dsp-btn--submit ${processing ? "is-loading" : ""}`}
              disabled={processing}
              aria-busy={processing}
            >
              {processing ? (
                <>
                  <span className="dsp-spinner" aria-hidden="true" />
                  <span>{statusText || "Processing..."}</span>
                </>
              ) : paymentMethod === "paystack" ? (
                <>
                  <Lock size={16} />
                  <span>Pay ₦{totalAmount.toLocaleString()} with Paystack</span>
                </>
              ) : (
                <>
                  <MessageCircle size={17} />
                  <span>Send Order to WhatsApp for Transfer</span>
                </>
              )}
            </button>
          </form>

          {/* Right column: bag summary */}
          <aside className="dsp-card dsp-summary">
            <h2 className="dsp-heading">Dispatch Bag Summary ({totalUnits})</h2>

            <div className="dsp-items">
              {cart.map((item, idx) => {
                const qty = Number(item.quantity || 1);
                const price = Number(item.price || 0);
                const imgSrc =
                  item.imageUrl || item.image || item.img || item.photo || "";

                return (
                  <div
                    key={`${item.id || item.name}-${item.size || "M"}-${idx}`}
                    className="dsp-item"
                  >
                    <div className="dsp-item__main">
                      {imgSrc && (
                        <img
                          src={imgSrc}
                          alt={item.name}
                          className="dsp-item__img"
                        />
                      )}
                      <div>
                        <strong className="dsp-item__name">{item.name}</strong>
                        <span className="dsp-item__meta">
                          {item.category ? `${item.category} · ` : ""}Size:{" "}
                          {item.size || "M"} · Qty: {qty}
                        </span>
                      </div>
                    </div>
                    <span className="dsp-item__price">
                      ₦{(price * qty).toLocaleString()}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="dsp-total">
              <span>Total</span>
              <span>₦{totalAmount.toLocaleString()}</span>
            </div>

            <div className="dsp-note">
              <ShieldCheck size={16} />
              <span>
                Small-batch items are reserved once payment is initiated.
              </span>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
