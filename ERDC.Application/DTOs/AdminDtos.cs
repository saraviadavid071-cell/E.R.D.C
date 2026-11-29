using System;
using System.Collections.Generic;
using System.Text;

namespace ERDC.Application.DTOs
{
    // Soporte para CU08 (Mantener Catálogo CRUD - Wireframe 2.2.3)
    public class NuevoProductoDto
    {
        public int IdCategoria { get; set; } = 1;
        public string Sku { get; set; } = string.Empty;
        public string Nombre { get; set; } = string.Empty;
        public string? Descripcion { get; set; }
        public decimal Precio { get; set; }
        public int StockInicial { get; set; }
        public string? ImagenUrl { get; set; }
    }

    // Soporte para CU09 (Gestionar Descuentos y Cupones - HU-ERDC-03)
    public class NuevoCuponDto
    {
        public string Codigo { get; set; } = string.Empty;
        public decimal PorcentajeDescuento { get; set; }
        public DateTime? FechaExpiracion { get; set; }
    }
}
