import React, { useState } from "react";
import { api } from "../api";
import { clearSession } from "../auth";
import { useNavigate } from "react-router-dom";
import "./Admin.css";

export default function Admin() {
  const nav = useNavigate();
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState("");
  const [shareId, setShareId] = useState("");
  const [viewerLink, setViewerLink] = useState("");

  async function upload() {
    setMsg("");
    setShareId("");
    setViewerLink("");

    if (!file) {
      setMsg("Choose an Excel file first.");
      return;
    }

    const fd = new FormData();
    fd.append("file", file);

    try {
      const res = await api.post("/api/admin/upload", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      const sid = res.data.share_id;
      setShareId(sid);

      const link = `http://localhost:5173/viewer/${sid}`;
      setViewerLink(link);

      setMsg("It was read and converted. ✅.");
    } catch (err) {
      setMsg(err?.response?.data?.error || "Upload failed");
    }
  }

  function logout() {
    clearSession();
    nav("/login");
  }

  function copyShareId() {
    if (!shareId) return;
    navigator.clipboard.writeText(shareId);
    setMsg("✅ Share ID copied.");
  }

  function copyLink() {
    if (!viewerLink) return;
    navigator.clipboard.writeText(viewerLink);
    setMsg("✅ Viewer link copied.");
  }

  return (
    <div className="adminWrap">
      <div className="adminTop">
        <h2>Admin Dashboard</h2>
        <button onClick={logout}>Logout</button>
      </div>

      <div className="card adminCard">
        <input
          type="file"
          accept=".xlsx,.xls"
          onChange={(e) => setFile(e.target.files?.[0] || null)}
        />

        <button onClick={upload}>Upload Excel → Generate Diagrams</button>

        {msg && <div>{msg}</div>}

        {shareId && (
          <div className="adminShareBox">
            <div>
              <b>Share ID:</b> {shareId}{" "}
              <button className="btnDark" onClick={copyShareId}>
                Copy
              </button>
            </div>

            <div>
              <b>Viewer link:</b> <span className="mono">{viewerLink}</span>{" "}
              <button className="btnDark" onClick={copyLink}>
                Copy
              </button>
            </div>

            <div style={{ fontSize: 13, opacity: 0.75 }}>
              Send the Share ID or the Viewer link to the Manager.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
