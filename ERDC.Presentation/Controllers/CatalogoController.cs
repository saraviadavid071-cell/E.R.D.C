using System.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ERDC.Infrastructure.Persistence;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api")]
    public class CatalogoController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public CatalogoController(ApplicationDbContext context)
        {
            _context = context;
        }

        private async Task AsegurarEsquemaInicialAsync()
        {
            const string sqlCrearColumnas = @"
                IF COL_LENGTH('productos', 'subcategoria') IS NULL
                    ALTER TABLE productos ADD subcategoria VARCHAR(100) NULL;

                IF COL_LENGTH('productos', 'activo') IS NULL
                    ALTER TABLE productos ADD activo BIT NOT NULL CONSTRAINT DF_productos_activo DEFAULT 1;

                IF COL_LENGTH('categorias', 'subcategorias_lista') IS NULL
                    ALTER TABLE categorias ADD subcategorias_lista VARCHAR(MAX) NULL;

                IF COL_LENGTH('categorias', 'activo') IS NULL
                    ALTER TABLE categorias ADD activo BIT NOT NULL CONSTRAINT DF_categorias_activo DEFAULT 1;

                IF COL_LENGTH('categorias', 'subcategorias_inactivas') IS NULL
                    ALTER TABLE categorias ADD subcategorias_inactivas VARCHAR(MAX) NULL;

                ALTER TABLE productos ALTER COLUMN imagen_url VARCHAR(MAX) NULL;
                ALTER TABLE productos ALTER COLUMN descripcion VARCHAR(MAX) NULL;
            ";
            await _context.Database.ExecuteSqlRawAsync(sqlCrearColumnas);

            // Solo inicializa valores vacíos sin sobrescribir jamás los estados ni ediciones del administrador
            const string sqlValoresIniciales = @"
                IF NOT EXISTS (SELECT 1 FROM categorias WHERE LOWER(nombre) = 'promociones')
                    INSERT INTO categorias (nombre, descripcion, subcategorias_lista, activo)
                    VALUES ('Promociones', 'Kits y paquetes promocionales', 'Kits promocionales', 1);

                UPDATE categorias SET subcategorias_lista = 'Abridores,Cocteleras,Jiggers,Cucharas de bar,Coladores,Morteros'
                WHERE LOWER(nombre) LIKE '%herramienta%' AND subcategorias_lista IS NULL;

                UPDATE categorias SET subcategorias_lista = 'Copas,Vasos mezcladores,Vasos cortos y largos,Jarras y decantadores'
                WHERE LOWER(nombre) LIKE '%cristaler%' AND subcategorias_lista IS NULL;

                UPDATE categorias SET subcategorias_lista = 'Siropes y pures,Bitters,Mezcladores,Licores nacionales'
                WHERE LOWER(nombre) LIKE '%bebida%' AND subcategorias_lista IS NULL;

                UPDATE categorias SET subcategorias_lista = 'Vasos desechables,Pajillas ecologicas,Servilletas de barra'
                WHERE LOWER(nombre) LIKE '%desechable%' AND subcategorias_lista IS NULL;

                UPDATE productos SET subcategoria = 'Cocteleras' WHERE subcategoria IS NULL AND (sku LIKE '%SHK%' OR nombre LIKE '%Coctelera%');
                UPDATE productos SET subcategoria = 'Jiggers' WHERE subcategoria IS NULL AND (sku LIKE '%JIG%' OR nombre LIKE '%Jigger%');
                UPDATE productos SET subcategoria = 'Cucharas de bar' WHERE subcategoria IS NULL AND (sku LIKE '%CUC%' OR nombre LIKE '%Cuchara%');
                UPDATE productos SET subcategoria = 'Abridores' WHERE subcategoria IS NULL AND nombre LIKE '%Abridor%';
                UPDATE productos SET subcategoria = 'Copas' WHERE subcategoria IS NULL AND (sku LIKE '%COP%' OR nombre LIKE '%Copa%');
                UPDATE productos SET subcategoria = 'Vasos mezcladores' WHERE subcategoria IS NULL AND (sku LIKE '%MIX%' OR nombre LIKE '%mezclador%' OR nombre LIKE '%Yarai%');
                UPDATE productos SET subcategoria = 'Vasos cortos y largos' WHERE subcategoria IS NULL AND (sku LIKE '%ROC%' OR nombre LIKE '%rocks%');
                UPDATE productos SET subcategoria = 'Vasos desechables' WHERE subcategoria IS NULL AND (sku LIKE '%VAS%' OR nombre LIKE '%kraft%');
                UPDATE productos SET subcategoria = 'Siropes y pures' WHERE subcategoria IS NULL AND (sku LIKE '%SIR%' OR nombre LIKE '%Sirope%');
                UPDATE productos SET subcategoria = 'Kits promocionales' WHERE subcategoria IS NULL AND sku LIKE 'KIT-%';
            ";
            await _context.Database.ExecuteSqlRawAsync(sqlValoresIniciales);
        }

        [HttpGet("catalogo")]
        public async Task<IActionResult> ObtenerCatalogo()
        {
            Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
            await AsegurarEsquemaInicialAsync();

            var lista = new List<object>();
            var conn = _context.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open)
                await conn.OpenAsync();

            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT 
                    p.id_producto,
                    p.id_categoria,
                    p.sku,
                    p.nombre,
                    ISNULL(p.descripcion, '') AS descripcion,
                    p.precio,
                    ISNULL(p.imagen_url, '') AS imagen_url,
                    ISNULL(c.nombre, 'General') AS categoria_nombre,
                    ISNULL(p.subcategoria, 'General') AS subcategoria,
                    ISNULL(i.stock, 0) AS stock,
                    ISNULL(p.activo, 1) AS prod_activo,
                    ISNULL(c.activo, 1) AS cat_activo,
                    ISNULL(c.subcategorias_inactivas, '') AS subs_inactivas
                FROM productos p
                LEFT JOIN categorias c ON p.id_categoria = c.id_categoria
                LEFT JOIN inventarios i ON p.id_producto = i.id_producto
                ORDER BY p.id_producto DESC;";

            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var catNombre = reader.GetString(7);
                var subNombre = reader.GetString(8);
                var stockActual = reader.GetInt32(9);
                var prodActivo = Convert.ToBoolean(reader.GetValue(10));
                var catActivo = Convert.ToBoolean(reader.GetValue(11));
                var rawSubsInactivas = reader.GetString(12);

                var listaInactivas = string.IsNullOrWhiteSpace(rawSubsInactivas)
                    ? Array.Empty<string>()
                    : rawSubsInactivas.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

                var subcatActiva = !listaInactivas.Any(s => string.Equals(s, subNombre, StringComparison.OrdinalIgnoreCase));

                lista.Add(new
                {
                    idProducto = reader.GetInt32(0),
                    idCategoria = reader.GetInt32(1),
                    sku = reader.GetString(2),
                    nombre = reader.GetString(3),
                    descripcion = reader.GetString(4),
                    precio = reader.GetDecimal(5),
                    imagenUrl = reader.GetString(6),
                    categoria = catNombre,
                    subcategoria = subNombre,
                    stock = stockActual,
                    stockCritico = stockActual <= 5,
                    activo = prodActivo,
                    categoriaActiva = catActivo,
                    subcategoriaActiva = subcatActiva
                });
            }

            return Ok(lista);
        }

        [HttpGet("categorias")]
        public async Task<IActionResult> ObtenerCategorias()
        {
            Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
            await AsegurarEsquemaInicialAsync();

            var lista = new List<object>();
            var conn = _context.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open)
                await conn.OpenAsync();

            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT 
                    id_categoria,
                    nombre,
                    ISNULL(descripcion, ''),
                    ISNULL(subcategorias_lista, ''),
                    ISNULL(activo, 1),
                    ISNULL(subcategorias_inactivas, '')
                FROM categorias
                ORDER BY id_categoria ASC;";

            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var rawSubs = reader.GetString(3);
                var subcategorias = string.IsNullOrWhiteSpace(rawSubs)
                    ? Array.Empty<string>()
                    : rawSubs.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

                var rawInactivas = reader.GetString(5);
                var subcategoriasInactivas = string.IsNullOrWhiteSpace(rawInactivas)
                    ? Array.Empty<string>()
                    : rawInactivas.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

                lista.Add(new
                {
                    idCategoria = reader.GetInt32(0),
                    nombre = reader.GetString(1),
                    descripcion = reader.GetString(2),
                    subcategorias,
                    activo = Convert.ToBoolean(reader.GetValue(4)),
                    subcategoriasInactivas
                });
            }

            return Ok(lista);
        }
    }
}