import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { auth } from "../firebase/config";
import "../components/AuthModal.css";


export default function AuthModal({ isOpen, onClose, onSuccess }) {
  const [mode, setMode] = useState("signup"); // "signup" | "login"
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  function resetAndClose() {
    setError("");
    setFullName("");
    setEmail("");
    setPassword("");
    setMode("signup");
    onClose();
  }

  async function handleGoogleSignIn() {
    setError("");
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      await onSuccess?.();
      resetAndClose();
    } catch (err) {
      if (err.code === "auth/popup-closed-by-user") {
        setError("");
      } else if (!navigator.onLine || err.code === "auth/network-request-failed") {
        setError("No internet connection. Please check your network and try again.");
      } else {
        setError("Google sign-in failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleEmailSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "signup") {
        if (!fullName.trim()) {
          setError("Please enter your full name.");
          setLoading(false);
          return;
        }

        const userCredential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await updateProfile(userCredential.user, {
          displayName: fullName.trim(),
        });

        await userCredential.user.reload();
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
      await onSuccess?.();
      resetAndClose();
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setError("This email already has an account. Switch to Log In below.");
      } else if (
        err.code === "auth/invalid-credential" ||
        err.code === "auth/wrong-password" ||
        err.code === "auth/user-not-found"
      ) {
        setError("Incorrect email or password.");
      } else if (err.code === "auth/weak-password") {
        setError("Password must be at least 6 characters.");
      } else if (!navigator.onLine || err.code === "auth/network-request-failed") {
        setError("No internet connection. Please check your network and try again.");
      } else {
        setError("Authentication failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="auth-backdrop" onClick={resetAndClose}>
      <div
        className="auth-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="auth-header">
          <div>
            <span className="auth-eyebrow">Clean Waves</span>
            <h2 id="auth-title" className="auth-title">
              {mode === "login" ? "Welcome back" : "Create your style space!!"}
            </h2>
          </div>
          <button
            type="button"
            className="auth-close"
            onClick={resetAndClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <p className="auth-subtitle">
          Sign in to add items to your bag and checkout.
        </p>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}



        <div className="auth-divider">or</div>

        <form onSubmit={handleEmailSubmit} className="auth-form">
          {mode === "signup" && (
            <input
              type="text"
              className="auth-input"
              placeholder="Full name"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          )}

          <input
            type="email"
            className="auth-input"
            placeholder="Email address"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <div style={{ position: "relative", width: "100%" }}>

            <input
              type={showPassword ? "text" : "password"}
              className="auth-input"
              placeholder="Password (min. 6 characters)"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              style={{
                position: "absolute",
                right: "0.75rem",
                top: "50%",
                transform: "translateY(-50%)",
                background: "none",
                border: "none",
                color: "var(--text-muted, #9ca3af)",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                padding: 0,
              }}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? "Please wait..." : mode === "signup" ? "Create account" : "Log in"}
          </button>

          <button
            type="button"
            className="auth-google"
            onClick={handleGoogleSignIn}
            disabled={loading}
          >
            <img src="/google.jpg" alt="" />
            <span>Continue with Google</span>
          </button>
        </form>

        <p className="auth-switch">
          {mode === "signup" ? "Already have an account?" : "New to Clean Waves?"}
          <button
            type="button"
            className="auth-switch-btn"
            onClick={() => {
              setError("");
              setMode(mode === "signup" ? "login" : "signup");
            }}
          >
            {mode === "signup" ? "Log in" : "Sign up"}
          </button>
        </p>
      </div>
    </div>
  );
}
