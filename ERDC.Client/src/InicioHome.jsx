import React, { useState, useEffect } from "react";
import IlustracionProducto from "./ImagenesProducto";

const MARCAS_ALIADAS = [
  { nombre: "1883", sub: "MAISON ROUTIN · FRANCE", estilo: { fontFamily: "Georgia, serif", fontSize: "26px", letterSpacing: "2px" } },
  { nombre: "ANGOSTURA", sub: "THE HOUSE OF · EST. 1824", estilo: { fontFamily: "Georgia, serif", fontSize: "17px", fontWeight: 800, letterSpacing: "1px" } },
  { nombre: "COCKTAIL KINGDOM", sub: "BARWARE PROFESIONAL", estilo: { fontFamily: "Georgia, serif", fontSize: "15px", letterSpacing: "1.5px" } },
  { nombre: "BOLS", sub: "AMSTERDAM 1575", estilo: { fontFamily: "Impact, sans-serif", fontSize: "28px", letterSpacing: "2px" } },
  { nombre: "HAMILTON BEACH", sub: "COMMERCIAL", estilo: { fontFamily: "Segoe UI, sans-serif", fontSize: "15px", fontWeight: 900, letterSpacing: "1px" } }
];

const CATEGORIAS_PORTADA = [
  {
    nombre: "Herramientas",
    titulo: "HERRAMIENTAS",
    imagen: "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=600&q=80"
  },
  {
    nombre: "Cristalería",
    titulo: "CRISTALERÍA",
    imagen: "https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=600&q=80"
  },
  {
    nombre: "Desechables",
    titulo: "DESECHABLES",
    imagen: "https://images.unsplash.com/photo-1536935338788-846bb9981813?auto=format&fit=crop&w=600&q=80"
  },
  {
    nombre: "Bebidas",
    titulo: "BEBIDAS",
    imagen: "https://images.unsplash.com/photo-1470337458703-46ad1756a187?auto=format&fit=crop&w=600&q=80"
  },
  {
    nombre: "Promociones",
    titulo: "PROMOCIONES",
    esPromo: true,
    imagen: "https://images.unsplash.com/photo-1575023782549-62ca0d244b39?auto=format&fit=crop&w=600&q=80"
  }
];

