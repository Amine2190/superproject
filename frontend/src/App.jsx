import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Admin from "./pages/Admin.jsx";
import Viewer from "./pages/Viewer.jsx";
import { loadSession } from "./auth";

function RequireAuth({ children }) {
  const session = loadSession();
  if (!session?.token) return <Navigate to="/login" replace />;
  return children;
}

function RequireRole({ role, children }) {
  const session = loadSession();
  if (!session?.token) return <Navigate to="/login" replace />;
  if (role && session.role !== role) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Default */}
      <Route path="/" element={<Navigate to="/login" replace />} />

      {/* Login */}
      <Route path="/login" element={<Login />} />

      {/* Admin only */}
      <Route
        path="/admin"
        element={
          <RequireRole role="admin">
            <Admin />
          </RequireRole>
        }
      />

      {/* Viewer (admin + manager) */}
      <Route
        path="/viewer"
        element={
          <RequireAuth>
            <Viewer />
          </RequireAuth>
        }
      />

      <Route
        path="/viewer/:shareId"
        element={
          <RequireAuth>
            <Viewer />
          </RequireAuth>
        }
      />

      {/* 404 fallback */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
