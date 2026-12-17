import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Container,
  Spinner,
  Table,
} from "react-bootstrap";
import { Link } from "react-router-dom";
import { apiRequest } from "../api.js";

export default function AdminAnalyticsPage({ user, isAuthLoading, onSignIn }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (user?.role !== "admin") {
      setLoading(false);
      setAnalytics(null);
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setError("");
    apiRequest("/api/analytics/admin")
      .then((result) => {
        if (active) setAnalytics(result);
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
  }, [user?.id, user?.role]);

  if (isAuthLoading || (user?.role === "admin" && loading)) {
    return (
      <Container className="state-panel" role="status">
        <Spinner animation="border" />
        <p className="mt-3 mb-0">Loading analytics...</p>
      </Container>
    );
  }

  if (!user) {
    return (
      <Container className="gallery-container admin-analytics-page">
        <section className="collection-intro collection-intro-compact admin-intro">
          <div className="collection-intro-copy">
            <p className="eyebrow mb-1">ArtMind / portal insights</p>
            <h1>Administrator trends</h1>
            <p>Sign in with an administrator account to view catalogue activity.</p>
          </div>
          <Button onClick={onSignIn}>Sign in</Button>
        </section>
      </Container>
    );
  }

  if (user.role !== "admin") {
    return (
      <Container className="gallery-container">
        <Alert variant="warning">Administrator access is required to view these trends.</Alert>
        <Button as={Link} to="/" variant="outline-primary">Back to gallery</Button>
      </Container>
    );
  }

  return (
    <Container className="gallery-container admin-analytics-page">
      <section className="collection-intro collection-intro-compact admin-intro">
        <div className="collection-intro-copy">
          <p className="eyebrow mb-1">ArtMind / Portal insights / Last 30 days</p>
          <h1>Administrator trends</h1>
          <p>
            A considered view of catalogue activity. Analytics events are collected
            only after consent; view totals are aggregated and exclude account details.
          </p>
        </div>
      </section>
      {error && <Alert variant="danger">{error}</Alert>}

      <section className="dashboard-section" aria-labelledby="event-summary-title">
        <h2 id="event-summary-title">Events by type</h2>
        {analytics?.eventsByType.length ? (
          <div className="admin-analytics-summary">
            {analytics.eventsByType.map((event) => (
              <div className="dashboard-insight" key={event.value}>
                <span className="dashboard-insight-value">{event.count}</span>
                <span>{event.value.replaceAll("_", " ")}</span>
              </div>
            ))}
          </div>
        ) : !error ? (
          <div className="dashboard-empty">
            <p>No consented analytics events have been recorded in the last 30 days.</p>
          </div>
        ) : null}
      </section>

      <section className="dashboard-section" aria-labelledby="daily-events-title">
        <h2 id="daily-events-title">Daily activity</h2>
        {analytics?.dailyEvents.length ? (
          <div className="table-responsive">
            <Table hover>
              <thead><tr><th>Date</th><th>Events</th></tr></thead>
              <tbody>
                {analytics.dailyEvents.map((day) => (
                  <tr key={day.day}><td>{day.day}</td><td>{day.count}</td></tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : !error ? (
          <div className="dashboard-empty"><p>No daily analytics to show yet.</p></div>
        ) : null}
      </section>

      <section className="dashboard-section" aria-labelledby="top-viewed-title">
        <h2 id="top-viewed-title">Most viewed paintings</h2>
        {analytics?.topViewedPaintings.length ? (
          <div className="table-responsive">
            <Table hover>
              <thead><tr><th>Painting</th><th>Category</th><th>Views</th></tr></thead>
              <tbody>
                {analytics.topViewedPaintings.map((painting) => (
                  <tr key={painting.id}>
                    <td>{painting.title}</td>
                    <td>{painting.category}</td>
                    <td>{painting.views}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : !error ? (
          <div className="dashboard-empty"><p>No painting views have been recorded in the last 30 days.</p></div>
        ) : null}
      </section>

      <section className="dashboard-section" aria-labelledby="trending-categories-title">
        <h2 id="trending-categories-title">Trending categories (last 7 days)</h2>
        {analytics?.trendingCategories.length ? (
          <div className="admin-analytics-summary">
            {analytics.trendingCategories.map((category) => (
              <div className="dashboard-insight" key={category.value}>
                <span className="dashboard-insight-value">{category.count}</span>
                <span>{category.value}</span>
              </div>
            ))}
          </div>
        ) : !error ? (
          <div className="dashboard-empty"><p>No category trends are available yet.</p></div>
        ) : null}
      </section>

      <section className="dashboard-section" aria-labelledby="search-outcomes-title">
        <h2 id="search-outcomes-title">Search outcomes (last 30 days)</h2>
        {analytics && (
          <p>
            Searches with no results: <strong>{analytics.searchesWithNoResults}</strong>.
            Query text is not stored, so this is an aggregate count only.
          </p>
        )}
      </section>

      <section className="dashboard-section" aria-labelledby="chat-topics-title">
        <h2 id="chat-topics-title">Assistant topics (last 30 days)</h2>
        {analytics?.chatTopics.length ? (
          <div className="admin-analytics-summary">
            {analytics.chatTopics.map((topic) => (
              <div className="dashboard-insight" key={topic.value}>
                <span className="dashboard-insight-value">{topic.count}</span>
                <span>{topic.value.replaceAll("_", " ")}</span>
              </div>
            ))}
          </div>
        ) : !error ? (
          <div className="dashboard-empty"><p>No consented assistant topic events yet.</p></div>
        ) : null}
      </section>

      <section className="dashboard-section" aria-labelledby="recognition-stats-title">
        <h2 id="recognition-stats-title">Image recognition (last 30 days)</h2>
        {analytics && (
          <p>
            Analyses: <strong>{analytics.recognitionStats.count}</strong>;
            average relative category score:{" "}
            <strong>{analytics.recognitionStats.average_category_score ?? "N/A"}</strong>.
            This score is not a measured accuracy rate.
          </p>
        )}
      </section>

      <section className="dashboard-section" aria-labelledby="page-duration-title">
        <h2 id="page-duration-title">Average page time (last 30 days)</h2>
        {analytics?.averagePageDurations.length ? (
          <div className="admin-analytics-summary">
            {analytics.averagePageDurations.map((page) => (
              <div className="dashboard-insight" key={page.value}>
                <span className="dashboard-insight-value">{page.average_seconds}s</span>
                <span>{page.value.replaceAll("_", " ")}</span>
              </div>
            ))}
          </div>
        ) : !error ? (
          <div className="dashboard-empty"><p>No page-duration events are available yet.</p></div>
        ) : null}
      </section>
    </Container>
  );
}
