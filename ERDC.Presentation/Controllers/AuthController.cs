using System.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ERDC.Infrastructure.Persistence;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/auth")]
    public class AuthController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly PasswordHasher<string> _passwordHasher = new();

        public AuthController(ApplicationDbContext context)
        {
            _context = context;
        }

        private async Task AsegurarEsquemaUsuariosYHashesAsync()
        {
            const string sqlEsquema = @"
                ALTER TABLE usuarios ALTER COLUMN password_hash VARCHAR(255) NOT NULL;
                ALTER TABLE direcciones ALTER COLUMN observaciones VARCHAR(MAX) NULL;

                IF COL_LENGTH('usuarios', 'usa_password_temporal') IS NULL
                    ALTER TABLE usuarios ADD usa_password_temporal BIT NOT NULL CONSTRAINT DF_usuarios_temp DEFAULT 0;

                IF COL_LENGTH('usuarios', 'activo') IS NULL
                    ALTER TABLE usuarios ADD activo BIT NOT NULL CONSTRAINT DF_usuarios_activo DEFAULT 1;

                IF COL_LENGTH('direcciones', 'nombre_receptor') IS NULL
                    ALTER TABLE direcciones ADD nombre_receptor VARCHAR(100) NULL;

                IF COL_LENGTH('direcciones', 'apellidos_receptor') IS NULL
                    ALTER TABLE direcciones ADD apellidos_receptor VARCHAR(100) NULL;

                IF COL_LENGTH('direcciones', 'tipo_cliente') IS NULL
                    ALTER TABLE direcciones ADD tipo_cliente VARCHAR(30) NULL;

                IF COL_LENGTH('direcciones', 'email_contacto') IS NULL
                    ALTER TABLE direcciones ADD email_contacto VARCHAR(150) NULL;

                IF COL_LENGTH('direcciones', 'es_perfil') IS NULL
                    ALTER TABLE direcciones ADD es_perfil BIT NOT NULL CONSTRAINT DF_direcciones_perfil DEFAULT 0;

                IF OBJECT_ID('carritos_usuario', 'U') IS NULL
                BEGIN
                    CREATE TABLE carritos_usuario (
                        id_usuario INT NOT NULL PRIMARY KEY,
                        items_json VARCHAR(MAX) NOT NULL,
                        fecha_actualizacion DATETIME NOT NULL DEFAULT GETDATE()
                    );
                END
            ";
            await _context.Database.ExecuteSqlRawAsync(sqlEsquema);

            var conn = _context.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open)
                await conn.OpenAsync();

            int idAdmin = 0;
            using (var cmdCheckAdmin = conn.CreateCommand())
            {
                cmdCheckAdmin.CommandText = "SELECT TOP 1 id_usuario FROM usuarios WHERE LOWER(email) = 'admin@erdc.com.ni' OR LOWER(nombre_visible) = 'admin'";
                var res = await cmdCheckAdmin.ExecuteScalarAsync();
                if (res != null && res != DBNull.Value)
                    idAdmin = Convert.ToInt32(res);
            }

            if (idAdmin == 0)
            {
                var hashAdmin = _passwordHasher.HashPassword("admin@erdc.com.ni", "Admin123*");
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT INTO usuarios (nombre, apellidos, nombre_visible, email, password_hash, rol, fecha_registro, usa_password_temporal, activo) VALUES ('David', 'Saravia', 'admin', 'admin@erdc.com.ni', {hashAdmin}, 'admin', GETDATE(), 0, 1)");
            }

            var usuariosTextoPlano = new List<(int Id, string Email, string TextoPlano)>();
            using (var cmdLeer = conn.CreateCommand())
            {
                cmdLeer.CommandText = "SELECT id_usuario, email, password_hash FROM usuarios WHERE password_hash NOT LIKE 'AQAAAA%'";
                using var reader = await cmdLeer.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    usuariosTextoPlano.Add((reader.GetInt32(0), reader.GetString(1), reader.GetString(2)));
                }
            }

            foreach (var u in usuariosTextoPlano)
            {
                var claveBase = u.Email.ToLower() == "admin@erdc.com.ni" ? "Admin123*" : u.TextoPlano;
                var nuevoHash = _passwordHasher.HashPassword(u.Email.ToLower(), claveBase);
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE usuarios SET password_hash = {nuevoHash} WHERE id_usuario = {u.Id}");
            }
        }

        // 1. REGISTRO DE CLIENTE
        [HttpPost("registro")]
        public async Task<IActionResult> RegistrarConCorreo([FromBody] RegistroCorreoDto dto)
        {
            try
            {
                await AsegurarEsquemaUsuariosYHashesAsync();

                if (string.IsNullOrWhiteSpace(dto.Email) || !dto.Email.Contains("@"))
                    return BadRequest(new { mensaje = "Por favor introduce una dirección de correo electrónico válida." });

                var emailLimpio = dto.Email.Trim().ToLower();

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                using (var cmdCheck = conn.CreateCommand())
                {
                    cmdCheck.CommandText = "SELECT COUNT(1) FROM usuarios WHERE LOWER(email) = @em";
                    var p = cmdCheck.CreateParameter();
                    p.ParameterName = "@em";
                    p.Value = emailLimpio;
                    cmdCheck.Parameters.Add(p);
                    if (Convert.ToInt32(await cmdCheck.ExecuteScalarAsync()) > 0)
                        return BadRequest(new { mensaje = "Ya existe una cuenta registrada con ese correo electrónico. Usa el formulario ACCEDER." });
                }

                var baseUsername = emailLimpio.Split('@')[0].Replace(".", "").Replace("-", "");
                if (string.IsNullOrWhiteSpace(baseUsername))
                    baseUsername = "cliente";

                var nombreVisible = baseUsername;
                using (var cmdUser = conn.CreateCommand())
                {
                    cmdUser.CommandText = "SELECT COUNT(1) FROM usuarios WHERE LOWER(nombre_visible) = @nv";
                    var pNv = cmdUser.CreateParameter();
                    pNv.ParameterName = "@nv";
                    pNv.Value = nombreVisible;
                    cmdUser.Parameters.Add(pNv);
                    if (Convert.ToInt32(await cmdUser.ExecuteScalarAsync()) > 0)
                        nombreVisible = baseUsername + DateTime.Now.ToString("mmss");
                }

                var passwordTemporal = "Temp-" + Random.Shared.Next(1000, 9999);
                var passwordTemporalHash = _passwordHasher.HashPassword(emailLimpio, passwordTemporal);

                int nuevoIdUsuario = 0;
                using (var cmdInsert = conn.CreateCommand())
                {
                    cmdInsert.CommandText = @"
                        INSERT INTO usuarios (nombre, apellidos, nombre_visible, email, password_hash, rol, fecha_registro, usa_password_temporal, activo)
                        OUTPUT INSERTED.id_usuario
                        VALUES (@nom, '', @vis, @em, @hash, 'cliente', GETDATE(), 1, 1);";

                    var pNom = cmdInsert.CreateParameter(); pNom.ParameterName = "@nom"; pNom.Value = "";
                    var pVis = cmdInsert.CreateParameter(); pVis.ParameterName = "@vis"; pVis.Value = nombreVisible;
                    var pEm = cmdInsert.CreateParameter(); pEm.ParameterName = "@em"; pEm.Value = emailLimpio;
                    var pHash = cmdInsert.CreateParameter(); pHash.ParameterName = "@hash"; pHash.Value = passwordTemporalHash;

                    cmdInsert.Parameters.Add(pNom);
                    cmdInsert.Parameters.Add(pVis);
                    cmdInsert.Parameters.Add(pEm);
                    cmdInsert.Parameters.Add(pHash);

                    nuevoIdUsuario = Convert.ToInt32(await cmdInsert.ExecuteScalarAsync());
                }

                return Ok(new
                {
                    mensaje = "Cuenta creada con contraseña temporal encriptada en SQL Server.",
                    usuario = new
                    {
                        idUsuario = nuevoIdUsuario,
                        nombre = "",
                        apellidos = "",
                        nombreVisible,
                        email = emailLimpio,
                        rol = "cliente",
                        usaPasswordTemporal = true,
                        passwordTemporalGenerada = passwordTemporal
                    }
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al registrar usuario: " + ex.Message });
            }
        }

        // 2. LOGIN CON VERIFICACIÓN DE HASH Y CONTROL DE CUENTA ACTIVA
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            try
            {
                await AsegurarEsquemaUsuariosYHashesAsync();

                if (string.IsNullOrWhiteSpace(dto.Identificador) || string.IsNullOrWhiteSpace(dto.Password))
                    return BadRequest(new { mensaje = "Ingresa tu nombre de usuario o correo electrónico y tu contraseña." });

                var ident = dto.Identificador.Trim().ToLower();
                var passIngresada = dto.Password.Trim();

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    SELECT TOP 1
                        id_usuario,
                        ISNULL(nombre, ''),
                        ISNULL(apellidos, ''),
                        nombre_visible,
                        email,
                        password_hash,
                        rol,
                        ISNULL(usa_password_temporal, 0),
                        ISNULL(activo, 1)
                    FROM usuarios
                    WHERE LOWER(email) = @id OR LOWER(nombre_visible) = @id;";

                var pId = cmd.CreateParameter();
                pId.ParameterName = "@id";
                pId.Value = ident;
                cmd.Parameters.Add(pId);

                using var reader = await cmd.ExecuteReaderAsync();
                if (!await reader.ReadAsync())
                    return Unauthorized(new { mensaje = "No existe ninguna cuenta con ese usuario o correo electrónico." });

                int idUsuario = reader.GetInt32(0);
                string nombre = reader.GetString(1);
                string apellidos = reader.GetString(2);
                string nombreVisible = reader.GetString(3);
                string email = reader.GetString(4);
                string hashGuardado = reader.GetString(5);
                string rol = reader.GetString(6);
                bool usaTemp = Convert.ToBoolean(reader.GetValue(7));
                bool activo = Convert.ToBoolean(reader.GetValue(8));

                if (!activo)
                    return Unauthorized(new { mensaje = "Tu cuenta ha sido deshabilitada por el administrador." });

                var resultadoVerificacion = _passwordHasher.VerifyHashedPassword(email.ToLower(), hashGuardado, passIngresada);
                if (resultadoVerificacion == PasswordVerificationResult.Failed)
                    return Unauthorized(new { mensaje = "La contraseña introducida es incorrecta." });

                return Ok(new
                {
                    mensaje = "Sesión iniciada correctamente.",
                    usuario = new
                    {
                        idUsuario,
                        nombre,
                        apellidos,
                        nombreVisible,
                        email,
                        rol,
                        usaPasswordTemporal = usaTemp
                    }
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al iniciar sesión: " + ex.Message });
            }
        }

        // 3. CAMBIAR CONTRASEÑA DEFINITIVA DESDE ENLACE DE CORREO
        [HttpPost("cambiar-password")]
        public async Task<IActionResult> CambiarPasswordDefinitiva([FromBody] CambiarPasswordDto dto)
        {
            try
            {
                await AsegurarEsquemaUsuariosYHashesAsync();

                if (dto.IdUsuario <= 0)
                    return BadRequest(new { mensaje = "Usuario no válido." });

                if (string.IsNullOrWhiteSpace(dto.NuevaPassword) || dto.NuevaPassword.Trim().Length < 4)
                    return BadRequest(new { mensaje = "La nueva contraseña debe tener al menos 4 caracteres." });

                if (dto.NuevaPassword.Trim() != dto.ConfirmarPassword?.Trim())
                    return BadRequest(new { mensaje = "Las contraseñas introducidas no coinciden." });

                var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.IdUsuario == dto.IdUsuario);
                if (usuario == null)
                    return NotFound(new { mensaje = "Usuario no encontrado." });

                usuario.PasswordHash = _passwordHasher.HashPassword(usuario.Email.ToLower(), dto.NuevaPassword.Trim());
                await _context.SaveChangesAsync();

                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE usuarios SET usa_password_temporal = 0 WHERE id_usuario = {usuario.IdUsuario}");

                return Ok(new
                {
                    mensaje = "Tu nueva contraseña se ha encriptado y guardado en SQL Server. Ya puedes realizar pedidos.",
                    usaPasswordTemporal = false
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al guardar la nueva contraseña: " + ex.Message });
            }
        }

        // 4. ACTUALIZAR DETALLES DE LA CUENTA EN SQL SERVER
        [HttpPost("actualizar-detalles")]
        public async Task<IActionResult> ActualizarDetallesCuenta([FromBody] ActualizarDetallesCuentaDto dto)
        {
            try
            {
                await AsegurarEsquemaUsuariosYHashesAsync();

                var nomLimpio = dto.Nombre?.Trim() ?? "";
                var apeLimpio = dto.Apellidos?.Trim() ?? "";
                var visLimpio = dto.NombreVisible?.Trim() ?? "";
                var emailLimpio = dto.Email?.Trim().ToLower() ?? "";

                if (string.IsNullOrWhiteSpace(nomLimpio) ||
                    string.IsNullOrWhiteSpace(apeLimpio) ||
                    string.IsNullOrWhiteSpace(visLimpio) ||
                    string.IsNullOrWhiteSpace(emailLimpio))
                {
                    return BadRequest(new { mensaje = "Por favor completa Nombre, Apellidos, Nombre visible y Dirección de correo electrónico." });
                }

                var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.IdUsuario == dto.IdUsuario);
                if (usuario == null && !string.IsNullOrWhiteSpace(emailLimpio))
                {
                    usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.Email.ToLower() == emailLimpio);
                }
                if (usuario == null)
                {
                    return NotFound(new { mensaje = "No se encontró el usuario en SQL Server. Cierra sesión y vuelve a ingresar." });
                }

                var duplicado = await _context.Usuarios.AnyAsync(
                    u => u.IdUsuario != usuario.IdUsuario &&
                         (u.Email.ToLower() == emailLimpio || u.NombreVisible.ToLower() == visLimpio.ToLower()));

                if (duplicado)
                {
                    return BadRequest(new { mensaje = "El nombre visible o correo electrónico ya está siendo utilizado por otra cuenta." });
                }

                bool quiereCambiarPassword =
                    !string.IsNullOrWhiteSpace(dto.NuevaPassword) ||
                    !string.IsNullOrWhiteSpace(dto.ConfirmarNuevaPassword);

                if (quiereCambiarPassword)
                {
                    if (string.IsNullOrWhiteSpace(dto.PasswordActual))
                        return BadRequest(new { mensaje = "Para cambiar tu contraseña debes ingresar tu contraseña actual." });

                    var verif = _passwordHasher.VerifyHashedPassword(
                        usuario.Email.ToLower(),
                        usuario.PasswordHash,
                        dto.PasswordActual.Trim());

                    if (verif == PasswordVerificationResult.Failed)
                        return BadRequest(new { mensaje = "La contraseña actual ingresada no es correcta." });

                    if (string.IsNullOrWhiteSpace(dto.NuevaPassword) || dto.NuevaPassword.Trim().Length < 4)
                        return BadRequest(new { mensaje = "La nueva contraseña debe tener al menos 4 caracteres." });

                    if (dto.NuevaPassword.Trim() != (dto.ConfirmarNuevaPassword?.Trim() ?? ""))
                        return BadRequest(new { mensaje = "La nueva contraseña y su confirmación no coinciden." });

                    usuario.PasswordHash = _passwordHasher.HashPassword(emailLimpio, dto.NuevaPassword.Trim());
                }

                usuario.Nombre = nomLimpio;
                usuario.Apellidos = apeLimpio;
                usuario.NombreVisible = visLimpio;
                usuario.Email = emailLimpio;

                await _context.SaveChangesAsync();

                if (quiereCambiarPassword)
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE usuarios SET usa_password_temporal = 0 WHERE id_usuario = {usuario.IdUsuario}");
                }

                bool usaTemp = false;
                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();
                using (var cmdTemp = conn.CreateCommand())
                {
                    cmdTemp.CommandText = "SELECT ISNULL(usa_password_temporal, 0) FROM usuarios WHERE id_usuario = @idU";
                    var pU = cmdTemp.CreateParameter();
                    pU.ParameterName = "@idU";
                    pU.Value = usuario.IdUsuario;
                    cmdTemp.Parameters.Add(pU);
                    var res = await cmdTemp.ExecuteScalarAsync();
                    if (res != null && res != DBNull.Value)
                        usaTemp = Convert.ToBoolean(res);
                }

                return Ok(new
                {
                    mensaje = "Detalles de la cuenta actualizados correctamente.",
                    usuario = new
                    {
                        idUsuario = usuario.IdUsuario,
                        nombre = usuario.Nombre,
                        apellidos = usuario.Apellidos,
                        nombreVisible = usuario.NombreVisible,
                        email = usuario.Email,
                        rol = usuario.Rol,
                        usaPasswordTemporal = usaTemp
                    }
                });
            }
            catch (Exception ex)
            {
                var detalle = ex.InnerException != null ? ex.InnerException.Message : ex.Message;
                return StatusCode(500, new { mensaje = "Error al guardar en SQL Server: " + detalle });
            }
        }

        // 5. CARRITO AISLADO POR USUARIO
        [HttpGet("carrito/{idUsuario}")]
        public async Task<IActionResult> ObtenerCarritoDeUsuario(int idUsuario)
        {
            Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
            await AsegurarEsquemaUsuariosYHashesAsync();

            if (idUsuario <= 0)
                return Ok(new { itemsJson = "[]" });

            var conn = _context.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open)
                await conn.OpenAsync();

            using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT items_json FROM carritos_usuario WHERE id_usuario = @idUsu";
            var p = cmd.CreateParameter();
            p.ParameterName = "@idUsu";
            p.Value = idUsuario;
            cmd.Parameters.Add(p);

            var res = await cmd.ExecuteScalarAsync();
            var json = res != null && res != DBNull.Value ? res.ToString() : "[]";
            return Ok(new { itemsJson = json });
        }

        [HttpPost("carrito/{idUsuario}")]
        public async Task<IActionResult> GuardarCarritoDeUsuario(int idUsuario, [FromBody] GuardarCarritoDto dto)
        {
            await AsegurarEsquemaUsuariosYHashesAsync();
            if (idUsuario <= 0)
                return Ok();

            var jsonSeguro = string.IsNullOrWhiteSpace(dto.ItemsJson) ? "[]" : dto.ItemsJson;

            await _context.Database.ExecuteSqlInterpolatedAsync($@"
                IF EXISTS (SELECT 1 FROM carritos_usuario WHERE id_usuario = {idUsuario})
                    UPDATE carritos_usuario SET items_json = {jsonSeguro}, fecha_actualizacion = GETDATE() WHERE id_usuario = {idUsuario};
                ELSE
                    INSERT INTO carritos_usuario (id_usuario, items_json, fecha_actualizacion) VALUES ({idUsuario}, {jsonSeguro}, GETDATE());
            ");

            return Ok(new { mensaje = "Carrito del usuario actualizado en SQL Server." });
        }

        // 6. HISTORIAL DE PEDIDOS Y DESCARGAS POR USUARIO
        [HttpGet("mis-pedidos/{idUsuario}")]
        public async Task<IActionResult> ObtenerMisPedidosYDescargas(int idUsuario)
        {
            try
            {
                Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate";

                if (idUsuario <= 0)
                    return Ok(new { pedidos = Array.Empty<object>(), descargas = Array.Empty<object>() });

                var pedidosTemp = new List<(int IdPedido, string Fecha, string Estado, decimal Total, string Notas)>();
                var descargasTemp = new List<(int IdPedido, string Fecha, string Estado, decimal Total, string Notas)>();

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                using var cmd = conn.CreateCommand();
                cmd.CommandText = @"
                    SELECT id_pedido, fecha_pedido, estado, monto_total, tipo_transaccion, ISNULL(notas_pedido, '')
                    FROM pedidos
                    WHERE id_usuario = @idUsu
                    ORDER BY id_pedido ASC;";

                var p = cmd.CreateParameter();
                p.ParameterName = "@idUsu";
                p.Value = idUsuario;
                cmd.Parameters.Add(p);

                using var reader = await cmd.ExecuteReaderAsync();
                while (await reader.ReadAsync())
                {
                    var idPed = reader.GetInt32(0);
                    var fecha = reader.GetDateTime(1).ToString("dd/MM/yyyy HH:mm");
                    var estado = reader.GetString(2);
                    var total = reader.GetDecimal(3);
                    var tipo = reader.GetString(4);
                    var notas = reader.GetString(5);

                    if (string.Equals(tipo, "cotizacion", StringComparison.OrdinalIgnoreCase))
                        descargasTemp.Add((idPed, fecha, estado, total, notas));
                    else
                        pedidosTemp.Add((idPed, fecha, estado, total, notas));
                }

                var pedidosVenta = pedidosTemp
                    .Select((x, idx) => new
                    {
                        idPedido = x.IdPedido,
                        numeroCliente = idx + 1,
                        fecha = x.Fecha,
                        estado = x.Estado,
                        total = x.Total,
                        notas = x.Notas
                    })
                    .OrderByDescending(x => x.numeroCliente)
                    .ToList();

                var descargasCotizacion = descargasTemp
                    .Select((x, idx) => new
                    {
                        idPedido = x.IdPedido,
                        numeroCliente = idx + 1,
                        fecha = x.Fecha,
                        estado = x.Estado,
                        total = x.Total,
                        notas = x.Notas
                    })
                    .OrderByDescending(x => x.numeroCliente)
                    .ToList();

                return Ok(new
                {
                    pedidos = pedidosVenta,
                    descargas = descargasCotizacion
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al consultar historial: " + ex.Message });
            }
        }

        // 7. DIRECCIONES DE FACTURACIÓN Y ENVÍO POR USUARIO
        [HttpGet("direcciones/{idUsuario}")]
        public async Task<IActionResult> ObtenerDireccionesUsuario(int idUsuario)
        {
            Response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
            await AsegurarEsquemaUsuariosYHashesAsync();

            if (idUsuario <= 0)
                return Ok(new { facturacion = (object?)null, envio = (object?)null });

            object? dirFacturacion = null;
            object? dirEnvio = null;

            var conn = _context.Database.GetDbConnection();
            if (conn.State != ConnectionState.Open)
                await conn.OpenAsync();

            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"
                SELECT 
                    id_direccion,
                    tipo_direccion,
                    ISNULL(nombre_receptor, ''),
                    ISNULL(apellidos_receptor, ''),
                    ISNULL(tipo_cliente, 'cliente_final'),
                    ISNULL(cedula_ruc, ''),
                    ISNULL(nombre_empresa, ''),
                    ISNULL(direccion_linea, ''),
                    ISNULL(referencias, ''),
                    ISNULL(codigo_postal, ''),
                    ISNULL(Municipio, ''),
                    ISNULL(Departamento, 'Managua'),
                    ISNULL(telefono, ''),
                    ISNULL(email_contacto, ''),
                    ISNULL(observaciones, '')
                FROM direcciones
                WHERE id_usuario = @idUsu AND es_perfil = 1
                ORDER BY id_direccion DESC;";

            var p = cmd.CreateParameter();
            p.ParameterName = "@idUsu";
            p.Value = idUsuario;
            cmd.Parameters.Add(p);

            using var reader = await cmd.ExecuteReaderAsync();
            while (await reader.ReadAsync())
            {
                var tipoDir = reader.GetString(1).ToLower();
                var objDir = new
                {
                    idDireccion = reader.GetInt32(0),
                    tipoDireccion = tipoDir,
                    nombre = reader.GetString(2),
                    apellidos = reader.GetString(3),
                    tipoCliente = reader.GetString(4),
                    cedulaRuc = reader.GetString(5),
                    nombreEmpresa = reader.GetString(6),
                    direccionCalle = reader.GetString(7),
                    referencias = reader.GetString(8),
                    codigoPostal = reader.GetString(9),
                    municipio = reader.GetString(10),
                    departamento = reader.GetString(11),
                    telefono = reader.GetString(12),
                    email = reader.GetString(13),
                    observaciones = reader.GetString(14)
                };

                if (tipoDir == "facturacion" && dirFacturacion == null)
                    dirFacturacion = objDir;
                else if (tipoDir == "envio" && dirEnvio == null)
                    dirEnvio = objDir;
            }

            return Ok(new
            {
                facturacion = dirFacturacion,
                envio = dirEnvio
            });
        }

        [HttpPost("direcciones")]
        public async Task<IActionResult> GuardarDireccionUsuario([FromBody] GuardarDireccionPerfilDto dto)
        {
            try
            {
                await AsegurarEsquemaUsuariosYHashesAsync();

                if (dto.IdUsuario <= 0)
                    return BadRequest(new { mensaje = "Usuario no válido." });

                var tipoDir = string.Equals(dto.TipoDireccion, "envio", StringComparison.OrdinalIgnoreCase)
                    ? "envio"
                    : "facturacion";

                if (string.IsNullOrWhiteSpace(dto.Nombre) ||
                    string.IsNullOrWhiteSpace(dto.Apellidos) ||
                    string.IsNullOrWhiteSpace(dto.DireccionCalle) ||
                    string.IsNullOrWhiteSpace(dto.Municipio) ||
                    string.IsNullOrWhiteSpace(dto.Departamento) ||
                    string.IsNullOrWhiteSpace(dto.Telefono) ||
                    string.IsNullOrWhiteSpace(dto.Email))
                {
                    return BadRequest(new { mensaje = "Por favor completa todos los campos obligatorios marcados con (*)." });
                }

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                int idExistente = 0;
                using (var cmdBuscar = conn.CreateCommand())
                {
                    cmdBuscar.CommandText = "SELECT TOP 1 id_direccion FROM direcciones WHERE id_usuario = @idU AND tipo_direccion = @tDir AND es_perfil = 1";
                    var pU = cmdBuscar.CreateParameter(); pU.ParameterName = "@idU"; pU.Value = dto.IdUsuario;
                    var pT = cmdBuscar.CreateParameter(); pT.ParameterName = "@tDir"; pT.Value = tipoDir;
                    cmdBuscar.Parameters.Add(pU);
                    cmdBuscar.Parameters.Add(pT);
                    var res = await cmdBuscar.ExecuteScalarAsync();
                    if (res != null && res != DBNull.Value)
                        idExistente = Convert.ToInt32(res);
                }

                var nom = dto.Nombre.Trim();
                var ape = dto.Apellidos.Trim();
                var tCli = string.IsNullOrWhiteSpace(dto.TipoCliente) ? "cliente_final" : dto.TipoCliente.Trim();
                var ruc = dto.CedulaRuc?.Trim() ?? "";
                var emp = dto.NombreEmpresa?.Trim() ?? "";
                var calle = dto.DireccionCalle.Trim();
                var refs = dto.Referencias?.Trim() ?? "";
                var cp = string.IsNullOrWhiteSpace(dto.CodigoPostal) ? "11001" : dto.CodigoPostal.Trim();
                var mun = dto.Municipio.Trim();
                var dep = dto.Departamento.Trim();
                var tel = dto.Telefono.Trim();
                var em = dto.Email.Trim();
                var obs = dto.Observaciones?.Trim() ?? "";

                if (idExistente > 0)
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync($@"
                        UPDATE direcciones
                        SET nombre_receptor = {nom},
                            apellidos_receptor = {ape},
                            tipo_cliente = {tCli},
                            cedula_ruc = {ruc},
                            nombre_empresa = {emp},
                            direccion_linea = {calle},
                            referencias = {refs},
                            codigo_postal = {cp},
                            Municipio = {mun},
                            Departamento = {dep},
                            telefono = {tel},
                            email_contacto = {em},
                            observaciones = {obs}
                        WHERE id_direccion = {idExistente};
                    ");
                }
                else
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync($@"
                        INSERT INTO direcciones (
                            id_usuario, tipo_direccion, nombre_receptor, apellidos_receptor, tipo_cliente,
                            cedula_ruc, nombre_empresa, direccion_linea, referencias, codigo_postal,
                            Municipio, Departamento, telefono, email_contacto, observaciones, es_perfil
                        )
                        VALUES (
                            {dto.IdUsuario}, {tipoDir}, {nom}, {ape}, {tCli},
                            {ruc}, {emp}, {calle}, {refs}, {cp},
                            {mun}, {dep}, {tel}, {em}, {obs}, 1
                        );
                    ");
                }

                return Ok(new
                {
                    mensaje = tipoDir == "facturacion"
                        ? "Dirección de facturación guardada correctamente en SQL Server."
                        : "Dirección de envío guardada correctamente en SQL Server."
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al guardar la dirección: " + ex.Message });
            }
        }
    }

    public class RegistroCorreoDto
    {
        public string? Email { get; set; }
    }

    public class LoginDto
    {
        public string? Identificador { get; set; }
        public string? Password { get; set; }
    }

    public class CambiarPasswordDto
    {
        public int IdUsuario { get; set; }
        public string? NuevaPassword { get; set; }
        public string? ConfirmarPassword { get; set; }
    }

    public class ActualizarDetallesCuentaDto
    {
        public int IdUsuario { get; set; }
        public string? Nombre { get; set; }
        public string? Apellidos { get; set; }
        public string? NombreVisible { get; set; }
        public string? Email { get; set; }
        public string? PasswordActual { get; set; }
        public string? NuevaPassword { get; set; }
        public string? ConfirmarNuevaPassword { get; set; }
    }

    public class GuardarCarritoDto
    {
        public string? ItemsJson { get; set; } = "[]";
    }

    public class GuardarDireccionPerfilDto
    {
        public int IdUsuario { get; set; }
        public string? TipoDireccion { get; set; } = "facturacion";
        public string? Nombre { get; set; }
        public string? Apellidos { get; set; }
        public string? TipoCliente { get; set; }
        public string? CedulaRuc { get; set; }
        public string? NombreEmpresa { get; set; }
        public string? DireccionCalle { get; set; }
        public string? Referencias { get; set; }
        public string? CodigoPostal { get; set; }
        public string? Municipio { get; set; }
        public string? Departamento { get; set; }
        public string? Telefono { get; set; }
        public string? Email { get; set; }
        public string? Observaciones { get; set; }
    }
}