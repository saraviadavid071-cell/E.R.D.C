import React, { useState, useEffect, useRef } from "react";
import IlustracionProducto from "./ImagenesProducto";

function normalizarTexto(txt) {
  return String(txt || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function filtrarCatalogoGlobal(productos, termino) {
  const q = normalizarTexto(termino).trim();
  if (!q) return [];
  return productos.filter((p) => {
    const nombre = normalizarTexto(p.nombre);
    const desc = normalizarTexto(p.descripcion);
    const sku = normalizarTexto(p.sku);
    const cat = normalizarTexto(p.categoria);
    const sub = normalizarTexto(p.subcategoria);
    return (
      nombre.includes(q) ||
      desc.includes(q) ||
      sku.includes(q) ||
      cat.includes(q) ||
      sub.includes(q)
    );
  });
}

function resaltarCoincidencia(texto, termino) {
  const limpio = String(texto || "").trim();
  const q = String(termino || "").trim();
  if (!limpio || !q) return limpio;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const partes = limpio.split(new RegExp(`(${escaped})`, "gi"));
  return partes.map((parte, i) =>
    parte.toLowerCase() === q.toLowerCase() ? (
      <strong key={i} style={{ color: "#111111" }}>
        {parte}
      </strong>
    ) : (
      <React.Fragment key={i}>{parte}</React.Fragment>
    )
  );
}

// ============================================================================
// 1. BARRA SUPERIOR CON AUTOCOMPLETADO EN TIEMPO REAL (IMÁGENES 1 Y 2)
// ============================================================================
export function BarraBuscadorGlobal({
  productos = [],
  valorInicial = "",
  onSeleccionarProducto,
  onBuscarCompleto
}) {
  const [texto, setTexto] = useState(valorInicial);
  const [cargando, setCargando] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [sugerencias, setSugerencias] = useState([]);
  const contenedorRef = useRef(null);

  useEffect(() => {
    setTexto(valorInicial || "");
  }, [valorInicial]);

  useEffect(() => {
    const cerrarAlClickFuera = (e) => {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target)) {
        setAbierto(false);
      }
    };
    document.addEventListener("mousedown", cerrarAlClickFuera);
    return () => document.removeEventListener("mousedown", cerrarAlClickFuera);
  }, []);

  useEffect(() => {
    const q = texto.trim();
    if (!q) {
      setSugerencias([]);
      setCargando(false);
      setAbierto(false);
      return;
    }

    setCargando(true);
    const timer = setTimeout(() => {
      const encontrados = filtrarCatalogoGlobal(productos, q);
      setSugerencias(encontrados);
      setCargando(false);
      setAbierto(true);
    }, 220);

    return () => clearTimeout(timer);
  }, [texto, productos]);

  const ejecutarBusquedaCompleta = (e) => {
    if (e) e.preventDefault();
    const q = texto.trim();
    setAbierto(false);
    if (onBuscarCompleto) onBuscarCompleto(q);
  };

  const limpiarBusqueda = () => {
    setTexto("");
    setSugerencias([]);
    setAbierto(false);
  };

  return (
    <div
      ref={contenedorRef}
      style={{ position: "relative", flex: 1, maxWidth: "560px", width: "100%" }}
    >
      <style>{`@keyframes erdcBuscadorSpin { to { transform: rotate(360deg); } }`}</style>

      <form
        onSubmit={ejecutarBusquedaCompleta}
        style={{
          display: "flex",
          alignItems: "center",
          background: "#ffffff",
          borderRadius: "4px",
          overflow: "hidden",
          border: "1px solid #d4d4d8",
          height: "40px"
        }}
      >
        <input
          type="text"
          placeholder="Encuentra tu producto..."
          value={texto}
          onFocus={() => {
            if (texto.trim() && sugerencias.length > 0) setAbierto(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") setAbierto(false);
          }}
          onChange={(e) => setTexto(e.target.value)}
          style={{
            flex: 1,
            border: "none",
            outline: "none",
            padding: "0 14px",
            fontSize: "14px",
            color: "#18181b",
            background: "transparent"
          }}
        />

        {/* Indicador de carga (Imagen 1) o botón X para limpiar (Imagen 2) */}
        {cargando ? (
          <div
            aria-label="Buscando"
            style={{
              width: "18px",
              height: "18px",
              marginRight: "10px",
              border: "2.5px solid #e4e4e7",
              borderTopColor: "#52525b",
              borderRadius: "50%",
              animation: "erdcBuscadorSpin 0.65s linear infinite",
              flexShrink: 0
            }}
          />
        ) : texto.length > 0 ? (
          <button
            type="button"
            onClick={limpiarBusqueda}
            title="Limpiar búsqueda"
            style={{
              background: "transparent",
              border: "none",
              color: "#52525b",
              fontSize: "18px",
              cursor: "pointer",
              padding: "0 10px",
              lineHeight: 1
            }}
          >
            &times;
          </button>
        ) : null}

        {/* Botón Lupa */}
        <button
          type="submit"
          title="Buscar en todo el catálogo"
          style={{
            width: "44px",
            height: "100%",
            background: "#f4f4f5",
            border: "none",
            borderLeft: "1px solid #e4e4e7",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0
          }}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#3f3f46" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
      </form>

      {/* DESPLEGABLE FLOTANTE DE SUGERENCIAS (IMAGEN 2) */}
      {abierto && texto.trim() !== "" && !cargando && (
        <div
          style={{
            position: "absolute",
            top: "100%",
            left: 0,
            right: 0,
            background: "#ffffff",
            border: "1px solid #d4d4d8",
            borderTop: "none",
            boxShadow: "0 14px 32px rgba(0, 0, 0, 0.22)",
            zIndex: 2400,
            maxHeight: "430px",
            overflowY: "auto"
          }}
        >
          {sugerencias.length === 0 ? (
            <div style={{ padding: "18px 16px", fontSize: "13px", color: "#52525b", textAlign: "center" }}>
              No se encontraron productos para “<strong>{texto.trim()}</strong>”.
            </div>
          ) : (
            <>
              {sugerencias.slice(0, 8).map((prod) => (
                <div
                  key={prod.idProducto}
                  onClick={() => {
                    setAbierto(false);
                    if (onSeleccionarProducto) onSeleccionarProducto(prod);
                  }}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "60px 1fr auto",
                    gap: "14px",
                    alignItems: "center",
                    padding: "12px 16px",
                    borderBottom: "1px solid #e4e4e7",
                    cursor: "pointer",
                    background: "#ffffff"
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = "#fafafa")}
                  onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                >
                  <div
                    style={{
                      width: "58px",
                      height: "58px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      background: "#ffffff",
                      overflow: "hidden"
                    }}
                  >
                    {prod.imagenUrl ? (
                      <img
                        src={prod.imagenUrl}
                        alt={prod.nombre}
                        style={{ maxWidth: "56px", maxHeight: "56px", objectFit: "contain" }}
                      />
                    ) : (
                      <IlustracionProducto sku={prod.sku} />
                    )}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        color: "#b91c1c",
                        fontWeight: "800",
                        fontSize: "13px",
                        textTransform: "uppercase",
                        marginBottom: "4px",
                        lineHeight: 1.3
                      }}
                    >
                      {prod.nombre}
                    </div>
                    <div
                      style={{
                        color: "#3f3f46",
                        fontSize: "12px",
                        lineHeight: 1.4,
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden"
                      }}
                    >
                      {resaltarCoincidencia(
                        prod.descripcion || `${prod.categoria || ""} ${prod.subcategoria || ""}`.trim(),
                        texto
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      fontWeight: "800",
                      fontSize: "14px",
                      color: "#111111",
                      whiteSpace: "nowrap",
                      alignSelf: "start",
                      paddingTop: "2px"
                    }}
                  >
                    C$ {Number(prod.precio || 0).toFixed(2)}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={ejecutarBusquedaCompleta}
                style={{
                  width: "100%",
                  padding: "11px 16px",
                  background: "#f8f8f8",
                  border: "none",
                  color: "#b91c1c",
                  fontWeight: "800",
                  fontSize: "13px",
                  cursor: "pointer",
                  textAlign: "center"
                }}
              >
                Ver todos los resultados ({sugerencias.length}) &gt;
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. PÁGINA DE RESULTADOS COMPLETOS + FILTRO POR PRECIO EN C$ (IMAGEN 3)
// ============================================================================
export function VistaResultadosBusqueda({
  productos = [],
  terminoInicial = "",
  onCambiarTermino,
  onSeleccionarProducto,
  onAgregarAlCarrito,
  onIrInicio
}) {
  const [terminoRapido, setTerminoRapido] = useState(terminoInicial);

  useEffect(() => {
    setTerminoRapido(terminoInicial || "");
  }, [terminoInicial]);

  // Todos los productos coincidentes globalmente (productos + kits + promociones)
  const coincidenciasBase = terminoInicial.trim()
    ? filtrarCatalogoGlobal(productos, terminoInicial)
    : productos;

  const precioMaximoCatalogo = Math.max(
    500,
    Math.ceil(
      coincidenciasBase.reduce((max, p) => Math.max(max, Number(p.precio || 0)), 0) / 50
    ) * 50
  );

  const [precioMinSlider, setPrecioMinSlider] = useState(0);
  const [precioMaxSlider, setPrecioMaxSlider] = useState(precioMaximoCatalogo);
  const [rangoAplicado, setRangoAplicado] = useState({ min: 0, max: precioMaximoCatalogo });

  useEffect(() => {
    setPrecioMinSlider(0);
    setPrecioMaxSlider(precioMaximoCatalogo);
    setRangoAplicado({ min: 0, max: precioMaximoCatalogo });
  }, [terminoInicial, precioMaximoCatalogo]);

  const resultadosFiltrados = coincidenciasBase.filter((p) => {
    const pr = Number(p.precio || 0);
    return pr >= rangoAplicado.min && pr <= rangoAplicado.max;
  });

  const aplicarFiltroPrecio = (e) => {
    e.preventDefault();
    const minReal = Math.min(precioMinSlider, precioMaxSlider);
    const maxReal = Math.max(precioMinSlider, precioMaxSlider);
    setRangoAplicado({ min: minReal, max: maxReal });
  };

  const ejecutarBusquedaRapida = (e) => {
    e.preventDefault();
    if (onCambiarTermino) onCambiarTermino(terminoRapido.trim());
  };

  return (
    <div translate="no" className="notranslate" style={{ background: "#ffffff", minHeight: "80vh" }}>
      {/* Cabecera */}
      <div style={{ background: "#111113", color: "#ffffff", padding: "44px 24px", textAlign: "center" }}>
        <h1 style={{ margin: "0 0 8px 0", fontSize: "30px", fontWeight: "900", textTransform: "uppercase" }}>
          {terminoInicial.trim()
            ? `RESULTADOS PARA: “${terminoInicial.trim()}”`
            : "TODO EL CATÁLOGO"}
        </h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer", textDecoration: "underline" }}>
            Inicio
          </span>{" "}
          / <strong style={{ color: "#ffffff" }}>Búsqueda ({resultadosFiltrados.length})</strong>
        </div>
      </div>

      {/* Cuerpo 2 columnas: Cuadrícula a la izquierda + Barra lateral derecha (Imagen 3) */}
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          padding: "42px 24px 72px 24px",
          display: "grid",
          gridTemplateColumns: "1fr 270px",
          gap: "36px",
          alignItems: "start"
        }}
      >
        {/* CUADRÍCULA DE PRODUCTOS */}
        <div>
          {resultadosFiltrados.length === 0 ? (
            <div style={{ padding: "50px 24px", textAlign: "center", border: "1px dashed #d4d4d8", borderRadius: "6px", color: "#52525b" }}>
              No se encontraron productos que coincidan con tu búsqueda o rango de precio.
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
                gap: "28px"
              }}
            >
              {resultadosFiltrados.map((prod) => (
                <div
                  key={prod.idProducto}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    textAlign: "center",
                    padding: "14px",
                    border: "1px solid #f1f1f4",
                    borderRadius: "6px",
                    background: "#ffffff"
                  }}
                >
                  <div
                    onClick={() => onSeleccionarProducto && onSeleccionarProducto(prod)}
                    style={{
                      width: "100%",
                      height: "210px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      marginBottom: "14px"
                    }}
                  >
                    {prod.imagenUrl ? (
                      <img
                        src={prod.imagenUrl}
                        alt={prod.nombre}
                        style={{ maxWidth: "100%", maxHeight: "200px", objectFit: "contain" }}
                      />
                    ) : (
                      <IlustracionProducto sku={prod.sku} />
                    )}
                  </div>

                  <div
                    onClick={() => onSeleccionarProducto && onSeleccionarProducto(prod)}
                    style={{
                      color: "#b91c1c",
                      fontWeight: "800",
                      fontSize: "14px",
                      textTransform: "uppercase",
                      lineHeight: 1.35,
                      cursor: "pointer",
                      marginBottom: "8px",
                      minHeight: "38px"
                    }}
                  >
                    {prod.nombre}
                  </div>

                  <div style={{ fontSize: "16px", fontWeight: "800", color: "#111111", marginBottom: "12px" }}>
                    C$ {Number(prod.precio || 0).toFixed(2)}
                  </div>

                  {onAgregarAlCarrito && (
                    <button
                      type="button"
                      onClick={() => onAgregarAlCarrito(prod)}
                      style={{
                        background: "#18181b",
                        color: "#ffffff",
                        border: "none",
                        padding: "8px 16px",
                        fontSize: "12px",
                        fontWeight: "700",
                        borderRadius: "4px",
                        cursor: "pointer"
                      }}
                    >
                      Añadir al carrito
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* BARRA LATERAL DERECHA: BÚSQUEDA RÁPIDA + FILTRAR POR PRECIO (IMAGEN 3) */}
        <aside style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          {/* Caja 1: Búsqueda rápida */}
          <div style={{ background: "#f7f7f7", padding: "22px 18px", borderRadius: "4px" }}>
            <h3 style={{ margin: "0 0 14px 0", fontSize: "17px", fontWeight: "900", color: "#b91c1c", textTransform: "uppercase" }}>
              BÚSQUEDA RÁPIDA:
            </h3>
            <form onSubmit={ejecutarBusquedaRapida} style={{ display: "flex", border: "1px solid #d4d4d8", background: "#ffffff", borderRadius: "3px", overflow: "hidden" }}>
              <input
                type="text"
                placeholder="Buscar..."
                value={terminoRapido}
                onChange={(e) => setTerminoRapido(e.target.value)}
                style={{ flex: 1, border: "none", outline: "none", padding: "9px 10px", fontSize: "13px" }}
              />
              <button
                type="submit"
                style={{ width: "38px", background: "#f4f4f5", border: "none", borderLeft: "1px solid #d4d4d8", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#3f3f46" strokeWidth="2.4">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </button>
            </form>
          </div>

          {/* Caja 2: Filtrar por precio en C$ */}
          <div style={{ background: "#f7f7f7", padding: "22px 18px", borderRadius: "4px" }}>
            <h3 style={{ margin: "0 0 16px 0", fontSize: "17px", fontWeight: "900", color: "#b91c1c", textTransform: "uppercase" }}>
              FILTRAR POR PRECIO:
            </h3>

            <form onSubmit={aplicarFiltroPrecio}>
              <div style={{ marginBottom: "12px" }}>
                <label style={{ display: "block", fontSize: "11px", color: "#52525b", marginBottom: "4px" }}>
                  Mínimo: C$ {precioMinSlider}
                </label>
                <input
                  type="range"
                  min={0}
                  max={precioMaximoCatalogo}
                  step={10}
                  value={precioMinSlider}
                  onChange={(e) => setPrecioMinSlider(Number(e.target.value))}
                  style={{ width: "100%", accentColor: "#71717a" }}
                />
              </div>

              <div style={{ marginBottom: "16px" }}>
                <label style={{ display: "block", fontSize: "11px", color: "#52525b", marginBottom: "4px" }}>
                  Máximo: C$ {precioMaxSlider}
                </label>
                <input
                  type="range"
                  min={0}
                  max={precioMaximoCatalogo}
                  step={10}
                  value={precioMaxSlider}
                  onChange={(e) => setPrecioMaxSlider(Number(e.target.value))}
                  style={{ width: "100%", accentColor: "#71717a" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px" }}>
                <button
                  type="submit"
                  style={{
                    background: "#b91c1c",
                    color: "#ffffff",
                    border: "none",
                    padding: "9px 18px",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  Filtrar
                </button>
                <span style={{ fontSize: "12px", color: "#27272a", fontWeight: "600" }}>
                  Precio: C$ {Math.min(precioMinSlider, precioMaxSlider)} — C$ {Math.max(precioMinSlider, precioMaxSlider)}
                </span>
              </div>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}