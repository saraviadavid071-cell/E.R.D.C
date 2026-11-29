using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PedidosAdminController : ControllerBase
    {
        private readonly string _connectionString;

        private static readonly HashSet<string> EstadosValidos = new(StringComparer.OrdinalIgnoreCase)
        {
            "Pendiente de verificación",
            "Pagado",
            "En preparación",
            "Enviado",
            "Entregado",
            "Cancelado"
        };

        public PedidosAdminController(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("No se encontró 'DefaultConnection'.");
        }

        private async Task<bool> TablaExisteAsync(SqlConnection conn, string tabla)
        {
            const string sql = "SELECT CASE WHEN OBJECT_ID(@t, 'U') IS NOT NULL THEN 1 ELSE 0 END";
            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@t", $"dbo.{tabla}");
            return Convert.ToInt32(await cmd.ExecuteScalarAsync()) == 1;
        }

        private async Task<HashSet<string>> ObtenerColumnasAsync(SqlConnection conn, string tabla)
        {
            var cols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            const string sql = @"
                SELECT COLUMN_NAME
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = @tabla";
            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@tabla", tabla);
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                cols.Add(reader.GetString(0));
            }
            return cols;
        }

        private static string? PrimeraColumna(HashSet<string> cols, params string[] candidatas)
        {
            return candidatas.FirstOrDefault(c => cols.Contains(c));
        }

        private async Task AsegurarColumnasPedidosAsync(SqlConnection conn)
        {
            if (!await TablaExisteAsync(conn, "pedidos")) return;

            const string sql = @"
                IF COL_LENGTH('dbo.pedidos', 'metodo_pago') IS NULL
                    ALTER TABLE dbo.pedidos ADD metodo_pago NVARCHAR(100) NULL;
                IF COL_LENGTH('dbo.pedidos', 'banco_transferencia') IS NULL
                    ALTER TABLE dbo.pedidos ADD banco_transferencia NVARCHAR(120) NULL;
                IF COL_LENGTH('dbo.pedidos', 'numero_comprobante') IS NULL
                    ALTER TABLE dbo.pedidos ADD numero_comprobante NVARCHAR(120) NULL;
                IF COL_LENGTH('dbo.pedidos', 'stock_devuelto') IS NULL
                    ALTER TABLE dbo.pedidos ADD stock_devuelto BIT NOT NULL DEFAULT 0;";
            using var cmd = new SqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }

        private async Task<string?> DetectarTablaDetalleAsync(SqlConnection conn)
        {
            string[] candidatas = { "detalle_pedidos", "detalles_pedido", "pedido_detalles", "detalle_pedido" };
            foreach (var t in candidatas)
            {
                if (await TablaExisteAsync(conn, t)) return t;
            }
            return null;
        }

        // ============================================================
        // 1. LISTADO GENERAL DE PEDIDOS (Más reciente a más antiguo)
        // ============================================================
        [HttpGet]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> ListarPedidos()
        {
            var resultado = new List<object>();

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasPedidosAsync(conn);

            if (!await TablaExisteAsync(conn, "pedidos"))
                return Ok(resultado);

            var pCols = await ObtenerColumnasAsync(conn, "pedidos");
            var uCols = await ObtenerColumnasAsync(conn, "usuarios");
            bool tienePagos = await TablaExisteAsync(conn, "pagos");
            var pagCols = tienePagos ? await ObtenerColumnasAsync(conn, "pagos") : new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            string colId = PrimeraColumna(pCols, "id_pedido", "id") ?? "id_pedido";
            string? colUsuario = PrimeraColumna(pCols, "id_usuario", "usuario_id");
            string? colFecha = PrimeraColumna(pCols, "fecha_pedido", "fecha_creacion", "fecha");
            string? colTotal = PrimeraColumna(pCols, "total", "monto_total");
            string? colEstado = PrimeraColumna(pCols, "estado", "estado_pedido");
            string? colMetodo = PrimeraColumna(pCols, "metodo_pago");
            string? colBanco = PrimeraColumna(pCols, "banco_transferencia", "banco");
            string? colRef = PrimeraColumna(pCols, "numero_comprobante", "referencia_pago", "comprobante");

            string? colUNombre = PrimeraColumna(uCols, "nombre", "nombre_completo", "nombre_visible");
            string? colUApellidos = PrimeraColumna(uCols, "apellidos", "apellido");
            string? colUEmail = PrimeraColumna(uCols, "email", "correo");

            string exprCliente = colUsuario != null && colUNombre != null
                ? (colUApellidos != null
                    ? $"LTRIM(RTRIM(ISNULL(u.{colUNombre}, '') + ' ' + ISNULL(u.{colUApellidos}, '')))"
                    : $"ISNULL(u.{colUNombre}, '')")
                : "'Cliente'";

            string exprEmail = colUsuario != null && colUEmail != null ? $"ISNULL(u.{colUEmail}, '')" : "''";

            string joinUsuario = colUsuario != null && uCols.Contains("id_usuario")
                ? $"LEFT JOIN dbo.usuarios u ON u.id_usuario = p.{colUsuario}"
                : "";

            string joinPagos = "";
            string exprMetodo = colMetodo != null ? $"ISNULL(p.{colMetodo}, 'No especificado')" : "'No especificado'";
            string exprBanco = colBanco != null ? $"ISNULL(p.{colBanco}, '')" : "''";
            string exprRef = colRef != null ? $"ISNULL(p.{colRef}, '')" : "''";

            if (tienePagos && pagCols.Contains("id_pedido"))
            {
                joinPagos = $"OUTER APPLY (SELECT TOP 1 * FROM dbo.pagos pg WHERE pg.id_pedido = p.{colId} ORDER BY 1 DESC) pg";
                string? pgMetodo = PrimeraColumna(pagCols, "metodo_pago", "metodo");
                string? pgBanco = PrimeraColumna(pagCols, "banco", "banco_transferencia");
                string? pgRef = PrimeraColumna(pagCols, "referencia", "numero_comprobante", "referencia_pago", "comprobante");

                if (pgMetodo != null) exprMetodo = $"COALESCE(NULLIF(p.{colMetodo}, ''), pg.{pgMetodo}, 'No especificado')";
                if (pgBanco != null) exprBanco = $"COALESCE(NULLIF(p.{colBanco}, ''), pg.{pgBanco}, '')";
                if (pgRef != null) exprRef = $"COALESCE(NULLIF(p.{colRef}, ''), pg.{pgRef}, '')";
            }

            string filtroNoCotizacion = colEstado != null
                ? $"WHERE UPPER(LTRIM(RTRIM(ISNULL(p.{colEstado}, '')))) NOT IN ('COTIZACION', 'COTIZACIÓN')"
                : "";

            string sql = $@"
                SELECT
                    p.{colId} AS IdPedido,
                    {(colFecha != null ? $"p.{colFecha}" : "GETDATE()")} AS Fecha,
                    {exprCliente} AS Cliente,
                    {exprEmail} AS Email,
                    {exprMetodo} AS MetodoPago,
                    {(colTotal != null ? $"ISNULL(p.{colTotal}, 0)" : "0")} AS Total,
                    {(colEstado != null ? $"ISNULL(p.{colEstado}, 'Pendiente de verificación')" : "'Pendiente de verificación'")} AS Estado,
                    {exprBanco} AS Banco,
                    {exprRef} AS Comprobante
                FROM dbo.pedidos p
                {joinUsuario}
                {joinPagos}
                {filtroNoCotizacion}
                ORDER BY p.{colId} DESC";

            using var cmd = new SqlCommand(sql, conn);
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                int idPed = reader.GetInt32(0);
                string cliente = reader.IsDBNull(2) ? "" : reader.GetString(2).Trim();
                string email = reader.IsDBNull(3) ? "" : reader.GetString(3).Trim();
                if (string.IsNullOrWhiteSpace(cliente)) cliente = string.IsNullOrWhiteSpace(email) ? "Cliente invitado" : email;

                resultado.Add(new
                {
                    idPedido = idPed,
                    numeroPedido = $"PED-{idPed:D5}",
                    fecha = reader.IsDBNull(1) ? DateTime.Now : reader.GetDateTime(1),
                    cliente,
                    email,
                    metodoPago = reader.IsDBNull(4) ? "No especificado" : reader.GetString(4),
                    total = reader.IsDBNull(5) ? 0m : Convert.ToDecimal(reader.GetValue(5)),
                    estado = reader.IsDBNull(6) ? "Pendiente de verificación" : reader.GetString(6),
                    bancoTransferencia = reader.IsDBNull(7) ? "" : reader.GetString(7),
                    numeroComprobante = reader.IsDBNull(8) ? "" : reader.GetString(8)
                });
            }

            return Ok(resultado);
        }

        // ============================================================
        // 2. DETALLE COMPLETO DEL PEDIDO + COMPROBANTE + ARTÍCULOS
        // ============================================================
        [HttpGet("{id:int}")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> ObtenerDetallePedido(int id)
        {
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasPedidosAsync(conn);

            var pCols = await ObtenerColumnasAsync(conn, "pedidos");
            var uCols = await ObtenerColumnasAsync(conn, "usuarios");
            var dCols = await TablaExisteAsync(conn, "direcciones")
                ? await ObtenerColumnasAsync(conn, "direcciones")
                : new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            string colId = PrimeraColumna(pCols, "id_pedido", "id") ?? "id_pedido";
            string? colUsuario = PrimeraColumna(pCols, "id_usuario", "usuario_id");
            string? colFecha = PrimeraColumna(pCols, "fecha_pedido", "fecha_creacion", "fecha");
            string? colSubtotal = PrimeraColumna(pCols, "subtotal");
            string? colEnvio = PrimeraColumna(pCols, "costo_envio", "envio");
            string? colTotal = PrimeraColumna(pCols, "total", "monto_total");
            string? colEstado = PrimeraColumna(pCols, "estado", "estado_pedido");
            string? colMetodo = PrimeraColumna(pCols, "metodo_pago");
            string? colBanco = PrimeraColumna(pCols, "banco_transferencia", "banco");
            string? colRef = PrimeraColumna(pCols, "numero_comprobante", "referencia_pago", "comprobante");
            string? colNotas = PrimeraColumna(pCols, "notas_pedido", "notas", "observaciones");
            string? colIdDir = PrimeraColumna(pCols, "id_direccion", "direccion_id");
            string? colDirTexto = PrimeraColumna(pCols, "direccion_envio", "direccion_entrega", "direccion");
            string? colDeptoPed = PrimeraColumna(pCols, "departamento_envio", "departamento");
            string? colMuniPed = PrimeraColumna(pCols, "municipio", "ciudad");
            string? colTelPed = PrimeraColumna(pCols, "telefono", "telefono_contacto");

            string sqlPed = $@"
                SELECT
                    p.{colId},
                    {(colUsuario != null ? $"ISNULL(p.{colUsuario}, 0)" : "0")},
                    {(colFecha != null ? $"p.{colFecha}" : "GETDATE()")},
                    {(colSubtotal != null ? $"ISNULL(p.{colSubtotal}, 0)" : "0")},
                    {(colEnvio != null ? $"ISNULL(p.{colEnvio}, 0)" : "0")},
                    {(colTotal != null ? $"ISNULL(p.{colTotal}, 0)" : "0")},
                    {(colEstado != null ? $"ISNULL(p.{colEstado}, 'Pendiente de verificación')" : "'Pendiente de verificación'")},
                    {(colMetodo != null ? $"ISNULL(p.{colMetodo}, 'No especificado')" : "'No especificado'")},
                    {(colBanco != null ? $"ISNULL(p.{colBanco}, '')" : "''")},
                    {(colRef != null ? $"ISNULL(p.{colRef}, '')" : "''")},
                    {(colNotas != null ? $"ISNULL(p.{colNotas}, '')" : "''")},
                    {(colIdDir != null ? $"ISNULL(p.{colIdDir}, 0)" : "0")},
                    {(colDirTexto != null ? $"ISNULL(p.{colDirTexto}, '')" : "''")},
                    {(colDeptoPed != null ? $"ISNULL(p.{colDeptoPed}, '')" : "''")},
                    {(colMuniPed != null ? $"ISNULL(p.{colMuniPed}, '')" : "''")},
                    {(colTelPed != null ? $"ISNULL(p.{colTelPed}, '')" : "''")}
                FROM dbo.pedidos p
                WHERE p.{colId} = @id";

            int idUsuario = 0, idDireccion = 0;
            DateTime fecha = DateTime.Now;
            decimal subtotal = 0, costoEnvio = 0, total = 0;
            string estado = "", metodoPago = "", banco = "", comprobante = "", notas = "";
            string dirCalle = "", departamento = "", municipio = "", telefono = "", referencias = "";
            string clienteNombre = "", clienteEmail = "";

            using (var cmd = new SqlCommand(sqlPed, conn))
            {
                cmd.Parameters.AddWithValue("@id", id);
                using var r = await cmd.ExecuteReaderAsync();
                if (!await r.ReadAsync())
                    return NotFound(new { mensaje = "Pedido no encontrado." });

                idUsuario = Convert.ToInt32(r.GetValue(1));
                fecha = r.IsDBNull(2) ? DateTime.Now : r.GetDateTime(2);
                subtotal = Convert.ToDecimal(r.GetValue(3));
                costoEnvio = Convert.ToDecimal(r.GetValue(4));
                total = Convert.ToDecimal(r.GetValue(5));
                estado = r.GetString(6);
                metodoPago = r.GetString(7);
                banco = r.GetString(8);
                comprobante = r.GetString(9);
                notas = r.GetString(10);
                idDireccion = Convert.ToInt32(r.GetValue(11));
                dirCalle = r.GetString(12);
                departamento = r.GetString(13);
                municipio = r.GetString(14);
                telefono = r.GetString(15);
            }

            // Datos del usuario
            if (idUsuario > 0 && uCols.Contains("id_usuario"))
            {
                string? colUNom = PrimeraColumna(uCols, "nombre", "nombre_completo", "nombre_visible");
                string? colUApe = PrimeraColumna(uCols, "apellidos", "apellido");
                string? colUEm = PrimeraColumna(uCols, "email", "correo");
                string? colUTel = PrimeraColumna(uCols, "telefono", "celular");

                string sqlU = $@"
                    SELECT
                        {(colUNom != null ? $"ISNULL({colUNom}, '')" : "''")},
                        {(colUApe != null ? $"ISNULL({colUApe}, '')" : "''")},
                        {(colUEm != null ? $"ISNULL({colUEm}, '')" : "''")},
                        {(colUTel != null ? $"ISNULL({colUTel}, '')" : "''")}
                    FROM dbo.usuarios
                    WHERE id_usuario = @idUsu";

                using var cmdU = new SqlCommand(sqlU, conn);
                cmdU.Parameters.AddWithValue("@idUsu", idUsuario);
                using var rU = await cmdU.ExecuteReaderAsync();
                if (await rU.ReadAsync())
                {
                    clienteNombre = $"{rU.GetString(0)} {rU.GetString(1)}".Trim();
                    clienteEmail = rU.GetString(2);
                    if (string.IsNullOrWhiteSpace(telefono)) telefono = rU.GetString(3);
                }
            }

            // Dirección de entrega (desde id_direccion del pedido o última dirección del usuario)
            if (dCols.Count > 0)
            {
                string? colDId = PrimeraColumna(dCols, "id_direccion", "id");
                string? colDNom = PrimeraColumna(dCols, "nombre_receptor", "nombre");
                string? colDApe = PrimeraColumna(dCols, "apellidos_receptor", "apellidos");
                string? colDDepto = PrimeraColumna(dCols, "departamento", "provincia");
                string? colDMuni = PrimeraColumna(dCols, "municipio", "ciudad");
                string? colDCalle = PrimeraColumna(dCols, "direccion_calle", "direccion", "calle");
                string? colDRef = PrimeraColumna(dCols, "referencias", "referencia");
                string? colDTel = PrimeraColumna(dCols, "telefono", "telefono_contacto");

                string? whereDir = null;
                if (idDireccion > 0 && colDId != null)
                    whereDir = $"WHERE {colDId} = @idDir";
                else if (idUsuario > 0 && dCols.Contains("id_usuario"))
                    whereDir = $"WHERE id_usuario = @idUsu ORDER BY {colDId ?? "1"} DESC";

                if (whereDir != null)
                {
                    string sqlD = $@"
                        SELECT TOP 1
                            {(colDNom != null ? $"ISNULL({colDNom}, '')" : "''")},
                            {(colDApe != null ? $"ISNULL({colDApe}, '')" : "''")},
                            {(colDDepto != null ? $"ISNULL({colDDepto}, '')" : "''")},
                            {(colDMuni != null ? $"ISNULL({colDMuni}, '')" : "''")},
                            {(colDCalle != null ? $"ISNULL({colDCalle}, '')" : "''")},
                            {(colDRef != null ? $"ISNULL({colDRef}, '')" : "''")},
                            {(colDTel != null ? $"ISNULL({colDTel}, '')" : "''")}
                        FROM dbo.direcciones
                        {whereDir}";

                    using var cmdD = new SqlCommand(sqlD, conn);
                    cmdD.Parameters.AddWithValue("@idDir", idDireccion);
                    cmdD.Parameters.AddWithValue("@idUsu", idUsuario);
                    using var rD = await cmdD.ExecuteReaderAsync();
                    if (await rD.ReadAsync())
                    {
                        string nomRec = $"{rD.GetString(0)} {rD.GetString(1)}".Trim();
                        if (string.IsNullOrWhiteSpace(clienteNombre) && !string.IsNullOrWhiteSpace(nomRec))
                            clienteNombre = nomRec;
                        if (string.IsNullOrWhiteSpace(departamento)) departamento = rD.GetString(2);
                        if (string.IsNullOrWhiteSpace(municipio)) municipio = rD.GetString(3);
                        if (string.IsNullOrWhiteSpace(dirCalle)) dirCalle = rD.GetString(4);
                        if (string.IsNullOrWhiteSpace(referencias)) referencias = rD.GetString(5);
                        if (string.IsNullOrWhiteSpace(telefono)) telefono = rD.GetString(6);
                    }
                }
            }

            // Datos de tabla pagos si existe
            if (await TablaExisteAsync(conn, "pagos"))
            {
                var pagCols = await ObtenerColumnasAsync(conn, "pagos");
                if (pagCols.Contains("id_pedido"))
                {
                    string? pgMetodo = PrimeraColumna(pagCols, "metodo_pago", "metodo");
                    string? pgBanco = PrimeraColumna(pagCols, "banco", "banco_transferencia");
                    string? pgRef = PrimeraColumna(pagCols, "referencia", "numero_comprobante", "referencia_pago", "comprobante");

                    string sqlPg = $@"
                        SELECT TOP 1
                            {(pgMetodo != null ? $"ISNULL({pgMetodo}, '')" : "''")},
                            {(pgBanco != null ? $"ISNULL({pgBanco}, '')" : "''")},
                            {(pgRef != null ? $"ISNULL({pgRef}, '')" : "''")}
                        FROM dbo.pagos
                        WHERE id_pedido = @id
                        ORDER BY 1 DESC";

                    using var cmdPg = new SqlCommand(sqlPg, conn);
                    cmdPg.Parameters.AddWithValue("@id", id);
                    using var rPg = await cmdPg.ExecuteReaderAsync();
                    if (await rPg.ReadAsync())
                    {
                        if (string.IsNullOrWhiteSpace(metodoPago) || metodoPago == "No especificado")
                            metodoPago = string.IsNullOrWhiteSpace(rPg.GetString(0)) ? metodoPago : rPg.GetString(0);
                        if (string.IsNullOrWhiteSpace(banco)) banco = rPg.GetString(1);
                        if (string.IsNullOrWhiteSpace(comprobante)) comprobante = rPg.GetString(2);
                    }
                }
            }

            // Lista de artículos comprados
            var articulos = new List<object>();
            string? tablaDet = await DetectarTablaDetalleAsync(conn);
            if (tablaDet != null)
            {
                var detCols = await ObtenerColumnasAsync(conn, tablaDet);
                string? colDetPed = PrimeraColumna(detCols, "id_pedido", "pedido_id");
                string? colDetProd = PrimeraColumna(detCols, "id_producto", "producto_id");
                string? colDetCant = PrimeraColumna(detCols, "cantidad");
                string? colDetPrecio = PrimeraColumna(detCols, "precio_unitario", "precio");

                if (colDetPed != null && colDetProd != null && colDetCant != null)
                {
                    string sqlDet = $@"
                        SELECT
                            d.{colDetProd},
                            ISNULL(pr.sku, ''),
                            ISNULL(pr.nombre, 'Artículo'),
                            d.{colDetCant},
                            {(colDetPrecio != null ? $"ISNULL(d.{colDetPrecio}, 0)" : "ISNULL(pr.precio, 0)")}
                        FROM dbo.{tablaDet} d
                        LEFT JOIN dbo.productos pr ON pr.id_producto = d.{colDetProd}
                        WHERE d.{colDetPed} = @id";

                    using var cmdDet = new SqlCommand(sqlDet, conn);
                    cmdDet.Parameters.AddWithValue("@id", id);
                    using var rDet = await cmdDet.ExecuteReaderAsync();
                    while (await rDet.ReadAsync())
                    {
                        string sku = rDet.GetString(1);
                        int cant = Convert.ToInt32(rDet.GetValue(3));
                        decimal precioUnit = Convert.ToDecimal(rDet.GetValue(4));
                        string tipoArticulo = sku.StartsWith("GIFT-", StringComparison.OrdinalIgnoreCase)
                            ? "Tarjeta de Regalo"
                            : sku.StartsWith("KIT-", StringComparison.OrdinalIgnoreCase)
                                ? "Kit / Promoción"
                                : "Producto";

                        articulos.Add(new
                        {
                            idProducto = Convert.ToInt32(rDet.GetValue(0)),
                            sku,
                            nombre = rDet.GetString(2),
                            tipo = tipoArticulo,
                            cantidad = cant,
                            precioUnitario = precioUnit,
                            subtotal = cant * precioUnit
                        });
                    }
                }
            }

            if (subtotal == 0 && articulos.Count > 0)
            {
                subtotal = Math.Max(0, total - costoEnvio);
            }

            string zonaEntrega = string.IsNullOrWhiteSpace(departamento)
                ? "No especificada"
                : departamento.Equals("Managua", StringComparison.OrdinalIgnoreCase)
                    ? "Managua"
                    : $"Departamento ({departamento})";

            return Ok(new
            {
                idPedido = id,
                numeroPedido = $"PED-{id:D5}",
                fecha,
                estado,
                cliente = new
                {
                    nombre = string.IsNullOrWhiteSpace(clienteNombre) ? "Cliente" : clienteNombre,
                    email = clienteEmail,
                    telefono = string.IsNullOrWhiteSpace(telefono) ? "No registrado" : telefono
                },
                entrega = new
                {
                    zona = zonaEntrega,
                    departamento,
                    municipio,
                    direccion = string.IsNullOrWhiteSpace(dirCalle) ? "No registrada" : dirCalle,
                    referencias,
                    notas
                },
                pago = new
                {
                    metodoPago,
                    esTransferencia = metodoPago.Contains("transferencia", StringComparison.OrdinalIgnoreCase),
                    bancoTransferencia = banco,
                    numeroComprobante = comprobante
                },
                resumen = new
                {
                    subtotal,
                    costoEnvio,
                    total
                },
                articulos
            });
        }

        // ============================================================
        // 3. CAMBIAR ESTADO DEL PEDIDO (Devuelve stock si se cancela)
        // ============================================================
        [HttpPost("{id:int}/estado")]
        public async Task<IActionResult> CambiarEstadoPedido(int id, [FromBody] CambiarEstadoPedidoDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto?.NuevoEstado))
                return BadRequest(new { mensaje = "Debes indicar el nuevo estado." });

            string estadoNormalizado = EstadosValidos.FirstOrDefault(
                e => e.Equals(dto.NuevoEstado.Trim(), StringComparison.OrdinalIgnoreCase)
            ) ?? "";

            if (string.IsNullOrEmpty(estadoNormalizado))
                return BadRequest(new { mensaje = "Estado no válido." });

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasPedidosAsync(conn);

            var pCols = await ObtenerColumnasAsync(conn, "pedidos");
            string colId = PrimeraColumna(pCols, "id_pedido", "id") ?? "id_pedido";
            string colEstado = PrimeraColumna(pCols, "estado", "estado_pedido") ?? "estado";

            string? tablaDet = await DetectarTablaDetalleAsync(conn);
            bool tieneInventario = await TablaExisteAsync(conn, "inventario");
            var invCols = tieneInventario ? await ObtenerColumnasAsync(conn, "inventario") : new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var prodCols = await ObtenerColumnasAsync(conn, "productos");

            using var tx = conn.BeginTransaction();
            try
            {
                string estadoAnterior = "";
                bool stockYaDevuelto = false;

                using (var cmdLeer = new SqlCommand(
                    $"SELECT ISNULL({colEstado}, ''), ISNULL(stock_devuelto, 0) FROM dbo.pedidos WHERE {colId} = @id",
                    conn, tx))
                {
                    cmdLeer.Parameters.AddWithValue("@id", id);
                    using var r = await cmdLeer.ExecuteReaderAsync();
                    if (!await r.ReadAsync())
                    {
                        tx.Rollback();
                        return NotFound(new { mensaje = "Pedido no encontrado." });
                    }
                    estadoAnterior = r.GetString(0);
                    stockYaDevuelto = r.GetBoolean(1);
                }

                bool debeDevolverStock =
                    estadoNormalizado.Equals("Cancelado", StringComparison.OrdinalIgnoreCase) &&
                    !estadoAnterior.Equals("Cancelado", StringComparison.OrdinalIgnoreCase) &&
                    !stockYaDevuelto;

                int unidadesDevueltas = 0;

                if (debeDevolverStock && tablaDet != null)
                {
                    var detCols = await ObtenerColumnasAsync(conn, tablaDet);
                    string? colDetPed = PrimeraColumna(detCols, "id_pedido", "pedido_id");
                    string? colDetProd = PrimeraColumna(detCols, "id_producto", "producto_id");
                    string? colDetCant = PrimeraColumna(detCols, "cantidad");

                    if (colDetPed != null && colDetProd != null && colDetCant != null)
                    {
                        var items = new List<(int IdProd, string Sku, int Cant)>();
                        using (var cmdItems = new SqlCommand($@"
                            SELECT d.{colDetProd}, ISNULL(pr.sku, ''), d.{colDetCant}
                            FROM dbo.{tablaDet} d
                            LEFT JOIN dbo.productos pr ON pr.id_producto = d.{colDetProd}
                            WHERE d.{colDetPed} = @id", conn, tx))
                        {
                            cmdItems.Parameters.AddWithValue("@id", id);
                            using var rItems = await cmdItems.ExecuteReaderAsync();
                            while (await rItems.ReadAsync())
                            {
                                items.Add((
                                    Convert.ToInt32(rItems.GetValue(0)),
                                    rItems.GetString(1),
                                    Convert.ToInt32(rItems.GetValue(2))
                                ));
                            }
                        }

                        string? colInvStock = PrimeraColumna(invCols, "stock_actual", "cantidad", "stock");
                        string? colProdStock = PrimeraColumna(prodCols, "stock", "stock_actual");

                        foreach (var item in items)
                        {
                            // Las tarjetas de regalo son digitales, no llevan inventario físico
                            if (item.Sku.StartsWith("GIFT-", StringComparison.OrdinalIgnoreCase))
                                continue;

                            if (tieneInventario && colInvStock != null && invCols.Contains("id_producto"))
                            {
                                using var cmdInv = new SqlCommand(
                                    $"UPDATE dbo.inventario SET {colInvStock} = ISNULL({colInvStock}, 0) + @cant WHERE id_producto = @idProd",
                                    conn, tx);
                                cmdInv.Parameters.AddWithValue("@cant", item.Cant);
                                cmdInv.Parameters.AddWithValue("@idProd", item.IdProd);
                                await cmdInv.ExecuteNonQueryAsync();
                            }

                            if (colProdStock != null)
                            {
                                using var cmdProd = new SqlCommand(
                                    $"UPDATE dbo.productos SET {colProdStock} = ISNULL({colProdStock}, 0) + @cant WHERE id_producto = @idProd",
                                    conn, tx);
                                cmdProd.Parameters.AddWithValue("@cant", item.Cant);
                                cmdProd.Parameters.AddWithValue("@idProd", item.IdProd);
                                await cmdProd.ExecuteNonQueryAsync();
                            }

                            unidadesDevueltas += item.Cant;
                        }
                    }
                }

                string sqlUpd = debeDevolverStock
                    ? $"UPDATE dbo.pedidos SET {colEstado} = @estado, stock_devuelto = 1 WHERE {colId} = @id"
                    : $"UPDATE dbo.pedidos SET {colEstado} = @estado WHERE {colId} = @id";

                using (var cmdUpd = new SqlCommand(sqlUpd, conn, tx))
                {
                    cmdUpd.Parameters.AddWithValue("@estado", estadoNormalizado);
                    cmdUpd.Parameters.AddWithValue("@id", id);
                    await cmdUpd.ExecuteNonQueryAsync();
                }

                if (estadoNormalizado.Equals("Pagado", StringComparison.OrdinalIgnoreCase))
                {
                    await TarjetasRegaloController.GenerarTarjetasParaPedidoAsync(conn, tx, id);
                }

                tx.Commit();

                string msg = debeDevolverStock
                    ? $"Pedido #{id:D5} marcado como Cancelado y se devolvieron {unidadesDevueltas} unidad(es) al inventario."
                    : $"Estado del pedido #{id:D5} actualizado a \"{estadoNormalizado}\".";

                return Ok(new { mensaje = msg, estado = estadoNormalizado, stockDevuelto = debeDevolverStock });
            }
            catch (Exception ex)
            {
                tx.Rollback();
                return StatusCode(500, new { mensaje = $"Error al actualizar el estado: {ex.Message}" });
            }
        }
    }

    public class CambiarEstadoPedidoDto
    {
        public string? NuevoEstado { get; set; }
    }
}
