import React from "react";

const SUBCATEGORIAS_POR_DEFECTO = {
  Herramientas: ["Abridores", "Cocteleras", "Jiggers", "Cucharas de bar", "Coladores", "Morteros"],
  Cristalería: ["Copas", "Vasos mezcladores", "Vasos cortos y largos", "Jarras y decantadores"],
  Bebidas: ["Siropes y pures", "Bitters", "Mezcladores", "Licores nacionales"],
  Desechables: ["Vasos desechables", "Pajillas ecologicas", "Servilletas de barra"]
};

export default function MegaMenuTienda({
  categorias = [],
  productos = [],
  onSeleccionarCategoria,
  onSeleccionarSubcategoria,
  onIrAPromos
}) {
  // Muestra únicamente las categorías que estén Activas (activo !== false)
  const categoriasPrincipales = categorias.filter(
    (c) =>
      c.activo !== false &&
      String(c.nombre || "").trim().toLowerCase() !== "promociones"
  );

  const obtenerSubcategoriasActivasDe = (catObj) => {
    const conjunto = new Set();
    const inactivas = Array.isArray(catObj.subcategoriasInactivas)
      ? catObj.subcategoriasInactivas.map((s) => String(s).trim().toLowerCase())
      : [];

    if (Array.isArray(catObj.subcategorias) && catObj.subcategorias.length > 0) {
      catObj.subcategorias.forEach((s) => {
        if (s && s.trim()) conjunto.add(s.trim());
      });
    } else {
      const porDefecto = SUBCATEGORIAS_POR_DEFECTO[catObj.nombre] || [];
      porDefecto.forEach((s) => conjunto.add(s));
    }

    productos
      .filter(
        (p) =>
          p.activo !== false &&
          String(p.categoria || "").toLowerCase() === String(catObj.nombre || "").toLowerCase() &&
          p.subcategoria &&
          p.subcategoria !== "General" &&
          p.subcategoria !== "Kits promocionales"
      )
      .forEach((p) => conjunto.add(p.subcategoria));

    // Oculta las subcategorías marcadas como desactivadas en el Panel Admin
    return Array.from(conjunto).filter(
      (sub) => !inactivas.includes(String(sub).trim().toLowerCase())
    );
  };

  return (
    <div
      translate="no"
      className="notranslate"
      style={{
        background: "#18181b",
        color: "#ffffff",
        borderBottom: "3px solid #b91c1c",
        padding: "28px 40px",
        boxShadow: "0 14px 28px rgba(0,0,0,0.45)"
      }}
    >
      <div
        style={{
          maxWidth: "1220px",
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: "28px"
        }}
      >
        {categoriasPrincipales.map((cat) => {
          const sublista = obtenerSubcategoriasActivasDe(cat);
          return (
            <div key={cat.idCategoria}>
              <div
                onClick={() => onSeleccionarCategoria(cat.nombre)}
                style={{
                  fontSize: "14px",
                  fontWeight: "900",
                  textTransform: "uppercase",
                  color: "#ffffff",
                  borderBottom: "1px solid #3f3f46",
                  paddingBottom: "8px",
                  marginBottom: "12px",
                  cursor: "pointer",
                  letterSpacing: "0.5px"
                }}
              >
                {cat.nombre}
              </div>

              <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
                {sublista.map((sub) => (
                  <li key={sub}>
                    <button
                      type="button"
                      onClick={() => onSeleccionarSubcategoria(cat.nombre, sub)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: "#d4d4d8",
                        fontSize: "13px",
                        padding: 0,
                        cursor: "pointer",
                        textAlign: "left"
                      }}
                      onMouseOver={(e) => (e.currentTarget.style.color = "#ef4444")}
                      onMouseOut={(e) => (e.currentTarget.style.color = "#d4d4d8")}
                    >
                      {sub}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}

        <div>
          <div
            style={{
              fontSize: "14px",
              fontWeight: "900",
              textTransform: "uppercase",
              color: "#ffffff",
              borderBottom: "1px solid #3f3f46",
              paddingBottom: "8px",
              marginBottom: "12px"
            }}
          >
            CATÁLOGO COMPLETO
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button
              type="button"
              onClick={() => onSeleccionarCategoria("Todos los productos")}
              style={{
                background: "#27272a",
                color: "#ffffff",
                border: "1px solid #3f3f46",
                padding: "9px 12px",
                borderRadius: "4px",
                fontSize: "12px",
                fontWeight: "700",
                cursor: "pointer",
                textAlign: "left"
              }}
            >
              Ver todos los utensilios
            </button>
            <button
              type="button"
              onClick={onIrAPromos}
              style={{
                background: "#b91c1c",
                color: "#ffffff",
                border: "none",
                padding: "9px 12px",
                borderRadius: "4px",
                fontSize: "12px",
                fontWeight: "800",
                cursor: "pointer",
                textAlign: "left"
              }}
            >
              Ver Kits en Promociones
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}