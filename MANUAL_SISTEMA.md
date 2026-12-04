# FacturaScripts ERP · Manual Integral y Guía Paso a Paso

**Versión:** 2026.72 · Edición Servicios, Facturación y Mantenimiento

---

## 1. ¿Para qué sirve este sistema?

**FacturaScripts ERP** es una plataforma integral de gestión empresarial diseñada para estudios, agencias y empresas de servicios digitales. Centraliza en una única base de datos SQLite local (`MyFiles/facturascripts.sqlite`):

- La **puesta en marcha fiscal** y control de acceso seguro (`Bearer` + `scrypt` + `IPFilter`).
- El **Panel de control ejecutivo** con KPIs financieros, avisos de renovación de dominios/hosting y control mensual de horas.
- El **Expediente completo por cliente**, reuniendo facturas, albaranes, proveedores asociados, dominios, incidencias y recibos.
- El **Ciclo de Ventas y Compras** (`Presupuesto → Pedido → Albarán → Factura → Rectificativa`) con plantilla corporativa y PDF A4.
- El **Control de Dominios y Hosting**, márgenes, renovaciones y facturación en un clic.
- El **Registro de Incidencias, Horas de Mantenimiento e Informe Mensual**, con control automático de bolsas de horas, generación de informe cronológico para enviar al cliente (PDF o texto) y facturación directa de horas adicionales.
- La **Contabilidad automática (PGC)** por partida doble, catálogos fiscales, trabajos Cron, API REST v3 y copias de seguridad `.json`.

---

## 2. Arquitectura técnica verificada

- **Frontend:** React + TypeScript + Tailwind CSS (SPA servida en puerto `3000`).
- **Backend:** Node.js + Express (`server.ts`) con middleware `requireAuth` en todas las rutas del ERP y consultas SQL parametrizadas.
- **Persistencia:** SQLite nativo (`node:sqlite`) con transacciones ACID (`BEGIN` / `COMMIT` / `ROLLBACK`).
- **Motor fiscal:** `src/utils/facturascriptsMath.ts` (`classic` y `price-adjusted`, validación CIF/DNI/NIE, IVA, Recargo, IRPF, REBU, AIB/ISP).
- **Control de mantenimiento:** `src/utils/maintenanceHours.ts` + `src/utils/maintenanceReportPdf.ts`.

---

## 3. Guía paso a paso por módulos

### 01. Instalación Inicial, Asistente Fiscal y Acceso
**¿Para qué sirve?** Prepara la base de datos SQLite, registra los datos fiscales de tu empresa, crea el usuario administrador y define el método de cálculo de impuestos.

1. **Comprobar entorno:** Verifica en el instalador que Node.js, SQLite nativo y `MyFiles/` están listos.
2. **Completar datos iniciales:** Introduce Razón Social, CIF/NIF válido, País (`ESP`), Régimen IVA, usuario administrador y contraseña (mínimo 6 caracteres). Marca *Cargar catálogo de ejemplo* si quieres datos de prueba listos para usar.
3. **Confirmar en el Asistente (Wizard):** Revisa dirección y ciudad y pulsa **Guardar y abrir Panel de Control**.

- *Rutas API:* `GET /api/bootstrap`, `POST /api/install`, `POST /api/login`, `POST /api/wizard`, `GET /api/me`.
- *Tablas SQLite:* `fs_meta`, `empresas`, `users`, `ip_filter`, `minilog`.

---

### 02. Panel de Control Ejecutivo
**¿Para qué sirve?** Resume en tiempo real la facturación, gastos, cobros pendientes, margen bruto, alertas de dominios próximos a vencer y clientes que han superado su bolsa mensual de horas.

1. **Revisar KPIs superiores:** Ventas facturadas, Compras facturadas, Cobros pendientes y Margen bruto acumulado.
2. **Atender alertas laterales:** Revisa los últimos documentos, la comparativa visual de volumen, stock bajo, renovaciones a 30 días y excesos de mantenimiento.

- *Rutas API:* `GET /api/dashboard`.

---

### 03. Clientes y Expediente 360°
**¿Para qué sirve?** Centraliza toda la actividad de cada cliente en una sola vista.

1. **Buscar o dar de alta:** Selecciona un cliente en el listado o crea uno nuevo con validación oficial CIF/DNI/NIE.
2. **Operar desde su ficha:** Crea documentos de venta, imputa facturas de proveedor asociadas al proyecto o revisa su consumo de horas.
3. **Explorar pestañas:** *Todo del cliente*, *Facturas*, *Albaranes y Pedidos*, *Proveedores y Compras*, *Dominios y Hosting*, *Incidencias y horas* y *Recibos*.

- *Rutas API:* `GET /api/clients-workspace`, `POST /api/customers`, `GET /api/customers/:codcliente/workspace`.

---

### 04. Ventas: Presupuestos, Pedidos, Albaranes y Facturas
**¿Para qué sirve?** Gestiona todo el ciclo de venta desde la oferta inicial hasta el cobro y su apunte contable.

1. **Crear documento:** Elige cliente, tipo (`Presupuesto`, `Pedido`, `Albaran` o `Factura`), serie y forma de pago.
2. **Añadir líneas:** Selecciona productos del catálogo o escribe servicios libres con sus descuentos e impuestos.
3. **Convertir, descargar PDF o cobrar:** Convierte presupuestos/albaranes en factura con un clic, abre la plantilla oficial en PDF o marca recibos como cobrados. Las facturas en Serie A admiten rectificativa (Serie R).

