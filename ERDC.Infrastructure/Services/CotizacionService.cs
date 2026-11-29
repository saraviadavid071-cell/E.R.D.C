using Microsoft.EntityFrameworkCore;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;
using ERDC.Application.Interfaces;
using ERDC.Infrastructure.Persistence;

namespace ERDC.Infrastructure.Services
{
    public class CotizacionService : ICotizacionService
    {
        private readonly ApplicationDbContext _context;

        public CotizacionService(ApplicationDbContext context)
        {
            _context = context;
            QuestPDF.Settings.License = LicenseType.Community;
        }

        public async Task<byte[]> GenerarPdfCotizacionAsync(int idPedido)
        {
            var pedido = await _context.Pedidos
                .Include(p => p.Usuario)
                .Include(p => p.Direccion)
                .Include(p => p.Detalles)
                    .ThenInclude(d => d.Producto)
                .FirstOrDefaultAsync(p => p.IdPedido == idPedido);

            if (pedido == null)
                throw new Exception($"No se encontró la cotización con ID {idPedido}.");

            // Calcular el número de cotización correlativo propio de este cliente (empezando desde #1)
            int numeroCotizacionCliente = await _context.Pedidos.CountAsync(
                p => p.IdUsuario == pedido.IdUsuario &&
                     p.TipoTransaccion == pedido.TipoTransaccion &&
                     p.IdPedido <= pedido.IdPedido);

            if (numeroCotizacionCliente <= 0)
                numeroCotizacionCliente = 1;

            var documento = Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(1.5f, Unit.Centimetre);
                    page.PageColor(Colors.White);
                    page.DefaultTextStyle(x => x.FontSize(10));

                    // Cabecera de la Cotización con el número correlativo del cliente (#00001, #00002...)
                    page.Header().Row(row =>
                    {
                        row.RelativeItem().Column(col =>
                        {
                            col.Item().Text("EL RINCÓN DEL COCKTAIL (E.R.D.C.)").FontSize(18).Bold().FontColor(Colors.Red.Darken3);
                            col.Item().Text("Suministros Profesionales de Coctelería y Hostelería");
                            col.Item().Text("Managua, Nicaragua | RUC: J0310000998877");
                            col.Item().Text("Tel: +505 8888-1234 | tienda@elrincondelcocktail.com.ni");
                        });

                        row.ConstantItem(175).Border(1).BorderColor(Colors.Grey.Lighten1).Padding(10).Column(col =>
                        {
                            col.Item().AlignCenter().Text("COTIZACIÓN FORMAL").Bold().FontSize(11);
                            col.Item().AlignCenter().Text($"#COT-{numeroCotizacionCliente:D5}").FontSize(15).Bold().FontColor(Colors.Red.Darken3);
                            col.Item().AlignCenter().Text($"Fecha: {pedido.FechaPedido:dd/MM/yyyy}");
                        });
                    });

                    // Cuerpo: Datos del Cliente + Tabla de Productos, Kits y Tarjetas de Regalo
                    page.Content().PaddingVertical(15).Column(col =>
                    {
                        col.Item().Background(Colors.Grey.Lighten4).Padding(10).Column(c =>
                        {
                            c.Item().Text($"Cliente / Empresa: {pedido.Direccion?.NombreEmpresa ?? pedido.Usuario?.Nombre ?? "Cliente"}").Bold();
                            if (!string.IsNullOrWhiteSpace(pedido.Direccion?.CedulaRuc))
                                c.Item().Text($"RUC / Cédula: {pedido.Direccion.CedulaRuc}");
                            c.Item().Text($"Dirección: {pedido.Direccion?.DireccionLinea}, {pedido.Direccion?.Municipio}, {pedido.Direccion?.Departamento}");
                            c.Item().Text($"Correo de cuenta: {pedido.Usuario?.Email}");
                        });

                        col.Item().PaddingTop(15).Table(table =>
                        {
                            table.ColumnsDefinition(columns =>
                            {
                                columns.ConstantColumn(85);
                                columns.RelativeColumn(3);
                                columns.ConstantColumn(55);
                                columns.ConstantColumn(85);
                                columns.ConstantColumn(90);
                            });

                            table.Header(header =>
                            {
                                header.Cell().Background(Colors.Black).Padding(6).Text("SKU").FontColor(Colors.White).Bold();
                                header.Cell().Background(Colors.Black).Padding(6).Text("Producto / Promoción / Gift Card").FontColor(Colors.White).Bold();
                                header.Cell().Background(Colors.Black).Padding(6).AlignCenter().Text("Cant.").FontColor(Colors.White).Bold();
                                header.Cell().Background(Colors.Black).Padding(6).AlignRight().Text("P. Unitario").FontColor(Colors.White).Bold();
                                header.Cell().Background(Colors.Black).Padding(6).AlignRight().Text("Subtotal").FontColor(Colors.White).Bold();
                            });

                            foreach (var det in pedido.Detalles)
                            {
                                var subtotalLinea = det.Cantidad * det.PrecioUnitario;
                                table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten2).Padding(6).Text(det.Producto?.Sku ?? "ITEM");
                                table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten2).Padding(6).Text(det.Producto?.Nombre ?? "Artículo");
                                table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten2).Padding(6).AlignCenter().Text(det.Cantidad.ToString());
                                table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten2).Padding(6).AlignRight().Text($"C$ {det.PrecioUnitario:N2}");
                                table.Cell().BorderBottom(1).BorderColor(Colors.Grey.Lighten2).Padding(6).AlignRight().Text($"C$ {subtotalLinea:N2}");
                            }
                        });

                        col.Item().PaddingTop(15).AlignRight().Width(230).Column(tot =>
                        {
                            tot.Item().Row(r =>
                            {
                                r.RelativeItem().Text("Subtotal:");
                                r.ConstantItem(100).AlignRight().Text($"C$ {pedido.MontoSubtotal:N2}");
                            });
                            tot.Item().Row(r =>
                            {
                                r.RelativeItem().Text("Costo de Envío:");
                                r.ConstantItem(100).AlignRight().Text(pedido.CostoEnvio == 0 ? "Gratis (C$ 0.00)" : $"C$ {pedido.CostoEnvio:N2}");
                            });
                            tot.Item().Row(r =>
                            {
                                r.RelativeItem().Text("IVA incluido (15%):");
                                r.ConstantItem(100).AlignRight().Text($"C$ {pedido.MontoIva:N2}");
                            });
                            tot.Item().PaddingTop(5).BorderTop(1).BorderColor(Colors.Black).Row(r =>
                            {
                                r.RelativeItem().Text("TOTAL COTIZADO:").Bold().FontSize(12);
                                r.ConstantItem(100).AlignRight().Text($"C$ {pedido.MontoTotal:N2}").Bold().FontSize(12).FontColor(Colors.Red.Darken3);
                            });
                        });
                    });

                    page.Footer().AlignCenter().Text("Cotización válida por 15 días calendario. Precios expresados en Córdobas Oro (C$).").FontSize(9).FontColor(Colors.Grey.Darken1);
                });
            });

            return documento.GeneratePdf();
        }

        Task<byte[]> ICotizacionService.GenerarCotizacionPdf(int idPedido)
        {
            throw new NotImplementedException();
        }
    }
}