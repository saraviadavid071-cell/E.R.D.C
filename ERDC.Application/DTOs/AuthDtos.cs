using System;
using System.Collections.Generic;
using System.Text;

namespace ERDC.Application.DTOs
{
    // Soporte para CU01 (Registrarse) y RNF 2 (Encriptación de contraseña)
    public class RegistroUsuarioDto
    {
        public string Nombre { get; set; } = string.Empty;
        public string Apellidos { get; set; } = string.Empty;
        public string NombreVisible { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }

    // Soporte para CU02 (Iniciar Sesión Cliente) y CU07 (Iniciar Sesión Admin)
    public class LoginDto
    {
        public string Email { get; set; } = string.Empty;
        public string Password { get; set; } = string.Empty;
    }
}
