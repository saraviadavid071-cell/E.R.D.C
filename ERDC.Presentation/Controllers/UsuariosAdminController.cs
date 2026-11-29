using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class UsuariosAdminController : ControllerBase
    {
        private readonly string _connectionString;
        private readonly PasswordHasher<string> _hasher = new();

        private const string MensajeCandadoAdmin =
            "No se puede desactivar ni cambiar el rol del único Administrador del sistema.";

        public UsuariosAdminController(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("No se encontró 'DefaultConnection'.");
        }

        private async Task AsegurarColumnasUsuariosAsync(SqlConnection conn)
        {
            const string sql = @"
                IF COL_LENGTH('dbo.usuarios', 'activo') IS NULL
                    ALTER TABLE dbo.usuarios ADD activo BIT NOT NULL DEFAULT 1;
                IF COL_LENGTH('dbo.usuarios', 'password_hash') IS NULL
                    ALTER TABLE dbo.usuarios ADD password_hash VARCHAR(255) NULL;
                IF COL_LENGTH('dbo.usuarios', 'usa_password_temporal') IS NULL
                    ALTER TABLE dbo.usuarios ADD usa_password_temporal BIT NOT NULL DEFAULT 0;
                IF COL_LENGTH('dbo.usuarios', 'rol') IS NULL
                    ALTER TABLE dbo.usuarios ADD rol NVARCHAR(50) NOT NULL DEFAULT 'cliente';";
            using var cmd = new SqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }

        private async Task<HashSet<string>> ObtenerColumnasUsuariosAsync(SqlConnection conn)
        {
            var cols = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            const string sql = @"
                SELECT COLUMN_NAME
                FROM INFORMATION_SCHEMA.COLUMNS
                WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = 'usuarios'";
            using var cmd = new SqlCommand(sql, conn);
            using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync()) cols.Add(r.GetString(0));
            return cols;
        }

        private async Task<int> ContarAdminsActivosAsync(SqlConnection conn)
        {
            const string sql = @"
                SELECT COUNT(*)
                FROM dbo.usuarios
                WHERE LOWER(LTRIM(RTRIM(ISNULL(rol, '')))) IN ('admin', 'administrador')
                  AND ISNULL(activo, 1) = 1";
            using var cmd = new SqlCommand(sql, conn);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }

        private static bool EsRolAdmin(string? rol)
        {
            string r = (rol ?? "").Trim().ToLowerInvariant();
            return r == "admin" || r == "administrador";
        }

        private static string NormalizarRol(string? rol)
        {
            string r = (rol ?? "").Trim().ToLowerInvariant();
            if (r == "admin" || r == "administrador") return "admin";
            if (r == "ventas") return "ventas";
            return "bodega";
        }

        private static string EtiquetaRol(string? rol)
        {
            string r = (rol ?? "").Trim().ToLowerInvariant();
            if (r == "admin" || r == "administrador") return "Administrador";
            if (r == "ventas") return "Ventas";
            if (r == "bodega" || r == "bodega_ventas" || r == "bodega / ventas") return "Bodega";
            return rol ?? "Personal";
        }

        // ============================================================
        // 1. LISTAR PERSONAL INTERNO
        // ============================================================
        [HttpGet]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> ListarPersonal()
        {
            var lista = new List<object>();

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasUsuariosAsync(conn);
            var cols = await ObtenerColumnasUsuariosAsync(conn);
            int totalAdminsActivos = await ContarAdminsActivosAsync(conn);

            bool tieneApellidos = cols.Contains("apellidos");
            bool tieneNombreVisible = cols.Contains("nombre_visible");
            string colNombre = cols.Contains("nombre") ? "nombre"
                : (cols.Contains("nombre_completo") ? "nombre_completo" : "email");

            string exprNombre = tieneApellidos
                ? $"LTRIM(RTRIM(ISNULL({colNombre}, '') + ' ' + ISNULL(apellidos, '')))"
                : $"ISNULL({colNombre}, '')";

            string sql = $@"
                SELECT
                    id_usuario,
                    {exprNombre} AS NombreCompleto,
                    ISNULL(email, '') AS Email,
                    ISNULL(rol, 'cliente') AS Rol,
                    ISNULL(activo, 1) AS Activo,
                    {(tieneNombreVisible ? "ISNULL(nombre_visible, '')" : "''")} AS NombreVisible
                FROM dbo.usuarios
                WHERE LOWER(LTRIM(RTRIM(ISNULL(rol, 'cliente')))) <> 'cliente'
                ORDER BY id_usuario ASC";

            using var cmd = new SqlCommand(sql, conn);
            using var r = await cmd.ExecuteReaderAsync();
            while (await r.ReadAsync())
            {
                string email = r.GetString(2);
                string rolRaw = r.GetString(3);
                string rolNorm = NormalizarRol(rolRaw);
                bool activo = r.GetBoolean(4);
                string nombre = r.GetString(1);
                if (string.IsNullOrWhiteSpace(nombre)) nombre = r.GetString(5);

                bool esUnicoAdminActivo = rolNorm == "admin" && activo && totalAdminsActivos <= 1;

                lista.Add(new
                {
                    idUsuario = r.GetInt32(0),
                    nombreCompleto = nombre,
                    email,
                    rol = rolNorm,
                    rolTexto = EtiquetaRol(rolNorm),
                    activo,
                    esUnicoAdminActivo
                });
            }

            return Ok(lista);
        }

        // ============================================================
        // 2. CREAR NUEVO USUARIO INTERNO (Contraseña hasheada)
        // ============================================================
        [HttpPost]
        public async Task<IActionResult> CrearUsuarioInterno([FromBody] CrearUsuarioInternoDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto?.NombreCompleto) ||
                string.IsNullOrWhiteSpace(dto?.Email) ||
                string.IsNullOrWhiteSpace(dto?.Password))
            {
                return BadRequest(new { mensaje = "Completa el Nombre completo, Correo electrónico y Contraseña inicial." });
            }

            string email = dto.Email.Trim().ToLowerInvariant();
            string rol = NormalizarRol(dto.Rol);
            string hash = _hasher.HashPassword(email, dto.Password.Trim());

            var partes = dto.NombreCompleto.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            string primerNombre = partes[0];
            string apellidos = partes.Length > 1 ? partes[1] : "";

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasUsuariosAsync(conn);
            var cols = await ObtenerColumnasUsuariosAsync(conn);

            using (var cmdCheck = new SqlCommand("SELECT COUNT(*) FROM dbo.usuarios WHERE LOWER(email) = @email", conn))
            {
                cmdCheck.Parameters.AddWithValue("@email", email);
                if (Convert.ToInt32(await cmdCheck.ExecuteScalarAsync()) > 0)
                    return BadRequest(new { mensaje = "Ya existe una cuenta registrada con ese correo electrónico." });
            }

            var campos = new List<string> { "email", "rol", "password_hash", "activo", "usa_password_temporal" };
            var valores = new List<string> { "@email", "@rol", "@hash", "1", "0" };

            if (cols.Contains("nombre")) { campos.Add("nombre"); valores.Add("@nombre"); }
            if (cols.Contains("apellidos")) { campos.Add("apellidos"); valores.Add("@apellidos"); }
            if (cols.Contains("nombre_completo")) { campos.Add("nombre_completo"); valores.Add("@nombreCompleto"); }
            if (cols.Contains("nombre_visible")) { campos.Add("nombre_visible"); valores.Add("@nombreVisible"); }
            if (cols.Contains("password")) { campos.Add("password"); valores.Add("@hash"); }

            string sqlIns = $@"
                INSERT INTO dbo.usuarios ({string.Join(", ", campos)})
                VALUES ({string.Join(", ", valores)});
                SELECT SCOPE_IDENTITY();";

            using var cmdIns = new SqlCommand(sqlIns, conn);
            cmdIns.Parameters.AddWithValue("@email", email);
            cmdIns.Parameters.AddWithValue("@rol", rol);
            cmdIns.Parameters.AddWithValue("@hash", hash);
            cmdIns.Parameters.AddWithValue("@nombre", cols.Contains("apellidos") ? primerNombre : dto.NombreCompleto.Trim());
            cmdIns.Parameters.AddWithValue("@apellidos", apellidos);
            cmdIns.Parameters.AddWithValue("@nombreCompleto", dto.NombreCompleto.Trim());
            cmdIns.Parameters.AddWithValue("@nombreVisible", dto.NombreCompleto.Trim());

            int nuevoId = Convert.ToInt32(await cmdIns.ExecuteScalarAsync());
            return Ok(new
            {
                idUsuario = nuevoId,
                mensaje = $"Cuenta con rol {EtiquetaRol(rol)} creada correctamente para {dto.NombreCompleto.Trim()}."
            });
        }

        // ============================================================
        // 3. EDITAR DATOS, ROL O CONTRASEÑA (CON CANDADO DE ÚNICO ADMIN)
        // ============================================================
        [HttpPost("{id:int}/editar")]
        public async Task<IActionResult> EditarUsuarioInterno(int id, [FromBody] EditarUsuarioInternoDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto?.NombreCompleto) || string.IsNullOrWhiteSpace(dto?.Email))
                return BadRequest(new { mensaje = "El nombre completo y el correo son obligatorios." });

            string email = dto.Email.Trim().ToLowerInvariant();
            string nuevoRol = NormalizarRol(dto.Rol);

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasUsuariosAsync(conn);
            var cols = await ObtenerColumnasUsuariosAsync(conn);

            // Leer rol y estado actual del usuario para aplicar el candado de único Administrador
            string rolActualDb = "";
            bool activoActualDb = true;
            using (var cmdActual = new SqlCommand(
                "SELECT ISNULL(rol, ''), ISNULL(activo, 1) FROM dbo.usuarios WHERE id_usuario = @id", conn))
            {
                cmdActual.Parameters.AddWithValue("@id", id);
                using var r = await cmdActual.ExecuteReaderAsync();
                if (!await r.ReadAsync()) return NotFound(new { mensaje = "Usuario no encontrado." });
                rolActualDb = r.GetString(0);
                activoActualDb = r.GetBoolean(1);
            }

            if (EsRolAdmin(rolActualDb) && activoActualDb && !EsRolAdmin(nuevoRol))
            {
                int adminsActivos = await ContarAdminsActivosAsync(conn);
                if (adminsActivos <= 1)
                    return BadRequest(new { mensaje = MensajeCandadoAdmin });
            }

            using (var cmdDup = new SqlCommand(
                "SELECT COUNT(*) FROM dbo.usuarios WHERE LOWER(email) = @email AND id_usuario <> @id", conn))
            {
                cmdDup.Parameters.AddWithValue("@email", email);
                cmdDup.Parameters.AddWithValue("@id", id);
                if (Convert.ToInt32(await cmdDup.ExecuteScalarAsync()) > 0)
                    return BadRequest(new { mensaje = "Ese correo ya está en uso por otra cuenta." });
            }

            var partes = dto.NombreCompleto.Trim().Split(' ', 2, StringSplitOptions.RemoveEmptyEntries);
            string primerNombre = partes[0];
            string apellidos = partes.Length > 1 ? partes[1] : "";

            var sets = new List<string> { "email = @email", "rol = @rol" };
            if (cols.Contains("nombre")) sets.Add("nombre = @nombre");
            if (cols.Contains("apellidos")) sets.Add("apellidos = @apellidos");
            if (cols.Contains("nombre_completo")) sets.Add("nombre_completo = @nombreCompleto");
            if (cols.Contains("nombre_visible")) sets.Add("nombre_visible = @nombreVisible");

            bool cambiaPass = !string.IsNullOrWhiteSpace(dto.NuevaPassword);
            string? nuevoHash = cambiaPass ? _hasher.HashPassword(email, dto.NuevaPassword!.Trim()) : null;
            if (cambiaPass)
            {
                sets.Add("password_hash = @hash");
                sets.Add("usa_password_temporal = 0");
                if (cols.Contains("password")) sets.Add("password = @hash");
            }

            string sqlUpd = $"UPDATE dbo.usuarios SET {string.Join(", ", sets)} WHERE id_usuario = @id";
            using var cmdUpd = new SqlCommand(sqlUpd, conn);
            cmdUpd.Parameters.AddWithValue("@id", id);
            cmdUpd.Parameters.AddWithValue("@email", email);
            cmdUpd.Parameters.AddWithValue("@rol", nuevoRol);
            cmdUpd.Parameters.AddWithValue("@nombre", cols.Contains("apellidos") ? primerNombre : dto.NombreCompleto.Trim());
            cmdUpd.Parameters.AddWithValue("@apellidos", apellidos);
            cmdUpd.Parameters.AddWithValue("@nombreCompleto", dto.NombreCompleto.Trim());
            cmdUpd.Parameters.AddWithValue("@nombreVisible", dto.NombreCompleto.Trim());
            if (cambiaPass) cmdUpd.Parameters.AddWithValue("@hash", nuevoHash!);

            await cmdUpd.ExecuteNonQueryAsync();
            return Ok(new { mensaje = "Datos del usuario actualizados correctamente en SQL Server." });
        }

        // ============================================================
        // 4. HABILITAR / DESHABILITAR CUENTA (CON CANDADO DE ÚNICO ADMIN)
        // ============================================================
        [HttpPost("{id:int}/estado")]
        public async Task<IActionResult> CambiarEstadoUsuario(int id, [FromBody] EstadoUsuarioDto dto)
        {
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await AsegurarColumnasUsuariosAsync(conn);

            string rolActualDb = "";
            bool activoActualDb = true;
            using (var cmdLeer = new SqlCommand(
                "SELECT ISNULL(rol, ''), ISNULL(activo, 1) FROM dbo.usuarios WHERE id_usuario = @id", conn))
            {
                cmdLeer.Parameters.AddWithValue("@id", id);
                using var r = await cmdLeer.ExecuteReaderAsync();
                if (!await r.ReadAsync()) return NotFound(new { mensaje = "Usuario no encontrado." });
                rolActualDb = r.GetString(0);
                activoActualDb = r.GetBoolean(1);
            }

            if (!dto.Activo && EsRolAdmin(rolActualDb) && activoActualDb)
            {
                int adminsActivos = await ContarAdminsActivosAsync(conn);
                if (adminsActivos <= 1)
                    return BadRequest(new { mensaje = MensajeCandadoAdmin });
            }

            using var cmd = new SqlCommand("UPDATE dbo.usuarios SET activo = @activo WHERE id_usuario = @id", conn);
            cmd.Parameters.AddWithValue("@activo", dto.Activo);
            cmd.Parameters.AddWithValue("@id", id);
            await cmd.ExecuteNonQueryAsync();

            return Ok(new
            {
                mensaje = dto.Activo
                    ? "Cuenta habilitada nuevamente."
                    : "Cuenta deshabilitada al instante (el historial se conserva)."
            });
        }
    }

    public class CrearUsuarioInternoDto
    {
        public string? NombreCompleto { get; set; }
        public string? Email { get; set; }
        public string? Password { get; set; }
        public string? Rol { get; set; }
    }

    public class EditarUsuarioInternoDto
    {
        public string? NombreCompleto { get; set; }
        public string? Email { get; set; }
        public string? NuevaPassword { get; set; }
        public string? Rol { get; set; }
    }

    public class EstadoUsuarioDto
    {
        public bool Activo { get; set; }
    }
}