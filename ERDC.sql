IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = N'ERDC')
BEGIN
    CREATE DATABASE ERDC;
END
GO

USE ERDC;
GO

-- Limpieza previa opcional en orden de dependencias
IF OBJECT_ID('dbo.detalle_pedidos', 'U') IS NOT NULL DROP TABLE dbo.detalle_pedidos;
IF OBJECT_ID('dbo.pedidos', 'U') IS NOT NULL DROP TABLE dbo.pedidos;
IF OBJECT_ID('dbo.cupones', 'U') IS NOT NULL DROP TABLE dbo.cupones;
IF OBJECT_ID('dbo.inventarios', 'U') IS NOT NULL DROP TABLE dbo.inventarios;
IF OBJECT_ID('dbo.productos', 'U') IS NOT NULL DROP TABLE dbo.productos;
IF OBJECT_ID('dbo.categorias', 'U') IS NOT NULL DROP TABLE dbo.categorias;
IF OBJECT_ID('dbo.direcciones', 'U') IS NOT NULL DROP TABLE dbo.direcciones;
IF OBJECT_ID('dbo.usuarios', 'U') IS NOT NULL DROP TABLE dbo.usuarios;
GO

-- 1. TABLA: usuarios
CREATE TABLE usuarios 
(
    id_usuario INT IDENTITY(1,1) CONSTRAINT PK_usuarios PRIMARY KEY,
    nombre NVARCHAR(50) NOT NULL,
    apellidos NVARCHAR(50) NOT NULL,
    nombre_visible NVARCHAR(50) NOT NULL CONSTRAINT UQ_usuarios_visible UNIQUE,
    email NVARCHAR(150) NOT NULL CONSTRAINT UQ_usuarios_email UNIQUE,
    -- Ampliado de VARCHAR(20) a NVARCHAR(255) para soportar hashes reales (BCrypt / SHA-256)
    password_hash NVARCHAR(255) NOT NULL,
    rol NVARCHAR(20) NOT NULL CONSTRAINT DF_usuarios_rol DEFAULT 'cliente'
        CONSTRAINT CK_usuarios_rol CHECK (rol IN ('cliente', 'admin')),
    fecha_registro DATETIME NOT NULL CONSTRAINT DF_usuarios_fecha DEFAULT GETDATE()
);
GO

-- 2. TABLA: direcciones
CREATE TABLE direcciones 
(
    id_direccion INT IDENTITY(1,1) CONSTRAINT PK_direcciones PRIMARY KEY,
    id_usuario INT NOT NULL,
    tipo_direccion NVARCHAR(20) NOT NULL CONSTRAINT CK_tipo_dir CHECK (tipo_direccion IN ('facturacion', 'envio')),
    cedula_ruc NVARCHAR(30) NULL,
    nombre_empresa NVARCHAR(150) NULL,
    direccion_linea NVARCHAR(255) NOT NULL,
    referencias NVARCHAR(255) NULL,
    -- Nullable porque en los wireframes de Nicaragua no se exige código postal obligatorio
    codigo_postal NVARCHAR(20) NULL CONSTRAINT DF_direcciones_cp DEFAULT '11001',
    municipio NVARCHAR(100) NOT NULL CONSTRAINT DF_direcciones_municipio DEFAULT 'Managua',
    departamento NVARCHAR(100) NOT NULL CONSTRAINT DF_direcciones_depto DEFAULT 'Managua',
    telefono NVARCHAR(20) NOT NULL,
    -- Reemplazado TEXT (obsoleto en SQL Server) por NVARCHAR(MAX)
    observaciones NVARCHAR(MAX) NULL,
    CONSTRAINT FK_direcciones_usuarios FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario) ON DELETE CASCADE
);
GO

-- 3. TABLA: categorias
CREATE TABLE categorias
(
    id_categoria INT IDENTITY(1,1) CONSTRAINT PK_categorias PRIMARY KEY,
    nombre NVARCHAR(100) NOT NULL,
    descripcion NVARCHAR(MAX) NULL
);
GO

