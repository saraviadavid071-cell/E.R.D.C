import React, { useState, useEffect } from "react";

export default function SeccionTarjetasUsuario({
  usuarioId,
  apiUrl = "https://localhost:7064"
}) {
  const [tarjetas, setTarjetas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [codigoCopiado, setCodigoCopiado] = useState("");

  useEffect(() => {
    if (!usuarioId) {
      setTarjetas([]);
      setCargando(false);
      return;
    }

    const cargarTarjetas = async () => {
      setCargando(true);
      try {
        const resp = await fetch(`${apiUrl}/api/tarjetasregalo/usuario/${usuarioId}`, {
          cache: "no-store"
        });
        if (resp.ok) {
          const data = await resp.json();
          setTarjetas(Array.isArray(data) ? data : []);
        } else {
          setTarjetas([]);
        }
      } catch {
        setTarjetas([]);
      } finally {
        setCargando(false);
      }
    };

    cargarTarjetas();
  }, [usuarioId, apiUrl]);

  const copiarCodigo = async (codigo) => {
    try {
      await navigator.clipboard.writeText(codigo);
      setCodigoCopiado(codigo);
      setTimeout(() => setCodigoCopiado(""), 2200);
    } catch {
      window.prompt("Copia tu código de tarjeta de regalo:", codigo);
    }
  };

  const formatearFecha = (fechaIso) => {
    if (!fechaIso) return "—";
    return new Date(fechaIso).toLocaleDateString("es-NI", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  };

  if (cargando) {
    return <p style={{ color: "#52525b" }}>Cargando tus tarjetas de regalo...</p>;
  }

  if (tarjetas.length === 0) {
    return (
      <div
        style={{
          background: "#18181b",
          color: "#ffffff",
          padding: "18px 22px",
          borderRadius: "4px",
          fontSize: "14px"
        }}
      >
        Aún no tienes tarjetas de regalo disponibles. Cuando tu compra de una Tarjeta de Regalo sea marcada como{" "}
        <strong>Pagado</strong>, tu código aparecerá aquí automáticamente.
      </div>
    );
  }

  return (
    <div>
      <p style={{ margin: "0 0 16px 0", fontSize: "14px", color: "#52525b" }}>
        Copia el código de tu tarjeta y pégalo en la casilla de <strong>Código de cupón</strong> en el carrito o checkout.
        Recuerda que el subtotal de tu compra debe ser igual o mayor al monto de la tarjeta.
      </p>

      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "14px" }}>
          <thead>
            <tr style={{ background: "#f4f4f5", borderBottom: "2px solid #e4e4e7", textAlign: "left" }}>
              <th style={{ padding: "12px" }}>Código</th>
              <th style={{ padding: "12px" }}>Monto (C$)</th>
              <th style={{ padding: "12px" }}>Fecha de compra</th>
              <th style={{ padding: "12px" }}>Estado</th>
              <th style={{ padding: "12px" }}>Acción</th>
            </tr>
          </thead>
          <tbody>
            {tarjetas.map((t) => {
              const disponible = (t.estado || "").toLowerCase() === "disponible";
              return (
                <tr key={t.idTarjeta} style={{ borderBottom: "1px solid #e4e4e7" }}>
                  <td style={{ padding: "12px", fontFamily: "monospace", fontWeight: "800", fontSize: "15px", color: "#18181b" }}>
                    {t.codigo}
                  </td>
                  <td style={{ padding: "12px", fontWeight: "700" }}>
                    C$ {Number(t.monto || 0).toLocaleString("en-US", { minimumFractionDigits: 2 })}
                  </td>
                  <td style={{ padding: "12px", color: "#52525b" }}>
                    {formatearFecha(t.fechaCompra)}
                  </td>
                  <td style={{ padding: "12px" }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "12px",
                        fontWeight: "700",
                        background: disponible ? "#dcfce7" : "#e4e4e7",
                        color: disponible ? "#166534" : "#52525b"
                      }}
                    >
                      {t.estado}
                    </span>
                  </td>
                  <td style={{ padding: "12px" }}>
                    <button
                      type="button"
                      disabled={!disponible}
                      onClick={() => copiarCodigo(t.codigo)}
                      style={{
                        background: codigoCopiado === t.codigo ? "#166534" : "#b91c1c",
                        color: "#ffffff",
                        border: "none",
                        padding: "7px 14px",
                        borderRadius: "4px",
                        fontSize: "12px",
                        fontWeight: "700",
                        cursor: disponible ? "pointer" : "not-allowed",
                        opacity: disponible ? 1 : 0.45
                      }}
                    >
                      {codigoCopiado === t.codigo ? "¡Copiado!" : "Copiar código"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}