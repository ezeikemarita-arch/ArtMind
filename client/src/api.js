export const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

if (!apiBaseUrl) {
  throw new Error("VITE_API_BASE_URL is not configured");
}
const missingArtworkSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
    <rect width="800" height="1000" fill="#f2eee8"/>
    <path d="M250 680 390 520l95 105 75-80 120 135H250Z" fill="#d2c8bc"/>
    <circle cx="540" cy="390" r="52" fill="#d2c8bc"/>
    <rect x="220" y="280" width="360" height="440" rx="8" fill="none" stroke="#b8aa9a" stroke-width="12"/>
  </svg>
`;
const missingArtworkImage = `data:image/svg+xml,${encodeURIComponent(missingArtworkSvg)}`;

export async function apiRequest(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const isFormData = options.body instanceof FormData;

  if (options.body && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  } catch {
    throw new Error("Could not reach the API. Check that the Express server is running.");
  }

  const payload = response.status === 204
    ? null
    : await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(payload?.error || `The API request failed (${response.status}).`);
  }

  return payload;
}

export function paintingImageUrl(imageUrl) {
  if (imageUrl?.startsWith("/uploads/")) {
    return `${apiBaseUrl}${imageUrl}`;
  }
  if (imageUrl?.startsWith("/api/paintings/") && imageUrl.endsWith("/image")) {
    return `${apiBaseUrl}${imageUrl}`;
  }
  if (!imageUrl || imageUrl.includes("placehold.co")) {
    return missingArtworkImage;
  }
  return imageUrl;
}
