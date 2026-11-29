import React, { useState, useEffect, useRef } from "react";
import IlustracionProducto from "./ImagenesProducto";

function PortadaKit({ kit, altura = "240px" }) {
  if (kit.imagenUrl) {
    return (
      <div style={{ width: "100%", height: altura, background: "#fafafa", border: "1px solid #e4e4e7", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        <img src={kit.imagenUrl} alt={kit.nombre} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
      </div>
    );
  }
  return (
    <div style={{ width: "100%", height: altura, background: "linear-gradient(135deg, #18181b 0%, #27272a 100%)", color: "#ffffff", display: "flex", flexDirection: "column", justifyContent: "center", padding: "24px", position: "relative" }}>
      <div style={{ fontSize: "22px", fontWeight: "900", color: "#f97316", textTransform: "uppercase", lineHeight: "1.15" }}>
        {kit.nombre}
      </div>
      <div style={{ fontSize: "11px", fontWeight: "800", color: "#ffffff", marginTop: "6px", letterSpacing: "0.6px" }}>
        EL RINCÓN DEL COCKTAIL
      </div>
      <div style={{ position: "absolute", right: "14px", bottom: "10px", width: "70px", height: "85px", opacity: 0.85 }}>
        <IlustracionProducto sku="HR-SHK-028" />
      </div>
    </div>
  );
}

export default function VistaPromociones({
  productos = [],
  kitInicialSeleccionado = null,
  onLimpiarKitInicial,
  onAgregarAlCarrito,
  onIrACarrito,
  onIrACatalogo
}) {
  const [kitActivo, setKitActivo] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [bannerLocal, setBannerLocal] = useState(null);
  const [mostrarBarraSuperior, setMostrarBarraSuperior] = useState(false);
  const [busquedaPromo, setBusquedaPromo] = useState("");
  const [precioMaximo, setPrecioMaximo] = useState(15000);
  const botonAgregarRef = useRef(null);

  const metadatosLocal = JSON.parse(localStorage.getItem("erdc_kits_meta") || "{}");

  // Extrae los componentes reales del kit (desde metadatos o desde el texto "Incluye: 1x Nombre | ...")
  const resolverComponentesReales = (p, meta) => {
    if (Array.isArray(meta.itemsIncluidos) && meta.itemsIncluidos.length > 0) {
      return meta.itemsIncluidos;
    }
    const lista = [];
    if (p.descripcion) {
      const parteIncluye = String(p.descripcion).split("||")[0].replace(/^Incluye:\s*/i, "");
      const fragmentos = parteIncluye.split("|").map((s) => s.trim()).filter(Boolean);
      fragmentos.forEach((frag) => {
        const match = frag.match(/^(\d+)\s*x?\s+(.+)$/i);
        if (match) {
          const cant = Number(match[1]) || 1;
          const nom = match[2].trim().toLowerCase();
          const prodEncontrado = productos.find(
            (prod) => String(prod.nombre || "").trim().toLowerCase() === nom
          );
          if (prodEncontrado) {
            lista.push({
              idProducto: prodEncontrado.idProducto,
              cantidad: cant,
              nombre: prodEncontrado.nombre
            });
          }
        }
      });
    }
    return lista;
  };

  const kitsPromocionales = productos
    .filter(
      (p) =>
        String(p.categoria || "").trim().toLowerCase() === "promociones" ||
        String(p.sku || "").trim().toUpperCase().startsWith("KIT-")
    )
    .map((p) => {
      const meta = metadatosLocal[p.sku] || {};
      const precioFinal = Number(p.precio) || 0;
      const precioOriginal = meta.precioOriginal
        ? Number(meta.precioOriginal)
        : Math.round((precioFinal / 0.9) * 100) / 100;

      const componentesReales = resolverComponentesReales(p, meta);

      let listaArticulos = [];
      if (componentesReales.length > 0) {
        listaArticulos = componentesReales.map((i) => `${i.cantidad} ${i.nombre}`);
      } else if (p.descripcion) {
        const parteIncluye = String(p.descripcion).split("||")[0].replace(/^Incluye:\s*/i, "");
        listaArticulos = parteIncluye.split("|").map((s) => s.trim()).filter(Boolean);
      }

      // Calculamos el stock disponible según los componentes reales y el registro del kit
      let stockDisponibleKit = Number(p.stock) > 0 ? Number(p.stock) : 10;
      if (componentesReales.length > 0) {
        const limitesPorComponente = componentesReales.map((comp) => {
          const prodReal = productos.find((item) => item.idProducto === comp.idProducto);
          if (!prodReal) return 10;
          return Math.floor(Math.max(0, Number(prodReal.stock)) / Math.max(1, Number(comp.cantidad)));
        });
        stockDisponibleKit = Math.min(stockDisponibleKit, ...limitesPorComponente);
      }

      const textoComercial =
        meta.descripcionLarga ||
        (String(p.descripcion || "").includes("||")
          ? String(p.descripcion).split("||")[1].trim()
          : `Añade un toque distintivo a tu barra con el ${p.nombre} de El Rincón del Cocktail.`);

      return {
        ...p,
        categoria: "Promociones",
        imagenUrl: p.imagenUrl || meta.imagenUrl || "",
        precioOriginal,
        precioFinal,
        stock: stockDisponibleKit,
        listaArticulos,
        textoComercial,
        componentesReales
      };
    });

  useEffect(() => {
    if (kitInicialSeleccionado) {
      const encontrado = kitsPromocionales.find(
        (k) => k.idProducto === kitInicialSeleccionado.idProducto || k.sku === kitInicialSeleccionado.sku
      );
      if (encontrado) {
        setKitActivo(encontrado);
        setCantidad(1);
      }
      if (onLimpiarKitInicial) onLimpiarKitInicial();
    }
  }, [kitInicialSeleccionado, productos.length]);

  // Mantiene actualizado el kitActivo cuando se recarga el stock desde SQL Server
  useEffect(() => {
    if (kitActivo) {
      const actualizado = kitsPromocionales.find((k) => k.idProducto === kitActivo.idProducto);
      if (actualizado) setKitActivo(actualizado);
    }
  }, [productos]);

  useEffect(() => {
    const onScroll = () => {
      if (!botonAgregarRef.current || !kitActivo) {
        setMostrarBarraSuperior(false);
        return;
      }
      const rect = botonAgregarRef.current.getBoundingClientRect();
      setMostrarBarraSuperior(rect.bottom < 0);
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [kitActivo]);

  const ejecutarAgregarKit = (kitObjetivo, unidades) => {
    if (!kitObjetivo) return;
    if (kitObjetivo.stock <= 0) {
      alert(`La promoción "${kitObjetivo.nombre}" no tiene stock suficiente en almacén.`);
      return;
    }
    const cantFinal = Math.max(1, Math.min(kitObjetivo.stock, Number(unidades) || 1));

    const exito = onAgregarAlCarrito({
      idProducto: kitObjetivo.idProducto,
      sku: kitObjetivo.sku,
      nombre: kitObjetivo.nombre,
      descripcion: kitObjetivo.descripcion,
      imagenUrl: kitObjetivo.imagenUrl || "",
      precio: kitObjetivo.precioFinal,
      stock: kitObjetivo.stock,
      cantidadElegida: cantFinal,
      esKit: true,
      componentesReales: kitObjetivo.componentesReales || []
    });

    if (exito !== false) {
      setBannerLocal({ nombre: kitObjetivo.nombre, cantidad: cantFinal });
      setCantidad(1);
    }
  };

  // VISTA INTERNA DE LA PROMOCIÓN (DETALLE DEL KIT)
  if (kitActivo) {
    const otrosKits = kitsPromocionales.filter((k) => k.idProducto !== kitActivo.idProducto).slice(0, 4);

    return (
      <div style={{ background: "#ffffff", minHeight: "80vh" }}>
        {mostrarBarraSuperior && (
          <div style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 1200, background: "#ffffff", borderBottom: "1px solid #e4e4e7", padding: "10px 36px", display: "flex", justifyContent: "space-between", alignItems: "center", boxShadow: "0 4px 12px rgba(0,0,0,0.08)" }}>
            <strong style={{ fontSize: "14px", color: "#18181b" }}>{kitActivo.nombre}</strong>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <span style={{ textDecoration: "line-through", color: "#71717a", fontSize: "13px" }}>
                C$ {kitActivo.precioOriginal.toFixed(2)}
              </span>
              <strong style={{ fontSize: "15px", color: "#18181b" }}>
                C$ {kitActivo.precioFinal.toFixed(2)}
              </strong>
              <div style={{ display: "flex", border: "1px solid #d4d4d8" }}>
                <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} style={{ width: "32px", height: "34px", background: "#fff", border: "none", cursor: "pointer" }}>-</button>
                <span style={{ width: "36px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "13px", fontWeight: "700" }}>{cantidad}</span>
                <button type="button" onClick={() => setCantidad((c) => Math.min(kitActivo.stock || 99, c + 1))} style={{ width: "32px", height: "34px", background: "#fff", border: "none", cursor: "pointer" }}>+</button>
              </div>
              <button
                type="button"
                onClick={() => ejecutarAgregarKit(kitActivo, cantidad)}
                style={{ background: "#b91c1c", color: "#fff", border: "none", padding: "9px 18px", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
              >
                Añadir al carrito
              </button>
            </div>
          </div>
        )}

        <div style={{ background: "#111113", color: "#ffffff", padding: "52px 24px", textAlign: "center" }}>
          <h1 style={{ margin: "0 0 10px 0", fontSize: "34px", fontWeight: "900", textTransform: "uppercase" }}>
            {kitActivo.nombre}
          </h1>
          <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
            <span onClick={onIrACatalogo} style={{ cursor: "pointer" }}>Inicio / Tienda</span>
            {" / "}
            <span onClick={() => { setKitActivo(null); setBannerLocal(null); }} style={{ cursor: "pointer" }}>Promociones</span>
            {" / "}
            <strong style={{ color: "#ffffff" }}>{kitActivo.nombre}</strong>
          </div>
        </div>

        <div style={{ maxWidth: "1120px", margin: "0 auto", padding: "36px 24px" }}>
          {bannerLocal && (
            <div style={{ background: "#000000", color: "#ffffff", padding: "16px 24px", marginBottom: "26px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>“{bannerLocal.nombre}” se ha añadido a tu carrito.</span>
              <button type="button" onClick={onIrACarrito} style={{ background: "transparent", border: "none", color: "#ffffff", fontWeight: "700", cursor: "pointer" }}>
                Ver carrito &gt;
              </button>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))", gap: "42px", alignItems: "start" }}>
            <PortadaKit kit={kitActivo} altura="410px" />

            <div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "14px", marginBottom: "14px" }}>
                <span style={{ fontSize: "22px", color: "#71717a", textDecoration: "line-through", fontWeight: "700" }}>
                  C$ {kitActivo.precioOriginal.toFixed(2)}
                </span>
                <span style={{ fontSize: "32px", color: "#18181b", fontWeight: "900" }}>
                  C$ {kitActivo.precioFinal.toFixed(2)}
                </span>
              </div>

              <div style={{ fontSize: "13px", fontWeight: "700", color: kitActivo.stock > 0 ? "#059669" : "#dc2626", marginBottom: "16px" }}>
                {kitActivo.stock > 0 ? `Disponibilidad inmediata (${kitActivo.stock} kits armables en stock)` : "Sin stock disponible"}
              </div>

              <div style={{ fontSize: "14px", fontWeight: "700", color: "#27272a", marginBottom: "10px" }}>
                El kit incluye
              </div>

              <ul style={{ margin: "0 0 24px 20px", padding: 0, fontSize: "14px", color: "#3f3f46", lineHeight: "1.8" }}>
                {kitActivo.listaArticulos.length > 0 ? (
                  kitActivo.listaArticulos.map((linea, idx) => <li key={idx}>{linea}</li>)
                ) : (
                  <li>Paquete promocional configurado con utensilios de barra</li>
                )}
              </ul>

              <div ref={botonAgregarRef} style={{ display: "flex", gap: "12px", alignItems: "center", paddingBottom: "22px", borderBottom: "1px solid #e4e4e7", marginBottom: "16px" }}>
                <div style={{ display: "flex", border: "1px solid #d4d4d8" }}>
                  <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} style={{ width: "38px", height: "42px", background: "#fff", border: "none", cursor: "pointer" }}>-</button>
                  <span style={{ width: "44px", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "700" }}>{cantidad}</span>
                  <button type="button" onClick={() => setCantidad((c) => Math.min(kitActivo.stock || 99, c + 1))} style={{ width: "38px", height: "42px", background: "#fff", border: "none", cursor: "pointer" }}>+</button>
                </div>

                <button
                  type="button"
                  disabled={kitActivo.stock <= 0}
                  onClick={() => ejecutarAgregarKit(kitActivo, cantidad)}
                  style={{
                    background: kitActivo.stock <= 0 ? "#a1a1aa" : "#b91c1c",
                    color: "#ffffff",
                    border: "none",
                    padding: "0 26px",
                    height: "42px",
                    fontSize: "13px",
                    fontWeight: "800",
                    cursor: kitActivo.stock <= 0 ? "not-allowed" : "pointer"
                  }}
                >
                  AÑADIR AL CARRITO
                </button>
              </div>

              <div style={{ fontSize: "12px", color: "#52525b", lineHeight: "1.9", marginBottom: "24px" }}>
                <div>SKU: <strong style={{ color: "#18181b" }}>{kitActivo.sku}</strong></div>
                <div>
                  Categoría:{" "}
                  <span onClick={() => setKitActivo(null)} style={{ color: "#b91c1c", cursor: "pointer", fontWeight: "700" }}>
                    Promociones
                  </span>
                </div>
              </div>

              <div>
                <div style={{ display: "inline-block", border: "1px solid #e4e4e7", padding: "9px 20px", fontSize: "13px", fontWeight: "800", color: "#b91c1c", marginBottom: "14px" }}>
                  Descripción
                </div>
                <h3 style={{ margin: "0 0 10px 0", fontSize: "18px", fontWeight: "900" }}>DESCRIPCIÓN</h3>
                <p style={{ fontSize: "14px", color: "#3f3f46", lineHeight: "1.7" }}>{kitActivo.textoComercial}</p>
              </div>
            </div>
          </div>

          {otrosKits.length > 0 && (
            <div style={{ marginTop: "50px", borderTop: "1px solid #e4e4e7", paddingTop: "32px" }}>
              <h3 style={{ fontSize: "19px", fontWeight: "900", marginBottom: "20px" }}>PRODUCTOS RELACIONADOS</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: "22px" }}>
                {otrosKits.map((otro) => (
                  <div key={otro.idProducto} onClick={() => { setKitActivo(otro); setCantidad(1); setBannerLocal(null); window.scrollTo(0, 0); }} style={{ cursor: "pointer", textAlign: "center" }}>
                    <PortadaKit kit={otro} altura="210px" />
                    <div style={{ fontSize: "14px", fontWeight: "800", color: "#b91c1c", marginTop: "10px", textTransform: "uppercase" }}>
                      {otro.nombre}
                    </div>
                    <div style={{ marginTop: "4px", display: "flex", justifyContent: "center", gap: "8px", fontSize: "14px" }}>
                      <span style={{ textDecoration: "line-through", color: "#71717a", fontWeight: "700" }}>
                        C$ {otro.precioOriginal.toFixed(2)}
                      </span>
                      <strong style={{ color: "#18181b" }}>C$ {otro.precioFinal.toFixed(2)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // PORTADA PRINCIPAL DE PROMOCIONES
  const kitsFiltrados = kitsPromocionales.filter((k) => {
    const coincideTexto = !busquedaPromo.trim() || k.nombre.toLowerCase().includes(busquedaPromo.toLowerCase());
    const coincidePrecio = k.precioFinal <= precioMaximo;
    return coincideTexto && coincidePrecio;
  });

  return (
    <div style={{ background: "#ffffff", minHeight: "80vh" }}>
      <div style={{ background: "#111113", color: "#ffffff", padding: "54px 24px", textAlign: "center" }}>
        <h1 style={{ margin: "0 0 10px 0", fontSize: "36px", fontWeight: "900", letterSpacing: "1px" }}>PROMOCIONES</h1>
        <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
          <span onClick={onIrACatalogo} style={{ cursor: "pointer" }}>Inicio / Tienda</span> / <strong>Promociones</strong>
        </div>
      </div>

      <div style={{ maxWidth: "1180px", margin: "0 auto", padding: "36px 24px", display: "grid", gridTemplateColumns: "1fr 270px", gap: "34px", alignItems: "start" }}>
        <div>
          {bannerLocal && (
            <div style={{ background: "#000000", color: "#ffffff", padding: "14px 22px", marginBottom: "22px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>“{bannerLocal.nombre}” se ha añadido a tu carrito.</span>
              <button type="button" onClick={onIrACarrito} style={{ background: "transparent", border: "none", color: "#ffffff", fontWeight: "700", cursor: "pointer" }}>
                Ver carrito &gt;
              </button>
            </div>
          )}

          <div style={{ fontSize: "13px", fontWeight: "700", color: "#18181b", marginBottom: "18px" }}>
            Productos en promoción.
          </div>

          {kitsFiltrados.length === 0 ? (
            <div style={{ padding: "40px", border: "1px dashed #d4d4d8", borderRadius: "8px", textAlign: "center", color: "#52525b", fontSize: "14px" }}>
              No se encontraron promociones con ese filtro. Puedes crear nuevos kits desde el botón <strong>ADMIN &gt; 3. Kits y Promociones</strong>.
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(235px, 1fr))", gap: "24px" }}>
              {kitsFiltrados.map((kit) => (
                <div
                  key={kit.idProducto}
                  style={{ textAlign: "center", border: "1px solid #f4f4f5", paddingBottom: "16px", background: "#ffffff" }}
                >
                  <div
                    onClick={() => { setKitActivo(kit); setCantidad(1); setBannerLocal(null); window.scrollTo(0, 0); }}
                    style={{ cursor: "pointer" }}
                  >
                    <PortadaKit kit={kit} altura="240px" />

                    <div style={{ fontSize: "15px", fontWeight: "800", color: "#b91c1c", textTransform: "uppercase", marginTop: "12px", padding: "0 10px" }}>
                      {kit.nombre}
                    </div>

                    <div style={{ marginTop: "6px", display: "flex", justifyContent: "center", alignItems: "baseline", gap: "10px" }}>
                      <span style={{ fontSize: "14px", color: "#71717a", textDecoration: "line-through", fontWeight: "700" }}>
                        C$ {kit.precioOriginal.toFixed(2)}
                      </span>
                      <span style={{ fontSize: "16px", color: "#18181b", fontWeight: "900" }}>
                        C$ {kit.precioFinal.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => ejecutarAgregarKit(kit, 1)}
                    disabled={kit.stock <= 0}
                    style={{
                      marginTop: "12px",
                      background: kit.stock <= 0 ? "#a1a1aa" : "#b91c1c",
                      color: "#ffffff",
                      border: "none",
                      padding: "9px 18px",
                      borderRadius: "4px",
                      fontSize: "12px",
                      fontWeight: "800",
                      cursor: kit.stock <= 0 ? "not-allowed" : "pointer"
                    }}
                  >
                    {kit.stock <= 0 ? "Agotado" : "Añadir al carrito"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div style={{ background: "#fafafa", padding: "20px", border: "1px solid #f4f4f5" }}>
            <div style={{ fontSize: "14px", fontWeight: "900", color: "#b91c1c", marginBottom: "12px" }}>
              BÚSQUEDA RÁPIDA:
            </div>
            <input
              type="text"
              placeholder="Buscar promoción..."
              value={busquedaPromo}
              onChange={(e) => setBusquedaPromo(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", border: "1px solid #d4d4d8", fontSize: "13px", background: "#ffffff" }}
            />
          </div>

          <div style={{ background: "#fafafa", padding: "20px", border: "1px solid #f4f4f5" }}>
            <div style={{ fontSize: "14px", fontWeight: "900", color: "#b91c1c", marginBottom: "12px" }}>
              FILTRAR POR PRECIO:
            </div>
            <input
              type="range"
              min="100"
              max="15000"
              step="100"
              value={precioMaximo}
              onChange={(e) => setPrecioMaximo(Number(e.target.value))}
              style={{ width: "100%", accentColor: "#52525b", marginBottom: "10px" }}
            />
            <div style={{ fontSize: "12px", color: "#3f3f46", fontWeight: "700" }}>
              Precio hasta: C$ {precioMaximo.toFixed(2)}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}