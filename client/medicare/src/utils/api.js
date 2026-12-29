const rawUrl = (import.meta.env.VITE_API_URL || "http://localhost:3001/api").trim();
const cleanUrl = rawUrl.endsWith("/") ? rawUrl.slice(0, -1) : rawUrl;
const BASE_URL = cleanUrl.endsWith("/api") ? cleanUrl : `${cleanUrl}/api`;

const TOKEN_KEY = "authToken";
const USER_KEY = "authUser";

export const authTokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export const authUserStore = {
  get: () => {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
      return null;
    }
  },
  set: (info) => localStorage.setItem(USER_KEY, JSON.stringify(info)),
  clear: () => localStorage.removeItem(USER_KEY),
};

// Backwards-compatible aliases pointing to the unified session store
export const doctorTokenStore = authTokenStore;
export const doctorInfoStore = {
  get: authUserStore.get,
  set: (info) => {
    const prev = authUserStore.get() || {};
    authUserStore.set({
      ...prev,
      ...info,
      role: info?.role || prev.role || "doctor",
      id: info?.id || info?._id || prev.id,
      _id: info?._id || info?.id || prev._id,
    });
  },
  clear: authUserStore.clear,
};

async function request(path, { method = "GET", body, token, isForm = false, skipAuth = false } = {}) {
  const headers = {};
  if (!isForm) headers["Content-Type"] = "application/json";

  const storedToken = authTokenStore.get();
  const usedStoredToken = !skipAuth && !token && !!storedToken;
  const authToken = skipAuth ? null : (token || storedToken);
  if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new Error("Could not reach the server. Is it running?");
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (res.status === 401 && usedStoredToken) {
    authTokenStore.clear();
    authUserStore.clear();
  }

  if (!res.ok) {
    const message = data?.message || data?.error || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  get: (path, opts) => request(path, { ...opts, method: "GET" }),
  post: (path, body, opts) => request(path, { ...opts, method: "POST", body }),
  put: (path, body, opts) => request(path, { ...opts, method: "PUT", body }),
  del: (path, opts) => request(path, { ...opts, method: "DELETE" }),
};

export default BASE_URL;
