import React, { useState, useEffect } from "react";

const ESTADOS_ADMIN = [
  "Pendiente de verificación",
  "Pagado",
  "En preparación",
  "Enviado",
  "Entregado",
  "Cancelado"
];

const ESTADOS_VISIBLES_BODEGA = ["Pagado", "En preparación", "Enviado"];
const ESTADOS_CAMBIO_BODEGA = ["En preparación", "Enviado"];
const ESTADOS_CAMBIO_VENTAS = ["Pagado", "Entregado"];

const ESTILO_BADGE = {
  "Pendiente de verificación": { bg: "#fef3c7", color: "#92400e", border: "#fcd34d" },
  Pagado: { bg: "#dcfce7", color: "#166534", border: "#86efac" },
  "En preparación": { bg: "#dbeafe", color: "#1e40af", border: "#93c5fd" },
  Enviado: { bg: "#ede9fe", color: "#5b21b6", border: "#c4b5fd" },
  Entregado: { bg: "#d1fae5", color: "#065f46", border: "#6ee7b7" },
  Cancelado: { bg: "#fee2e2", color: "#991b1b", border: "#fca5a5" }
};

export default function GestorPedidosAdmin({
  apiUrl = "https://localhost:7064",
  rolPanel = "admin",
  onStockActualizado
}) {
  const esBodega = rolPanel === "bodega";
  const esVentas = rolPanel === "ventas";

  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState("Todos");
  const [busqueda, setBusqueda] = useState("");

  const [detalleAbierto, setDetalleAbierto] = useState(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [estadoSeleccionado, setEstadoSeleccionado] = useState("");
  const [guardandoEstado, setGuardandoEstado] = useState(false);
  const [aviso, setAviso] = useState(null);

  const estadosFiltroDisponibles = esBodega ? ESTADOS_VISIBLES_BODEGA : ESTADOS_ADMIN;
  const estadosCambioPermitidos = esBodega
    ? ESTADOS_CAMBIO_BODEGA
    : esVentas
    ? ESTADOS_CAMBIO_VENTAS
    : ESTADOS_ADMIN;

  useEffect(() => {
    cargarPedidos();
  }, [rolPanel]);

  const mostrarAviso = (texto, tipo = "ok") => {
    setAviso({ texto, tipo });
    setTimeout(() => setAviso(null), 5000);
  };

  const cargarPedidos = async () => {
    setCargando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/pedidosadmin`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        const todos = Array.isArray(data) ? data : [];
        const filtrados = esBodega
          ? todos.filter((p) =>
              ESTADOS_VISIBLES_BODEGA.some(
                (e) => e.toLowerCase() === String(p.estado || "").toLowerCase()
              )
            )
          : todos;
        setPedidos(filtrados);
      }
    } catch {
      setPedidos([]);
    } finally {
      setCargando(false);
    }
  };

  const abrirDetalle = async (idPedido) => {
    setCargandoDetalle(true);
    setDetalleAbierto(null);
    try {
      const resp = await fetch(`${apiUrl}/api/pedidosadmin/${idPedido}`, { cache: "no-store" });
      if (resp.ok) {
        const data = await resp.json();
        setDetalleAbierto(data);
        if (esBodega) {
          setEstadoSeleccionado(data.estado === "En preparación" ? "Enviado" : "En preparación");
        } else if (esVentas) {
          setEstadoSeleccionado(data.estado === "Pagado" || data.estado === "Enviado" ? "Entregado" : "Pagado");
        } else {
          setEstadoSeleccionado(data.estado || "Pendiente de verificación");
        }
      } else {
        mostrarAviso("No se pudo cargar el detalle del pedido.", "error");
      }
    } catch {
      mostrarAviso("Error de conexión al consultar el pedido.", "error");
    } finally {
      setCargandoDetalle(false);
    }
  };

  const actualizarEstado = async (nuevoEstado) => {
    if (!detalleAbierto) return;

    if (
      !esBodega &&
      !esVentas &&
      nuevoEstado === "Cancelado" &&
      detalleAbierto.estado !== "Cancelado" &&
      !window.confirm(
        `¿Seguro que deseas cancelar el pedido #${detalleAbierto.numeroPedido}? Se devolverán las unidades al stock en SQL Server.`
      )
    ) {
      return;
    }

    setGuardandoEstado(true);
    try {
      const resp = await fetch(`${apiUrl}/api/pedidosadmin/${detalleAbierto.idPedido}/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoEstado })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "No se pudo actualizar el estado.");

      setDetalleAbierto((prev) => ({ ...prev, estado: nuevoEstado }));
      setEstadoSeleccionado(nuevoEstado);
      await cargarPedidos();

      if (nuevoEstado === "Cancelado" && onStockActualizado) {
        await onStockActualizado();
      }
      mostrarAviso(data.mensaje || "Estado actualizado correctamente.", "ok");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setGuardandoEstado(false);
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

  const contarPorEstado = (est) =>
    est === "Todos"
      ? pedidos.length
      : pedidos.filter((p) => (p.estado || "").toLowerCase() === est.toLowerCase()).length;

  const pedidosFiltrados = pedidos.filter((p) => {
    const coincideEstado =
      filtroEstado === "Todos" ||
      (p.estado || "").toLowerCase() === filtroEstado.toLowerCase();
    const q = busqueda.trim().toLowerCase();
    const coincideBusqueda =
      !q ||
      String(p.numeroPedido || "").toLowerCase().includes(q) ||
      String(p.idPedido || "").includes(q) ||
      String(p.cliente || "").toLowerCase().includes(q) ||
      (!esBodega && String(p.numeroComprobante || "").toLowerCase().includes(q));
    return coincideEstado && coincideBusqueda;
  });

  const renderBadge = (estado) => {
    const st = ESTILO_BADGE[estado] || { bg: "#f4f4f5", color: "#27272a", border: "#d4d4d8" };
    return (
      <span
        style={{
          display: "inline-block",
          padding: "4px 10px",
          borderRadius: "12px",
          fontSize: "12px",
          fontWeight: "700",
          background: st.bg,
          color: st.color,
          border: `1px solid ${st.border}`,
          whiteSpace: "nowrap"
        }}
      >
        {estado || "Sin estado"}
      </span>
    );
  };

  return (
    <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px", marginBottom: "18px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "20px", fontWeight: "800", color: "#18181b" }}>
            {esBodega
              ? `Pedidos para Empaque y Envío (${pedidosFiltrados.length})`
              : esVentas
              ? `Pedidos, Comprobantes y Atención al Cliente (${pedidosFiltrados.length})`
              : `Gestión de Pedidos y Validación de Pagos (${pedidosFiltrados.length})`}
          </h2>
          <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#52525b" }}>
            {esBodega
              ? "Revisa los pedidos pagados, prepara los artículos y marca como Enviado."
              : esVentas
              ? "Verifica comprobantes de transferencia, contacta clientes y marca pedidos como Pagado o Entregado."
              : "Verifica transferencias bancarias, actualiza estados y sincroniza automáticamente con Mi Cuenta."}
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <input
            type="text"
            placeholder={esBodega ? "Buscar por N° de pedido o cliente..." : "Buscar por N° pedido, cliente o comprobante..."}
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            style={{ width: "290px", padding: "9px 12px", border: "1px solid #d4d4d8", borderRadius: "6px", fontSize: "13px" }}
          />
          <button
            type="button"
            onClick={cargarPedidos}
            style={{ background: "#18181b", color: "#fff", border: "none", padding: "9px 14px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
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

      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "20px" }}>
        {["Todos", ...estadosFiltroDisponibles].map((est) => {
          const activo = filtroEstado === est;
          return (
            <button
              key={est}
              type="button"
              onClick={() => setFiltroEstado(est)}
              style={{
                padding: "7px 12px",
                borderRadius: "20px",
                border: activo ? "1px solid #b91c1c" : "1px solid #d4d4d8",
                background: activo ? "#b91c1c" : "#fafafa",
                color: activo ? "#ffffff" : "#27272a",
                fontSize: "12px",
                fontWeight: "700",
                cursor: "pointer"
              }}
            >
              {est} ({contarPorEstado(est)})
            </button>
          );
        })}
      </div>

      {cargando ? (
        <p style={{ color: "#52525b" }}>Cargando pedidos desde SQL Server...</p>
      ) : pedidosFiltrados.length === 0 ? (
        <div style={{ padding: "36px", textAlign: "center", background: "#fafafa", borderRadius: "8px", border: "1px solid #e4e4e7", color: "#52525b" }}>
          No hay pedidos en este estado actualmente.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ background: "#18181b", color: "#ffffff", textAlign: "left" }}>
                <th style={{ padding: "12px" }}>N° de Pedido</th>
                <th style={{ padding: "12px" }}>Fecha</th>
                <th style={{ padding: "12px" }}>Cliente</th>
                {!esBodega && <th style={{ padding: "12px" }}>Método de Pago</th>}
                {!esBodega && <th style={{ padding: "12px" }}>Total (C$)</th>}
                <th style={{ padding: "12px" }}>Estado</th>
                <th style={{ padding: "12px" }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {pedidosFiltrados.map((p) => (
                <tr key={p.idPedido} style={{ borderBottom: "1px solid #e4e4e7" }}>
                  <td style={{ padding: "12px", fontFamily: "monospace", fontWeight: "800", color: "#18181b" }}>
                    #{p.numeroPedido}
                  </td>
                  <td style={{ padding: "12px", color: "#52525b" }}>{formatearFecha(p.fecha)}</td>
                  <td style={{ padding: "12px" }}>
                    <div style={{ fontWeight: "700", color: "#18181b" }}>{p.cliente}</div>
                    {!esBodega && p.email && <div style={{ fontSize: "11px", color: "#71717a" }}>{p.email}</div>}
                  </td>
                  {!esBodega && (
                    <td style={{ padding: "12px" }}>
                      <div style={{ fontWeight: "600" }}>{p.metodoPago}</div>
                      {p.numeroComprobante && (
                        <div style={{ fontSize: "11px", color: "#92400e", fontWeight: "700" }}>
                          Ref: {p.numeroComprobante}
                        </div>
                      )}
                    </td>
                  )}
                  {!esBodega && (
                    <td style={{ padding: "12px", fontWeight: "800", color: "#18181b" }}>
                      C$ {Number(p.total || 0).toFixed(2)}
                    </td>
                  )}
                  <td style={{ padding: "12px" }}>{renderBadge(p.estado)}</td>
                  <td style={{ padding: "12px" }}>
                    <button
                      type="button"
                      onClick={() => abrirDetalle(p.idPedido)}
                      style={{
                        background: "#b91c1c",
                        color: "#ffffff",
                        border: "none",
                        padding: "7px 14px",
                        borderRadius: "5px",
                        fontSize: "12px",
                        fontWeight: "700",
                        cursor: "pointer"
                      }}
                    >
                      {esBodega ? "Ver empaque" : "Ver detalle"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL DETALLE */}
      {(cargandoDetalle || detalleAbierto) && (
        <div
          onClick={() => !guardandoEstado && setDetalleAbierto(null)}
          style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 3500, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: "#ffffff", borderRadius: "10px", padding: "26px", width: "100%", maxWidth: "780px", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 45px rgba(0,0,0,0.35)" }}
          >
            {cargandoDetalle ? (
              <p style={{ textAlign: "center", padding: "30px" }}>Cargando detalle del pedido...</p>
            ) : (
              detalleAbierto && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "14px", marginBottom: "18px" }}>
                    <div>
                      <h3 style={{ margin: 0, fontSize: "20px", fontWeight: "900", color: "#18181b" }}>
                        Pedido #{detalleAbierto.numeroPedido}
                      </h3>
                      <div style={{ fontSize: "12px", color: "#71717a", marginTop: "4px" }}>
                        Fecha: {formatearFecha(detalleAbierto.fecha)}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      {renderBadge(detalleAbierto.estado)}
                      <button type="button" onClick={() => setDetalleAbierto(null)} style={{ background: "transparent", border: "none", fontSize: "22px", cursor: "pointer", color: "#b91c1c" }}>✕</button>
                    </div>
                  </div>

                  {/* CLIENTE Y ENTREGA */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "18px" }}>
                    <div style={{ background: "#fafafa", border: "1px solid #e4e4e7", borderRadius: "8px", padding: "14px" }}>
                      <div style={{ fontSize: "12px", fontWeight: "800", color: "#b91c1c", marginBottom: "8px", textTransform: "uppercase" }}>
                        Datos del Cliente
                      </div>
                      <div style={{ fontSize: "13px", lineHeight: 1.7 }}>
                        <div><strong>Nombre:</strong> {detalleAbierto.cliente?.nombre}</div>
                        {!esBodega && <div><strong>Correo:</strong> {detalleAbierto.cliente?.email || "—"}</div>}
                        <div><strong>Teléfono:</strong> {detalleAbierto.cliente?.telefono}</div>
                      </div>
                    </div>

                    <div style={{ background: "#fafafa", border: "1px solid #e4e4e7", borderRadius: "8px", padding: "14px" }}>
                      <div style={{ fontSize: "12px", fontWeight: "800", color: "#b91c1c", marginBottom: "8px", textTransform: "uppercase" }}>
                        Dirección de Entrega
                      </div>
                      <div style={{ fontSize: "13px", lineHeight: 1.7 }}>
                        <div><strong>Zona:</strong> {detalleAbierto.entrega?.zona}</div>
                        {detalleAbierto.entrega?.municipio && <div><strong>Municipio:</strong> {detalleAbierto.entrega.municipio}</div>}
                        <div><strong>Dirección:</strong> {detalleAbierto.entrega?.direccion}</div>
                        {detalleAbierto.entrega?.referencias && <div><strong>Referencias:</strong> {detalleAbierto.entrega.referencias}</div>}
                      </div>
                    </div>
                  </div>

                  {/* COMPROBANTE DE PAGO (ADMIN Y VENTAS; OCULTO PARA BODEGA) */}
                  {!esBodega && (
                    <div
                      style={{
                        background: detalleAbierto.pago?.esTransferencia ? "#fffbeb" : "#f4f4f5",
                        border: detalleAbierto.pago?.esTransferencia ? "1px solid #fcd34d" : "1px solid #e4e4e7",
                        borderRadius: "8px",
                        padding: "14px 16px",
                        marginBottom: "18px"
                      }}
                    >
                      <div style={{ fontSize: "12px", fontWeight: "800", color: "#92400e", marginBottom: "6px", textTransform: "uppercase" }}>
                        Información y Verificación de Pago
                      </div>
                      <div style={{ fontSize: "13px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                        <div style={{ lineHeight: 1.7 }}>
                          <div><strong>Método de pago:</strong> {detalleAbierto.pago?.metodoPago}</div>
                          {detalleAbierto.pago?.esTransferencia && (
                            <>
                              <div><strong>Banco:</strong> {detalleAbierto.pago?.bancoTransferencia || "No especificado"}</div>
                              <div>
                                <strong>N° de Comprobante:</strong>{" "}
                                <span style={{ fontFamily: "monospace", fontSize: "14px", fontWeight: "800" }}>
                                  {detalleAbierto.pago?.numeroComprobante || "Sin referencia"}
                                </span>
                              </div>
                            </>
                          )}
                        </div>

                        {detalleAbierto.estado === "Pendiente de verificación" && (
                          <button
                            type="button"
                            disabled={guardandoEstado}
                            onClick={() => actualizarEstado("Pagado")}
                            style={{ background: "#166534", color: "#ffffff", border: "none", padding: "10px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}
                          >
                            Verificar y Marcar como Pagado
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ARTÍCULOS */}
                  <div style={{ marginBottom: "18px" }}>
                    <div style={{ fontSize: "13px", fontWeight: "800", marginBottom: "8px", color: "#18181b" }}>
                      {esBodega ? "Artículos para Empacar" : "Artículos del Pedido"}
                    </div>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                      <thead>
                        <tr style={{ background: "#f4f4f5", textAlign: "left" }}>
                          <th style={{ padding: "9px" }}>Artículo</th>
                          <th style={{ padding: "9px" }}>Tipo</th>
                          <th style={{ padding: "9px", textAlign: "center" }}>Cantidad</th>
                          {!esBodega && <th style={{ padding: "9px", textAlign: "right" }}>Precio</th>}
                          {!esBodega && <th style={{ padding: "9px", textAlign: "right" }}>Subtotal</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {(detalleAbierto.articulos || []).map((art, idx) => (
                          <tr key={idx} style={{ borderBottom: "1px solid #e4e4e7" }}>
                            <td style={{ padding: "9px" }}>
                              <div style={{ fontWeight: "700" }}>{art.nombre}</div>
                              {art.sku && <div style={{ fontSize: "11px", color: "#71717a", fontFamily: "monospace" }}>{art.sku}</div>}
                            </td>
                            <td style={{ padding: "9px", fontSize: "12px", color: "#52525b" }}>{art.tipo}</td>
                            <td style={{ padding: "9px", textAlign: "center", fontWeight: "800", fontSize: "14px" }}>{art.cantidad}</td>
                            {!esBodega && <td style={{ padding: "9px", textAlign: "right" }}>C$ {Number(art.precioUnitario).toFixed(2)}</td>}
                            {!esBodega && <td style={{ padding: "9px", textAlign: "right", fontWeight: "700" }}>C$ {Number(art.subtotal).toFixed(2)}</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {!esBodega && (
                      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                        <div style={{ width: "260px", fontSize: "13px", lineHeight: 1.8 }}>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Subtotal:</span>
                            <strong>C$ {Number(detalleAbierto.resumen?.subtotal || 0).toFixed(2)}</strong>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Envío:</span>
                            <strong>C$ {Number(detalleAbierto.resumen?.costoEnvio || 0).toFixed(2)}</strong>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #d4d4d8", paddingTop: "6px", marginTop: "4px", fontSize: "15px", color: "#b91c1c" }}>
                            <strong>Total:</strong>
                            <strong>C$ {Number(detalleAbierto.resumen?.total || 0).toFixed(2)}</strong>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* CONTROL DE ESTADO */}
                  <div style={{ background: "#f4f4f5", borderRadius: "8px", padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                      <div style={{ fontSize: "13px", fontWeight: "800", color: "#18181b" }}>
                        {esBodega
                          ? "Actualizar Avance de Despacho"
                          : esVentas
                          ? "Validar Pago o Confirmar Entrega"
                          : "Cambiar Estado del Pedido"}
                      </div>
                      <div style={{ fontSize: "11px", color: "#52525b" }}>
                        {esBodega
                          ? "Cambia a En preparación mientras empacas, o a Enviado al entregar al mensajero."
                          : esVentas
                          ? "Puedes pasar pedidos a Pagado (tras verificar transferencia) o a Entregado."
                          : "Si seleccionas Cancelado, el sistema devolverá automáticamente el stock al inventario."}
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <select
                        value={estadoSeleccionado}
                        onChange={(e) => setEstadoSeleccionado(e.target.value)}
                        style={{ padding: "9px 12px", border: "1px solid #d4d4d8", borderRadius: "6px", fontSize: "13px", fontWeight: "700", background: "#fff" }}
                      >
                        {estadosCambioPermitidos.map((est) => (
                          <option key={est} value={est}>{est}</option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={guardandoEstado || estadoSeleccionado === detalleAbierto.estado}
                        onClick={() => actualizarEstado(estadoSeleccionado)}
                        style={{
                          background: estadoSeleccionado === "Cancelado" ? "#991b1b" : "#18181b",
                          color: "#ffffff",
                          border: "none",
                          padding: "9px 18px",
                          borderRadius: "6px",
                          fontSize: "13px",
                          fontWeight: "800",
                          cursor: guardandoEstado || estadoSeleccionado === detalleAbierto.estado ? "not-allowed" : "pointer",
                          opacity: guardandoEstado || estadoSeleccionado === detalleAbierto.estado ? 0.55 : 1
                        }}
                      >
                        {guardandoEstado ? "Guardando..." : "Guardar Estado"}
                      </button>
                    </div>
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}