-- 4. TABLA: productos
CREATE TABLE productos
(
    id_producto INT IDENTITY(1,1) CONSTRAINT PK_productos PRIMARY KEY,
    id_categoria INT NOT NULL,
    sku NVARCHAR(50) NOT NULL CONSTRAINT UQ_productos_sku UNIQUE,
    nombre NVARCHAR(150) NOT NULL,
    descripcion NVARCHAR(MAX) NULL,
    precio DECIMAL(10,2) NOT NULL CONSTRAINT CK_productos_precio CHECK (precio >= 0),
    imagen_url NVARCHAR(255) NULL,
    estado NVARCHAR(20) NOT NULL CONSTRAINT DF_productos_estado DEFAULT 'activo'
        CONSTRAINT CK_productos_estado CHECK (estado IN ('activo', 'inactivo')),
    CONSTRAINT FK_productos_categorias FOREIGN KEY (id_categoria)
        REFERENCES categorias(id_categoria) ON DELETE NO ACTION
);
GO

-- 5. TABLA: inventarios
CREATE TABLE inventarios 
(
    id_inventario INT IDENTITY(1,1) CONSTRAINT PK_inventarios PRIMARY KEY,
    id_producto INT NOT NULL CONSTRAINT UQ_inventarios_producto UNIQUE,
    stock INT NOT NULL CONSTRAINT DF_inventarios_stock DEFAULT 0
        CONSTRAINT CK_inventarios_stock CHECK (stock >= 0),
    CONSTRAINT FK_inventarios_productos FOREIGN KEY (id_producto)
        REFERENCES productos(id_producto) ON DELETE CASCADE
);
GO

-- 6. TABLA: cupones
CREATE TABLE cupones
(
    id_cupon INT IDENTITY(1,1) CONSTRAINT PK_cupones PRIMARY KEY,
    codigo NVARCHAR(30) NOT NULL CONSTRAINT UQ_cupones_codigo UNIQUE,
    porcentaje_descuento DECIMAL(5,2) NOT NULL CONSTRAINT CK_cupones_porcentaje CHECK (porcentaje_descuento > 0 AND porcentaje_descuento <= 100),
    activo BIT NOT NULL CONSTRAINT DF_cupones_activo DEFAULT 1,
    fecha_expiracion DATETIME NULL
);
GO

-- 7. TABLA: pedidos
CREATE TABLE pedidos
(
    id_pedido INT IDENTITY(1,1) CONSTRAINT PK_pedidos PRIMARY KEY,
    id_usuario INT NOT NULL,
    id_direccion INT NOT NULL,
    id_cupon INT NULL,
    monto_subtotal DECIMAL(10,2) NOT NULL,
    monto_descuento DECIMAL(10,2) NOT NULL CONSTRAINT DF_pedidos_descuento DEFAULT 0.00,
    costo_envio DECIMAL(10,2) NOT NULL CONSTRAINT DF_pedidos_envios DEFAULT 150.00,
    monto_iva DECIMAL(10,2) NOT NULL,
    monto_total DECIMAL(10,2) NOT NULL,
    metodo_pago NVARCHAR(50) NOT NULL CONSTRAINT DF_pedidos_metodo_pago DEFAULT 'por_definir',
    -- 'venta' (CU05) o 'cotizacion' (CU06)
    tipo_transaccion NVARCHAR(30) NOT NULL CONSTRAINT CK_pedidos_tipo CHECK (tipo_transaccion IN ('venta', 'cotizacion')),
    estado NVARCHAR(50) NOT NULL CONSTRAINT DF_pedidos_estado DEFAULT 'pendiente',
    notas_pedido NVARCHAR(MAX) NULL,
    fecha_pedido DATETIME NOT NULL CONSTRAINT DF_pedidos_fecha DEFAULT GETDATE(),
    -- IMPORTANTE: ON DELETE NO ACTION en ambos para evitar el error 1785 de SQL Server (Multiple Cascade Paths)
    CONSTRAINT FK_pedidos_usuarios FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario) ON DELETE NO ACTION,
    CONSTRAINT FK_pedidos_direcciones FOREIGN KEY (id_direccion)
        REFERENCES direcciones(id_direccion) ON DELETE NO ACTION,
    CONSTRAINT FK_pedidos_cupones FOREIGN KEY (id_cupon)
        REFERENCES cupones(id_cupon) ON DELETE SET NULL
);
GO

