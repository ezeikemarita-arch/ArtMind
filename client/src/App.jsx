import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Container,
  Navbar,
} from "react-bootstrap";
import { Link, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "./api.js";
import { trackEvent } from "./analytics.js";
import AdminAnalyticsPage from "./components/AdminAnalyticsPage.jsx";
import AdminPanel from "./components/AdminPanel.jsx";
import AnalyticsConsentBanner from "./components/AnalyticsConsentBanner.jsx";
import AuthModal from "./components/AuthModal.jsx";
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
  const [authMode, setAuthMode] = useState(() => (
    new URLSearchParams(window.location.search).has("token") ? "reset" : null
  ));
  const [pendingFavoriteId, setPendingFavoriteId] = useState("");
  const [accountError, setAccountError] = useState("");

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

  async function handleAuthenticated(nextUser) {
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
    setAuthMode(null);
  }

  function requestFavoriteSignIn(paintingId) {
    setPendingFavoriteId(paintingId);
    setAuthMode("login");
  }

  async function signOut() {
    setAccountError("");
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      setUser(null);
      if (location.pathname === "/favorites") navigate("/");
    } catch (error) {
      setAccountError(error.message);
    }
  }

  return (
    <>
      <Navbar expand="lg" className="portal-navbar sticky-top">
        <Container>
          <Navbar.Brand as={Link} to="/" className="brand-name">ArtMind</Navbar.Brand>
          <Navbar.Toggle aria-controls="gallery-navbar" />
          <Navbar.Collapse id="gallery-navbar">
            <Navbar.Text className="me-auto">Art discovery</Navbar.Text>
            <div className="d-flex flex-wrap align-items-center gap-2">
              <Link className="nav-link" to="/explore">Explore</Link>
              <Link className="nav-link" to="/recognize">Image finder</Link>
              {user ? (
                <>
                  <Link className="nav-link" to="/dashboard">Dashboard</Link>
                  <Link className="nav-link" to="/favorites">My favourites</Link>
                  <span className="account-greeting">Hello, {user.name}</span>
                  {user.role === "admin" && (
                    <>
                      <Link className="nav-link" to="/admin/analytics">Trends</Link>
                      <Badge bg="primary">Admin</Badge>
                    </>
                  )}
                  <Button onClick={signOut} size="sm" variant="outline-primary">Sign out</Button>
                </>
              ) : (
                <>
                  <Button onClick={() => setAuthMode("login")} size="sm" variant="outline-primary">Sign in</Button>
                  <Button onClick={() => setAuthMode("register")} size="sm">Create account</Button>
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
            element={<FavoritesPage onSignIn={() => setAuthMode("login")} user={user} />}
          />
          <Route
            path="/dashboard"
            element={
              <DashboardPage
                isAuthLoading={authLoading}
                onSignIn={() => setAuthMode("login")}
                user={user}
              />
            }
          />
          <Route
            path="/admin/analytics"
            element={
              <AdminAnalyticsPage
                isAuthLoading={authLoading}
                onSignIn={() => setAuthMode("login")}
                user={user}
              />
            }
          />
          <Route path="/reset-password" element={<GalleryPage user={user} />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      <footer className="portal-footer">
        <Container>ArtMind · Discover and collect art</Container>
      </footer>

      <AnalyticsConsentBanner />
      <ChatWidget key={user?.id || "guest"} />

      {authMode && (
        <AuthModal
          key={authMode}
          mode={authMode}
          onAuthenticated={handleAuthenticated}
          onClose={() => {
            setAuthMode(null);
            setPendingFavoriteId("");
          }}
          resetToken={resetToken}
        />
      )}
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
