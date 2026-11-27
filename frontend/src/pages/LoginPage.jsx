import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { AlertCircle, BarChart3, LogIn } from "lucide-react";
import { loginUser } from "../api/auth.api.js";
import { getSession, setSession, unwrap } from "../auth.js";

function formatErrorDetail(detail, fallback) {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const field =
            Array.isArray(item.loc) && item.loc.length > 0
              ? `${item.loc[item.loc.length - 1]}: `
              : "";
          return `${field}${item.msg || JSON.stringify(item)}`;
        }
        return String(item);
      })
      .join(" | ");
  }
  if (detail && typeof detail === "object") {
    return detail.msg || JSON.stringify(detail);
  }
  return fallback;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (getSession()) return <Navigate to="/projects" replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError("Enter your username and password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = unwrap(
        await loginUser({ username: username.trim(), password }),
      );
      setSession({
        username: username.trim(),
        ...(typeof res === "object" ? res : {}),
      });
      navigate("/projects", { replace: true });
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(
        formatErrorDetail(
          detail,
          err?.message || "Invalid username or password.",
        ),
      );
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit} noValidate>
        <div className="d-flex align-items-center gap-2 mb-4">
          <span className="brand-mark">
            <BarChart3 size={16} aria-hidden="true" />
          </span>
          <span className="brand">Sentifi Lite</span>
        </div>
        <h1 className="h2 mb-1">Sign in</h1>
        <p className="small-ds text-secondary-ds mb-4">
          Admin access for the sentiment tagging workstation.
        </p>

        {error && (
          <div className="alert-ds error mb-3" role="alert">
            <AlertCircle size={16} aria-hidden="true" /> <span>{error}</span>
          </div>
        )}

        <div className="mb-3">
          <label htmlFor="username" className="form-label">
            Username
          </label>
          <input
            id="username"
            className="form-control"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
          />
        </div>
        <div className="mb-4">
          <label htmlFor="password" className="form-label">
            Password
          </label>
          <input
            id="password"
            type="password"
            className="form-control"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        <button type="submit" className="btn btn-primary w-100" disabled={busy}>
          <LogIn size={16} aria-hidden="true" />{" "}
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
