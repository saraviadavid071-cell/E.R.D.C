import React, { useState, useEffect, useCallback } from "react";
import "./App.css";
import IlustracionProducto from "./ImagenesProducto";
import InicioHome from "./InicioHome";
import MegaMenuTienda from "./MegaMenuTienda";
import VistaTarjetaRegalo from "./VistaTarjetaRegalo";
import VistaPromociones from "./VistaPromociones";
import VistaDetalleProducto from "./VistaDetalleProducto";
import VistaMiCuenta from "./VistaMiCuenta";
import VistaContacto from "./VistaContacto";
import VistaBlog from "./VistaBlog";
import PanelAdminERDC from "./PanelAdminERDC";
import FooterERDC from "./FooterERDC";
import { BarraBuscadorGlobal, VistaResultadosBusqueda } from "./BuscadorGlobal";
import {
  MiniCarritoLateral,
  VistaVerCarrito,
  VistaFinalizarCompra
} from "./FlujoCarritoCheckout";

const API_URL = "https://localhost:7064";

function leerRutaDesdeUrl() {
  const path = window.location.pathname.toLowerCase();
  const params = new URLSearchParams(window.location.search);

  if (path === "/tienda") {
    return {
      vista: "catalogo",
      categoria: params.get("categoria") || "Todos los productos",
      subcategoria: params.get("subcategoria") || "",
      busqueda: ""
    };
  }
  if (path === "/buscar") {
    return { vista: "busqueda", busqueda: params.get("q") || "" };
  }
  if (path.startsWith("/producto/")) {
    const id = Number(path.replace("/producto/", "")) || 0;
    return { vista: "detalle", idProducto: id };
  }
  if (path === "/tarjeta-de-regalo") return { vista: "regalo" };
  if (path === "/promociones") return { vista: "promos" };
  if (path === "/blog") return { vista: "blog" };
  if (path === "/contacto") return { vista: "contacto" };
  if (path === "/mi-cuenta") return { vista: "cuenta" };
  if (path === "/carrito") return { vista: "carrito" };
  if (path === "/finalizar-compra") return { vista: "checkout" };
  if (path === "/admin") return { vista: "admin" };

  return { vista: "inicio" };
}

function construirUrlParaVista(vista, opts = {}) {
  switch (vista) {
    case "inicio":
      return "/";
    case "catalogo": {
      const qs = new URLSearchParams();
      if (opts.categoria && opts.categoria !== "Todos los productos") {
        qs.set("categoria", opts.categoria);
      }
      if (opts.subcategoria) {
        qs.set("subcategoria", opts.subcategoria);
      }
      const qStr = qs.toString();
      return qStr ? `/tienda?${qStr}` : "/tienda";
    }
    case "busqueda": {
      const q = (opts.busqueda || "").trim();
      return q ? `/buscar?q=${encodeURIComponent(q)}` : "/buscar";
    }
    case "detalle":
      return opts.idProducto ? `/producto/${opts.idProducto}` : "/tienda";
    case "regalo":
      return "/tarjeta-de-regalo";
    case "promos":
      return "/promociones";
    case "blog":
      return "/blog";
    case "contacto":
      return "/contacto";
    case "cuenta":
      return "/mi-cuenta";
    case "carrito":
      return "/carrito";
    case "checkout":
      return "/finalizar-compra";
    case "admin":
      return "/admin";
    default:
      return "/";
  }
}

