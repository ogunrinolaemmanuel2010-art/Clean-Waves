import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { ArrowLeft, ShoppingBag, Check } from "lucide-react";
import { auth, db } from "../firebase/config";
import "../pages/ProductDetailPage.css";

export default function ProductDetailPage({ onAddToCart, onRequireAuth, onOpenBag }) {
    const { id } = useParams();
    const navigate = useNavigate();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedSize, setSelectedSize] = useState("");
    const [quantity, setQuantity] = useState(1);
    const [user, setUser] = useState(null);
    const [addedFeedback, setAddedFeedback] = useState(false);

    useEffect(() => {
        const unsub = onAuthStateChanged(auth, (currentUser) => {
            setUser(currentUser);
        });
        return () => unsub();
    }, []);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "smooth" });

        async function fetchProduct() {
            setLoading(true);
            try {
                const snap = await getDoc(doc(db, "products", id));
                if (snap.exists()) {
                    const data = { id: snap.id, ...snap.data() };
                    setProduct(data);
                    if (Array.isArray(data.sizes) && data.sizes.length > 0) {
                        setSelectedSize(data.sizes[0]);
                    }
                } else {
                    setProduct(null);
                }
            } catch (err) {
                console.error("Error fetching product:", err);
                setProduct(null);
            } finally {
                setLoading(false);
            }
        }

        if (id) fetchProduct();
    }, [id]);

    function executeAdd() {
        if (!product) return;
        const sizeToUse = selectedSize || product.sizes?.[0] || "M";
        for (let i = 0; i < quantity; i++) {
            onAddToCart(product, sizeToUse);
        }
        setAddedFeedback(true);
        setTimeout(() => setAddedFeedback(false), 1800);
        // onOpenBag?.();
    }

    function handleAddToBagClick() {
        if (!user && onRequireAuth) {
            onRequireAuth(() => executeAdd());
            return;
        }
        executeAdd();
    }

    if (loading) {
        return (
            <section className="pdp-state pdp-state--loading">
                <p>Loading product details...</p>
            </section>
        );
    }

    if (!product) {
        return (
            <section className="pdp-state pdp-state--empty">
                <h2>Product not found</h2>
                <p className="pdp-state__text">
                    This drop may have sold out or been removed.
                </p>
                <button
                    type="button"
                    className="landingbtn__solid"
                    onClick={() => navigate("/")}
                >
                    Back to Store
                </button>
            </section>
        );
    }

    const imgSrc = product.imageUrl || product.image || product.img || "";
    const availableSizes =
        Array.isArray(product.sizes) && product.sizes.length > 0
            ? product.sizes
            : ["S", "M", "L", "XL"];

    return (
        <section className="pdp">
            {/* Back button */}
            <button type="button" className="pdp__back" onClick={() => navigate(-1)}>
                <ArrowLeft size={18} />
                <span>Back to Collection</span>
            </button>

            {/* Two-column detail layout */}
            <div className="pdp__layout">
                {/* Left: Full Product Image */}
                <div className="pdp__media">
                    <img className="pdp__image" src={imgSrc} alt={product.name} />
                </div>

                {/* Right: Product Info & Controls */}
                <div className="pdp__info">
                    {product.category && (
                        <span className="pdp__category">{product.category}</span>
                    )}

                    <h1 className="pdp__title">{product.name}</h1>

                    <p className="pdp__price">
                        ₦{Number(product.price || 0).toLocaleString()}
                    </p>

                    <p className="pdp__description">
                        {/* Replace your hardcoded category text with this: */}
                        {product.category && (
                            <span className="single-product-category">
                                {product.category}
                            </span>
                        )}  </p>

                    {/* Size Selector */}
                    <div>
                        <p className="pdp__label">Select Size</p>
                        <div className="pdp__sizes">
                            {availableSizes.map((size) => (
                                <button
                                    key={size}
                                    type="button"
                                    className={`pdp__size${selectedSize === size ? " is-selected" : ""}`}
                                    onClick={() => setSelectedSize(size)}
                                >
                                    {size}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Quantity Selector */}
                    <div>
                        <p className="pdp__label">Quantity</p>
                        <div className="pdp__qty">
                            <button
                                type="button"
                                className="pdp__qty-btn"
                                aria-label="Decrease quantity"
                                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                            >
                                −
                            </button>
                            <span className="pdp__qty-value">{quantity}</span>
                            <button
                                type="button"
                                className="pdp__qty-btn"
                                aria-label="Increase quantity"
                                onClick={() => setQuantity((q) => q + 1)}
                            >
                                +
                            </button>
                        </div>
                    </div>

                    {/* Add to Bag Button */}
                    <button type="button" className="pdp__add" onClick={handleAddToBagClick}>
                        {addedFeedback ? <Check size={18} /> : <ShoppingBag size={18} />}
                        <span>{addedFeedback ? "Added to Bag" : "Add to Bag"}</span>
                    </button>
                </div>
            </div>
        </section>
    );
}