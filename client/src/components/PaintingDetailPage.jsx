import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Col,
  Container,
  Modal,
  Row,
  Spinner,
} from "react-bootstrap";
import { Link, useParams } from "react-router-dom";
import { apiBaseUrl, apiRequest, paintingImageUrl } from "../api.js";
import { trackEvent } from "../analytics.js";
import { IconArrowLeft, IconHeart } from "./Icons.jsx";
import PaintingCard from "./PaintingCard.jsx";

export default function PaintingDetailPage({ user, onRequireSignIn }) {
  const { id } = useParams();
  const [painting, setPainting] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [isFavorite, setIsFavorite] = useState(false);
  const [aiSummary, setAiSummary] = useState("");
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [summaryAttempt, setSummaryAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [error, setError] = useState("");
  const [favoriteError, setFavoriteError] = useState("");
  const [viewError, setViewError] = useState("");
  const [imageFailed, setImageFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setAiSummary("");
    setSummaryError("");
    setImageFailed(false);

    apiRequest(`/api/paintings/${id}`)
      .then((result) => {
        if (!active) return;
        setPainting(result.painting);
        setSimilar(result.similar);
        void trackEvent("painting_view", { paintingId: id });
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
  }, [id]);

  useEffect(() => {
    let active = true;
    if (!painting || painting.id !== id) return undefined;
    if (painting.ai_summary) {
      setAiSummary(painting.ai_summary);
      setSummaryError("");
      setSummaryLoading(false);
      return undefined;
    }

    setAiSummary("");
    setSummaryError("");
    setSummaryLoading(true);
    apiRequest(`/api/paintings/${id}/summary`, { method: "POST" })
      .then((result) => {
        if (active) setAiSummary(result.summary);
      })
      .catch((requestError) => {
        if (active) setSummaryError(requestError.message);
      })
      .finally(() => {
        if (active) setSummaryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, painting, summaryAttempt]);

  useEffect(() => {
    let active = true;
    setViewError("");
    if (!user?.id) return undefined;

    apiRequest(`/api/paintings/${id}/view`, { method: "POST" })
      .catch((requestError) => {
        if (active) setViewError(requestError.message);
      });

    return () => {
      active = false;
    };
  }, [id, user?.id]);

  useEffect(() => {
    let active = true;
    setIsFavorite(false);
    if (!user) return undefined;

    apiRequest(`/api/favorites/${id}`)
      .then((result) => {
        if (active) setIsFavorite(result.isFavorite);
      })
      .catch((requestError) => {
        if (active) setFavoriteError(requestError.message);
      });

    return () => {
      active = false;
    };
  }, [id, user]);

  async function toggleFavorite() {
    if (!user) {
      onRequireSignIn(id);
      return;
    }

    setFavoriteLoading(true);
    setFavoriteError("");
    try {
      if (isFavorite) {
        await apiRequest(`/api/favorites/${id}`, { method: "DELETE" });
        setIsFavorite(false);
        void trackEvent("favorite_removed", { paintingId: id });
      } else {
        await apiRequest(`/api/favorites/${id}`, { method: "PUT" });
        setIsFavorite(true);
        void trackEvent("favorite_added", { paintingId: id });
      }
    } catch (requestError) {
      setFavoriteError(requestError.message);
    } finally {
      setFavoriteLoading(false);
    }
  }

  if (loading) {
    return (
      <Container className="state-panel" role="status">
        <Spinner animation="border" />
        <p className="mt-3 mb-0">Loading painting details...</p>
      </Container>
    );
  }

  if (error || !painting) {
    return (
      <Container className="gallery-container">
        <Alert variant="warning">{error || "Painting not found."}</Alert>
      <Link className="back-link" to="/"><IconArrowLeft size={16} className="inline-icon" /> Back to gallery</Link>
      </Container>
    );
  }

  const metadata = [
    ["Artist", painting.artist_name || "Unknown"],
    ["Year", painting.year || "Unknown"],
    ["Type / category", painting.category || "Unknown"],
    ["Style", painting.style || "Unknown"],
    ["Medium", painting.medium || "Unknown"],
    ["Surface", painting.surface || "Unknown"],
  ];

  return (
    <Container className="gallery-container">
      <Link className="back-link" to="/"><IconArrowLeft size={16} className="inline-icon" /> Back to gallery</Link>

      <Row className="g-4 painting-detail">
        <Col xs={12} lg={6}>
          {imageFailed ? (
            <div className="detail-image-placeholder" role="img" aria-label={`Image unavailable for ${painting.title}`}>
              Image unavailable
            </div>
          ) : (
            <div>
              <button
                aria-label={`Open full-size view of ${painting.title}`}
                className="btn p-0 border-0 w-100 text-start"
                onClick={() => setLightboxOpen(true)}
                style={{ cursor: "zoom-in" }}
                type="button"
              >
                <img
                  alt={`${painting.title}${painting.artist_name ? ` by ${painting.artist_name}` : ""}`}
                  className="detail-image"
                  onError={() => setImageFailed(true)}
                  src={paintingImageUrl(painting.image_url)}
                />
              </button>
              <small className="text-muted d-block mt-2">Click artwork to zoom</small>
            </div>
          )}
        </Col>
        <Col xs={12} lg={6}>
          <p className="eyebrow mb-2">ArtMind collection / {painting.category || "Painting"}</p>
          <h1 className="detail-title">{painting.title}</h1>
          <p className="detail-artist">{painting.artist_name || "Unknown artist"}</p>

          <div className="detail-actions">
            <Button
              aria-pressed={isFavorite}
              disabled={favoriteLoading}
              onClick={toggleFavorite}
              variant={isFavorite ? "primary" : "outline-primary"}
            >
              {favoriteLoading ? "Saving..." : isFavorite ? (<><IconHeart size={16} filled className="inline-icon" /> Saved to favourites</>) : (<><IconHeart size={16} className="inline-icon" /> Add to favourites</>)}
            </Button>
            <Button
              as="a"
              href={`${apiBaseUrl}/api/paintings/${id}/export/pdf`}
              variant="outline-secondary"
            >
              Download PDF
            </Button>
            <Button
              as="a"
              href={`${apiBaseUrl}/api/paintings/${id}/export/word`}
              variant="outline-secondary"
            >
              Download Word
            </Button>
          </div>

          {!user && (
            <p className="detail-hint">Sign in to save this painting to your favourites.</p>
          )}
          {favoriteError && <Alert className="mt-3" variant="danger">{favoriteError}</Alert>}
          {viewError && (
            <Alert className="mt-3" variant="warning">
              This view could not be saved to your dashboard: {viewError}
            </Alert>
          )}

          <dl className="detail-metadata">
            {metadata.map(([label, value]) => (
              <div className="metadata-row" key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>

          <section className="detail-description">
            <h2>About this painting</h2>
            <p>{painting.description || "No description is available yet."}</p>
            <div className="ai-summary">
              <h3>AI-generated summary</h3>
              {aiSummary ? (
                <p>{aiSummary}</p>
              ) : summaryLoading ? (
                <p role="status">Generating a local AI summary. The first request may download model weights.</p>
              ) : summaryError ? (
                <Alert className="mb-2" variant="warning" role="alert">
                  {summaryError}
                  <Button
                    className="ms-2"
                    onClick={() => setSummaryAttempt((attempt) => attempt + 1)}
                    size="sm"
                    variant="outline-secondary"
                  >
                    Retry
                  </Button>
                </Alert>
              ) : null}
              {aiSummary && <small>Generated locally from catalogue details; verify facts against the artwork record.</small>}
            </div>
          </section>

          {painting.tags?.length > 0 && (
            <div className="detail-tags" aria-label="Painting tags">
              {painting.tags.map((tag) => <Badge bg="light" key={tag.id} text="dark">{tag.name}</Badge>)}
            </div>
          )}

          {painting.dominant_colors?.length > 0 && (
            <div className="detail-palette" aria-label="Dominant colours">
              <span>Dominant colours</span>
              <div className="color-swatches">
                {painting.dominant_colors.map((color) => (
                  <span
                    aria-label={color}
                    className="color-swatch"
                    key={color}
                    style={{ backgroundColor: color }}
                    title={color}
                  />
                ))}
              </div>
            </div>
          )}

          {painting.artist_bio && (
            <section className="artist-bio">
              <h2>About {painting.artist_name || "the artist"}</h2>
              <p>{painting.artist_bio}</p>
              {painting.artist_era && <p className="text-muted">{painting.artist_era}</p>}
            </section>
          )}
        </Col>
      </Row>

      {similar.length > 0 && (
        <section className="similar-section">
          <div className="gallery-heading">
            <div>
              <p className="eyebrow mb-1">More to explore</p>
              <h2>Similar paintings</h2>
            </div>
          </div>
          <Row className="g-4">
            {similar.map((item) => (
              <Col key={item.id} xs={12} sm={6} lg={3}>
                <PaintingCard painting={item} />
              </Col>
            ))}
          </Row>
        </section>
      )}
      <Modal
        aria-label={`${painting.title} lightbox`}
        centered
        onHide={() => setLightboxOpen(false)}
        show={lightboxOpen}
        size="xl"
      >
        <Modal.Header closeButton>
          <Modal.Title>{painting.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body className="text-center bg-dark p-3">
          <img
            alt={`${painting.title}${painting.artist_name ? ` by ${painting.artist_name}` : ""}`}
            className="img-fluid"
            src={paintingImageUrl(painting.image_url)}
            style={{ maxHeight: "82vh", objectFit: "contain" }}
          />
        </Modal.Body>
      </Modal>
    </Container>
  );
}
