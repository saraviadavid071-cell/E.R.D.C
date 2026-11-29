import React, { useState } from "react";

export default function VistaContacto({
  apiUrl = "https://localhost:7064",
  onIrInicio
}) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [telefono, setTelefono] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [aceptaPrivacidad, setAceptaPrivacidad] = useState(false);

  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState(null);

  const manejarEnvio = async (e) => {
    e.preventDefault();
    setAviso(null);

    if (!nombre.trim() || !email.trim() || !mensaje.trim()) {
      setAviso({
        tipo: "error",
        texto: "Por favor completa los campos obligatorios: NOMBRE, EMAIL y MENSAJE."
      });
      return;
    }

    if (!aceptaPrivacidad) {
      setAviso({
        tipo: "error",
        texto: "Debes aceptar el tratamiento de tus datos en la Política de Privacidad para enviar el formulario."
      });
      return;
    }

    setEnviando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/contacto/enviar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          email: email.trim(),
          telefono: telefono.trim(),
          mensaje: mensaje.trim(),
          aceptaPrivacidad
        })
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "No se pudo enviar el mensaje.");
      }

      setAviso({
        tipo: "ok",
        texto: data.mensaje || "Tu mensaje ha sido enviado correctamente. Nos pondremos en contacto contigo pronto"
      });
      setNombre("");
      setEmail("");
      setTelefono("");
      setMensaje("");
      setAceptaPrivacidad(false);
    } catch (err) {
      setAviso({ tipo: "error", texto: err.message });
    } finally {
      setEnviando(false);
    }
  };

  const labelStyle = {
    display: "block",
    fontSize: "14px",
    fontWeight: "800",
    color: "#b91c1c",
    textTransform: "uppercase",
    marginBottom: "8px",
    letterSpacing: "0.3px"
  };

  const inputStyle = {
    width: "100%",
    padding: "12px 14px",
    border: "1px solid #d4d4d8",
    borderRadius: "2px",
    fontSize: "14px",
    background: "#ffffff",
    color: "#18181b",
    boxSizing: "border-box"
  };

  return (
    <div translate="no" className="notranslate" style={{ background: "#ffffff", minHeight: "82vh" }}>
      {/* 1. Banner Superior Temático de Barra con Filtro Oscuro */}
      <div
        style={{
          background:
            "linear-gradient(rgba(10,10,12,0.72), rgba(10,10,12,0.82)), url('https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?auto=format&fit=crop&w=1500&q=80') center/cover no-repeat",
          color: "#ffffff",
          padding: "64px 24px",
          textAlign: "center"
        }}
      >
        <h1 style={{ margin: "0 0 10px 0", fontSize: "40px", fontWeight: "900", letterSpacing: "1px" }}>
          CONTACTO
        </h1>
        <div style={{ fontSize: "13px", color: "#e4e4e7" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer" }}>
            Inicio
          </span>{" "}
          / <strong>Contacto</strong>
        </div>
      </div>

      {/* 2. Cuerpo del Formulario (Fondo blanco limpio, margen inferior extra para no chocar con WhatsApp) */}
      <div style={{ maxWidth: "1060px", margin: "0 auto", padding: "48px 24px 96px 24px" }}>
        <h2
          style={{
            textAlign: "center",
            color: "#b91c1c",
            fontSize: "28px",
            fontWeight: "900",
            textTransform: "uppercase",
            margin: "0 0 38px 0",
            letterSpacing: "0.5px"
          }}
        >
          FORMULARIO DE CONTACTO
        </h2>

        {aviso && (
          <div
            style={{
              padding: "14px 20px",
              marginBottom: "26px",
              fontSize: "14px",
              fontWeight: "700",
              background: aviso.tipo === "ok" ? "#ecfdf5" : "#fef2f2",
              color: aviso.tipo === "ok" ? "#065f46" : "#991b1b",
              border: `1px solid ${aviso.tipo === "ok" ? "#a7f3d0" : "#fecaca"}`
            }}
          >
            {aviso.texto}
          </div>
        )}

        <form onSubmit={manejarEnvio}>
          <div style={{ marginBottom: "22px" }}>
            <label style={labelStyle}>NOMBRE *</label>
            <input
              type="text"
              placeholder="Introduce tu nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "22px" }}>
            <label style={labelStyle}>EMAIL *</label>
            <input
              type="email"
              placeholder="Introduce tu Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "22px" }}>
            <label style={labelStyle}>TELÉFONO</label>
            <input
              type="tel"
              inputMode="numeric"
              placeholder="Introduce tu teléfono"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value.replace(/[^0-9+\-\s]/g, ""))}
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label style={labelStyle}>MENSAJE *</label>
            <textarea
              rows={5}
              placeholder="Introduce tu mensaje"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              style={{ ...inputStyle, resize: "vertical", minHeight: "120px" }}
            />
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label style={labelStyle}>POLÍTICA DE PRIVACIDAD *</label>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "14px",
                color: "#27272a",
                cursor: "pointer"
              }}
            >
              <input
                type="checkbox"
                checked={aceptaPrivacidad}
                onChange={(e) => setAceptaPrivacidad(e.target.checked)}
              />
              <span>
                Acepto el tratamiento de mis datos para que se de respuesta a las solicitudes y consultas.
              </span>
            </label>
          </div>

          {/* Botón ENVIAR > alineado a la derecha dentro del contenedor seguro */}
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "22px" }}>
            <button
              type="submit"
              disabled={enviando}
              style={{
                background: "#b91c1c",
                color: "#ffffff",
                border: "none",
                padding: "13px 28px",
                fontSize: "16px",
                fontWeight: "800",
                letterSpacing: "0.5px",
                cursor: enviando ? "not-allowed" : "pointer"
              }}
            >
              {enviando ? "ENVIANDO..." : "ENVIAR >"}
            </button>
          </div>

          <p style={{ fontSize: "13px", color: "#27272a", lineHeight: "1.6", margin: 0 }}>
            Responsable del fichero: EL RINCÓN DEL COCKTAIL (E.R.D.C.). Finalidad: Dar respuesta a las solicitudes de información, consultas o reclamos. Legitimación: Consentimiento del interesado. Destinatarios: No se comunicarán datos a terceros. Derechos: Acceder, rectificar y suprimir los datos escribiendo a tienda@elrincondelcocktail.com.ni.
          </p>
        </form>
      </div>
    </div>
  );
}