import { setAuthToken } from "./api";

export function saveSession(session) {
  localStorage.setItem("session", JSON.stringify(session));
  setAuthToken(session?.token);
}

export function loadSession() {
  const raw = localStorage.getItem("session");
  if (!raw) return null;

  try {
    const session = JSON.parse(raw);
    setAuthToken(session?.token);
    return session;
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem("session");
  setAuthToken(null);
}