export default function App() {
  const rutaInicial = leerRutaDesdeUrl();

  const [vista, setVista] = useState(rutaInicial.vista || "inicio");
  const [mostrarMegaMenu, setMostrarMegaMenu] = useState(false);
  const [miniCarritoAbierto, setMiniCarritoAbierto] = useState(false);

  const [usuarioActual, setUsuarioActual] = useState(() => {
    try {
      const guardado = localStorage.getItem("erdc_usuario_sesion");
      return guardado ? JSON.parse(guardado) : null;
    } catch {
      return null;
    }
  });
  const [mensajeBloqueoCompra, setMensajeBloqueoCompra] = useState("");
  const [direccionesGuardadas, setDireccionesGuardadas] = useState({ facturacion: null, envio: null });

  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(
    rutaInicial.categoria || "Todos los productos"
  );
  const [subcategoriaSeleccionada, setSubcategoriaSeleccionada] = useState(
    rutaInicial.subcategoria || ""
  );
  const [busqueda, setBusqueda] = useState(rutaInicial.busqueda || "");
  const [cantidades, setCantidades] = useState({});
  const [bannerCarritoCatalogo, setBannerCarritoCatalogo] = useState(null);

  const [productoDetalle, setProductoDetalle] = useState(null);
  const [productoIdPendiente, setProductoIdPendiente] = useState(rutaInicial.idProducto || 0);
  const [kitSeleccionadoDesdeInicio, setKitSeleccionadoDesdeInicio] = useState(null);

  const [carrito, setCarrito] = useState([]);
  const [carritoCargadoDesdeSql, setCarritoCargadoDesdeSql] = useState(false);
  const [codigoCupon, setCodigoCupon] = useState("");
  const [descuentoPorcentaje, setDescuentoPorcentaje] = useState(0);
  const [tipoEnvio, setTipoEnvio] = useState("managua");
  const [departamentoEnvio, setDepartamentoEnvio] = useState("Managua");

  const [mensajeEstado, setMensajeEstado] = useState(null);

  const navegarA = useCallback((nuevaVista, opts = {}) => {
    setMostrarMegaMenu(false);

    if (nuevaVista === "catalogo") {
      const cat = opts.categoria !== undefined ? opts.categoria : "Todos los productos";
      const sub = opts.subcategoria !== undefined ? opts.subcategoria : "";
      setCategoriaSeleccionada(cat);
      setSubcategoriaSeleccionada(sub);
    }

    if (nuevaVista === "busqueda") {
      setBusqueda(opts.busqueda !== undefined ? opts.busqueda : "");
    }

    if (nuevaVista === "detalle" && opts.producto) {
      setProductoDetalle(opts.producto);
      setProductoIdPendiente(0);
    }

    setVista(nuevaVista);

    const urlDestino = construirUrlParaVista(nuevaVista, {
      categoria: opts.categoria,
      subcategoria: opts.subcategoria,
      busqueda: opts.busqueda,
      idProducto: opts.producto?.idProducto || opts.idProducto
    });

    const urlActual = window.location.pathname + window.location.search;
    if (!opts.sinPushHistory && urlActual !== urlDestino) {
      window.history.pushState(
        {
          vista: nuevaVista,
          categoria: opts.categoria || "Todos los productos",
          subcategoria: opts.subcategoria || "",
          busqueda: opts.busqueda || "",
          idProducto: opts.producto?.idProducto || opts.idProducto || 0
        },
        "",
        urlDestino
      );
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const manejarPopState = (event) => {
      const estado = event.state || leerRutaDesdeUrl();
      const v = estado.vista || "inicio";
      setMostrarMegaMenu(false);
      setMiniCarritoAbierto(false);

      if (v === "catalogo") {
        setCategoriaSeleccionada(estado.categoria || "Todos los productos");
        setSubcategoriaSeleccionada(estado.subcategoria || "");
      } else if (v === "busqueda") {
        setBusqueda(estado.busqueda || "");
      } else if (v === "detalle" && estado.idProducto) {
        setProductoIdPendiente(estado.idProducto);
      }

      setVista(v);
      window.scrollTo({ top: 0, behavior: "auto" });
    };

    window.addEventListener("popstate", manejarPopState);
    return () => window.removeEventListener("popstate", manejarPopState);
  }, []);

  useEffect(() => {
    if (productoIdPendiente && productos.length > 0) {
      const encontrado = productos.find(
        (p) => Number(p.idProducto) === Number(productoIdPendiente)
      );
      if (encontrado) {
        setProductoDetalle(encontrado);
        setProductoIdPendiente(0);
      }
    }
  }, [productoIdPendiente, productos]);

  useEffect(() => {
    document.documentElement.lang = "es";
    document.documentElement.setAttribute("translate", "no");
    document.body.classList.add("notranslate");
  }, []);

  const cargarCarritoDeUsuario = async (idUsu) => {
    setCarritoCargadoDesdeSql(false);
    if (!idUsu) {
      setCarrito([]);
      setCarritoCargadoDesdeSql(true);
      return;
    }
    try {
      const resp = await fetch(`${API_URL}/api/auth/carrito/${idUsu}?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (resp.ok) {
        const data = await resp.json();
        const parseado = JSON.parse(data.itemsJson || "[]");
        setCarrito(Array.isArray(parseado) ? parseado : []);
      } else {
        setCarrito([]);
      }
    } catch {
      setCarrito([]);
    } finally {
      setCarritoCargadoDesdeSql(true);
    }
  };

  const cargarDireccionesDeUsuario = async (idUsu) => {
    if (!idUsu) {
      setDireccionesGuardadas({ facturacion: null, envio: null });
      return;
    }
    try {
      const resp = await fetch(`${API_URL}/api/auth/direcciones/${idUsu}?t=${Date.now()}`, {
        cache: "no-store"
      });
      if (resp.ok) {
        const data = await resp.json();
        setDireccionesGuardadas({
          facturacion: data.facturacion || null,
          envio: data.envio || null
        });
      }
    } catch {
      // Silencioso
    }
  };

  useEffect(() => {
    cargarCarritoDeUsuario(usuarioActual?.idUsuario || 0);
    cargarDireccionesDeUsuario(usuarioActual?.idUsuario || 0);
  }, [usuarioActual?.idUsuario]);

  useEffect(() => {
    if (!carritoCargadoDesdeSql || !usuarioActual?.idUsuario) return;
    fetch(`${API_URL}/api/auth/carrito/${usuarioActual.idUsuario}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemsJson: JSON.stringify(carrito) })
    }).catch(() => {});
  }, [carrito, carritoCargadoDesdeSql, usuarioActual?.idUsuario]);

  const actualizarSesionUsuario = (datosUsuario) => {
    setUsuarioActual(datosUsuario);
    if (datosUsuario) {
      localStorage.setItem("erdc_usuario_sesion", JSON.stringify(datosUsuario));
      if (!datosUsuario.usaPasswordTemporal) {
        setMensajeBloqueoCompra("");
      }
    } else {
      localStorage.removeItem("erdc_usuario_sesion");
      setCarrito([]);
      setDireccionesGuardadas({ facturacion: null, envio: null });
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem("erdc_usuario_sesion");
    setUsuarioActual(null);
    setCarrito([]);
    setDireccionesGuardadas({ facturacion: null, envio: null });
    setDescuentoPorcentaje(0);
    setCodigoCupon("");
    setMensajeBloqueoCompra("");
    setBannerCarritoCatalogo(null);
    navegarA("cuenta");
  };

  const cargarDatos = async () => {
    try {
      const selloTiempo = Date.now();
      const [resProd, resCat] = await Promise.all([
        fetch(`${API_URL}/api/catalogo?t=${selloTiempo}`, { cache: "no-store" }),
        fetch(`${API_URL}/api/categorias?t=${selloTiempo}`, { cache: "no-store" })
      ]);
      if (resProd.ok) {
        const dataProd = await resProd.json();
        setProductos(Array.isArray(dataProd) ? dataProd : []);
      }
      if (resCat.ok) {
        const dataCat = await resCat.json();
        setCategorias(Array.isArray(dataCat) ? dataCat : []);
      }
    } catch {
      // Espera conexión con el servidor C#
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const productosPublicosActivos = productos.filter(
    (p) =>
      p.activo !== false &&
      p.categoriaActiva !== false &&
      p.subcategoriaActiva !== false
  );

  const mostrarAlerta = (texto, tipo = "ok") => {
    setMensajeEstado({ texto, tipo });
    setTimeout(() => setMensajeEstado(null), 5500);
  };

  const verificarPermisoParaComprar = () => {
    if (!usuarioActual) {
      setMensajeBloqueoCompra("Para realizar un pedido, por favor accede a tu cuenta o regístrate con tu correo electrónico.");
      navegarA("cuenta");
      return false;
    }
    if (usuarioActual.usaPasswordTemporal) {
      setMensajeBloqueoCompra(
        "Restricción de seguridad: Tu cuenta está utilizando una contraseña temporal. Pulsa 'Cambiar contraseña >' en la barra superior o ve a Detalles de la cuenta para establecer tu contraseña definitiva antes de finalizar pedidos."
      );
      navegarA("cuenta");
      return false;
    }
    setMensajeBloqueoCompra("");
    return true;
  };

  const irAFinalizarCompraConValidacion = () => {
    if (!verificarPermisoParaComprar()) return;
    navegarA("checkout");
  };

  const abrirDetalleDeProductoOKit = (prod) => {
    if (!prod) return;
    const esKitPromo =
      String(prod.sku || "").toUpperCase().startsWith("KIT-") ||
      String(prod.categoria || "").toLowerCase() === "promociones";

    if (esKitPromo) {
      setKitSeleccionadoDesdeInicio(prod);
      navegarA("promos");
    } else {
      navegarA("detalle", { producto: prod });
    }
  };

  const cambiarCantidad = (id, delta, maxStock) => {
    setCantidades((prev) => {
      const actual = prev[id] || 1;
      const nuevo = Math.max(1, Math.min(maxStock || 99, actual + delta));
      return { ...prev, [id]: nuevo };
    });
  };

  const agregarAlCarrito = (prod, mostrarBannerEnCatalogo = false) => {
    const esProductoDigital = Boolean(
      prod.esTarjetaRegalo ||
      prod.esDigital ||
      String(prod.sku || "").toUpperCase().startsWith("GIFT-")
    );

    const stockMax = esProductoDigital
      ? 999
      : prod.stock !== undefined && prod.stock !== null
      ? Number(prod.stock)
      : 99;

    if (!esProductoDigital && stockMax <= 0) {
      mostrarAlerta(`El artículo "${prod.nombre}" no tiene stock disponible.`, "error");
      return false;
    }

    const cant = prod.cantidadElegida ? Number(prod.cantidadElegida) : cantidades[prod.idProducto] || 1;
    const enCarritoActual = carrito.find((i) => i.idProducto === prod.idProducto)?.cantidad || 0;

    if (!esProductoDigital && enCarritoActual + cant > stockMax) {
      mostrarAlerta(`Solo hay ${stockMax} unidades disponibles de "${prod.nombre}".`, "error");
      return false;
    }

    setCarrito((prev) => {
      const existe = prev.find((item) => item.idProducto === prod.idProducto);
      if (existe) {
        return prev.map((item) =>
          item.idProducto === prod.idProducto
            ? { ...item, cantidad: esProductoDigital ? item.cantidad + cant : Math.min(stockMax, item.cantidad + cant) }
            : item
        );
      }
      return [
        ...prev,
        {
          idProducto: prod.idProducto,
          sku: prod.sku,
          nombre: prod.nombre,
          imagenUrl: prod.imagenUrl || "",
          precio: Number(prod.precio),
          stockMax,
          cantidad: Number(cant),
          esKit: Boolean(prod.esKit),
          esTarjetaRegalo: esProductoDigital,
          componentesReales: prod.componentesReales || []
        }
      ];
    });

    setCantidades((prev) => ({ ...prev, [prod.idProducto]: 1 }));

    if (mostrarBannerEnCatalogo) {
      setBannerCarritoCatalogo({ nombre: prod.nombre, cantidad: cant });
    }
    return true;
  };

  const actualizarCantidadesCarrito = (mapaCantidades) => {
    setCarrito((prev) =>
      prev
        .map((item) => {
          const nuevaCant =
            mapaCantidades[item.idProducto] !== undefined
              ? Number(mapaCantidades[item.idProducto])
              : Number(item.cantidad);
          const limitada = Math.max(0, Math.min(item.stockMax || 999, nuevaCant));
          return { ...item, cantidad: limitada };
        })
        .filter((item) => item.cantidad > 0)
    );
  };

  const quitarDelCarrito = (idProducto) => {
    setCarrito((prev) => prev.filter((item) => item.idProducto !== idProducto));
  };

  const totalUnidades = carrito.reduce((acc, el) => acc + Number(el.cantidad), 0);
  const subtotal = carrito.reduce((acc, el) => acc + Number(el.precio) * Number(el.cantidad), 0);
  const montoDescuento = Math.round(subtotal * (descuentoPorcentaje / 100) * 100) / 100;
  const baseImponible = Math.max(0, subtotal - montoDescuento);

  const envioManaguaGratis = baseImponible > 500;
  const costoEnvio =
    carrito.length === 0
      ? 0.0
      : tipoEnvio === "departamentos"
      ? 250.0
      : envioManaguaGratis
      ? 0.0
      : 150.0;

  const ivaIncluido = Math.round(baseImponible * 0.15 * 100) / 100;
  const totalPagar = baseImponible + costoEnvio;

  const validarCupon = () => {
    const code = codigoCupon.trim().toUpperCase();
    if (code === "BARMAN10") {
      setDescuentoPorcentaje(10);
      mostrarAlerta("Cupón BARMAN10 aplicado (10% de descuento).");
    } else if (code === "HOSTELERIA15") {
      setDescuentoPorcentaje(15);
      mostrarAlerta("Cupón HOSTELERIA15 aplicado (15% de descuento).");
    } else {
      mostrarAlerta("Código de cupón no válido. Usa BARMAN10 o HOSTELERIA15.", "error");
    }
  };

  const procesarOrdenEnSqlServer = async (tipoTransaccion, datosFacturacion) => {
    if (!verificarPermisoParaComprar()) return null;
    if (carrito.length === 0) {
      mostrarAlerta("El carrito está vacío.", "error");
      return null;
    }

    const descTarjeta = Number(datosFacturacion.descuentoTarjetaRegalo || 0);
    const totalFinalCobro = Math.max(0, totalPagar - descTarjeta);

    try {
      const resp = await fetch(`${API_URL}/api/admin/procesar-orden`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idUsuario: Number(usuarioActual.idUsuario),
          tipoTransaccion,
          empresa: datosFacturacion.empresa,
          ruc: datosFacturacion.ruc,
          calle: datosFacturacion.calle,
          referencias: datosFacturacion.referencias,
          municipio: datosFacturacion.municipio,
          departamento: datosFacturacion.departamento,
          metodoPago: datosFacturacion.metodoPago || "",
          bancoTransferencia: datosFacturacion.bancoTransferencia || "",
          numeroComprobante: datosFacturacion.numeroComprobante || "",
          subtotal: baseImponible,
          envio: costoEnvio,
          iva: ivaIncluido,
          total: totalFinalCobro,
          items: carrito.map((i) => ({
            idProducto: i.idProducto,
            sku: i.sku || "",
            nombre: i.nombre || "",
            cantidad: i.cantidad,
            precioUnitario: i.precio,
            componentes: (i.componentesReales || []).map((c) => ({
              idProducto: c.idProducto,
              cantidad: c.cantidad
            }))
          }))
        })
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        mostrarAlerta(data.mensaje || "No se pudo procesar el pedido.", "error");
        return null;
      }

      const numCliente = data.numeroCorrelativoCliente || 1;

      if (tipoTransaccion === "venta") {
        mostrarAlerta(
          `¡Pedido #${numCliente} realizado con éxito por C$ ${totalFinalCobro.toFixed(2)}! Puedes consultarlo en MI CUENTA > PEDIDOS.`
        );
        setCarrito([]);
        setDescuentoPorcentaje(0);
        setCodigoCupon("");
        await cargarDatos();
        navegarA("cuenta");
      } else {
        window.open(`${API_URL}/api/Pedido/${data.idPedido}/cotizacion-pdf`, "_blank");
        mostrarAlerta(`Cotización #${numCliente} descargada en PDF y registrada en MI CUENTA > DESCARGAS.`);
      }

      return data;
    } catch {
      mostrarAlerta("Verifica que tu servidor C# esté corriendo en https://localhost:7064", "error");
      return null;
    }
  };

  const productosFiltrados = productosPublicosActivos.filter((p) => {
    const esKitPromo =
      String(p.sku || "").toUpperCase().startsWith("KIT-") ||
      String(p.categoria || "").toLowerCase() === "promociones";
    if (esKitPromo) return false;

    const coincideCategoria =
      categoriaSeleccionada === "Todos los productos" ||
      String(p.categoria || "").toLowerCase() === String(categoriaSeleccionada || "").toLowerCase();

    const coincideSubcategoria =
      !subcategoriaSeleccionada ||
      String(p.subcategoria || "").toLowerCase() === String(subcategoriaSeleccionada || "").toLowerCase();

    return coincideCategoria && coincideSubcategoria;
  });

  const tituloBannerCatalogo = subcategoriaSeleccionada
    ? subcategoriaSeleccionada.toUpperCase()
    : categoriaSeleccionada === "Todos los productos"
    ? "TIENDA"
    : categoriaSeleccionada.toUpperCase();

  const rolUsuario = String(usuarioActual?.rol || "").trim().toLowerCase();
  const esAdminPrincipal = rolUsuario === "admin" || rolUsuario === "administrador";
  const esBodega = rolUsuario === "bodega" || rolUsuario === "bodega_ventas" || rolUsuario === "bodega / ventas";
  const esVentas = rolUsuario === "ventas";
  const tieneAccesoPanel = esAdminPrincipal || esBodega || esVentas;

  const textoBotonPanel = esAdminPrincipal
    ? "PANEL ADMIN"
    : esVentas
    ? "PANEL VENTAS"
    : "PANEL BODEGA";

  return (
    <div translate="no" className="notranslate">
      <MiniCarritoLateral
        abierto={miniCarritoAbierto}
        carrito={carrito}
        onCerrar={() => setMiniCarritoAbierto(false)}
        onIrAVerCarrito={() => navegarA("carrito")}
        onIrAFinalizarCompra={irAFinalizarCompraConValidacion}
      />

      {/* FILA SUPERIOR NEGRA */}
      <header className="ltb-top-header">
        <div className="ltb-brand" onClick={() => navegarA("inicio")}>
          <span className="ltb-brand-white">EL RINCÓN DEL</span>
          <span className="ltb-brand-red">COCKTAIL</span>
        </div>

        <BarraBuscadorGlobal
          productos={productosPublicosActivos}
          valorInicial={vista === "busqueda" ? busqueda : ""}
          onSeleccionarProducto={abrirDetalleDeProductoOKit}
          onBuscarCompleto={(q) => navegarA("busqueda", { busqueda: q })}
        />

        <div className="ltb-user-actions">
          {tieneAccesoPanel && (
            <button type="button" className="ltb-action-link" onClick={() => navegarA("admin")}>
              {textoBotonPanel}
            </button>
          )}

          <button
            type="button"
            className="ltb-action-link"
            onClick={() => {
              setMensajeBloqueoCompra("");
              navegarA("cuenta");
            }}
          >
            <span>{usuarioActual ? `MI CUENTA (${usuarioActual.nombreVisible})` : "MI CUENTA"}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#c8102e">
              <path d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z" />
            </svg>
          </button>

          <button
            type="button"
            className="ltb-action-link"
            onClick={() => setMiniCarritoAbierto(true)}
          >
            <span key={`contador-${totalUnidades}`}>{`CARRITO (${totalUnidades})`}</span>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#c8102e" strokeWidth="2.3">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </button>
        </div>
      </header>

      {/* FILA INFERIOR NEGRA CON ÍCONOS BLANCOS SÓLIDOS */}
      <nav className="ltb-sub-navbar">
        <div className="ltb-nav-left">
          <button type="button" className={`ltb-nav-link ${vista === "catalogo" || mostrarMegaMenu ? "active" : ""}`} onClick={() => setMostrarMegaMenu(!mostrarMegaMenu)}>
            TIENDA ▾
          </button>
          <button type="button" className={`ltb-nav-link ${vista === "regalo" ? "active" : ""}`} onClick={() => navegarA("regalo")}>
            TARJETA DE REGALO
          </button>
          <button type="button" className="ltb-nav-promos" onClick={() => navegarA("promos")}>
            ¡PROMOS!
          </button>
          <button type="button" className={`ltb-nav-link ${vista === "blog" ? "active" : ""}`} onClick={() => navegarA("blog")}>
            BLOG
          </button>
          <button type="button" className={`ltb-nav-link ${vista === "contacto" ? "active" : ""}`} onClick={() => navegarA("contacto")}>
            CONTACTO
          </button>
        </div>

        <div className="ltb-nav-right">
          <span className="ltb-nav-info-item">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff">
              <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.58a1 1 0 0 1-.25 1.01l-2.2 2.2z" />
            </svg>
            +505 8888-1234
          </span>
          <span className="ltb-nav-info-item">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="#ffffff">
              <path d="M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
            </svg>
            tienda@elrincondelcocktail.com.ni
          </span>
          <span className="ltb-nav-info-item">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="#ffffff">
              <path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2a3 3 0 0 0 6 0h6a3 3 0 0 0 6 0h2v-5l-3-4zM6 18.5A1.5 1.5 0 1 1 7.5 17 1.5 1.5 0 0 1 6 18.5zm13.5-9 1.96 2.5H17V9.5h2.5zM18 18.5a1.5 1.5 0 1 1 1.5-1.5 1.5 1.5 0 0 1-1.5 1.5z" />
            </svg>
            Envíos gratis en Managua (Superiores a C$ 500)
          </span>
        </div>
      </nav>

      {mostrarMegaMenu && (
        <MegaMenuTienda
          categorias={categorias}
          productos={productosPublicosActivos}
          onSeleccionarCategoria={(nombreCat) =>
            navegarA("catalogo", { categoria: nombreCat, subcategoria: "" })
          }
          onSeleccionarSubcategoria={(nombreCat, nombreSub) =>
            navegarA("catalogo", { categoria: nombreCat, subcategoria: nombreSub })
          }
          onIrAPromos={() => navegarA("promos")}
        />
      )}

      {mensajeEstado && (
        <div className={`alert-banner ${mensajeEstado.tipo === "ok" ? "alert-ok" : "alert-error"}`}>
          <span>{mensajeEstado.texto}</span>
          <button type="button" onClick={() => setMensajeEstado(null)} style={{ background: "none", border: "none", cursor: "pointer", fontWeight: "800" }}>
            X
          </button>
        </div>
      )}

      {vista === "inicio" && (
        <InicioHome
          productos={productosPublicosActivos}
          apiUrl={API_URL}
          onIrACatalogo={(cat) =>
            navegarA("catalogo", { categoria: cat || "Todos los productos", subcategoria: "" })
          }
          onIrAPromos={() => navegarA("promos")}
          onIrABlog={() => navegarA("blog")}
          onIrAContacto={() => navegarA("contacto")}
          onVerDetalleProducto={abrirDetalleDeProductoOKit}
        />
      )}

      {vista === "busqueda" && (
        <VistaResultadosBusqueda
          productos={productosPublicosActivos}
          terminoInicial={busqueda}
          onCambiarTermino={(nuevoQ) => navegarA("busqueda", { busqueda: nuevoQ })}
          onSeleccionarProducto={abrirDetalleDeProductoOKit}
          onAgregarAlCarrito={(prod) => {
            if (agregarAlCarrito(prod, false)) {
              mostrarAlerta(`“${prod.nombre}” se añadió a tu carrito.`);
            }
          }}
          onIrInicio={() => navegarA("inicio")}
        />
      )}

      {vista === "blog" && (
        <VistaBlog
          apiUrl={API_URL}
          usuarioActual={usuarioActual}
          productos={productosPublicosActivos}
          onIrInicio={() => navegarA("inicio")}
          onIrMiCuenta={() => navegarA("cuenta")}
          onCerrarSesion={cerrarSesion}
          onVerProducto={abrirDetalleDeProductoOKit}
          onSeleccionarProductoPorId={(idProd) => {
            const encontrado = productosPublicosActivos.find(
              (p) => Number(p.idProducto) === Number(idProd)
            );
            if (encontrado) abrirDetalleDeProductoOKit(encontrado);
          }}
        />
      )}

      {vista === "cuenta" && (
        <VistaMiCuenta
          usuarioActual={usuarioActual}
          apiUrl={API_URL}
          direccionesGuardadas={direccionesGuardadas}
          onDireccionesActualizadas={cargarDireccionesDeUsuario}
          onUsuarioAutenticado={actualizarSesionUsuario}
          onCerrarSesion={cerrarSesion}
          onIrInicio={() => navegarA("inicio")}
          onIrTienda={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
          onIrPanelAdmin={() => navegarA("admin")}
          mensajeBloqueoCompra={mensajeBloqueoCompra}
        />
      )}

      {vista === "contacto" && (
        <VistaContacto
          apiUrl={API_URL}
          onIrInicio={() => navegarA("inicio")}
        />
      )}

      {vista === "detalle" && (
        <VistaDetalleProducto
          producto={productoDetalle}
          productos={productosPublicosActivos}
          onAgregarAlCarrito={(item) => agregarAlCarrito(item, false)}
          onIrACarrito={() => navegarA("carrito")}
          onIrInicio={() => navegarA("inicio")}
          onIrTienda={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
          onFiltrarCategoria={(cat) => navegarA("catalogo", { categoria: cat, subcategoria: "" })}
          onFiltrarSubcategoria={(cat, sub) => navegarA("catalogo", { categoria: cat, subcategoria: sub })}
          onSeleccionarOtroProducto={(otro) => navegarA("detalle", { producto: otro })}
        />
      )}

      {vista === "regalo" && (
        <VistaTarjetaRegalo
          onAgregarAlCarrito={(item) => agregarAlCarrito(item, false)}
          onIrACarrito={() => navegarA("carrito")}
          onVolverInicio={() => navegarA("inicio")}
        />
      )}

      {vista === "promos" && (
        <VistaPromociones
          productos={productosPublicosActivos}
          kitInicialSeleccionado={kitSeleccionadoDesdeInicio}
          onLimpiarKitInicial={() => setKitSeleccionadoDesdeInicio(null)}
          onAgregarAlCarrito={(item) => agregarAlCarrito(item, false)}
          onIrACarrito={() => navegarA("carrito")}
          onIrACatalogo={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
        />
      )}

      {vista === "admin" && tieneAccesoPanel && (
        <PanelAdminERDC
          usuarioActual={usuarioActual}
          productos={productos}
          categorias={categorias}
          apiUrl={API_URL}
          onRecargarDatos={cargarDatos}
          onVolverTienda={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
        />
      )}

      {vista === "catalogo" && (
        <div>
          <div style={{ background: "#111113", color: "#ffffff", padding: "50px 24px", textAlign: "center" }}>
            <h1 style={{ margin: "0 0 10px 0", fontSize: "34px", fontWeight: "900", letterSpacing: "1px" }}>
              {tituloBannerCatalogo}
            </h1>
            <div style={{ fontSize: "13px", color: "#d4d4d8" }}>
              <span onClick={() => navegarA("inicio")} style={{ cursor: "pointer" }}>Inicio</span>
              {" / "}
              <span
                onClick={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
                style={{ cursor: "pointer" }}
              >
                Tienda
              </span>
              {categoriaSeleccionada !== "Todos los productos" && (
                <>
                  {" / "}
                  <span
                    onClick={() => navegarA("catalogo", { categoria: categoriaSeleccionada, subcategoria: "" })}
                    style={{ cursor: "pointer", fontWeight: subcategoriaSeleccionada ? "400" : "700", color: "#ffffff" }}
                  >
                    {categoriaSeleccionada}
                  </span>
                </>
              )}
              {subcategoriaSeleccionada && (
                <>
                  {" / "}
                  <strong style={{ color: "#ffffff" }}>{subcategoriaSeleccionada}</strong>
                </>
              )}
            </div>
          </div>

          <div className="catalog-container" style={{ paddingTop: "28px" }}>
            {bannerCarritoCatalogo && (
              <div style={{ background: "#000000", color: "#ffffff", padding: "14px 22px", marginBottom: "20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>“{bannerCarritoCatalogo.nombre}” se ha añadido a tu carrito.</span>
                <button type="button" onClick={() => navegarA("carrito")} style={{ background: "transparent", border: "none", color: "#ffffff", fontWeight: "700", cursor: "pointer" }}>
                  Ver carrito &gt;
                </button>
              </div>
            )}

            {productosFiltrados.length === 0 ? (
              <div style={{ padding: "44px", textAlign: "center", border: "1px dashed #d4d4d8", borderRadius: "8px", color: "#52525b" }}>
                No hay productos activos en la subcategoría <strong>{subcategoriaSeleccionada || categoriaSeleccionada}</strong>.
              </div>
            ) : (
              <div className="products-grid">
                {productosFiltrados.map((prod) => (
                  <div className="product-card" key={prod.idProducto}>
                    <div
                      className="product-img-box"
                      onClick={() => abrirDetalleDeProductoOKit(prod)}
                      style={{ cursor: "pointer" }}
                    >
                      {prod.imagenUrl ? (
                        <img src={prod.imagenUrl} alt={prod.nombre} style={{ maxHeight: "155px", maxWidth: "100%", objectFit: "contain" }} />
                      ) : (
                        <IlustracionProducto sku={prod.sku} />
                      )}
                    </div>
                    <div className="product-body">
                      <div
                        className="product-title"
                        onClick={() => abrirDetalleDeProductoOKit(prod)}
                        style={{ cursor: "pointer", color: "#b91c1c" }}
                      >
                        {prod.nombre}
                      </div>
                      <div className="product-specs">{prod.descripcion}</div>
                      <div className="price-stock-row">
                        <span className="product-price">C$ {Number(prod.precio).toFixed(2)}</span>
                        <span className={`stock-pill ${prod.stock <= 5 ? "stock-low" : "stock-ok"}`}>
                          Stock: {prod.stock}
                        </span>
                      </div>
                      <div className="card-actions">
                        <div className="qty-box">
                          <button type="button" className="qty-btn" onClick={() => cambiarCantidad(prod.idProducto, -1, prod.stock)}>-</button>
                          <span className="qty-val">{cantidades[prod.idProducto] || 1}</span>
                          <button type="button" className="qty-btn" onClick={() => cambiarCantidad(prod.idProducto, 1, prod.stock)}>+</button>
                        </div>
                        <button type="button" className="add-cart-btn" onClick={() => agregarAlCarrito(prod, true)}>
                          Añadir al carrito
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {vista === "carrito" && (
        <VistaVerCarrito
          apiUrl={API_URL}
          carrito={carrito}
          onActualizarCantidades={actualizarCantidadesCarrito}
          onQuitarItem={quitarDelCarrito}
          codigoCupon={codigoCupon}
          setCodigoCupon={setCodigoCupon}
          onAplicarCupon={validarCupon}
          descuentoPorcentaje={descuentoPorcentaje}
          tipoEnvio={tipoEnvio}
          setTipoEnvio={setTipoEnvio}
          departamentoEnvio={departamentoEnvio}
          setDepartamentoEnvio={setDepartamentoEnvio}
          subtotal={subtotal}
          montoDescuento={montoDescuento}
          costoEnvio={costoEnvio}
          envioManaguaGratis={envioManaguaGratis}
          ivaIncluido={ivaIncluido}
          totalFinal={totalPagar}
          onIrInicio={() => navegarA("inicio")}
          onIrTienda={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
          onIrAFinalizarCompra={irAFinalizarCompraConValidacion}
        />
      )}

      {vista === "checkout" && (
        <VistaFinalizarCompra
          apiUrl={API_URL}
          carrito={carrito}
          direccionesGuardadas={direccionesGuardadas}
          codigoCupon={codigoCupon}
          setCodigoCupon={setCodigoCupon}
          onAplicarCupon={validarCupon}
          descuentoPorcentaje={descuentoPorcentaje}
          tipoEnvio={tipoEnvio}
          setTipoEnvio={setTipoEnvio}
          departamentoEnvio={departamentoEnvio}
          setDepartamentoEnvio={setDepartamentoEnvio}
          subtotal={subtotal}
          montoDescuento={montoDescuento}
          costoEnvio={costoEnvio}
          envioManaguaGratis={envioManaguaGratis}
          ivaIncluido={ivaIncluido}
          totalFinal={totalPagar}
          onIrInicio={() => navegarA("inicio")}
          onConfirmarPedido={(datosFacturacion) =>
            procesarOrdenEnSqlServer("venta", datosFacturacion)
          }
          onDescargarCotizacionPdf={(datosFacturacion) =>
            procesarOrdenEnSqlServer("cotizacion", datosFacturacion)
          }
        />
      )}

      {/* FOOTER NEGRO Y BOTÓN FLOTANTE DE WHATSAPP EN TODAS LAS VISTAS PÚBLICAS */}
      {vista !== "admin" && (
        <FooterERDC
          onIrInicio={() => navegarA("inicio")}
          onIrTienda={() => navegarA("catalogo", { categoria: "Todos los productos", subcategoria: "" })}
          onIrTarjetaRegalo={() => navegarA("regalo")}
          onIrPromos={() => navegarA("promos")}
          onIrBlog={() => navegarA("blog")}
          onIrContacto={() => navegarA("contacto")}
        />
      )}
    </div>
  );
}