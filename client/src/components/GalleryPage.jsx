import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Col,
  Container,
  Form,
  Pagination,
  Row,
  Spinner,
} from "react-bootstrap";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { trackEvent } from "../analytics.js";
import AdminPanel from "./AdminPanel.jsx";
import PaintingCard from "./PaintingCard.jsx";
import { IconArrowRight, IconChevronDown, IconClose, IconSparkle } from "./Icons.jsx";
import { apiRequest, paintingImageUrl } from "../api.js";

const pageSize = 12;
const discoveryColors = [
  { name: "Teal", hex: "#48B9A7" },
  { name: "Blue", hex: "#168ED1" },
  { name: "Purple", hex: "#B77AE0" },
  { name: "Pink", hex: "#F05291" },
  { name: "Red", hex: "#E52222" },
  { name: "Orange", hex: "#F47713" },
  { name: "Yellow", hex: "#F2D600" },
  { name: "Green", hex: "#26CB38" },
];
const discoveryJourneys = [
  {
    title: "Explore the collection",
    description: "Browse paintings by subject, style, and medium.",
    to: "#collection",
  },
  {
    title: "Search with an image",
    description: "Find works with a palette like your picture.",
    to: "/recognize",
  },
  {
    title: "Build your favourites",
    description: "Keep the paintings you want to revisit.",
    to: "/favorites",
  },
  {
    title: "Get personal picks",
    description: "See recommendations shaped by what you love.",
    to: "/dashboard",
  },
];

function discoveryImageUrl(painting) {
  return paintingImageUrl(painting?.image_url);
}

