import React, { useEffect, useState } from "react";
import { api } from "../api";
import { clearSession } from "../auth";
import { useNavigate, useParams } from "react-router-dom";
import "./Viewer.css";

export default function Viewer() {
  const nav = useNavigate();
  const params = useParams();

  const [shareId, setShareId] = useState(params.shareId || "");
  const [images, setImages] = useState([]);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (params.shareId) {
      fetchShare(params.shareId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.shareId]);

  async function fetchShare(id) {
    setMsg("");
    setImages([]);
    if (!id) return setMsg("Paste Share ID first.");

    try {
      const res = await api.get(`/api/share/${id}`);
      setImages(res.data.diagrams || []);
      setMsg("✅ Loaded diagrams");
    } catch (err) {
      setMsg(err?.response?.data?.error || "Failed to load diagrams");
    }
  }

  function logout() {
    clearSession();
    nav("/login");
  }

  return (
    <div className="viewerWrap">
      <div className="viewerTop">
        <h2>Viewer Portal</h2>
        <button onClick={logout}>Logout</button>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="viewerSearch">
          <input
            value={shareId}
            onChange={(e) => setShareId(e.target.value)}
            placeholder="Paste Share ID"
          />
          <button onClick={() => fetchShare(shareId)}>Open</button>
        </div>

        {msg && <div style={{ marginTop: 10 }}>{msg}</div>}
      </div>

      <div className="grid2x5">
        {images.map((url) => (
          <div key={url} className="card diagramCard">
            <img
              src={`http://127.0.0.1:5000${url}`}
              alt="diagram"
              className="diagramImg"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
