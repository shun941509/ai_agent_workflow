export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = "GET", body, revision, signal, zip = false } = {}) {
  const headers = { Accept: zip ? "application/zip" : "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  if (revision !== undefined) headers["If-Match"] = '"' + revision + '"';
  let response;
  try {
    response = await fetch(path, {
      method, headers, body: body ? JSON.stringify(body) : undefined, signal,
      credentials: "omit", mode: "same-origin", redirect: "error", cache: "no-store"
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("로컬 서버 연결을 확인하고 다시 시도해 주세요.", 0);
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    throw new ApiError(result?.error || "요청을 처리할 수 없습니다.", response.status);
  }
  if (response.status === 204) return null;
  if (zip) {
    if (!response.headers.get("Content-Type")?.startsWith("application/zip")) throw new ApiError("ZIP 응답을 확인할 수 없습니다.", 0);
    return response.blob();
  }
  return response.json();
}
