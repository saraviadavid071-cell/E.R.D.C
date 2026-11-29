import React, { useState, useEffect } from "react";

const API_BASE = "https://localhost:7064";

const hoyInputDate = () => new Date().toISOString().slice(0, 10);

export default function GestorBlogAdmin({ productos = [] }) {
  const [articulos, setArticulos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState({ texto: "", tipo: "" });

  // Formulario de creación / edición
  const [editandoId, setEditandoId] = useState(null);
  const [titulo, setTitulo] = useState("");
  const [fechaPublicacion, setFechaPublicacion] = useState(hoyInputDate());
  const [imagenUrl, setImagenUrl] = useState("");
  const [resumen, setResumen] = useState("");
  const [contenido, setContenido] = useState("");
  const [orden, setOrden] = useState(0);
  const [activo, setActivo] = useState(true);
  const [productoInsertar, setProductoInsertar] = useState("");

  useEffect(() => {
    cargarArticulosAdmin();
  }, []);

  const cargarArticulosAdmin = async () => {
    setCargando(true);
    try {
      const resp = await fetch(`${API_BASE}/api/blog/admin`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        setArticulos(Array.isArray(data) ? data : []);
      }
    } catch {
      setArticulos([]);
    } finally {
      setCargando(false);
    }
  };

  const limpiarFormulario = () => {
    setEditandoId(null);
    setTitulo("");
    setFechaPublicacion(hoyInputDate());
    setImagenUrl("");
    setResumen("");
    setContenido("");
    setOrden(0);
    setActivo(true);
  };

  const handleImagenArchivo = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 900;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImagenUrl(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const insertarEnlaceProducto = () => {
    if (!productoInsertar) return;
    const prod = productos.find(
      (p) => String(p.idProducto ?? p.id) === String(productoInsertar)
    );
    if (!prod) return;
    const prodId = prod.idProducto ?? prod.id;
    setContenido((prev) => `${prev}${prev ? "\n" : ""}[[producto:${prodId}|${prod.nombre}]]`);
    setProductoInsertar("");
  };

  const guardarArticulo = async (e) => {
    e.preventDefault();
    setMensaje({ texto: "", tipo: "" });
    setGuardando(true);

    const url = editandoId
      ? `${API_BASE}/api/blog/admin/${editandoId}/editar`
      : `${API_BASE}/api/blog/admin`;

    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo,
          resumen,
          contenido,
          imagenUrl,
          fechaPublicacion: fechaPublicacion || hoyInputDate(),
          orden: Number(orden) || 0,
          activo,
        }),
      });

      if (resp.ok) {
        setMensaje({
          texto: editandoId
            ? "Artículo actualizado correctamente en SQL Server."
            : "Artículo guardado y publicado en SQL Server.",
          tipo: "ok",
        });
        limpiarFormulario();
        await cargarArticulosAdmin();
      } else {
        setMensaje({ texto: "No se pudo guardar el artículo.", tipo: "error" });
      }
    } catch {
      setMensaje({ texto: "Error de conexión con el servidor.", tipo: "error" });
    } finally {
      setGuardando(false);
    }
  };

  const cargarParaEditar = (art) => {
    setEditandoId(art.id);
    setTitulo(art.titulo || "");
    setFechaPublicacion(
      art.fechaPublicacion ? String(art.fechaPublicacion).slice(0, 10) : hoyInputDate()
    );
    setImagenUrl(art.imagenUrl || "");
    setResumen(art.resumen || "");
    setContenido(art.contenido || "");
    setOrden(art.orden ?? 0);
    setActivo(Boolean(art.activo));
    setMensaje({ texto: "", tipo: "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleEstado = async (id) => {
    try {
      const resp = await fetch(`${API_BASE}/api/blog/admin/${id}/toggle`, { method: "POST" });
      if (resp.ok) {
        await cargarArticulosAdmin();
      }
    } catch {
      setMensaje({ texto: "Error al cambiar visibilidad del artículo.", tipo: "error" });
    }
  };

  const eliminarArticulo = async (id) => {
    if (!window.confirm("¿Eliminar este artículo permanentemente?")) return;
    await fetch(`${API_BASE}/api/blog/admin/${id}/eliminar`, { method: "POST" });
    await cargarArticulosAdmin();
  };

  const formatearFechaTabla = (fechaIso) => {
    if (!fechaIso) return "—";
    return new Date(fechaIso).toLocaleDateString("es-NI", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  return (
    <div style={{ padding: "8px 0" }}>
      <h2 style={{ fontSize: "22px", fontWeight: 700, marginBottom: "18px", color: "#111" }}>
        4. Gestionar Blog
      </h2>

      {mensaje.texto && (
        <div
          style={{
            padding: "12px 16px",
            backgroundColor: mensaje.tipo === "ok" ? "#e8f5e9" : "#ffebee",
            color: mensaje.tipo === "ok" ? "#1b5e20" : "#b71c1c",
            borderRadius: "4px",
            marginBottom: "18px",
            fontWeight: 600,
          }}
        >
          {mensaje.texto}
        </div>
      )}

      {/* FORMULARIO DE CREACIÓN Y EDICIÓN */}
      <form
        onSubmit={guardarArticulo}
        style={{
          backgroundColor: "#fafafa",
          border: "1px solid #e0e0e0",
          borderRadius: "6px",
          padding: "22px",
          marginBottom: "30px",
          display: "flex",
          flexDirection: "column",
          gap: "16px",
        }}
      >
        <h3 style={{ margin: 0, fontSize: "17px", color: "#b71c1c" }}>
          {editandoId ? `Editando artículo #${editandoId}` : "Crear nueva publicación"}
        </h3>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "14px" }}>
          <div>
            <label style={{ display: "block", fontWeight: 600, fontSize: "13px", marginBottom: "6px" }}>
              Título de la historia, receta o evento *
            </label>
            <input
              type="text"
              placeholder="Ej. Cócteles clásicos con ron nicaragüense"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              required
              style={{ width: "100%", padding: "10px", border: "1px solid #ccc", borderRadius: "4px" }}
            />
          </div>

          <div>
            <label style={{ display: "block", fontWeight: 600, fontSize: "13px", marginBottom: "6px" }}>
              Fecha de publicación *
            </label>
            <input
              type="date"
              value={fechaPublicacion}
              onChange={(e) => setFechaPublicacion(e.target.value)}
              required
              style={{ width: "100%", padding: "9px 10px", border: "1px solid #ccc", borderRadius: "4px" }}
            />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "14px", alignItems: "end" }}>
          <div>
            <label style={{ display: "block", fontWeight: 600, fontSize: "13px", marginBottom: "6px" }}>
              Imagen principal (desde tu computadora)
            </label>
            <input type="file" accept="image/*" onChange={handleImagenArchivo} />
          </div>

          <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
            <div>
              <label style={{ display: "block", fontWeight: 600, fontSize: "13px", marginBottom: "6px" }}>
                Orden
              </label>
              <input
                type="number"
                value={orden}
                onChange={(e) => setOrden(e.target.value)}
                style={{ width: "80px", padding: "8px", border: "1px solid #ccc", borderRadius: "4px" }}
              />
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 600, marginTop: "20px" }}>
              <input type="checkbox" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
              Visible en tienda
            </label>
          </div>
        </div>

        {imagenUrl && (
          <div>
            <img
              src={imagenUrl}
              alt="Vista previa"
              style={{ maxHeight: "150px", borderRadius: "4px", border: "1px solid #ddd" }}
            />
          </div>
        )}

        <div>
          <label style={{ display: "block", fontWeight: 600, fontSize: "13px", marginBottom: "6px" }}>
            Resumen corto (vista previa del blog)
          </label>
          <textarea
            rows={2}
            placeholder="Breve descripción que aparecerá en la tarjeta del listado del blog..."
            value={resumen}
            onChange={(e) => setResumen(e.target.value)}
            style={{
              width: "100%",
              padding: "10px",
              border: "1px solid #ccc",
              borderRadius: "4px",
              resize: "vertical",
            }}
          />
        </div>

        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
              marginBottom: "6px",
            }}
          >
            <label style={{ fontWeight: 600, fontSize: "13px" }}>
              Contenido completo *{" "}
              <span style={{ fontWeight: 400, color: "#666", fontSize: "12px" }}>
                (Opcional: <code>## Subtítulo</code>, <code>**negrita**</code>,{" "}
                <code>[rojo]resaltado[/rojo]</code>, <code>- viñeta</code>)
              </span>
            </label>

            {productos.length > 0 && (
              <div style={{ display: "flex", gap: "6px" }}>
                <select
                  value={productoInsertar}
                  onChange={(e) => setProductoInsertar(e.target.value)}
                  style={{ padding: "5px 8px", border: "1px solid #ccc", borderRadius: "4px", fontSize: "12px" }}
                >
                  <option value="">Insertar enlace a producto...</option>
                  {productos.map((p) => {
                    const pid = p.idProducto ?? p.id;
                    return (
                      <option key={pid} value={pid}>
                        {p.nombre}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={insertarEnlaceProducto}
                  style={{
                    padding: "5px 10px",
                    backgroundColor: "#333",
                    color: "#fff",
                    border: "none",
                    borderRadius: "4px",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  Insertar
                </button>
              </div>
            )}
          </div>

          <textarea
            rows={10}
            placeholder="Desarrolla aquí toda la historia, receta o detalle del evento..."
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            required
            style={{
              width: "100%",
              padding: "12px",
              border: "1px solid #ccc",
              borderRadius: "4px",
              fontFamily: "inherit",
              resize: "vertical",
            }}
          />
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            type="submit"
            disabled={guardando}
            style={{
              backgroundColor: "#b71c1c",
              color: "#fff",
              border: "none",
              padding: "11px 24px",
              fontWeight: 700,
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            {guardando
              ? "Guardando..."
              : editandoId
              ? "Guardar cambios"
              : "Guardar y publicar"}
          </button>

          {editandoId && (
            <button
              type="button"
              onClick={limpiarFormulario}
              style={{
                backgroundColor: "#eee",
                color: "#222",
                border: "1px solid #ccc",
                padding: "11px 18px",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>

      {/* TABLA DE CONTROL */}
      <h3 style={{ fontSize: "17px", fontWeight: 700, marginBottom: "12px", color: "#111" }}>
        Artículos creados ({articulos.length})
      </h3>

      {cargando ? (
        <p>Cargando publicaciones...</p>
      ) : articulos.length === 0 ? (
        <p style={{ color: "#666", fontStyle: "italic" }}>
          No hay artículos registrados todavía en SQL Server.
        </p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
            <thead>
              <tr style={{ backgroundColor: "#111", color: "#fff", textAlign: "left" }}>
                <th style={{ padding: "10px" }}>Orden</th>
                <th style={{ padding: "10px" }}>Título</th>
                <th style={{ padding: "10px" }}>Fecha</th>
                <th style={{ padding: "10px" }}>Visibilidad</th>
                <th style={{ padding: "10px" }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {articulos.map((a) => (
                <tr key={a.id} style={{ borderBottom: "1px solid #e0e0e0" }}>
                  <td style={{ padding: "10px" }}>{a.orden}</td>
                  <td style={{ padding: "10px", fontWeight: 600 }}>{a.titulo}</td>
                  <td style={{ padding: "10px" }}>{formatearFechaTabla(a.fechaPublicacion)}</td>
                  <td style={{ padding: "10px" }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "3px 10px",
                        borderRadius: "12px",
                        fontSize: "12px",
                        fontWeight: 700,
                        backgroundColor: a.activo ? "#e8f5e9" : "#ffebee",
                        color: a.activo ? "#1b5e20" : "#b71c1c",
                      }}
                    >
                      {a.activo ? "Activo" : "Deshabilitado"}
                    </span>
                  </td>
                  <td style={{ padding: "10px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      onClick={() => cargarParaEditar(a)}
                      style={{
                        padding: "6px 12px",
                        backgroundColor: "#1976d2",
                        color: "#fff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleEstado(a.id)}
                      style={{
                        padding: "6px 12px",
                        backgroundColor: a.activo ? "#ef6c00" : "#2e7d32",
                        color: "#fff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      {a.activo ? "Deshabilitar" : "Activar"}
                    </button>
                    <button
                      type="button"
                      onClick={() => eliminarArticulo(a.id)}
                      style={{
                        padding: "6px 12px",
                        backgroundColor: "#b71c1c",
                        color: "#fff",
                        border: "none",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                    >
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}