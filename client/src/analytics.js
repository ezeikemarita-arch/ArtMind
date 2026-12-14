import { apiRequest } from "./api.js";

const consentStorageKey = "artmind.analytics.consent";
const anonymousIdStorageKey = "artmind.analytics.anonymous-id";

export function readAnalyticsConsent() {
  try {
    const savedChoice = window.localStorage.getItem(consentStorageKey);
    return savedChoice === "accepted" || savedChoice === "rejected" ? savedChoice : null;
  } catch {
    return null;
  }
}

function getAnonymousId() {
  const savedId = window.localStorage.getItem(anonymousIdStorageKey);
  if (savedId) return savedId;
  if (!window.crypto?.randomUUID) {
    throw new Error("This browser cannot create a secure anonymous analytics ID.");
  }
  const anonymousId = window.crypto.randomUUID();
  window.localStorage.setItem(anonymousIdStorageKey, anonymousId);
  return anonymousId;
}

function reportAnalyticsError(error) {
  if (typeof window === "undefined") return;
  const message = error instanceof Error ? error.message : "Analytics could not be saved.";
  window.dispatchEvent(new CustomEvent("artmind-analytics-error", { detail: { message } }));
}

export async function trackEvent(eventType, payload = {}) {
  if (typeof window === "undefined" || readAnalyticsConsent() !== "accepted") return;

  try {
    const anonymousId = getAnonymousId();
    await apiRequest("/api/analytics/events", {
      method: "POST",
      body: JSON.stringify({ anonymousId, eventType, payload }),
    });
  } catch (error) {
    reportAnalyticsError(error);
  }
}

export async function updateAnalyticsConsent(choice) {
  if (choice !== "accepted" && choice !== "rejected") {
    throw new Error("Choose whether to accept or reject analytics.");
  }

  if (choice === "accepted") {
    getAnonymousId();
    window.localStorage.setItem(consentStorageKey, choice);
    return;
  }

  const previousId = window.localStorage.getItem(anonymousIdStorageKey);
  window.localStorage.setItem(consentStorageKey, choice);
  if (!previousId) return;
  try {
    await apiRequest("/api/analytics/events", {
      method: "DELETE",
      body: JSON.stringify({ anonymousId: previousId }),
    });
    window.localStorage.removeItem(anonymousIdStorageKey);
  } catch (error) {
    reportAnalyticsError(error);
  }
}
