using System.Net;
using System.Net.Mail;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using ERDC.Infrastructure.Persistence;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/contacto")]
    public class ContactoController : ControllerBase
    {
        private readonly ApplicationDbContext _context;
        private readonly IConfiguration _config;

        public ContactoController(ApplicationDbContext context, IConfiguration config)
        {
            _context = context;
            _config = config;
        }

        private async Task AsegurarTablaContactoAsync()
        {
            const string sql = @"
                IF OBJECT_ID('mensajes_contacto', 'U') IS NULL
                BEGIN
                    CREATE TABLE mensajes_contacto (
                        id_mensaje INT IDENTITY(1,1) PRIMARY KEY,
                        nombre VARCHAR(120) NOT NULL,
                        email VARCHAR(150) NOT NULL,
                        telefono VARCHAR(30) NULL,
                        mensaje VARCHAR(MAX) NOT NULL,
                        acepta_privacidad BIT NOT NULL DEFAULT 1,
                        enviado_smtp BIT NOT NULL DEFAULT 0,
                        fecha_envio DATETIME NOT NULL DEFAULT GETDATE()
                    );
                END
            ";
            await _context.Database.ExecuteSqlRawAsync(sql);
        }

        [HttpPost("enviar")]
        public async Task<IActionResult> EnviarMensaje([FromBody] ContactoDto dto)
        {
            try
            {
                await AsegurarTablaContactoAsync();

                if (string.IsNullOrWhiteSpace(dto.Nombre) ||
                    string.IsNullOrWhiteSpace(dto.Email) ||
                    string.IsNullOrWhiteSpace(dto.Mensaje))
                {
                    return BadRequest(new { mensaje = "Por favor completa tu Nombre, Email y Mensaje." });
                }

                if (!dto.Email.Contains("@"))
                    return BadRequest(new { mensaje = "Introduce una dirección de correo electrónico válida." });

                if (!dto.AceptaPrivacidad)
                    return BadRequest(new { mensaje = "Debes aceptar la política de privacidad para enviar tu mensaje." });

                var nom = dto.Nombre.Trim();
                var em = dto.Email.Trim();
                var tel = dto.Telefono?.Trim() ?? "No especificado";
                var msg = dto.Mensaje.Trim();

                // 1. Intentar envío automático por SMTP al correo administrativo de la tienda
                bool enviadoPorSmtp = false;
                try
                {
                    var smtpHost = _config["Smtp:Host"] ?? "smtp.gmail.com";
                    var smtpPort = int.TryParse(_config["Smtp:Port"], out var p) ? p : 587;
                    var smtpUser = _config["Smtp:User"] ?? "";
                    var smtpPass = _config["Smtp:Password"] ?? "";
                    var correoAdmin = _config["Smtp:AdminEmail"] ?? "tienda@elrincondelcocktail.com.ni";

                    if (!string.IsNullOrWhiteSpace(smtpUser) && !string.IsNullOrWhiteSpace(smtpPass))
                    {
                        using var clienteSmtp = new SmtpClient(smtpHost, smtpPort)
                        {
                            Credentials = new NetworkCredential(smtpUser, smtpPass),
                            EnableSsl = true
                        };

                        var correo = new MailMessage
                        {
                            From = new MailAddress(smtpUser, "E.R.D.C. Contacto Web"),
                            Subject = $"Nueva consulta / reclamo de {nom}",
                            IsBodyHtml = true,
                            Body = $@"
                                <h3>Nuevo mensaje desde el Formulario de Contacto</h3>
                                <p><strong>Nombre:</strong> {WebUtility.HtmlEncode(nom)}</p>
                                <p><strong>Email:</strong> {WebUtility.HtmlEncode(em)}</p>
                                <p><strong>Teléfono:</strong> {WebUtility.HtmlEncode(tel)}</p>
                                <p><strong>Mensaje:</strong><br/>{WebUtility.HtmlEncode(msg).Replace("\n", "<br/>")}</p>"
                        };
                        correo.To.Add(correoAdmin);
                        correo.ReplyToList.Add(new MailAddress(em));

                        await clienteSmtp.SendMailAsync(correo);
                        enviadoPorSmtp = true;
                    }
                }
                catch
                {
                    // Si aún no configuras credenciales SMTP reales en appsettings.json,
                    // el respaldo en SQL Server continúa sin interrumpir al cliente.
                    enviadoPorSmtp = false;
                }

                // 2. Guardar respaldo permanente en SQL Server
                int bitSmtp = enviadoPorSmtp ? 1 : 0;
                await _context.Database.ExecuteSqlInterpolatedAsync($@"
                    INSERT INTO mensajes_contacto (nombre, email, telefono, mensaje, acepta_privacidad, enviado_smtp, fecha_envio)
                    VALUES ({nom}, {em}, {tel}, {msg}, 1, {bitSmtp}, GETDATE());
                ");

                return Ok(new
                {
                    mensaje = "Tu mensaje ha sido enviado correctamente. Nos pondremos en contacto contigo pronto",
                    enviadoPorSmtp
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al procesar tu mensaje: " + ex.Message });
            }
        }
    }

    public class ContactoDto
    {
        public string? Nombre { get; set; }
        public string? Email { get; set; }
        public string? Telefono { get; set; }
        public string? Mensaje { get; set; }
        public bool AceptaPrivacidad { get; set; }
    }
}