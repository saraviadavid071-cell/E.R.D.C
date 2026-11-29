using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Security.Cryptography;
using System.Threading.Tasks;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class TarjetasRegaloController : ControllerBase
    {
        private readonly string _connectionString;
        private const string CaracteresCodigo = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

        public TarjetasRegaloController(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("No se encontró 'DefaultConnection'.");
        }

        public static async Task AsegurarTablaTarjetasAsync(SqlConnection conn, SqlTransaction? tx = null)
        {
            const string sql = @"
                IF OBJECT_ID('dbo.tarjetas_regalo', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.tarjetas_regalo (
                        id_tarjeta INT IDENTITY(1,1) PRIMARY KEY,
                        codigo NVARCHAR(50) NOT NULL UNIQUE,
                        monto DECIMAL(18,2) NOT NULL,
                        id_usuario INT NOT NULL,
                        id_pedido_compra INT NOT NULL,
                        estado NVARCHAR(30) NOT NULL DEFAULT 'Disponible',
                        fecha_compra DATETIME NOT NULL DEFAULT GETDATE(),
                        fecha_canje DATETIME NULL,
                        id_pedido_canje INT NULL
                    );
                END";
            using var cmd = new SqlCommand(sql, conn, tx);
            await cmd.ExecuteNonQueryAsync();
        }

        private static string GenerarCodigoUnico()
        {
            var bytes = new byte[5];
            RandomNumberGenerator.Fill(bytes);
            var chars = new char[5];
            for (int i = 0; i < 5; i++)
            {
                chars[i] = CaracteresCodigo[bytes[i] % CaracteresCodigo.Length];
            }
            return $"REGALO-{new string(chars)}";
        }

        private static decimal ResolverMontoTarjeta(string sku, decimal precioUnitario)
        {
            if (sku.Contains("3500")) return 3500m;
            if (sku.Contains("2000")) return 2000m;
            if (sku.Contains("1000")) return 1000m;
            return precioUnitario;
        }

        /// <summary>
        /// Genera los códigos de tarjetas de regalo para un pedido en estado Pagado (idempotente: no duplica).
        /// </summary>
        public static async Task<List<object>> GenerarTarjetasParaPedidoAsync(
            SqlConnection conn,
            SqlTransaction? tx,
            int idPedido)
        {
            await AsegurarTablaTarjetasAsync(conn, tx);
            var generadas = new List<object>();

            // Evitar duplicados si este pedido ya generó sus códigos anteriormente
            using (var cmdCheck = new SqlCommand(
                "SELECT COUNT(*) FROM dbo.tarjetas_regalo WHERE id_pedido_compra = @idPed",
                conn, tx))
            {
                cmdCheck.Parameters.AddWithValue("@idPed", idPedido);
                int existentes = Convert.ToInt32(await cmdCheck.ExecuteScalarAsync());
                if (existentes > 0) return generadas;
            }

            // Obtener el id_usuario del pedido
            int idUsuario = 0;
            using (var cmdPed = new SqlCommand(
                "SELECT ISNULL(id_usuario, 0) FROM dbo.pedidos WHERE id_pedido = @idPed",
                conn, tx))
            {
                cmdPed.Parameters.AddWithValue("@idPed", idPedido);
                var val = await cmdPed.ExecuteScalarAsync();
                if (val == null || val == DBNull.Value) return generadas;
                idUsuario = Convert.ToInt32(val);
            }

            // Detectar nombre de la tabla de detalles del pedido
            string? tablaDet = null;
            foreach (var t in new[] { "detalle_pedidos", "detalles_pedido", "pedido_detalles", "detalle_pedido" })
            {
                using var cmdT = new SqlCommand(
                    "SELECT CASE WHEN OBJECT_ID(@t, 'U') IS NOT NULL THEN 1 ELSE 0 END",
                    conn, tx);
                cmdT.Parameters.AddWithValue("@t", $"dbo.{t}");
                if (Convert.ToInt32(await cmdT.ExecuteScalarAsync()) == 1)
                {
                    tablaDet = t;
                    break;
                }
            }
            if (tablaDet == null) return generadas;

            // Leer los artículos del pedido que correspondan a Tarjetas de Regalo
            var itemsRegalo = new List<(string Sku, int Cantidad, decimal Precio)>();
            string sqlDet = $@"
                SELECT ISNULL(pr.sku, ''), d.cantidad, ISNULL(d.precio_unitario, ISNULL(pr.precio, 0))
                FROM dbo.{tablaDet} d
                INNER JOIN dbo.productos pr ON pr.id_producto = d.id_producto
                WHERE d.id_pedido = @idPed
                  AND (UPPER(ISNULL(pr.sku, '')) LIKE 'GIFT-%' OR LOWER(ISNULL(pr.nombre, '')) LIKE '%tarjeta de regalo%')";

            using (var cmdDet = new SqlCommand(sqlDet, conn, tx))
            {
                cmdDet.Parameters.AddWithValue("@idPed", idPedido);
                using var r = await cmdDet.ExecuteReaderAsync();
                while (await r.ReadAsync())
                {
                    itemsRegalo.Add((
                        r.GetString(0),
                        Convert.ToInt32(r.GetValue(1)),
                        Convert.ToDecimal(r.GetValue(2))
                    ));
                }
            }

            // Generar un código único por cada unidad de tarjeta comprada
            foreach (var item in itemsRegalo)
            {
                decimal monto = ResolverMontoTarjeta(item.Sku, item.Precio);
                for (int i = 0; i < item.Cantidad; i++)
                {
                    string codigo = "";
                    for (int intento = 0; intento < 10; intento++)
                    {
                        string candidato = GenerarCodigoUnico();
                        using var cmdExiste = new SqlCommand(
                            "SELECT COUNT(*) FROM dbo.tarjetas_regalo WHERE codigo = @cod",
                            conn, tx);
                        cmdExiste.Parameters.AddWithValue("@cod", candidato);
                        if (Convert.ToInt32(await cmdExiste.ExecuteScalarAsync()) == 0)
                        {
                            codigo = candidato;
                            break;
                        }
                    }

                    if (string.IsNullOrEmpty(codigo)) continue;

                    const string sqlIns = @"
                        INSERT INTO dbo.tarjetas_regalo (codigo, monto, id_usuario, id_pedido_compra, estado, fecha_compra)
                        VALUES (@cod, @monto, @idUsu, @idPed, 'Disponible', GETDATE())";

                    using var cmdIns = new SqlCommand(sqlIns, conn, tx);
                    cmdIns.Parameters.AddWithValue("@cod", codigo);
                    cmdIns.Parameters.AddWithValue("@monto", monto);
                    cmdIns.Parameters.AddWithValue("@idUsu", idUsuario);
                    cmdIns.Parameters.AddWithValue("@idPed", idPedido);
                    await cmdIns.ExecuteNonQueryAsync();

                    generadas.Add(new { codigo, monto, estado = "Disponible" });
                }
            }

            return generadas;
        }

        // ============================================================
        // 1. GENERAR CÓDIGOS PARA UN PEDIDO PAGADO (Tarjeta / PayPal)
        // ============================================================
        [HttpPost("generar-por-pedido/{idPedido:int}")]
        public async Task<IActionResult> GenerarPorPedido(int idPedido)
        {
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            var generadas = await GenerarTarjetasParaPedidoAsync(conn, null, idPedido);
            return Ok(new { cantidadGenerada = generadas.Count, tarjetas = generadas });
        }

        // ============================================================
        // 2. LISTAR TARJETAS DE REGALO DEL USUARIO (Mi Cuenta)
        // ============================================================
        [HttpGet("usuario/{idUsuario:int}")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> ObtenerTarjetasUsuario(int idUsuario)
        {
            var lista = new List<object>();
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarTablaTarjetasAsync(conn);

            const string sql = @"
                SELECT id_tarjeta, codigo, monto, fecha_compra, estado, fecha_canje
                FROM dbo.tarjetas_regalo
                WHERE id_usuario = @idUsu
                ORDER BY fecha_compra DESC, id_tarjeta DESC";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@idUsu", idUsuario);
            using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                lista.Add(new
                {
                    idTarjeta = r.GetInt32(0),
                    codigo = r.GetString(1),
                    monto = r.GetDecimal(2),
                    fechaCompra = r.GetDateTime(3),
                    estado = r.GetString(4),
                    fechaCanje = r.IsDBNull(5) ? (DateTime?)null : r.GetDateTime(5)
                });
            }

            return Ok(lista);
        }

        // ============================================================
        // 3. VALIDAR CÓDIGO EN CARRITO / CHECKOUT (Monto mínimo estricto)
        // ============================================================
        [HttpPost("validar")]
        public async Task<IActionResult> ValidarCodigo([FromBody] ValidarTarjetaDto dto)
        {
            string codigo = (dto?.Codigo ?? "").Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(codigo))
                return BadRequest(new { valido = false, mensaje = "Ingresa un código de tarjeta de regalo." });

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarTablaTarjetasAsync(conn);

            const string sql = @"
                SELECT id_tarjeta, codigo, monto, estado
                FROM dbo.tarjetas_regalo
                WHERE UPPER(codigo) = @cod";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@cod", codigo);
            using var r = await cmd.ExecuteReaderAsync();

            if (!await r.ReadAsync())
                return NotFound(new { valido = false, mensaje = "El código ingresado no es válido." });

            string codigoReal = r.GetString(1);
            decimal monto = r.GetDecimal(2);
            string estado = r.GetString(3);

            if (!estado.Equals("Disponible", StringComparison.OrdinalIgnoreCase))
            {
                return BadRequest(new
                {
                    valido = false,
                    mensaje = "Esta tarjeta de regalo ya fue canjeada y no puede volver a utilizarse."
                });
            }

            if (dto.SubtotalCarrito < monto)
            {
                string montoFmt = monto.ToString("N2", CultureInfo.InvariantCulture);
                return BadRequest(new
                {
                    valido = false,
                    montoRequerido = monto,
                    mensaje = $"Esta tarjeta de regalo requiere una compra mínima de C$ {montoFmt} para poder aplicarse."
                });
            }

            return Ok(new
            {
                valido = true,
                codigo = codigoReal,
                monto,
                mensaje = $"Tarjeta de regalo {codigoReal} aplicada (-C$ {monto.ToString("N2", CultureInfo.InvariantCulture)})."
            });
        }

        // ============================================================
        // 4. QUEMAR CÓDIGO AL CONFIRMAR EL PEDIDO (Estado -> Canjeado)
        // ============================================================
        [HttpPost("canjear")]
        public async Task<IActionResult> CanjearCodigo([FromBody] CanjearTarjetaDto dto)
        {
            string codigo = (dto?.Codigo ?? "").Trim().ToUpperInvariant();
            if (string.IsNullOrWhiteSpace(codigo))
                return BadRequest(new { mensaje = "Código requerido." });

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarTablaTarjetasAsync(conn);

            const string sql = @"
                UPDATE dbo.tarjetas_regalo
                SET estado = 'Canjeado',
                    fecha_canje = GETDATE(),
                    id_pedido_canje = @idPed
                WHERE UPPER(codigo) = @cod AND estado = 'Disponible'";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@cod", codigo);
            cmd.Parameters.AddWithValue("@idPed", dto.IdPedidoCanje.HasValue ? (object)dto.IdPedidoCanje.Value : DBNull.Value);

            int filas = await cmd.ExecuteNonQueryAsync();
            if (filas == 0)
                return BadRequest(new { mensaje = "La tarjeta de regalo no existe o ya fue canjeada." });

            return Ok(new { mensaje = "Tarjeta de regalo marcada como Canjeada correctamente." });
        }
    }

    public class ValidarTarjetaDto
    {
        public string? Codigo { get; set; }
        public decimal SubtotalCarrito { get; set; }
    }

    public class CanjearTarjetaDto
    {
        public string? Codigo { get; set; }
        public int? IdPedidoCanje { get; set; }
    }
}
