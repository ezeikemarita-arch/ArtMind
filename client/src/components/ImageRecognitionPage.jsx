import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  Row,
  Spinner,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { apiRequest, paintingImageUrl } from "../api.js";
import { trackEvent } from "../analytics.js";
import PaintingCard from "./PaintingCard.jsx";
import { IconArrowLeft } from "./Icons.jsx";

const maxImageBytes = 5 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export default function ImageRecognitionPage() {
  const [image, setImage] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!image) {
      setPreviewUrl("");
      return undefined;
    }

    const objectUrl = URL.createObjectURL(image);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [image]);

  function chooseImage(event) {
    const selectedImage = event.target.files?.[0] || null;
    setError("");
    setResult(null);

    if (!selectedImage) {
      setImage(null);
      return;
    }
    if (!allowedTypes.has(selectedImage.type)) {
      setImage(null);
      event.target.value = "";
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (selectedImage.size > maxImageBytes) {
      setImage(null);
      event.target.value = "";
      setError("Image must be 5 MB or smaller.");
      return;
    }
    setImage(selectedImage);
  }

  async function analyzeImage(event) {
    event.preventDefault();
    if (!image) {
      setError("Choose an image before starting the analysis.");
      return;
    }

    setIsAnalyzing(true);
    setError("");
    setResult(null);
    const formData = new FormData();
    formData.append("image", image);

    try {
      const recognition = await apiRequest("/api/recognition", {
        method: "POST",
        body: formData,
      });
      setResult(recognition);
      void trackEvent("image_recognition", {
        category: recognition.category,
        categoryScore: recognition.categoryScore,
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsAnalyzing(false);
    }
  }

  function clearImage() {
    setImage(null);
    setResult(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <Container className="recognition-page">
      <Link className="back-link" to="/"><IconArrowLeft size={16} className="inline-icon" /> Back to gallery</Link>
      <section className="collection-intro discovery-intro">
        <div className="collection-intro-copy">
          <p className="eyebrow">ArtMind / visual search</p>
          <h1>Let an image lead you to art.</h1>
          <p>
            Bring a picture that inspires you. ArtMind uses a local vision model
            to estimate its category and style, then finds catalogue paintings
            with a similar colour palette.
          </p>
        </div>
        <div className="discovery-mark" aria-hidden="true">
          <span>Look</span>
          <span>closer</span>
        </div>
      </section>

      <Alert variant="info">
        Category and style matches use CLIP zero-shot image classification; scores
        are relative matches, not calibrated probabilities. Similar catalogue works
        are ranked by colour palette. The first analysis may download model weights,
        and the original image is processed in memory rather than saved.
      </Alert>
      {error && <Alert variant="danger" role="alert">{error}</Alert>}

      <Row className="g-4 recognition-layout">
        <Col xs={12} lg={5}>
          <Card className="recognition-upload-card">
            <Card.Body>
              <Card.Title>Choose an image</Card.Title>
              <Form onSubmit={analyzeImage}>
                <Form.Group className="mb-3">
                  <Form.Label htmlFor="recognition-image">
                    JPG, PNG, or WebP (up to 5 MB)
                  </Form.Label>
                  <Form.Control
                    ref={fileInputRef}
                    id="recognition-image"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={chooseImage}
                    type="file"
                  />
                </Form.Group>
                {previewUrl && (
                  <img
                    className="recognition-preview"
                    src={previewUrl}
                    alt="Preview of the selected image"
                  />
                )}
                <div className="d-flex flex-wrap gap-2 mt-3">
                  <Button disabled={!image || isAnalyzing} type="submit">
                    {isAnalyzing ? (
                      <>
                        <Spinner animation="border" size="sm" className="me-2" />
                        Analyzing...
                      </>
                    ) : "Analyze image"}
                  </Button>
                  {image && (
                    <Button
                      disabled={isAnalyzing}
                      onClick={clearImage}
                      type="button"
                      variant="outline-secondary"
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </Form>
            </Card.Body>
          </Card>
        </Col>

        <Col xs={12} lg={7}>
          {isAnalyzing ? (
            <div className="recognition-empty" role="status">
              <Spinner animation="border" />
              <p>Comparing the image with the catalogue...</p>
            </div>
          ) : result ? (
            <section className="recognition-results" aria-labelledby="recognition-results-title">
              <h2 id="recognition-results-title">Analysis results</h2>
              {result.lowConfidence && (
                <Alert variant="warning">
                  This may not be a painting, or it may not match the supported
                  categories. Review the suggestions below; they are not confirmed labels.
                </Alert>
              )}

              <Card className="recognition-summary-card">
                <Card.Body>
                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <strong>Possible category:</strong>
                    {result.category ? (
                      <Badge bg="secondary">{result.category}</Badge>
                    ) : <span>No close category match</span>}
                    {result.category && (
                      <span className="recognition-score">
                        {Math.round(result.categoryScore * 100)}% relative model match
                      </span>
                    )}
                  </div>

                  <h3 className="recognition-subheading">Top matching categories</h3>
                  <ol className="recognition-style-list">
                    {result.topCategories.map((category) => (
                      <li key={category.category}>
                        <span>{category.category}</span>
                        <span className="recognition-score">
                          {Math.round(category.score * 100)}% relative model match
                        </span>
                      </li>
                    ))}
                  </ol>

                  <h3 className="recognition-subheading">Dominant colours</h3>
                  <div className="recognition-colors">
                    {result.dominantColors.map((color) => (
                      <span className="recognition-color" key={color.hex}>
                        <span
                          className="recognition-swatch"
                          style={{ backgroundColor: color.hex }}
                          aria-hidden="true"
                        />
                        <span>{color.hex}</span>
                      </span>
                    ))}
                  </div>

                  <h3 className="recognition-subheading">Top matching styles</h3>
                  {result.topStyles.length ? (
                    <ol className="recognition-style-list">
                      {result.topStyles.map((style) => (
                        <li key={style.style}>
                          <span>{style.style}</span>
                          <span className="recognition-score">
                            {Math.round(style.score * 100)}% relative model match
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-muted mb-0">
                      No catalogue styles have colour data to compare yet.
                    </p>
                  )}
                  <p className="recognition-method-note">
                    Model scores are relative text-image matches, not calibrated
                    probabilities. Similar paintings are matched separately by palette.
                  </p>
                </Card.Body>
              </Card>

              <div className="recognition-similar-heading">
                <h3>Similar catalogue paintings</h3>
              </div>
              {result.similarPaintings.length ? (
                <Row className="g-3">
                  {result.similarPaintings.map((painting) => (
                    <Col xs={12} sm={6} key={painting.id}>
                      <PaintingCard painting={{
                        ...painting,
                        image_url: paintingImageUrl(painting.image_url),
                      }} />
                      <p className="recognition-match-score">
                        {Math.round(painting.matchScore * 100)}% palette similarity
                      </p>
                    </Col>
                  ))}
                </Row>
              ) : (
                <div className="recognition-empty">
                  <p>No similar paintings are available yet. Try another image.</p>
                </div>
              )}
            </section>
          ) : (
            <div className="recognition-empty">
              <h2>Your results will appear here</h2>
              <p>Choose an image to see its colours, estimated style matches, and similar paintings.</p>
            </div>
          )}
        </Col>
      </Row>
    </Container>
  );
}