-- 8. TABLA: detalle_pedidos
CREATE TABLE detalle_pedidos
(
    id_detalle INT IDENTITY(1,1) CONSTRAINT PK_detalle_pedidos PRIMARY Key,
    id_pedido INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL CONSTRAINT CK_detalle_cantidad CHECK (cantidad > 0),
    precio_unitario DECIMAL(10,2) NOT NULL CONSTRAINT CK_detalle_precio CHECK (precio_unitario >= 0),
    CONSTRAINT FK_detalle_pedidos_pedidos FOREIGN KEY (id_pedido)
        REFERENCES pedidos(id_pedido) ON DELETE CASCADE,
    CONSTRAINT FK_detalle_pedidos_productos FOREIGN KEY (id_producto)
        REFERENCES productos(id_producto) ON DELETE NO ACTION
);
GO

INSERT INTO usuarios (nombre, apellidos, nombre_visible, email, password_hash, rol) VALUES
(N'Ana', N'Martínez', N'ana.admin', N'admin@erdc.com.ni', N'$2a$11$K9H3x8Zz0yW1q2r3s4t5u6v7w8x9y0z1A2B3C4D5E6F7G8H9I0J1K', N'admin'),
(N'Carlos', N'Mendoza', N'bar.laestacion', N'compras@barlaestacion.com.ni', N'$2a$11$K9H3x8Zz0yW1q2r3s4t5u6v7w8x9y0z1A2B3C4D5E6F7G8H9I0J1K', N'cliente');

INSERT INTO direcciones (id_usuario, tipo_direccion, cedula_ruc, nombre_empresa, direccion_linea, referencias, codigo_postal, municipio, departamento, telefono, observaciones) VALUES
(2, N'envio', N'J0310000123456', N'Bar La Estación', N'Barrio Los Robles, calle principal, casa 24', N'De los semáforos de Plaza El Sol, 2c al norte y 1c al este. Portón negro, frente a la farmacia.', N'11001', N'Managua', N'Managua', N'+505 8888-1234', N'Entregar en horario de 9:00 AM a 5:00 PM');

INSERT INTO categorias (nombre, descripcion) VALUES
(N'Herramientas', N'Cocteleras, jiggers, coladores, cucharas de bar y maceradores profesionales.'),
(N'Cristalería', N'Copas coupe, vasos mezcladores Yarai, vasos rocks y cristalería Tiki.'),
(N'Desechables', N'Vasos kraft, cañas biodegradables y servilletas para barras y eventos.'),
(N'Bebidas', N'Siropes artesanales, pulpas de fruta, purés y bitters aromáticos.');

INSERT INTO productos (id_categoria, sku, nombre, descripcion, precio, imagen_url, estado) VALUES
(1, N'HR-SHK-028', N'Coctelera Boston', N'28 / 18 oz · 828 / 532 ml · Acero inoxidable · 2 piezas', 890.00, N'/images/productos/coctelera-boston.jpg', N'activo'),
(1, N'HR-JIG-002', N'Jigger japonés', N'1 / 2 oz · 30 / 60 ml · Acero inoxidable · Doble medida', 320.00, N'/images/productos/jigger-japones.jpg', N'activo'),
(2, N'CR-COP-008', N'Copa coupe', N'8.5 oz · 250 ml · Cristal transparente · Ø 9.5 cm', 245.00, N'/images/productos/copa-coupe.jpg', N'activo'),
(2, N'CR-MIX-020', N'Vaso mezclador Yarai', N'20 oz · 600 ml · Vidrio tallado · Ø 9 cm', 650.00, N'/images/productos/vaso-yarai.jpg', N'activo'),
(1, N'HR-CUC-030', N'Cuchara de bar', N'0.17 oz · 5 ml · 30 cm · Acero inoxidable · Mango trenzado', 180.00, N'/images/productos/cuchara-bar.jpg', N'activo'),
(2, N'CR-ROC-010', N'Vaso rocks', N'10 oz · 295 ml · Vidrio templado · Ø 8 cm', 165.00, N'/images/productos/vaso-rocks.jpg', N'activo'),
(3, N'DS-VAS-012', N'Vasos kraft · 50 uds.', N'12 oz · 355 ml · Papel kraft · Ø 9 cm', 210.00, N'/images/productos/vasos-kraft.jpg', N'activo'),
(4, N'BB-SIR-750', N'Sirope de granadina', N'25.4 oz · 750 ml · Botella de vidrio · Sin alcohol', 390.00, N'/images/productos/sirope-granadina.jpg', N'activo');

