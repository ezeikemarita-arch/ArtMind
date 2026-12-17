import { useState } from "react";
import { Badge, Card } from "react-bootstrap";
import { Link } from "react-router-dom";
import { paintingImageUrl } from "../api.js";

export default function PaintingCard({ painting, action, onOpen }) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <Card className="painting-card h-100">
      <Link
        aria-label={`View ${painting.title}${painting.artist_name ? ` by ${painting.artist_name}` : ""}`}
        className="painting-card-image-link"
        onClick={onOpen}
        to={`/paintings/${painting.id}`}
      >
        {imageFailed ? (
          <div className="painting-image-placeholder" role="img" aria-label={`Image unavailable for ${painting.title}`}>
            Image unavailable
          </div>
        ) : (
          <Card.Img
            alt={`${painting.title}${painting.artist_name ? ` by ${painting.artist_name}` : ""}`}
            className="painting-image"
            loading="lazy"
            onError={() => setImageFailed(true)}
            src={paintingImageUrl(painting.image_url)}
          />
        )}
      </Link>
      <Card.Body className="d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start gap-2">
          <Card.Title>
            <Link className="painting-title-link" onClick={onOpen} to={`/paintings/${painting.id}`}>
              {painting.title}
            </Link>
          </Card.Title>
          <Badge bg="light" text="dark">{painting.category}</Badge>
        </div>
        <Card.Text className="text-muted mb-2">{painting.artist_name || "Unknown artist"}</Card.Text>
        {painting.tags?.length > 0 && (
          <div className="d-flex flex-wrap gap-1 mb-2" aria-label="Painting tags">
            {painting.tags.slice(0, 3).map((tag) => (
              <Badge bg="light" key={tag.id} text="dark">{tag.name}</Badge>
            ))}
          </div>
        )}
        <div className="painting-meta mt-auto">
          {[painting.style, painting.medium, painting.surface].filter(Boolean).join(" | ")}
          {painting.year ? ` | ${painting.year}` : ""}
        </div>
        {action && <div className="mt-3">{action}</div>}
      </Card.Body>
    </Card>
  );
}
