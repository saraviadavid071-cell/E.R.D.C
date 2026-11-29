import React, { useState, useEffect } from "react";

const AVISO_CANDADO =
  "No se puede desactivar ni cambiar el rol del único Administrador del sistema.";

export default function GestorUsuariosAdmin({ apiUrl = "https://localhost:7064" }) {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [aviso, setAviso] = useState(null);

  const [nombreCompleto, setNombreCompleto] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rol, setRol] = useState("bodega");

  const [editando, setEditando] = useState(null);

  useEffect(() => {
    cargarPersonal();
  }, []);

  const mostrarAviso = (texto, tipo = "ok") => {
    setAviso({ texto, tipo });
    setTimeout(() => setAviso(null), 5500);
  };

  const cargarPersonal = async () => {
    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/usuariosadmin`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        setUsuarios(Array.isArray(data) ? data : []);
      }
    } catch {
      setUsuarios([]);
    } finally {
      setCargando(false);
    }
  };

  const crearEmpleado = async (e) => {
    e.preventDefault();
    if (!nombreCompleto.trim() || !email.trim() || !password.trim()) {
      mostrarAviso("Completa Nombre completo, Correo electrónico y Contraseña inicial.", "error");
      return;
    }

    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/usuariosadmin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreCompleto: nombreCompleto.trim(),
          email: email.trim(),
          password: password.trim(),
          rol
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "No se pudo crear la cuenta.");

      setNombreCompleto("");
      setEmail("");
      setPassword("");
      setRol("bodega");
      await cargarPersonal();
      mostrarAviso(data.mensaje || "Usuario interno creado correctamente.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  const guardarEdicion = async (e) => {
    e.preventDefault();
    if (!editando) return;
    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/usuariosadmin/${editando.idUsuario}/editar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreCompleto: editando.nombreCompleto,
          email: editando.email,
          rol: editando.esUnicoAdminActivo ? "admin" : editando.rol,
          nuevaPassword: editando.nuevaPassword || null
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al actualizar el empleado.");

      setEditando(null);
      await cargarPersonal();
      mostrarAviso(data.mensaje || "Cuenta actualizada correctamente.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  const alternarEstado = async (u) => {
    if (u.esUnicoAdminActivo && u.activo) {
      mostrarAviso(AVISO_CANDADO, "error");
      return;
    }
    try {
      const resp = await fetch(`${apiUrl}/api/usuariosadmin/${u.idUsuario}/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo: !u.activo })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "No se pudo cambiar el estado.");

      await cargarPersonal();
      mostrarAviso(data.mensaje);
    } catch (err) {
      mostrarAviso(err.message, "error");
    }
  };

  const estiloBadgeRol = (r) => {
    if (r === "admin") return { bg: "#fee2e2", color: "#991b1b" };
    if (r === "ventas") return { bg: "#ede9fe", color: "#5b21b6" };
    return { bg: "#dbeafe", color: "#1e40af" };
  };

  const labelStyle = { display: "block", fontSize: "12px", fontWeight: "700", color: "#27272a", marginBottom: "6px" };
  const inputStyle = { width: "100%", padding: "10px 12px", border: "1px solid #d4d4d8", borderRadius: "6px", fontSize: "13px", background: "#ffffff" };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* MODAL DE EDICIÓN */}
      {editando && (
        <div
          onClick={() => setEditando(null)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 3500, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "#ffffff", borderRadius: "10px", padding: "24px", width: "100%", maxWidth: "520px", boxShadow: "0 20px 40px rgba(0,0,0,0.3)" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "12px", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "800" }}>Editar Usuario Interno</h3>
              <button type="button" onClick={() => setEditando(null)} style={{ background: "transparent", border: "none", fontSize: "20px", cursor: "pointer", color: "#b91c1c" }}>✕</button>
            </div>

            <form onSubmit={guardarEdicion} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={labelStyle}>Nombre completo *</label>
                <input
                  type="text"
                  value={editando.nombreCompleto}
                  onChange={(e) => setEditando({ ...editando, nombreCompleto: e.target.value })}
                  style={inputStyle}
                  required
                />
              </div>
              <div>
                <label style={labelStyle}>Correo electrónico *</label>
                <input
                  type="email"
                  value={editando.email}
                  onChange={(e) => setEditando({ ...editando, email: e.target.value })}
                  style={inputStyle}
                  required
                />
              </div>
              <div>
                <label style={labelStyle}>Rol *</label>
                <select
                  value={editando.rol}
                  onChange={(e) => setEditando({ ...editando, rol: e.target.value })}
                  style={{ ...inputStyle, background: editando.esUnicoAdminActivo ? "#f4f4f5" : "#ffffff" }}
                  disabled={editando.esUnicoAdminActivo}
                >
                  <option value="admin">Administrador (Acceso total)</option>
                  <option value="bodega">Bodega (Inventario y empaque)</option>
                  <option value="ventas">Ventas (Pedidos y atención al cliente)</option>
                </select>
                {editando.esUnicoAdminActivo && (
                  <div style={{ marginTop: "6px", fontSize: "12px", color: "#991b1b", fontWeight: "700" }}>
                    {AVISO_CANDADO}
                  </div>
                )}
              </div>
              <div>
                <label style={labelStyle}>Nueva contraseña (déjalo vacío para no cambiarla)</label>
                <input
                  type="password"
                  placeholder="Nueva clave encriptada en SQL Server"
                  value={editando.nuevaPassword || ""}
                  onChange={(e) => setEditando({ ...editando, nuevaPassword: e.target.value })}
                  style={inputStyle}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <button type="button" onClick={() => setEditando(null)} style={{ background: "#e4e4e7", border: "none", padding: "10px 18px", borderRadius: "6px", fontWeight: "700", cursor: "pointer" }}>
                  Cancelar
                </button>
                <button type="submit" disabled={procesando} style={{ background: "#b91c1c", color: "#fff", border: "none", padding: "10px 20px", borderRadius: "6px", fontWeight: "800", cursor: "pointer" }}>
                  {procesando ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* FORMULARIO DE REGISTRO */}
      <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
        <h2 style={{ margin: "0 0 6px 0", fontSize: "20px", fontWeight: "800", color: "#18181b" }}>
          6. Usuarios y Roles (Equipo Interno)
        </h2>
        <p style={{ margin: "0 0 18px 0", fontSize: "13px", color: "#52525b" }}>
          Registra personal interno con contraseña encriptada en SQL Server y permisos separados por área.
        </p>

        {aviso && (
          <div
            style={{
              padding: "12px 16px",
              borderRadius: "6px",
              marginBottom: "18px",
              fontSize: "13px",
              fontWeight: "700",
              background: aviso.tipo === "ok" ? "#ecfdf5" : "#fef2f2",
              color: aviso.tipo === "ok" ? "#065f46" : "#991b1b",
              border: `1px solid ${aviso.tipo === "ok" ? "#a7f3d0" : "#fecaca"}`
            }}
          >
            {aviso.texto}
          </div>
        )}

        <form onSubmit={crearEmpleado}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px", marginBottom: "16px" }}>
            <div>
              <label style={labelStyle}>Nombre completo *</label>
              <input
                type="text"
                placeholder="Ej. Carlos Mendoza"
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Correo electrónico *</label>
              <input
                type="email"
                placeholder="Ej. bodega@erdc.com.ni"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Contraseña inicial *</label>
              <input
                type="password"
                placeholder="Se guarda encriptada (Hash)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={inputStyle}
                required
              />
            </div>

            <div>
              <label style={labelStyle}>Rol asignado *</label>
              <select value={rol} onChange={(e) => setRol(e.target.value)} style={inputStyle}>
                <option value="bodega">Bodega (Inventario y empaque)</option>
                <option value="ventas">Ventas (Pedidos y atención al cliente)</option>
                <option value="admin">Administrador (Acceso total)</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={procesando}
            style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "11px 22px", borderRadius: "6px", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}
          >
            {procesando ? "Registrando..." : "Crear Cuenta de Personal"}
          </button>
        </form>
      </div>

      {/* TABLA DE CONTROL */}
      <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
        <h3 style={{ margin: "0 0 14px 0", fontSize: "17px", fontWeight: "800", color: "#18181b" }}>
          Personal Interno Registrado ({usuarios.length})
        </h3>

        {cargando ? (
          <p style={{ color: "#52525b" }}>Cargando usuarios...</p>
        ) : usuarios.length === 0 ? (
          <p style={{ color: "#71717a" }}>No hay cuentas internas registradas todavía.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#18181b", color: "#ffffff", textAlign: "left" }}>
                  <th style={{ padding: "12px" }}>Nombre</th>
                  <th style={{ padding: "12px" }}>Correo</th>
                  <th style={{ padding: "12px" }}>Rol</th>
                  <th style={{ padding: "12px" }}>Estado</th>
                  <th style={{ padding: "12px" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.map((u) => {
                  const badge = estiloBadgeRol(u.rol);
                  return (
                    <tr
                      key={u.idUsuario}
                      style={{ borderBottom: "1px solid #e4e4e7", background: u.activo ? "#ffffff" : "#f4f4f5" }}
                    >
                      <td style={{ padding: "12px", fontWeight: "700" }}>{u.nombreCompleto}</td>
                      <td style={{ padding: "12px", color: "#52525b" }}>{u.email}</td>
                      <td style={{ padding: "12px" }}>
                        <span style={{ padding: "4px 10px", borderRadius: "12px", fontSize: "11px", fontWeight: "800", background: badge.bg, color: badge.color }}>
                          {u.rolTexto}
                        </span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <span style={{ padding: "4px 10px", borderRadius: "4px", fontSize: "11px", fontWeight: "800", background: u.activo ? "#dcfce7" : "#e4e4e7", color: u.activo ? "#166534" : "#52525b" }}>
                          {u.activo ? "Activo" : "Deshabilitado"}
                        </span>
                      </td>
                      <td style={{ padding: "12px", display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={() => setEditando({ ...u, nuevaPassword: "" })}
                          style={{ background: "#18181b", color: "#ffffff", border: "none", padding: "6px 12px", borderRadius: "5px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          disabled={u.esUnicoAdminActivo && u.activo}
                          title={u.esUnicoAdminActivo ? AVISO_CANDADO : ""}
                          onClick={() => alternarEstado(u)}
                          style={{
                            background: u.esUnicoAdminActivo ? "#e4e4e7" : u.activo ? "#fee2e2" : "#dcfce7",
                            color: u.esUnicoAdminActivo ? "#71717a" : u.activo ? "#991b1b" : "#166534",
                            border: "none",
                            padding: "6px 12px",
                            borderRadius: "5px",
                            fontSize: "12px",
                            fontWeight: "700",
                            cursor: u.esUnicoAdminActivo ? "not-allowed" : "pointer"
                          }}
                        >
                          {u.esUnicoAdminActivo
                            ? "Protegido (Único Admin)"
                            : u.activo
                            ? "Deshabilitar"
                            : "Habilitar"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}