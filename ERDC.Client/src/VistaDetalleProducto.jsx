import React, { useState, useEffect, useRef } from "react";
import IlustracionProducto from "./ImagenesProducto";

export default function VistaDetalleProducto({
  producto,
  productos = [],
  onAgregarAlCarrito,
  onIrACarrito,
  onIrInicio,
  onIrTienda,
  onFiltrarCategoria,
  onFiltrarSubcategoria,
  onSeleccionarOtroProducto
}) {
  const [cantidad, setCantidad] = useState(1);
  const [bannerLocal, setBannerLocal] = useState(null);
  const [mostrarBarraSuperior, setMostrarBarraSuperior] = useState(false);
  const [zoomAbierto, setZoomAbierto] = useState(false);
  const botonPrincipalRef = useRef(null);

  useEffect(() => {
    setCantidad(1);
    setBannerLocal(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [producto?.idProducto]);

  useEffect(() => {
    const manejarScroll = () => {
      if (!botonPrincipalRef.current) return;
      const rect = botonPrincipalRef.current.getBoundingClientRect();
      setMostrarBarraSuperior(rect.bottom < 0);
    };
    window.addEventListener("scroll", manejarScroll);
    return () => window.removeEventListener("scroll", manejarScroll);
  }, []);

  if (!producto) return null;

  const confirmarAgregar = () => {
    if (producto.stock <= 0) return;
    onAgregarAlCarrito({
      ...producto,
      cantidadElegida: cantidad
    });
    setBannerLocal({
      nombre: producto.nombre,
      cantidad
    });
    setCantidad(1);
  };

  const relacionados = productos
    .filter(
      (p) =>
        p.idProducto !== producto.idProducto &&
        !String(p.sku || "").toUpperCase().startsWith("KIT-") &&
        String(p.categoria || "").toLowerCase() !== "promociones" &&
        (p.subcategoria === producto.subcategoria || p.categoria === producto.categoria)
    )
    .slice(0, 4);

  return (
    <div style={{ background: "#ffffff", minHeight: "80vh" }}>
      {/* Barra Fija Superior que solo aparece cuando el botón principal ya no es visible */}
      {mostrarBarraSuperior && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            zIndex: 1200,
            background: "#ffffff",
            borderBottom: "1px solid #e4e4e7",
            boxShadow: "0 4px 14px rgba(0,0,0,0.08)",
            padding: "10px 36px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div style={{ width: "42px", height: "42px", border: "1px solid #e4e4e7", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
              {producto.imagenUrl ? (
                <img src={producto.imagenUrl} alt={producto.nombre} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
              ) : (
                <IlustracionProducto sku={producto.sku} />
              )}
            </div>
            <strong style={{ fontSize: "14px", color: "#18181b" }}>{producto.nombre}</strong>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span style={{ fontSize: "14px", fontWeight: "700", color: "#27272a" }}>
              C$ {Number(producto.precio).toFixed(2)}
            </span>
            <div style={{ display: "flex", border: "1px solid #d4d4d8" }}>
              <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} style={{ width: "34px", height: "36px", background: "#fff", border: "none", cursor: "pointer" }}>-</button>
              <span style={{ width: "38px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700", borderLeft: "1px solid #d4d4d8", borderRight: "1px solid #d4d4d8" }}>{cantidad}</span>
              <button type="button" onClick={() => setCantidad((c) => Math.min(producto.stock || 99, c + 1))} style={{ width: "34px", height: "36px", background: "#fff", border: "none", cursor: "pointer" }}>+</button>
            </div>
            <button
              type="button"
              onClick={confirmarAgregar}
              style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "10px 20px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
            >
              Añadir al carrito
            </button>
          </div>
        </div>
      )}

      {/* Banner Oscuro Superior con Ruta de Navegación */}
      <div
        style={{
          background: "linear-gradient(rgba(10,10,12,0.82), rgba(10,10,12,0.88)), radial-gradient(circle at center, #3f3f46 0%, #09090b 100%)",
          color: "#ffffff",
          padding: "54px 24px",
          textAlign: "center"
        }}
      >
        <h1 style={{ margin: "0 0 10px 0", fontSize: "34px", fontWeight: "900", textTransform: "uppercase", letterSpacing: "0.8px" }}>
          {producto.nombre}
        </h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer" }}>Inicio</span>
          {" / "}
          <span onClick={onIrTienda} style={{ cursor: "pointer" }}>Tienda</span>
          {producto.categoria && (
            <>
              {" / "}
              <span onClick={() => onFiltrarCategoria(producto.categoria)} style={{ cursor: "pointer" }}>
                {producto.categoria}
              </span>
            </>
          )}
          {producto.subcategoria && (
            <>
              {" / "}
              <span onClick={() => onFiltrarSubcategoria(producto.categoria, producto.subcategoria)} style={{ cursor: "pointer" }}>
                {producto.subcategoria}
              </span>
            </>
          )}
          {" / "}
          <strong style={{ color: "#ffffff" }}>{producto.nombre}</strong>
        </div>
      </div>

      {/* Contenedor Principal del Detalle */}
      <div style={{ maxWidth: "1140px", margin: "0 auto", padding: "36px 24px" }}>
        {bannerLocal && (
          <div
            style={{
              background: "#000000",
              color: "#ffffff",
              padding: "16px 24px",
              marginBottom: "28px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}
          >
            <span style={{ fontSize: "14px" }}>
              “{bannerLocal.nombre}” se ha añadido a tu carrito.
            </span>
            <button
              type="button"
              onClick={onIrACarrito}
              style={{ background: "transparent", border: "none", color: "#ffffff", fontSize: "14px", fontWeight: "700", cursor: "pointer" }}
            >
              Ver carrito &gt;
            </button>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "44px", alignItems: "start" }}>
          {/* Imagen Principal con Lupa */}
          <div
            style={{
              position: "relative",
              background: "#fafafa",
              border: "1px solid #e4e4e7",
              minHeight: "420px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "28px"
            }}
          >
            <button
              type="button"
              onClick={() => setZoomAbierto(true)}
              title="Ampliar imagen"
              style={{
                position: "absolute",
                top: "16px",
                right: "16px",
                width: "36px",
                height: "36px",
                borderRadius: "50%",
                background: "#ffffff",
                border: "1px solid #d4d4d8",
                cursor: "pointer",
                fontWeight: "800"
              }}
            >
              +
            </button>
            {producto.imagenUrl ? (
              <img src={producto.imagenUrl} alt={producto.nombre} style={{ maxWidth: "100%", maxHeight: "360px", objectFit: "contain" }} />
            ) : (
              <div style={{ width: "220px", height: "260px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <IlustracionProducto sku={producto.sku} />
              </div>
            )}
          </div>

          {/* Información Técnica y Compra */}
          <div>
            <div style={{ fontSize: "30px", fontWeight: "900", color: "#18181b", marginBottom: "18px" }}>
              C$ {Number(producto.precio).toFixed(2)}
            </div>

            <p style={{ fontSize: "14px", color: "#3f3f46", lineHeight: "1.7", marginBottom: "20px" }}>
              {producto.descripcion || "Utensilio profesional de coctelería de alta resistencia para uso en barra y hostelería."}
            </p>

            <div style={{ marginBottom: "20px", fontSize: "13px", fontWeight: "700", color: producto.stock > 0 ? "#059669" : "#dc2626" }}>
              {producto.stock > 0 ? `En stock (${producto.stock} disponibles)` : "Agotado temporalmente"}
            </div>

            <div ref={botonPrincipalRef} style={{ display: "flex", gap: "12px", alignItems: "center", paddingBottom: "24px", borderBottom: "1px solid #e4e4e7", marginBottom: "18px" }}>
              <div style={{ display: "flex", border: "1px solid #d4d4d8" }}>
                <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} style={{ width: "40px", height: "44px", background: "#fff", border: "none", fontSize: "16px", cursor: "pointer" }}>-</button>
                <span style={{ width: "46px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700", borderLeft: "1px solid #d4d4d8", borderRight: "1px solid #d4d4d8" }}>
                  {cantidad}
                </span>
                <button type="button" onClick={() => setCantidad((c) => Math.min(producto.stock || 99, c + 1))} style={{ width: "40px", height: "44px", background: "#fff", border: "none", fontSize: "16px", cursor: "pointer" }}>+</button>
              </div>

              <button
                type="button"
                onClick={confirmarAgregar}
                disabled={producto.stock <= 0}
                style={{
                  background: "#b91c1c",
                  color: "#ffffff",
                  border: "none",
                  padding: "0 28px",
                  height: "44px",
                  fontSize: "13px",
                  fontWeight: "800",
                  textTransform: "uppercase",
                  cursor: producto.stock <= 0 ? "not-allowed" : "pointer"
                }}
              >
                AÑADIR AL CARRITO
              </button>
            </div>

            <div style={{ fontSize: "12px", color: "#52525b", lineHeight: "1.9", marginBottom: "26px" }}>
              <div>SKU: <strong style={{ color: "#18181b" }}>{producto.sku}</strong></div>
              <div>
                Categoría:{" "}
                <span onClick={() => onFiltrarCategoria(producto.categoria)} style={{ color: "#b91c1c", cursor: "pointer", fontWeight: "700" }}>
                  {producto.categoria}
                </span>
              </div>
              {producto.subcategoria && (
                <div>
                  Subcategoría:{" "}
                  <span onClick={() => onFiltrarSubcategoria(producto.categoria, producto.subcategoria)} style={{ color: "#b91c1c", cursor: "pointer", fontWeight: "700" }}>
                    {producto.subcategoria}
                  </span>
                </div>
              )}
            </div>

            {/* Bloque de Descripción */}
            <div>
              <div style={{ display: "inline-block", border: "1px solid #e4e4e7", borderBottom: "2px solid #b91c1c", padding: "10px 22px", fontSize: "13px", fontWeight: "800", color: "#b91c1c", marginBottom: "16px" }}>
                Descripción
              </div>
              <h3 style={{ margin: "0 0 10px 0", fontSize: "18px", fontWeight: "900", color: "#18181b" }}>
                DESCRIPCIÓN
              </h3>
              <p style={{ fontSize: "14px", color: "#3f3f46", lineHeight: "1.7" }}>
                <strong>{producto.nombre}</strong> perteneciente a la línea profesional de <strong>{producto.subcategoria || producto.categoria}</strong> en El Rincón del Cocktail. Especificaciones: {producto.descripcion || "Diseño ergonómico de grado comercial ideal para bares, restaurantes y mixología profesional."}
              </p>
            </div>
          </div>
        </div>

        {/* PRODUCTOS RELACIONADOS */}
        {relacionados.length > 0 && (
          <div style={{ marginTop: "56px", borderTop: "1px solid #e4e4e7", paddingTop: "36px" }}>
            <h3 style={{ fontSize: "20px", fontWeight: "900", color: "#18181b", marginBottom: "24px" }}>
              PRODUCTOS RELACIONADOS
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "24px" }}>
              {relacionados.map((rel) => (
                <div
                  key={rel.idProducto}
                  onClick={() => onSeleccionarOtroProducto(rel)}
                  style={{ cursor: "pointer", textAlign: "center", border: "1px solid #f4f4f5", padding: "16px" }}
                >
                  <div style={{ height: "180px", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "12px", background: "#fafafa" }}>
                    {rel.imagenUrl ? (
                      <img src={rel.imagenUrl} alt={rel.nombre} style={{ maxHeight: "150px", maxWidth: "100%", objectFit: "contain" }} />
                    ) : (
                      <IlustracionProducto sku={rel.sku} />
                    )}
                  </div>
                  <div style={{ fontSize: "14px", fontWeight: "800", color: "#b91c1c", textTransform: "uppercase", marginBottom: "6px" }}>
                    {rel.nombre}
                  </div>
                  <div style={{ fontSize: "15px", fontWeight: "900", color: "#18181b" }}>
                    C$ {Number(rel.precio).toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal de Zoom */}
      {zoomAbierto && (
        <div
          onClick={() => setZoomAbierto(false)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}
        >
          <div style={{ background: "#ffffff", padding: "24px", borderRadius: "8px", maxWidth: "650px", width: "100%", textAlign: "center" }}>
            {producto.imagenUrl ? (
              <img src={producto.imagenUrl} alt={producto.nombre} style={{ maxWidth: "100%", maxHeight: "75vh", objectFit: "contain" }} />
            ) : (
              <IlustracionProducto sku={producto.sku} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}