INSERT INTO inventarios (id_producto, stock) VALUES
(1, 24), -- Coctelera Boston
(2, 48), -- Jigger japonés
(3, 72), -- Copa coupe
(4, 18), -- Vaso mezclador Yarai
(5, 36), -- Cuchara de bar
(6, 96), -- Vaso rocks                                                                                                                                                                                                                                                                                                                                         
(7, 32), -- Vasos kraft
(8, 20); -- Sirope de granadina

-- Cupones promocionales de ejemplo (HU-ERDC-03)
INSERT INTO cupones (codigo, porcentaje_descuento, activo, fecha_expiracion) VALUES
(N'BARMAN10', 10.00, 1, '2026-12-31'),
(N'HOSTELERIA15', 15.00, 1, '2026-12-31');

-- Pedido / Cotización de ejemplo (Exactamente el carrito del Wireframe 2.2.2: 2 Jiggers + 1 Coctelera + 4 Copas = C$ 2,510.00 + C$ 150 envío + C$ 376.50 IVA = C$ 3,036.50)
INSERT INTO pedidos (id_usuario, id_direccion, id_cupon, monto_subtotal, monto_descuento, costo_envio, monto_iva, monto_total, metodo_pago, tipo_transaccion, estado, notas_pedido) VALUES
(2, 1, NULL, 2510.00, 0.00, 150.00, 376.50, 3036.50, N'cotizacion_pdf', N'cotizacion', N'emitida', N'Cotización para aprobación de gerencia de Bar La Estación');

INSERT INTO detalle_pedidos (id_pedido, id_producto, cantidad, precio_unitario) VALUES
(1, 2, 2, 320.00), -- 2x Jigger japonés = C$ 640.00
(1, 1, 1, 890.00), -- 1x Coctelera Boston = C$ 890.00
(1, 3, 4, 245.00); -- 4x Copa coupe = C$ 980.00
GO

ALTER TABLE productos ALTER COLUMN imagen_url NVARCHAR(MAX) NULL;

ALTER TABLE productos ALTER COLUMN imagen_url VARCHAR(MAX) NULL;
ALTER TABLE productos ALTER COLUMN descripcion VARCHAR(MAX) NULL;
GO

-- 1. Ampliar CHECK de roles para aceptar 'bodega' y 'ventas'
IF EXISTS (SELECT 1 FROM sys.check_constraints WHERE name = 'CK_usuarios_rol')
BEGIN
    ALTER TABLE dbo.usuarios DROP CONSTRAINT CK_usuarios_rol;
END

ALTER TABLE dbo.usuarios
ADD CONSTRAINT CK_usuarios_rol CHECK (rol IN ('cliente', 'admin', 'bodega', 'ventas'));
GO

-- 2. Asegurar columnas del formulario de contacto y bandeja admin
IF OBJECT_ID('dbo.mensajes_contacto', 'U') IS NOT NULL
BEGIN
    IF COL_LENGTH('dbo.mensajes_contacto', 'acepta_privacidad') IS NULL
        ALTER TABLE dbo.mensajes_contacto ADD acepta_privacidad BIT NOT NULL CONSTRAINT DF_mc_priv DEFAULT 1;

    IF COL_LENGTH('dbo.mensajes_contacto', 'enviado_smtp') IS NULL
        ALTER TABLE dbo.mensajes_contacto ADD enviado_smtp BIT NOT NULL CONSTRAINT DF_mc_smtp DEFAULT 0;

    IF COL_LENGTH('dbo.mensajes_contacto', 'estado') IS NULL
        ALTER TABLE dbo.mensajes_contacto ADD estado NVARCHAR(40) NOT NULL CONSTRAINT DF_mc_estado DEFAULT 'Nuevo / Pendiente';
END
GO

SELECT * FROM productos; SELECT * FROM inventarios; SELECT * FROM usuarios;