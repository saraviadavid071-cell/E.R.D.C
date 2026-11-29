import React, { useState, useEffect } from "react";

const API_BASE = "https://localhost:7064";

export default function VistaBlog({ onIrInicio, onSeleccionarProductoPorId }) {
  const [articulos, setArticulos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [articuloActual, setArticuloActual] = useState(null);
  const [comentarios, setComentarios] = useState([]);

  // Formulario de comentarios
  const [nombreAutor, setNombreAutor] = useState("");
  const [emailAutor, setEmailAutor] = useState("");
  const [comentarioTexto, setComentarioTexto] = useState("");
  const [enviandoCom, setEnviandoCom] = useState(false);
  const [mensajeCom, setMensajeCom] = useState("");

  useEffect(() => {
    cargarArticulos();
  }, []);

  const cargarArticulos = async () => {
    setCargando(true);
    try {
      const resp = await fetch(`${API_BASE}/api/blog`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        setArticulos(Array.isArray(data) ? data : []);
      } else {
        setArticulos([]);
      }
    } catch {
      setArticulos([]);
    } finally {
      setCargando(false);
    }
  };

  const abrirArticulo = async (art) => {
    setArticuloActual(art);
    setComentarios([]);
    setMensajeCom("");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      const resp = await fetch(`${API_BASE}/api/blog/${art.id}`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        if (data.articulo) setArticuloActual(data.articulo);
        setComentarios(Array.isArray(data.comentarios) ? data.comentarios : []);
      }
    } catch {
      // Mantiene el artículo cargado de la lista
    }
  };

  const enviarComentario = async (e) => {
    e.preventDefault();
    if (!nombreAutor.trim() || !comentarioTexto.trim() || !articuloActual) return;
    setEnviandoCom(true);
    setMensajeCom("");
    try {
      const resp = await fetch(`${API_BASE}/api/blog/${articuloActual.id}/comentarios`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreAutor: nombreAutor.trim(),
          emailAutor: emailAutor.trim(),
          comentario: comentarioTexto.trim(),
        }),
      });
      if (resp.ok) {
        setNombreAutor("");
        setEmailAutor("");
        setComentarioTexto("");
        setMensajeCom("Tu comentario ha sido publicado.");
        abrirArticulo(articuloActual);
      } else {
        setMensajeCom("No se pudo publicar tu comentario.");
      }
    } catch {
      setMensajeCom("Error de conexión al enviar el comentario.");
    } finally {
      setEnviandoCom(false);
    }
  };

  const formatearFecha = (fechaIso) => {
    if (!fechaIso) return "";
    const d = new Date(fechaIso);
    return d
      .toLocaleDateString("es-NI", {
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
      .toUpperCase();
  };

  // Renderiza líneas enriquecidas: ## subtítulo, - viñeta, **negrita**, [rojo]...[/rojo], [[producto:ID|Nombre]]
  const renderLineaEnriquecida = (linea, idx) => {
    const t = linea.trim();
    if (!t) return <div key={idx} style={{ height: "12px" }} />;

    if (t.startsWith("## ")) {
      return (
        <h2
          key={idx}
          style={{
            fontSize: "22px",
            fontWeight: 700,
            color: "#111",
            marginTop: "28px",
            marginBottom: "12px",
          }}
        >
          {renderInlineTokens(t.slice(3))}
        </h2>
      );
    }

    if (t.startsWith("- ")) {
      return (
        <li
          key={idx}
          style={{
            marginLeft: "22px",
            marginBottom: "8px",
            lineHeight: 1.75,
            color: "#333",
          }}
        >
          {renderInlineTokens(t.slice(2))}
        </li>
      );
    }

    return (
      <p
        key={idx}
        style={{
          marginBottom: "16px",
          lineHeight: 1.8,
          color: "#333",
          fontSize: "16px",
        }}
      >
        {renderInlineTokens(t)}
      </p>
    );
  };

  const renderInlineTokens = (texto) => {
    const regex = /(\[\[producto:\d+\|[^\]]+\]\]|\[rojo\].*?\[\/rojo\]|\*\*.*?\*\*)/g;
    const partes = texto.split(regex);

    return partes.map((parte, i) => {
      if (parte.startsWith("[[producto:") && parte.endsWith("]]")) {
        const cuerpo = parte.slice(11, -2);
        const [idStr, nombre] = cuerpo.split("|");
        const prodId = parseInt(idStr, 10);
        return (
          <button
            key={i}
            type="button"
            onClick={() => onSeleccionarProductoPorId && onSeleccionarProductoPorId(prodId)}
            style={{
              background: "none",
              border: "none",
              padding: 0,
              color: "#b71c1c",
              fontWeight: 700,
              textDecoration: "underline",
              cursor: "pointer",
              fontSize: "inherit",
            }}
          >
            {nombre || `Producto #${prodId}`}
          </button>
        );
      }

      if (parte.startsWith("[rojo]") && parte.endsWith("[/rojo]")) {
        return (
          <span key={i} style={{ color: "#b71c1c", fontWeight: 700 }}>
            {parte.slice(6, -7)}
          </span>
        );
      }

      if (parte.startsWith("**") && parte.endsWith("**")) {
        return <strong key={i}>{parte.slice(2, -2)}</strong>;
      }

      return <React.Fragment key={i}>{parte}</React.Fragment>;
    });
  };

  // ============================================================
  // VISTA INDIVIDUAL DEL ARTÍCULO
  // ============================================================
  if (articuloActual) {
    const idxActual = articulos.findIndex((a) => a.id === articuloActual.id);
    const articuloAnterior = idxActual > 0 ? articulos[idxActual - 1] : null;
    const articuloSiguiente =
      idxActual >= 0 && idxActual < articulos.length - 1 ? articulos[idxActual + 1] : null;

    return (
      <div className="notranslate" style={{ backgroundColor: "#fff", minHeight: "75vh" }}>
        {/* Banner oscuro del artículo */}
        <div
          style={{
            position: "relative",
            backgroundColor: "#111",
            backgroundImage: articuloActual.imagenUrl
              ? `linear-gradient(rgba(0,0,0,0.68), rgba(0,0,0,0.75)), url(${articuloActual.imagenUrl})`
              : "linear-gradient(135deg, #1a1a1a 0%, #2c0b0e 100%)",
            backgroundSize: "cover",
            backgroundPosition: "center",
            padding: "64px 20px",
            textAlign: "center",
            color: "#fff",
          }}
        >
          <div
            style={{
              color: "#e53935",
              fontWeight: 700,
              fontSize: "13px",
              letterSpacing: "1.5px",
              marginBottom: "12px",
            }}
          >
            {formatearFecha(articuloActual.fechaPublicacion)}
          </div>
          <h1
            style={{
              fontSize: "clamp(26px, 4vw, 40px)",
              fontWeight: 800,
              textTransform: "uppercase",
              maxWidth: "900px",
              margin: "0 auto 14px auto",
              lineHeight: 1.2,
            }}
          >
            {articuloActual.titulo}
          </h1>
          <div style={{ fontSize: "14px", color: "#ddd" }}>
            <span
              onClick={onIrInicio}
              style={{ cursor: "pointer", textDecoration: "underline" }}
            >
              Inicio
            </span>{" "}
            /{" "}
            <span
              onClick={() => setArticuloActual(null)}
              style={{ cursor: "pointer", textDecoration: "underline" }}
            >
              Blog
            </span>{" "}
            / <strong style={{ color: "#fff" }}>{articuloActual.titulo}</strong>
          </div>
        </div>

        {/* Contenido principal */}
        <div style={{ maxWidth: "860px", margin: "0 auto", padding: "42px 20px 70px 20px" }}>
          {articuloActual.imagenUrl && (
            <img
              src={articuloActual.imagenUrl}
              alt={articuloActual.titulo}
              style={{
                width: "100%",
                maxHeight: "460px",
                objectFit: "cover",
                borderRadius: "6px",
                marginBottom: "30px",
              }}
            />
          )}

          <div>
            {(articuloActual.contenido || "")
              .split("\n")
              .map((linea, idx) => renderLineaEnriquecida(linea, idx))}
          </div>

          {/* Navegación Anterior / Siguiente */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid #e5e5e5",
              borderBottom: "1px solid #e5e5e5",
              padding: "20px 0",
              marginTop: "42px",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <div>
              {articuloAnterior && (
                <button
                  type="button"
                  onClick={() => abrirArticulo(articuloAnterior)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#b71c1c",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "15px",
                  }}
                >
                  &lt; {articuloAnterior.titulo}
                </button>
              )}
            </div>
            <div>
              {articuloSiguiente && (
                <button
                  type="button"
                  onClick={() => abrirArticulo(articuloSiguiente)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#b71c1c",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "15px",
                  }}
                >
                  {articuloSiguiente.titulo} &gt;
                </button>
              )}
            </div>
          </div>

          {/* Sección de Comentarios */}
          <div style={{ marginTop: "42px" }}>
            <h3 style={{ fontSize: "20px", fontWeight: 700, marginBottom: "18px", color: "#111" }}>
              Comentarios ({comentarios.length})
            </h3>

            {comentarios.length === 0 ? (
              <p style={{ color: "#666", fontStyle: "italic", marginBottom: "24px" }}>
                Sé el primero en comentar este artículo.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginBottom: "30px" }}>
                {comentarios.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      backgroundColor: "#f9f9f9",
                      borderLeft: "4px solid #b71c1c",
                      padding: "14px 18px",
                      borderRadius: "4px",
                    }}
                  >
                    <div style={{ fontWeight: 700, color: "#111", fontSize: "14px" }}>
                      {c.nombreAutor}{" "}
                      <span style={{ fontWeight: 400, color: "#777", fontSize: "12px", marginLeft: "8px" }}>
                        {formatearFecha(c.fechaCreacion)}
                      </span>
                    </div>
                    <p style={{ margin: "6px 0 0 0", color: "#333", lineHeight: 1.6 }}>
                      {c.comentario}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={enviarComentario} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <h4 style={{ fontSize: "17px", fontWeight: 700, margin: "10px 0 4px 0" }}>
                Deja un comentario
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <input
                  type="text"
                  placeholder="Tu nombre *"
                  value={nombreAutor}
                  onChange={(e) => setNombreAutor(e.target.value)}
                  required
                  style={{ padding: "10px 12px", border: "1px solid #ccc", borderRadius: "4px" }}
                />
                <input
                  type="email"
                  placeholder="Tu correo (opcional)"
                  value={emailAutor}
                  onChange={(e) => setEmailAutor(e.target.value)}
                  style={{ padding: "10px 12px", border: "1px solid #ccc", borderRadius: "4px" }}
                />
              </div>
              <textarea
                rows={4}
                placeholder="Escribe tu comentario *"
                value={comentarioTexto}
                onChange={(e) => setComentarioTexto(e.target.value)}
                required
                style={{ padding: "10px 12px", border: "1px solid #ccc", borderRadius: "4px", resize: "vertical" }}
              />
              {mensajeCom && (
                <div style={{ color: "#1b5e20", fontWeight: 600, fontSize: "14px" }}>
                  {mensajeCom}
                </div>
              )}
              <div>
                <button
                  type="submit"
                  disabled={enviandoCom}
                  style={{
                    backgroundColor: "#b71c1c",
                    color: "#fff",
                    border: "none",
                    padding: "11px 24px",
                    fontWeight: 700,
                    cursor: "pointer",
                    borderRadius: "4px",
                  }}
                >
                  {enviandoCom ? "Publicando..." : "PUBLICAR COMENTARIO >"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================
  // LISTADO PRINCIPAL DEL BLOG
  // ============================================================
  return (
    <div className="notranslate" style={{ backgroundColor: "#fff", minHeight: "75vh" }}>
      {/* Banner superior */}
      <div
        style={{
          background: "linear-gradient(rgba(0,0,0,0.7), rgba(0,0,0,0.75)), #1a1a1a",
          padding: "56px 20px",
          textAlign: "center",
          color: "#fff",
        }}
      >
        <h1 style={{ fontSize: "36px", fontWeight: 800, margin: "0 0 10px 0", letterSpacing: "1px" }}>
          BLOG
        </h1>
        <div style={{ fontSize: "14px", color: "#ddd" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer", textDecoration: "underline" }}>
            Inicio
          </span>{" "}
          / <strong style={{ color: "#fff" }}>Blog</strong>
        </div>
      </div>

      <div style={{ maxWidth: "1120px", margin: "0 auto", padding: "48px 20px 80px 20px" }}>
        {cargando ? (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "#666", fontSize: "16px" }}>
            Cargando artículos...
          </div>
        ) : articulos.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "70px 24px",
              backgroundColor: "#f8f8f8",
              borderRadius: "8px",
              border: "1px solid #eaeaea",
            }}
          >
            <h2 style={{ fontSize: "22px", fontWeight: 700, color: "#222", marginBottom: "10px" }}>
              Próximamente nuevos artículos y recetas
            </h2>
            <p style={{ color: "#666", fontSize: "15px", margin: 0 }}>
              Estamos preparando contenido sobre coctelería, técnicas de barra y productos destacados.
            </p>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "28px",
            }}
          >
            {articulos.map((art) => (
              <article
                key={art.id}
                style={{
                  border: "1px solid #e6e6e6",
                  borderRadius: "6px",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  backgroundColor: "#fff",
                }}
              >
                {art.imagenUrl && (
                  <img
                    src={art.imagenUrl}
                    alt={art.titulo}
                    onClick={() => abrirArticulo(art)}
                    style={{
                      width: "100%",
                      height: "210px",
                      objectFit: "cover",
                      cursor: "pointer",
                    }}
                  />
                )}
                <div style={{ padding: "20px", display: "flex", flexDirection: "column", flex: 1 }}>
                  <div
                    style={{
                      color: "#b71c1c",
                      fontSize: "12px",
                      fontWeight: 700,
                      marginBottom: "8px",
                    }}
                  >
                    {formatearFecha(art.fechaPublicacion)}
                  </div>
                  <h2
                    onClick={() => abrirArticulo(art)}
                    style={{
                      fontSize: "19px",
                      fontWeight: 700,
                      color: "#111",
                      margin: "0 0 12px 0",
                      cursor: "pointer",
                      lineHeight: 1.35,
                    }}
                  >
                    {art.titulo}
                  </h2>
                  <p
                    style={{
                      color: "#555",
                      fontSize: "14px",
                      lineHeight: 1.6,
                      margin: "0 0 18px 0",
                      flex: 1,
                    }}
                  >
                    {art.resumen || (art.contenido || "").slice(0, 150) + "..."}
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => abrirArticulo(art)}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "#b71c1c",
                        fontWeight: 700,
                        fontSize: "14px",
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      Leer más &gt;
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}