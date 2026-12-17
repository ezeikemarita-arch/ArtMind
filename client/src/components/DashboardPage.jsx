import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Container,
  Row,
  Spinner,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { trackEvent } from "../analytics.js";
import { apiRequest, paintingImageUrl } from "../api.js";
import PaintingCard from "./PaintingCard.jsx";
import { IconArrowRight } from "./Icons.jsx";

function collectionLink(collection) {
  const field = collection.rule?.type === "category" ? "category" : "style";
  const value = collection.rule?.value || "";
  return value ? `/?${field}=${encodeURIComponent(value)}` : "/";
}

export default function DashboardPage({ user, isAuthLoading, onSignIn }) {
  const [dashboard, setDashboard] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [insights, setInsights] = useState(null);
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [clearingHistory, setClearingHistory] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!user) {
      setDashboard(null);
      setCollections([]);
      setLoading(false);
      setError("");
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError("");
    void trackEvent("dashboard_view");
    Promise.allSettled([
      apiRequest("/api/dashboard"),
      apiRequest("/api/recommendations"),
      apiRequest("/api/analytics/insights"),
      apiRequest("/api/collections"),
    ]).then((results) => {
      if (!active) return;
      const failures = [];
      if (results[0].status === "fulfilled") setDashboard(results[0].value);
      else failures.push(results[0].reason.message);
      if (results[1].status === "fulfilled") setRecommendations(results[1].value);
      else failures.push(results[1].reason.message);
      if (results[2].status === "fulfilled") setInsights(results[2].value);
      else failures.push(results[2].reason.message);
      if (results[3].status === "fulfilled") setCollections(results[3].value.collections || []);
      else failures.push(results[3].reason.message);
      setError(failures.join(" "));
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user?.id]);

  async function clearHistory() {
    if (!window.confirm("Clear your recently viewed history? This cannot be undone.")) return;

    setClearingHistory(true);
    setError("");
    try {
      await apiRequest("/api/dashboard/history", { method: "DELETE" });
      setDashboard((current) => current && ({ ...current, recentlyViewed: [] }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setClearingHistory(false);
    }
  }

  if (isAuthLoading || (user && loading)) {
    return (
      <Container className="state-panel" role="status">
        <Spinner animation="border" />
        <p className="mt-3 mb-0">Loading your dashboard...</p>
      </Container>
    );
  }

  if (!user) {
    return (
      <Container className="gallery-container dashboard-page">
        <section className="collection-intro collection-intro-compact dashboard-sign-in">
          <div className="collection-intro-copy">
            <p className="eyebrow mb-2">Your ArtMind</p>
            <h1>Your personal art dashboard</h1>
            <p>Sign in to see paintings you have viewed and the categories you save most.</p>
          </div>
          <Button onClick={onSignIn}>Sign in to continue</Button>
        </section>
      </Container>
    );
  }

  return (
    <Container className="gallery-container dashboard-page">
      <section className="collection-intro collection-intro-compact dashboard-intro">
        <div className="collection-intro-copy">
          <p className="eyebrow mb-1">Your ArtMind</p>
          <h1 className="dashboard-title">Welcome back, {user.name}</h1>
          <p>Pick up where you left off or explore the art you love.</p>
        </div>
        <Link className="text-link" to="/">Explore the gallery <IconArrowRight size={16} className="inline-icon" /></Link>
      </section>

      {error && <Alert variant="danger">{error}</Alert>}

      <section className="dashboard-section" aria-labelledby="favorite-categories-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow mb-1">Your taste</p>
            <h2 id="favorite-categories-title">Favourite categories</h2>
          </div>
        </div>
        {dashboard?.favoriteCategories?.length ? (
          <div className="dashboard-category-list">
            {dashboard.favoriteCategories.map((category) => (
              <Button
                as={Link}
                key={category.value}
                to={`/?category=${encodeURIComponent(category.value)}`}
                variant="outline-primary"
              >
                {category.value} <span className="dashboard-category-count">{category.count} saved</span>
              </Button>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty">
            <p>You have not saved any paintings yet. Save a few to see your favourite categories here.</p>
            <Button as={Link} to="/" variant="outline-primary">Browse the gallery</Button>
          </div>
        )}
      </section>

      <section className="dashboard-section" aria-labelledby="insights-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow mb-1">Your activity</p>
            <h2 id="insights-title">Personal insights</h2>
          </div>
        </div>
        {insights && (
          <div className="dashboard-insights">
            <div className="dashboard-insight">
              <span className="dashboard-insight-value">{insights.activeDays}</span>
              <span>days exploring in the last month</span>
            </div>
            {insights.mostViewedCategories[0] && (
              <div className="dashboard-insight">
                <span className="dashboard-insight-value">
                  {insights.mostViewedCategories[0].value}
                </span>
                <span>most-viewed category</span>
              </div>
            )}
            {insights.favouriteMedium && (
              <div className="dashboard-insight">
                <span className="dashboard-insight-value">
                  {insights.favouriteMedium.value}
                </span>
                <span>most-saved medium</span>
              </div>
            )}
          </div>
        )}
        {insights && !insights.activeDays && !insights.favouriteMedium && (
          <p className="text-muted">Explore and save paintings to build your personal insights.</p>
        )}
      </section>

      <section className="dashboard-section" aria-labelledby="curated-collections-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow mb-1">Generated from catalogue engagement and affinity</p>
            <h2 id="curated-collections-title">AI-curated collections</h2>
          </div>
        </div>
        {collections.length ? (
          <Row className="g-4">
            {collections.map((collection) => (
              <Col key={collection.id} xs={12} sm={6} lg={4}>
                <Card className="h-100">
                  {collection.items[0] && (
                    <Card.Img
                      alt=""
                      loading="lazy"
                      src={paintingImageUrl(collection.items[0].image_url)}
                      variant="top"
                    />
                  )}
                  <Card.Body>
                    <Card.Title>{collection.title}</Card.Title>
                    <Card.Text>{collection.description}</Card.Text>
                    <Button as={Link} to={collectionLink(collection)} variant="outline-primary">
                      Explore collection ({collection.items.length})
                    </Button>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        ) : (
          <div className="dashboard-empty">
            <p>AI-curated collections will appear once the catalogue has enough works.</p>
          </div>
        )}
      </section>

      <section className="dashboard-section" aria-labelledby="recommendations-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow mb-1">Selected for you</p>
            <h2 id="recommendations-title">Recommended paintings</h2>
          </div>
        </div>
        {recommendations?.items?.length ? (
          <>
            {!recommendations.personalized && (
              <p className="text-muted">Popular picks while we learn what you enjoy.</p>
            )}
            <Row className="g-4">
              {recommendations.items.map((painting) => (
                <Col key={painting.id} xs={12} sm={6} lg={4} xl={3}>
                  <PaintingCard
                    action={<p className="recommendation-reason">{painting.reason}</p>}
                    onOpen={() => trackEvent("recommendation_click", { paintingId: painting.id })}
                    painting={painting}
                  />
                </Col>
              ))}
            </Row>
          </>
        ) : !error ? (
          <div className="dashboard-empty">
            <p>There are no recommendations yet. Explore a few paintings and save your favourites.</p>
          </div>
        ) : null}
      </section>

      <section className="dashboard-section" aria-labelledby="recently-viewed-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow mb-1">Continue exploring</p>
            <h2 id="recently-viewed-title">Recently viewed</h2>
          </div>
          {dashboard?.recentlyViewed?.length > 0 && (
            <Button
              disabled={clearingHistory}
              onClick={clearHistory}
              variant="outline-secondary"
            >
              {clearingHistory ? "Clearing..." : "Clear history"}
            </Button>
          )}
        </div>
        {dashboard?.recentlyViewed?.length ? (
          <Row className="g-4">
            {dashboard.recentlyViewed.map((painting) => (
              <Col key={painting.id} xs={12} sm={6} lg={4} xl={3}>
                <PaintingCard painting={painting} />
              </Col>
            ))}
          </Row>
        ) : (
          <div className="dashboard-empty">
            <p>Painting details you open while signed in will appear here.</p>
            <Button as={Link} to="/" variant="outline-primary">Explore paintings</Button>
          </div>
        )}
      </section>
    </Container>
  );
}
