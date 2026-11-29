import React, { useState, useEffect, useRef } from "react";

// Genera la imagen visual de cada Tarjeta de Regalo (para que se vea en la tienda y en la miniatura del carrito)
function crearDataUrlTarjeta(colorFondo, colorEtiqueta, textoMonto) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 360">
    <rect width="360" height="360" fill="${colorFondo}"/>
    <text x="180" y="95" text-anchor="middle" fill="rgba(255,255,255,0.10)" font-family="Arial, sans-serif" font-size="88" font-weight="900">GIFT</text>
    <text x="180" y="290" text-anchor="middle" fill="rgba(255,255,255,0.10)" font-family="Arial, sans-serif" font-size="88" font-weight="900">CARD</text>
    <rect x="65" y="45" width="230" height="270" rx="14" fill="#18181b" stroke="rgba(255,255,255,0.18)" stroke-width="2"/>
    <path d="M150 65 h60 a8 8 0 0 1 0 16 h-60 a8 8 0 0 1 0 -16 z" fill="${colorFondo}"/>
    <circle cx="180" cy="135" r="32" fill="#27272a" stroke="#d4af37" stroke-width="2"/>
    <path d="M166 122 L194 122 L180 142 Z" fill="#d4af37"/>
    <line x1="180" y1="142" x2="180" y2="156" stroke="#d4af37" stroke-width="2.5"/>
    <line x1="170" y1="156" x2="190" y2="156" stroke="#d4af37" stroke-width="2.5"/>
    <rect x="82" y="188" width="196" height="110" rx="10" fill="${colorEtiqueta}"/>
    <text x="98" y="216" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="700">gift card</text>
    <text x="262" y="214" text-anchor="end" fill="#ffffff" font-family="Arial, sans-serif" font-size="9" font-weight="900">E.R.D.C.</text>
    <text x="98" y="260" fill="#ffffff" font-family="Arial, sans-serif" font-size="30" font-weight="900">${textoMonto}</text>
    <text x="98" y="284" fill="rgba(255,255,255,0.85)" font-family="Arial, sans-serif" font-size="9" font-weight="700" letter-spacing="1.2">ELRINCONDELCOCKTAIL.COM.NI</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const TARJETAS_REGALO = [
  {
    idProducto: 9101,
    sku: "GIFT-3500",
    nombre: "Tarjeta de Regalo por C$ 3,500",
    tituloCorto: "TARJETA REGALO POR C$ 3,500",
    precio: 3500.0,
    textoMonto: "C$ 3,500",
    colorFondo: "#991b1b",
    colorEtiqueta: "#dc2626",
    imagenUrl: crearDataUrlTarjeta("#991b1b", "#dc2626", "C$ 3,500")
  },
  {
    idProducto: 9102,
    sku: "GIFT-2000",
    nombre: "Tarjeta de Regalo por C$ 2,000",
    tituloCorto: "TARJETA REGALO POR C$ 2,000",
    precio: 2000.0,
    textoMonto: "C$ 2,000",
    colorFondo: "#334155",
    colorEtiqueta: "#475569",
    imagenUrl: crearDataUrlTarjeta("#334155", "#475569", "C$ 2,000")
  },
  {
    idProducto: 9103,
    sku: "GIFT-1000",
    nombre: "Tarjeta de Regalo por C$ 1,000",
    tituloCorto: "TARJETA REGALO POR C$ 1,000",
    precio: 1000.0,
    textoMonto: "C$ 1,000",
    colorFondo: "#3f4f3e",
    colorEtiqueta: "#4d634c",
    imagenUrl: crearDataUrlTarjeta("#3f4f3e", "#4d634c", "C$ 1,000")
  }
];

