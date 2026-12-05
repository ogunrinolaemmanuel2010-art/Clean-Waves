import { useEffect, useRef, useState } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  onSnapshot,
  deleteDoc,
  doc,
  serverTimestamp,
  orderBy,
  query,
} from "firebase/firestore";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  Trash2,
  Plus,
  LogOut,
  Pencil,
  Camera,
  Upload,
  X,
  Eye,
  EyeOff,
  Package,
  ShoppingBag,
  Phone,
  MapPin,
  CreditCard,
  MessageCircle,
  Search,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
} from "lucide-react";
import { adminAuth, adminDb } from "../firebase/config";
import "./AdminPage.css";

const ALL_SIZES = ["S", "M", "L", "XL"];
const ADMIN_EMAIL =
  import.meta.env.VITE_ADMIN_EMAIL || "Clean.Waves@outlook.com";

const STATUS_LABELS = {
  pending_transfer: "PENDING TRANSFER",
  paid: "PAID",
  dispatched: "DISPATCHED",
  cancelled: "CANCELLED",
};

const ORDER_FILTERS = [
  { id: "all", label: "All" },
  { id: "paid", label: "Paid" },
  { id: "pending_transfer", label: "Pending Transfer" },
  { id: "dispatched", label: "Dispatched" },
  { id: "cancelled", label: "Cancelled" },
];

