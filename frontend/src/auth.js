export const AUTH_KEY = "sentifi_user";

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(AUTH_KEY) || "null");
  } catch {
    return null;
  }
}

export function setSession(value) {
  localStorage.setItem(AUTH_KEY, JSON.stringify(value));
}

export function clearSession() {
  localStorage.removeItem(AUTH_KEY);
}

// API helpers may return an Axios response or plain data; normalise both.
export const unwrap = (r) => (r && r.data !== undefined ? r.data : r);
