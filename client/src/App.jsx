import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Container,
  Navbar,
} from "react-bootstrap";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "./api.js";
import { trackEvent } from "./analytics.js";
import AdminAnalyticsPage from "./components/AdminAnalyticsPage.jsx";
import AdminPanel from "./components/AdminPanel.jsx";
import AnalyticsConsentBanner from "./components/AnalyticsConsentBanner.jsx";
import AuthPage from "./components/AuthPage.jsx";
import ChatWidget from "./components/ChatWidget.jsx";
import DashboardPage from "./components/DashboardPage.jsx";
import ExplorePage from "./components/ExplorePage.jsx";
import FavoritesPage from "./components/FavoritesPage.jsx";
import GalleryPage from "./components/GalleryPage.jsx";
import ImageRecognitionPage from "./components/ImageRecognitionPage.jsx";
import PaintingDetailPage from "./components/PaintingDetailPage.jsx";

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const resetToken = new URLSearchParams(location.search).get("token") || "";
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [pendingFavoriteId, setPendingFavoriteId] = useState("");
  const [accountError, setAccountError] = useState("");
  const [navExpanded, setNavExpanded] = useState(false);

  useEffect(() => {
    apiRequest("/api/auth/me")
      .then((result) => setUser(result.user))
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    const pageTypes = [
      ["/", "gallery"],
      ["/explore", "gallery"],
      ["/recognize", "image_finder"],
      ["/dashboard", "dashboard"],
      ["/signin", "auth"],
      ["/register", "auth"],
      ["/forgot-password", "auth"],
      ["/reset-password", "auth"],
    ];
    const pageType = location.pathname.startsWith("/paintings/")
      ? "painting_detail"
      : pageTypes.find(([path]) => path === location.pathname)?.[1] || "other";
    const startedAt = Date.now();

    return () => {
      const durationSeconds = Math.floor((Date.now() - startedAt) / 1000);
      if (durationSeconds > 0) {
        void trackEvent("page_duration", { pageType, durationSeconds });
      }
    };
  }, [location.pathname]);

  async function handleAuthenticated(nextUser, nextPath = "/") {
    const pendingPaintingId = pendingFavoriteId;
    setPendingFavoriteId("");
    if (pendingPaintingId) {
      try {
        await apiRequest(`/api/favorites/${pendingPaintingId}`, { method: "PUT" });
        void trackEvent("favorite_added", { paintingId: pendingPaintingId });
      } catch (error) {
        setAccountError(error.message);
      }
    }
    setUser(nextUser);
    navigate(nextPath, { replace: true });
  }

  function requestFavoriteSignIn(paintingId) {
    setPendingFavoriteId(paintingId);
    navigate(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
  }

  function goToSignIn() {
    setNavExpanded(false);
    navigate(`/signin?next=${encodeURIComponent(location.pathname + location.search)}`);
  }

  function goToRegister() {
    setNavExpanded(false);
    navigate(`/register?next=${encodeURIComponent(location.pathname + location.search)}`);
  }

  async function signOut() {
    setAccountError("");
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      setUser(null);
      if (location.pathname === "/favorites" || location.pathname === "/dashboard") navigate("/");
    } catch (error) {
      setAccountError(error.message);
    } finally {
      setNavExpanded(false);
    }
  }

  return (
    <>
      <Navbar expand="lg" expanded={navExpanded} onToggle={setNavExpanded} className="portal-navbar sticky-top">
        <Container>
          <Navbar.Brand as={Link} to="/" className="brand-name">ArtMind</Navbar.Brand>
          <Navbar.Toggle aria-controls="gallery-navbar" aria-label="Toggle navigation menu" />
          <Navbar.Collapse id="gallery-navbar" className="portal-navbar-collapse">
            <nav className="portal-nav-links" aria-label="Primary">
              <Link className="nav-link" to="/explore" onClick={() => setNavExpanded(false)}>Explore</Link>
              <Link className="nav-link" to="/recognize" onClick={() => setNavExpanded(false)}>Image finder</Link>
              {user && <Link className="nav-link" to="/dashboard" onClick={() => setNavExpanded(false)}>Dashboard</Link>}
              {user && <Link className="nav-link" to="/favorites" onClick={() => setNavExpanded(false)}>My favourites</Link>}
              {user?.role === "admin" && <Link className="nav-link" to="/admin/analytics" onClick={() => setNavExpanded(false)}>Trends</Link>}
            </nav>
            <div className="portal-nav-actions">
              {user ? (
                <>
                  <span className="account-greeting">Hello, {user.name}</span>
                  {user.role === "admin" && <Badge bg="primary" className="portal-role-badge">Admin</Badge>}
                  <Button onClick={signOut} size="sm" variant="outline-primary" className="portal-nav-btn">
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Button onClick={goToSignIn} size="sm" variant="outline-primary" className="portal-nav-btn">
                    Sign in
                  </Button>
                  <Button onClick={goToRegister} size="sm" className="portal-nav-btn">
                    Create account
                  </Button>
                </>
              )}
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <main>
        {accountError && (
          <Container className="pt-3">
            <Alert variant="warning" dismissible onClose={() => setAccountError("")}>
              {accountError}
            </Alert>
          </Container>
        )}

        <Routes>
          <Route path="/" element={<GalleryPage user={user} />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/recognize" element={<ImageRecognitionPage />} />
          <Route
            path="/paintings/:id"
            element={
              <PaintingDetailPage
                onRequireSignIn={requestFavoriteSignIn}
                user={user}
              />
            }
          />
          <Route
            path="/favorites"
            element={<FavoritesPage onSignIn={goToSignIn} user={user} />}
          />
          <Route
            path="/dashboard"
            element={
              <DashboardPage
                isAuthLoading={authLoading}
                onSignIn={goToSignIn}
                user={user}
              />
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <AdminAnalyticsPage
                isAuthLoading={authLoading}
                onSignIn={goToSignIn}
                user={user}
              />
            }
          />
          <Route path="/signin" element={<AuthPage mode="login" onAuthenticated={handleAuthenticated} user={user} />} />
          <Route path="/register" element={<AuthPage mode="register" onAuthenticated={handleAuthenticated} user={user} />} />
          <Route path="/forgot-password" element={<AuthPage mode="forgot" onAuthenticated={handleAuthenticated} user={user} />} />
          <Route path="/reset-password" element={<AuthPage mode="reset" onAuthenticated={handleAuthenticated} resetToken={resetToken} user={user} />} />
          <Route path="/login" element={<Navigate to="/signin" replace />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <footer className="portal-footer">
        <Container className="portal-footer-inner">
          <div className="portal-footer-brand">
            <Link to={user ? "/" : "/signin?next=%2F"} className="portal-footer-logo">ArtMind<span aria-hidden="true" className="portal-footer-dot">.</span></Link>
            <p className="portal-footer-tagline">Discover, learn, and collect art that speaks to you.</p>
          </div>
          <nav className="portal-footer-nav" aria-label="Footer">
            <div className="portal-footer-col">
              <p className="portal-footer-heading">Explore</p>
              <Link to="/explore">Explore</Link>
              <Link to="/recognize">Image finder</Link>
              <Link to={user ? "/" : "/signin?next=%2F"}>Gallery</Link>
            </div>
            <div className="portal-footer-col">
              <p className="portal-footer-heading">Your ArtMind</p>
              <Link to={user ? "/dashboard" : "/signin?next=%2Fdashboard"}>Dashboard</Link>
              <Link to={user ? "/favorites" : "/signin?next=%2Ffavorites"}>Favourites</Link>
            </div>
          </nav>
          <div className="portal-footer-bottom">
            <p className="portal-footer-copy">&copy; 2026 ArtMind. All rights reserved.</p>
            <p className="portal-footer-note">Built for art discovery.</p>
          </div>
        </Container>
      </footer>

      <AnalyticsConsentBanner />
      <ChatWidget key={user?.id || "guest"} />
    </>
  );
}

function NotFoundPage() {
  return (
    <Container className="state-panel">
      <h1>Page not found</h1>
      <p>The page may have moved or the link may be incorrect.</p>
      <Button as={Link} to="/" variant="outline-primary">Back to gallery</Button>
    </Container>
  );
}
