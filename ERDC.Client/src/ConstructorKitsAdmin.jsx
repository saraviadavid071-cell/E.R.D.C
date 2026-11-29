import React, { useState } from "react";

export default function ConstructorKitsAdmin({
  productos = [],
  categorias = [],
  apiUrl = "https://localhost:7064",
  onKitCreado
}) {
  const [nombreKit, setNombreKit] = useState("");
  const [skuManual, setSkuManual] = useState("");
  const [imagenPortada, setImagenPortada] = useState("");
  const [nombreArchivo, setNombreArchivo] = useState("");
  const [descripcionKit, setDescripcionKit] = useState("");
  const [productoSeleccionadoId, setProductoSeleccionadoId] = useState("");
  const [cantidadComponente, setCantidadComponente] = useState("");
  const [componentesKit, setComponentesKit] = useState([]);
  const [guardandoKit, setGuardandoKit] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState(null);

  const productosNormales = productos.filter(
    (p) =>
      !String(p.sku || "").toUpperCase().startsWith("KIT-") &&
      String(p.categoria || "").toLowerCase() !== "promociones"
  );

  const generarSkuAutomatico = (nombreActual) => {
    const limpio = String(nombreActual || "PROMO")
      .toUpperCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Z0-9\s]/g, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .join("-");
    const correlativo = 40 + productos.filter((p) => String(p.sku || "").startsWith("KIT-")).length + 1;
    return `KIT-${correlativo}-${limpio || "PROMO"}`;
  };

  const skuFinal = skuManual.trim() !== "" ? skuManual.trim().toUpperCase() : generarSkuAutomatico(nombreKit);

  const manejarArchivoImagen = (e) => {
    e.stopPropagation();
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    setNombreArchivo(archivo.name);
    const lector = new FileReader();
    lector.onload = (evento) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxDim = 450;
        let ancho = img.width;
        let alto = img.height;

        if (ancho > alto && ancho > maxDim) {
          alto = Math.round((alto * maxDim) / ancho);
          ancho = maxDim;
        } else if (alto > maxDim) {
          ancho = Math.round((ancho * maxDim) / alto);
          alto = maxDim;
        }

        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, ancho, alto);
        ctx.drawImage(img, 0, 0, ancho, alto);

        setImagenPortada(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(evento.target?.result || "");
    };
    lector.readAsDataURL(archivo);
  };

  const agregarComponente = () => {
    const idNum = Number(productoSeleccionadoId);
    const prod = productosNormales.find((p) => p.idProducto === idNum);
    if (!prod) return;

    const cant = Math.max(1, Number(cantidadComponente) || 1);
    setComponentesKit((prev) => {
      const existe = prev.find((item) => item.idProducto === prod.idProducto);
      if (existe) {
        return prev.map((item) =>
          item.idProducto === prod.idProducto ? { ...item, cantidad: item.cantidad + cant } : item
        );
      }
      return [
        ...prev,
        {
          idProducto: prod.idProducto,
          sku: prod.sku,
          nombre: prod.nombre,
          precioUnitario: Number(prod.precio),
          stockDisponible: Number(prod.stock),
          cantidad: cant
        }
      ];
    });
    setProductoSeleccionadoId("");
    setCantidadComponente("");
  };

  const quitarComponente = (idProd) => {
    setComponentesKit((prev) => prev.filter((c) => c.idProducto !== idProd));
  };

  const precioOriginalSuma = componentesKit.reduce(
    (acc, item) => acc + item.precioUnitario * item.cantidad,
    0
  );
  const descuentoAutomatico = Math.round(precioOriginalSuma * 0.1 * 100) / 100;
  const precioFinalKit = Math.max(0, Math.round((precioOriginalSuma - descuentoAutomatico) * 100) / 100);

  const stockMaximoPosible =
    componentesKit.length > 0
      ? Math.min(
          ...componentesKit.map((c) => Math.floor(Math.max(0, c.stockDisponible) / Math.max(1, c.cantidad)))
        )
      : 0;

  const asegurarCategoriaPromociones = async () => {
    const existente = categorias.find(
      (c) => String(c.nombre || "").trim().toLowerCase() === "promociones"
    );
    if (existente) return existente.idCategoria;

    const resp = await fetch(`${apiUrl}/api/admin/categorias`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: "Promociones",
        descripcion: "Kits promocionales armados con inventario real"
      })
    });
    if (resp.ok) {
      const data = await resp.json();
      return data.idCategoria;
    }
    return categorias[0]?.idCategoria || 1;
  };

  const guardarKitPromocional = async (e) => {
    e.preventDefault();
    if (!nombreKit.trim()) {
      setMensajeEstado({ tipo: "error", texto: "Ingresa el nombre de la promoción." });
      return;
    }
    if (componentesKit.length === 0) {
      setMensajeEstado({ tipo: "error", texto: "Añade al menos un producto real del inventario al kit." });
      return;
    }

    setGuardandoKit(true);
    setMensajeEstado(null);

    try {
      const idCatPromociones = await asegurarCategoriaPromociones();
      const resumenItems = componentesKit.map((c) => `${c.cantidad}x ${c.nombre}`).join(" | ");
      const textoDescripcion = descripcionKit.trim()
        ? `Incluye: ${resumenItems} || ${descripcionKit.trim()}`
        : `Incluye: ${resumenItems}`;

      const resp = await fetch(`${apiUrl}/api/admin/productos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idCategoria: idCatPromociones,
          sku: skuFinal,
          nombre: nombreKit.trim(),
          descripcion: textoDescripcion,
          precio: precioFinalKit,
          stockInicial: Math.max(1, stockMaximoPosible),
          imagenUrl: imagenPortada || null
        })
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.mensaje || "No se pudo guardar la promoción en SQL Server.");
      }

      const metadatosGuardados = JSON.parse(localStorage.getItem("erdc_kits_meta") || "{}");
      metadatosGuardados[skuFinal] = {
        sku: skuFinal,
        categoria: "Promociones",
        precioOriginal: precioOriginalSuma,
        precioFinal: precioFinalKit,
        imagenUrl: imagenPortada || "",
        descripcionLarga: descripcionKit.trim(),
        itemsIncluidos: componentesKit.map((c) => ({
          idProducto: c.idProducto,
          cantidad: c.cantidad,
          nombre: c.nombre
        }))
      };
      localStorage.setItem("erdc_kits_meta", JSON.stringify(metadatosGuardados));

      setMensajeEstado({
        tipo: "ok",
        texto: `Promoción "${nombreKit.trim()}" guardada en SQL Server con SKU ${skuFinal}.`
      });

      setNombreKit("");
      setSkuManual("");
      setImagenPortada("");
      setNombreArchivo("");
      setDescripcionKit("");
      setComponentesKit([]);

      if (onKitCreado) await onKitCreado();
    } catch (err) {
      setMensajeEstado({ tipo: "error", texto: err.message });
    } finally {
      setGuardandoKit(false);
    }
  };

  const labelStyle = { display: "block", fontSize: "12px", fontWeight: "700", color: "#27272a", marginBottom: "6px" };
  const inputStyle = { width: "100%", padding: "10px 12px", border: "1px solid #d4d4d8", borderRadius: "6px", fontSize: "13px", background: "#ffffff" };

  return (
    <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "28px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "16px", marginBottom: "22px", flexWrap: "wrap", gap: "12px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "19px", fontWeight: "800", color: "#18181b" }}>
            Constructor de Kits y Promociones
          </h2>
          <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#52525b" }}>
            Crea paquetes con productos reales de tu inventario en SQL Server. El sistema aplica 10% de descuento automático y asigna la categoría <strong>Promociones</strong>.
          </p>
        </div>
        <div style={{ background: "#fef2f2", color: "#b91c1c", border: "1px solid #fecaca", padding: "8px 14px", borderRadius: "6px", fontSize: "13px", fontWeight: "700" }}>
          SKU sugerido: {skuFinal}
        </div>
      </div>

      {mensajeEstado && (
        <div style={{ padding: "12px 16px", borderRadius: "6px", marginBottom: "20px", fontSize: "13px", fontWeight: "600", background: mensajeEstado.tipo === "ok" ? "#ecfdf5" : "#fef2f2", color: mensajeEstado.tipo === "ok" ? "#065f46" : "#991b1b", border: `1px solid ${mensajeEstado.tipo === "ok" ? "#a7f3d0" : "#fecaca"}` }}>
          {mensajeEstado.texto}
        </div>
      )}

      <form onSubmit={guardarKitPromocional}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "24px" }}>
          {/* Columna Izquierda: Datos generales de la promoción */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label style={labelStyle}>Nombre de la promoción o kit *</label>
              <input
                type="text"
                placeholder="Ej: KIT CAFES ESPECIALES"
                value={nombreKit}
                onChange={(e) => setNombreKit(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>Código SKU del kit (opcional, se genera automático)</label>
              <input
                type="text"
                placeholder="Ej: KIT-41-KIT-CAFE"
                value={skuManual}
                onChange={(e) => setSkuManual(e.target.value)}
                style={{ ...inputStyle, fontFamily: "monospace" }}
              />
            </div>

            <div>
              <label style={labelStyle}>Imagen de portada (URL o archivo desde tu PC)</label>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Pega un enlace https://... o usa el botón Elegir imagen"
                  value={imagenPortada.startsWith("data:") ? "" : imagenPortada}
                  onChange={(e) => {
                    setNombreArchivo("");
                    setImagenPortada(e.target.value);
                  }}
                  style={inputStyle}
                />
                <label style={{ background: "#18181b", color: "#ffffff", padding: "10px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer", whiteSpace: "nowrap" }}>
                  Elegir imagen
                  <input type="file" accept="image/*" onChange={manejarArchivoImagen} style={{ display: "none" }} />
                </label>
              </div>
              {nombreArchivo && (
                <div style={{ marginTop: "6px", fontSize: "12px", color: "#059669", fontWeight: "600" }}>
                  Imagen cargada: {nombreArchivo}
                </div>
              )}
            </div>

            <div>
              <label style={labelStyle}>Descripción comercial de la promoción</label>
              <textarea
                rows={4}
                placeholder="Ej: Pack profesional configurado para ofrecer variedad y optimizar el servicio diario de tu barra..."
                value={descripcionKit}
                onChange={(e) => setDescripcionKit(e.target.value)}
                style={inputStyle}
              />
            </div>
          </div>

          {/* Columna Derecha: Selección de productos reales del inventario */}
          <div style={{ background: "#fafafa", border: "1px solid #e4e4e7", borderRadius: "8px", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
            <div>
              <h4 style={{ margin: "0 0 14px 0", fontSize: "14px", fontWeight: "800", color: "#18181b" }}>
                Artículos incluidos en el kit (Stock Real SQL Server)
              </h4>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 110px auto", gap: "10px", alignItems: "end", marginBottom: "18px" }}>
                <div>
                  <label style={labelStyle}>Producto del inventario</label>
                  <select
                    value={productoSeleccionadoId}
                    onChange={(e) => setProductoSeleccionadoId(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="">Selecciona un producto...</option>
                    {productosNormales.map((p) => (
                      <option key={p.idProducto} value={p.idProducto}>
                        {p.nombre} - C$ {Number(p.precio).toFixed(2)} (Stock: {p.stock})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={labelStyle}>Cantidad</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ej: 1"
                    value={cantidadComponente}
                    onChange={(e) => setCantidadComponente(e.target.value)}
                    style={{ ...inputStyle, textAlign: "center" }}
                  />
                </div>

                <button
                  type="button"
                  onClick={agregarComponente}
                  style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "10px 16px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer", height: "40px" }}
                >
                  Añadir al kit
                </button>
              </div>

              {componentesKit.length === 0 ? (
                <div style={{ padding: "24px", textAlign: "center", color: "#71717a", fontSize: "13px", border: "1px dashed #d4d4d8", borderRadius: "6px" }}>
                  Aún no has agregado utensilios a este kit.
                </div>
              ) : (
                <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "6px", padding: "12px", marginBottom: "16px" }}>
                  {componentesKit.map((item) => (
                    <div key={item.idProducto} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 4px", borderBottom: "1px solid #f4f4f5", fontSize: "13px" }}>
                      <span>
                        <strong>{item.cantidad}x</strong> {item.nombre}
                      </span>
                      <button
                        type="button"
                        onClick={() => quitarComponente(item.idProducto)}
                        style={{ background: "#fee2e2", color: "#991b1b", border: "none", padding: "4px 10px", borderRadius: "4px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "8px", padding: "14px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", marginBottom: "6px", color: "#52525b" }}>
                <span>Suma original de productos:</span>
                <span style={{ textDecoration: "line-through", fontWeight: "700" }}>C$ {precioOriginalSuma.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: "800", color: "#b91c1c", marginBottom: "8px" }}>
                <span>Precio final promoción:</span>
                <span>C$ {precioFinalKit.toFixed(2)}</span>
              </div>
              <div style={{ fontSize: "12px", color: "#71717a", marginBottom: "14px" }}>
                Disponibilidad máxima según stock actual: <strong>{stockMaximoPosible} kits</strong>
              </div>

              <button
                type="submit"
                disabled={guardandoKit}
                style={{ width: "100%", background: "#18181b", color: "#ffffff", border: "none", padding: "12px", borderRadius: "6px", fontSize: "14px", fontWeight: "800", cursor: guardandoKit ? "not-allowed" : "pointer" }}
              >
                {guardandoKit ? "Guardando promoción en SQL Server..." : "Guardar Promoción"}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}