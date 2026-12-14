const apiBaseUrl =
  import.meta.env?.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:8080`;

// Shared HTTP transport: session cookie and server error text.
export async function request(path, options = {}) {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });

  const contentType = response.headers.get("content-type");
  const data = contentType?.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const error = new Error(
      typeof data === "string"
        ? data || "Request failed."
        : data.detail || data.message || data.error || "Request failed.",
    );
    error.status = response.status;
    throw error;
  }

  return data;
}