export default function InicioHome({
  productos = [],
  apiUrl = "https://localhost:7064",
  onIrACatalogo,
  onIrAPromos,
  onIrABlog,
  onIrAContacto,
  onVerDetalleProducto
}) {
  const [indiceNovedades, setIndiceNovedades] = useState(0);
  const [indiceCats, setIndiceCats] = useState(0);
  const [ultimosBlogs, setUltimosBlogs] = useState([]);

  useEffect(() => {
    fetch(`${apiUrl}/api/blog`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setUltimosBlogs(data.slice(0, 3));
      })
      .catch(() => setUltimosBlogs([]));
  }, [apiUrl]);

  const novedades = productos.filter(
    (p) => !String(p.sku || "").toUpperCase().startsWith("GIFT-")
  );
  const maxInicioNovedades = Math.max(0, novedades.length - 3);
  const novedadesVisibles = novedades.slice(indiceNovedades, indiceNovedades + 3);

  const maxInicioCats = Math.max(0, CATEGORIAS_PORTADA.length - 4);
  const catsVisibles = CATEGORIAS_PORTADA.slice(indiceCats, indiceCats + 4);

  return (
    <div translate="no" className="notranslate" style={{ background: "#f5f5f5" }}>
      {/* 1. BANNER PRINCIPAL */}
      <section
        style={{
          position: "relative",
          minHeight: "410px",
          backgroundImage:
            "linear-gradient(90deg, rgba(12,12,14,0.88) 0%, rgba(120,14,28,0.45) 50%, rgba(12,12,14,0.86) 100%), url('https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=1600&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "54px 24px 104px 24px",
          color: "#ffffff"
        }}
      >
        <div
          style={{
            maxWidth: "1120px",
            width: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "36px",
            alignItems: "center"
          }}
        >
          <div style={{ textAlign: "center" }}>
            <div style={{ display: "inline-block", background: "#c8102e", padding: "4px 14px", fontSize: "11px", fontWeight: "800", letterSpacing: "1.5px", marginBottom: "10px" }}>
              TEMPORADA DE COCTELERÍA · NICARAGUA
            </div>
            <div style={{ fontSize: "clamp(42px, 6vw, 66px)", fontWeight: "900", lineHeight: 0.95, letterSpacing: "1px" }}>
              OFERTAS
            </div>
            <div
              style={{
                display: "inline-block",
                background: "#c8102e",
                color: "#ffffff",
                padding: "6px 18px",
                fontSize: "16px",
                fontWeight: "900",
                letterSpacing: "1px",
                transform: "rotate(-2deg)",
                margin: "8px 0"
              }}
            >
              EL RINCÓN DEL COCKTAIL
            </div>
            <div style={{ fontSize: "clamp(34px, 5vw, 52px)", fontWeight: "900", lineHeight: 1 }}>
              PRO BAR
            </div>
          </div>

          <div>
            <h1
              style={{
                margin: "0 0 12px 0",
                fontSize: "clamp(24px, 3vw, 34px)",
                fontWeight: "900",
                lineHeight: 1.2,
                textTransform: "uppercase"
              }}
            >
              DESCUENTOS ESPECIALES EN HERRAMIENTAS, CRISTALERÍA Y KITS PROFESIONALES
            </h1>
            <p style={{ margin: "0 0 22px 0", fontSize: "14px", color: "#e4e4e7", letterSpacing: "0.4px" }}>
              ENVÍOS GRATIS EN MANAGUA EN COMPRAS SUPERIORES A C$ 500 · CUPÓN: <strong>BARMAN10</strong>
            </p>
            <button
              type="button"
              onClick={onIrAPromos}
              style={{
                background: "#c8102e",
                color: "#ffffff",
                border: "none",
                padding: "13px 26px",
                fontSize: "13px",
                fontWeight: "900",
                letterSpacing: "0.8px",
                cursor: "pointer",
                textTransform: "uppercase"
              }}
            >
              EXPLORA LAS OFERTAS
            </button>
          </div>
        </div>
      </section>

      {/* 2. PRESENTACIÓN Y 3 TARJETAS DE BENEFICIOS */}
      <section style={{ maxWidth: "1180px", margin: "-60px auto 48px auto", padding: "0 24px", position: "relative", zIndex: 10 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(290px, 1.45fr) repeat(3, minmax(185px, 1fr))",
            gap: "18px",
            alignItems: "stretch"
          }}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              padding: "28px 26px",
              boxShadow: "0 6px 20px rgba(0,0,0,0.06)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div>
              <h2
                style={{
                  margin: "0 0 14px 0",
                  fontSize: "21px",
                  fontWeight: "900",
                  color: "#c8102e",
                  lineHeight: 1.25,
                  textTransform: "uppercase"
                }}
              >
                TU TIENDA ONLINE DE PRODUCTOS DE COCTELERÍA
              </h2>
              <p style={{ margin: "0 0 18px 0", fontSize: "13.5px", color: "#3f3f46", lineHeight: 1.65 }}>
                <strong>EL RINCÓN DEL COCKTAIL</strong> es tu tienda especializada en Nicaragua para bartenders,
                restaurantes, hoteles y amantes de la mixología. Desde coctelería clásica hasta técnicas modernas,
                aquí encuentras utensilios profesionales, cristalería, bebidas y kits listos para elevar tu barra.
              </p>
            </div>
            <div>
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#c8102e" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 22h8" />
                <path d="M12 11v11" />
                <path d="M4 3h16l-8 8-8-8z" />
                <circle cx="17" cy="4" r="2.2" />
              </svg>
            </div>
          </div>

          {/* Beneficio 1 */}
          <div
            onClick={() => onIrACatalogo && onIrACatalogo("Todos los productos")}
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              padding: "22px 18px",
              boxShadow: "0 6px 20px rgba(0,0,0,0.06)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              cursor: "pointer"
            }}
          >
            <div>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="#c8102e" style={{ marginBottom: "10px" }}>
                <path d="M12 2L15.09 8.26L22 9.27L17 14.14L18.18 21.02L12 17.77L5.82 21.02L7 14.14L2 9.27L8.91 8.26L12 2Z" />
              </svg>
              <div style={{ fontSize: "17px", fontWeight: "800", color: "#111111", lineHeight: 1.3, marginBottom: "6px" }}>
                Precios para profesionales y bares
              </div>
              <div style={{ color: "#c8102e", fontWeight: "800", fontSize: "14px", marginBottom: "14px" }}>
                click aquí
              </div>
            </div>
            <img
              src="https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=500&q=80"
              alt="Profesionales de barra"
              style={{ width: "100%", height: "115px", objectFit: "cover", borderRadius: "6px" }}
            />
          </div>

          {/* Beneficio 2 (Imagen corregida de barra/coctelería) */}
          <div
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              padding: "22px 18px",
              boxShadow: "0 6px 20px rgba(0,0,0,0.06)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between"
            }}
          >
            <div>
              <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#c8102e" strokeWidth="2.2" style={{ marginBottom: "10px" }}>
                <rect x="1" y="3" width="15" height="13" />
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
              <div style={{ fontSize: "17px", fontWeight: "800", color: "#111111", lineHeight: 1.3, marginBottom: "14px" }}>
                Envíos gratis en Managua superiores a C$ 500
              </div>
            </div>
            <img
              src="https://images.unsplash.com/photo-1470337458703-46ad1756a187?auto=format&fit=crop&w=500&q=80"
              alt="Envíos de coctelería en Managua"
              style={{ width: "100%", height: "115px", objectFit: "cover", borderRadius: "6px" }}
            />
          </div>

          {/* Beneficio 3 */}
          <div
            onClick={onIrAContacto}
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              padding: "22px 18px",
              boxShadow: "0 6px 20px rgba(0,0,0,0.06)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              cursor: "pointer"
            }}
          >
            <div>
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#c8102e" strokeWidth="2.2" style={{ marginBottom: "10px" }}>
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <div style={{ fontSize: "17px", fontWeight: "800", color: "#111111", lineHeight: 1.3, marginBottom: "6px" }}>
                Envíos a todos los Departamentos
              </div>
              <div style={{ color: "#c8102e", fontWeight: "800", fontSize: "14px", marginBottom: "14px" }}>
                click aquí
              </div>
            </div>
            <img
              src="https://images.unsplash.com/photo-1575023782549-62ca0d244b39?auto=format&fit=crop&w=500&q=80"
              alt="Envíos a departamentos de Nicaragua"
              style={{ width: "100%", height: "115px", objectFit: "cover", borderRadius: "6px" }}
            />
          </div>
        </div>
      </section>

      {/* 3. CARRUSEL "NOVEDADES" */}
      <section style={{ maxWidth: "1180px", margin: "0 auto 48px auto", padding: "0 24px" }}>
        <h2 style={{ margin: "0 0 18px 0", fontSize: "20px", fontWeight: "900", color: "#c8102e", textTransform: "uppercase" }}>
          NOVEDADES EN E.R.D.C.
        </h2>

        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            type="button"
            disabled={indiceNovedades <= 0}
            onClick={() => setIndiceNovedades((i) => Math.max(0, i - 1))}
            style={{
              background: "transparent",
              border: "none",
              color: "#c8102e",
              fontSize: "28px",
              fontWeight: "900",
              cursor: indiceNovedades <= 0 ? "not-allowed" : "pointer",
              opacity: indiceNovedades <= 0 ? 0.3 : 1,
              padding: "0 4px"
            }}
          >
            &lsaquo;
          </button>

          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "20px" }}>
            {novedadesVisibles.length === 0 ? (
              <div style={{ background: "#ffffff", padding: "36px", borderRadius: "8px", textAlign: "center", color: "#52525b" }}>
                Agrega productos desde tu Panel Admin para mostrarlos en Novedades.
              </div>
            ) : (
              novedadesVisibles.map((prod) => (
                <div
                  key={prod.idProducto}
                  onClick={() => onVerDetalleProducto && onVerDetalleProducto(prod)}
                  style={{
                    background: "#ffffff",
                    borderRadius: "8px",
                    padding: "18px",
                    boxShadow: "0 4px 14px rgba(0,0,0,0.05)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column"
                  }}
                >
                  <div
                    style={{
                      background: "#f3f3f3",
                      borderRadius: "6px",
                      height: "240px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "16px",
                      marginBottom: "14px"
                    }}
                  >
                    {prod.imagenUrl ? (
                      <img
                        src={prod.imagenUrl}
                        alt={prod.nombre}
                        style={{ maxWidth: "100%", maxHeight: "210px", objectFit: "contain" }}
                      />
                    ) : (
                      <IlustracionProducto sku={prod.sku} />
                    )}
                  </div>
                  <div style={{ color: "#c8102e", fontWeight: "800", fontSize: "14px", textTransform: "uppercase", marginBottom: "6px", lineHeight: 1.3 }}>
                    {prod.nombre}
                  </div>
                  <div style={{ color: "#111111", fontWeight: "900", fontSize: "16px" }}>
                    C$ {Number(prod.precio || 0).toFixed(2)}
                  </div>
                </div>
              ))
            )}
          </div>

          <button
            type="button"
            disabled={indiceNovedades >= maxInicioNovedades}
            onClick={() => setIndiceNovedades((i) => Math.min(maxInicioNovedades, i + 1))}
            style={{
              background: "transparent",
              border: "none",
              color: "#c8102e",
              fontSize: "28px",
              fontWeight: "900",
              cursor: indiceNovedades >= maxInicioNovedades ? "not-allowed" : "pointer",
              opacity: indiceNovedades >= maxInicioNovedades ? 0.3 : 1,
              padding: "0 4px"
            }}
          >
            &rsaquo;
          </button>
        </div>
      </section>

      {/* 4. MARCAS ALIADAS */}
      <section style={{ maxWidth: "1180px", margin: "0 auto 48px auto", padding: "0 24px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "16px" }}>
          {MARCAS_ALIADAS.map((m) => (
            <div
              key={m.nombre}
              style={{
                background: "#ffffff",
                borderRadius: "8px",
                height: "135px",
                boxShadow: "0 4px 12px rgba(0,0,0,0.04)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
                textAlign: "center",
                color: "#111111"
              }}
            >
              <div style={m.estilo}>{m.nombre}</div>
              <div style={{ fontSize: "10px", color: "#52525b", letterSpacing: "1.2px", marginTop: "4px", fontWeight: "700" }}>
                {m.sub}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. CATEGORÍAS PRINCIPALES */}
      <section style={{ maxWidth: "1180px", margin: "0 auto 52px auto", padding: "0 24px" }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: "10px" }}>
          <button
            type="button"
            disabled={indiceCats <= 0}
            onClick={() => setIndiceCats((i) => Math.max(0, i - 1))}
            style={{
              background: "transparent",
              border: "none",
              color: "#c8102e",
              fontSize: "28px",
              fontWeight: "900",
              cursor: indiceCats <= 0 ? "not-allowed" : "pointer",
              opacity: indiceCats <= 0 ? 0.3 : 1
            }}
          >
            &lsaquo;
          </button>

          <div style={{ flex: 1, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "18px" }}>
            {catsVisibles.map((cat) => (
              <div
                key={cat.nombre}
                onClick={() =>
                  cat.esPromo
                    ? onIrAPromos && onIrAPromos()
                    : onIrACatalogo && onIrACatalogo(cat.nombre)
                }
                style={{
                  background: "#ffffff",
                  borderRadius: "8px",
                  padding: "16px",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.05)",
                  cursor: "pointer"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <span style={{ color: "#c8102e", fontWeight: "900", fontSize: "16px", letterSpacing: "0.4px" }}>
                    {cat.titulo}
                  </span>
                  <span
                    style={{
                      width: "22px",
                      height: "22px",
                      borderRadius: "50%",
                      background: "#c8102e",
                      color: "#ffffff",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "13px",
                      fontWeight: "900"
                    }}
                  >
                    &rsaquo;
                  </span>
                </div>
                <img
                  src={cat.imagen}
                  alt={cat.titulo}
                  style={{ width: "100%", height: "215px", objectFit: "cover", borderRadius: "4px" }}
                />
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={indiceCats >= maxInicioCats}
            onClick={() => setIndiceCats((i) => Math.min(maxInicioCats, i + 1))}
            style={{
              background: "transparent",
              border: "none",
              color: "#c8102e",
              fontSize: "28px",
              fontWeight: "900",
              cursor: indiceCats >= maxInicioCats ? "not-allowed" : "pointer",
              opacity: indiceCats >= maxInicioCats ? 0.3 : 1
            }}
          >
            &rsaquo;
          </button>
        </div>
      </section>

      {/* 6. BLOG */}
      <section style={{ maxWidth: "1180px", margin: "0 auto 52px auto", padding: "0 24px" }}>
        <h2 style={{ margin: "0 0 18px 0", fontSize: "20px", fontWeight: "900", color: "#c8102e", textTransform: "uppercase" }}>
          BLOG
        </h2>

        {ultimosBlogs.length === 0 ? (
          <div style={{ background: "#ffffff", borderRadius: "8px", padding: "36px", textAlign: "center", color: "#52525b", boxShadow: "0 4px 12px rgba(0,0,0,0.04)" }}>
            Próximamente nuevos artículos y recetas publicados desde nuestro Panel Admin.
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "20px" }}>
            {ultimosBlogs.map((art) => (
              <article
                key={art.id}
                onClick={onIrABlog}
                style={{
                  background: "#ffffff",
                  borderRadius: "8px",
                  overflow: "hidden",
                  boxShadow: "0 4px 14px rgba(0,0,0,0.05)",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column"
                }}
              >
                {art.imagenUrl && (
                  <img
                    src={art.imagenUrl}
                    alt={art.titulo}
                    style={{ width: "100%", height: "200px", objectFit: "cover" }}
                  />
                )}
                <div style={{ padding: "18px", display: "flex", flexDirection: "column", flex: 1 }}>
                  <h3 style={{ margin: "0 0 10px 0", fontSize: "16px", fontWeight: "800", color: "#111111", lineHeight: 1.35 }}>
                    {art.titulo}
                  </h3>
                  <p style={{ margin: "0 0 14px 0", fontSize: "13px", color: "#52525b", lineHeight: 1.55, flex: 1 }}>
                    {art.resumen || (art.contenido || "").slice(0, 120) + "..."}
                  </p>
                  <span style={{ color: "#c8102e", fontWeight: "800", fontSize: "13px" }}>
                    Leer más &gt;
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* 7. TARJETAS DE CONTACTO */}
      <section style={{ maxWidth: "1180px", margin: "0 auto", padding: "0 24px 56px 24px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "22px" }}>
          <div
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              padding: "26px 28px",
              boxShadow: "0 4px 14px rgba(0,0,0,0.05)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end"
            }}
          >
            <div style={{ fontSize: "14px", lineHeight: 1.7, color: "#18181b" }}>
              <div style={{ fontWeight: "900", fontSize: "15px", marginBottom: "6px" }}>CONTACTO MANAGUA:</div>
              <div>+505 8888-1234 · Managua, Nicaragua</div>
              <div>tienda@elrincondelcocktail.com.ni</div>
              <div style={{ fontSize: "12px", color: "#52525b", marginTop: "4px" }}>
                Lunes a Sábado: 8:00 AM – 6:00 PM
              </div>
            </div>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#52525b" strokeWidth="1.8">
              <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
              <line x1="8" y1="2" x2="8" y2="18" />
              <line x1="16" y1="6" x2="16" y2="22" />
            </svg>
          </div>

          <div
            style={{
              background: "#ffffff",
              borderRadius: "8px",
              padding: "26px 28px",
              boxShadow: "0 4px 14px rgba(0,0,0,0.05)",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-end"
            }}
          >
            <div style={{ fontSize: "14px", lineHeight: 1.7, color: "#18181b" }}>
              <div style={{ fontWeight: "900", fontSize: "15px", marginBottom: "6px" }}>ENVÍOS NACIONALES Y BARES:</div>
              <div>Entregas en Managua y todos los Departamentos</div>
              <div>ventas@elrincondelcocktail.com.ni</div>
              <div style={{ fontSize: "12px", color: "#52525b", marginTop: "4px" }}>
                Atención a pedidos corporativos y cotizaciones PDF
              </div>
            </div>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#52525b" strokeWidth="1.8">
              <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
              <line x1="8" y1="2" x2="8" y2="18" />
              <line x1="16" y1="6" x2="16" y2="22" />
            </svg>
          </div>
        </div>
      </section>
    </div>
  );
}