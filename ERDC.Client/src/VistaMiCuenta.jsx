import React, { useState, useEffect } from "react";
import SeccionTarjetasUsuario from "./SeccionTarjetasUsuario";

const DEPARTAMENTOS_NICARAGUA = [
  "Managua",
  "León",
  "Granada",
  "Masaya",
  "Chinandega",
  "Carazo",
  "Rivas",
  "Estelí",
  "Matagalpa",
  "Jinotega",
  "Chontales",
  "Boaco",
  "Madriz",
  "Nueva Segovia",
  "Río San Juan",
  "RACCN (Costa Caribe Norte)",
  "RACCS (Costa Caribe Sur)"
];

const FORM_DIRECCION_VACIO = {
  nombre: "",
  apellidos: "",
  tipoCliente: "cliente_final",
  cedulaRuc: "",
  nombreEmpresa: "",
  direccionCalle: "",
  referencias: "",
  codigoPostal: "",
  municipio: "",
  departamento: "",
  telefono: "",
  email: "",
  observaciones: ""
};

export default function VistaMiCuenta({
  usuarioActual,
  apiUrl = "https://localhost:7064",
  direccionesGuardadas = { facturacion: null, envio: null },
  onDireccionesActualizadas,
  onUsuarioAutenticado,
  onCerrarSesion,
  onIrInicio,
  onIrTienda,
  onIrPanelAdmin,
  mensajeBloqueoCompra = ""
}) {
  // Estados de ACCEDER
  const [identificadorLogin, setIdentificadorLogin] = useState("");
  const [passwordLogin, setPasswordLogin] = useState("");
  const [mostrarPassLogin, setMostrarPassLogin] = useState(false);
  const [recordarme, setRecordarme] = useState(false);

  // Estado de REGISTRARSE
  const [emailRegistro, setEmailRegistro] = useState("");

  // Navegación interna: "bienvenida" | "pedidos" | "descargas" | "tarjetas" | "direcciones" | "detalles" | "cambiar_password"
  const [pestanaCuenta, setPestanaCuenta] = useState("bienvenida");

  // Sub-vista dentro de DIRECCIONES: null | "facturacion" | "envio"
  const [tipoDireccionEditando, setTipoDireccionEditando] = useState(null);
  const [formDireccion, setFormDireccion] = useState(FORM_DIRECCION_VACIO);

  // Estados de DETALLES DE LA CUENTA
  const [detallesNombre, setDetallesNombre] = useState("");
  const [detallesApellidos, setDetallesApellidos] = useState("");
  const [detallesNombreVisible, setDetallesNombreVisible] = useState("");
  const [detallesEmail, setDetallesEmail] = useState("");
  const [passActualDetalles, setPassActualDetalles] = useState("");
  const [passNuevaDetalles, setPassNuevaDetalles] = useState("");
  const [passConfirmarDetalles, setPassConfirmarDetalles] = useState("");
  const [verPassActual, setVerPassActual] = useState(false);
  const [verPassNueva, setVerPassNueva] = useState(false);
  const [verPassConfirmar, setVerPassConfirmar] = useState(false);

  // Modal de Correo Electrónico Recibido
  const [correoRecibidoModal, setCorreoRecibidoModal] = useState(null);

  // Estados de cambio de contraseña desde enlace de correo
  const [nuevaPassword, setNuevaPassword] = useState("");
  const [confirmarNuevaPassword, setConfirmarNuevaPassword] = useState("");
  const [mostrarPass1, setMostrarPass1] = useState(false);
  const [mostrarPass2, setMostrarPass2] = useState(false);

  // Historial por idUsuario
  const [misPedidos, setMisPedidos] = useState([]);
  const [misDescargas, setMisDescargas] = useState([]);

  const [mensajeAlerta, setMensajeAlerta] = useState(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (usuarioActual) {
      setDetallesNombre(usuarioActual.nombre || "");
      setDetallesApellidos(usuarioActual.apellidos || "");
      setDetallesNombreVisible(usuarioActual.nombreVisible || "");
      setDetallesEmail(usuarioActual.email || "");
      setPassActualDetalles("");
      setPassNuevaDetalles("");
      setPassConfirmarDetalles("");
    }
  }, [usuarioActual, pestanaCuenta]);

  const cargarHistorialCliente = async (idUsu) => {
    if (!idUsu) {
      setMisPedidos([]);
      setMisDescargas([]);
      return;
    }
    try {
      const resp = await fetch(`${apiUrl}/api/auth/mis-pedidos/${idUsu}?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (resp.ok) {
        const data = await resp.json();
        setMisPedidos(Array.isArray(data.pedidos) ? data.pedidos : []);
        setMisDescargas(Array.isArray(data.descargas) ? data.descargas : []);
      }
    } catch {
      // Silencioso
    }
  };

  useEffect(() => {
    if (usuarioActual?.idUsuario) {
      cargarHistorialCliente(usuarioActual.idUsuario);
      if (onDireccionesActualizadas) {
        onDireccionesActualizadas(usuarioActual.idUsuario);
      }
    } else {
      setMisPedidos([]);
      setMisDescargas([]);
    }
  }, [usuarioActual?.idUsuario, pestanaCuenta]);

  const abrirFormularioDireccion = (tipo) => {
    setMensajeAlerta(null);
    const actual = tipo === "facturacion" ? direccionesGuardadas?.facturacion : direccionesGuardadas?.envio;
    if (actual) {
      setFormDireccion({
        nombre: actual.nombre || "",
        apellidos: actual.apellidos || "",
        tipoCliente: actual.tipoCliente || "cliente_final",
        cedulaRuc: actual.cedulaRuc || "",
        nombreEmpresa: actual.nombreEmpresa || "",
        direccionCalle: actual.direccionCalle || "",
        referencias: actual.referencias || "",
        codigoPostal: actual.codigoPostal || "",
        municipio: actual.municipio || "",
        departamento: actual.departamento || "",
        telefono: actual.telefono || "",
        email: actual.email || "",
        observaciones: actual.observaciones || ""
      });
    } else {
      setFormDireccion(FORM_DIRECCION_VACIO);
    }
    setTipoDireccionEditando(tipo);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const guardarDireccionEnSql = async (e) => {
    e.preventDefault();
    setMensajeAlerta(null);

    if (
      !formDireccion.nombre.trim() ||
      !formDireccion.apellidos.trim() ||
      !formDireccion.direccionCalle.trim() ||
      !formDireccion.municipio.trim() ||
      !formDireccion.departamento.trim() ||
      !formDireccion.telefono.trim() ||
      !formDireccion.email.trim()
    ) {
      setMensajeAlerta({
        tipo: "error",
        texto: "Por favor completa todos los campos obligatorios marcados con (*)."
      });
      return;
    }

    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/auth/direcciones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idUsuario: usuarioActual.idUsuario,
          tipoDireccion: tipoDireccionEditando,
          ...formDireccion
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "No se pudo guardar la dirección.");
      }

      if (onDireccionesActualizadas) {
        await onDireccionesActualizadas(usuarioActual.idUsuario);
      }

      setTipoDireccionEditando(null);
      setMensajeAlerta({
        tipo: "ok",
        texto: data.mensaje || "Dirección guardada correctamente. Se autocompletará automáticamente al finalizar tus compras."
      });
    } catch (err) {
      setMensajeAlerta({ tipo: "error", texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const guardarDetallesCuenta = async (e) => {
    e.preventDefault();
    setMensajeAlerta(null);

    if (
      !detallesNombre.trim() ||
      !detallesApellidos.trim() ||
      !detallesNombreVisible.trim() ||
      !detallesEmail.trim()
    ) {
      setMensajeAlerta({
        tipo: "error",
        texto: "Por favor completa Nombre, Apellidos, Nombre visible y Dirección de correo electrónico."
      });
      return;
    }

    const deseaCambiarClave =
      passNuevaDetalles.trim() !== "" || passConfirmarDetalles.trim() !== "";

    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/auth/actualizar-detalles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idUsuario: Number(usuarioActual?.idUsuario || 0),
          nombre: detallesNombre.trim(),
          apellidos: detallesApellidos.trim(),
          nombreVisible: detallesNombreVisible.trim(),
          email: detallesEmail.trim(),
          passwordActual: deseaCambiarClave ? passActualDetalles.trim() : null,
          nuevaPassword: deseaCambiarClave ? passNuevaDetalles.trim() : null,
          confirmarNuevaPassword: deseaCambiarClave ? passConfirmarDetalles.trim() : null
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "No se pudieron guardar los cambios en SQL Server.");
      }

      if (data.usuario) {
        onUsuarioAutenticado(data.usuario);
      }
      setPassActualDetalles("");
      setPassNuevaDetalles("");
      setPassConfirmarDetalles("");
      window.scrollTo({ top: 0, behavior: "smooth" });
      setMensajeAlerta({
        tipo: "ok",
        texto: data.mensaje || "Detalles de la cuenta actualizados correctamente."
      });
    } catch (err) {
      setMensajeAlerta({ tipo: "error", texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const manejarLogin = async (e) => {
    e.preventDefault();
    setMensajeAlerta(null);
    if (!identificadorLogin.trim() || !passwordLogin.trim()) {
      setMensajeAlerta({ tipo: "error", texto: "Ingresa tu nombre de usuario o correo electrónico y tu contraseña." });
      return;
    }

    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identificador: identificadorLogin.trim(),
          password: passwordLogin.trim()
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "Credenciales incorrectas.");
      }

      onUsuarioAutenticado(data.usuario);
      setPestanaCuenta("bienvenida");
      setIdentificadorLogin("");
      setPasswordLogin("");
    } catch (err) {
      setMensajeAlerta({ tipo: "error", texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const manejarRegistro = async (e) => {
    e.preventDefault();
    setMensajeAlerta(null);
    if (!emailRegistro.trim()) {
      setMensajeAlerta({ tipo: "error", texto: "Por favor introduce una dirección de correo electrónico válida." });
      return;
    }

    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/auth/registro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailRegistro.trim() })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "No se pudo completar el registro.");
      }

      onUsuarioAutenticado(data.usuario);
      setPestanaCuenta("bienvenida");
      setEmailRegistro("");

      setCorreoRecibidoModal({
        nombreVisible: data.usuario.nombreVisible,
        email: data.usuario.email,
        passwordTemporal: data.usuario.passwordTemporalGenerada || "Temp-ERDC"
      });
    } catch (err) {
      setMensajeAlerta({ tipo: "error", texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const manejarGuardarNuevaPassword = async (e) => {
    e.preventDefault();
    setMensajeAlerta(null);

    if (!nuevaPassword.trim() || !confirmarNuevaPassword.trim()) {
      setMensajeAlerta({ tipo: "error", texto: "Por favor completa ambos campos de contraseña." });
      return;
    }
    if (nuevaPassword.trim() !== confirmarNuevaPassword.trim()) {
      setMensajeAlerta({ tipo: "error", texto: "Las contraseñas no coinciden." });
      return;
    }

    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/auth/cambiar-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idUsuario: usuarioActual.idUsuario,
          nuevaPassword: nuevaPassword.trim(),
          confirmarPassword: confirmarNuevaPassword.trim()
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "No se pudo guardar la nueva contraseña.");
      }

      onUsuarioAutenticado({
        ...usuarioActual,
        usaPasswordTemporal: false
      });

      setNuevaPassword("");
      setConfirmarNuevaPassword("");
      setPestanaCuenta("bienvenida");
      setMensajeAlerta({
        tipo: "ok",
        texto: "Tu contraseña definitiva ha sido encriptada y guardada. Ya tienes habilitadas las compras en la tienda."
      });
    } catch (err) {
      setMensajeAlerta({ tipo: "error", texto: err.message });
    } finally {
      setCargando(false);
    }
  };

  const labelStyle = { display: "block", fontSize: "13px", fontWeight: "700", color: "#18181b", marginBottom: "8px" };
  const inputStyle = { width: "100%", padding: "12px 14px", border: "1px solid #71717a", borderRadius: "2px", fontSize: "14px", background: "#ffffff" };

  return (
    <div translate="no" className="notranslate" style={{ background: "#ffffff", minHeight: "82vh" }}>
      {/* MODAL DEL CORREO ELECTRÓNICO RECIBIDO */}
      {correoRecibidoModal && (
        <div
          onClick={() => setCorreoRecibidoModal(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.72)",
            zIndex: 3500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px"
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#141414",
              color: "#ffffff",
              borderRadius: "10px",
              overflow: "hidden",
              boxShadow: "0 24px 48px rgba(0,0,0,0.5)",
              border: "1px solid #27272a"
            }}
          >
            <div style={{ padding: "14px 18px", background: "#1f1f22", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#d4d4d8" }}>
              <div>
                <strong style={{ color: "#ffffff" }}>El Rincón del Cocktail</strong> &lt;tienda@elrincondelcocktail.com.ni&gt;
                <div style={{ fontSize: "11px", color: "#a1a1aa" }}>para {correoRecibidoModal.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setCorreoRecibidoModal(null)}
                style={{ background: "transparent", border: "none", color: "#ffffff", fontSize: "18px", cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: "#b91c1c", padding: "38px 28px" }}>
              <div style={{ fontSize: "32px", fontWeight: "500", lineHeight: "1.2", color: "#ffffff" }}>
                Bienvenido a El Rincón del Cocktail
              </div>
            </div>

            <div style={{ padding: "28px", fontSize: "13px", lineHeight: "1.7", color: "#d4d4d8" }}>
              <p style={{ margin: "0 0 14px 0" }}>
                Hola <strong>{correoRecibidoModal.nombreVisible}</strong>,
              </p>
              <p style={{ margin: "0 0 16px 0" }}>
                Gracias por crear una cuenta en El Rincón del Cocktail. Tu nombre de usuario es{" "}
                <strong style={{ color: "#ffffff" }}>{correoRecibidoModal.nombreVisible}</strong>{" "}
                (contraseña temporal asignada: <strong style={{ color: "#fca5a5" }}>{correoRecibidoModal.passwordTemporal}</strong>).
                Puedes acceder al área de tu cuenta para ver pedidos, cambiar tu contraseña y más en:
              </p>

              <div style={{ marginBottom: "18px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setCorreoRecibidoModal(null);
                    setPestanaCuenta("bienvenida");
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    color: "#f87171",
                    textDecoration: "underline",
                    fontSize: "13px",
                    cursor: "pointer",
                    textAlign: "left"
                  }}
                >
                  http://localhost:5173/mi-cuenta/
                </button>
              </div>

              <div style={{ marginBottom: "20px" }}>
                <button
                  type="button"
                  onClick={() => {
                    setCorreoRecibidoModal(null);
                    setPestanaCuenta("cambiar_password");
                  }}
                  style={{
                    background: "transparent",
                    border: "none",
                    padding: 0,
                    color: "#f87171",
                    textDecoration: "underline",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: "pointer",
                    textAlign: "left"
                  }}
                >
                  Haz clic aquí para establecer tu nueva contraseña.
                </button>
              </div>

              <p style={{ margin: 0, color: "#a1a1aa" }}>Esperamos verte pronto.</p>
            </div>
          </div>
        </div>
      )}

      {/* BANNER SUPERIOR OSCURO: MI CUENTA */}
      <div
        style={{
          background: "linear-gradient(rgba(12,12,14,0.82), rgba(12,12,14,0.88)), radial-gradient(circle at center, #3f3f46 0%, #09090b 100%)",
          color: "#ffffff",
          padding: "56px 24px",
          textAlign: "center"
        }}
      >
        <h1 style={{ margin: "0 0 10px 0", fontSize: "38px", fontWeight: "900", letterSpacing: "1px" }}>
          MI CUENTA
        </h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer" }}>Inicio</span> / <strong>Mi cuenta</strong>
        </div>
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <div style={{ maxWidth: "1140px", margin: "0 auto", padding: "44px 24px" }}>
        {mensajeBloqueoCompra && (
          <div style={{ background: "#000000", color: "#ffffff", padding: "16px 24px", marginBottom: "26px", fontSize: "14px", fontWeight: "600" }}>
            {mensajeBloqueoCompra}
          </div>
        )}

        {mensajeAlerta && (
          <div
            style={{
              padding: "14px 20px",
              marginBottom: "26px",
              fontSize: "14px",
              fontWeight: "700",
              background: mensajeAlerta.tipo === "ok" ? "#ecfdf5" : "#fef2f2",
              color: mensajeAlerta.tipo === "ok" ? "#065f46" : "#991b1b",
              border: `1px solid ${mensajeAlerta.tipo === "ok" ? "#a7f3d0" : "#fecaca"}`
            }}
          >
            {mensajeAlerta.texto}
          </div>
        )}

        {/* CASO A: VISITANTE SIN SESIÓN */}
        {!usuarioActual ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "56px", alignItems: "start" }}>
            <div>
              <h2 style={{ margin: "0 0 24px 0", fontSize: "26px", fontWeight: "900", color: "#000000", textTransform: "uppercase" }}>
                ACCEDER
              </h2>

              <form onSubmit={manejarLogin}>
                <div style={{ marginBottom: "20px" }}>
                  <label style={labelStyle}>
                    Nombre de usuario o correo electrónico <span style={{ color: "#b91c1c" }}>*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Introduce tu usuario o correo electrónico"
                    value={identificadorLogin}
                    onChange={(e) => setIdentificadorLogin(e.target.value)}
                    style={inputStyle}
                  />
                </div>

                <div style={{ marginBottom: "22px" }}>
                  <label style={labelStyle}>
                    Contraseña <span style={{ color: "#b91c1c" }}>*</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={mostrarPassLogin ? "text" : "password"}
                      placeholder="Introduce tu contraseña"
                      value={passwordLogin}
                      onChange={(e) => setPasswordLogin(e.target.value)}
                      style={{ ...inputStyle, paddingRight: "42px" }}
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarPassLogin(!mostrarPassLogin)}
                      style={{
                        position: "absolute",
                        right: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "transparent",
                        border: "none",
                        cursor: "pointer",
                        fontSize: "15px",
                        color: "#18181b"
                      }}
                    >
                      👁
                    </button>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "18px", marginBottom: "18px" }}>
                  <button
                    type="submit"
                    disabled={cargando}
                    style={{
                      background: "#b91c1c",
                      color: "#ffffff",
                      border: "none",
                      padding: "12px 26px",
                      fontSize: "14px",
                      fontWeight: "700",
                      cursor: "pointer"
                    }}
                  >
                    Acceso
                  </button>

                  <label style={{ fontSize: "13px", fontWeight: "700", color: "#18181b", cursor: "pointer", display: "flex", alignItems: "center", gap: "6px" }}>
                    <input
                      type="checkbox"
                      checked={recordarme}
                      onChange={(e) => setRecordarme(e.target.checked)}
                    />
                    Recuérdame
                  </label>
                </div>

                <div>
                  <span
                    onClick={() =>
                      setMensajeAlerta({
                        tipo: "ok",
                        texto: "Para recuperar el acceso como Administrador usa: admin@erdc.com.ni / Contraseña: Admin123*"
                      })
                    }
                    style={{ color: "#b91c1c", fontSize: "13px", cursor: "pointer" }}
                  >
                    ¿Olvidaste la contraseña?
                  </span>
                </div>
              </form>
            </div>

            <div>
              <h2 style={{ margin: "0 0 24px 0", fontSize: "26px", fontWeight: "900", color: "#000000", textTransform: "uppercase" }}>
                REGISTRARSE
              </h2>

              <form onSubmit={manejarRegistro}>
                <div style={{ marginBottom: "16px" }}>
                  <label style={labelStyle}>
                    Dirección de correo electrónico <span style={{ color: "#b91c1c" }}>*</span>
                  </label>
                  <input
                    type="email"
                    placeholder="Introduce tu correo electrónico"
                    value={emailRegistro}
                    onChange={(e) => setEmailRegistro(e.target.value)}
                    style={inputStyle}
                  />
                </div>

                <p style={{ fontSize: "14px", color: "#27272a", lineHeight: "1.6", margin: "0 0 16px 0" }}>
                  Se enviará un enlace a tu dirección de correo electrónico para establecer una nueva contraseña.
                </p>

                <p style={{ fontSize: "13px", color: "#3f3f46", lineHeight: "1.6", margin: "0 0 22px 0" }}>
                  Tus datos personales se utilizarán para procesar tu pedido, mejorar tu experiencia en esta web, gestionar el acceso a tu cuenta y otros propósitos descritos en nuestra{" "}
                  <span style={{ color: "#b91c1c" }}>política de privacidad</span>.
                </p>

                <button
                  type="submit"
                  disabled={cargando}
                  style={{
                    background: "#b91c1c",
                    color: "#ffffff",
                    border: "none",
                    padding: "12px 26px",
                    fontSize: "14px",
                    fontWeight: "700",
                    cursor: "pointer"
                  }}
                >
                  Registrarse
                </button>
              </form>
            </div>
          </div>
        ) : pestanaCuenta === "cambiar_password" ? (
          /* CASO B: PANTALLA "INTRODUCE UNA NUEVA CONTRASEÑA" */
          <div style={{ maxWidth: "520px", margin: "0 auto" }}>
            <p style={{ fontSize: "16px", color: "#18181b", marginBottom: "24px" }}>
              Introduce una nueva contraseña.
            </p>

            <form onSubmit={manejarGuardarNuevaPassword}>
              <div style={{ marginBottom: "20px" }}>
                <label style={labelStyle}>
                  Nueva contraseña <span style={{ color: "#b91c1c" }}>*</span>
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type={mostrarPass1 ? "text" : "password"}
                    placeholder="Escribe tu nueva contraseña definitiva"
                    value={nuevaPassword}
                    onChange={(e) => setNuevaPassword(e.target.value)}
                    style={{ ...inputStyle, paddingRight: "42px" }}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPass1(!mostrarPass1)}
                    style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", cursor: "pointer", fontSize: "15px" }}
                  >
                    👁
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: "24px" }}>
                <label style={labelStyle}>
                  Vuelve a introducir tu nueva contraseña <span style={{ color: "#b91c1c" }}>*</span>
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type={mostrarPass2 ? "text" : "password"}
                    placeholder="Repite tu nueva contraseña"
                    value={confirmarNuevaPassword}
                    onChange={(e) => setConfirmarNuevaPassword(e.target.value)}
                    style={{ ...inputStyle, paddingRight: "42px" }}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPass2(!mostrarPass2)}
                    style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", cursor: "pointer", fontSize: "15px" }}
                  >
                    👁
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={cargando}
                style={{
                  background: "#b91c1c",
                  color: "#ffffff",
                  border: "none",
                  padding: "12px 26px",
                  fontSize: "15px",
                  fontWeight: "600",
                  cursor: "pointer"
                }}
              >
                Guardar
              </button>
            </form>
          </div>
        ) : (
          /* CASO C: PANEL MI CUENTA CON EL MENÚ LATERAL COMPLETO */
          <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: "48px", alignItems: "start" }}>
            <aside style={{ borderTop: "1px solid #f1f1f4" }}>
              {/* 1. ESCRITORIO */}
              <button
                type="button"
                onClick={onIrInicio}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "transparent",
                  border: "none",
                  borderBottom: "1px solid #f1f1f4",
                  padding: "16px 4px",
                  fontSize: "13px",
                  fontWeight: "900",
                  color: "#b91c1c",
                  cursor: "pointer",
                  textAlign: "left",
                  letterSpacing: "0.4px"
                }}
              >
                <span>ESCRITORIO</span>
              </button>

              {/* 2. PEDIDOS, 3. DESCARGAS, 4. MIS TARJETAS DE REGALO, 5. DIRECCIONES, 6. DETALLES */}
              {[
                { id: "pedidos", label: "PEDIDOS" },
                { id: "descargas", label: "DESCARGAS" },
                { id: "tarjetas", label: "MIS TARJETAS DE REGALO" },
                { id: "direcciones", label: "DIRECCIONES" },
                { id: "detalles", label: "DETALLES DE LA CUENTA" }
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPestanaCuenta(item.id);
                    setTipoDireccionEditando(null);
                    setMensajeAlerta(null);
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    background: "transparent",
                    border: "none",
                    borderBottom: "1px solid #f1f1f4",
                    padding: "16px 4px",
                    fontSize: "13px",
                    fontWeight: "900",
                    color: "#b91c1c",
                    cursor: "pointer",
                    textAlign: "left",
                    letterSpacing: "0.4px"
                  }}
                >
                  <span>{item.label}</span>
                  {pestanaCuenta === item.id && <span>&rsaquo;</span>}
                </button>
              ))}

              {/* 7. SALIR */}
              <button
                type="button"
                onClick={onCerrarSesion}
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  background: "transparent",
                  border: "none",
                  borderBottom: "1px solid #f1f1f4",
                  padding: "16px 4px",
                  fontSize: "13px",
                  fontWeight: "900",
                  color: "#b91c1c",
                  cursor: "pointer",
                  textAlign: "left",
                  letterSpacing: "0.4px"
                }}
              >
                <span>SALIR</span>
              </button>
            </aside>

            <div>
              {usuarioActual.usaPasswordTemporal && (
                <div
                  style={{
                    background: "#000000",
                    color: "#ffffff",
                    padding: "22px 26px",
                    marginBottom: "28px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "18px"
                  }}
                >
                  <div style={{ fontSize: "14px", lineHeight: "1.6" }}>
                    Tu cuenta está utilizando una contraseña temporal. Te hemos enviado por correo electrónico un enlace para cambiar tu contraseña.
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCorreoRecibidoModal({
                        nombreVisible: usuarioActual.nombreVisible,
                        email: usuarioActual.email,
                        passwordTemporal: usuarioActual.passwordTemporalGenerada || "Activa"
                      })
                    }
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#ffffff",
                      fontSize: "14px",
                      fontWeight: "700",
                      cursor: "pointer",
                      whiteSpace: "nowrap"
                    }}
                  >
                    Reenviar &gt;
                  </button>
                </div>
              )}

              {/* VISTA INICIAL DE BIENVENIDA */}
              {pestanaCuenta === "bienvenida" && (
                <div style={{ fontSize: "15px", color: "#27272a", lineHeight: "1.8" }}>
                  <p style={{ margin: "0 0 18px 0" }}>
                    Hola <strong>{usuarioActual.nombreVisible}</strong> (¿no eres{" "}
                    <strong>{usuarioActual.nombreVisible}</strong>?{" "}
                    <span onClick={onCerrarSesion} style={{ color: "#b91c1c", cursor: "pointer" }}>
                      Cerrar sesión
                    </span>
                    )
                  </p>

                  <p style={{ margin: "0 0 24px 0" }}>
                    Desde el escritorio de tu cuenta puedes ver tus{" "}
                    <span onClick={() => setPestanaCuenta("pedidos")} style={{ color: "#b91c1c", cursor: "pointer" }}>
                      pedidos recientes
                    </span>
                    , consultar{" "}
                    <span onClick={() => setPestanaCuenta("tarjetas")} style={{ color: "#b91c1c", cursor: "pointer" }}>
                      tus tarjetas de regalo
                    </span>
                    , gestionar tus{" "}
                    <span onClick={() => setPestanaCuenta("direcciones")} style={{ color: "#b91c1c", cursor: "pointer" }}>
                      direcciones de envío y facturación
                    </span>{" "}
                    y{" "}
                    <span onClick={() => setPestanaCuenta("detalles")} style={{ color: "#b91c1c", cursor: "pointer" }}>
                      editar tu contraseña y los detalles de tu cuenta
                    </span>
                    .
                  </p>

                  {String(usuarioActual.rol || "").toLowerCase() === "admin" && (
                    <div style={{ background: "#fafafa", border: "1px solid #e4e4e7", padding: "18px", borderRadius: "6px" }}>
                      <div style={{ fontWeight: "800", fontSize: "14px", marginBottom: "8px", color: "#18181b" }}>
                        Sesión con privilegios de Administrador activa
                      </div>
                      <button
                        type="button"
                        onClick={onIrPanelAdmin}
                        style={{ background: "#18181b", color: "#ffffff", border: "none", padding: "10px 20px", fontSize: "13px", fontWeight: "700", cursor: "pointer", borderRadius: "4px" }}
                      >
                        Ir al Panel Administrativo (E.R.D.C. ADMIN)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* SECCIÓN PEDIDOS */}
              {pestanaCuenta === "pedidos" && (
                <div>
                  {misPedidos.length === 0 ? (
                    <div
                      style={{
                        background: "#000000",
                        color: "#ffffff",
                        padding: "22px 28px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "16px"
                      }}
                    >
                      <span style={{ fontSize: "14px" }}>No se ha hecho ningún pedido todavía.</span>
                      <button
                        type="button"
                        onClick={onIrTienda || onIrInicio}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#ffffff",
                          fontSize: "14px",
                          fontWeight: "600",
                          cursor: "pointer",
                          whiteSpace: "nowrap"
                        }}
                      >
                        Explorar los productos &gt;
                      </button>
                    </div>
                  ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", border: "1px solid #e4e4e7" }}>
                      <thead>
                        <tr style={{ background: "#f8f8f8", textAlign: "left", borderBottom: "1px solid #e4e4e7" }}>
                          <th style={{ padding: "14px" }}>Pedido</th>
                          <th style={{ padding: "14px" }}>Fecha</th>
                          <th style={{ padding: "14px" }}>Estado</th>
                          <th style={{ padding: "14px" }}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {misPedidos.map((p) => (
                          <tr key={p.idPedido} style={{ borderBottom: "1px solid #f1f1f4" }}>
                            <td style={{ padding: "14px", fontWeight: "800", color: "#b91c1c" }}>
                              #{p.numeroCliente || p.idPedido}
                            </td>
                            <td style={{ padding: "14px" }}>{p.fecha}</td>
                            <td style={{ padding: "14px", fontWeight: "600" }}>{p.estado}</td>
                            <td style={{ padding: "14px", fontWeight: "800" }}>
                              C$ {Number(p.total).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* SECCIÓN DESCARGAS */}
              {pestanaCuenta === "descargas" && (
                <div>
                  {misDescargas.length === 0 ? (
                    <div
                      style={{
                        background: "#000000",
                        color: "#ffffff",
                        padding: "22px 28px",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "16px"
                      }}
                    >
                      <span style={{ fontSize: "14px" }}>Aún no hay descargas disponibles.</span>
                      <button
                        type="button"
                        onClick={onIrTienda || onIrInicio}
                        style={{
                          background: "transparent",
                          border: "none",
                          color: "#ffffff",
                          fontSize: "14px",
                          fontWeight: "600",
                          cursor: "pointer"
                        }}
                      >
                        Explorar los productos &gt;
                      </button>
                    </div>
                  ) : (
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", border: "1px solid #e4e4e7" }}>
                      <thead>
                        <tr style={{ background: "#f8f8f8", textAlign: "left", borderBottom: "1px solid #e4e4e7" }}>
                          <th style={{ padding: "14px" }}>Cotización</th>
                          <th style={{ padding: "14px" }}>Fecha</th>
                          <th style={{ padding: "14px" }}>Monto Cotizado</th>
                          <th style={{ padding: "14px" }}>Archivo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {misDescargas.map((d) => (
                          <tr key={d.idPedido} style={{ borderBottom: "1px solid #f1f1f4" }}>
                            <td style={{ padding: "14px", fontWeight: "800", color: "#b91c1c" }}>
                              #COT-{String(d.numeroCliente || 1).padStart(5, "0")}
                            </td>
                            <td style={{ padding: "14px" }}>{d.fecha}</td>
                            <td style={{ padding: "14px", fontWeight: "800" }}>
                              C$ {Number(d.total).toFixed(2)}
                            </td>
                            <td style={{ padding: "14px" }}>
                              <button
                                type="button"
                                onClick={() => window.open(`${apiUrl}/api/Pedido/${d.idPedido}/cotizacion-pdf`, "_blank")}
                                style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "8px 16px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                              >
                                Descargar PDF (#{d.numeroCliente || 1})
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* SECCIÓN MIS TARJETAS DE REGALO */}
              {pestanaCuenta === "tarjetas" && (
                <SeccionTarjetasUsuario
                  usuarioId={usuarioActual?.idUsuario}
                  apiUrl={apiUrl}
                />
              )}

              {/* SECCIÓN DIRECCIONES */}
              {pestanaCuenta === "direcciones" && (
                <div>
                  {!tipoDireccionEditando ? (
                    <div>
                      <p style={{ margin: "0 0 28px 0", fontSize: "15px", color: "#27272a" }}>
                        Las siguientes direcciones se utilizarán por defecto en la página de pago.
                      </p>

                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: "42px" }}>
                        <div>
                          <h2 style={{ margin: "0 0 18px 0", fontSize: "26px", fontWeight: "900", color: "#000000", textTransform: "uppercase" }}>
                            DIRECCIÓN DE FACTURACIÓN
                          </h2>
                          <div style={{ textAlign: "right", marginBottom: "8px" }}>
                            <span
                              onClick={() => abrirFormularioDireccion("facturacion")}
                              style={{ color: "#b91c1c", fontSize: "14px", cursor: "pointer" }}
                            >
                              {direccionesGuardadas?.facturacion
                                ? "Editar Dirección de facturación"
                                : "Añadir Dirección de facturación"}
                            </span>
                          </div>

                          {direccionesGuardadas?.facturacion ? (
                            <div style={{ fontStyle: "italic", fontSize: "14px", color: "#27272a", lineHeight: "1.7" }}>
                              <div>
                                {direccionesGuardadas.facturacion.nombre} {direccionesGuardadas.facturacion.apellidos}
                              </div>
                              {direccionesGuardadas.facturacion.nombreEmpresa && (
                                <div>{direccionesGuardadas.facturacion.nombreEmpresa}</div>
                              )}
                              {direccionesGuardadas.facturacion.cedulaRuc && (
                                <div>RUC / Cédula: {direccionesGuardadas.facturacion.cedulaRuc}</div>
                              )}
                              <div>{direccionesGuardadas.facturacion.direccionCalle}</div>
                              {direccionesGuardadas.facturacion.referencias && (
                                <div>{direccionesGuardadas.facturacion.referencias}</div>
                              )}
                              <div>
                                {direccionesGuardadas.facturacion.municipio}, {direccionesGuardadas.facturacion.departamento}
                              </div>
                              <div>Nicaragua</div>
                            </div>
                          ) : (
                            <div style={{ fontStyle: "italic", fontSize: "14px", color: "#27272a" }}>
                              Aún no has configurado este tipo de dirección.
                            </div>
                          )}
                        </div>

                        <div>
                          <h2 style={{ margin: "0 0 18px 0", fontSize: "26px", fontWeight: "900", color: "#000000", textTransform: "uppercase" }}>
                            DIRECCIÓN DE ENVÍO
                          </h2>
                          <div style={{ textAlign: "right", marginBottom: "8px" }}>
                            <span
                              onClick={() => abrirFormularioDireccion("envio")}
                              style={{ color: "#b91c1c", fontSize: "14px", cursor: "pointer" }}
                            >
                              {direccionesGuardadas?.envio
                                ? "Editar Dirección de envío"
                                : "Añadir Dirección de envío"}
                            </span>
                          </div>

                          {direccionesGuardadas?.envio ? (
                            <div style={{ fontStyle: "italic", fontSize: "14px", color: "#27272a", lineHeight: "1.7" }}>
                              <div>
                                {direccionesGuardadas.envio.nombre} {direccionesGuardadas.envio.apellidos}
                              </div>
                              <div>{direccionesGuardadas.envio.direccionCalle}</div>
                              {direccionesGuardadas.envio.referencias && (
                                <div>{direccionesGuardadas.envio.referencias}</div>
                              )}
                              <div>
                                {direccionesGuardadas.envio.municipio}, {direccionesGuardadas.envio.departamento}
                              </div>
                              <div>Nicaragua</div>
                              {direccionesGuardadas.envio.observaciones && (
                                <div>Obs.: {direccionesGuardadas.envio.observaciones}</div>
                              )}
                            </div>
                          ) : (
                            <div style={{ fontStyle: "italic", fontSize: "14px", color: "#27272a" }}>
                              Aún no has configurado este tipo de dirección.
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <h2 style={{ margin: "0 0 24px 0", fontSize: "26px", fontWeight: "900", color: "#000000", textTransform: "uppercase" }}>
                        {tipoDireccionEditando === "facturacion"
                          ? "DIRECCIÓN DE FACTURACIÓN"
                          : "DIRECCIÓN DE ENVÍO"}
                      </h2>

                      <form onSubmit={guardarDireccionEnSql}>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px", marginBottom: "18px" }}>
                          <div>
                            <label style={labelStyle}>
                              Nombre <span style={{ color: "#b91c1c" }}>*</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Ingresa tu nombre"
                              value={formDireccion.nombre}
                              onChange={(e) => setFormDireccion({ ...formDireccion, nombre: e.target.value })}
                              style={inputStyle}
                            />
                          </div>
                          <div>
                            <label style={labelStyle}>
                              Apellidos <span style={{ color: "#b91c1c" }}>*</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Ingresa tus apellidos"
                              value={formDireccion.apellidos}
                              onChange={(e) => setFormDireccion({ ...formDireccion, apellidos: e.target.value })}
                              style={inputStyle}
                            />
                          </div>
                        </div>

                        {tipoDireccionEditando === "facturacion" && (
                          <>
                            <div style={{ marginBottom: "18px" }}>
                              <label style={labelStyle}>
                                Ud. es... <span style={{ color: "#b91c1c" }}>*</span>
                              </label>
                              <div style={{ display: "flex", gap: "22px", marginTop: "8px", fontSize: "14px", fontWeight: "700" }}>
                                <label style={{ cursor: "pointer" }}>
                                  <input
                                    type="radio"
                                    name="tipo_cli_dir"
                                    checked={formDireccion.tipoCliente === "empresa"}
                                    onChange={() => setFormDireccion({ ...formDireccion, tipoCliente: "empresa" })}
                                    style={{ marginRight: "6px" }}
                                  />
                                  Empresa / Negocio
                                </label>
                                <label style={{ cursor: "pointer" }}>
                                  <input
                                    type="radio"
                                    name="tipo_cli_dir"
                                    checked={formDireccion.tipoCliente === "cliente_final"}
                                    onChange={() => setFormDireccion({ ...formDireccion, tipoCliente: "cliente_final" })}
                                    style={{ marginRight: "6px" }}
                                  />
                                  Cliente Final
                                </label>
                              </div>
                            </div>

                            <div style={{ marginBottom: "18px" }}>
                              <label style={labelStyle}>Número RUC / Cédula (opcional)</label>
                              <input
                                type="text"
                                placeholder="Introduzca el N° RUC o Cédula"
                                value={formDireccion.cedulaRuc}
                                onChange={(e) => setFormDireccion({ ...formDireccion, cedulaRuc: e.target.value })}
                                style={inputStyle}
                              />
                            </div>

                            <div style={{ marginBottom: "18px" }}>
                              <label style={labelStyle}>Nombre de la Empresa / Negocio (opcional)</label>
                              <input
                                type="text"
                                placeholder="Nombre comercial del bar, restaurante o empresa"
                                value={formDireccion.nombreEmpresa}
                                onChange={(e) => setFormDireccion({ ...formDireccion, nombreEmpresa: e.target.value })}
                                style={inputStyle}
                              />
                            </div>
                          </>
                        )}

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>
                            Dirección de la calle <span style={{ color: "#b91c1c" }}>*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Nombre de la calle, barrio o residencial y número de la casa"
                            value={formDireccion.direccionCalle}
                            onChange={(e) => setFormDireccion({ ...formDireccion, direccionCalle: e.target.value })}
                            style={{ ...inputStyle, marginBottom: "12px" }}
                          />
                          <input
                            type="text"
                            placeholder="Referencias de ubicación, módulo, apartamento, etc. (opcional)"
                            value={formDireccion.referencias}
                            onChange={(e) => setFormDireccion({ ...formDireccion, referencias: e.target.value })}
                            style={inputStyle}
                          />
                        </div>

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>Código postal (opcional)</label>
                          <input
                            type="text"
                            placeholder="Ej: 11001"
                            value={formDireccion.codigoPostal}
                            onChange={(e) => setFormDireccion({ ...formDireccion, codigoPostal: e.target.value })}
                            style={inputStyle}
                          />
                        </div>

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>
                            Municipio / Ciudad <span style={{ color: "#b91c1c" }}>*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="Ej: Managua, León, Granada, Masaya..."
                            value={formDireccion.municipio}
                            onChange={(e) => setFormDireccion({ ...formDireccion, municipio: e.target.value })}
                            style={inputStyle}
                          />
                        </div>

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>
                            Departamento <span style={{ color: "#b91c1c" }}>*</span>
                          </label>
                          <select
                            value={formDireccion.departamento}
                            onChange={(e) => setFormDireccion({ ...formDireccion, departamento: e.target.value })}
                            style={inputStyle}
                          >
                            <option value="">Elige una opción...</option>
                            {DEPARTAMENTOS_NICARAGUA.map((dep) => (
                              <option key={dep} value={dep}>
                                {dep}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>
                            País / Región <span style={{ color: "#b91c1c" }}>*</span>
                          </label>
                          <div style={{ fontSize: "14px", fontWeight: "800", color: "#000000" }}>Nicaragua</div>
                        </div>

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>
                            Teléfono <span style={{ color: "#b91c1c" }}>*</span>
                          </label>
                          <input
                            type="tel"
                            placeholder="Ej: +505 8888-1234"
                            value={formDireccion.telefono}
                            onChange={(e) => setFormDireccion({ ...formDireccion, telefono: e.target.value })}
                            style={inputStyle}
                          />
                        </div>

                        <div style={{ marginBottom: "18px" }}>
                          <label style={labelStyle}>
                            {tipoDireccionEditando === "facturacion"
                              ? "Dirección de correo electrónico"
                              : "Correo electrónico"}{" "}
                            <span style={{ color: "#b91c1c" }}>*</span>
                          </label>
                          <input
                            type="email"
                            placeholder="Introduce tu correo electrónico"
                            value={formDireccion.email}
                            onChange={(e) => setFormDireccion({ ...formDireccion, email: e.target.value })}
                            style={inputStyle}
                          />
                        </div>

                        {tipoDireccionEditando === "envio" && (
                          <div style={{ marginBottom: "22px" }}>
                            <label style={labelStyle}>
                              Observaciones <span style={{ color: "#b91c1c" }}>*</span>
                            </label>
                            <input
                              type="text"
                              placeholder="Observaciones para la entrega del pedido"
                              value={formDireccion.observaciones}
                              onChange={(e) => setFormDireccion({ ...formDireccion, observaciones: e.target.value })}
                              style={inputStyle}
                            />
                          </div>
                        )}

                        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                          <button
                            type="submit"
                            disabled={cargando}
                            style={{
                              background: "#b91c1c",
                              color: "#ffffff",
                              border: "none",
                              padding: "13px 26px",
                              fontSize: "14px",
                              fontWeight: "700",
                              cursor: "pointer"
                            }}
                          >
                            Guardar dirección
                          </button>

                          <button
                            type="button"
                            onClick={() => setTipoDireccionEditando(null)}
                            style={{
                              background: "#e4e4e7",
                              color: "#18181b",
                              border: "none",
                              padding: "13px 20px",
                              fontSize: "14px",
                              fontWeight: "700",
                              cursor: "pointer"
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}

              {/* SECCIÓN DETALLES DE LA CUENTA */}
              {pestanaCuenta === "detalles" && (
                <form onSubmit={guardarDetallesCuenta}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "22px", marginBottom: "20px" }}>
                    <div>
                      <label style={labelStyle}>
                        Nombre <span style={{ color: "#b91c1c" }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Ingresa tu nombre"
                        value={detallesNombre}
                        onChange={(e) => setDetallesNombre(e.target.value)}
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label style={labelStyle}>
                        Apellidos <span style={{ color: "#b91c1c" }}>*</span>
                      </label>
                      <input
                        type="text"
                        placeholder="Ingresa tus apellidos"
                        value={detallesApellidos}
                        onChange={(e) => setDetallesApellidos(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div style={{ marginBottom: "20px" }}>
                    <label style={labelStyle}>
                      Nombre visible <span style={{ color: "#b91c1c" }}>*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Nombre visible en tu cuenta"
                      value={detallesNombreVisible}
                      onChange={(e) => setDetallesNombreVisible(e.target.value)}
                      style={inputStyle}
                    />
                    <div style={{ fontStyle: "italic", fontSize: "13px", color: "#27272a", marginTop: "6px" }}>
                      Así será como se mostrará tu nombre en la sección de tu cuenta
                    </div>
                  </div>

                  <div style={{ marginBottom: "22px" }}>
                    <label style={labelStyle}>
                      Dirección de correo electrónico <span style={{ color: "#b91c1c" }}>*</span>
                    </label>
                    <input
                      type="email"
                      placeholder="Tu correo electrónico"
                      value={detallesEmail}
                      onChange={(e) => setDetallesEmail(e.target.value)}
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ fontSize: "14px", color: "#18181b", marginBottom: "18px" }}>
                    Cambio de contraseña
                  </div>

                  <div style={{ marginBottom: "20px" }}>
                    <label style={labelStyle}>
                      Contraseña actual (déjalo en blanco para no cambiarla)
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type={verPassActual ? "text" : "password"}
                        value={passActualDetalles}
                        onChange={(e) => setPassActualDetalles(e.target.value)}
                        style={{ ...inputStyle, paddingRight: "42px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setVerPassActual(!verPassActual)}
                        style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", cursor: "pointer", fontSize: "15px" }}
                      >
                        👁
                      </button>
                    </div>
                  </div>

                  <div style={{ marginBottom: "20px" }}>
                    <label style={labelStyle}>
                      Nueva contraseña (déjalo en blanco para no cambiarla)
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type={verPassNueva ? "text" : "password"}
                        value={passNuevaDetalles}
                        onChange={(e) => setPassNuevaDetalles(e.target.value)}
                        style={{ ...inputStyle, paddingRight: "42px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setVerPassNueva(!verPassNueva)}
                        style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", cursor: "pointer", fontSize: "15px" }}
                      >
                        👁
                      </button>
                    </div>
                  </div>

                  <div style={{ marginBottom: "24px" }}>
                    <label style={labelStyle}>
                      Confirmar nueva contraseña (déjalo en blanco para no cambiarla)
                    </label>
                    <div style={{ position: "relative" }}>
                      <input
                        type={verPassConfirmar ? "text" : "password"}
                        value={passConfirmarDetalles}
                        onChange={(e) => setPassConfirmarDetalles(e.target.value)}
                        style={{ ...inputStyle, paddingRight: "42px" }}
                      />
                      <button
                        type="button"
                        onClick={() => setVerPassConfirmar(!verPassConfirmar)}
                        style={{ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", cursor: "pointer", fontSize: "15px" }}
                      >
                        👁
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={cargando}
                    style={{
                      background: "#b91c1c",
                      color: "#ffffff",
                      border: "none",
                      padding: "13px 26px",
                      fontSize: "14px",
                      fontWeight: "600",
                      cursor: "pointer"
                    }}
                  >
                    Guardar cambios
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}