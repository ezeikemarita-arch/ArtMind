import { useEffect, useState } from "react";
import { Alert, Button, Col, Container, Row, Spinner } from "react-bootstrap";
import { trackEvent } from "../analytics.js";
import PaintingCard from "./PaintingCard.jsx";
import { apiRequest } from "../api.js";

export default function FavoritesPage({ user, onSignIn }) {
  const [paintings, setPaintings] = useState([]);
  const [loading, setLoading] = useState(Boolean(user));
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!user) {
      setPaintings([]);
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    setError("");
    apiRequest("/api/favorites")
      .then((result) => {
        if (active) setPaintings(result.items);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  async function removeFavorite(paintingId) {
    setError("");
    try {
      await apiRequest(`/api/favorites/${paintingId}`, { method: "DELETE" });
      setPaintings((current) => current.filter((painting) => painting.id !== paintingId));
      void trackEvent("favorite_removed", { paintingId });
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  if (!user) {
    return (
      <Container className="gallery-container favorites-page">
        <section className="collection-intro collection-intro-compact">
          <p className="eyebrow mb-2">A collection of your own</p>
          <h1>Your favourites</h1>
          <p>Sign in to gather the paintings you want to return to.</p>
          <Button onClick={onSignIn}>Sign in to view your collection</Button>
        </section>
      </Container>
    );
  }

  return (
    <Container className="gallery-container favorites-page">
      <section className="collection-intro collection-intro-compact">
        <div className="collection-intro-copy">
          <p className="eyebrow mb-1">Your collection</p>
          <h1>My favourites</h1>
          <p>Art you've saved, gathered in one place.</p>
        </div>
        {!loading && (
          <div className="collection-count">
            <span>{paintings.length}</span>
            <span>saved works</span>
          </div>
        )}
      </section>

      {error && <Alert variant="danger">{error}</Alert>}
      {loading ? (
        <div className="state-panel" role="status">
          <Spinner animation="border" />
          <p className="mt-3 mb-0">Loading favourites...</p>
        </div>
      ) : paintings.length ? (
        <Row className="g-4">
          {paintings.map((painting) => (
            <Col key={painting.id} xs={12} sm={6} lg={4} xl={3}>
              <PaintingCard
                action={
                  <Button
                    onClick={() => removeFavorite(painting.id)}
                    size="sm"
                    variant="outline-secondary"
                  >
                    Remove favourite
                  </Button>
                }
                painting={painting}
              />
            </Col>
          ))}
        </Row>
      ) : !error ? (
        <div className="state-panel">
          <h2>No favourites yet</h2>
          <p>Save a painting from its detail page and it will appear here.</p>
        </div>
      ) : null}
    </Container>
  );
}
