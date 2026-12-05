import React, { useState, useEffect } from "react";
import GestorBlogAdmin from "./GestorBlogAdmin";
import ConstructorKitsAdmin from "./ConstructorKitsAdmin";
import GestorPedidosAdmin from "./GestorPedidosAdmin";
import GestorUsuariosAdmin from "./GestorUsuariosAdmin";
import GestorMensajesAdmin from "./GestorMensajesAdmin";

const SUBCATEGORIAS_SUGERIDAS = {
  Herramientas: ["Abridores", "Cocteleras", "Jiggers", "Cucharas de bar", "Coladores", "Morteros"],
  Cristalería: ["Copas", "Vasos mezcladores", "Vasos cortos y largos", "Jarras y decantadores"],
  Bebidas: ["Siropes y pures", "Bitters", "Mezcladores", "Licores nacionales"],
  Desechables: ["Vasos desechables", "Pajillas ecologicas", "Servilletas de barra"]
};

const PREFIJOS_CATEGORIA = {
  herramientas: "HR",
  cristaleria: "CR",
  desechables: "DS",
  bebidas: "BB",
  promociones: "PR",
  "tarjetas de regalo": "TR"
};

const limpiarTexto = (txt = "") =>
  String(txt)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();

const generarSkuSugerido = (nombreCategoria, nombreSubcategoria, listaProductos = []) => {
  if (!nombreCategoria || !nombreSubcategoria) return "";

  const catLimpia = limpiarTexto(nombreCategoria).toLowerCase();
  const prefCat =
    PREFIJOS_CATEGORIA[catLimpia] ||
    catLimpia.replace(/[^a-z]/g, "").slice(0, 2).toUpperCase();

  const primeraPalabraSub = limpiarTexto(nombreSubcategoria)
    .split(/[\s\-/]+/)[0]
    .replace(/[^a-zA-Z]/g, "");
  const prefSub = (primeraPalabraSub.slice(0, 3) || "GEN").toUpperCase();

  if (!prefCat || !prefSub) return "";

  const prefijoBase = `${prefCat}-${prefSub}-`;
  let maxNumero = 0;

  listaProductos.forEach((p) => {
    const skuActual = String(p.sku || "").trim().toUpperCase();
    if (skuActual.startsWith(prefijoBase)) {
      const sufijo = skuActual.slice(prefijoBase.length);
      const num = parseInt(sufijo, 10);
      if (!isNaN(num) && num > maxNumero) {
        maxNumero = num;
      }
    }
  });

  const siguiente = String(maxNumero + 1).padStart(2, "0");
  return `${prefijoBase}${siguiente}`;
};

