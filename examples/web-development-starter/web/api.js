export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function request(path, { method = "GET", task, version, signal } = {}) {
  const headers = { Accept: "application/json" };
  if (task) headers["Content-Type"] = "application/json";
  if (version) headers["If-Match"] = '"' + version + '"';
  let response;
  try {
    response = await fetch(path, {
      method, headers, signal, body: task ? JSON.stringify(task) : undefined,
      mode: "same-origin", credentials: "omit", cache: "no-store", redirect: "error"
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ApiError("로컬 서버에 연결할 수 없습니다. 서버가 실행 중인지 확인해 주세요.", 0);
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(data?.error || "요청을 처리할 수 없습니다.", response.status);
  if (!data) throw new ApiError("서버 응답을 읽을 수 없습니다. 다시 시도해 주세요.", response.status);
  return data;
}