function FacetGroup({ name, title, items, selected, onToggle }) {
  if (!items?.length) return null;

  return (
    <fieldset className="facet-group">
      <legend>{title}</legend>
      <div className="facet-options">
        {items.map((item) => {
          const value = item.value;
          const inputId = `${name}-${value.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
          return (
            <Form.Check
              checked={selected.includes(value)}
              id={inputId}
              key={value}
              label={<>{item.label || value}<span className="facet-count">{item.count}</span></>}
              onChange={() => onToggle(name, value)}
              type="checkbox"
            />
          );
        })}
      </div>
    </fieldset>
  );
}

function FilterDropdown({ name, title, items, selected, onToggle }) {
  if (!items?.length) return null;

  return (
    <details className="filter-dropdown">
      <summary>
        <span>{title}</span>
        {selected.length > 0 && (
          <span className="filter-dropdown-count">{selected.length}</span>
        )}
        <IconChevronDown size={16} className="filter-dropdown-chevron" />
      </summary>
      <div className="filter-dropdown-menu">
        <FacetGroup
          items={items}
          name={name}
          onToggle={onToggle}
          selected={selected}
          title={title}
        />
      </div>
    </details>
  );
}

export default function GalleryPage({ user }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [queryInput, setQueryInput] = useState(searchParams.get("q") || "");
  const [paintings, setPaintings] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionReason, setSuggestionReason] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: pageSize, total: 0, pages: 0 });
  const [facets, setFacets] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);
  const [recommendationsError, setRecommendationsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [searchError, setSearchError] = useState("");
  const [searchFeedback, setSearchFeedback] = useState({ corrections: [], warnings: [] });

  const page = Math.max(1, Number(searchParams.get("page") || 1));
  const categoryFilters = searchParams.getAll("category");
  const surfaceFilters = searchParams.getAll("surface");
  const mediumFilters = searchParams.getAll("medium");
  const styleFilters = searchParams.getAll("style");
  const colorFilters = searchParams.getAll("color");
  const popular = searchParams.get("popular") === "true";

  function surpriseMe() {
    if (!paintings.length) return;
    const painting = paintings[Math.floor(Math.random() * paintings.length)];
    navigate(`/paintings/${painting.id}`);
  }

  useEffect(() => {
    setQueryInput(searchParams.get("q") || "");
  }, [searchParams]);

  const loadPaintings = useCallback(async () => {
    setLoading(true);
    setError("");
    setSuggestions([]);
    setSuggestionReason("");

    const params = new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
    });
    const naturalLanguageSearch = searchParams.get("nl") === "true";
    const searchText = naturalLanguageSearch
      ? searchParams.get("text")
      : searchParams.get("q");
    if (searchText) params.set("q", searchText);
    for (const name of ["sort", "popular"]) {
      const value = searchParams.get(name);
      if (value) params.set(name, value);
    }
    for (const name of ["category", "surface", "medium", "style", "color"]) {
      for (const value of searchParams.getAll(name)) {
        params.append(name, value);
      }
    }

    try {
      const result = await apiRequest(`/api/paintings?${params.toString()}`);
      setPaintings(result.items);
      setPagination(result.pagination);
      setSuggestions(result.suggestions || []);
      setSuggestionReason(result.suggestionReason || "");
      const filterCount = ["category", "surface", "medium", "style", "color", "popular"]
        .reduce((count, name) => count + searchParams.getAll(name).length, 0);
      void trackEvent("gallery_search", {
        resultCount: result.pagination.total,
        filterCount,
      });
    } catch (requestError) {
      setError(requestError.message);
      setPaintings([]);
      setSuggestions([]);
      setSuggestionReason("");
    } finally {
      setLoading(false);
    }
  }, [page, searchParams]);

  useEffect(() => {
    loadPaintings();
  }, [loadPaintings]);

  useEffect(() => {
    apiRequest("/api/paintings/facets")
      .then(setFacets)
      .catch((requestError) => setError(requestError.message));
  }, []);

  useEffect(() => {
    let active = true;
    setRecommendationsLoading(true);
    setRecommendationsError("");

    apiRequest("/api/recommendations")
      .then((result) => {
        if (active) setRecommendations(result.items);
      })
      .catch((requestError) => {
        if (active) setRecommendationsError(requestError.message);
      })
      .finally(() => {
        if (active) setRecommendationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  async function applySearch(event) {
    event.preventDefault();
    const value = queryInput.trim();
    setSearchError("");
    setSearchFeedback({ corrections: [], warnings: [] });
    if (!value) {
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      next.delete("text");
      next.delete("nl");
      next.delete("page");
      setSearchParams(next);
      return;
    }

    setSearching(true);
    try {
      const parsed = await apiRequest("/api/search/parse", {
        method: "POST",
        body: JSON.stringify({ query: value }),
      });
      const next = new URLSearchParams();
      const sort = searchParams.get("sort");
      if (sort) next.set("sort", sort);
      next.set("q", value);
      next.set("nl", "true");
      if (parsed.text) next.set("text", parsed.text);
      for (const [filterName, values] of Object.entries(parsed.filters)) {
        for (const filterValue of values) next.append(filterName, filterValue);
      }
      setSearchFeedback({
        corrections: parsed.corrections,
        warnings: parsed.warnings,
      });
      setSearchParams(next);
    } catch (requestError) {
      setSearchError(requestError.message);
    } finally {
      setSearching(false);
    }
  }

  function toggleFacet(name, value) {
    const next = new URLSearchParams(searchParams);
    const selected = next.getAll(name);
    next.delete(name);
    if (!selected.includes(value)) {
      for (const item of selected) next.append(name, item);
      next.append(name, value);
    } else {
      for (const item of selected.filter((item) => item !== value)) {
        next.append(name, item);
      }
    }
    next.delete("page");
    setSearchParams(next);
  }

  function changeSort(event) {
    const next = new URLSearchParams(searchParams);
    if (event.target.value === "popular") next.delete("sort");
    else next.set("sort", event.target.value);
    next.delete("page");
    setSearchParams(next);
  }

  function clearFilters() {
    setQueryInput("");
    setSearchError("");
    setSearchFeedback({ corrections: [], warnings: [] });
    setSearchParams(new URLSearchParams());
  }

  function removeChip(name, value) {
    if (name === "q") {
      setQueryInput("");
      const next = new URLSearchParams(searchParams);
      next.delete("q");
      next.delete("text");
      next.delete("nl");
      next.delete("page");
      setSearchParams(next);
      return;
    }
    toggleFacet(name, value);
  }

  function goToPage(nextPage) {
    const next = new URLSearchParams(searchParams);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderPagination() {
    if (pagination.pages <= 1) return null;
    const firstPage = Math.max(1, Math.min(page - 3, pagination.pages - 6));
    const visiblePages = Array.from(
      { length: Math.min(pagination.pages, 7) },
      (_, index) => firstPage + index,
    );

    return (
      <Pagination className="justify-content-center mt-4">
        <Pagination.Prev disabled={page === 1} onClick={() => goToPage(page - 1)} />
        {visiblePages.map((number) => (
          <Pagination.Item active={number === page} key={number} onClick={() => goToPage(number)}>
            {number}
          </Pagination.Item>
        ))}
        <Pagination.Next
          disabled={page === pagination.pages}
          onClick={() => goToPage(page + 1)}
        />
      </Pagination>
    );
  }

  const chips = [
    ...(searchParams.get("q") ? [{ name: "q", value: searchParams.get("q"), label: `Search: ${searchParams.get("q")}` }] : []),
    ...categoryFilters.map((value) => ({ name: "category", value, label: `Type: ${value}` })),
    ...surfaceFilters.map((value) => ({ name: "surface", value, label: `Surface: ${value}` })),
    ...mediumFilters.map((value) => ({ name: "medium", value, label: `Medium: ${value}` })),
    ...styleFilters.map((value) => ({ name: "style", value, label: `Style: ${value}` })),
    ...colorFilters.map((value) => ({ name: "color", value, label: `Colour: ${value}` })),
    ...(popular ? [{ name: "popular", value: "true", label: "Popular" }] : []),
  ];
  const activeFilterCount = categoryFilters.length
    + surfaceFilters.length
    + mediumFilters.length
    + styleFilters.length
    + colorFilters.length
    + (popular ? 1 : 0);
  const spotlightPaintings = paintings
    .filter((painting, index, list) => (
      painting.artist_name
      && list.findIndex((item) => item.artist_name === painting.artist_name) === index
    ))
    .slice(0, 2);

  return (
    <>
      <section className="gallery-hero">
        <Container>
          <div className="gallery-explore-heading">
            <p className="eyebrow">ArtMind collection</p>
            <h1>What would you like to explore?</h1>
            <p>Discover paintings through their stories, subjects, styles, and colours.</p>
            <div className="gallery-hero-actions">
              <Button disabled={!paintings.length} onClick={surpriseMe} variant="outline-dark">
                <span>Surprise me</span><IconSparkle size={16} />
              </Button>
              <a className="gallery-hero-link" href="#collection">
                <span>Explore the collection</span><IconArrowRight size={16} />
              </a>
            </div>
          </div>
        </Container>
      </section>

      {!searchParams.toString() && paintings.length > 0 && (
        <>
          <section className="daily-section" aria-labelledby="daily-art-title">
            <Container>
              <div className="section-heading daily-discover-heading">
                <h2 id="daily-art-title">Discover Something Beautiful</h2>
                <p>Find inspiration in today's ArtMind collection</p>
              </div>
              <div className="daily-grid">
                {paintings.slice(0, 5).map((painting, index) => (
                  <Link
                    aria-label={`Explore ${painting.title}${painting.artist_name ? ` by ${painting.artist_name}` : ""}`}
                    className={`daily-card daily-card-${index + 1}`}
                    key={painting.id}
                    to={`/paintings/${painting.id}`}
                  >
                    <img
                      alt=""
                      loading={index < 2 ? "eager" : "lazy"}
                      src={discoveryImageUrl(painting, index)}
                    />
                    <span className="image-overlay">
                      <span>{painting.category || "Painting"}</span>
                      <strong>{painting.title}</strong>
                    </span>
                  </Link>
                ))}
              </div>
            </Container>
          </section>

          <section className="featured-banner" aria-label="ArtMind inspiration">
            <div className="banner-images" aria-hidden="true">
              {paintings.slice(0, 4).map((painting, index) => (
                <img
                  alt=""
                  key={painting.id}
                  loading="lazy"
                  src={discoveryImageUrl(painting, index)}
                />
              ))}
            </div>
            <div className="banner-text">
              <h2>Art is Everywhere</h2>
              <p>Discover inspiration through creativity.</p>
            </div>
          </section>

          <section className="recommended-section" aria-labelledby="recommended-title">
            <div className="section-heading">
              <h2 id="recommended-title">Recommended Discoveries</h2>
              <p>Explore artworks selected to inspire you</p>
            </div>
            {recommendationsError && (
              <Alert variant="warning">
                Recommendations could not be loaded: {recommendationsError}
              </Alert>
            )}
            {recommendationsLoading ? (
              <div className="state-panel" role="status">
                <Spinner animation="border" size="sm" />
                <p className="mt-2 mb-0">Finding paintings for you...</p>
              </div>
            ) : recommendations.length ? (
              <div className="recommended-grid">
                {recommendations.slice(0, 4).map((painting, index) => (
                  <Link
                    className="recommended-card"
                    key={painting.id}
                    to={`/paintings/${painting.id}`}
                  >
                    <img
                      alt=""
                      loading="lazy"
                      src={discoveryImageUrl(painting, index)}
                    />
                    <h3>{painting.title}</h3>
                    <p>{painting.reason || painting.artist_name || "Explore this artwork"}</p>
                  </Link>
                ))}
              </div>
            ) : !recommendationsError ? (
              <div className="state-panel">
                <p>No recommendations are available yet. Explore a few paintings to get started.</p>
              </div>
            ) : null}
          </section>

          {paintings.length > 5 && (
            <section className="collection-section" aria-labelledby="featured-collection-title">
              <div className="section-heading">
                <h2 id="featured-collection-title">Featured Collection</h2>
                <p>A journey through creativity and imagination</p>
              </div>
              <div className="collection-gallery">
                {paintings.slice(5, 9).map((painting, index) => (
                  <Link
                    aria-label={`Explore ${painting.title}`}
                    className="collection-card"
                    key={painting.id}
                    to={`/paintings/${painting.id}`}
                  >
                    <img
                      alt=""
                      loading="lazy"
                      src={discoveryImageUrl(painting, index + 1)}
                    />
                    <span>{`0${index + 1}`}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <Container className="gallery-container">
        {error && <Alert variant="danger">{error}</Alert>}
        {searchError && <Alert variant="danger">{searchError}</Alert>}
        {searchFeedback.corrections.length > 0 && (
          <Alert variant="info">
            Search adjusted for a possible typo:{" "}
            {searchFeedback.corrections.map((item) => `${item.from} -> ${item.to}`).join(", ")}.
          </Alert>
        )}
        {searchFeedback.warnings.map((warning) => (
          <Alert key={warning} variant="warning">{warning}</Alert>
        ))}

        {!searchParams.toString() && facets && (
          <div className="discovery-shelves">
            <section className="discovery-shelf" aria-labelledby="ways-to-explore-title">
              <div className="discovery-shelf-heading">
                <div>
                  <p className="eyebrow mb-1">Start anywhere</p>
                  <h2 id="ways-to-explore-title">Five ways to explore ArtMind</h2>
                </div>
                <span>Follow a subject, a colour, or your curiosity</span>
              </div>
              <nav className="discovery-way-list" aria-label="Ways to explore ArtMind">
                <a href="#browse-categories-title" className="discovery-path-link"><span>By subject</span><IconArrowRight size={14} /></a>
                <a href="#browse-colours-title" className="discovery-path-link"><span>By colour</span><IconArrowRight size={14} /></a>
                <a href="#gallery-search" className="discovery-path-link"><span>Describe what you like</span><IconArrowRight size={14} /></a>
                <Link to="/recognize" className="discovery-path-link"><span>Search from an image</span><IconArrowRight size={14} /></Link>
                <Link to="/dashboard" className="discovery-path-link"><span>Personal recommendations</span><IconArrowRight size={14} /></Link>
              </nav>
            </section>

            <section className="discovery-shelf" aria-labelledby="browse-categories-title">
              <div className="discovery-shelf-heading">
                <div>
                  <p className="eyebrow mb-1">Browse by subject</p>
                  <h2 id="browse-categories-title">Explore Art Collections</h2>
                </div>
                <span>Find paintings gathered around shared ideas</span>
              </div>
              <div className="discovery-category-grid">
                {facets.categories.map((category, index) => {
                  const artwork = paintings.find((painting) => painting.category === category.value);
                  return (
                    <button
                      className={`discovery-category-card discovery-category-${(index % 4) + 1}`}
                      key={category.value}
                      onClick={() => toggleFacet("category", category.value)}
                      type="button"
                    >
                      {artwork && (
                        <img
                          alt=""
                          className="discovery-category-image"
                          loading="lazy"
                          src={discoveryImageUrl(artwork, paintings.indexOf(artwork))}
                        />
                      )}
                      <span className="discovery-category-index">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="discovery-category-name">{category.value}</span>
                      <span className="discovery-category-count">
                        {category.count} {category.count === 1 ? "painting" : "paintings"}
                      </span>
                      <span className="discovery-category-arrow" aria-hidden="true"><IconArrowRight size={16} /></span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="discovery-shelf palette-shelf" aria-labelledby="browse-colours-title">
              <div className="discovery-shelf-heading">
                <div>
                  <p className="eyebrow mb-1">Find your palette</p>
                  <h2 id="browse-colours-title">Explore by colour</h2>
                </div>
                <span>Choose a colour to filter the collection</span>
              </div>
              <div className="discovery-color-list">
                {discoveryColors.map((color) => {
                  const selected = searchParams.getAll("color").includes(color.name.toLowerCase());
                  return (
                    <button
                      aria-pressed={selected}
                      className={`discovery-color-button${selected ? " is-selected" : ""}`}
                      key={color.name}
                      onClick={() => toggleFacet("color", color.name.toLowerCase())}
                      type="button"
                    >
                      <span
                        aria-hidden="true"
                        className="discovery-color-swatch"
                        style={{ "--discovery-swatch": color.hex }}
                      />
                      <span className="discovery-color-name">{color.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
            <section className="discovery-shelf" aria-labelledby="discovery-journeys-title">
              <div className="discovery-shelf-heading">
                <div>
                  <p className="eyebrow mb-1">Take the next step</p>
                  <h2 id="discovery-journeys-title">Choose your art adventure</h2>
                </div>
                <span>More ways to make the collection your own</span>
              </div>
              <div className="discovery-journey-grid">
                {discoveryJourneys.map((journey, index) => {
                  const artwork = paintings.length
                    ? paintings[(index + 3) % paintings.length]
                    : null;
                  return (
                    <Link
                      className={`discovery-journey-card discovery-journey-${index + 1}`}
                      key={journey.title}
                      to={journey.to}
                    >
                      {artwork && (
                        <img
                          alt=""
                          className="discovery-journey-image"
                          loading="lazy"
                          src={discoveryImageUrl(artwork, index + 3)}
                        />
                      )}
                      <span className="discovery-journey-copy">
                        <strong>{journey.title}</strong>
                        <span>{journey.description}</span>
                        <span className="discovery-journey-arrow" aria-hidden="true"><IconArrowRight size={18} /></span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>

            <section className="discovery-shelf" aria-labelledby="more-discoveries-title">
              <div className="discovery-shelf-heading">
                <div>
                  <p className="eyebrow mb-1">Follow a thread</p>
                  <h2 id="more-discoveries-title">More Ways to Discover</h2>
                </div>
                <span>Explore by style and medium</span>
              </div>
              <div className="explore-tags">
                {[
                  ...(facets.styles || []).map((item) => ({ name: item.value, filter: "style" })),
                  ...(facets.mediums || []).map((item) => ({ name: item.value, filter: "medium" })),
                ].slice(0, 10).map((tag) => (
                  <button
                    aria-pressed={searchParams.getAll(tag.filter).includes(tag.name)}
                    key={`${tag.filter}-${tag.name}`}
                    onClick={() => toggleFacet(tag.filter, tag.name)}
                    type="button"
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {!searchParams.toString() && spotlightPaintings.length > 0 && (
          <section className="spotlight-section" aria-labelledby="artist-spotlight-title">
            <div className="section-heading">
              <h2 id="artist-spotlight-title">Artist Spotlight</h2>
              <p>Discover the artists behind remarkable works</p>
            </div>
            <div className="spotlight-grid">
              {spotlightPaintings.map((painting, index) => (
                <Link
                  className="spotlight-card"
                  key={painting.id}
                  to={`/paintings/${painting.id}`}
                >
                  <img
                    alt=""
                    loading="lazy"
                    src={discoveryImageUrl(painting, index)}
                  />
                  <div>
                    <span>FEATURED ARTWORK</span>
                    <h3>{painting.artist_name}</h3>
                    <p>{painting.title} | {painting.category || "Painting"}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="gallery-controls" id="gallery-search">
          <Form className="gallery-search-row" onSubmit={applySearch}>
            <div className="gallery-search-control">
              <Form.Label htmlFor="painting-search">Describe the paintings you want</Form.Label>
              <div className="gallery-search-input">
                <Form.Control
                  id="painting-search"
                  maxLength={200}
                  onChange={(event) => setQueryInput(event.target.value)}
                  placeholder="Try: oil paintings with nature themes"
                  value={queryInput}
                />
                <Button disabled={searching} type="submit">
                  {searching ? "Understanding..." : "Search"}
                </Button>
              </div>
            </div>
            <div className="gallery-sort-control">
              <Form.Label htmlFor="sort-filter">Sort by</Form.Label>
              <Form.Select
                id="sort-filter"
                onChange={changeSort}
                value={searchParams.get("sort") || "popular"}
              >
                <option value="popular">Popular</option>
                <option value="newest">Newest</option>
                <option value="title">Title A-Z</option>
              </Form.Select>
            </div>
          </Form>

          <div className="filter-toolbar" aria-label="Filter paintings">
            <div className="filter-toolbar-options">
              <FilterDropdown
                items={facets?.categories}
                name="category"
                onToggle={toggleFacet}
                selected={categoryFilters}
                title="Category"
              />
              <FilterDropdown
                items={facets?.surfaces}
                name="surface"
                onToggle={toggleFacet}
                selected={surfaceFilters}
                title="Surface"
              />
              <FilterDropdown
                items={facets?.mediums}
                name="medium"
                onToggle={toggleFacet}
                selected={mediumFilters}
                title="Medium"
              />
              <FilterDropdown
                items={facets?.styles}
                name="style"
                onToggle={toggleFacet}
                selected={styleFilters}
                title="Style"
              />
              <FilterDropdown
                items={facets?.popularity}
                name="popular"
                onToggle={toggleFacet}
                selected={popular ? ["true"] : []}
                title="Popularity"
              />
              <FilterDropdown
                items={discoveryColors.map((color) => ({
                  value: color.name.toLowerCase(),
                  label: color.name,
                }))}
                name="color"
                onToggle={toggleFacet}
                selected={colorFilters}
                title="Color"
              />
            </div>
            <div className="filter-toolbar-actions">
              <span
                aria-label={`${activeFilterCount} active filters`}
                className="filter-active-count"
                title={`${activeFilterCount} active filters`}
              >
                {activeFilterCount}
              </span>
              <Button
                className="filter-reset-button"
                onClick={clearFilters}
                type="button"
                variant="outline-secondary"
              >
                <IconClose size={14} className="me-1" />
                Reset filters
              </Button>
            </div>
          </div>
        </div>

        {chips.length > 0 && (
          <div className="active-filter-chips" aria-label="Active filters">
            <span className="fw-semibold">Filters:</span>
            {chips.map((chip) => (
              <Button
                aria-label={`Remove ${chip.label} filter`}
                className="filter-chip"
                key={`${chip.name}-${chip.value}`}
                onClick={() => removeChip(chip.name, chip.value)}
                size="sm"
                variant="outline-primary"
              >
                <span>{chip.label}</span>
                <IconClose size={14} className="chip-close-icon" />
              </Button>
            ))}
          </div>
        )}
        {searchParams.getAll("color").length > 0 && (
          <p className="selected-colour">
            Selected colour: {searchParams.getAll("color").map((color) => (
              color.charAt(0).toUpperCase() + color.slice(1)
            )).join(", ")}
          </p>
        )}

        <div className="gallery-heading" id="collection">
          <div>
            <p className="eyebrow mb-1">The collection</p>
            <h2>Explore paintings</h2>
          </div>
          {!loading && <span className="text-muted">{pagination.total} paintings</span>}
        </div>

        {loading ? (
          <div className="state-panel" role="status">
            <Spinner animation="border" />
            <p className="mt-3 mb-0">Loading the gallery...</p>
          </div>
        ) : paintings.length ? (
          <>
            <Row className="g-4">
              {paintings.map((painting) => (
                <Col key={painting.id} xs={12} sm={6} lg={4} xl={3}>
                  <PaintingCard painting={painting} />
                </Col>
              ))}
            </Row>
            {renderPagination()}
          </>
        ) : !error ? (
          <>
            <div className="state-panel">
              <h3>No paintings found</h3>
              <p>Try changing a filter or clearing your search.</p>
              <Button onClick={clearFilters} variant="outline-primary">Clear filters</Button>
            </div>
            {suggestions.length > 0 && (
              <section className="mt-4" aria-labelledby="closest-matches-title">
                <h3 id="closest-matches-title">Closest matches</h3>
                <p className="text-muted">{suggestionReason}</p>
                <Row className="g-4">
                  {suggestions.map((painting) => (
                    <Col key={painting.id} xs={12} sm={6} lg={4} xl={3}>
                      <PaintingCard painting={painting} />
                    </Col>
                  ))}
                </Row>
              </section>
            )}
          </>
        ) : null}

        {user?.role === "admin" && (
          <AdminPanel paintings={paintings} onChanged={loadPaintings} />
        )}
      </Container>
    </>
  );
}
