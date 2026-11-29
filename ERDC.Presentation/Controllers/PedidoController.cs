using System;
using System.IO;
using System.Threading.Tasks;
using ERDC.Application.DTOs;
using ERDC.Application.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PedidoController : ControllerBase
    {
        private readonly ICotizacionService _cotizacionService;
        private readonly IPedidoService _pedidoService;

        public PedidoController(
            ICotizacionService cotizacionService,
            IPedidoService pedidoService)
        {
            _cotizacionService = cotizacionService;
            _pedidoService = pedidoService;
        }

        // CU05 y CU06: Procesar Orden de Venta o Registrar Cotización
        [HttpPost("procesar")]
        public async Task<IActionResult> ProcesarCompra([FromBody] CrearPedidoDto pedidoDto)
        {
            try
            {
                var pedido = await _pedidoService.RegistrarPedidoOCotizacionAsync(pedidoDto);
                return Ok(new
                {
                    mensaje = pedido.TipoTransaccion == "venta"
                        ? "Orden de compra procesada y stock actualizado exitosamente."
                        : "Cotización registrada y lista para descargar en PDF.",
                    idPedido = pedido.IdPedido,
                    montoSubtotal = pedido.MontoSubtotal,
                    montoDescuento = pedido.MontoDescuento,
                    costoEnvio = pedido.CostoEnvio,
                    montoIva = pedido.MontoIva,
                    montoTotal = pedido.MontoTotal
                });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }

        // CU06: Generar y Descargar Cotización en PDF (< 5 segundos)
        [HttpGet("{idPedido:int}/cotizacion-pdf")]
        [HttpPost("{idPedido:int}/cotizacion-pdf")]
        public async Task<IActionResult> DescargarCotizacionPDF(int idPedido)
        {
            try
            {
                byte[] pdfBytes = await _cotizacionService.GenerarCotizacionPdf(idPedido);
                var stream = new MemoryStream(pdfBytes);
                return new FileStreamResult(stream, "application/pdf")
                {
                    FileDownloadName = $"Cotizacion_ERDC_{idPedido:D5}.pdf"
                };
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { error = ex.Message });
            }
        }
    }
}