function compressImageToDataUrl(file, maxWidth = 800, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

// Does an order match what the admin typed? Every word must match somewhere.
function orderMatchesSearch(order, rawTerm) {
  const term = rawTerm.trim().toLowerCase();
  if (!term) return true;

  const itemNames = (order.items || []).map((i) => i.name || "").join(" ");
  const haystack = [
    order.reference,
    order.id,
    order.fullName,
    order.phone,
    order.customerEmail,
    order.email,
    order.deliveryAddress,
    order.paymentMethod === "paystack" ? "paystack" : "whatsapp transfer",
    STATUS_LABELS[order.paymentStatus],
    itemNames,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const phoneDigits = String(order.phone || "").replace(/\D/g, "");

  return term.split(/\s+/).every((word) => {
    if (haystack.includes(word)) return true;
    const wordDigits = word.replace(/\D/g, "");
    return wordDigits.length >= 3 && phoneDigits.includes(wordDigits);
  });
}

export default function AdminPage() {
  const [adminUser, setAdminUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminEmailInput, setAdminEmailInput] = useState("");
  const [adminPasswordInput, setAdminPasswordInput] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState("products"); // "products" | "orders"

  const [products, setProducts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [sizes, setSizes] = useState(["S", "M", "L", "XL"]);
  const [saving, setSaving] = useState(false);

  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [orderFilter, setOrderFilter] = useState("all"); // "all" | "paid" | "pending_transfer" | "dispatched" | "cancelled"
  const [orderSearch, setOrderSearch] = useState("");
  const [orderSort, setOrderSort] = useState("newest"); // "newest" | "oldest"
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const formCardRef = useRef(null);

  const isAdmin =
    Boolean(adminUser?.email) &&
    adminUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  // Listen strictly to adminAuth (isolated from storefront customer auth)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(adminAuth, (currentUser) => {
      setAdminUser(currentUser);
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  // Live products listener for authenticated admin
  useEffect(() => {
    if (!isAdmin) return;

    const q = query(collection(adminDb, "products"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setProducts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
    return unsubscribe;
  }, [isAdmin]);

  // Live orders listener for authenticated admin
  useEffect(() => {
    if (!isAdmin) return;

    const q = query(collection(adminDb, "orders"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setOrders(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setOrdersLoading(false);
      },
      (err) => {
        console.error("Failed to load orders:", err);
        setOrdersLoading(false);
      }
    );
    return unsubscribe;
  }, [isAdmin]);

  async function handleAdminSignIn(e) {
    e.preventDefault();
    setAuthError("");
    setSigningIn(true);

    try {
      const cleanEmail = adminEmailInput.trim().toLowerCase();
      if (cleanEmail !== ADMIN_EMAIL.toLowerCase()) {
        setAuthError("Access denied. Only the store admin email can sign in here.");
        setSigningIn(false);
        return;
      }

      await signInWithEmailAndPassword(adminAuth, cleanEmail, adminPasswordInput);
      setAdminEmailInput("");
      setAdminPasswordInput("");
    } catch (err) {
      if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/user-not-found" ||
        err.code === "auth/wrong-password"
      ) {
        setAuthError("Invalid admin email or password.");
      } else if (!navigator.onLine || err.code === "auth/network-request-failed") {
        setAuthError("No internet connection. Please connect and try again.");
      } else {
        setAuthError("Unable to sign in as admin. Please try again.");
      }
    } finally {
      setSigningIn(false);
    }
  }

  async function handleAdminLogout() {
    await signOut(adminAuth);
  }

  function toggleSize(size) {
    setSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setPrice("");
    setCategory("");
    setImageUrl("");
    setSizes(["S", "M", "L", "XL"]);
  }

  function handleStartEdit(item) {
    setActiveTab("products");
    setEditingId(item.id);
    setName(item.name || "");
    setPrice(item.price ?? "");
    setCategory(item.category || "");
    setImageUrl(item.imageUrl || "");
    setSizes(
      Array.isArray(item.sizes) && item.sizes.length > 0
        ? item.sizes
        : ["S", "M", "L", "XL"]
    );
    setTimeout(() => {
      formCardRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 50);
  }

  async function handleImageFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressedDataUrl = await compressImageToDataUrl(file);
      setImageUrl(compressedDataUrl);
    } catch (err) {
      alert("Error processing image: " + err.message);
    } finally {
      e.target.value = "";
    }
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    if (!isAdmin || sizes.length === 0) return;

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        price: Number(price),
        category: category.trim(),
        imageUrl: imageUrl.trim(),
        sizes,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(adminDb, "products", editingId), payload);
      } else {
        await addDoc(collection(adminDb, "products"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }

      resetForm();
    } catch (err) {
      alert(
        (editingId ? "Error updating product: " : "Error adding product: ") +
          err.message
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(adminDb, "products", id));
      if (editingId === id) {
        resetForm();
      }
    } catch (err) {
      alert("Error deleting product: " + err.message);
    }
  }

  async function handleOrderStatusChange(orderId, newStatus) {
    if (!isAdmin) return;
    setUpdatingOrderId(orderId);
    try {
      await updateDoc(doc(adminDb, "orders", orderId), {
        paymentStatus: newStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error("Order status update error:", err);
      alert("Could not update order status: " + err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  }

  async function handleDeleteOrder(order) {
    if (!isAdmin) return;
    const currentStatus = order.paymentStatus || "pending_transfer";
    if (currentStatus === "paid" || currentStatus === "dispatched") {
      alert("Paid or dispatched orders cannot be deleted.");
      return;
    }

    const confirmed = window.confirm(
      `Delete order ${order.reference || order.id} for ${
        order.fullName || "this customer"
      }? This cannot be undone.`
    );
    if (!confirmed) return;

    setUpdatingOrderId(order.id);
    try {
      await deleteDoc(doc(adminDb, "orders", order.id));
    } catch (err) {
      console.error("Error deleting order:", err);
      alert("Could not delete order: " + err.message);
    } finally {
      setUpdatingOrderId(null);
    }
  }

  function handlePaidToggle(order, checked) {
    handleOrderStatusChange(order.id, checked ? "paid" : "pending_transfer");
  }

  function handleDispatchedToggle(order, checked) {
    handleOrderStatusChange(order.id, checked ? "dispatched" : "paid");
  }

  function handleCancelledToggle(order, checked) {
    handleOrderStatusChange(order.id, checked ? "cancelled" : "pending_transfer");
  }

  const searchedOrders = orders.filter((order) =>
    orderMatchesSearch(order, orderSearch)
  );

  const statusCounts = {
    all: searchedOrders.length,
    paid: searchedOrders.filter((o) => o.paymentStatus === "paid").length,
    pending_transfer: searchedOrders.filter(
      (o) => (o.paymentStatus || "pending_transfer") === "pending_transfer"
    ).length,
    dispatched: searchedOrders.filter((o) => o.paymentStatus === "dispatched")
      .length,
    cancelled: searchedOrders.filter((o) => o.paymentStatus === "cancelled")
      .length,
  };

  const filteredOrders = searchedOrders.filter((order) => {
    if (orderFilter === "all") return true;
    return (order.paymentStatus || "pending_transfer") === orderFilter;
  });

  const visibleOrders =
    orderSort === "oldest" ? [...filteredOrders].reverse() : filteredOrders;

  const hasActiveOrderFilters =
    orderSearch.trim() !== "" || orderFilter !== "all";

  function clearOrderFilters() {
    setOrderSearch("");
    setOrderFilter("all");
  }

  if (authLoading) {
    return (
      <div className="container admin-section admin-section--auth">
        <div className="admin-card admin-card--auth">
          <p className="admin-muted">Checking admin session...</p>
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <div className="container admin-section admin-section--auth">
        <div className="admin-card admin-card--auth">
          <h2 className="admin-heading">Admin Access</h2>
          <p className="admin-muted admin-auth-sub">
            Sign in with your admin email to manage products and orders.
          </p>

          {authError && (
            <p className="admin-error" role="alert">
              {authError}
            </p>
          )}

          <form className="admin-form" onSubmit={handleAdminSignIn}>
            <label htmlFor="admin-email">Admin Email</label>
            <input
              id="admin-email"
              type="email"
              className="auth-input"
              placeholder="admin@cleanwaves.com"
              value={adminEmailInput}
              onChange={(e) => setAdminEmailInput(e.target.value)}
              disabled={signingIn}
              required
            />

            <label htmlFor="admin-password">Password</label>
            <div className="admin-password-wrap">
              <input
                id="admin-password"
                type={showAdminPassword ? "text" : "password"}
                className="auth-input"
                placeholder="••••••••"
                value={adminPasswordInput}
                onChange={(e) => setAdminPasswordInput(e.target.value)}
                disabled={signingIn}
                required
              />
              <button
                type="button"
                className="admin-eye-btn"
                onClick={() => setShowAdminPassword((prev) => !prev)}
                aria-label={showAdminPassword ? "Hide password" : "Show password"}
              >
                {showAdminPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            <button
              type="submit"
              className={`auth-submit${signingIn ? " is-loading" : ""}`}
              disabled={signingIn}
              aria-busy={signingIn}
            >
              {signingIn ? (
                <>
                  <span className="admin-spinner" aria-hidden="true" />
                  <span>Signing In...</span>
                </>
              ) : (
                <span>Sign In as Admin</span>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container admin-section admin-section--auth">
        <div className="admin-card admin-card--auth">
          <h2 className="admin-heading">Restricted Area</h2>
          <p className="admin-muted admin-auth-sub">
            Signed in as {adminUser.email}. Only the store admin can manage the
            store.
          </p>
          <button type="button" className="auth-submit" onClick={handleAdminLogout}>
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <section className="container admin-section">
      <div className="admin-shell">
        <div className="admin-header">
          <div>
            <h1 className="admin-title">Clean Waves Admin Panel</h1>
            <div className="admin-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "products"}
                className={`admin-tab-btn ${activeTab === "products" ? "is-active" : ""}`}
                onClick={() => setActiveTab("products")}
              >
                <Package size={16} />
                <span>Products ({products.length})</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "orders"}
                className={`admin-tab-btn ${activeTab === "orders" ? "is-active" : ""}`}
                onClick={() => setActiveTab("orders")}
              >
                <ShoppingBag size={16} />
                <span>Orders ({orders.length})</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            className="icon-btn"
            onClick={handleAdminLogout}
            title="Log out"
          >
            <span>Log out</span> <LogOut size={16} />
          </button>
        </div>

        {activeTab === "products" ? (
          <div className="admin-grid">
            <div className="admin-card" ref={formCardRef}>
              <div className="admin-card-head">
                <h2 className="admin-heading">
                  {editingId ? "Edit Clothing Item" : "New Clothing Item"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={resetForm}
                    title="Cancel edit"
                  >
                    <X size={15} /> <span>Cancel</span>
                  </button>
                )}
              </div>

              <form className="admin-form" onSubmit={handleSaveProduct}>
                <label htmlFor="p-name">Product Name</label>
                <input
                  id="p-name"
                  className="auth-input"
                  placeholder="e.g. Heavyweight Boxy Tee"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={saving}
                  required
                />

                <label htmlFor="p-price">Price (₦ Naira)</label>
                <input
                  id="p-price"
                  type="number"
                  className="auth-input"
                  placeholder="e.g. 25000"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  disabled={saving}
                  required
                />

                <label htmlFor="p-category">Category</label>
                <input
                  id="p-category"
                  type="text"
                  className="auth-input"
                  placeholder="e.g. Tops, Bottoms, Hoodies, Caps"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  disabled={saving}
                  required
                />

                <label htmlFor="p-image">Image URL or Photo</label>
                <input
                  id="p-image"
                  type="text"
                  className="auth-input"
                  placeholder="Paste image URL or use Upload / Camera below"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  disabled={saving}
                  required
                />

                <div className="admin-upload-row">
                  <button
                    type="button"
                    className="admin-ghost-btn"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={saving}
                  >
                    <Upload size={15} /> <span>Upload File</span>
                  </button>

                  <button
                    type="button"
                    className="admin-ghost-btn"
                    onClick={() => cameraInputRef.current?.click()}
                    disabled={saving}
                  >
                    <Camera size={15} /> <span>Take Photo</span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFile}
                  hidden
                />

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleImageFile}
                  hidden
                />

                {imageUrl && (
                  <div className="admin-preview-wrap">
                    <img src={imageUrl} alt="Preview" className="admin-preview" />
                  </div>
                )}

                <span className="admin-label">Sizes</span>
                <div className="size-checkboxes">
                  {ALL_SIZES.map((size) => (
                    <button
                      type="button"
                      key={size}
                      className={`size-pill-toggle ${sizes.includes(size) ? "active" : ""}`}
                      onClick={() => toggleSize(size)}
                      aria-pressed={sizes.includes(size)}
                      disabled={saving}
                    >
                      {size}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  className={`auth-submit${saving ? " is-loading" : ""}`}
                  disabled={saving}
                  aria-busy={saving}
                >
                  {saving ? (
                    <>
                      <span className="admin-spinner" aria-hidden="true" />
                      <span>{editingId ? "Updating..." : "Publishing..."}</span>
                    </>
                  ) : (
                    <>
                      {editingId ? <Pencil size={17} /> : <Plus size={18} />}
                      <span>{editingId ? "Update Product" : "Publish Product"}</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            <div className="admin-card">
              <h2 className="admin-heading admin-heading--list">
                Live Products ({products.length})
              </h2>

              <div className="admin-product-list">
                {products.length === 0 && (
                  <p className="admin-muted">
                    No products yet. Add your first item on the left.
                  </p>
                )}

                {products.map((item) => (
                  <div key={item.id} className="admin-product-row">
                    <div className="admin-product-info">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="admin-thumb"
                      />
                      <div>
                        <strong>{item.name}</strong>
                        <div className="admin-product-meta">
                          {item.category ? `${item.category} · ` : ""}₦
                          {Number(item.price).toLocaleString()} ·{" "}
                          {item.sizes?.join(", ")}
                        </div>
                      </div>
                    </div>

                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="icon-btn icon-btn--square"
                        onClick={() => handleStartEdit(item)}
                        aria-label="Edit product"
                        title="Edit product"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        type="button"
                        className="icon-btn icon-btn--square icon-btn--danger"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete product"
                        title="Delete product"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="admin-card">
            <div className="admin-orders-header">
              <div>
                <h2 className="admin-heading">
                  Customer Orders ({visibleOrders.length})
                </h2>
                <p className="admin-orders-subtitle">
                  See exact items, sizes, quantities, delivery addresses, and
                  payment methods for every order.
                </p>
              </div>
            </div>

            {/* ---------- Search + filters ---------- */}
            <div className="admin-toolbar">
              <div className="admin-search">
                <Search size={17} className="admin-search__icon" aria-hidden="true" />
                <input
                  type="search"
                  className="admin-search__input"
                  placeholder="Search by name, phone, reference, product, address..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  aria-label="Search orders"
                />
                {orderSearch && (
                  <button
                    type="button"
                    className="admin-search__clear"
                    onClick={() => setOrderSearch("")}
                    aria-label="Clear search"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className="admin-sort-btn"
                onClick={() =>
                  setOrderSort((prev) => (prev === "newest" ? "oldest" : "newest"))
                }
                title="Change sort order"
              >
                {orderSort === "newest" ? (
                  <ArrowDownWideNarrow size={16} />
                ) : (
                  <ArrowUpNarrowWide size={16} />
                )}
                <span>{orderSort === "newest" ? "Newest first" : "Oldest first"}</span>
              </button>
            </div>

            <div className="admin-orders-filters">
              {ORDER_FILTERS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className={`admin-filter-btn ${orderFilter === tab.id ? "is-active" : ""}`}
                  onClick={() => setOrderFilter(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="admin-filter-count">{statusCounts[tab.id]}</span>
                </button>
              ))}
            </div>

            <div className="admin-results-bar" role="status" aria-live="polite">
              <span>
                Showing <strong>{visibleOrders.length}</strong> of{" "}
                <strong>{orders.length}</strong> orders
              </span>
              {hasActiveOrderFilters && (
                <button
                  type="button"
                  className="admin-link-btn"
                  onClick={clearOrderFilters}
                >
                  Clear search &amp; filters
                </button>
              )}
            </div>

            {ordersLoading ? (
              <p className="admin-muted">Loading orders...</p>
            ) : visibleOrders.length === 0 ? (
              <div className="admin-empty">
                <Search size={22} aria-hidden="true" />
                <p>
                  {hasActiveOrderFilters
                    ? "No orders match your search or filter."
                    : "No orders yet."}
                </p>
                {hasActiveOrderFilters && (
                  <button
                    type="button"
                    className="admin-ghost-btn"
                    onClick={clearOrderFilters}
                  >
                    Clear search &amp; filters
                  </button>
                )}
              </div>
            ) : (
              <div className="admin-orders-list">
                {visibleOrders.map((order) => {
                  const status = order.paymentStatus || "pending_transfer";
                  const isConfirmed = status === "paid" || status === "dispatched";
                  const canDelete =
                    status === "pending_transfer" || status === "cancelled";
                  const isUpdating = updatingOrderId === order.id;
                  const createdLabel = order.createdAt?.toDate
                    ? order.createdAt.toDate().toLocaleString()
                    : "Recent";
                  const customerEmail = order.customerEmail || order.email;

                  return (
                    <article
                      key={order.id}
                      className={`admin-order-card${isUpdating ? " is-updating" : ""}`}
                    >
                      <div className="admin-order-top">
                        <div>
                          <strong className="admin-order-ref">
                            {order.reference || order.id}
                          </strong>
                          <span className="admin-order-date">{createdLabel}</span>
                        </div>

                        <div className="admin-row-actions">
                          <span
                            className={`admin-status-badge ${
                              isConfirmed ? "is-paid" : "is-pending"
                            }`}
                          >
                            {order.paymentMethod === "paystack" ? (
                              <CreditCard size={13} />
                            ) : (
                              <MessageCircle size={13} />
                            )}
                            {STATUS_LABELS[status] ||
                              status.replace(/_/g, " ").toUpperCase()}
                          </span>

                          {canDelete && (
                            <button
                              type="button"
                              className="icon-btn icon-btn--square icon-btn--danger"
                              onClick={() => handleDeleteOrder(order)}
                              disabled={isUpdating}
                              aria-label={`Delete order ${order.reference || order.id}`}
                              title="Delete pending or cancelled order"
                            >
                              <Trash2 size={17} />
                            </button>
                          )}
                        </div>
                      </div>

                      <div
                        className="admin-status-checks"
                        role="group"
                        aria-label={`Status for order ${order.reference || order.id}`}
                      >
                        <label
                          className={`admin-check${isUpdating ? " is-disabled" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={isConfirmed}
                            disabled={isUpdating}
                            onChange={(e) => handlePaidToggle(order, e.target.checked)}
                          />
                          <span className="admin-check__box" aria-hidden="true" />
                          <span className="admin-check__text">Paid</span>
                        </label>

                        <label
                          className={`admin-check${isUpdating ? " is-disabled" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={status === "dispatched"}
                            disabled={isUpdating}
                            onChange={(e) =>
                              handleDispatchedToggle(order, e.target.checked)
                            }
                          />
                          <span className="admin-check__box" aria-hidden="true" />
                          <span className="admin-check__text">Dispatched</span>
                        </label>

                        <label
                          className={`admin-check${isUpdating ? " is-disabled" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={status === "cancelled"}
                            disabled={isUpdating}
                            onChange={(e) =>
                              handleCancelledToggle(order, e.target.checked)
                            }
                          />
                          <span className="admin-check__box" aria-hidden="true" />
                          <span className="admin-check__text">Cancelled</span>
                        </label>

                        {isUpdating && (
                          <span className="admin-saving">
                            <span className="admin-spinner" aria-hidden="true" />
                            Saving...
                          </span>
                        )}
                      </div>

                      <div className="admin-order-customer">
                        <span>
                          <strong>Customer:</strong> {order.fullName || "—"}
                        </span>
                        {customerEmail && (
                          <span>
                            <strong>Email:</strong> {customerEmail}
                          </span>
                        )}
                        <span>
                          <Phone size={14} /> {order.phone || "—"}
                        </span>
                        <span>
                          <MapPin size={14} /> {order.deliveryAddress || "—"}
                        </span>
                      </div>

                      <div className="admin-order-items">
                        {(order.items || []).map((item, idx) => (
                          <div
                            key={`${order.id}-${item.id || idx}-${item.size || "s"}`}
                            className="admin-order-item-row"
                          >
                            <div className="admin-order-item-left">
                              {item.imageUrl && (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="admin-order-item-img"
                                />
                              )}
                              <div>
                                <strong>{item.name}</strong>
                                <div className="admin-order-item-meta">
                                  Size: <strong>{item.size || "—"}</strong> · Qty:{" "}
                                  <strong>{item.quantity || 1}</strong> · Unit: ₦
                                  {Number(item.price || 0).toLocaleString()}
                                </div>
                              </div>
                            </div>

                            <div className="admin-order-item-total">
                              ₦
                              {(
                                Number(item.price || 0) * Number(item.quantity || 1)
                              ).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="admin-order-footer">
                        <span>
                          Method:{" "}
                          <strong>
                            {order.paymentMethod === "paystack"
                              ? "Paystack"
                              : "WhatsApp Transfer"}
                          </strong>
                        </span>
                        <span className="admin-order-total">
                          Total: ₦{Number(order.totalAmount || 0).toLocaleString()}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
