import React from "react";

export default function FooterERDC({
  onIrInicio,
  onIrTienda,
  onIrTarjetaRegalo,
  onIrPromos,
  onIrBlog,
  onIrContacto
}) {
  const linkStyle = {
    background: "transparent",
    border: "none",
    color: "#e4e4e7",
    fontSize: "13px",
    padding: "4px 0",
    cursor: "pointer",
    textAlign: "left",
    display: "block"
  };

  return (
    <>
      <footer translate="no" className="notranslate" style={{ background: "#000000", color: "#ffffff" }}>
        <div
          style={{
            maxWidth: "1180px",
            margin: "0 auto",
            padding: "52px 24px 36px 24px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: "36px"
          }}
        >
          {/* COLUMNA 1: Logo + Descripción + Redes en rojo */}
          <div>
            <div onClick={onIrInicio} style={{ cursor: "pointer", marginBottom: "14px", lineHeight: 1.05 }}>
              <div style={{ fontSize: "16px", fontWeight: "900", color: "#ffffff", letterSpacing: "1px" }}>
                EL RINCÓN DEL
              </div>
              <div style={{ fontSize: "26px", fontWeight: "900", color: "#c8102e", letterSpacing: "1px" }}>
                COCKTAIL
              </div>
            </div>
            <p style={{ margin: "0 0 20px 0", fontSize: "13px", color: "#d4d4d8", lineHeight: 1.65 }}>
              Tu tienda online de productos de coctelería profesional en Nicaragua. Herramientas,
              cristalería y utensilios para bartenders, bares y entusiastas.
            </p>
            <div style={{ display: "flex", gap: "14px", alignItems: "center" }}>
              <a href="https://facebook.com" target="_blank" rel="noreferrer" aria-label="Facebook" style={{ color: "#c8102e" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12z" />
                </svg>
              </a>
              <a href="https://instagram.com" target="_blank" rel="noreferrer" aria-label="Instagram" style={{ color: "#c8102e" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                  <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                </svg>
              </a>
              <a href="https://wa.me/50588881234" target="_blank" rel="noreferrer" aria-label="WhatsApp" style={{ color: "#c8102e" }}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                </svg>
              </a>
            </div>
          </div>

          {/* COLUMNA 2: Enlaces legales */}
          <div>
            <button type="button" onClick={onIrContacto} style={linkStyle}>Términos y condiciones</button>
            <button type="button" onClick={onIrContacto} style={linkStyle}>Política de privacidad</button>
            <button type="button" onClick={onIrContacto} style={linkStyle}>Políticas de envío</button>
            <button type="button" onClick={onIrContacto} style={linkStyle}>Condiciones de compra</button>
          </div>

          {/* COLUMNA 3: Enlaces rápidos */}
          <div>
            <button type="button" onClick={onIrTienda} style={linkStyle}>Tienda</button>
            <button type="button" onClick={onIrTarjetaRegalo} style={linkStyle}>Tarjeta de regalo</button>
            <button type="button" onClick={onIrBlog} style={linkStyle}>Blog</button>
            <button type="button" onClick={onIrContacto} style={linkStyle}>Contacto</button>
          </div>

          {/* COLUMNA 4: Botón ¡PROMOS! + Métodos de pago Nicaragua */}
          <div>
            <button
              type="button"
              onClick={onIrPromos}
              style={{
                background: "#c8102e",
                color: "#ffffff",
                border: "none",
                borderRadius: "4px",
                padding: "9px 18px",
                fontSize: "13px",
                fontWeight: "900",
                cursor: "pointer",
                marginBottom: "18px",
                letterSpacing: "0.5px"
              }}
            >
              ¡PROMOS!
            </button>

            <div
              style={{
                background: "#ffffff",
                borderRadius: "4px",
                padding: "10px 12px",
                display: "flex",
                flexWrap: "wrap",
                gap: "6px",
                alignItems: "center"
              }}
            >
              <span style={{ background: "#1a1f71", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 7px", borderRadius: "3px" }}>VISA</span>
              <span style={{ background: "#eb001b", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 7px", borderRadius: "3px" }}>Mastercard</span>
              <span style={{ background: "#c8102e", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 7px", borderRadius: "3px" }}>BAC</span>
              <span style={{ background: "#006341", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 7px", borderRadius: "3px" }}>LAFISE</span>
              <span style={{ background: "#0033a0", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 7px", borderRadius: "3px" }}>BDF</span>
              <span style={{ background: "#003087", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 7px", borderRadius: "3px" }}>PayPal</span>
            </div>
          </div>
        </div>

        {/* LÍNEA INFERIOR DE COPYRIGHT */}
        <div style={{ background: "#1c1c1e", borderTop: "1px solid #27272a", padding: "16px 24px" }}>
          <div style={{ maxWidth: "1180px", margin: "0 auto", fontSize: "12px", color: "#d4d4d8" }}>
            © 2026 El Rincón del Cocktail - Nicaragua.
          </div>
        </div>
      </footer>

      {/* BOTÓN FLOTANTE DE WHATSAPP */}
      <a
        href="https://wa.me/50588881234"
        target="_blank"
        rel="noreferrer"
        title="Escríbenos por WhatsApp"
        style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          width: "56px",
          height: "56px",
          borderRadius: "50%",
          background: "#25d366",
          color: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 6px 18px rgba(0,0,0,0.28)",
          zIndex: 1800,
          textDecoration: "none"
        }}
      >
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      </a>
    </>
  );
}