export default function PanelAdminERDC({
  usuarioActual = null,
  productos = [],
  categorias = [],
  apiUrl = "https://localhost:7064",
  onRecargarDatos,
  onVolverTienda
}) {
  const rolRaw = String(usuarioActual?.rol || "admin").trim().toLowerCase();
  const esVentas = rolRaw === "ventas";
  const esBodega = rolRaw === "bodega" || rolRaw === "bodega_ventas" || rolRaw === "bodega / ventas";
  const esAdminPrincipal = !esBodega && !esVentas;
  const rolPanel = esBodega ? "bodega" : esVentas ? "ventas" : "admin";

  const [seccionActiva, setSeccionActiva] = useState(esVentas ? "pedidos" : "inventario");

  useEffect(() => {
    if (esVentas && seccionActiva !== "pedidos" && seccionActiva !== "mensajes") {
      setSeccionActiva("pedidos");
    } else if (esBodega && seccionActiva !== "inventario" && seccionActiva !== "pedidos") {
      setSeccionActiva("inventario");
    }
  }, [esVentas, esBodega]);

  const [busquedaAdmin, setBusquedaAdmin] = useState("");
  const [filtroCategoriaAdmin, setFiltroCategoriaAdmin] = useState("Todas");
  const [cantidadesStock, setCantidadesStock] = useState({});

  const [productoEditando, setProductoEditando] = useState(null);
  const [catEditando, setCatEditando] = useState(null);
  const [subEditando, setSubEditando] = useState(null);

  const [nombreCategoria, setNombreCategoria] = useState("");
  const [descripcionCategoria, setDescripcionCategoria] = useState("");
  const [subcategoriasCategoria, setSubcategoriasCategoria] = useState("");

  const [skuProducto, setSkuProducto] = useState("");
  const [nombreProducto, setNombreProducto] = useState("");
  const [idCategoriaProducto, setIdCategoriaProducto] = useState("");
  const [subcategoriaProducto, setSubcategoriaProducto] = useState("");
  const [materialEspecificaciones, setMaterialEspecificaciones] = useState("");
  const [precioProducto, setPrecioProducto] = useState("");
  const [stockInicialProducto, setStockInicialProducto] = useState("");
  const [imagenUrlProducto, setImagenUrlProducto] = useState("");
  const [nombreArchivoProd, setNombreArchivoProd] = useState("");

  const [avisoAdmin, setAvisoAdmin] = useState(null);
  const [procesando, setProcesando] = useState(false);

  const mostrarAviso = (texto, tipo = "ok") => {
    setAvisoAdmin({ texto, tipo });
    setTimeout(() => setAvisoAdmin(null), 5000);
  };

  const obtenerSubcategoriasDeCategoria = (catObj) => {
    if (!catObj) return [];
    const desdeBd = Array.isArray(catObj.subcategorias) ? catObj.subcategorias : [];
    const sugeridas = SUBCATEGORIAS_SUGERIDAS[catObj.nombre] || [];
    const deProductos = productos
      .filter(
        (p) =>
          Number(p.idCategoria) === Number(catObj.idCategoria) &&
          p.subcategoria &&
          p.subcategoria !== "General"
      )
      .map((p) => p.subcategoria);
    return Array.from(new Set([...desdeBd, ...sugeridas, ...deProductos]));
  };

  // Devuelve únicamente las subcategorías ACTIVAS de una categoría principal
  const obtenerSubcategoriasActivasDeCategoria = (catObj) => {
    if (!catObj) return [];
    const todas = obtenerSubcategoriasDeCategoria(catObj);
    const inactivasLower = Array.isArray(catObj.subcategoriasInactivas)
      ? catObj.subcategoriasInactivas.map((s) => String(s).trim().toLowerCase())
      : [];
    return todas.filter((s) => !inactivasLower.includes(String(s).trim().toLowerCase()));
  };

  const categoriaSeleccionadaObj = categorias.find(
    (c) => String(c.idCategoria) === String(idCategoriaProducto)
  );
  const listaSubcategoriasActivasCrear = obtenerSubcategoriasActivasDeCategoria(categoriaSeleccionadaObj);

  const categoriaEditandoObj = productoEditando
    ? categorias.find((c) => Number(c.idCategoria) === Number(productoEditando.idCategoria))
    : null;
  const listaSubcategoriasActivasEditar = obtenerSubcategoriasActivasDeCategoria(categoriaEditandoObj);

  const manejarImagenProducto = (e, esEdicion = false) => {
    e.stopPropagation();
    const archivo = e.target.files?.[0];
    if (!archivo) return;

    if (!esEdicion) setNombreArchivoProd(archivo.name);
    const lector = new FileReader();
    lector.onload = (ev) => {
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
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        if (esEdicion) {
          setProductoEditando((prev) => ({
            ...prev,
            nuevaImagenUrl: dataUrl,
            nombreArchivoNuevo: archivo.name
          }));
        } else {
          setImagenUrlProducto(dataUrl);
        }
      };
      img.src = String(ev.target?.result || "");
    };
    lector.readAsDataURL(archivo);
  };

  const alternarEstadoProducto = async (prod) => {
    const nuevoEstadoActivo = prod.activo === false ? true : false;
    try {
      const resp = await fetch(`${apiUrl}/api/admin/productos/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(prod.idProducto), activo: nuevoEstadoActivo })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "No se pudo actualizar el estado del producto.");

      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(data.mensaje || "Estado del producto actualizado correctamente.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    }
  };

  const guardarEdicionProducto = async (e) => {
    e.preventDefault();
    if (!productoEditando) return;
    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/admin/productos/editar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idProducto: Number(productoEditando.idProducto),
          idCategoria: Number(productoEditando.idCategoria),
          subcategoria: productoEditando.subcategoria || "General",
          sku: productoEditando.sku,
          nombre: productoEditando.nombre,
          descripcion: productoEditando.descripcion || "",
          precio: Number(productoEditando.precio) || 0,
          stockInicial: Number(productoEditando.stock) || 0,
          imagenUrl: productoEditando.nuevaImagenUrl ? productoEditando.nuevaImagenUrl : null
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al actualizar el producto.");

      setProductoEditando(null);
      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(data.mensaje || "Producto actualizado correctamente.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  const sumarStockProducto = async (prod) => {
    const adicional = Number(cantidadesStock[prod.idProducto]);
    if (!adicional || adicional <= 0) {
      mostrarAviso("Ingresa una cantidad mayor a 0.", "error");
      return;
    }
    try {
      const nuevoTotal = Number(prod.stock || 0) + adicional;
      const resp = await fetch(`${apiUrl}/api/admin/inventario/${prod.idProducto}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nuevoStock: nuevoTotal })
      });
      if (!resp.ok) throw new Error("Error al actualizar el stock.");

      setCantidadesStock((prev) => ({ ...prev, [prod.idProducto]: "" }));
      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(`Stock de "${prod.nombre}" actualizado a ${nuevoTotal} uds.`);
    } catch (err) {
      mostrarAviso(err.message, "error");
    }
  };

  const guardarCategoria = async (e) => {
    e.preventDefault();
    if (!nombreCategoria.trim()) {
      mostrarAviso("Escribe el nombre de la categoría principal.", "error");
      return;
    }
    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/admin/categorias`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombreCategoria.trim(),
          descripcion: descripcionCategoria.trim(),
          subcategoriasLista: subcategoriasCategoria.trim()
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al guardar categoría.");

      const nombreGuardado = nombreCategoria.trim();
      setNombreCategoria("");
      setDescripcionCategoria("");
      setSubcategoriasCategoria("");
      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(`Categoría "${nombreGuardado}" guardada correctamente.`);
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  const guardarEdicionCategoria = async (e) => {
    e.preventDefault();
    if (!catEditando || !catEditando.nombre.trim()) return;
    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/admin/categorias/editar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idCategoria: Number(catEditando.idCategoria),
          nombre: catEditando.nombre.trim(),
          descripcion: catEditando.descripcion?.trim() || "",
          subcategoriasLista: catEditando.subcategoriasTexto
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al editar categoría.");

      setCatEditando(null);
      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(data.mensaje || "Categoría actualizada correctamente.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  const alternarEstadoCategoria = async (cat) => {
    const nuevoActivo = cat.activo === false ? true : false;
    try {
      const resp = await fetch(`${apiUrl}/api/admin/categorias/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(cat.idCategoria), activo: nuevoActivo })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al cambiar estado de la categoría.");

      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(data.mensaje);
    } catch (err) {
      mostrarAviso(err.message, "error");
    }
  };

  const guardarEdicionSubcategoria = async (e) => {
    e.preventDefault();
    if (!subEditando || !subEditando.nuevoNombre.trim()) return;
    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/admin/subcategorias/editar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idCategoriaOrigen: Number(subEditando.idCategoriaOrigen),
          idCategoriaDestino: Number(subEditando.idCategoriaDestino),
          nombreOriginal: subEditando.nombreOriginal,
          nuevoNombre: subEditando.nuevoNombre.trim()
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al actualizar subcategoría.");

      setSubEditando(null);
      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(data.mensaje || "Subcategoría actualizada correctamente.");
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  const alternarEstadoSubcategoria = async (catObj, nombreSub, estaActivaActualmente) => {
    try {
      const resp = await fetch(`${apiUrl}/api/admin/subcategorias/estado`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idCategoria: Number(catObj.idCategoria),
          subcategoria: nombreSub,
          activo: !estaActivaActualmente
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "Error al cambiar estado de subcategoría.");

      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(data.mensaje);
    } catch (err) {
      mostrarAviso(err.message, "error");
    }
  };

  const guardarProductoIndividual = async (e) => {
    e.preventDefault();
    if (!skuProducto.trim() || !nombreProducto.trim() || !precioProducto || !idCategoriaProducto) {
      mostrarAviso("Completa el SKU, Nombre, Categoría Principal y Precio.", "error");
      return;
    }
    setProcesando(true);
    try {
      const resp = await fetch(`${apiUrl}/api/admin/productos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idCategoria: Number(idCategoriaProducto),
          subcategoria: subcategoriaProducto.trim() || "General",
          sku: skuProducto.trim().toUpperCase(),
          nombre: nombreProducto.trim(),
          descripcion: materialEspecificaciones.trim(),
          precio: Number(precioProducto) || 0,
          stockInicial: Number(stockInicialProducto) || 0,
          imagenUrl: imagenUrlProducto || null
        })
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.mensaje || "No se pudo guardar el producto.");

      const nombreGuardado = nombreProducto.trim();
      setSkuProducto("");
      setNombreProducto("");
      setIdCategoriaProducto("");
      setSubcategoriaProducto("");
      setMaterialEspecificaciones("");
      setPrecioProducto("");
      setStockInicialProducto("");
      setImagenUrlProducto("");
      setNombreArchivoProd("");
      if (onRecargarDatos) await onRecargarDatos();
      mostrarAviso(`Producto "${nombreGuardado}" guardado correctamente.`);
    } catch (err) {
      mostrarAviso(err.message, "error");
    } finally {
      setProcesando(false);
    }
  };

  // Filtrado y ordenamiento ascendente por SKU (01, 02, 03, 04, 05...)
  const productosFiltrados = productos
    .filter((p) => {
      const coincideCat = filtroCategoriaAdmin === "Todas" || p.categoria === filtroCategoriaAdmin;
      const termino = busquedaAdmin.trim().toLowerCase();
      const coincideTexto =
        !termino ||
        String(p.nombre || "").toLowerCase().includes(termino) ||
        String(p.sku || "").toLowerCase().includes(termino) ||
        String(p.subcategoria || "").toLowerCase().includes(termino);
      return coincideCat && coincideTexto;
    })
    .sort((a, b) =>
      String(a.sku || "").localeCompare(String(b.sku || ""), "es", {
        numeric: true,
        sensitivity: "base"
      })
    );

  const opcionesMenu = esBodega
    ? [
        { id: "inventario", texto: "1. Inventario (Stock)" },
        { id: "pedidos", texto: "2. Pedidos (Empaque)" }
      ]
    : esVentas
    ? [
        { id: "pedidos", texto: "1. Pedidos y Pagos" },
        { id: "mensajes", texto: "2. Mensajes / Reclamos" }
      ]
    : [
        { id: "inventario", texto: "1. Dashboard e Inventario" },
        { id: "productos", texto: "2. Productos y Categorías" },
        { id: "kits", texto: "3. Kits y Promociones" },
        { id: "blog", texto: "4. Gestionar Blog" },
        { id: "pedidos", texto: "5. Pedidos" },
        { id: "usuarios", texto: "6. Usuarios y Roles" },
        { id: "mensajes", texto: "7. Mensajes / Reclamos" }
      ];

  const labelStyle = { display: "block", fontSize: "12px", fontWeight: "700", color: "#27272a", marginBottom: "6px" };
  const inputStyle = { width: "100%", padding: "10px 12px", border: "1px solid #d4d4d8", borderRadius: "6px", fontSize: "13px", background: "#ffffff" };
  const modalOverlayStyle = { position: "fixed", inset: 0, background: "rgba(0,0,0,0.65)", zIndex: 3000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" };
  const modalBoxStyle = { background: "#ffffff", borderRadius: "10px", padding: "26px", width: "100%", maxWidth: "620px", boxShadow: "0 20px 40px rgba(0,0,0,0.3)", maxHeight: "90vh", overflowY: "auto" };

  return (
    <div translate="no" className="notranslate" style={{ display: "grid", gridTemplateColumns: "250px 1fr", minHeight: "calc(100vh - 110px)", background: "#f4f4f5" }}>
      {/* MODALES DE EDICIÓN (SOLO ADMINISTRADOR) */}
      {esAdminPrincipal && productoEditando && (
        <div style={modalOverlayStyle} onClick={() => setProductoEditando(null)}>
          <div style={modalBoxStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "12px", marginBottom: "18px" }}>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "900", color: "#18181b" }}>
                Editar Producto (ID #{productoEditando.idProducto})
              </h3>
              <button type="button" onClick={() => setProductoEditando(null)} style={{ background: "transparent", border: "none", fontSize: "20px", cursor: "pointer", color: "#b91c1c" }}>✕</button>
            </div>
            <form onSubmit={guardarEdicionProducto}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px", marginBottom: "16px" }}>
                <div>
                  <label style={labelStyle}>Código SKU *</label>
                  <input type="text" value={productoEditando.sku} onChange={(e) => setProductoEditando({ ...productoEditando, sku: e.target.value })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Nombre del producto *</label>
                  <input type="text" value={productoEditando.nombre} onChange={(e) => setProductoEditando({ ...productoEditando, nombre: e.target.value })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Categoría Principal *</label>
                  <select
                    value={productoEditando.idCategoria}
                    onChange={(e) => {
                      const nuevaCatId = Number(e.target.value);
                      const nuevaCatObj = categorias.find((c) => Number(c.idCategoria) === nuevaCatId);
                      const subsActivas = obtenerSubcategoriasActivasDeCategoria(nuevaCatObj);
                      setProductoEditando({
                        ...productoEditando,
                        idCategoria: nuevaCatId,
                        subcategoria: subsActivas[0] || "General"
                      });
                    }}
                    style={inputStyle}
                  >
                    {categorias.map((c) => (
                      <option key={c.idCategoria} value={c.idCategoria}>{c.nombre}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Subcategoría *</label>
                  <select
                    value={productoEditando.subcategoria || ""}
                    onChange={(e) => setProductoEditando({ ...productoEditando, subcategoria: e.target.value })}
                    style={inputStyle}
                  >
                    {listaSubcategoriasActivasEditar.length === 0 ? (
                      <option value="General">General</option>
                    ) : (
                      <>
                        {productoEditando.subcategoria &&
                          !listaSubcategoriasActivasEditar.includes(productoEditando.subcategoria) && (
                            <option value={productoEditando.subcategoria}>
                              {productoEditando.subcategoria}
                            </option>
                          )}
                        {listaSubcategoriasActivasEditar.map((sub) => (
                          <option key={sub} value={sub}>{sub}</option>
                        ))}
                      </>
                    )}
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>Precio unitario (C$) *</label>
                  <input type="number" step="0.01" value={productoEditando.precio} onChange={(e) => setProductoEditando({ ...productoEditando, precio: e.target.value })} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Stock actual *</label>
                  <input type="number" min="0" value={productoEditando.stock} onChange={(e) => setProductoEditando({ ...productoEditando, stock: e.target.value })} style={inputStyle} />
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={labelStyle}>Descripción / Especificaciones</label>
                  <input type="text" value={productoEditando.descripcion || ""} onChange={(e) => setProductoEditando({ ...productoEditando, descripcion: e.target.value })} style={inputStyle} />
                </div>
              </div>
              <div style={{ background: "#fafafa", border: "1px solid #e4e4e7", padding: "12px", borderRadius: "6px", marginBottom: "18px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px" }}>
                <div style={{ fontSize: "12px", color: "#52525b" }}>
                  {productoEditando.nombreArchivoNuevo
                    ? `Nueva imagen seleccionada: ${productoEditando.nombreArchivoNuevo}`
                    : "Si no eliges otra imagen, se conservará automáticamente la imagen actual."}
                </div>
                <label style={{ background: "#18181b", color: "#ffffff", padding: "8px 14px", borderRadius: "5px", fontSize: "12px", fontWeight: "700", cursor: "pointer", whiteSpace: "nowrap" }}>
                  Cambiar imagen
                  <input type="file" accept="image/*" onChange={(e) => manejarImagenProducto(e, true)} style={{ display: "none" }} />
                </label>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" onClick={() => setProductoEditando(null)} style={{ background: "#e4e4e7", color: "#18181b", border: "none", padding: "10px 18px", borderRadius: "6px", fontWeight: "700", cursor: "pointer" }}>Cancelar</button>
                <button type="submit" disabled={procesando} style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "10px 22px", borderRadius: "6px", fontWeight: "800", cursor: "pointer" }}>
                  {procesando ? "Guardando..." : "Guardar cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {esAdminPrincipal && catEditando && (
        <div style={modalOverlayStyle} onClick={() => setCatEditando(null)}>
          <div style={modalBoxStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "12px", marginBottom: "18px" }}>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "900" }}>Editar Categoría (ID #{catEditando.idCategoria})</h3>
              <button type="button" onClick={() => setCatEditando(null)} style={{ background: "transparent", border: "none", fontSize: "20px", cursor: "pointer", color: "#b91c1c" }}>✕</button>
            </div>
            <form onSubmit={guardarEdicionCategoria} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={labelStyle}>Nombre de la categoría *</label>
                <input type="text" value={catEditando.nombre} onChange={(e) => setCatEditando({ ...catEditando, nombre: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Subcategorías (separadas por coma)</label>
                <input type="text" value={catEditando.subcategoriasTexto} onChange={(e) => setCatEditando({ ...catEditando, subcategoriasTexto: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Descripción</label>
                <input type="text" value={catEditando.descripcion} onChange={(e) => setCatEditando({ ...catEditando, descripcion: e.target.value })} style={inputStyle} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                <button type="button" onClick={() => setCatEditando(null)} style={{ background: "#e4e4e7", border: "none", padding: "10px 18px", borderRadius: "6px", fontWeight: "700", cursor: "pointer" }}>Cancelar</button>
                <button type="submit" disabled={procesando} style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "10px 22px", borderRadius: "6px", fontWeight: "800", cursor: "pointer" }}>Guardar Categoría</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {esAdminPrincipal && subEditando && (
        <div style={modalOverlayStyle} onClick={() => setSubEditando(null)}>
          <div style={modalBoxStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "12px", marginBottom: "18px" }}>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: "900" }}>Editar Subcategoría: “{subEditando.nombreOriginal}”</h3>
              <button type="button" onClick={() => setSubEditando(null)} style={{ background: "transparent", border: "none", fontSize: "20px", cursor: "pointer", color: "#b91c1c" }}>✕</button>
            </div>
            <form onSubmit={guardarEdicionSubcategoria} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={labelStyle}>Nombre corregido de la subcategoría *</label>
                <input type="text" value={subEditando.nuevoNombre} onChange={(e) => setSubEditando({ ...subEditando, nuevoNombre: e.target.value })} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Categoría Padre *</label>
                <select value={subEditando.idCategoriaDestino} onChange={(e) => setSubEditando({ ...subEditando, idCategoriaDestino: Number(e.target.value) })} style={inputStyle}>
                  {categorias.map((c) => <option key={c.idCategoria} value={c.idCategoria}>{c.nombre}</option>)}
                </select>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                <button type="button" onClick={() => setSubEditando(null)} style={{ background: "#e4e4e7", border: "none", padding: "10px 18px", borderRadius: "6px", fontWeight: "700", cursor: "pointer" }}>Cancelar</button>
                <button type="submit" disabled={procesando} style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "10px 22px", borderRadius: "6px", fontWeight: "800", cursor: "pointer" }}>Guardar Subcategoría</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MENÚ LATERAL IZQUIERDO */}
      <aside style={{ background: "#18181b", color: "#ffffff", padding: "24px 16px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div>
          <div style={{ padding: "0 8px 20px 8px", borderBottom: "1px solid #27272a", marginBottom: "18px" }}>
            <div style={{ fontSize: "18px", fontWeight: "900" }}>
              E.R.D.C.{" "}
              <span style={{ color: "#ef4444" }}>
                {esBodega ? "BODEGA" : esVentas ? "VENTAS" : "ADMIN"}
              </span>
            </div>
            <div style={{ fontSize: "11px", color: "#a1a1aa", marginTop: "4px" }}>
              {esBodega
                ? "Rol: Bodega (Inventario y empaque)"
                : esVentas
                ? "Rol: Ventas (Pedidos y atención)"
                : "Rol: Administrador Principal"}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {opcionesMenu.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSeccionActiva(b.id)}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: "6px",
                  border: "none",
                  fontSize: "13px",
                  fontWeight: "700",
                  cursor: "pointer",
                  background: seccionActiva === b.id ? "#b91c1c" : "transparent",
                  color: "#ffffff"
                }}
              >
                {b.texto}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onVolverTienda}
          style={{ width: "100%", padding: "11px", borderRadius: "6px", border: "1px solid #3f3f46", background: "#27272a", color: "#ffffff", fontSize: "13px", fontWeight: "700", cursor: "pointer" }}
        >
          Volver a la Tienda
        </button>
      </aside>

      <main style={{ padding: "28px 34px", overflowX: "auto" }}>
        {avisoAdmin && (
          <div style={{ padding: "14px 18px", borderRadius: "8px", marginBottom: "20px", fontSize: "13px", fontWeight: "700", background: avisoAdmin.tipo === "ok" ? "#ecfdf5" : "#fef2f2", color: avisoAdmin.tipo === "ok" ? "#065f46" : "#991b1b", border: `1px solid ${avisoAdmin.tipo === "ok" ? "#a7f3d0" : "#fecaca"}` }}>
            {avisoAdmin.texto}
          </div>
        )}

        {/* SECCIÓN 1: INVENTARIO */}
        {(esAdminPrincipal || esBodega) && seccionActiva === "inventario" && (
          <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "14px", marginBottom: "20px" }}>
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: "800" }}>Existencias en Almacén ({productosFiltrados.length})</h2>
              <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <input
                  type="text"
                  placeholder="Buscar por nombre, SKU o subcategoría..."
                  value={busquedaAdmin}
                  onChange={(e) => setBusquedaAdmin(e.target.value)}
                  style={{ ...inputStyle, width: "270px" }}
                />
                <select value={filtroCategoriaAdmin} onChange={(e) => setFiltroCategoriaAdmin(e.target.value)} style={{ ...inputStyle, width: "200px" }}>
                  <option value="Todas">Todas las categorías</option>
                  {categorias.map((c) => <option key={c.idCategoria} value={c.nombre}>{c.nombre}</option>)}
                </select>
              </div>
            </div>

            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#f4f4f5", textAlign: "left" }}>
                  <th style={{ padding: "12px" }}>SKU</th>
                  <th style={{ padding: "12px" }}>Producto</th>
                  <th style={{ padding: "12px" }}>Categoría / Subcategoría</th>
                  {esAdminPrincipal && <th style={{ padding: "12px" }}>Precio</th>}
                  <th style={{ padding: "12px" }}>Stock</th>
                  <th style={{ padding: "12px" }}>Estado</th>
                  <th style={{ padding: "12px" }}>Cargar Unidades</th>
                  {esAdminPrincipal && <th style={{ padding: "12px" }}>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {productosFiltrados.map((prod) => {
                  const estaActivo = prod.activo !== false;
                  return (
                    <tr key={`${prod.idProducto}-${estaActivo}`} style={{ borderBottom: "1px solid #e4e4e7", background: estaActivo ? "#ffffff" : "#f4f4f5" }}>
                      <td style={{ padding: "12px", fontFamily: "monospace", fontWeight: "700" }}>{prod.sku}</td>
                      <td style={{ padding: "12px", fontWeight: "700" }}>{prod.nombre}</td>
                      <td style={{ padding: "12px" }}>
                        <strong>{prod.categoria}</strong>
                        <div style={{ fontSize: "11px", color: "#71717a" }}>{prod.subcategoria || "General"}</div>
                      </td>
                      {esAdminPrincipal && <td style={{ padding: "12px", fontWeight: "700" }}>C$ {Number(prod.precio).toFixed(2)}</td>}
                      <td style={{ padding: "12px" }}>
                        <span style={{ padding: "4px 10px", borderRadius: "4px", fontWeight: "700", fontSize: "12px", background: prod.stock <= 5 ? "#fef2f2" : "#ecfdf5", color: prod.stock <= 5 ? "#dc2626" : "#059669" }}>
                          {prod.stock} uds
                        </span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <span style={{ padding: "4px 10px", borderRadius: "4px", fontWeight: "800", fontSize: "11px", background: estaActivo ? "#dcfce7" : "#e4e4e7", color: estaActivo ? "#166534" : "#52525b" }}>
                          {estaActivo ? "Activo" : "Deshabilitado"}
                        </span>
                      </td>
                      <td style={{ padding: "12px" }}>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <input
                            type="number"
                            min="1"
                            placeholder="0"
                            value={cantidadesStock[prod.idProducto] || ""}
                            onChange={(e) => setCantidadesStock((prev) => ({ ...prev, [prod.idProducto]: e.target.value }))}
                            style={{ width: "68px", padding: "7px", border: "1px solid #d4d4d8", borderRadius: "5px", textAlign: "center" }}
                          />
                          <button type="button" onClick={() => sumarStockProducto(prod)} style={{ background: "#18181b", color: "#fff", border: "none", padding: "7px 10px", borderRadius: "5px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>
                            Sumar
                          </button>
                        </div>
                      </td>
                      {esAdminPrincipal && (
                        <td style={{ padding: "12px" }}>
                          <div style={{ display: "flex", gap: "6px" }}>
                            <button type="button" onClick={() => setProductoEditando({ ...prod, nuevaImagenUrl: null, nombreArchivoNuevo: "" })} style={{ background: "#18181b", color: "#ffffff", border: "none", padding: "7px 12px", borderRadius: "5px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>Editar</button>
                            <button type="button" onClick={() => alternarEstadoProducto(prod)} style={{ background: estaActivo ? "#fee2e2" : "#dcfce7", color: estaActivo ? "#991b1b" : "#166534", border: "none", padding: "7px 12px", borderRadius: "5px", fontSize: "12px", fontWeight: "700", cursor: "pointer" }}>
                              {estaActivo ? "Deshabilitar" : "Habilitar"}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* SECCIÓN 2: PRODUCTOS Y CATEGORÍAS (Solo Admin) */}
        {esAdminPrincipal && seccionActiva === "productos" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "340px 1fr", gap: "24px", alignItems: "start" }}>
              <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
                <h3 style={{ margin: "0 0 6px 0", fontSize: "17px", fontWeight: "800" }}>Nueva Categoría</h3>
                <p style={{ margin: "0 0 16px 0", fontSize: "12px", color: "#52525b" }}>Crea una Categoría Principal y sus Subcategorías separadas por coma.</p>
                <form onSubmit={guardarCategoria} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <label style={labelStyle}>Nombre de la Categoría Principal *</label>
                    <input type="text" placeholder="" value={nombreCategoria} onChange={(e) => setNombreCategoria(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Subcategorías (separadas por coma)</label>
                    <input type="text" placeholder="" value={subcategoriasCategoria} onChange={(e) => setSubcategoriasCategoria(e.target.value)} style={inputStyle} />
                  </div>
                  <div>
                    <label style={labelStyle}>Descripción</label>
                    <textarea rows={2} placeholder="" value={descripcionCategoria} onChange={(e) => setDescripcionCategoria(e.target.value)} style={inputStyle} />
                  </div>
                  <button type="submit" disabled={procesando} style={{ background: "#18181b", color: "#fff", border: "none", padding: "11px", borderRadius: "6px", fontSize: "13px", fontWeight: "800", cursor: "pointer" }}>
                    Guardar Categoría
                  </button>
                </form>
              </div>

              <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "28px" }}>
                <h3 style={{ margin: "0 0 6px 0", fontSize: "18px", fontWeight: "800" }}>Registrar Nuevo Producto (2 Niveles)</h3>
                <p style={{ margin: "0 0 20px 0", fontSize: "13px", color: "#52525b" }}>Asigna cada utensilio a su Categoría Principal y a su Subcategoría para el Mega Menú.</p>
                <form onSubmit={guardarProductoIndividual}>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "18px", marginBottom: "18px" }}>
                    <div>
                      <label style={labelStyle}>Código SKU *</label>
                      <input type="text" placeholder="" value={skuProducto} onChange={(e) => setSkuProducto(e.target.value)} style={{ ...inputStyle, fontFamily: "monospace" }} />
                    </div>
                    <div>
                      <label style={labelStyle}>Nombre del producto *</label>
                      <input type="text" placeholder="" value={nombreProducto} onChange={(e) => setNombreProducto(e.target.value)} style={inputStyle} />
                    </div>
                    <div>
                      <label style={labelStyle}>1. Categoría Principal *</label>
                      <select
                        value={idCategoriaProducto}
                        onChange={(e) => {
                          const catId = e.target.value;
                          setIdCategoriaProducto(catId);
                          const catObj = categorias.find((c) => String(c.idCategoria) === String(catId));
                          const subsActivas = obtenerSubcategoriasActivasDeCategoria(catObj);
                          const subInicial = subsActivas[0] || "";
                          setSubcategoriaProducto(subInicial);
                          if (catObj && subInicial) {
                            setSkuProducto(generarSkuSugerido(catObj.nombre, subInicial, productos));
                          } else {
                            setSkuProducto("");
                          }
                        }}
                        style={inputStyle}
                      >
                        <option value="">Selecciona una categoría...</option>
                        {categorias
                          .filter((c) => c.activo !== false)
                          .map((c) => (
                            <option key={c.idCategoria} value={c.idCategoria}>{c.nombre}</option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>2. Subcategoría *</label>
                      <select
                        value={subcategoriaProducto}
                        onChange={(e) => {
                          const subSeleccionada = e.target.value;
                          setSubcategoriaProducto(subSeleccionada);
                          if (categoriaSeleccionadaObj && subSeleccionada) {
                            setSkuProducto(generarSkuSugerido(categoriaSeleccionadaObj.nombre, subSeleccionada, productos));
                          }
                        }}
                        disabled={!idCategoriaProducto}
                        style={{
                          ...inputStyle,
                          background: !idCategoriaProducto ? "#f4f4f5" : "#ffffff",
                          cursor: !idCategoriaProducto ? "not-allowed" : "pointer"
                        }}
                      >
                        {!idCategoriaProducto ? (
                          <option value="">Primero elige una categoría principal...</option>
                        ) : listaSubcategoriasActivasCrear.length === 0 ? (
                          <option value="General">General</option>
                        ) : (
                          <>
                            <option value="">Selecciona una subcategoría...</option>
                            {listaSubcategoriasActivasCrear.map((sub) => (
                              <option key={sub} value={sub}>{sub}</option>
                            ))}
                          </>
                        )}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>Material y especificaciones técnicas</label>
                      <input type="text" placeholder="" value={materialEspecificaciones} onChange={(e) => setMaterialEspecificaciones(e.target.value)} style={inputStyle} />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div>
                        <label style={labelStyle}>Precio (C$) *</label>
                        <input type="number" step="0.01" min="0" placeholder="0.00" value={precioProducto} onChange={(e) => setPrecioProducto(e.target.value)} style={inputStyle} />
                      </div>
                      <div>
                        <label style={labelStyle}>Stock inicial *</label>
                        <input type="number" min="0" placeholder="0" value={stockInicialProducto} onChange={(e) => setStockInicialProducto(e.target.value)} style={inputStyle} />
                      </div>
                    </div>
                  </div>
                  <div style={{ marginBottom: "22px" }}>
                    <label style={labelStyle}>Imagen del producto (URL o archivo desde tu PC)</label>
                    <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                      <input type="text" placeholder="https://..." value={imagenUrlProducto.startsWith("data:") ? "" : imagenUrlProducto} onChange={(e) => { setNombreArchivoProd(""); setImagenUrlProducto(e.target.value); }} style={inputStyle} />
                      <label style={{ background: "#18181b", color: "#ffffff", padding: "10px 18px", borderRadius: "6px", fontSize: "13px", fontWeight: "700", cursor: "pointer", whiteSpace: "nowrap" }}>
                        Elegir imagen
                        <input type="file" accept="image/*" onChange={(e) => manejarImagenProducto(e, false)} style={{ display: "none" }} />
                      </label>
                    </div>
                    {nombreArchivoProd && <div style={{ marginTop: "6px", fontSize: "12px", color: "#059669", fontWeight: "600" }}>Imagen lista: {nombreArchivoProd}</div>}
                  </div>
                  <button type="submit" disabled={procesando} style={{ background: "#b91c1c", color: "#ffffff", border: "none", padding: "12px 24px", borderRadius: "6px", fontSize: "14px", fontWeight: "800", cursor: "pointer" }}>
                    Guardar Producto
                  </button>
                </form>
              </div>
            </div>

            <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "26px" }}>
              <h3 style={{ margin: "0 0 6px 0", fontSize: "18px", fontWeight: "800", color: "#18181b" }}>Control de Categorías y Subcategorías del Mega Menú</h3>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: "18px", marginTop: "16px" }}>
                {categorias.map((cat) => {
                  const catActiva = cat.activo !== false;
                  const todasSubs = obtenerSubcategoriasDeCategoria(cat);
                  const inactivasLower = Array.isArray(cat.subcategoriasInactivas) ? cat.subcategoriasInactivas.map((s) => String(s).trim().toLowerCase()) : [];
                  return (
                    <div key={`${cat.idCategoria}-${catActiva}`} style={{ border: "1px solid #e4e4e7", borderRadius: "8px", padding: "16px", background: catActiva ? "#ffffff" : "#f4f4f5" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e4e4e7", paddingBottom: "10px", marginBottom: "12px" }}>
                        <div>
                          <strong style={{ fontSize: "15px" }}>{cat.nombre}</strong>
                          <span style={{ marginLeft: "8px", padding: "2px 8px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", background: catActiva ? "#dcfce7" : "#e4e4e7", color: catActiva ? "#166534" : "#52525b" }}>
                            {catActiva ? "Activa" : "Deshabilitada"}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button type="button" onClick={() => setCatEditando({ idCategoria: cat.idCategoria, nombre: cat.nombre, descripcion: cat.descripcion || "", subcategoriasTexto: todasSubs.join(", ") })} style={{ background: "#18181b", color: "#fff", border: "none", padding: "5px 10px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>Editar</button>
                          <button type="button" onClick={() => alternarEstadoCategoria(cat)} style={{ background: catActiva ? "#fee2e2" : "#dcfce7", color: catActiva ? "#991b1b" : "#166534", border: "none", padding: "5px 10px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>{catActiva ? "Deshabilitar" : "Habilitar"}</button>
                        </div>
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                        {todasSubs.map((sub) => {
                          const subActiva = !inactivasLower.includes(String(sub).trim().toLowerCase());
                          return (
                            <div key={`${sub}-${subActiva}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 8px", background: subActiva ? "#fafafa" : "#e4e4e7", borderRadius: "4px", fontSize: "12px" }}>
                              <span>{sub} {!subActiva && <em style={{ color: "#71717a", fontSize: "11px" }}>(Deshabilitada)</em>}</span>
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button type="button" onClick={() => setSubEditando({ idCategoriaOrigen: cat.idCategoria, idCategoriaDestino: cat.idCategoria, nombreOriginal: sub, nuevoNombre: sub })} style={{ background: "#18181b", color: "#fff", border: "none", padding: "4px 9px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>Editar</button>
                                <button type="button" onClick={() => alternarEstadoSubcategoria(cat, sub, subActiva)} style={{ background: subActiva ? "#fee2e2" : "#dcfce7", color: subActiva ? "#991b1b" : "#166534", border: "none", padding: "4px 9px", borderRadius: "4px", fontSize: "11px", fontWeight: "700", cursor: "pointer" }}>{subActiva ? "Deshabilitar" : "Habilitar"}</button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* SECCIÓN 3: KITS (Solo Admin) */}
        {esAdminPrincipal && seccionActiva === "kits" && (
          <ConstructorKitsAdmin productos={productos} categorias={categorias} apiUrl={apiUrl} onKitCreado={onRecargarDatos} />
        )}

        {/* SECCIÓN 4: BLOG (Solo Admin) */}
        {esAdminPrincipal && seccionActiva === "blog" && (
          <div style={{ background: "#ffffff", border: "1px solid #e4e4e7", borderRadius: "10px", padding: "24px" }}>
            <GestorBlogAdmin productos={productos} />
          </div>
        )}

        {/* SECCIÓN 5: PEDIDOS */}
        {seccionActiva === "pedidos" && (
          <GestorPedidosAdmin
            apiUrl={apiUrl}
            rolPanel={rolPanel}
            onStockActualizado={onRecargarDatos}
          />
        )}

        {/* SECCIÓN 6: USUARIOS Y ROLES */}
        {esAdminPrincipal && seccionActiva === "usuarios" && (
          <GestorUsuariosAdmin apiUrl={apiUrl} />
        )}

        {/* SECCIÓN 7: MENSAJES / RECLAMOS */}
        {(esAdminPrincipal || esVentas) && seccionActiva === "mensajes" && (
          <GestorMensajesAdmin apiUrl={apiUrl} />
        )}
      </main>
    </div>
  );
}