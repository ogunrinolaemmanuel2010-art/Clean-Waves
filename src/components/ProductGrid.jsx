import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { db } from "../firebase/config";
import { useAuth } from "../context/AuthContext";
import { Loader2, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import "./ProductGrid.css";

export default function ProductGrid({
  onAddToCart,
  onRequireAuth,
  searchQuery = "",
  onClearSearch,
}) {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [selectedSizes, setSelectedSizes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [retryCount, setRetryCount] = useState(0);
  const [addedId, setAddedId] = useState(null);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      setError(
        "No internet connection. Connect to the internet, refresh this page, and try again."
      );
      setLoading(false);
    };

    const handleOnline = () => {
      setIsOffline(false);
      setError(null);
      setLoading(true);
      setRetryCount((prev) => prev + 1);
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  useEffect(() => {
    if (!navigator.onLine) {
      setIsOffline(true);
      setError(
        "No internet connection. Connect to the internet, refresh this page, and try again."
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const q = query(collection(db, "products"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.metadata.fromCache && !navigator.onLine) {
          setError(
            "No internet connection. Connect to the internet, refresh this page, and try again."
          );
          setLoading(false);
          return;
        }
        setProducts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error("Firestore products error:", err);
        setError(
          !navigator.onLine
            ? "No internet connection. Connect to the internet, refresh this page, and try again."
            : "Unable to load products right now. Please refresh the page and try again."
        );
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [retryCount]);

  function markAdded(productId) {
    setAddedId(productId);
    setTimeout(() => {
      setAddedId((current) => (current === productId ? null : current));
    }, 1500);
  }

  function handleAddClick(product) {
    const chosenSize = selectedSizes[product.id] || product.sizes?.[0] || "M";

    if (!user) {
      onRequireAuth(() => {
        onAddToCart(product, chosenSize);
        markAdded(product.id);
      });
      return;
    }

    onAddToCart(product, chosenSize);
    markAdded(product.id);
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredProducts = normalizedQuery
    ? products.filter((product) =>
        String(product.name || "").toLowerCase().includes(normalizedQuery)
      )
    : products;

  return (
    <section className="container collection-section" id="collection">
      {loading ? (
        <div className="collection-loading" role="status" aria-live="polite">
          <Loader2 className="loading-spinner-icon" size={20} aria-hidden="true" />
          <span style={{ textAlign: "center" }}>Loading collection...</span>
        </div>
      ) : error || isOffline ? (
        <div style={{ color: "var(--text-muted)", textAlign: "center" }} role="alert">
          <p>
            {error ||
              "No internet connection. Connect to the internet, refresh this page, and try again."}
          </p>
          <button
            type="button"
            className="add-bag-btn"
            style={{
              width: "auto",
              marginTop: "0.75rem",
              padding: "0.6rem 1.25rem",
              textAlign: "center",
            }}
            onClick={() => {
              if (!navigator.onLine) {
                setError(
                  "Still offline. Please check your internet connection and try again."
                );
                return;
              }
              setRetryCount((prev) => prev + 1);
            }}
          >
            Try Again
          </button>
        </div>
      ) : products.length === 0 ? (
        <p style={{ color: "var(--text-muted)" }}>
          No items published yet. Check back soon for the latest drop.
        </p>
      ) : filteredProducts.length === 0 ? (
        <div
          style={{
            color: "var(--text-muted)",
            textAlign: "center",
            padding: "2rem 0",
          }}
        >
          <p>No pieces found matching "{searchQuery}".</p>
          {onClearSearch && (
            <button
              type="button"
              className="add-bag-btn"
              style={{
                width: "auto",
                marginTop: "0.75rem",
                padding: "0.6rem 1.25rem",
              }}
              onClick={onClearSearch}
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <div className="product-grid">
          {filteredProducts.map((product) => {
            const activeSize =
              selectedSizes[product.id] || product.sizes?.[0] || "M";
            const isAdded = addedId === product.id;

            return (
              <article key={product.id} className="product-card">
                <div className="product-img-wrap">
                  <img src={product.imageUrl} alt={product.name} />
                </div>

                <div className="product-body">
                  {product.category && (
                    <span
                      className="product-category"
                      style={{
                        display: "block",
                        fontSize: "0.72rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.1em",
                        color: "var(--text-muted, #a1a1aa)",
                        marginBottom: "4px",
                      }}
                    >
                      {product.category}
                    </span>
                  )}

                  <div className="product-meta">
                    <h3 className="product-name">{product.name}</h3>
                    <span className="product-price">
                      ₦{Number(product.price).toLocaleString()}
                    </span>
                  </div>

                  <div className="product-sizes">
                    {product.sizes?.map((size) => (
                      <button
                        key={size}
                        type="button"
                        className={`size-btn ${
                          activeSize === size ? "selected" : ""
                        }`}
                        onClick={() =>
                          setSelectedSizes((prev) => ({
                            ...prev,
                            [product.id]: size,
                          }))
                        }
                      >
                        {size}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    className={`add-bag-btn ${isAdded ? "is-added" : ""}`}
                    onClick={() => handleAddClick(product)}
                    aria-live="polite"
                  >
                    {isAdded ? "Added to Cart ✓" : "Add to Cart"}
                  </button>

                  <Link
                    to={`/product/${product.id}`}
                    className="view-product-link"
                  >
                    <span>View Product</span>
                    <ArrowUpRight size={15} strokeWidth={2} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}