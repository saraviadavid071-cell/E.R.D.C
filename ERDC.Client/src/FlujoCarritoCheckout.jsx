import React, { useState, useEffect } from "react";
import IlustracionProducto from "./ImagenesProducto";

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

const CUPONES_PROMO_ESTANDAR = new Set(["BARMAN10", "HOSTELERIA15"]);
const STORAGE_TARJETA_KEY = "erdc_tarjeta_regalo_aplicada";

function leerTarjetaAplicada() {
  try {
    const raw = sessionStorage.getItem(STORAGE_TARJETA_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function guardarTarjetaAplicada(obj) {
  try {
    if (obj) sessionStorage.setItem(STORAGE_TARJETA_KEY, JSON.stringify(obj));
    else sessionStorage.removeItem(STORAGE_TARJETA_KEY);
  } catch {
    // Silencioso
  }
}

// ============================================================================
// 1. PANEL LATERAL DESPLEGABLE DEL CARRITO (MINI-CARRITO DERECHO)
// ============================================================================
export function MiniCarritoLateral({
  abierto,
  carrito = [],
  onCerrar,
  onIrAVerCarrito,
  onIrAFinalizarCompra
}) {
  if (!abierto) return null;

  return (
    <div
      translate="no"
      className="notranslate"
      onClick={onCerrar}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.55)",
        zIndex: 2500,
        display: "flex",
        justifyContent: "flex-end"
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "390px",
          maxWidth: "92vw",
          height: "100vh",
          background: "#ffffff",
          padding: "28px 26px",
          boxShadow: "-6px 0 24px rgba(0,0,0,0.2)",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          overflowY: "auto"
        }}
      >
        <button
          type="button"
          onClick={onCerrar}
          title="Cerrar carrito"
          style={{
            position: "absolute",
            top: "18px",
            right: "20px",
            background: "transparent",
            border: "none",
            color: "#b91c1c",
            fontSize: "28px",
            fontWeight: "400",
            cursor: "pointer",
            lineHeight: 1
          }}
        >
          ✕
        </button>

        <div style={{ marginTop: "32px" }}>
          {carrito.length === 0 ? (
            <p style={{ fontSize: "15px", color: "#27272a", margin: 0 }}>
              No hay productos en el carrito.
            </p>
          ) : (
            <div>
              <div style={{ display: "flex", flexDirection: "column", gap: "20px", marginBottom: "28px" }}>
                {carrito.map((item) => (
                  <div
                    key={`${item.idProducto}-${item.cantidad}`}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "82px 1fr",
                      gap: "16px",
                      alignItems: "center",
                      borderBottom: "1px solid #f4f4f5",
                      paddingBottom: "16px"
                    }}
                  >
                    <div
                      style={{
                        width: "82px",
                        height: "82px",
                        background: "#fafafa",
                        border: "1px solid #e4e4e7",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden"
                      }}
                    >
                      {item.imagenUrl ? (
                        <img
                          src={item.imagenUrl}
                          alt={item.nombre}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <IlustracionProducto sku={item.sku} />
                      )}
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: "14px",
                          fontWeight: "700",
                          color: "#b91c1c",
                          textTransform: "uppercase",
                          marginBottom: "10px",
                          lineHeight: "1.3"
                        }}
                      >
                        {item.nombre}
                      </div>
                      <div style={{ fontSize: "15px", color: "#71717a", fontWeight: "600" }}>
                        {item.cantidad} &times; C$ {Number(item.precio).toFixed(2)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <button
                  type="button"
                  onClick={() => {
                    onCerrar();
                    onIrAVerCarrito();
                  }}
                  style={{
                    background: "#6c757d",
                    color: "#ffffff",
                    border: "none",
                    padding: "14px 10px",
                    fontSize: "16px",
                    fontWeight: "600",
                    cursor: "pointer"
                  }}
                >
                  Ver carrito
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCerrar();
                    onIrAFinalizarCompra();
                  }}
                  style={{
                    background: "#6c757d",
                    color: "#ffffff",
                    border: "none",
                    padding: "14px 10px",
                    fontSize: "16px",
                    fontWeight: "600",
                    cursor: "pointer",
                    lineHeight: "1.15"
                  }}
                >
                  Finalizar compra
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. PÁGINA COMPLETA "VER CARRITO" (CON VALIDACIÓN DE TARJETAS DE REGALO)
// ============================================================================
export function VistaVerCarrito({
  apiUrl = "https://localhost:7064",
  carrito = [],
  onActualizarCantidades,
  onQuitarItem,
  codigoCupon,
  setCodigoCupon,
  onAplicarCupon,
  descuentoPorcentaje = 0,
  tipoEnvio,
  setTipoEnvio,
  departamentoEnvio,
  setDepartamentoEnvio,
  subtotal,
  montoDescuento,
  costoEnvio,
  envioManaguaGratis,
  ivaIncluido,
  totalFinal,
  onIrInicio,
  onIrTienda,
  onIrAFinalizarCompra
}) {
  const [mostrarCambioDireccion, setMostrarCambioDireccion] = useState(false);
  const [avisoActualizado, setAvisoActualizado] = useState(false);
  const [cantidadesTabla, setCantidadesTabla] = useState({});
  const [versionRender, setVersionRender] = useState(0);

  // Estado de Tarjeta de Regalo
  const [tarjetaAplicada, setTarjetaAplicada] = useState(() => leerTarjetaAplicada());
  const [alertaTarjeta, setAlertaTarjeta] = useState(null);
  const [validandoTarjeta, setValidandoTarjeta] = useState(false);

  useEffect(() => {
    const mapa = {};
    carrito.forEach((item) => {
      mapa[item.idProducto] = Number(item.cantidad);
    });
    setCantidadesTabla(mapa);
  }, [carrito]);

  // Si baja el subtotal del carrito por debajo del valor de la tarjeta, se retira con el mensaje oficial
  useEffect(() => {
    if (tarjetaAplicada && Number(subtotal) < Number(tarjetaAplicada.monto)) {
      const montoFmt = Number(tarjetaAplicada.monto).toLocaleString("en-US", { minimumFractionDigits: 2 });
      setTarjetaAplicada(null);
      guardarTarjetaAplicada(null);
      setAlertaTarjeta({
        tipo: "error",
        texto: `Esta tarjeta de regalo requiere una compra mínima de C$ ${montoFmt} para poder aplicarse.`
      });
    }
  }, [subtotal, tarjetaAplicada]);

  const manejarAplicarCodigoOCupon = async () => {
    setAlertaTarjeta(null);
    const cod = (codigoCupon || "").trim().toUpperCase();
    if (!cod) return;

    if (CUPONES_PROMO_ESTANDAR.has(cod)) {
      if (onAplicarCupon) onAplicarCupon();
      return;
    }

    setValidandoTarjeta(true);
    try {
      const resp = await fetch(`${apiUrl}/api/tarjetasregalo/validar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: cod,
          subtotalCarrito: Number(subtotal || 0)
        })
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.valido) {
        setTarjetaAplicada(null);
        guardarTarjetaAplicada(null);
        setAlertaTarjeta({
          tipo: "error",
          texto: data.mensaje || "El código ingresado no es válido."
        });
        return;
      }

      const nuevaTarjeta = { codigo: data.codigo, monto: Number(data.monto) };
      setTarjetaAplicada(nuevaTarjeta);
      guardarTarjetaAplicada(nuevaTarjeta);
      setAlertaTarjeta({
        tipo: "ok",
        texto: data.mensaje || `Tarjeta de regalo ${data.codigo} aplicada.`
      });
    } catch {
      setAlertaTarjeta({
        tipo: "error",
        texto: "No se pudo validar el código con el servidor."
      });
    } finally {
      setValidandoTarjeta(false);
    }
  };

  const quitarTarjetaAplicada = () => {
    setTarjetaAplicada(null);
    guardarTarjetaAplicada(null);
    setAlertaTarjeta(null);
  };

  const descuentoTarjeta = tarjetaAplicada ? Number(tarjetaAplicada.monto || 0) : 0;
  const totalConTarjeta = Math.max(0, Number(totalFinal || 0) - descuentoTarjeta);

  const modificarCantidadLocal = (item, delta) => {
    setCantidadesTabla((prev) => {
      const actual =
        prev[item.idProducto] !== undefined ? Number(prev[item.idProducto]) : Number(item.cantidad);
      const tope = item.stockMax || 999;
      const nueva = Math.max(1, Math.min(tope, actual + delta));
      return { ...prev, [item.idProducto]: nueva };
    });
  };

  const hayCambiosPendientes = carrito.some(
    (item) =>
      cantidadesTabla[item.idProducto] !== undefined &&
      Number(cantidadesTabla[item.idProducto]) !== Number(item.cantidad)
  );

  const ejecutarActualizarCarrito = () => {
    if (!hayCambiosPendientes) return;
    onActualizarCantidades({ ...cantidadesTabla });
    setVersionRender((v) => v + 1);
    setAvisoActualizado(true);
    setTimeout(() => setAvisoActualizado(false), 3500);
  };

  return (
    <div translate="no" className="notranslate" style={{ background: "#ffffff", minHeight: "80vh" }}>
      <div
        style={{
          background: "linear-gradient(rgba(12,12,14,0.82), rgba(12,12,14,0.88)), radial-gradient(circle at center, #3f3f46 0%, #09090b 100%)",
          color: "#ffffff",
          padding: "56px 24px",
          textAlign: "center"
        }}
      >
        <h1 style={{ margin: "0 0 10px 0", fontSize: "38px", fontWeight: "900", letterSpacing: "1px" }}>
          CARRITO
        </h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer" }}>Inicio</span> / <strong>Carrito</strong>
        </div>
      </div>

      <div style={{ maxWidth: "1140px", margin: "0 auto", padding: "40px 24px" }}>
        {avisoActualizado && (
          <div style={{ background: "#000000", color: "#ffffff", padding: "14px 22px", marginBottom: "24px", fontSize: "14px", fontWeight: "700" }}>
            Carrito actualizado. El Subtotal, el Envío y el Total se han actualizado en pantalla.
          </div>
        )}

        {alertaTarjeta && (
          <div
            style={{
              padding: "14px 20px",
              marginBottom: "24px",
              fontSize: "14px",
              fontWeight: "700",
              background: alertaTarjeta.tipo === "ok" ? "#ecfdf5" : "#fef2f2",
              color: alertaTarjeta.tipo === "ok" ? "#065f46" : "#991b1b",
              border: `1px solid ${alertaTarjeta.tipo === "ok" ? "#a7f3d0" : "#fecaca"}`
            }}
          >
            {alertaTarjeta.texto}
          </div>
        )}

        {carrito.length === 0 ? (
          <div style={{ padding: "48px 24px", textAlign: "center", border: "1px solid #e4e4e7", background: "#fafafa" }}>
            <p style={{ fontSize: "16px", color: "#3f3f46", marginBottom: "20px" }}>
              Tu carrito está vacío actualmente.
            </p>
            <button
              type="button"
              onClick={onIrTienda}
              style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "12px 26px", fontSize: "14px", fontWeight: "700", cursor: "pointer" }}
            >
              Volver a la tienda
            </button>
          </div>
        ) : (
          <>
            <div style={{ overflowX: "auto", border: "1px solid #f4f4f5", marginBottom: "40px" }}>
              <table key={`tabla-${versionRender}-${subtotal}`} style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
                <thead>
                  <tr style={{ background: "#f8f8f8", borderBottom: "1px solid #e4e4e7", textAlign: "left", color: "#18181b" }}>
                    <th style={{ padding: "16px 12px", width: "50px" }}></th>
                    <th style={{ padding: "16px 12px", width: "80px" }}></th>
                    <th style={{ padding: "16px 12px", fontWeight: "800" }}>Producto</th>
                    <th style={{ padding: "16px 12px", fontWeight: "800" }}>Precio</th>
                    <th style={{ padding: "16px 12px", fontWeight: "800" }}>Cantidad</th>
                    <th style={{ padding: "16px 12px", fontWeight: "800" }}>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {carrito.map((item) => {
                    const cantMostrada =
                      cantidadesTabla[item.idProducto] !== undefined
                        ? Number(cantidadesTabla[item.idProducto])
                        : Number(item.cantidad);
                    const subtotalFilaConfirmado = Number(item.precio) * Number(item.cantidad);

                    return (
                      <tr key={`${item.idProducto}-${item.cantidad}-${versionRender}`} style={{ borderBottom: "1px solid #f1f1f4" }}>
                        <td style={{ padding: "18px 12px", textAlign: "center" }}>
                          <button
                            type="button"
                            onClick={() => onQuitarItem(item.idProducto)}
                            title="Eliminar este producto"
                            style={{
                              width: "24px",
                              height: "24px",
                              borderRadius: "50%",
                              border: "1px solid #71717a",
                              background: "transparent",
                              color: "#3f3f46",
                              fontSize: "13px",
                              cursor: "pointer",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center"
                            }}
                          >
                            &times;
                          </button>
                        </td>

                        <td style={{ padding: "18px 12px" }}>
                          <div style={{ width: "48px", height: "48px", background: "#fafafa", border: "1px solid #e4e4e7", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                            {item.imagenUrl ? (
                              <img src={item.imagenUrl} alt={item.nombre} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            ) : (
                              <IlustracionProducto sku={item.sku} />
                            )}
                          </div>
                        </td>

                        <td style={{ padding: "18px 12px", color: "#b91c1c", fontWeight: "600", textTransform: "uppercase" }}>
                          {item.nombre}
                        </td>

                        <td style={{ padding: "18px 12px", color: "#27272a" }}>
                          {`C$ ${Number(item.precio).toFixed(2)}`}
                        </td>

                        <td style={{ padding: "18px 12px" }}>
                          <div style={{ display: "inline-flex", border: "1px solid #e4e4e7", background: "#ffffff" }}>
                            <button
                              type="button"
                              onClick={() => modificarCantidadLocal(item, -1)}
                              style={{ width: "36px", height: "40px", background: "#fff", border: "none", cursor: "pointer", fontSize: "15px" }}
                            >
                              -
                            </button>
                            <span
                              style={{
                                width: "42px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "14px",
                                fontWeight: cantMostrada !== item.cantidad ? "800" : "500",
                                color: cantMostrada !== item.cantidad ? "#b91c1c" : "#18181b",
                                borderLeft: "1px solid #e4e4e7",
                                borderRight: "1px solid #e4e4e7"
                              }}
                            >
                              {cantMostrada}
                            </span>
                            <button
                              type="button"
                              onClick={() => modificarCantidadLocal(item, 1)}
                              style={{ width: "36px", height: "40px", background: "#fff", border: "none", cursor: "pointer", fontSize: "15px" }}
                            >
                              +
                            </button>
                          </div>
                        </td>

                        <td style={{ padding: "18px 12px", color: "#18181b", fontWeight: "700" }}>
                          {`C$ ${subtotalFilaConfirmado.toFixed(2)}`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "18px 16px", background: "#ffffff", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <input
                    type="text"
                    placeholder="Código de cupón o REGALO-..."
                    value={codigoCupon}
                    onChange={(e) => setCodigoCupon(e.target.value)}
                    style={{ width: "220px", padding: "10px 12px", border: "1px solid #d4d4d8", fontSize: "13px" }}
                  />
                  <button
                    type="button"
                    disabled={validandoTarjeta}
                    onClick={manejarAplicarCodigoOCupon}
                    style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "11px 20px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
                  >
                    {validandoTarjeta ? "Validando..." : "Aplicar cupón"}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!hayCambiosPendientes}
                  onClick={ejecutarActualizarCarrito}
                  style={{
                    background: hayCambiosPendientes ? "#b91c1c" : "#e28793",
                    color: hayCambiosPendientes ? "#ffffff" : "#7f1d1d",
                    border: "none",
                    padding: "11px 22px",
                    fontSize: "13px",
                    fontWeight: "700",
                    cursor: hayCambiosPendientes ? "pointer" : "not-allowed",
                    transition: "all 0.15s ease"
                  }}
                >
                  Actualizar carrito
                </button>
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <div key={`totales-${versionRender}-${totalConTarjeta}`} style={{ width: "100%", maxWidth: "520px" }}>
                <h2 style={{ fontSize: "24px", fontWeight: "900", color: "#000000", margin: "0 0 18px 0", textTransform: "uppercase" }}>
                  TOTALES DEL CARRITO
                </h2>

                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", marginBottom: "22px", border: "1px solid #f4f4f5" }}>
                  <tbody>
                    <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                      <th style={{ background: "#fafafa", padding: "16px", textAlign: "left", width: "36%", fontWeight: "700" }}>
                        Subtotal
                      </th>
                      <td style={{ padding: "16px", fontWeight: "700" }}>
                        {`C$ ${subtotal.toFixed(2)}`}
                      </td>
                    </tr>

                    {descuentoPorcentaje > 0 && (
                      <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                        <th style={{ background: "#fafafa", padding: "16px", textAlign: "left", fontWeight: "700", color: "#059669" }}>
                          {`Descuento (${descuentoPorcentaje}%)`}
                        </th>
                        <td style={{ padding: "16px", color: "#059669", fontWeight: "700" }}>
                          {`- C$ ${montoDescuento.toFixed(2)}`}
                        </td>
                      </tr>
                    )}

                    {tarjetaAplicada && (
                      <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                        <th style={{ background: "#fafafa", padding: "16px", textAlign: "left", fontWeight: "700", color: "#059669" }}>
                          {`Tarjeta de Regalo (${tarjetaAplicada.codigo})`}
                        </th>
                        <td style={{ padding: "16px", color: "#059669", fontWeight: "700", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span>{`- C$ ${descuentoTarjeta.toFixed(2)}`}</span>
                          <button
                            type="button"
                            onClick={quitarTarjetaAplicada}
                            style={{ background: "transparent", border: "none", color: "#b91c1c", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    )}

                    <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                      <th style={{ background: "#fafafa", padding: "16px", textAlign: "left", fontWeight: "700", verticalAlign: "top" }}>
                        Envío
                      </th>
                      <td style={{ padding: "16px", lineHeight: "1.9" }}>
                        <label style={{ display: "block", cursor: "pointer" }}>
                          <input
                            type="radio"
                            name="envio_carrito"
                            checked={tipoEnvio === "managua"}
                            onChange={() => {
                              setTipoEnvio("managua");
                              setDepartamentoEnvio("Managua");
                            }}
                            style={{ marginRight: "8px" }}
                          />
                          <span>Envío dentro de Managua: </span>
                          {envioManaguaGratis ? (
                            <strong style={{ color: "#059669" }}>Gratis (C$ 0.00)</strong>
                          ) : (
                            <strong>C$ 150.00</strong>
                          )}
                        </label>

                        <label style={{ display: "block", cursor: "pointer" }}>
                          <input
                            type="radio"
                            name="envio_carrito"
                            checked={tipoEnvio === "departamentos"}
                            onChange={() => setTipoEnvio("departamentos")}
                            style={{ marginRight: "8px" }}
                          />
                          <span>Envío a Departamentos (CargoTrans): </span>
                          <strong>C$ 250.00</strong>
                        </label>

                        <div style={{ marginTop: "8px", fontSize: "13px", color: "#27272a" }}>
                          {`Enviar a ${departamentoEnvio}, Nicaragua.`}
                        </div>
                        <button
                          type="button"
                          onClick={() => setMostrarCambioDireccion(!mostrarCambioDireccion)}
                          style={{ background: "transparent", border: "none", color: "#b91c1c", padding: 0, fontSize: "13px", fontWeight: "600", cursor: "pointer", marginTop: "4px" }}
                        >
                          Cambiar dirección
                        </button>

                        {mostrarCambioDireccion && (
                          <div style={{ marginTop: "10px" }}>
                            <select
                              value={departamentoEnvio}
                              onChange={(e) => {
                                const dep = e.target.value;
                                setDepartamentoEnvio(dep);
                                if (dep === "Managua") {
                                  setTipoEnvio("managua");
                                } else {
                                  setTipoEnvio("departamentos");
                                }
                              }}
                              style={{ width: "100%", padding: "8px", border: "1px solid #d4d4d8", fontSize: "13px" }}
                            >
                              {DEPARTAMENTOS_NICARAGUA.map((d) => (
                                <option key={d} value={d}>{d}</option>
                              ))}
                            </select>
                          </div>
                        )}
                      </td>
                    </tr>

                    <tr>
                      <th style={{ background: "#fafafa", padding: "18px 16px", textAlign: "left", fontWeight: "700" }}>
                        Total
                      </th>
                      <td style={{ padding: "18px 16px" }}>
                        <strong style={{ fontSize: "17px", color: "#000000" }}>
                          {`C$ ${totalConTarjeta.toFixed(2)}`}
                        </strong>{" "}
                        <span style={{ fontSize: "12px", color: "#71717a" }}>
                          {`(incluye C$ ${ivaIncluido.toFixed(2)} 15% IVA)`}
                        </span>
                      </td>
                    </tr>
                  </tbody>
                </table>

                <button
                  type="button"
                  onClick={() => {
                    if (hayCambiosPendientes) {
                      onActualizarCantidades({ ...cantidadesTabla });
                    }
                    onIrAFinalizarCompra();
                  }}
                  style={{
                    width: "100%",
                    background: "#b91c1c",
                    color: "#ffffff",
                    border: "none",
                    padding: "16px",
                    fontSize: "16px",
                    fontWeight: "600",
                    cursor: "pointer"
                  }}
                >
                  Finalizar compra
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 3. PÁGINA "FINALIZAR COMPRA" (CON CANJE Y QUEMA DE TARJETAS DE REGALO)
// ============================================================================
export function VistaFinalizarCompra({
  apiUrl = "https://localhost:7064",
  carrito = [],
  direccionesGuardadas = { facturacion: null, envio: null },
  codigoCupon,
  setCodigoCupon,
  onAplicarCupon,
  descuentoPorcentaje = 0,
  tipoEnvio,
  setTipoEnvio,
  departamentoEnvio,
  setDepartamentoEnvio,
  subtotal,
  montoDescuento,
  costoEnvio,
  envioManaguaGratis,
  ivaIncluido,
  totalFinal,
  onIrInicio,
  onConfirmarPedido,
  onDescargarCotizacionPdf
}) {
  const [mostrarLoginCliente, setMostrarLoginCliente] = useState(false);
  const [mostrarBarraCupon, setMostrarBarraCupon] = useState(false);
  const [loginCorreo, setLoginCorreo] = useState("");
  const [loginClave, setLoginClave] = useState("");
  const [mensajeSesion, setMensajeSesion] = useState("");

  // Estado de Tarjeta de Regalo (sincronizado desde el Carrito)
  const [tarjetaAplicada, setTarjetaAplicada] = useState(() => leerTarjetaAplicada());
  const [alertaTarjeta, setAlertaTarjeta] = useState(null);
  const [validandoTarjeta, setValidandoTarjeta] = useState(false);

  const [nombre, setNombre] = useState("");
  const [apellidos, setApellidos] = useState("");
  const [tipoCliente, setTipoCliente] = useState("cliente_final");
  const [numeroRuc, setNumeroRuc] = useState("");
  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [callePrincipal, setCallePrincipal] = useState("");
  const [referenciasUbicacion, setReferenciasUbicacion] = useState("");
  const [municipioCiudad, setMunicipioCiudad] = useState("");
  const [telefono, setTelefono] = useState("");
  const [correoElectronico, setCorreoElectronico] = useState("");

  const [crearCuenta, setCrearCuenta] = useState(false);
  const [claveNuevaCuenta, setClaveNuevaCuenta] = useState("");
  const [enviarOtraDireccion, setEnviarOtraDireccion] = useState(false);
  const [otraCalle, setOtraCalle] = useState("");
  const [otroMunicipio, setOtroMunicipio] = useState("");
  const [otroDepartamento, setOtroDepartamento] = useState("Managua");
  const [notasPedido, setNotasPedido] = useState("");

  useEffect(() => {
    if (tarjetaAplicada && Number(subtotal) < Number(tarjetaAplicada.monto)) {
      const montoFmt = Number(tarjetaAplicada.monto).toLocaleString("en-US", { minimumFractionDigits: 2 });
      setTarjetaAplicada(null);
      guardarTarjetaAplicada(null);
      setAlertaTarjeta({
        tipo: "error",
        texto: `Esta tarjeta de regalo requiere una compra mínima de C$ ${montoFmt} para poder aplicarse.`
      });
    }
  }, [subtotal, tarjetaAplicada]);

  const manejarAplicarCodigoOCupon = async () => {
    setAlertaTarjeta(null);
    const cod = (codigoCupon || "").trim().toUpperCase();
    if (!cod) return;

    if (CUPONES_PROMO_ESTANDAR.has(cod)) {
      if (onAplicarCupon) onAplicarCupon();
      return;
    }

    setValidandoTarjeta(true);
    try {
      const resp = await fetch(`${apiUrl}/api/tarjetasregalo/validar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: cod,
          subtotalCarrito: Number(subtotal || 0)
        })
      });
      const data = await resp.json().catch(() => ({}));

      if (!resp.ok || !data.valido) {
        setTarjetaAplicada(null);
        guardarTarjetaAplicada(null);
        setAlertaTarjeta({
          tipo: "error",
          texto: data.mensaje || "El código ingresado no es válido."
        });
        return;
      }

      const nuevaTarjeta = { codigo: data.codigo, monto: Number(data.monto) };
      setTarjetaAplicada(nuevaTarjeta);
      guardarTarjetaAplicada(nuevaTarjeta);
      setAlertaTarjeta({
        tipo: "ok",
        texto: data.mensaje || `Tarjeta de regalo ${data.codigo} aplicada.`
      });
    } catch {
      setAlertaTarjeta({
        tipo: "error",
        texto: "No se pudo validar el código con el servidor."
      });
    } finally {
      setValidandoTarjeta(false);
    }
  };

  const quitarTarjetaAplicada = () => {
    setTarjetaAplicada(null);
    guardarTarjetaAplicada(null);
    setAlertaTarjeta(null);
  };

  const descuentoTarjeta = tarjetaAplicada ? Number(tarjetaAplicada.monto || 0) : 0;
  const totalConTarjeta = Math.max(0, Number(totalFinal || 0) - descuentoTarjeta);

  // Autocompleta automáticamente los campos si el usuario ya guardó sus direcciones en Mi Cuenta > Direcciones
  useEffect(() => {
    const fact = direccionesGuardadas?.facturacion;
    const env = direccionesGuardadas?.envio;
    const base = fact || env;

    if (base) {
      setNombre(base.nombre || "");
      setApellidos(base.apellidos || "");
      setTipoCliente(base.tipoCliente || "cliente_final");
      setNumeroRuc(base.cedulaRuc || "");
      setNombreEmpresa(base.nombreEmpresa || "");
      setCallePrincipal(base.direccionCalle || "");
      setReferenciasUbicacion(base.referencias || "");
      setMunicipioCiudad(base.municipio || "");
      setTelefono(base.telefono || "");
      setCorreoElectronico(base.email || "");
      if (base.departamento) {
        setDepartamentoEnvio(base.departamento);
        setTipoEnvio(base.departamento === "Managua" ? "managua" : "departamentos");
      }
    }

    if (env && fact) {
      setOtraCalle(env.direccionCalle || "");
      setOtroMunicipio(env.municipio || "");
      setOtroDepartamento(env.departamento || "Managua");
      if (env.observaciones) setNotasPedido(env.observaciones);
    } else if (env?.observaciones) {
      setNotasPedido(env.observaciones);
    }
  }, [direccionesGuardadas]);

  const [metodoPago, setMetodoPago] = useState("tarjeta");
  const [bancoSeleccionado, setBancoSeleccionado] = useState("BAC Credomatic");
  const [numeroTarjeta, setNumeroTarjeta] = useState("");
  const [vencimientoTarjeta, setVencimientoTarjeta] = useState("");
  const [cvvTarjeta, setCvvTarjeta] = useState("");
  const [referenciaTransferencia, setReferenciaTransferencia] = useState("");

  const [recibirCorreos, setRecibirCorreos] = useState(false);
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [errorFormulario, setErrorFormulario] = useState("");
  const [enviandoOrden, setEnviandoOrden] = useState(false);

  const labelStyle = { display: "block", fontSize: "13px", fontWeight: "700", color: "#18181b", marginBottom: "6px" };
  const inputStyle = { width: "100%", padding: "11px 12px", border: "1px solid #71717a", borderRadius: "2px", fontSize: "14px", background: "#ffffff" };

  const manejarEnvioPedido = async (e) => {
    e.preventDefault();
    setErrorFormulario("");

    if (tarjetaAplicada && Number(subtotal) < Number(tarjetaAplicada.monto)) {
      const montoFmt = Number(tarjetaAplicada.monto).toLocaleString("en-US", { minimumFractionDigits: 2 });
      setErrorFormulario(`Esta tarjeta de regalo requiere una compra mínima de C$ ${montoFmt} para poder aplicarse.`);
      return;
    }

    if (!nombre.trim() || !apellidos.trim()) {
      setErrorFormulario("Por favor ingresa tu Nombre y Apellidos.");
      return;
    }
    if (!callePrincipal.trim() || !municipioCiudad.trim()) {
      setErrorFormulario("Por favor ingresa tu Dirección exacta y el Municipio / Ciudad.");
      return;
    }
    if (!telefono.trim() || !correoElectronico.trim()) {
      setErrorFormulario("Por favor ingresa tu Teléfono y Dirección de correo electrónico.");
      return;
    }
    if (metodoPago === "transferencia" && !referenciaTransferencia.trim()) {
      setErrorFormulario(
        "Para pagar por Transferencia Bancaria Nacional es obligatorio ingresar el número de referencia o comprobante."
      );
      return;
    }
    if (!aceptaTerminos) {
      setErrorFormulario("Debes leer y aceptar los términos y condiciones de la web para realizar el pedido.");
      return;
    }

    setEnviandoOrden(true);
    try {
      const clienteFinalNombre =
        tipoCliente === "empresa" && nombreEmpresa.trim()
          ? `${nombreEmpresa.trim()} (${nombre.trim()} ${apellidos.trim()})`
          : `${nombre.trim()} ${apellidos.trim()}`;

      const direccionEntregaFinal = enviarOtraDireccion && otraCalle.trim()
        ? `${otraCalle.trim()} (${otroMunicipio || municipioCiudad}, ${otroDepartamento})`
        : callePrincipal.trim();

      const infoPago =
        metodoPago === "transferencia"
          ? `TRANSFERENCIA (${bancoSeleccionado} - Comprobante: ${referenciaTransferencia.trim()})`
          : metodoPago.toUpperCase();

      const infoTarjeta = tarjetaAplicada
        ? ` | Tarjeta Regalo: ${tarjetaAplicada.codigo} (-C$ ${descuentoTarjeta.toFixed(2)})`
        : "";

      const resultado = await onConfirmarPedido({
        empresa: clienteFinalNombre,
        ruc: numeroRuc.trim(),
        calle: direccionEntregaFinal,
        referencias: `${referenciasUbicacion.trim()} | Tel: ${telefono.trim()} | Email: ${correoElectronico.trim()} | Pago: ${infoPago}${infoTarjeta} | Notas: ${notasPedido.trim()}`,
        municipio: enviarOtraDireccion && otroMunicipio.trim() ? otroMunicipio.trim() : municipioCiudad.trim(),
        departamento: enviarOtraDireccion ? otroDepartamento : departamentoEnvio,
        metodoPago: metodoPago === "transferencia" ? "Transferencia Bancaria" : metodoPago === "paypal" ? "PayPal" : "Tarjeta de Crédito / Débito",
        bancoTransferencia: metodoPago === "transferencia" ? bancoSeleccionado : "",
        numeroComprobante: metodoPago === "transferencia" ? referenciaTransferencia.trim() : "",
        codigoTarjetaRegalo: tarjetaAplicada?.codigo || null,
        descuentoTarjetaRegalo: descuentoTarjeta
      });

      const idPedidoCreado = resultado?.idPedido || resultado?.id || null;

      // 1. Quemar el código de tarjeta de regalo en SQL Server para que pase a "Canjeado"
      if (tarjetaAplicada?.codigo) {
        try {
          await fetch(`${apiUrl}/api/tarjetasregalo/canjear`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              codigo: tarjetaAplicada.codigo,
              idPedidoCanje: idPedidoCreado
            })
          });
        } catch {
          // Silencioso
        }
        setTarjetaAplicada(null);
        guardarTarjetaAplicada(null);
      }

      // 2. Si pagó con Tarjeta/PayPal (Pagado inmediato) y compró Tarjetas de Regalo, generar sus códigos al instante
      const comproTarjetas = carrito.some(
        (it) =>
          String(it.sku || "").toUpperCase().startsWith("GIFT-") ||
          String(it.nombre || "").toLowerCase().includes("tarjeta de regalo")
      );
      if (idPedidoCreado && comproTarjetas && metodoPago !== "transferencia") {
        try {
          await fetch(`${apiUrl}/api/tarjetasregalo/generar-por-pedido/${idPedidoCreado}`, {
            method: "POST"
          });
        } catch {
          // Silencioso
        }
      }
    } finally {
      setEnviandoOrden(false);
    }
  };

  return (
    <div translate="no" className="notranslate" style={{ background: "#ffffff", minHeight: "85vh" }}>
      <div
        style={{
          background: "linear-gradient(rgba(12,12,14,0.82), rgba(12,12,14,0.88)), radial-gradient(circle at center, #3f3f46 0%, #09090b 100%)",
          color: "#ffffff",
          padding: "56px 24px",
          textAlign: "center"
        }}
      >
        <h1 style={{ margin: "0 0 10px 0", fontSize: "38px", fontWeight: "900", letterSpacing: "1px" }}>
          FINALIZAR COMPRA
        </h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          <span onClick={onIrInicio} style={{ cursor: "pointer" }}>Inicio</span> / <strong>Finalizar compra</strong>
        </div>
      </div>

      <div style={{ maxWidth: "1140px", margin: "0 auto", padding: "36px 24px" }}>
        <div style={{ background: "#000000", color: "#ffffff", padding: "18px 26px", marginBottom: "18px", fontSize: "14px" }}>
          ¿Ya eres cliente?{" "}
          <strong
            onClick={() => setMostrarLoginCliente(!mostrarLoginCliente)}
            style={{ cursor: "pointer", textDecoration: "underline" }}
          >
            Haz clic aquí para acceder
          </strong>
        </div>

        {mostrarLoginCliente && (
          <div style={{ border: "1px solid #e4e4e7", padding: "20px", marginBottom: "20px", background: "#fafafa" }}>
            <p style={{ margin: "0 0 12px 0", fontSize: "13px", color: "#3f3f46" }}>
              Si ya has comprado con nosotros anteriormente, introduce tus datos de acceso:
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px", marginBottom: "12px" }}>
              <div>
                <label style={labelStyle}>Correo electrónico *</label>
                <input
                  type="email"
                  placeholder="Tu correo registrado"
                  value={loginCorreo}
                  onChange={(e) => setLoginCorreo(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Contraseña *</label>
                <input
                  type="password"
                  placeholder="Tu contraseña"
                  value={loginClave}
                  onChange={(e) => setLoginClave(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (loginCorreo.trim()) {
                  setCorreoElectronico(loginCorreo.trim());
                  setMensajeSesion(`Sesión vinculada para ${loginCorreo.trim()}`);
                  setMostrarLoginCliente(false);
                }
              }}
              style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "10px 22px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
            >
              Acceder
            </button>
          </div>
        )}

        {mensajeSesion && (
          <div style={{ background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0", padding: "10px 16px", marginBottom: "18px", fontSize: "13px", fontWeight: "700" }}>
            {mensajeSesion}
          </div>
        )}

        <div style={{ background: "#000000", color: "#ffffff", padding: "18px 26px", marginBottom: "28px", fontSize: "14px" }}>
          ¿Tienes un cupón o código de Tarjeta de Regalo?{" "}
          <strong
            onClick={() => setMostrarBarraCupon(!mostrarBarraCupon)}
            style={{ cursor: "pointer", textDecoration: "underline" }}
          >
            Haz clic aquí para introducir tu código
          </strong>
        </div>

        {mostrarBarraCupon && (
          <div style={{ border: "1px solid #e4e4e7", padding: "20px", marginBottom: "20px", background: "#fafafa", display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="text"
              placeholder="Código de cupón o REGALO-..."
              value={codigoCupon}
              onChange={(e) => setCodigoCupon(e.target.value)}
              style={{ ...inputStyle, maxWidth: "320px" }}
            />
            <button
              type="button"
              disabled={validandoTarjeta}
              onClick={manejarAplicarCodigoOCupon}
              style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "11px 22px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
            >
              {validandoTarjeta ? "Validando..." : "Aplicar cupón"}
            </button>
          </div>
        )}

        {alertaTarjeta && (
          <div
            style={{
              padding: "14px 18px",
              marginBottom: "24px",
              fontSize: "13px",
              fontWeight: "700",
              background: alertaTarjeta.tipo === "ok" ? "#ecfdf5" : "#fef2f2",
              color: alertaTarjeta.tipo === "ok" ? "#065f46" : "#991b1b",
              border: `1px solid ${alertaTarjeta.tipo === "ok" ? "#a7f3d0" : "#fecaca"}`
            }}
          >
            {alertaTarjeta.texto}
          </div>
        )}

        {errorFormulario && (
          <div style={{ background: "#fef2f2", color: "#991b1b", border: "1px solid #fecaca", padding: "14px 18px", marginBottom: "24px", fontSize: "13px", fontWeight: "700" }}>
            {errorFormulario}
          </div>
        )}

        <form onSubmit={manejarEnvioPedido} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "44px", alignItems: "start" }}>
          <div>
            <h2 style={{ margin: "0 0 22px 0", fontSize: "24px", fontWeight: "900", textTransform: "uppercase" }}>
              INFORMACIÓN DE <span style={{ color: "#b91c1c" }}>FACTURACIÓN Y ENVÍO</span>
            </h2>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "18px" }}>
              <div>
                <label style={labelStyle}>Nombre <span style={{ color: "#b91c1c" }}>*</span></label>
                <input type="text" placeholder="Ingresa tu nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Apellidos <span style={{ color: "#b91c1c" }}>*</span></label>
                <input type="text" placeholder="Ingresa tus apellidos" value={apellidos} onChange={(e) => setApellidos(e.target.value)} style={inputStyle} />
              </div>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Ud. es... <span style={{ color: "#b91c1c" }}>*</span></label>
              <div style={{ display: "flex", gap: "22px", marginTop: "8px", fontSize: "14px", fontWeight: "700" }}>
                <label style={{ cursor: "pointer" }}>
                  <input type="radio" name="tipo_cliente" checked={tipoCliente === "empresa"} onChange={() => setTipoCliente("empresa")} style={{ marginRight: "6px" }} />
                  Empresa / Negocio
                </label>
                <label style={{ cursor: "pointer" }}>
                  <input type="radio" name="tipo_cliente" checked={tipoCliente === "cliente_final"} onChange={() => setTipoCliente("cliente_final")} style={{ marginRight: "6px" }} />
                  Cliente Final
                </label>
              </div>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Número RUC / Cédula (opcional)</label>
              <input type="text" placeholder="Introduzca el N° RUC o Cédula" value={numeroRuc} onChange={(e) => setNumeroRuc(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Nombre de la Empresa / Bar / Restaurante (opcional)</label>
              <input type="text" placeholder="Nombre comercial del bar, restaurante o empresa" value={nombreEmpresa} onChange={(e) => setNombreEmpresa(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>País / Región <span style={{ color: "#b91c1c" }}>*</span></label>
              <div style={{ fontSize: "14px", fontWeight: "800", color: "#000000", padding: "4px 0" }}>Nicaragua</div>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Departamento <span style={{ color: "#b91c1c" }}>*</span></label>
              <select
                value={departamentoEnvio}
                onChange={(e) => {
                  const dep = e.target.value;
                  setDepartamentoEnvio(dep);
                  if (dep === "Managua") setTipoEnvio("managua");
                  else setTipoEnvio("departamentos");
                }}
                style={inputStyle}
              >
                {DEPARTAMENTOS_NICARAGUA.map((dep) => (
                  <option key={dep} value={dep}>{dep}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Municipio / Ciudad <span style={{ color: "#b91c1c" }}>*</span></label>
              <input type="text" placeholder="Ej. Managua, Distrito I, León, Granada, Masaya..." value={municipioCiudad} onChange={(e) => setMunicipioCiudad(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Dirección exacta <span style={{ color: "#b91c1c" }}>*</span></label>
              <input type="text" placeholder="Barrio, reparto o residencial, calle y número de casa" value={callePrincipal} onChange={(e) => setCallePrincipal(e.target.value)} style={{ ...inputStyle, marginBottom: "10px" }} />
              <input type="text" placeholder="Referencias de ubicación (ej. De los semáforos 2c al norte, portón negro)" value={referenciasUbicacion} onChange={(e) => setReferenciasUbicacion(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Teléfono <span style={{ color: "#b91c1c" }}>*</span></label>
              <input type="tel" placeholder="Ej. +505 8888-1234" value={telefono} onChange={(e) => setTelefono(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: "18px" }}>
              <label style={labelStyle}>Dirección de correo electrónico <span style={{ color: "#b91c1c" }}>*</span></label>
              <input type="email" placeholder="Tu correo electrónico para enviar la factura" value={correoElectronico} onChange={(e) => setCorreoElectronico(e.target.value)} style={inputStyle} />
            </div>

            <div style={{ marginBottom: "20px" }}>
              <label style={{ fontSize: "13px", fontWeight: "700", cursor: "pointer" }}>
                <input type="checkbox" checked={crearCuenta} onChange={(e) => setCrearCuenta(e.target.checked)} style={{ marginRight: "8px" }} />
                ¿Crear una cuenta?
              </label>

              {crearCuenta && (
                <div style={{ marginTop: "10px" }}>
                  <label style={labelStyle}>Contraseña para tu cuenta *</label>
                  <input type="password" placeholder="Crea una contraseña segura" value={claveNuevaCuenta} onChange={(e) => setClaveNuevaCuenta(e.target.value)} style={inputStyle} />
                </div>
              )}
            </div>

            <div style={{ borderTop: "1px solid #b91c1c", paddingTop: "20px", marginBottom: "18px" }}>
              <h3 style={{ margin: "0 0 12px 0", fontSize: "22px", fontWeight: "900", textTransform: "uppercase" }}>
                ENVÍO A <span style={{ color: "#b91c1c" }}>OTRA DIRECCIÓN</span>
              </h3>
              <label style={{ fontSize: "13px", cursor: "pointer" }}>
                <input type="checkbox" checked={enviarOtraDireccion} onChange={(e) => setEnviarOtraDireccion(e.target.checked)} style={{ marginRight: "8px" }} />
                ¿Quieres enviar tu compra a una dirección diferente?
              </label>

              {enviarOtraDireccion && (
                <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "12px", background: "#fafafa", padding: "14px", border: "1px solid #e4e4e7" }}>
                  <div>
                    <label style={labelStyle}>Departamento de entrega *</label>
                    <select value={otroDepartamento} onChange={(e) => setOtroDepartamento(e.target.value)} style={inputStyle}>
                      {DEPARTAMENTOS_NICARAGUA.map((dep) => (
                        <option key={dep} value={dep}>{dep}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={labelStyle}>Municipio / Ciudad de entrega *</label>
                    <input type="text" placeholder="Municipio o ciudad de entrega" value={otroMunicipio} onChange={(e) => setOtroMunicipio(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Dirección exacta de entrega *</label>
                    <input type="text" placeholder="Dirección exacta y referencias donde recibirá el pedido" value={otraCalle} onChange={(e) => setOtraCalle(e.target.value)} style={inputStyle} />
                  </div>
                </div>
              )}
            </div>

            <div style={{ borderBottom: "1px solid #b91c1c", paddingBottom: "22px" }}>
              <div style={{ fontSize: "16px", fontWeight: "600", marginBottom: "10px" }}>Información adicional</div>
              <label style={labelStyle}>Notas del pedido (opcional)</label>
              <textarea rows={3} placeholder="Notas sobre tu pedido, por ejemplo, notas especiales para la entrega." value={notasPedido} onChange={(e) => setNotasPedido(e.target.value)} style={inputStyle} />
            </div>
          </div>

          <div>
            <h3 style={{ margin: "0 0 16px 0", fontSize: "18px", fontWeight: "600", color: "#18181b" }}>Tu pedido</h3>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px", marginBottom: "24px" }}>
              <thead>
                <tr style={{ background: "#f8f8f8", borderBottom: "1px solid #e4e4e7", textAlign: "left" }}>
                  <th style={{ padding: "14px 16px", fontWeight: "800" }}>Producto</th>
                  <th style={{ padding: "14px 16px", fontWeight: "800" }}>Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {carrito.map((item) => (
                  <tr key={item.idProducto} style={{ borderBottom: "1px solid #f1f1f4" }}>
                    <td style={{ padding: "14px 16px" }}>
                      {item.nombre} <strong>&times; {item.cantidad}</strong>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      {`C$ ${(item.precio * item.cantidad).toFixed(2)}`}
                    </td>
                  </tr>
                ))}

                <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                  <th style={{ background: "#fafafa", padding: "14px 16px", textAlign: "left", fontWeight: "800" }}>Subtotal</th>
                  <td style={{ padding: "14px 16px", fontWeight: "800" }}>{`C$ ${subtotal.toFixed(2)}`}</td>
                </tr>

                {descuentoPorcentaje > 0 && (
                  <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                    <th style={{ background: "#fafafa", padding: "14px 16px", textAlign: "left", fontWeight: "800", color: "#059669" }}>
                      {`Descuento (${descuentoPorcentaje}%)`}
                    </th>
                    <td style={{ padding: "14px 16px", fontWeight: "800", color: "#059669" }}>
                      {`- C$ ${montoDescuento.toFixed(2)}`}
                    </td>
                  </tr>
                )}

                {tarjetaAplicada && (
                  <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                    <th style={{ background: "#fafafa", padding: "14px 16px", textAlign: "left", fontWeight: "800", color: "#059669" }}>
                      {`Tarjeta de Regalo (${tarjetaAplicada.codigo})`}
                    </th>
                    <td style={{ padding: "14px 16px", fontWeight: "800", color: "#059669", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>{`- C$ ${descuentoTarjeta.toFixed(2)}`}</span>
                      <button
                        type="button"
                        onClick={quitarTarjetaAplicada}
                        style={{ background: "transparent", border: "none", color: "#b91c1c", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                      >
                        Quitar
                      </button>
                    </td>
                  </tr>
                )}

                <tr style={{ borderBottom: "1px solid #e4e4e7" }}>
                  <th style={{ background: "#fafafa", padding: "14px 16px", textAlign: "left", fontWeight: "800" }}>Envío</th>
                  <td style={{ padding: "14px 16px", lineHeight: "1.8" }}>
                    <label style={{ display: "block", cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="envio_checkout"
                        checked={tipoEnvio === "managua"}
                        onChange={() => {
                          setTipoEnvio("managua");
                          setDepartamentoEnvio("Managua");
                        }}
                        style={{ marginRight: "8px" }}
                      />
                      <span>Envío dentro de Managua: </span>
                      {envioManaguaGratis ? (
                        <strong style={{ color: "#059669" }}>Gratis (C$ 0.00)</strong>
                      ) : (
                        <strong>C$ 150.00</strong>
                      )}
                    </label>
                    <label style={{ display: "block", cursor: "pointer" }}>
                      <input
                        type="radio"
                        name="envio_checkout"
                        checked={tipoEnvio === "departamentos"}
                        onChange={() => setTipoEnvio("departamentos")}
                        style={{ marginRight: "8px" }}
                      />
                      <span>Envío a Departamentos (CargoTrans): </span>
                      <strong>C$ 250.00</strong>
                    </label>
                  </td>
                </tr>

                <tr>
                  <th style={{ background: "#fafafa", padding: "16px", textAlign: "left", fontWeight: "800" }}>Total</th>
                  <td style={{ padding: "16px" }}>
                    <strong style={{ fontSize: "16px", color: "#000000" }}>{`C$ ${totalConTarjeta.toFixed(2)}`}</strong>{" "}
                    <span style={{ fontSize: "12px", color: "#71717a" }}>{`(incluye C$ ${ivaIncluido.toFixed(2)} 15% IVA)`}</span>
                  </td>
                </tr>
              </tbody>
            </table>

            <div style={{ border: "1px solid #e4e4e7", background: "#f8f8f8", marginBottom: "18px" }}>
              <div style={{ padding: "16px", borderBottom: "1px solid #e4e4e7" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <label style={{ fontWeight: "800", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }}>
                    <input type="radio" name="metodo_pago" checked={metodoPago === "tarjeta"} onChange={() => setMetodoPago("tarjeta")} />
                    Pago con Tarjeta de Crédito / Débito
                  </label>
                  <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                    <span style={{ background: "#1a1f71", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 6px", borderRadius: "3px" }}>VISA</span>
                    <span style={{ background: "#eb001b", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 6px", borderRadius: "3px" }}>Mastercard</span>
                    <span style={{ background: "#c8102e", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 6px", borderRadius: "3px" }}>BAC</span>
                    <span style={{ background: "#006341", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 6px", borderRadius: "3px" }}>LAFISE</span>
                    <span style={{ background: "#0033a0", color: "#fff", fontSize: "10px", fontWeight: "900", padding: "3px 6px", borderRadius: "3px" }}>BDF</span>
                  </div>
                </div>

                {metodoPago === "tarjeta" && (
                  <div style={{ background: "#ffffff", padding: "14px", marginTop: "12px", border: "1px solid #e4e4e7" }}>
                    <p style={{ margin: "0 0 10px 0", fontSize: "12px", color: "#3f3f46" }}>
                      Paga con tarjeta de forma segura en Córdobas (C$) en El Rincón del Cocktail.
                    </p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                      <div style={{ gridColumn: "1 / -1" }}>
                        <input type="text" placeholder="Número de tarjeta (16 dígitos)" value={numeroTarjeta} onChange={(e) => setNumeroTarjeta(e.target.value)} style={inputStyle} />
                      </div>
                      <input type="text" placeholder="MM / AA" value={vencimientoTarjeta} onChange={(e) => setVencimientoTarjeta(e.target.value)} style={inputStyle} />
                      <input type="password" placeholder="CVV" value={cvvTarjeta} onChange={(e) => setCvvTarjeta(e.target.value)} style={inputStyle} />
                    </div>
                  </div>
                )}
              </div>

              <div style={{ padding: "16px", borderBottom: "1px solid #e4e4e7" }}>
                <label style={{ fontWeight: "700", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }}>
                  <input type="radio" name="metodo_pago" checked={metodoPago === "transferencia"} onChange={() => setMetodoPago("transferencia")} />
                  Transferencia Bancaria Nacional (C$)
                </label>

                {metodoPago === "transferencia" && (
                  <div style={{ background: "#ffffff", padding: "14px", marginTop: "12px", border: "1px solid #e4e4e7", fontSize: "12px", lineHeight: "1.7" }}>
                    <div style={{ marginBottom: "6px" }}>
                      <strong>Selecciona el banco destino en Córdobas (C$):</strong>
                    </div>
                    <select value={bancoSeleccionado} onChange={(e) => setBancoSeleccionado(e.target.value)} style={{ ...inputStyle, marginBottom: "12px" }}>
                      <option value="BAC Credomatic">BAC Credomatic — Cta C$: 366-789012-4</option>
                      <option value="Banco LAFISE Bancentro">Banco LAFISE — Cta C$: 105-204589-1</option>
                      <option value="Banpro Grupo Promerica">Banpro — Cta C$: 1002-0400-558899</option>
                      <option value="BDF">BDF — Cta C$: 201-556677-8</option>
                    </select>

                    <label style={labelStyle}>
                      Número de referencia o comprobante bancario <span style={{ color: "#b91c1c" }}>*</span>
                    </label>
                    <input
                      type="text"
                      required={metodoPago === "transferencia"}
                      placeholder="Ingresa el N° de referencia o comprobante (obligatorio)"
                      value={referenciaTransferencia}
                      onChange={(e) => setReferenciaTransferencia(e.target.value)}
                      style={{
                        ...inputStyle,
                        borderColor: !referenciaTransferencia.trim() ? "#b91c1c" : "#71717a"
                      }}
                    />
                  </div>
                )}
              </div>

              <div style={{ padding: "16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <label style={{ fontWeight: "700", fontSize: "14px", cursor: "pointer", display: "flex", alignItems: "center", gap: "8px" }}>
                  <input type="radio" name="metodo_pago" checked={metodoPago === "paypal"} onChange={() => setMetodoPago("paypal")} />
                  PayPal
                </label>
                <span style={{ background: "#003087", color: "#ffffff", fontSize: "11px", fontWeight: "900", padding: "3px 8px", borderRadius: "3px" }}>
                  PayPal
                </span>
              </div>
            </div>

            <div style={{ fontSize: "13px", color: "#27272a", lineHeight: "1.6", marginBottom: "18px" }}>
              <label style={{ display: "block", fontWeight: "700", marginBottom: "10px", cursor: "pointer" }}>
                <input type="checkbox" checked={recibirCorreos} onChange={(e) => setRecibirCorreos(e.target.checked)} style={{ marginRight: "8px" }} />
                Me gustaría recibir correos electrónicos exclusivos con descuentos e información de productos
              </label>

              <p style={{ margin: "0 0 12px 0", fontSize: "12px", color: "#52525b" }}>
                Tus datos personales se utilizarán para procesar tu pedido, mejorar tu experiencia en esta web y otros propósitos descritos en nuestra <span style={{ color: "#b91c1c" }}>política de privacidad</span>.
              </p>

              <label style={{ display: "block", fontWeight: "700", cursor: "pointer" }}>
                <input type="checkbox" checked={aceptaTerminos} onChange={(e) => setAceptaTerminos(e.target.checked)} style={{ marginRight: "8px" }} />
                He leído y estoy de acuerdo con los <span style={{ color: "#b91c1c" }}>términos y condiciones</span> de la web <span style={{ color: "#b91c1c" }}>*</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={enviandoOrden}
              style={{
                width: "100%",
                background: "#b91c1c",
                color: "#ffffff",
                border: "none",
                padding: "16px",
                fontSize: "16px",
                fontWeight: "700",
                cursor: enviandoOrden ? "not-allowed" : "pointer",
                marginBottom: "10px"
              }}
            >
              {enviandoOrden ? "Procesando pedido en SQL Server..." : "Realizar el pedido"}
            </button>

            <button
              type="button"
              onClick={() =>
                onDescargarCotizacionPdf({
                  empresa: nombreEmpresa.trim() || `${nombre.trim()} ${apellidos.trim()}`.trim() || "Cliente ERDC",
                  ruc: numeroRuc.trim(),
                  calle: callePrincipal.trim() || "Managua",
                  referencias: referenciasUbicacion.trim(),
                  municipio: municipioCiudad.trim() || "Managua",
                  departamento: departamentoEnvio
                })
              }
              style={{
                width: "100%",
                background: "#18181b",
                color: "#ffffff",
                border: "none",
                padding: "12px",
                fontSize: "13px",
                fontWeight: "700",
                cursor: "pointer"
              }}
            >
              Descargar Proforma / Cotización en PDF
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}