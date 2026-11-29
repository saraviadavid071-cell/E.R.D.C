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
    public class MensajesAdminController : ControllerBase
    {
        private readonly string _connectionString;

        public MensajesAdminController(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("No se encontró 'DefaultConnection'.");
        }

        private async Task AsegurarTablaMensajesAsync(SqlConnection conn)
        {
            const string sql = @"
                IF OBJECT_ID('dbo.mensajes_contacto', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.mensajes_contacto (
                        id_mensaje INT IDENTITY(1,1) PRIMARY KEY,
                        nombre NVARCHAR(150) NOT NULL,
                        email NVARCHAR(180) NOT NULL,
                        telefono NVARCHAR(50) NULL,
                        mensaje NVARCHAR(MAX) NOT NULL,
                        fecha_envio DATETIME NOT NULL DEFAULT GETDATE(),
                        estado NVARCHAR(40) NOT NULL DEFAULT 'Nuevo / Pendiente'
                    );
                END

                IF COL_LENGTH('dbo.mensajes_contacto', 'estado') IS NULL
                BEGIN
                    ALTER TABLE dbo.mensajes_contacto
                    ADD estado NVARCHAR(40) NOT NULL CONSTRAINT DF_mensajes_estado DEFAULT 'Nuevo / Pendiente';
                END";
            using var cmd = new SqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }

        private async Task<HashSet<string>> ObtenerColumnasAsync(SqlConnection conn)
        {
            var cols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            const string sql = @"
                SELECT COLUMN_NAME
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = 'mensajes_contacto'";
            using var cmd = new SqlCommand(sql, conn);
            using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync()) cols.Add(r.GetString(0));
            return cols;
        }

        private static string Primera(HashSet<string> cols, params string[] candidatas)
        {
            return candidatas.FirstOrDefault(c => cols.Contains(c)) ?? candidatas[0];
        }

        // ============================================================
        // 1. LISTAR TODOS LOS MENSAJES / RECLAMOS (Más reciente primero)
        // ============================================================
        [HttpGet]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> ListarMensajes()
        {
            var lista = new List<object>();

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarTablaMensajesAsync(conn);
            var cols = await ObtenerColumnasAsync(conn);

            string colId = Primera(cols, "id_mensaje", "id");
            string colNombre = Primera(cols, "nombre", "nombre_cliente");
            string colEmail = Primera(cols, "email", "correo");
            string colTel = Primera(cols, "telefono", "celular");
            string colMsg = Primera(cols, "mensaje", "contenido", "consulta");
            string colFecha = Primera(cols, "fecha_envio", "fecha_creacion", "fecha");

            string sql = $@"
                SELECT
                    {colId},
                    {colFecha},
                    ISNULL({colNombre}, ''),
                    ISNULL({colEmail}, ''),
                    ISNULL({colTel}, ''),
                    ISNULL({colMsg}, ''),
                    ISNULL(estado, 'Nuevo / Pendiente')
                FROM dbo.mensajes_contacto
                ORDER BY {colId} DESC";

            using var cmd = new SqlCommand(sql, conn);
            using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                string estadoRaw = r.IsDBNull(6) ? "Nuevo / Pendiente" : r.GetString(6).Trim();
                string estadoNormalizado = estadoRaw.Equals("Atendido", StringComparison.OrdinalIgnoreCase)
                    ? "Atendido"
                    : "Nuevo / Pendiente";

                lista.Add(new
                {
                    idMensaje = Convert.ToInt32(r.GetValue(0)),
                    fecha = r.IsDBNull(1) ? DateTime.Now : r.GetDateTime(1),
                    nombre = r.GetString(2),
                    correo = r.GetString(3),
                    telefono = r.GetString(4),
                    mensaje = r.GetString(5),
                    estado = estadoNormalizado
                });
            }

            return Ok(lista);
        }

        // ============================================================
        // 2. CAMBIAR ESTADO DEL MENSAJE (Nuevo / Pendiente <-> Atendido)
        // ============================================================
        [HttpPost("{id:int}/estado")]
        public async Task<IActionResult> CambiarEstadoMensaje(int id, [FromBody] CambiarEstadoMensajeDto dto)
        {
            string nuevoEstado = string.Equals(dto?.Estado?.Trim(), "Atendido", StringComparison.OrdinalIgnoreCase)
                ? "Atendido"
                : "Nuevo / Pendiente";

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarTablaMensajesAsync(conn);
            var cols = await ObtenerColumnasAsync(conn);
            string colId = Primera(cols, "id_mensaje", "id");

            string sql = $"UPDATE dbo.mensajes_contacto SET estado = @estado WHERE {colId} = @id";
            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@estado", nuevoEstado);
            cmd.Parameters.AddWithValue("@id", id);

            int filas = await cmd.ExecuteNonQueryAsync();
            if (filas == 0) return NotFound(new { mensaje = "Mensaje no encontrado." });

            return Ok(new
            {
                estado = nuevoEstado,
                mensaje = nuevoEstado == "Atendido"
                    ? "Mensaje marcado como Atendido en SQL Server."
                    : "Mensaje marcado nuevamente como Nuevo / Pendiente."
            });
        }
    }

    public class CambiarEstadoMensajeDto
    {
        public string? Estado { get; set; }
    }
}
