import { useEffect, useMemo, useState } from "react";

export function initialsOf(u) {
  const f = (u?.first_name || "").trim()[0] || "";
  const l = (u?.last_name || "").trim()[0] || "";
  return (f + l || (u?.username || "?")[0] || "?").toUpperCase();
}

export default function Avatar({ user, src, size = 32 }) {
  const url = src !== undefined ? src : user?.profile_image;
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [url]);
  const box = {
    width: size, height: size, borderRadius: "50%", flex: "none", overflow: "hidden",
    display: "inline-flex", alignItems: "center", justifyContent: "center",
    background: "#e0e7ff", color: "#3730a3", fontWeight: 600, fontSize: size * 0.4, userSelect: "none",
  };
  return (
    <span style={box} aria-hidden="true">
      {url && !broken
        ? <img src={url} alt="" onError={() => setBroken(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : initialsOf(user)}
    </span>
  );
}

// Image chooser with live preview. Falls back to initials when there is no image.
export function ImagePicker({ user, currentUrl, file, onChange, removed, onRemove }) {
  const [error, setError] = useState("");
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const shown = preview || (removed ? null : currentUrl || null);

  function pick(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("Please choose an image file.");
    if (f.size > 5 * 1024 * 1024) return setError("Image must be 5 MB or smaller.");
    setError("");
    onChange(f);
  }

  return (
    <div className="cd-span" style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Avatar user={user} src={shown} size={64} />
      <div style={{ display: "grid", gap: 6 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <label className="cd-btn ghost sm" style={{ cursor: "pointer" }}>
            {shown ? "Change image" : "Upload image"}
            <input type="file" accept="image/*" onChange={pick} style={{ display: "none" }} />
          </label>
          {shown && <button type="button" className="cd-btn ghost sm" onClick={() => { setError(""); onChange(null); onRemove && onRemove(); }}>Remove</button>}
        </div>
        <span className="cd-sub">Optional. Without an image, the initials of the name are shown.</span>
        {error && <span className="err">{error}</span>}
      </div>
    </div>
  );
}