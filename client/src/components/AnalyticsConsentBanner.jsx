import { useEffect, useState } from "react";
import { Alert, Button } from "react-bootstrap";
import { readAnalyticsConsent, updateAnalyticsConsent } from "../analytics.js";

export default function AnalyticsConsentBanner() {
  const [choice, setChoice] = useState(readAnalyticsConsent);
  const [editing, setEditing] = useState(() => readAnalyticsConsent() === null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function showAnalyticsError(event) {
      setError(event.detail?.message || "Analytics could not be saved.");
    }
    window.addEventListener("artmind-analytics-error", showAnalyticsError);
    return () => window.removeEventListener("artmind-analytics-error", showAnalyticsError);
  }, []);

  async function saveChoice(nextChoice) {
    setSaving(true);
    setError("");
    try {
      await updateAnalyticsConsent(nextChoice);
      setChoice(nextChoice);
      setEditing(false);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {editing ? (
        <section
          aria-label="Analytics consent"
          className="analytics-consent-banner"
          role="dialog"
        >
          <div>
            <strong>Help improve ArtMind?</strong>
            <p>
              Optional analytics use a random browser ID and never include your search text. When you
              are signed in, consented events are also linked to your account. Signed-in dashboard
              history is a separate account feature and is not controlled by this choice.
            </p>
          </div>
          <div className="analytics-consent-actions">
            <Button disabled={saving} onClick={() => saveChoice("accepted")} size="sm">
              Accept analytics
            </Button>
            <Button
              disabled={saving}
              onClick={() => saveChoice("rejected")}
              size="sm"
              variant="outline-secondary"
            >
              Reject
            </Button>
            {choice && (
              <Button
                disabled={saving}
                onClick={() => setEditing(false)}
                size="sm"
                variant="link"
              >
                Cancel
              </Button>
            )}
          </div>
        </section>
      ) : (
        <Button
          className="analytics-preferences"
          onClick={() => setEditing(true)}
          size="sm"
          variant="outline-secondary"
        >
          Privacy settings
        </Button>
      )}
      {error && (
        <Alert
          className="analytics-error"
          dismissible
          onClose={() => setError("")}
          variant="warning"
        >
          {error}
        </Alert>
      )}
    </>
  );
}
