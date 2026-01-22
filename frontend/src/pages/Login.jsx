import React, { useState } from "react";
import { api } from "../api";
import { saveSession } from "../auth";
import "./Login.css";
import { useNavigate } from "react-router-dom";

export default function Login() {
  const nav = useNavigate();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin123");
  const [error, setError] = useState("");

  async function onSubmit(e) {
    e.preventDefault();
    setError("");
    try {
      const res = await api.post("/api/auth/login", { username, password });
      saveSession(res.data);

      if (res.data.role === "admin") nav("/admin");
      else nav("/viewer");
    } catch (err) {
      setError(err?.response?.data?.error || "Login failed");
    }
  }

  return (
    <div className="loginWarp">
      <div className="loginCard">
        <h2>Login</h2>

        <form onSubmit={onSubmit} style={{ display: "grid", gap: 12 }}>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="username"
          />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="password"
            type="password"
          />
          <button type="submit">Sign in</button>
        </form>

        {error && (
          <div style={{ marginTop: 10, color: "crimson" }}>{error}</div>
        )}

        <div style={{ marginTop: 16, fontSize: 13, opacity: 0.85 }}>
          <div>
            <b>Demo:</b>
          </div>
          <div>admin / admin123</div>
          <div>manager / manager123</div>
        </div>
      </div>
    </div>
  );
}
