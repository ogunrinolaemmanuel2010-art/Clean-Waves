import { useEffect, useRef, useState } from "react";
import { Menu, Search, UserRound, ShoppingBag, X, LogOut } from "lucide-react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { Link } from "react-router-dom";
import { auth } from "../firebase/config";
import "./Navbar.css";

const LINKS = [
  { href: "#", label: "Shop" },
  { href: "#", label: "New drops" },
  { href: "#", label: "Collections" },
  { href: "#", label: "About" },
];

export const Navbar = ({ bagCount = 0, onOpenBag, onSearch, onOpenAuth }) => {
  const [user, setUser] = useState(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [drawerSessionOpen, setDrawerSessionOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const inputRef = useRef(null);
  const searchBtnRef = useRef(null);
  const menuBtnRef = useRef(null);
  const drawerCloseRef = useRef(null);
  const accountPopoverRef = useRef(null);
  const hasOpenedSearch = useRef(false);
  const hasOpenedMenu = useRef(false);

  // Listen to customer auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setAccountMenuOpen(false);
        setDrawerSessionOpen(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Close desktop account popover when clicking outside
  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (e) => {
      if (
        accountPopoverRef.current &&
        !accountPopoverRef.current.contains(e.target)
      ) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [accountMenuOpen]);

  // Search focus management
  useEffect(() => {
    if (searchOpen) {
      hasOpenedSearch.current = true;
      inputRef.current?.focus();
    } else if (hasOpenedSearch.current) {
      searchBtnRef.current?.focus();
    }
  }, [searchOpen]);

  // Drawer focus management
  useEffect(() => {
    if (menuOpen) {
      hasOpenedMenu.current = true;
      drawerCloseRef.current?.focus();
    } else if (hasOpenedMenu.current) {
      menuBtnRef.current?.focus();
    }
  }, [menuOpen]);

  // Lock page scroll while mobile drawer is open
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  // Escape closes search, drawer, and account popovers
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setQuery("");
        onSearch?.("");
        setMenuOpen(false);
        setAccountMenuOpen(false);
        setDrawerSessionOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onSearch]);

  // Close mobile drawer on desktop resize
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 861px)");
    const onChange = (e) => {
      if (e.matches) {
        setMenuOpen(false);
        setDrawerSessionOpen(false);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const openSearch = () => {
    setMenuOpen(false);
    setAccountMenuOpen(false);
    setDrawerSessionOpen(false);
    setSearchOpen(true);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
    onSearch?.("");
  };

  const closeMenu = () => {
    setDrawerSessionOpen(false);
    setMenuOpen(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const q = query.trim();
    onSearch?.(q);
    document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleAccountClick = () => {
    if (user) {
      setAccountMenuOpen((prev) => !prev);
    } else {
      setMenuOpen(false);
      setDrawerSessionOpen(false);
      onOpenAuth?.();
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setAccountMenuOpen(false);
      setDrawerSessionOpen(false);
      setMenuOpen(false);
    } catch (err) {
      console.error("Sign out error:", err);
    }
  };

  const displayName = user?.displayName || auth.currentUser?.displayName;

  return (
    <>
      <header className="navbar">
        <nav className="navbar__inner" aria-label="Primary">
          {searchOpen ? (
            <form className="navbar__search" role="search" onSubmit={handleSubmit}>
              <Search className="navbar__search-icon" aria-hidden="true" />
              <input
                ref={inputRef}
                type="search"
                className="navbar__search-input"
                placeholder="Search Catalog"
                aria-label="Search"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  onSearch?.(val);
                }}
              />
              <button
                type="button"
                className="navbar__icon-btn"
                aria-label="Close search"
                onClick={closeSearch}
              >
                <X />
              </button>
            </form>
          ) : (
            <>
              <div className="brand">
                <Link to="/" className="navbar__brand" aria-label="Clean Waves home">
                  <img width={30} src="./brandLogo.png" alt="" />
                  <span className="navbar__wordmark">CLEAN WAVES</span>
                </Link>
              </div>

              <ul className="navbar__menu">
                {LINKS.map((l) => (
                  <li key={l.label}>
                    <a href={l.href} className="navbar__link">
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>

              <div className="navbar__actions">
                <button
                  ref={searchBtnRef}
                  type="button"
                  className="navbar__icon-btn"
                  aria-label="Search"
                  onClick={openSearch}
                >
                  <Search />
                </button>

                {/* Desktop Account Icon + Active Session Popover */}
                <div className="navbar__account-wrap" ref={accountPopoverRef}>
                  <button
                    type="button"
                    className="navbar__icon-btn navbar__icon-btn--account"
                    aria-label={user ? "Account (Active session)" : "Sign in"}
                    aria-expanded={accountMenuOpen}
                    onClick={handleAccountClick}
                  >
                    <UserRound />
                    {user && <span className="navbar__status-dot" aria-hidden="true" />}
                  </button>

                  {user && accountMenuOpen && (
                    <div
                      className="account-popover"
                      role="dialog"
                      aria-label="Account session details"
                    >
                      <div className="account-popover__status">
                        <span className="account-popover__dot" aria-hidden="true" />
                        <span>ACTIVE SESSION</span>
                      </div>

                      {displayName && (
                        <p className="account-popover__name">{displayName}</p>
                      )}
                      <p className="account-popover__email">{user.email}</p>

                      <button
                        type="button"
                        className="account-popover__signout"
                        onClick={handleSignOut}
                      >
                        <LogOut size={13} />
                        <span>SIGN OUT</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  className="navbar__icon-btn"
                  aria-label={`Bag, ${bagCount} items`}
                  onClick={onOpenBag}
                >
                  <ShoppingBag />
                  <span className="navbar__count">{bagCount}</span>
                </button>

                <button
                  ref={menuBtnRef}
                  type="button"
                  className="navbar__icon-btn navbar__menu-btn"
                  aria-label="Open menu"
                  aria-expanded={menuOpen}
                  aria-controls="mobile-drawer"
                  onClick={() => setMenuOpen(true)}
                >
                  <Menu />
                </button>
              </div>
            </>
          )}
        </nav>
      </header>

      <div
        className={`drawer-backdrop${menuOpen ? " is-open" : ""}`}
        onClick={closeMenu}
        aria-hidden="true"
      />

      <aside
        id="mobile-drawer"
        className={`drawer${menuOpen ? " is-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
      >
        <div className="drawer__header">
          <button
            ref={drawerCloseRef}
            type="button"
            className="navbar__icon-btn"
            aria-label="Close menu"
            onClick={closeMenu}
          >
            <X />
          </button>

          <button
            type="button"
            className="navbar__icon-btn navbar__icon-btn--account"
            aria-label={user ? "Account (Active session)" : "Sign in"}
            aria-expanded={drawerSessionOpen}
            onClick={() => {
              if (user) {
                setDrawerSessionOpen((prev) => !prev);
              } else {
                closeMenu();
                onOpenAuth?.();
              }
            }}
          >
            <UserRound />
            {user && <span className="navbar__status-dot" aria-hidden="true" />}
          </button>
        </div>

        {/* Mobile Session Summary Card when Signed In & Tapped */}
        {user && drawerSessionOpen && (
          <div className="drawer__session">
            <div className="account-popover__status">
              <span className="account-popover__dot" aria-hidden="true" />
              <span>ACTIVE SESSION</span>
            </div>
            {displayName && (
              <p className="account-popover__name">{displayName}</p>
            )}
            <p className="account-popover__email">{user.email}</p>
            <button
              type="button"
              className="account-popover__signout"
              onClick={handleSignOut}
            >
              <LogOut size={13} />
              <span>SIGN OUT</span>
            </button>
          </div>
        )}

        <ul className="drawer__list">
          {LINKS.map((l) => (
            <li key={l.label}>
              <a href={l.href} className="drawer__link" onClick={closeMenu}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </aside>
    </>
  );
};
