using System.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using ERDC.Domain.Entities;
using ERDC.Infrastructure.Persistence;

namespace ERDC.Presentation.Controllers
{
    [ApiController]
    [Route("api/admin")]
    public class AdminController : ControllerBase
    {
        private readonly ApplicationDbContext _context;

        public AdminController(ApplicationDbContext context)
        {
            _context = context;
        }

        [HttpPost("categorias")]
        public async Task<IActionResult> CrearCategoria([FromBody] CrearCategoriaDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Nombre))
                    return BadRequest(new { mensaje = "El nombre de la categoría es obligatorio." });

                var nombreLimpio = dto.Nombre.Trim();
                var existente = await _context.Categorias
                    .FirstOrDefaultAsync(c => c.Nombre.ToLower() == nombreLimpio.ToLower());

                if (existente == null)
                {
                    var nueva = new Categoria
                    {
                        Nombre = nombreLimpio,
                        Descripcion = dto.Descripcion ?? ""
                    };
                    _context.Categorias.Add(nueva);
                    await _context.SaveChangesAsync();

                    var subs = dto.SubcategoriasLista?.Trim() ?? "";
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE categorias SET subcategorias_lista = {subs}, activo = 1 WHERE id_categoria = {nueva.IdCategoria}");

                    return Ok(new { mensaje = "Categoría creada en SQL Server.", idCategoria = nueva.IdCategoria, nombre = nueva.Nombre });
                }
                else
                {
                    if (!string.IsNullOrWhiteSpace(dto.SubcategoriasLista))
                    {
                        await _context.Database.ExecuteSqlInterpolatedAsync(
                            $"UPDATE categorias SET subcategorias_lista = {dto.SubcategoriasLista.Trim()} WHERE id_categoria = {existente.IdCategoria}");
                    }
                    return Ok(new { mensaje = "Categoría actualizada en SQL Server.", idCategoria = existente.IdCategoria, nombre = existente.Nombre });
                }
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al crear categoría: " + ex.Message });
            }
        }

        [HttpPost("categorias/editar")]
        [HttpPut("categorias/{idCategoriaRef?}")]
        public async Task<IActionResult> EditarCategoria([FromBody] EditarCategoriaDto dto, int? idCategoriaRef = null)
        {
            try
            {
                int idCat = dto.IdCategoria > 0 ? dto.IdCategoria : (idCategoriaRef ?? 0);
                if (idCat <= 0 || string.IsNullOrWhiteSpace(dto.Nombre))
                    return BadRequest(new { mensaje = "Id y nombre de categoría son obligatorios." });

                var nombreLimpio = dto.Nombre.Trim();
                var descLimpia = dto.Descripcion?.Trim() ?? "";
                var subsLimpias = dto.SubcategoriasLista?.Trim() ?? "";

                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE categorias SET nombre = {nombreLimpio}, descripcion = {descLimpia}, subcategorias_lista = {subsLimpias} WHERE id_categoria = {idCat}");

                return Ok(new { mensaje = $"Categoría '{nombreLimpio}' actualizada en SQL Server.", idCategoria = idCat });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al editar categoría: " + ex.Message });
            }
        }

        [HttpPost("categorias/estado")]
        [HttpPatch("categorias/{idCategoriaRef?}/estado")]
        public async Task<IActionResult> CambiarEstadoCategoria([FromBody] CambiarEstadoDto dto, int? idCategoriaRef = null)
        {
            try
            {
                int idCat = dto.Id > 0 ? dto.Id : (idCategoriaRef ?? 0);
                if (idCat <= 0)
                    return BadRequest(new { mensaje = "Id de categoría no válido." });

                int bitActivo = dto.Activo ? 1 : 0;
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE categorias SET activo = {bitActivo} WHERE id_categoria = {idCat}");

                return Ok(new
                {
                    mensaje = dto.Activo
                        ? "Categoría habilitada y visible en la tienda."
                        : "Categoría deshabilitada y oculta del Mega Menú.",
                    idCategoria = idCat,
                    activo = dto.Activo
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al cambiar estado de categoría: " + ex.Message });
            }
        }

        [HttpPost("subcategorias/editar")]
        [HttpPut("subcategorias/editar")]
        public async Task<IActionResult> EditarSubcategoria([FromBody] EditarSubcategoriaDto dto)
        {
            try
            {
                if (dto.IdCategoriaOrigen <= 0 || string.IsNullOrWhiteSpace(dto.NombreOriginal) || string.IsNullOrWhiteSpace(dto.NuevoNombre))
                    return BadRequest(new { mensaje = "Datos de subcategoría incompletos." });

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                string rawOrigen = "";
                using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = "SELECT ISNULL(subcategorias_lista, '') FROM categorias WHERE id_categoria = @idOrig";
                    var p = cmd.CreateParameter();
                    p.ParameterName = "@idOrig";
                    p.Value = dto.IdCategoriaOrigen;
                    cmd.Parameters.Add(p);
                    var res = await cmd.ExecuteScalarAsync();
                    rawOrigen = res?.ToString() ?? "";
                }

                var listaOrigen = rawOrigen
                    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .ToList();

                int idDestino = dto.IdCategoriaDestino > 0 ? dto.IdCategoriaDestino : dto.IdCategoriaOrigen;
                var origLimpio = dto.NombreOriginal.Trim();
                var nuevoLimpio = dto.NuevoNombre.Trim();

                if (idDestino == dto.IdCategoriaOrigen)
                {
                    bool reemplazo = false;
                    for (int i = 0; i < listaOrigen.Count; i++)
                    {
                        if (string.Equals(listaOrigen[i], origLimpio, StringComparison.OrdinalIgnoreCase))
                        {
                            listaOrigen[i] = nuevoLimpio;
                            reemplazo = true;
                        }
                    }
                    if (!reemplazo)
                        listaOrigen.Add(nuevoLimpio);

                    var nuevaCadena = string.Join(",", listaOrigen.Distinct(StringComparer.OrdinalIgnoreCase));
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE categorias SET subcategorias_lista = {nuevaCadena} WHERE id_categoria = {dto.IdCategoriaOrigen}");
                }
                else
                {
                    listaOrigen.RemoveAll(s => string.Equals(s, origLimpio, StringComparison.OrdinalIgnoreCase));
                    var cadenaOrigen = string.Join(",", listaOrigen);
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE categorias SET subcategorias_lista = {cadenaOrigen} WHERE id_categoria = {dto.IdCategoriaOrigen}");

                    string rawDestino = "";
                    using (var cmd2 = conn.CreateCommand())
                    {
                        cmd2.CommandText = "SELECT ISNULL(subcategorias_lista, '') FROM categorias WHERE id_categoria = @idDest";
                        var p2 = cmd2.CreateParameter();
                        p2.ParameterName = "@idDest";
                        p2.Value = idDestino;
                        cmd2.Parameters.Add(p2);
                        var res2 = await cmd2.ExecuteScalarAsync();
                        rawDestino = res2?.ToString() ?? "";
                    }

                    var listaDestino = rawDestino
                        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                        .ToList();
                    if (!listaDestino.Any(s => string.Equals(s, nuevoLimpio, StringComparison.OrdinalIgnoreCase)))
                        listaDestino.Add(nuevoLimpio);

                    var cadenaDestino = string.Join(",", listaDestino);
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE categorias SET subcategorias_lista = {cadenaDestino} WHERE id_categoria = {idDestino}");
                }

                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE productos SET id_categoria = {idDestino}, subcategoria = {nuevoLimpio} WHERE id_categoria = {dto.IdCategoriaOrigen} AND LOWER(subcategoria) = LOWER({origLimpio})");

                return Ok(new { mensaje = $"Subcategoría actualizada a '{nuevoLimpio}' en SQL Server." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al editar subcategoría: " + ex.Message });
            }
        }

        [HttpPost("subcategorias/estado")]
        [HttpPatch("subcategorias/estado")]
        public async Task<IActionResult> CambiarEstadoSubcategoria([FromBody] EstadoSubcategoriaDto dto)
        {
            try
            {
                if (dto.IdCategoria <= 0 || string.IsNullOrWhiteSpace(dto.Subcategoria))
                    return BadRequest(new { mensaje = "Datos de subcategoría inválidos." });

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                string rawInactivas = "";
                using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = "SELECT ISNULL(subcategorias_inactivas, '') FROM categorias WHERE id_categoria = @idCat";
                    var p = cmd.CreateParameter();
                    p.ParameterName = "@idCat";
                    p.Value = dto.IdCategoria;
                    cmd.Parameters.Add(p);
                    var res = await cmd.ExecuteScalarAsync();
                    rawInactivas = res?.ToString() ?? "";
                }

                var inactivas = rawInactivas
                    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                    .ToList();

                var subLimpia = dto.Subcategoria.Trim();
                if (dto.Activo)
                {
                    inactivas.RemoveAll(s => string.Equals(s, subLimpia, StringComparison.OrdinalIgnoreCase));
                }
                else
                {
                    if (!inactivas.Any(s => string.Equals(s, subLimpia, StringComparison.OrdinalIgnoreCase)))
                        inactivas.Add(subLimpia);
                }

                var nuevaCadena = string.Join(",", inactivas);
                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE categorias SET subcategorias_inactivas = {nuevaCadena} WHERE id_categoria = {dto.IdCategoria}");

                return Ok(new
                {
                    mensaje = dto.Activo
                        ? $"Subcategoría '{subLimpia}' habilitada en el Mega Menú."
                        : $"Subcategoría '{subLimpia}' deshabilitada y oculta del Mega Menú.",
                    activo = dto.Activo
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al cambiar estado de subcategoría: " + ex.Message });
            }
        }

        [HttpPost("productos")]
        [RequestSizeLimit(50_000_000)]
        public async Task<IActionResult> CrearProducto([FromBody] CrearProductoDto dto)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(dto.Sku) || string.IsNullOrWhiteSpace(dto.Nombre))
                    return BadRequest(new { mensaje = "El código SKU y el nombre son obligatorios." });

                var skuLimpio = dto.Sku.Trim().ToUpper();
                var existeSku = await _context.Productos.AnyAsync(p => p.Sku == skuLimpio);
                if (existeSku)
                    return BadRequest(new { mensaje = $"El código SKU '{skuLimpio}' ya existe en SQL Server." });

                int idCatFinal = dto.IdCategoria > 0 ? dto.IdCategoria : 1;

                if (skuLimpio.StartsWith("KIT-") || string.Equals(dto.Subcategoria, "Kits promocionales", StringComparison.OrdinalIgnoreCase))
                {
                    var catPromo = await _context.Categorias.FirstOrDefaultAsync(c => c.Nombre.ToLower() == "promociones");
                    if (catPromo == null)
                    {
                        catPromo = new Categoria { Nombre = "Promociones", Descripcion = "Kits y paquetes promocionales" };
                        _context.Categorias.Add(catPromo);
                        await _context.SaveChangesAsync();
                    }
                    idCatFinal = catPromo.IdCategoria;
                }

                var nuevoProducto = new Producto
                {
                    IdCategoria = idCatFinal,
                    Sku = skuLimpio,
                    Nombre = dto.Nombre.Trim(),
                    Descripcion = dto.Descripcion ?? "",
                    Precio = dto.Precio,
                    ImagenUrl = null,
                    Estado = "activo"
                };

                _context.Productos.Add(nuevoProducto);
                await _context.SaveChangesAsync();

                var subcatFinal = string.IsNullOrWhiteSpace(dto.Subcategoria)
                    ? (skuLimpio.StartsWith("KIT-") ? "Kits promocionales" : "General")
                    : dto.Subcategoria.Trim();

                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE productos SET imagen_url = {dto.ImagenUrl}, subcategoria = {subcatFinal}, activo = 1 WHERE id_producto = {nuevoProducto.IdProducto}");

                var nuevoInventario = new Inventario
                {
                    IdProducto = nuevoProducto.IdProducto,
                    Stock = dto.StockInicial > 0 ? dto.StockInicial : (skuLimpio.StartsWith("KIT-") ? 10 : 0)
                };

                _context.Inventarios.Add(nuevoInventario);
                await _context.SaveChangesAsync();

                return Ok(new
                {
                    mensaje = "Producto guardado en SQL Server.",
                    idProducto = nuevoProducto.IdProducto,
                    sku = nuevoProducto.Sku
                });
            }
            catch (Exception ex)
            {
                var detalle = ex.InnerException != null ? ex.InnerException.Message : ex.Message;
                return StatusCode(500, new { mensaje = "Error al guardar en SQL Server: " + detalle });
            }
        }

        [HttpPost("productos/editar")]
        [HttpPut("productos/{idProductoRef?}")]
        [RequestSizeLimit(50_000_000)]
        public async Task<IActionResult> EditarProducto([FromBody] EditarProductoDto dto, int? idProductoRef = null)
        {
            try
            {
                int idProd = dto.IdProducto > 0 ? dto.IdProducto : (idProductoRef ?? 0);
                if (idProd <= 0 || string.IsNullOrWhiteSpace(dto.Nombre) || string.IsNullOrWhiteSpace(dto.Sku))
                    return BadRequest(new { mensaje = "Id, SKU y Nombre del producto son obligatorios." });

                var skuLimpio = dto.Sku.Trim().ToUpper();
                var nombreLimpio = dto.Nombre.Trim();
                var descLimpia = dto.Descripcion?.Trim() ?? "";
                var subLimpia = string.IsNullOrWhiteSpace(dto.Subcategoria) ? "General" : dto.Subcategoria.Trim();
                int idCat = dto.IdCategoria > 0 ? dto.IdCategoria : 1;

                if (!string.IsNullOrWhiteSpace(dto.ImagenUrl))
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE productos SET id_categoria = {idCat}, sku = {skuLimpio}, nombre = {nombreLimpio}, descripcion = {descLimpia}, precio = {dto.Precio}, subcategoria = {subLimpia}, imagen_url = {dto.ImagenUrl} WHERE id_producto = {idProd}");
                }
                else
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE productos SET id_categoria = {idCat}, sku = {skuLimpio}, nombre = {nombreLimpio}, descripcion = {descLimpia}, precio = {dto.Precio}, subcategoria = {subLimpia} WHERE id_producto = {idProd}");
                }

                if (dto.StockInicial >= 0)
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE inventarios SET stock = {dto.StockInicial} WHERE id_producto = {idProd}");
                }

                return Ok(new
                {
                    mensaje = $"Producto '{nombreLimpio}' actualizado correctamente en SQL Server.",
                    idProducto = idProd
                });
            }
            catch (Exception ex)
            {
                var detalle = ex.InnerException != null ? ex.InnerException.Message : ex.Message;
                return StatusCode(500, new { mensaje = "Error al actualizar producto: " + detalle });
            }
        }

        [HttpPost("productos/estado")]
        [HttpPatch("productos/{idProductoRef?}/estado")]
        public async Task<IActionResult> CambiarEstadoProducto([FromBody] CambiarEstadoDto dto, int? idProductoRef = null)
        {
            try
            {
                int idProd = dto.Id > 0 ? dto.Id : (idProductoRef ?? 0);
                if (idProd <= 0)
                    return BadRequest(new { mensaje = "Id de producto inválido." });

                int bitActivo = dto.Activo ? 1 : 0;
                string textoEstado = dto.Activo ? "activo" : "inactivo";

                await _context.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE productos SET activo = {bitActivo}, estado = {textoEstado} WHERE id_producto = {idProd}");

                return Ok(new
                {
                    mensaje = dto.Activo
                        ? "Producto habilitado y visible en la tienda pública."
                        : "Producto deshabilitado (oculto en la tienda pública).",
                    idProducto = idProd,
                    activo = dto.Activo
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al cambiar estado del producto: " + ex.Message });
            }
        }

        // PROCESAR ORDEN (VENTA O COTIZACIÓN PDF) INCLUYENDO TARJETAS DE REGALO Y NUMERACIÓN POR CLIENTE
        [HttpPost("procesar-orden")]
        public async Task<IActionResult> ProcesarOrdenConKits([FromBody] ProcesarOrdenAdminDto dto)
        {
            if (dto.IdUsuario <= 0)
                return BadRequest(new { mensaje = "Debes iniciar sesión con tu cuenta para registrar un pedido o cotización." });

            if (dto.Items == null || dto.Items.Count == 0)
                return BadRequest(new { mensaje = "El carrito está vacío." });

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                var usuario = await _context.Usuarios.FirstOrDefaultAsync(u => u.IdUsuario == dto.IdUsuario);
                if (usuario == null)
                    return BadRequest(new { mensaje = "La sesión del usuario no es válida. Por favor vuelve a iniciar sesión." });

                var conn = _context.Database.GetDbConnection();
                if (conn.State != ConnectionState.Open)
                    await conn.OpenAsync();

                using (var cmdCheckTemp = conn.CreateCommand())
                {
                    cmdCheckTemp.CommandText = "SELECT ISNULL(usa_password_temporal, 0) FROM usuarios WHERE id_usuario = @idU";
                    cmdCheckTemp.Transaction = _context.Database.CurrentTransaction?.GetDbTransaction();
                    var pU = cmdCheckTemp.CreateParameter();
                    pU.ParameterName = "@idU";
                    pU.Value = dto.IdUsuario;
                    cmdCheckTemp.Parameters.Add(pU);

                    var usaTempObj = await cmdCheckTemp.ExecuteScalarAsync();
                    if (usaTempObj != null && Convert.ToBoolean(usaTempObj))
                    {
                        return BadRequest(new
                        {
                            mensaje = "Tu cuenta utiliza una contraseña temporal. Debes establecer tu nueva contraseña antes de finalizar pedidos."
                        });
                    }
                }

                // 1. Verificar disponibilidad y descontar stock físico solo para productos/kits físicos en ventas
                if (string.Equals(dto.TipoTransaccion, "venta", StringComparison.OrdinalIgnoreCase))
                {
                    foreach (var item in dto.Items)
                    {
                        bool esDigital = item.IdProducto >= 9000 ||
                                         (!string.IsNullOrWhiteSpace(item.Sku) && item.Sku.StartsWith("GIFT-", StringComparison.OrdinalIgnoreCase));

                        if (!esDigital && item.IdProducto > 0)
                        {
                            var inv = await _context.Inventarios.FirstOrDefaultAsync(i => i.IdProducto == item.IdProducto);
                            var prod = await _context.Productos.FindAsync(item.IdProducto);
                            if (inv == null || inv.Stock < item.Cantidad)
                            {
                                return BadRequest(new
                                {
                                    mensaje = $"Stock insuficiente para '{prod?.Nombre ?? "el producto"}'. Disponible: {inv?.Stock ?? 0} uds."
                                });
                            }
                            inv.Stock -= item.Cantidad;
                        }

                        if (item.Componentes != null && item.Componentes.Count > 0)
                        {
                            foreach (var comp in item.Componentes)
                            {
                                var invComp = await _context.Inventarios.FirstOrDefaultAsync(i => i.IdProducto == comp.IdProducto);
                                var prodComp = await _context.Productos.FindAsync(comp.IdProducto);
                                int totalDescontar = comp.Cantidad * item.Cantidad;

                                if (invComp == null || invComp.Stock < totalDescontar)
                                {
                                    return BadRequest(new
                                    {
                                        mensaje = $"Stock insuficiente del componente '{prodComp?.Nombre ?? "utensilio"}' incluido en el kit."
                                    });
                                }
                                invComp.Stock -= totalDescontar;
                            }
                        }
                    }
                    await _context.SaveChangesAsync();
                }

                // 2. Registrar Dirección y Pedido del Usuario
                var direccion = new Direccion
                {
                    IdUsuario = usuario.IdUsuario,
                    TipoDireccion = "envio",
                    NombreEmpresa = string.IsNullOrWhiteSpace(dto.Empresa) ? usuario.Nombre : dto.Empresa.Trim(),
                    CedulaRuc = dto.Ruc ?? "",
                    DireccionLinea = string.IsNullOrWhiteSpace(dto.Calle) ? "Managua" : dto.Calle.Trim(),
                    Referencias = dto.Referencias ?? "",
                    CodigoPostal = "11001",
                    Municipio = string.IsNullOrWhiteSpace(dto.Municipio) ? "Managua" : dto.Municipio.Trim(),
                    Departamento = string.IsNullOrWhiteSpace(dto.Departamento) ? "Managua" : dto.Departamento.Trim(),
                    Telefono = "+505 8888-1234"
                };
                _context.Direcciones.Add(direccion);
                await _context.SaveChangesAsync();

                var nuevoPedido = new Pedido
                {
                    IdUsuario = usuario.IdUsuario,
                    IdDireccion = direccion.IdDireccion,
                    MontoSubtotal = dto.Subtotal,
                    CostoEnvio = dto.Envio,
                    MontoIva = dto.Iva,
                    MontoTotal = dto.Total,
                    MetodoPago = dto.TipoTransaccion == "venta" ? "tarjeta_credito" : "cotizacion_pdf",
                    TipoTransaccion = dto.TipoTransaccion,
                    Estado = dto.TipoTransaccion == "venta" ? "pagado" : "cotizacion",
                    NotasPedido = $"{dto.Empresa} - {dto.Calle}",
                    FechaPedido = DateTime.Now
                };
                _context.Pedidos.Add(nuevoPedido);
                await _context.SaveChangesAsync();

                // 3. Guardar TODOS los ítems en detalle_pedidos (incluyendo Tarjetas de Regalo para que aparezcan en el PDF)
                foreach (var item in dto.Items)
                {
                    int idProductoReal = item.IdProducto;

                    // Si es una Tarjeta de Regalo (ID >= 9000 o SKU GIFT-...), aseguramos su registro en productos (oculto del catálogo físico)
                    if (idProductoReal >= 9000 || (!string.IsNullOrWhiteSpace(item.Sku) && item.Sku.StartsWith("GIFT-", StringComparison.OrdinalIgnoreCase)))
                    {
                        var skuGift = !string.IsNullOrWhiteSpace(item.Sku)
                            ? item.Sku.Trim().ToUpper()
                            : $"GIFT-{Convert.ToInt32(item.PrecioUnitario)}";

                        var nombreGift = !string.IsNullOrWhiteSpace(item.Nombre)
                            ? item.Nombre.Trim()
                            : $"Tarjeta de Regalo por C$ {item.PrecioUnitario:N2}";

                        var prodGift = await _context.Productos.FirstOrDefaultAsync(p => p.Sku == skuGift);
                        if (prodGift == null)
                        {
                            var catPrime = await _context.Categorias.FirstOrDefaultAsync();
                            prodGift = new Producto
                            {
                                IdCategoria = catPrime?.IdCategoria ?? 1,
                                Sku = skuGift,
                                Nombre = nombreGift,
                                Descripcion = "Cupón digital canjeable en tienda",
                                Precio = item.PrecioUnitario,
                                Estado = "inactivo"
                            };
                            _context.Productos.Add(prodGift);
                            await _context.SaveChangesAsync();

                            await _context.Database.ExecuteSqlInterpolatedAsync(
                                $"UPDATE productos SET activo = 0, subcategoria = 'Tarjeta de regalo' WHERE id_producto = {prodGift.IdProducto}");
                        }
                        idProductoReal = prodGift.IdProducto;
                    }

                    if (idProductoReal > 0)
                    {
                        _context.Set<DetallePedido>().Add(new DetallePedido
                        {
                            IdPedido = nuevoPedido.IdPedido,
                            IdProducto = idProductoReal,
                            Cantidad = item.Cantidad,
                            PrecioUnitario = item.PrecioUnitario
                        });
                    }
                }
                await _context.SaveChangesAsync();

                if (string.Equals(dto.TipoTransaccion, "venta", StringComparison.OrdinalIgnoreCase))
                {
                    await _context.Database.ExecuteSqlInterpolatedAsync(
                        $"UPDATE carritos_usuario SET items_json = '[]', fecha_actualizacion = GETDATE() WHERE id_usuario = {usuario.IdUsuario}");
                }

                // 4. Calcular el número correlativo individual de este cliente (empezando desde 1 para su cuenta)
                int numeroCorrelativoCliente = await _context.Pedidos.CountAsync(
                    p => p.IdUsuario == usuario.IdUsuario &&
                         p.TipoTransaccion == dto.TipoTransaccion &&
                         p.IdPedido <= nuevoPedido.IdPedido);

                await transaction.CommitAsync();

                return Ok(new
                {
                    mensaje = "Orden procesada correctamente en SQL Server.",
                    idPedido = nuevoPedido.IdPedido,
                    numeroCorrelativoCliente,
                    montoTotal = nuevoPedido.MontoTotal
                });
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                var detalle = ex.InnerException != null ? ex.InnerException.Message : ex.Message;
                return StatusCode(500, new { mensaje = "Error al procesar la orden: " + detalle });
            }
        }

        [HttpPut("inventario/{idProducto}")]
        public async Task<IActionResult> ActualizarStock(int idProducto, [FromBody] ActualizarStockDto dto)
        {
            try
            {
                var inventario = await _context.Inventarios.FirstOrDefaultAsync(i => i.IdProducto == idProducto);
                if (inventario == null)
                {
                    inventario = new Inventario { IdProducto = idProducto, Stock = Math.Max(0, dto.NuevoStock) };
                    _context.Inventarios.Add(inventario);
                }
                else
                {
                    inventario.Stock = Math.Max(0, dto.NuevoStock);
                }

                await _context.SaveChangesAsync();
                return Ok(new { mensaje = "Stock actualizado en SQL Server.", idProducto, nuevoStock = inventario.Stock });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { mensaje = "Error al actualizar stock: " + ex.Message });
            }
        }
    }

    public class CrearCategoriaDto
    {
        public string Nombre { get; set; } = string.Empty;
        public string? Descripcion { get; set; }
        public string? SubcategoriasLista { get; set; }
    }

    public class EditarCategoriaDto
    {
        public int IdCategoria { get; set; }
        public string Nombre { get; set; } = string.Empty;
        public string? Descripcion { get; set; }
        public string? SubcategoriasLista { get; set; }
    }

    public class EditarSubcategoriaDto
    {
        public int IdCategoriaOrigen { get; set; }
        public int IdCategoriaDestino { get; set; }
        public string NombreOriginal { get; set; } = string.Empty;
        public string NuevoNombre { get; set; } = string.Empty;
    }

    public class EstadoSubcategoriaDto
    {
        public int IdCategoria { get; set; }
        public string Subcategoria { get; set; } = string.Empty;
        public bool Activo { get; set; }
    }

    public class CambiarEstadoDto
    {
        public int Id { get; set; }
        public bool Activo { get; set; }
    }

    public class CrearProductoDto
    {
        public int IdCategoria { get; set; }
        public string? Subcategoria { get; set; }
        public string Sku { get; set; } = string.Empty;
        public string Nombre { get; set; } = string.Empty;
        public string? Descripcion { get; set; }
        public decimal Precio { get; set; }
        public int StockInicial { get; set; }
        public string? ImagenUrl { get; set; }
    }

    public class EditarProductoDto
    {
        public int IdProducto { get; set; }
        public int IdCategoria { get; set; }
        public string? Subcategoria { get; set; }
        public string Sku { get; set; } = string.Empty;
        public string Nombre { get; set; } = string.Empty;
        public string? Descripcion { get; set; }
        public decimal Precio { get; set; }
        public int StockInicial { get; set; }
        public string? ImagenUrl { get; set; }
    }

    public class ActualizarStockDto
    {
        public int NuevoStock { get; set; }
    }

    public class ProcesarOrdenAdminDto
    {
        public int IdUsuario { get; set; }
        public string TipoTransaccion { get; set; } = "venta";
        public string? Empresa { get; set; }
        public string? Ruc { get; set; }
        public string? Calle { get; set; }
        public string? Referencias { get; set; }
        public string? Municipio { get; set; }
        public string? Departamento { get; set; }
        public decimal Subtotal { get; set; }
        public decimal Envio { get; set; }
        public decimal Iva { get; set; }
        public decimal Total { get; set; }
        public List<ItemOrdenAdminDto> Items { get; set; } = new();
    }

    public class ItemOrdenAdminDto
    {
        public int IdProducto { get; set; }
        public string? Sku { get; set; }
        public string? Nombre { get; set; }
        public int Cantidad { get; set; }
        public decimal PrecioUnitario { get; set; }
        public List<ComponenteKitDto>? Componentes { get; set; }
    }

    public class ComponenteKitDto
    {
        public int IdProducto { get; set; }
        public int Cantidad { get; set; }
    }
}