export default function VistaTarjetaRegalo({ onAgregarAlCarrito, onIrACarrito }) {
  const [tarjetaActiva, setTarjetaActiva] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [bannerLocal, setBannerLocal] = useState(null);
  const [mostrarBarraSuperior, setMostrarBarraSuperior] = useState(false);
  const [zoomAbierto, setZoomAbierto] = useState(false);
  const botonPrincipalRef = useRef(null);

  useEffect(() => {
    const manejarScroll = () => {
      if (!botonPrincipalRef.current || !tarjetaActiva) {
        setMostrarBarraSuperior(false);
        return;
      }
      const rect = botonPrincipalRef.current.getBoundingClientRect();
      setMostrarBarraSuperior(rect.bottom < 0);
    };
    window.addEventListener("scroll", manejarScroll);
    return () => window.removeEventListener("scroll", manejarScroll);
  }, [tarjetaActiva]);

  const confirmarAgregarTarjeta = (tarjeta, unidades) => {
    if (!tarjeta || !onAgregarAlCarrito) return;
    const cantFinal = Math.max(1, Number(unidades) || 1);

    onAgregarAlCarrito({
      idProducto: tarjeta.idProducto,
      sku: tarjeta.sku,
      nombre: tarjeta.nombre,
      descripcion: `Cupón digital canjeable por ${tarjeta.textoMonto} en toda la tienda.`,
      precio: Number(tarjeta.precio),
      imagenUrl: tarjeta.imagenUrl,
      cantidadElegida: cantFinal,
      esTarjetaRegalo: true,
      esDigital: true
    });

    setBannerLocal({
      nombre: tarjeta.nombre,
      cantidad: cantFinal
    });
    setCantidad(1);
  };

  // VISTA DE DETALLE INDIVIDUAL DE LA TARJETA DE REGALO
  if (tarjetaActiva) {
    const otrasTarjetas = TARJETAS_REGALO.filter((t) => t.idProducto !== tarjetaActiva.idProducto);

    return (
      <div style={{ background: "#ffffff", minHeight: "80vh" }}>
        {/* Barra fija superior al hacer scroll cuando el botón principal ya no es visible */}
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
              boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
              padding: "10px 36px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <img src={tarjetaActiva.imagenUrl} alt={tarjetaActiva.nombre} style={{ width: "40px", height: "40px", borderRadius: "4px" }} />
              <strong style={{ fontSize: "14px", color: "#18181b" }}>{tarjetaActiva.nombre}</strong>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ fontSize: "14px", fontWeight: "700", color: "#18181b" }}>
                C$ {tarjetaActiva.precio.toFixed(2)}
              </span>
              <div style={{ display: "flex", border: "1px solid #d4d4d8" }}>
                <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} style={{ width: "32px", height: "34px", background: "#fff", border: "none", cursor: "pointer" }}>-</button>
                <span style={{ width: "36px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700" }}>{cantidad}</span>
                <button type="button" onClick={() => setCantidad((c) => c + 1)} style={{ width: "32px", height: "34px", background: "#fff", border: "none", cursor: "pointer" }}>+</button>
              </div>
              <button
                type="button"
                onClick={() => confirmarAgregarTarjeta(tarjetaActiva, cantidad)}
                style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "9px 18px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
              >
                Añadir al carrito
              </button>
            </div>
          </div>
        )}

        {/* Banner Superior */}
        <div style={{ background: "#111113", color: "#ffffff", padding: "52px 24px", textAlign: "center" }}>
          <h1 style={{ margin: "0 0 10px 0", fontSize: "34px", fontWeight: "900", textTransform: "uppercase" }}>
            {tarjetaActiva.tituloCorto}
          </h1>
          <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
            <span onClick={() => { setTarjetaActiva(null); setBannerLocal(null); }} style={{ cursor: "pointer" }}>
              Inicio / Tienda / Tarjeta de regalo
            </span>
            {" / "}
            <strong style={{ color: "#ffffff" }}>{tarjetaActiva.nombre}</strong>
          </div>
        </div>

        <div style={{ maxWidth: "1120px", margin: "0 auto", padding: "36px 24px" }}>
          {bannerLocal && (
            <div style={{ background: "#000000", color: "#ffffff", padding: "16px 24px", marginBottom: "26px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>“{bannerLocal.nombre}” se ha añadido a tu carrito.</span>
              <button
                type="button"
                onClick={onIrACarrito}
                style={{ background: "transparent", border: "none", color: "#ffffff", fontWeight: "700", cursor: "pointer" }}
              >
                Ver carrito &gt;
              </button>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "42px", alignItems: "start" }}>
            {/* Imagen de la Tarjeta con Lupa */}
            <div style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => setZoomAbierto(true)}
                style={{ position: "absolute", top: "14px", right: "14px", width: "36px", height: "36px", borderRadius: "50%", background: "#ffffff", border: "1px solid #d4d4d8", cursor: "pointer", fontWeight: "800" }}
              >
                +
              </button>
              <img
                src={tarjetaActiva.imagenUrl}
                alt={tarjetaActiva.nombre}
                style={{ width: "100%", maxWidth: "460px", borderRadius: "6px", display: "block" }}
              />
            </div>

            {/* Columna Derecha: Precio, Cantidad y Descripción */}
            <div>
              <div style={{ fontSize: "32px", fontWeight: "900", color: "#18181b", marginBottom: "18px" }}>
                C$ {tarjetaActiva.precio.toFixed(2)}
              </div>

              <div ref={botonPrincipalRef} style={{ display: "flex", gap: "12px", alignItems: "center", paddingBottom: "22px", borderBottom: "1px solid #e4e4e7", marginBottom: "16px" }}>
                <div style={{ display: "flex", border: "1px solid #d4d4d8" }}>
                  <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} style={{ width: "40px", height: "44px", background: "#fff", border: "none", fontSize: "16px", cursor: "pointer" }}>-</button>
                  <span style={{ width: "46px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "14px", fontWeight: "700", borderLeft: "1px solid #d4d4d8", borderRight: "1px solid #d4d4d8" }}>
                    {cantidad}
                  </span>
                  <button type="button" onClick={() => setCantidad((c) => c + 1)} style={{ width: "40px", height: "44px", background: "#fff", border: "none", fontSize: "16px", cursor: "pointer" }}>+</button>
                </div>

                <button
                  type="button"
                  onClick={() => confirmarAgregarTarjeta(tarjetaActiva, cantidad)}
                  style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "0 28px", height: "44px", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}
                >
                  AÑADIR AL CARRITO
                </button>
              </div>

              <div style={{ fontSize: "12px", color: "#52525b", marginBottom: "24px" }}>
                Categoría:{" "}
                <span onClick={() => { setTarjetaActiva(null); setBannerLocal(null); }} style={{ color: "#b91c1c", cursor: "pointer", fontWeight: "700" }}>
                  Tarjeta de regalo
                </span>
              </div>

              <div>
                <div style={{ display: "inline-block", border: "1px solid #e4e4e7", padding: "9px 20px", fontSize: "13px", fontWeight: "800", color: "#b91c1c", marginBottom: "14px" }}>
                  Descripción
                </div>
                <h3 style={{ margin: "0 0 10px 0", fontSize: "18px", fontWeight: "900" }}>DESCRIPCIÓN</h3>
                <p style={{ fontSize: "14px", color: "#3f3f46", lineHeight: "1.7" }}>
                  Con esta tarjeta de regalo de <strong>{tarjetaActiva.textoMonto}</strong> podrás obsequiar a cualquier bartender, entusiasta de la mixología o negocio gastronómico un saldo digital canjeable en todas nuestras herramientas de barra, cristalería e insumos.
                </p>
              </div>
            </div>
          </div>

          {/* PRODUCTOS RELACIONADOS (Las otras 2 tarjetas de regalo) */}
          <div style={{ marginTop: "50px", borderTop: "1px solid #e4e4e7", paddingTop: "32px" }}>
            <h3 style={{ fontSize: "19px", fontWeight: "900", marginBottom: "22px" }}>PRODUCTOS RELACIONADOS</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "26px" }}>
              {otrasTarjetas.map((otra) => (
                <div
                  key={otra.idProducto}
                  onClick={() => { setTarjetaActiva(otra); setCantidad(1); setBannerLocal(null); window.scrollTo(0, 0); }}
                  style={{ cursor: "pointer", textAlign: "center" }}
                >
                  <img src={otra.imagenUrl} alt={otra.nombre} style={{ width: "100%", borderRadius: "4px" }} />
                  <div style={{ fontSize: "15px", fontWeight: "800", color: "#b91c1c", marginTop: "12px" }}>
                    {otra.tituloCorto}
                  </div>
                  <div style={{ fontSize: "16px", fontWeight: "900", color: "#18181b", marginTop: "4px" }}>
                    C$ {otra.precio.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {zoomAbierto && (
          <div onClick={() => setZoomAbierto(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)", zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px" }}>
            <img src={tarjetaActiva.imagenUrl} alt={tarjetaActiva.nombre} style={{ maxWidth: "500px", width: "100%", borderRadius: "8px" }} />
          </div>
        )}
      </div>
    );
  }

  // PORTADA PRINCIPAL DE LAS 3 TARJETAS DE REGALO
  return (
    <div style={{ background: "#ffffff", minHeight: "80vh" }}>
      <div style={{ background: "#111113", color: "#ffffff", padding: "54px 24px", textAlign: "center" }}>
        <h1 style={{ margin: "0 0 10px 0", fontSize: "36px", fontWeight: "900", letterSpacing: "1px" }}>
          TARJETA DE REGALO
        </h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          Inicio / <strong>Tarjeta de regalo</strong>
        </div>
      </div>

      <div style={{ maxWidth: "1100px", margin: "0 auto", padding: "40px 24px" }}>
        {bannerLocal && (
          <div style={{ background: "#000000", color: "#ffffff", padding: "16px 24px", marginBottom: "26px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>“{bannerLocal.nombre}” se ha añadido a tu carrito.</span>
            <button
              type="button"
              onClick={onIrACarrito}
              style={{ background: "transparent", border: "none", color: "#ffffff", fontWeight: "700", cursor: "pointer" }}
            >
              Ver carrito &gt;
            </button>
          </div>
        )}

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(270px, 1fr))", gap: "30px" }}>
          {TARJETAS_REGALO.map((t) => (
            <div key={t.idProducto} style={{ textAlign: "center" }}>
              <div
                onClick={() => { setTarjetaActiva(t); setCantidad(1); setBannerLocal(null); window.scrollTo(0, 0); }}
                style={{ cursor: "pointer" }}
              >
                <img src={t.imagenUrl} alt={t.nombre} style={{ width: "100%", borderRadius: "4px", display: "block" }} />
                <div style={{ fontSize: "16px", fontWeight: "800", color: "#b91c1c", marginTop: "14px" }}>
                  {t.tituloCorto}
                </div>
                <div style={{ fontSize: "17px", fontWeight: "900", color: "#18181b", marginTop: "4px" }}>
                  C$ {t.precio.toFixed(2)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => confirmarAgregarTarjeta(t, 1)}
                style={{
                  marginTop: "12px",
                  background: "#b91c1c",
                  color: "#ffffff",
                  border: "none",
                  padding: "9px 20px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: "800",
                  cursor: "pointer"
                }}
              >
                Añadir al carrito
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}