- *Rutas API:* `GET /api/documents?modulo=sales`, `POST /api/documents`, `POST /api/documents/:id/stitch`, `POST /api/documents/:id/rectify`, `POST /api/receipts/:id/toggle-pay`.

---

### 05. Compras y Proveedores
**¿Para qué sirve?** Registra facturas de proveedores, soporta fiscalidad especial (intracomunitaria/ISP) e imputa gastos a clientes concretos.

1. **Elegir o crear proveedor:** Selecciona un proveedor o créalo validando su NIF/CIF.
2. **Registrar gasto y cliente vinculado (opcional):** Introduce base e impuestos y asócialo a un cliente si corresponde a un proyecto.
3. **Gestionar pago:** Controla el vencimiento del recibo de proveedor desde Recibos.

- *Rutas API:* `GET /api/documents?modulo=purchase`, `POST /api/suppliers`, `POST /api/documents`, `POST /api/documents/:id/link-client`.

---

### 06. Dominios, Hosting y Presupuestador
**¿Para qué sirve?** Controla vencimientos de dominios y servidores, márgenes comerciales y facturación de renovaciones.

1. **Vigilar renovaciones y gráficas D3:** Detecta servicios vencidos o a menos de 30 días de caducar.
2. **Editar márgenes en línea:** Ajusta el margen en € o % para recalcular el precio al cliente automáticamente.
3. **Renovar y facturar:** Avanza la fecha de renovación o emite la factura de venta/compra en un clic.

- *Rutas API:* `GET /api/domains-hosting`, `POST /api/domains-hosting`, `POST /api/domains-hosting/:id/renew`, `POST /api/domains-hosting/:id/invoice`, `DELETE /api/domains-hosting/:id`.

---

### 07. Incidencias, Horas de Mantenimiento e Informe Mensual
**¿Para qué sirve?** Lleva el registro diario de incidencias atendidas por cliente, controla si a final de mes ha superado su bolsa de horas contratadas, genera un informe cronológico listo para enviarle y factura los excesos automáticamente.

1. **Configurar la bolsa de cada cliente:** Define sus horas incluidas al mes, tarifa de hora extra (€/h) y cuota fija mensual.
2. **Registrar cada incidencia:** Anota cliente, fecha, canal, categoría, tiempo (en Horas/Minutos, decimal o atajos rápidos `15m`–`2h`), resumen y detalle técnico. Decide si *computa en bolsa* (vs. cortesía) y si es *visible en el informe* (vs. nota interna).
3. **Generar y enviar el Informe Mensual:** En la pestaña *Informe mensual para cliente*, revisa el balance del mes y el log cronológico, descarga el **PDF multipágina A4**, copia el **resumen para Email/WhatsApp** y marca el informe como **Enviado**.
4. **Facturar el cierre o exceso:** Pulsa **Facturar exceso** para generar automáticamente la factura `FAC...` con la línea `HORAS-EXTRA` (y opcionalmente la cuota fija mensual), su recibo y su asiento contable.

- *Rutas API:* `GET /api/maintenance/overview`, `PUT /api/maintenance/plans/:codcliente`, `POST /api/maintenance/incidents`, `DELETE /api/maintenance/incidents/:id`, `POST /api/maintenance/reports/mark-sent`, `POST /api/maintenance/reports/bill-excess`.
- *Tablas SQLite:* `clientes_mantenimiento`, `incidencias_mantenimiento`, `informes_mantenimiento`.

---

### 08. Contabilidad (PGC) y Catálogo de Productos
**¿Para qué sirve?** Automatiza la contabilidad por partida doble y mantiene los catálogos fiscales y de productos.

1. **Libro Diario:** Inspecciona cada asiento generado automáticamente al facturar o cobrar, con cuadre exacto Debe = Haber.
2. **Subcuentas PGC y Catálogos:** Consulta saldos de cuentas (430, 400, 700, 600, 477, 472, 572), impuestos, retenciones, series y formas de pago. El módulo de Almacén sigue accesible desde la tarjeta *Stock bajo* del Panel de control.

- *Rutas API:* `GET /api/accounting`, `GET /api/catalogs`, `GET /api/products`, `POST /api/products`.

---

### 09. Administración, Tareas Cron, API v3 y Backups
**¿Para qué sirve?** Centraliza el mantenimiento técnico, los datos bancarios de facturación, integraciones y copias de seguridad.

1. **Perfil bancario y empresa:** Configura Titular, Banco, IBAN, Web y Teléfono para que aparezcan en tus facturas e informes PDF.
2. **Cron y MiniLog:** Ejecuta manualmente los trabajos Cron (`WorkQueue`) y revisa el historial de auditoría.
3. **API v3 y Backup:** Crea API Keys para consultar `/api/v3/:recurso`, descarga una instantánea completa `.json` de la base de datos o abre el Dossier Técnico.

- *Rutas API:* `GET /api/admin/overview`, `POST /api/admin/invoice-profile`, `POST /api/admin/users`, `POST /api/admin/apikeys`, `POST /api/cron/run`, `GET /api/admin/backup`, `GET /api/v3/:resource`.
