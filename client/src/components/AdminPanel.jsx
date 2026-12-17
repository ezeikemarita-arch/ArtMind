import { useEffect, useState } from "react";
import { Alert, Button, Col, Form, Row, Table } from "react-bootstrap";
import { apiRequest } from "../api.js";
import { IconClose } from "./Icons.jsx";

const categories = ["Abstract", "Landscape", "Flower", "Nature", "Figurative", "Religious"];
const emptyForm = {
  title: "",
  artist_id: "",
  year: "",
  surface: "",
  medium: "",
  category: "Abstract",
  style: "",
  description: "",
  image_url: "",
};

export default function AdminPanel({ paintings, onChanged }) {
  const [artists, setArtists] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [image, setImage] = useState(null);
  const [selectedTags, setSelectedTags] = useState([]);
  const [tagSuggestions, setTagSuggestions] = useState([]);
  const [editingId, setEditingId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [tagging, setTagging] = useState(false);

  useEffect(() => {
    apiRequest("/api/paintings/artists")
      .then((result) => setArtists(result.items))
      .catch((requestError) => setError(requestError.message));
  }, []);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  }

  function editPainting(painting) {
    setEditingId(painting.id);
    setImage(null);
    setSelectedTags((painting.tags || []).map((tag) => tag.name));
    setTagSuggestions([]);
    setForm({
      title: painting.title || "",
      artist_id: painting.artist_id || "",
      year: painting.year || "",
      surface: painting.surface || "",
      medium: painting.medium || "",
      category: painting.category || "Abstract",
      style: painting.style || "",
      description: painting.description || "",
      image_url: painting.image_url || "",
    });
    setError("");
    setMessage("");
    document.getElementById("admin-editor")?.scrollIntoView({ behavior: "smooth" });
  }

  function resetForm() {
    setEditingId("");
    setForm(emptyForm);
    setImage(null);
    setSelectedTags([]);
    setTagSuggestions([]);
  }

  function toggleTag(name) {
    setSelectedTags((current) => (
      current.includes(name)
        ? current.filter((tag) => tag !== name)
        : current.length < 8
          ? [...current, name]
          : current
    ));
  }

  async function suggestTags() {
    if (!image) {
      setError("Choose an image file before requesting AI tag suggestions.");
      return;
    }

    setTagging(true);
    setError("");
    setMessage("");
    const body = new FormData();
    body.append("image", image);

    try {
      const result = await apiRequest("/api/admin/paintings/suggest-tags", {
        method: "POST",
        body,
      });
      setTagSuggestions(result.tags);
      setMessage("Review the AI matches and select the tags you want to save.");
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setTagging(false);
    }
  }

  async function savePainting(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");

    const body = new FormData();
    for (const [key, value] of Object.entries(form)) {
      body.append(key, value);
    }
    if (image) body.append("image", image);
    body.append("tag_names", JSON.stringify(selectedTags));

    try {
      await apiRequest(
        editingId ? `/api/admin/paintings/${editingId}` : "/api/admin/paintings",
        { method: editingId ? "PUT" : "POST", body },
      );
      setMessage(editingId ? "Painting updated." : "Painting added.");
      resetForm();
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deletePainting(painting) {
    if (!window.confirm(`Delete "${painting.title}"? This cannot be undone.`)) return;
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/admin/paintings/${painting.id}`, { method: "DELETE" });
      setMessage("Painting deleted.");
      if (editingId === painting.id) resetForm();
      await onChanged();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="admin-panel" aria-labelledby="admin-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow mb-1">Catalogue tools</p>
          <h2 id="admin-heading">Manage paintings</h2>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <div className="admin-editor" id="admin-editor">
        <h3>{editingId ? "Edit painting" : "Add a painting"}</h3>
        <Form onSubmit={savePainting}>
          <Row>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Title</Form.Label>
                <Form.Control maxLength={200} name="title" onChange={updateField} required value={form.title} />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group className="mb-3">
                <Form.Label>Artist</Form.Label>
                <Form.Select name="artist_id" onChange={updateField} value={form.artist_id}>
                  <option value="">Unknown artist</option>
                  {artists.map((artist) => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={6} md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Year</Form.Label>
                <Form.Control max="2100" min="1" name="year" onChange={updateField} type="number" value={form.year} />
              </Form.Group>
            </Col>
            <Col sm={6} md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Category</Form.Label>
                <Form.Select name="category" onChange={updateField} value={form.category}>
                  {categories.map((category) => <option key={category}>{category}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={6} md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Style</Form.Label>
                <Form.Control maxLength={100} name="style" onChange={updateField} required value={form.style} />
              </Form.Group>
            </Col>
            <Col sm={6} md={3}>
              <Form.Group className="mb-3">
                <Form.Label>Surface</Form.Label>
                <Form.Select name="surface" onChange={updateField} value={form.surface}>
                  <option value="">Choose a surface</option>
                  {["Canvas", "Paper", "Wood"].map((item) => <option key={item}>{item}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={6}>
              <Form.Group className="mb-3">
                <Form.Label>Medium</Form.Label>
                <Form.Select name="medium" onChange={updateField} value={form.medium}>
                  <option value="">Choose a medium</option>
                  {["Oil", "Acrylic", "Watercolour"].map((item) => <option key={item}>{item}</option>)}
                </Form.Select>
              </Form.Group>
            </Col>
            <Col sm={6}>
              <Form.Group className="mb-3">
                <Form.Label>Image file (JPG, PNG, WebP; up to 5 MB)</Form.Label>
                <Form.Control
                  accept="image/jpeg,image/png,image/webp"
                  disabled={saving || tagging}
                  onChange={(event) => {
                    setImage(event.target.files?.[0] || null);
                    setTagSuggestions([]);
                    setMessage("");
                  }}
                  type="file"
                />
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group className="mb-3">
                <Form.Label>AI tag suggestions</Form.Label>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <Button
                    disabled={!image || tagging || saving}
                    onClick={suggestTags}
                    type="button"
                    variant="outline-primary"
                  >
                    {tagging ? "Analyzing image..." : "Suggest tags from image"}
                  </Button>
                  <small className="text-muted">
                    Choose an image file above; image URLs aren't fetched for tagging.
                    {" "}
                    Local model matches are suggestions, not calibrated confidence scores.
                    First use downloads the model and can take a few minutes.
                  </small>
                </div>
                {tagSuggestions.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2">Select up to 8 tags to save:</p>
                    <div className="d-flex flex-wrap gap-3">
                      {tagSuggestions.map((tag) => (
                        <Form.Check
                          checked={selectedTags.includes(tag.name)}
                          disabled={!selectedTags.includes(tag.name) && selectedTags.length >= 8}
                          id={`suggested-tag-${tag.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                          key={tag.name}
                          label={`${tag.name} (${Math.round(tag.score * 100)}% match)`}
                          onChange={() => toggleTag(tag.name)}
                        />
                      ))}
                    </div>
                  </div>
                )}
                {selectedTags.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2">Selected tags:</p>
                    <div className="d-flex flex-wrap gap-2">
                      {selectedTags.map((tag) => (
                        <Button
                          aria-label={`Remove ${tag} tag`}
                          key={tag}
                          onClick={() => toggleTag(tag)}
                          size="sm"
                          type="button"
                          variant="outline-secondary"
                          className="d-inline-flex align-items-center gap-1"
                        >
                          <span>{tag}</span>
                          <IconClose size={14} />
                        </Button>
                      ))}
                    </div>
                  </div>
                )}
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group className="mb-3">
                <Form.Label>Image URL (used when no file is selected)</Form.Label>
                <Form.Control maxLength={2048} name="image_url" onChange={updateField} value={form.image_url} />
              </Form.Group>
            </Col>
            <Col xs={12}>
              <Form.Group className="mb-3">
                <Form.Label>Description</Form.Label>
                <Form.Control as="textarea" maxLength={5000} name="description" onChange={updateField} rows={3} value={form.description} />
              </Form.Group>
            </Col>
          </Row>
          <div className="d-flex flex-wrap gap-2">
            <Button disabled={saving || tagging} type="submit">{saving ? "Saving..." : editingId ? "Save changes" : "Add painting"}</Button>
            {editingId && <Button onClick={resetForm} variant="outline-secondary">Cancel edit</Button>}
          </div>
        </Form>
      </div>

      <div className="table-responsive mt-4">
        <Table hover>
          <thead><tr><th>Painting</th><th>Artist</th><th>Category</th><th>Actions</th></tr></thead>
          <tbody>
            {paintings.map((painting) => (
              <tr key={painting.id}>
                <td>{painting.title}</td>
                <td>{painting.artist_name || "Unknown"}</td>
                <td>{painting.category}</td>
                <td>
                  <div className="d-flex gap-2">
                    <Button onClick={() => editPainting(painting)} size="sm" variant="outline-primary">Edit</Button>
                    <Button onClick={() => deletePainting(painting)} size="sm" variant="outline-danger">Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
            {paintings.length === 0 && <tr><td colSpan="4">No paintings on this page.</td></tr>}
          </tbody>
        </Table>
      </div>
    </section>
  );
}
