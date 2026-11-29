import React, { useState, useEffect } from "react";

export default function GestorMensajesAdmin({ apiUrl = "https://localhost:7064" }) {
  const [mensajes, setMensajes] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");
  const [aviso, setAviso] = useState(null);
  const [procesandoId, setProcesandoId] = useState(null);

  useEffect(() => {
    cargarMensajes();
  }, []);

  const mostrarAviso = (texto, tipo = "ok") => {
    setAviso({ texto, tipo });
    setTimeout(() => setAviso(null), 4500);
  };

  const cargarMensajes = async () => {
    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/mensajesadmin`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        setMensajes(Array.isArray(data) ? data : []);
      }
    } catch {
      setMensajes([]);
    } finally {
      setCargando(false);
    }
  };

  const cambiarEstado = async (msg, nuevoEstado) => {
    setProcesandoId(msg.idMensaje);
    try {
      const resp = await fetch(`${apiUrl}/api/mensajesadmin/${msg.idMensaje}/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "No se pudo actualizar el estado.");

      await cargarMensajes();
      mostrarAviso(data.mensaje || "Estado actualizado.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesandoId(null);
    }
  };

  const formatearFecha = (fechaIso) => {
    if (!fechaIso) return "—";
    return new Date(fechaIso).toLocaleString("es-NI", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  const contarEstado = (est) =>
    est === "Todos"
      ? mensajes.length
      : mensajes.filter((m) => m.estado === est).length;

  const mensajesFiltrados = mensajes.filter((m) => {
    const coincideEstado = filtroEstado === "Todos" || m.estado === filtroEstado;
    const q = busqueda.trim().toLowerCase();
    const coincideTexto =
      !q ||
      String(m.nombre || "").toLowerCase().includes(q) ||
      String(m.correo || "").toLowerCase().includes(q) ||
      String(m.telefono || "").toLowerCase().includes(q) ||
      String(m.mensaje || "").toLowerCase().includes(q);
    return coincideEstado && coincideTexto;
  });

  return (
    <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
      {/* CABECERA */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px", marginBottom: "18px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "800", color: "#18181b" }}>
            7. Bandeja de Mensajes y Reclamos ({mensajesFiltrados.length})
          </h2>
          <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#52525b" }}>
            Consultas y reclamos enviados desde la página de Contacto, respaldados en SQL Server.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder="Buscar por nombre, correo, teléfono o texto..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ width: "290px", padding: "9px 12px", border: "1px solid #d4d4d8", borderRadius: "6px", fontSize: "13px" }}
          />
          <button
            type="button"
            onClick={cargarMensajes}
            style={{ background: "#18181b", color: "#ffffff", border: "none", padding: "9px 14px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
          >
            Actualizar
          </button>
        </div>
      </div>

      {aviso && (
        <div
          style={{
            padding: "12px 16px",
            borderRadius: "6px",
            marginBottom: "16px",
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

      {/* FILTROS RÁPIDOS */}
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
        {["Todos", "Nuevo / Pendiente", "Atendido"].map((est) => {
          const activo = filtroEstado === est;
          return (
            <button
              key={est}
              type="button"
              onClick={() => setFiltroEstado(est)}
              style={{
                padding: "7px 14px",
                borderRadius: "20px",
                border: activo ? "1px solid #b91c1c" : "1px solid #d4d4d8",
                background: activo ? "#b91c1c" : "#fafafa",
                color: activo ? "#ffffff" : "#27272a",
                fontSize: "12px",
                fontWeight: "700",
                cursor: "pointer"
              }}
            >
              {est} ({contarEstado(est)})
            </button>
          );
        })}
      </div>

      {/* TABLA DE MENSAJES */}
      {cargando ? (
        <p style={{ color: "#52525b" }}>Cargando mensajes desde SQL Server...</p>
      ) : mensajesFiltrados.length === 0 ? (
        <div style={{ padding: "36px", textAlign: "center", background: "#fafafa", borderRadius: "8px", border: "1px solid #e4e4e7", color: "#52525b" }}>
          No hay mensajes o reclamos registrados en esta vista.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ background: "#18181b", color: "#ffffff", textAlign: "left" }}>
                <th style={{ padding: "12px", width: "135px" }}>Fecha</th>
                <th style={{ padding: "12px", width: "170px" }}>Cliente</th>
                <th style={{ padding: "12px", width: "200px" }}>Correo / Teléfono</th>
                <th style={{ padding: "12px" }}>Mensaje completo</th>
                <th style={{ padding: "12px", width: "145px" }}>Estado</th>
                <th style={{ padding: "12px", width: "165px" }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {mensajesFiltrados.map((m) => {
                const atendido = m.estado === "Atendido";
                return (
                  <tr
                    key={m.idMensaje}
                    style={{
                      borderBottom: "1px solid #e4e4e7",
                      background: atendido ? "#fafafa" : "#ffffff",
                      verticalAlign: "top"
                    }}
                  >
                    <td style={{ padding: "12px", color: "#52525b", whiteSpace: "nowrap" }}>
                      {formatearFecha(m.fecha)}
                    </td>
                    <td style={{ padding: "12px", fontWeight: "700", color: "#18181b" }}>
                      {m.nombre || "Sin nombre"}
                    </td>
                    <td style={{ padding: "12px", lineHeight: 1.6 }}>
                      <div style={{ fontWeight: "600", color: "#18181b" }}>{m.correo || "—"}</div>
                      <div style={{ fontSize: "12px", color: "#52525b" }}>{m.telefono || "Sin teléfono"}</div>
                    </td>
                    <td style={{ padding: "12px", color: "#27272a", lineHeight: 1.6, whiteSpace: "pre-wrap", minWidth: "260px" }}>
                      {m.mensaje}
                    </td>
                    <td style={{ padding: "12px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          padding: "4px 10px",
                          borderRadius: "12px",
                          fontSize: "11px",
                          fontWeight: "800",
                          whiteSpace: "nowrap",
                          background: atendido ? "#dcfce7" : "#fef3c7",
                          color: atendido ? "#166534" : "#92400e",
                          border: `1px solid ${atendido ? "#86efac" : "#fcd34d"}`
                        }}
                      >
                        {m.estado}
                      </span>
                    </td>
                    <td style={{ padding: "12px" }}>
                      {!atendido ? (
                        <button
                          type="button"
                          disabled={procesandoId === m.idMensaje}
                          onClick={() => cambiarEstado(m, "Atendido")}
                          style={{
                            background: "#166534",
                            color: "#ffffff",
                            border: "none",
                            padding: "8px 12px",
                            borderRadius: "5px",
                            fontSize: "12px",
                            fontWeight: "700",
                            cursor: "pointer",
                            whiteSpace: "nowrap"
                          }}
                        >
                          {procesandoId === m.idMensaje ? "Guardando..." : "Marcar como Atendido"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={procesandoId === m.idMensaje}
                          onClick={() => cambiarEstado(m, "Nuevo / Pendiente")}
                          style={{
                            background: "#e4e4e7",
                            color: "#27272a",
                            border: "none",
                            padding: "7px 12px",
                            borderRadius: "5px",
                            fontSize: "12px",
                            fontWeight: "700",
                            cursor: "pointer",
                            whiteSpace: "nowrap"
                          }}
                        >
                          Marcar Pendiente
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}