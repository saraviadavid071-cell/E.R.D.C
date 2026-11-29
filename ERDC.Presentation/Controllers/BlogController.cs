using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using System;
using System.Collections.Generic;
using System.Data;
using System.Threading.Tasks;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class BlogController : ControllerBase
    {
        private readonly string _connectionString;

        public BlogController(IConfiguration configuration)
        {
            _connectionString = configuration.GetConnectionString("DefaultConnection")
                ?? throw new InvalidOperationException("No se encontró la cadena de conexión 'DefaultConnection'.");
        }

        private async Task EnsureBlogTablesAsync(SqlConnection conn)
        {
            const string sql = @"
                IF OBJECT_ID('dbo.blog_articulos', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.blog_articulos (
                        id INT IDENTITY(1,1) PRIMARY KEY,
                        titulo NVARCHAR(250) NOT NULL,
                        resumen NVARCHAR(600) NULL,
                        contenido NVARCHAR(MAX) NOT NULL,
                        imagen_url VARCHAR(MAX) NULL,
                        autor NVARCHAR(120) NOT NULL DEFAULT 'El Rincón del Cocktail',
                        fecha_publicacion DATETIME NOT NULL DEFAULT GETDATE(),
                        orden INT NOT NULL DEFAULT 0,
                        activo BIT NOT NULL DEFAULT 1
                    );
                END

                IF COL_LENGTH('dbo.blog_articulos', 'orden') IS NULL
                BEGIN
                    ALTER TABLE dbo.blog_articulos ADD orden INT NOT NULL DEFAULT 0;
                END

                IF OBJECT_ID('dbo.blog_comentarios', 'U') IS NULL
                BEGIN
                    CREATE TABLE dbo.blog_comentarios (
                        id INT IDENTITY(1,1) PRIMARY KEY,
                        id_articulo INT NOT NULL,
                        nombre_autor NVARCHAR(120) NOT NULL,
                        email_autor NVARCHAR(180) NULL,
                        comentario NVARCHAR(MAX) NOT NULL,
                        fecha_creacion DATETIME NOT NULL DEFAULT GETDATE(),
                        aprobado BIT NOT NULL DEFAULT 1,
                        CONSTRAINT FK_blog_comentarios_articulo FOREIGN KEY (id_articulo)
                            REFERENCES dbo.blog_articulos(id) ON DELETE CASCADE
                    );
                END";

            using var cmd = new SqlCommand(sql, conn);
            await cmd.ExecuteNonQueryAsync();
        }

        // ============================================================
        // ENDPOINTS PÚBLICOS (Solo artículos activos en SQL Server)
        // ============================================================

        [HttpGet]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> GetArticulosPublicos()
        {
            var lista = new List<object>();

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = @"
                SELECT id, titulo, resumen, contenido, imagen_url, autor, fecha_publicacion, orden
                FROM dbo.blog_articulos
                WHERE activo = 1
                ORDER BY orden ASC, fecha_publicacion DESC, id DESC";

            using var cmd = new SqlCommand(sql, conn);
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                lista.Add(new
                {
                    id = reader.GetInt32(0),
                    titulo = reader.GetString(1),
                    resumen = reader.IsDBNull(2) ? "" : reader.GetString(2),
                    contenido = reader.GetString(3),
                    imagenUrl = reader.IsDBNull(4) ? "" : reader.GetString(4),
                    autor = reader.IsDBNull(5) ? "El Rincón del Cocktail" : reader.GetString(5),
                    fechaPublicacion = reader.GetDateTime(6),
                    orden = reader.GetInt32(7)
                });
            }

            return Ok(lista);
        }

        [HttpGet("{id:int}")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> GetArticuloDetalle(int id)
        {
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            object? articulo = null;
            const string sqlArt = @"
                SELECT id, titulo, resumen, contenido, imagen_url, autor, fecha_publicacion, orden
                FROM dbo.blog_articulos
                WHERE id = @id AND activo = 1";

            using (var cmd = new SqlCommand(sqlArt, conn))
            {
                cmd.Parameters.AddWithValue("@id", id);
                using var reader = await cmd.ExecuteReaderAsync();
                if (await reader.ReadAsync())
                {
                    articulo = new
                    {
                        id = reader.GetInt32(0),
                        titulo = reader.GetString(1),
                        resumen = reader.IsDBNull(2) ? "" : reader.GetString(2),
                        contenido = reader.GetString(3),
                        imagenUrl = reader.IsDBNull(4) ? "" : reader.GetString(4),
                        autor = reader.IsDBNull(5) ? "El Rincón del Cocktail" : reader.GetString(5),
                        fechaPublicacion = reader.GetDateTime(6),
                        orden = reader.GetInt32(7)
                    };
                }
            }

            if (articulo == null)
                return NotFound(new { mensaje = "Artículo no encontrado." });

            var comentarios = new List<object>();
            const string sqlCom = @"
                SELECT id, nombre_autor, comentario, fecha_creacion
                FROM dbo.blog_comentarios
                WHERE id_articulo = @id AND aprobado = 1
                ORDER BY fecha_creacion DESC";

            using (var cmdCom = new SqlCommand(sqlCom, conn))
            {
                cmdCom.Parameters.AddWithValue("@id", id);
                using var reader = await cmdCom.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    comentarios.Add(new
                    {
                        id = reader.GetInt32(0),
                        nombreAutor = reader.GetString(1),
                        comentario = reader.GetString(2),
                        fechaCreacion = reader.GetDateTime(3)
                    });
                }
            }

            return Ok(new { articulo, comentarios });
        }

        [HttpPost("{id:int}/comentarios")]
        public async Task<IActionResult> CrearComentario(int id, [FromBody] CrearComentarioDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.NombreAutor) || string.IsNullOrWhiteSpace(dto.Comentario))
                return BadRequest(new { mensaje = "El nombre y el comentario son obligatorios." });

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = @"
                INSERT INTO dbo.blog_comentarios (id_articulo, nombre_autor, email_autor, comentario, aprobado)
                VALUES (@idArticulo, @nombre, @email, @comentario, 1);
                SELECT SCOPE_IDENTITY();";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@idArticulo", id);
            cmd.Parameters.AddWithValue("@nombre", dto.NombreAutor.Trim());
            cmd.Parameters.AddWithValue("@email", string.IsNullOrWhiteSpace(dto.EmailAutor) ? (object)DBNull.Value : dto.EmailAutor.Trim());
            cmd.Parameters.AddWithValue("@comentario", dto.Comentario.Trim());

            var nuevoId = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            return Ok(new { id = nuevoId, mensaje = "Comentario publicado correctamente." });
        }

        // ============================================================
        // ENDPOINTS ADMIN (Control total desde Panel Administrativo)
        // ============================================================

        [HttpGet("admin")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        public async Task<IActionResult> GetArticulosAdmin()
        {
            var lista = new List<object>();
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = @"
                SELECT id, titulo, resumen, contenido, imagen_url, autor, fecha_publicacion, orden, activo
                FROM dbo.blog_articulos
                ORDER BY orden ASC, fecha_publicacion DESC, id DESC";

            using var cmd = new SqlCommand(sql, conn);
            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                lista.Add(new
                {
                    id = reader.GetInt32(0),
                    titulo = reader.GetString(1),
                    resumen = reader.IsDBNull(2) ? "" : reader.GetString(2),
                    contenido = reader.GetString(3),
                    imagenUrl = reader.IsDBNull(4) ? "" : reader.GetString(4),
                    autor = reader.IsDBNull(5) ? "El Rincón del Cocktail" : reader.GetString(5),
                    fechaPublicacion = reader.GetDateTime(6),
                    orden = reader.GetInt32(7),
                    activo = reader.GetBoolean(8)
                });
            }

            return Ok(lista);
        }

        [HttpPost("admin")]
        [RequestSizeLimit(50_000_000)]
        public async Task<IActionResult> CrearArticulo([FromBody] ArticuloAdminDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Titulo) || string.IsNullOrWhiteSpace(dto.Contenido))
                return BadRequest(new { mensaje = "El título y el contenido son obligatorios." });

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = @"
                INSERT INTO dbo.blog_articulos (titulo, resumen, contenido, imagen_url, autor, fecha_publicacion, orden, activo)
                VALUES (@titulo, @resumen, @contenido, @imagenUrl, @autor, @fecha, @orden, @activo);
                SELECT SCOPE_IDENTITY();";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@titulo", dto.Titulo.Trim());
            cmd.Parameters.AddWithValue("@resumen", string.IsNullOrWhiteSpace(dto.Resumen) ? (object)DBNull.Value : dto.Resumen.Trim());
            cmd.Parameters.AddWithValue("@contenido", dto.Contenido.Trim());
            cmd.Parameters.AddWithValue("@imagenUrl", string.IsNullOrWhiteSpace(dto.ImagenUrl) ? (object)DBNull.Value : dto.ImagenUrl);
            cmd.Parameters.AddWithValue("@autor", string.IsNullOrWhiteSpace(dto.Autor) ? "El Rincón del Cocktail" : dto.Autor.Trim());
            cmd.Parameters.AddWithValue("@fecha", dto.FechaPublicacion ?? DateTime.Now);
            cmd.Parameters.AddWithValue("@orden", dto.Orden);
            cmd.Parameters.AddWithValue("@activo", dto.Activo);

            var nuevoId = Convert.ToInt32(await cmd.ExecuteScalarAsync());
            return Ok(new { id = nuevoId, mensaje = "Artículo creado correctamente." });
        }

        [HttpPost("admin/{id:int}/editar")]
        [RequestSizeLimit(50_000_000)]
        public async Task<IActionResult> EditarArticulo(int id, [FromBody] ArticuloAdminDto dto)
        {
            if (string.IsNullOrWhiteSpace(dto.Titulo) || string.IsNullOrWhiteSpace(dto.Contenido))
                return BadRequest(new { mensaje = "El título y el contenido son obligatorios." });

            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = @"
                UPDATE dbo.blog_articulos
                SET titulo = @titulo,
                    resumen = @resumen,
                    contenido = @contenido,
                    imagen_url = CASE WHEN @imagenUrl IS NOT NULL AND LEN(@imagenUrl) > 0 THEN @imagenUrl ELSE imagen_url END,
                    autor = @autor,
                    fecha_publicacion = @fecha,
                    orden = @orden,
                    activo = @activo
                WHERE id = @id";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id);
            cmd.Parameters.AddWithValue("@titulo", dto.Titulo.Trim());
            cmd.Parameters.AddWithValue("@resumen", string.IsNullOrWhiteSpace(dto.Resumen) ? (object)DBNull.Value : dto.Resumen.Trim());
            cmd.Parameters.AddWithValue("@contenido", dto.Contenido.Trim());
            cmd.Parameters.AddWithValue("@imagenUrl", string.IsNullOrWhiteSpace(dto.ImagenUrl) ? (object)DBNull.Value : dto.ImagenUrl);
            cmd.Parameters.AddWithValue("@autor", string.IsNullOrWhiteSpace(dto.Autor) ? "El Rincón del Cocktail" : dto.Autor.Trim());
            cmd.Parameters.AddWithValue("@fecha", dto.FechaPublicacion ?? DateTime.Now);
            cmd.Parameters.AddWithValue("@orden", dto.Orden);
            cmd.Parameters.AddWithValue("@activo", dto.Activo);

            var filas = await cmd.ExecuteNonQueryAsync();
            if (filas == 0) return NotFound(new { mensaje = "Artículo no encontrado." });

            return Ok(new { mensaje = "Artículo actualizado correctamente." });
        }

        [HttpPost("admin/{id:int}/toggle")]
        public async Task<IActionResult> ToggleArticulo(int id)
        {
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = @"
                UPDATE dbo.blog_articulos
                SET activo = CASE WHEN activo = 1 THEN 0 ELSE 1 END
                WHERE id = @id";

            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id);
            var filas = await cmd.ExecuteNonQueryAsync();
            if (filas == 0) return NotFound(new { mensaje = "Artículo no encontrado." });

            return Ok(new { mensaje = "Estado del artículo actualizado." });
        }

        [HttpPost("admin/{id:int}/eliminar")]
        public async Task<IActionResult> EliminarArticulo(int id)
        {
            using var conn = new SqlConnection(_connectionString);
            await conn.OpenAsync();
            await EnsureBlogTablesAsync(conn);

            const string sql = "DELETE FROM dbo.blog_articulos WHERE id = @id";
            using var cmd = new SqlCommand(sql, conn);
            cmd.Parameters.AddWithValue("@id", id);
            var filas = await cmd.ExecuteNonQueryAsync();
            if (filas == 0) return NotFound(new { mensaje = "Artículo no encontrado." });

            return Ok(new { mensaje = "Artículo eliminado." });
        }
    }

    public class ArticuloAdminDto
    {
        public string? Titulo { get; set; }
        public string? Resumen { get; set; }
        public string? Contenido { get; set; }
        public string? ImagenUrl { get; set; }
        public string? Autor { get; set; }
        public DateTime? FechaPublicacion { get; set; }
        public int Orden { get; set; } = 0;
        public bool Activo { get; set; } = true;
    }

    public class CrearComentarioDto
    {
        public string? NombreAutor { get; set; }
        public string? EmailAutor { get; set; }
        public string? Comentario { get; set; }
    }
}