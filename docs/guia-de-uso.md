# Guía de uso de ContaOSS

Esta guía explica cómo trabajar con ContaOSS una vez abierto: desde dar de alta tu empresa hasta sacar los archivos para el SAT. Corresponde a la versión 1.2.0.

- ¿Todavía no lo tienes? Sigue el [manual para descargar y abrir ContaOSS](../README.md#manual-para-descargar-y-abrir-contaoss).
- Dentro del programa hay un resumen en **Ayuda**, el signo de interrogación de arriba a la derecha.
- Las imágenes muestran la empresa de ejemplo que trae el programa. Sus datos son ficticios.

## Contenido

1. [Qué hace y qué no hace](#1-qué-hace-y-qué-no-hace)
2. [Primeros pasos](#2-primeros-pasos)
3. [La pantalla](#3-la-pantalla)
4. [Ventas](#4-ventas)
5. [Compras y gastos](#5-compras-y-gastos)
6. [Buzón de CFDI](#6-buzón-de-cfdi)
7. [Bancos y conciliación](#7-bancos-y-conciliación)
8. [Contabilidad](#8-contabilidad)
9. [Inventario](#9-inventario)
10. [Impuestos, DIOT y contabilidad electrónica](#10-impuestos-diot-y-contabilidad-electrónica)
11. [Nómina](#11-nómina)
12. [Reportes](#12-reportes)
13. [Tus datos: respaldos, empresas y cambio de equipo](#13-tus-datos-respaldos-empresas-y-cambio-de-equipo)
14. [Atajos de teclado](#14-atajos-de-teclado)
15. [Rutina sugerida](#15-rutina-sugerida)
16. [Preguntas frecuentes](#16-preguntas-frecuentes)

## 1. Qué hace y qué no hace

ContaOSS lleva la contabilidad de un negocio en México con partida doble. Cada factura, cobro, gasto, pago y nómina que guardas genera su póliza, y de ahí salen los reportes, los impuestos y los archivos del SAT. Todo se guarda en tu equipo y no se envía a ningún servidor.

Antes de usarlo con tu contabilidad real, ten presentes tres límites:

- **El timbrado es de prueba.** Lo que «timbras» aquí no tiene validez fiscal. Para emitir un CFDI válido hay que timbrarlo con un PAC o capturarlo en el portal del SAT. Consulta [Emitir un CFDI válido](#emitir-un-cfdi-válido).
- **No se conecta al SAT.** Tú descargas los XML del portal y los cargas aquí. Tú subes la DIOT y la contabilidad electrónica.
- **Los cálculos son de apoyo.** Revísalos con tu contador y con la fuente oficial antes de declarar.

## 2. Primeros pasos

### Conoce el programa con el ejemplo

En la pantalla de bienvenida, haz clic en **Ver un ejemplo**. Se abre «Taller Brisa Norte SA de CV», una empresa ficticia con facturas, gastos, bancos y nómina ya capturados. Puedes cambiar y borrar lo que quieras sin riesgo.

Cuando ya no la necesites, quítala en **Ajustes**, **Respaldo y datos**, **Quitar empresa**.

### Da de alta tu empresa

1. Haz clic en **Entrar**. La primera vez aparece la ventana **Tu empresa**. Si ya tienes abierta otra empresa, como la de ejemplo, haz clic en su nombre, arriba a la izquierda, y elige **Agregar empresa**.
2. Escribe los datos como aparecen en tu constancia de situación fiscal: **Nombre o razón social**, **RFC**, **Código postal fiscal** y **Régimen fiscal**.
3. En **Nombre de tu cuenta de banco** escribe cómo quieres llamar a tu cuenta principal, por ejemplo «BBVA 1234».
4. Haz clic en **Crear empresa**.

Después entra a **Ajustes**, **Empresa**, y completa domicilio, correo y teléfono. Las personas físicas agregan su CURP. Si vas a hacer nómina, agrega el registro patronal.

### Ponla al día

1. **Saldos iniciales.** Haz una póliza de Diario con el saldo de cada cuenta a la fecha en que empiezas. Puedes capturarla o importarla de Excel. Consulta [Pólizas](#pólizas).
2. **Facturas.** Descarga del portal del SAT los XML que emitiste y recibiste y cárgalos en el [Buzón de CFDI](#6-buzón-de-cfdi).
3. **Bancos.** Importa el estado de cuenta y relaciona cada movimiento. Consulta [Bancos y conciliación](#7-bancos-y-conciliación).
4. **Revisión.** Abre **Auditoría** y los reportes para comprobar que todo quedó bien.

Revisa también tres lugares antes de confiar en los números:

- **Ajustes**, **Preferencias**: serie de tus facturas, días de crédito y banco principal.
- **Impuestos**, **Datos para el cálculo**: coeficiente de utilidad, pérdidas e IVA a favor de años anteriores.
- **Nómina**, **Valores del año**: UMA, salario mínimo, subsidio y prima de riesgo.

## 3. La pantalla

![Pantalla de inicio de ContaOSS](capturas/inicio.png)

### Dónde está cada cosa

- **Barra de la izquierda:** el botón **Crear** y los accesos a **Inicio**, **Bancos**, **Ventas**, **Compras**, **SAT**, **Reportes** y **Ajustes**. **Menú** abre o cierra el panel de secciones.
- **Panel de secciones:** todas las pantallas, agrupadas.

  | Grupo | Pantallas |
  |---|---|
  | Contabilidad | Bancos, Conciliación, Reglas, Catálogo de cuentas, Pólizas, Recurrentes, Auditoría |
  | Compras | Todas las compras, Facturas por pagar, Gastos por comprobar, Proveedores |
  | Ventas | Todas las ventas, Facturas, Cotizaciones, Clientes, Productos e inventario |
  | SAT e impuestos | Buzón de CFDI, Impuestos, DIOT, Contabilidad electrónica |
  | Nómina | Nómina, Empleados |
  | Reportes | Todos los reportes y los que marques como favoritos |

- **Arriba:**
  - El nombre de la empresa. Haz clic en él para cambiar de empresa o agregar otra.
  - El buscador. Encuentra pantallas, reportes, clientes, proveedores, cuentas y documentos por folio, nombre, importe o folio fiscal. Se abre con la tecla `/`.
  - El aviso **Guardado**. Cambia a **Guardando** mientras escribe en el disco. Si dice **Sin guardar**, el equipo no dejó guardar el último cambio: el programa lo vuelve a intentar solo, pero descarga un respaldo por si acaso.
  - Los botones de **Ayuda** y **Atajos de teclado**.
  - El círculo con la inicial de la empresa. Ahí están el tema claro u oscuro, **Ajustes**, **Ayuda** y **Salir**.

### Inicio

- **Crear:** accesos rápidos a lo más usado.
- **Pendientes:** lo que necesita tu atención, como facturas vencidas, movimientos del banco por revisar, CFDI por contabilizar, facturas sin timbrar, impuestos del mes anterior, puntos por corregir y respaldos atrasados. Haz clic en un pendiente para ir a resolverlo.
- **Tu negocio de un vistazo:** resultado, gastos por cuenta, facturas por cobrar, saldos de bancos y cajas, e ingresos y gastos de los últimos 12 meses. Haz clic en una barra de la gráfica para ver el estado de resultados de ese mes.

El ojo junto al saludo oculta los importes, por si alguien más está viendo tu pantalla.

### El botón Crear

| Grupo | Qué puedes crear |
|---|---|
| Ventas | Factura, Cobro, Cotización, Nota de crédito, Cliente, Producto o servicio |
| Compras | Gasto pagado, Factura de proveedor, Pago a proveedor, Orden de compra, Nota de crédito de proveedor, Proveedor |
| Contabilidad | Póliza, Traspaso entre cuentas, Anticipo o reembolso, Ajuste de inventario, Nómina, Cuenta contable |
| Importar | XML o ZIP del SAT, Estado de cuenta, Pólizas desde Excel, Clientes o proveedores |

### Cómo se trabaja con un documento

Facturas, cobros, gastos, pagos y pólizas se capturan de la misma forma:

- Llena los datos y haz clic en **Guardar y cerrar**, o presiona `Ctrl` + `Enter`. La flecha de al lado ofrece **Guardar y crear otro**.
- Si falta algo, arriba aparece la lista de lo que hay que corregir.
- Al guardar se hace la póliza. No tienes que capturarla aparte.
- Para cambiar un documento, ábrelo desde cualquier lista, corrígelo y guárdalo. La póliza se actualiza.
- En un documento ya guardado, el botón **Más** reúne lo que se puede hacer con él:

  | Acción | Para qué sirve |
  |---|---|
  | Registrar cobro o Registrar pago | Abre el cobro o el pago con el saldo de esa factura. |
  | Hacer nota de crédito | Abre una nota de crédito con los conceptos de la factura. |
  | Timbrar de prueba | Le pone un folio fiscal de práctica. |
  | Descargar XML | Baja el XML del CFDI. |
  | Imprimir o guardar PDF | Abre la ventana de impresión de Windows. Para un PDF, elige «Guardar como PDF» o «Microsoft Print to PDF» como impresora. |
  | Ver póliza | Muestra los cargos y abonos que generó. |
  | Duplicar | Abre una copia con fecha de hoy. |
  | Repetir cada cierto tiempo | Lo vuelve recurrente. |
  | Cancelar CFDI o Borrar | Lo quita de los libros. |

  Las acciones cambian según el tipo de documento. En las listas, la flecha al final de cada renglón abre el mismo menú.

### Listas

Todas las listas funcionan igual:

- Busca por folio, nombre o importe, y filtra por tipo, estado y periodo.
- Haz clic en el título de una columna para ordenar.
- Haz clic en un renglón para abrirlo.
- Marca varias casillas para ver la suma, descargar solo esos renglones o borrarlos.
- Los iconos de la derecha descargan la lista en CSV, que se abre en Excel, o la imprimen.

## 4. Ventas

![Lista de ventas](capturas/ventas.png)

La barra de arriba resume lo que te deben: vencido, por vencer y cobrado en los últimos 30 días. Haz clic en un tramo para filtrar la lista.

### Clientes

**Ventas**, **Clientes**, **Nuevo cliente**. Captura nombre, RFC, código postal fiscal y régimen como en su constancia. Con esos cuatro datos el cliente aparece con datos fiscales **Completos**.

- **Público en general** y **Extranjero** llenan el RFC genérico que corresponde.
- **Uso habitual del CFDI** y **Días de crédito** se proponen en cada factura de ese cliente.
- Para traer muchos de una vez, usa la flecha junto a **Nuevo cliente** y elige **Importar desde Excel**. Ahí mismo se descarga la plantilla.

Los clientes de los XML que cargas en el buzón se agregan solos al contabilizarlos.

### Productos y servicios

**Ventas**, **Productos e inventario**, **Nuevo producto o servicio**. Guarda una vez el precio, el IVA, la clave del SAT y la unidad, y se llenan solos en cada factura. Si vendes mercancía, consulta [Inventario](#9-inventario).

### Cotizaciones

Haz la cotización en **Crear**, **Cotización**. Cuando el cliente responda, ábrela y en **Más** elige **Marcar como aceptada**, **Marcar como rechazada** o **Convertir en factura**. Al convertirla se abre la factura ya llena y la cotización queda como **Facturada**.

### Hacer una factura

1. **Crear**, **Factura**, o `Alt` + `F`.
2. Elige el **Cliente**. Si no existe, puedes darlo de alta ahí mismo.
3. Revisa **Fecha**, **Condiciones**, **Vencimiento** y **Folio**. El folio se propone solo, con la serie de **Ajustes**, **Preferencias**.
4. Elige **Uso del CFDI**, **Método de pago** y **Forma de pago**.
   - **PUE:** te pagan completo en el mes. Elige la forma de pago real.
   - **PPD:** te pagan después o en partes. La forma de pago queda en «99 · Por definir» y cada cobro llevará su complemento de pago.
5. Si te retienen impuestos, elige el caso en **Retenciones**: honorarios o renta, RESICO, autotransporte de carga o servicios de personal.
6. En **Conceptos**, elige el producto o escribe la descripción, la clave del SAT, la unidad, la cantidad, el precio y el IVA: 16%, 8%, 0%, exento o no objeto.
7. Para facturar en dólares o euros, cambia la **Moneda** y escribe el tipo de cambio publicado en el DOF para esa fecha.
8. Haz clic en **Guardar y cerrar**.

Al final del formulario hay dos secciones que se abren solo si las necesitas: **Carta Porte** y **Comercio Exterior**.

![Formulario de una factura guardada](capturas/factura.png)

Así se ve una factura ya guardada. Abajo a la izquierda está el botón **Más**.

### Timbrado de prueba

Sirve para practicar cobros, cancelaciones y archivos XML. En la factura guardada, elige **Más**, **Timbrar de prueba**. Si faltan datos, el programa te dice cuáles pide el SAT.

La factura queda marcada **De prueba** y no tiene validez fiscal.

### Emitir un CFDI válido

1. Haz la factura y, en **Más**, elige **Descargar XML**. El archivo sale completo pero sin sello.
2. Tímbralo con tu PAC, o captura la factura en el portal gratuito del SAT.
3. Carga el XML ya timbrado en el [Buzón de CFDI](#6-buzón-de-cfdi). Se relaciona solo con la factura que hiciste, sin duplicarla.

Desde ese momento la factura aparece **Con CFDI**. Puedes cambiarle cuentas y notas, pero los importes deben quedar iguales a los del comprobante.

### Cobros

1. **Crear**, **Cobro**, o `Alt` + `C`. También puedes abrir la factura y elegir **Más**, **Registrar cobro**.
2. Elige el cliente y la cuenta a la que entró el dinero.
3. Marca las facturas que se pagan. En **A aplicar** puedes escribir un importe menor si es un pago parcial.
4. Guarda.

- Lo que sobre queda como anticipo del cliente.
- Si la factura es PPD, el aviso que aparece al guardar ofrece **Timbrar complemento de prueba**.
- El IVA se considera cobrado cuando entra el dinero, no al facturar.

### Notas de crédito

En la factura, elige **Más**, **Hacer nota de crédito**. Ajusta los conceptos y revisa **Factura relacionada** y **Tipo de relación**. Si la mercancía volvió, marca **La mercancía regresó al inventario**.

Si la factura ya estaba pagada, la nota queda como saldo a favor del cliente.

### Cancelar o borrar

- **Con CFDI:** abre el documento y elige **Más**, **Cancelar CFDI**. Elige el motivo; el 01 pide el folio fiscal que lo sustituye. Queda en la lista como cancelado y deja de contar en los libros.
- **Sin CFDI o con timbre de prueba:** elige **Más**, **Borrar**. El aviso que aparece trae **Deshacer** durante unos segundos.

Si tiene cobros o notas de crédito aplicados, quítalos antes.

> Cancelar aquí un CFDI real solo lo registra en tus libros. Cancélalo también en el portal del SAT o con tu PAC.

## 5. Compras y gastos

### Qué documento usar

| Situación | Documento |
|---|---|
| Ya lo pagaste | **Gasto pagado** (`Alt` + `G`) |
| Te dieron crédito y lo pagarás después | **Factura de proveedor**, y al pagar, **Pago a proveedor** |
| Vas a pedir mercancía | **Orden de compra**. Al recibirla, en **Más**, **Convertir en factura de proveedor** |
| El proveedor te devuelve o descuenta | **Nota de crédito de proveedor** |

Si tienes el XML, no captures: cárgalo en el [Buzón de CFDI](#6-buzón-de-cfdi) y el documento se hace solo.

### Proveedores

**Compras**, **Proveedores**. Además de los datos fiscales, cada proveedor guarda:

- **Cuenta de gasto habitual:** la que se usa al contabilizar sus CFDI.
- **Tipo de tercero en la DIOT** y **Tipo de operación:** con ellos se arma la DIOT.

### Registrar un gasto pagado

1. **Crear**, **Gasto pagado**.
2. Elige el proveedor y, en **Se pagó con**, la cuenta de banco, la caja o la tarjeta.
3. En **Detalle**, elige la **Cuenta** de gasto y escribe descripción, importe e IVA. Si compraste mercancía que llevas en inventario, usa **Agregar producto de inventario**.
4. Guarda.

Si una cuenta de gasto está marcada **No deducible**, su IVA se suma al gasto y no se acredita.

### Facturas por pagar

**Compras**, **Facturas por pagar** muestra las que tienen saldo. Con **Pagar** registras un pago y eliges a qué facturas se aplica, igual que en un cobro.

### Gastos por comprobar

Para el dinero que entregas a una persona y que luego justifica con facturas:

1. En **Compras**, **Gastos por comprobar**, haz clic en **Dar anticipo**. Elige a la persona, el importe y la cuenta de donde salió.
2. Cuando traiga sus facturas, haz clic en **Registrar gasto comprobado**. En **Se pagó con** elige **Funcionarios y empleados** y después a la persona.
3. Si sobró dinero, usa **Devolvió el resto**. Si puso de su bolsa, usa **Reembolsar**.

La lista dice quién debe comprobar, a quién se le debe y quién está a mano.

## 6. Buzón de CFDI

El buzón convierte los XML del SAT en documentos y pólizas, para no capturar.

![Buzón de CFDI con comprobantes por contabilizar](capturas/buzon-cfdi.png)

En la empresa de ejemplo el buzón empieza vacío. Los CFDI de la imagen son ficticios y se cargaron solo para mostrarla.

### Bajar los XML del SAT

1. Entra al portal de facturas del SAT con tu contraseña o e.firma y elige consultar facturas emitidas o recibidas.
2. Filtra por fecha, marca las que quieras y descarga el ZIP. Para muchas a la vez usa la descarga masiva: pide los XML y también la metadata.

### Cargarlos

En **SAT**, **Buzón de CFDI**, arrastra los ZIP, los XML sueltos y el TXT de metadata al recuadro, o usa **Elegir archivos**. No hace falta descomprimir nada.

El buzón necesita el RFC de tu empresa para saber cuáles emitiste y cuáles recibiste.

### Las pestañas

| Pestaña | Qué contiene |
|---|---|
| Por contabilizar | Los que todavía no están en tus libros. |
| Contabilizados | Los que ya tienen su documento. |
| Faltan | Los que el SAT tiene según la metadata y aquí no están. Descarga sus XML y cárgalos. |
| Cancelados | Los cancelados en el SAT. Si alguno sigue en tus libros, ábrelo y cancélalo. |
| Omitidos | Los que decidiste no contabilizar. |

### Revisar y contabilizar

Cada CFDI trae una revisión: **Correcto**, **Revisar** o **Con problema**. Haz clic en el renglón para ver el detalle. El programa avisa, por ejemplo, si no tiene timbre, si no es la versión 4.0, si ni el emisor ni el receptor eres tú, o si es un gasto en efectivo mayor a $2,000.

- **Contabilizar** crea el documento y su póliza: factura, gasto, nota de crédito, cobro o pago, según el comprobante. Un complemento de pago necesita que su factura ya esté contabilizada.
- **Relacionar** aparece cuando el CFDI corresponde a algo que ya registraste. Lo une sin duplicarlo.
- En los CFDI de proveedores puedes cambiar la **Cuenta de gasto**. Se recuerda para ese proveedor.
- **Omitir** lo manda a la pestaña Omitidos. Desde ahí se puede regresar.
- **Verificar en el SAT** abre el portal oficial con los datos de ese comprobante. Anota el resultado en **Estado en el SAT**.

Con **Contabilizar** y el número, en la barra de la lista, se procesan todos los de la pestaña. Los que tienen un problema se quedan ahí para que los revises.

### Preferencias que conviene revisar

En **Ajustes**, **Preferencias**, **Al contabilizar CFDI**:

- **Banco principal:** la cuenta que se usa cuando un CFDI se registra ya pagado.
- **Los que dicen «pago en una sola exhibición» se registran ya pagados con el banco principal.** Desmárcala si prefieres registrar tú cada pago.

En **Contabilidad**, **Reglas**, puedes crear reglas para CFDI de proveedores. Por ejemplo: si contiene «gasolina», usar la cuenta de combustibles.

## 7. Bancos y conciliación

![Pantalla de bancos](capturas/bancos.png)

### Cuentas

Cada cuenta de banco, caja o tarjeta de crédito tiene su tarjeta con el saldo en libros. Para agregar otra, haz clic en **Agregar cuenta** y elige el tipo: **Banco**, **Caja** o **Tarjeta de crédito**.

### Importar el estado de cuenta

1. Descárgalo de tu banca en línea en Excel, CSV u OFX.
2. En **Bancos**, haz clic en **Importar estado de cuenta** y elige el archivo.
3. Revisa la **Cuenta**. Si el programa no reconoce las columnas, abre **Columnas del archivo** e indica cuál es la fecha, la descripción y el importe.
4. En tarjetas de crédito, si los cargos salen como depósitos, marca **Los signos vienen al revés**.
5. Haz clic en **Importar**.

Puedes cargar el mismo periodo dos veces sin problema: los movimientos que ya estaban no se repiten.

### Revisar los movimientos

Cada movimiento nuevo queda en **Por revisar**, con una sugerencia:

| Sugerencia | Qué significa | Qué hacer |
|---|---|---|
| **Coincide** | Encontró una factura, un gasto o un pago que corresponde. | **Relacionar** |
| **Regla** | Una de tus reglas dice a qué cuenta va. | **Registrar** |
| **Como antes** | Lo clasificaste así otras veces. | **Registrar** |
| Sin clasificar | No sabe qué es. | **Clasificar** |

En **Clasificar** eliges la cuenta, el proveedor o cliente y, si tienes el CFDI, el IVA incluido. Ahí mismo puedes aplicarlo como pago o cobro de otra factura. Si fue un traspaso entre tus cuentas, elige como cuenta la otra cuenta de banco.

- **Aceptar sugerencias seguras** registra de una vez las que no dejan duda.
- **Excluir** saca los movimientos que no deben contabilizarse, como los duplicados.
- En **Registrados** y **Excluidos** puedes deshacer.

### Reglas

Para lo que se repite, como las comisiones. En el menú de un movimiento, elige **Crear regla**, o entra a **Contabilidad**, **Reglas**. Una regla dice: si la descripción contiene cierto texto, usar cierta cuenta. Se usa la primera que coincide; con **Usar antes que las demás** cambias el orden.

### Conciliación

Hazla al cerrar cada mes:

1. En **Bancos**, haz clic en **Conciliar**.
2. Elige la cuenta y copia del estado de cuenta la **Fecha de corte** y el **Saldo final**. Haz clic en **Empezar**.
3. Marca los movimientos que aparecen en el estado de cuenta. Los que relacionaste desde el banco ya vienen marcados.
4. Cuando la **Diferencia** sea cero, haz clic en **Terminar**.

Si la diferencia no llega a cero, falta registrar un movimiento o sobra uno marcado. La última conciliación se puede **Reabrir** desde la lista de **Anteriores**.

## 8. Contabilidad

### Catálogo de cuentas

Viene cargado con un catálogo que sigue los códigos agrupadores del SAT (Anexo 24), listo para la contabilidad electrónica.

- **Nueva cuenta:** elige de cuál depende; el número y el código agrupador se proponen solos.
- En el menú de cada cuenta: **Ver movimientos**, **Editar**, **Agregar subcuenta** y **Borrar**.
- Una cuenta con movimientos no se borra. Edítala y desmarca **Activa**.
- Las cuentas que el programa usa para contabilizar se pueden renombrar, pero no borrar.

**Ver movimientos** abre el auxiliar de la cuenta: cada cargo y abono con su saldo, entre las fechas que elijas.

### Pólizas

En **Contabilidad**, **Pólizas**, están todas las del mes: las que generan tus documentos y las que haces tú. **Ver cuentas** muestra los cargos y abonos de cualquiera.

Para hacer una póliza a mano:

1. **Crear**, **Póliza**, o `Alt` + `P`.
2. Elige el tipo: **Diario**, **Ingreso** o **Egreso**.
3. En cada renglón elige la cuenta y escribe el cargo o el abono. Al pasar a la casilla de Cargo o Abono se propone lo que falta para cuadrar.
4. Guarda. Solo se guarda si los cargos y los abonos son iguales.

**Importar desde Excel.** En la flecha junto a **Nueva póliza**, elige **Importar desde Excel** y descarga la plantilla. Lleva un renglón por movimiento, con las columnas Fecha, Tipo, Número, Cuenta, Cargo, Abono, Concepto y UUID. Los renglones con la misma fecha, tipo y número forman una póliza. Antes de importar verás cuántas están listas y cuáles tienen errores.

Así se cargan también los **saldos iniciales**: una póliza de Diario con el saldo de cada cuenta.

### Recurrentes

Para rentas, igualas, depreciaciones y todo lo que se repite. Abre un documento ya guardado y elige **Más**, **Repetir cada cierto tiempo**. Indica la frecuencia, la próxima fecha y, si quieres, cuándo termina.

El documento se crea solo la primera vez que abres el programa en esa fecha o después. En **Contabilidad**, **Recurrentes**, puedes pausarlos, editarlos o crear uno en ese momento.

### Auditoría

- **Revisión de los libros:** pólizas que no cuadran, compras sin CFDI, folios fiscales repetidos, CFDI cancelados en el SAT que siguen en libros, timbrados de prueba y existencias negativas. Haz clic en un renglón para abrir el documento.
- **Historial de cambios:** cada alta, cambio y baja, con fecha y hora.

### Cierre de libros

En **Ajustes**, **Cierre**, escribe una fecha en **Cerrar hasta el**. Los documentos de esa fecha o anteriores solo se pueden consultar. Úsalo para proteger los meses que ya declaraste. Para reabrir, deja la fecha vacía.

No hace falta póliza de cierre anual: el resultado de cada año pasa solo al capital.

## 9. Inventario

1. En **Ventas**, **Productos e inventario**, crea el producto y marca **Llevar inventario de este producto**.
2. Escribe el **Costo de compra**, la **Existencia inicial** y, si quieres un aviso, **Avisar cuando queden**.
3. Al comprar, usa **Agregar producto de inventario** en el gasto o en la factura del proveedor. Al vender, elige el producto en la factura.

- Las salidas se valúan a costo promedio.
- **Ajustar inventario** corrige diferencias: cantidad positiva si entra, negativa si sale.
- La lista muestra existencia y valor, y marca los productos por agotarse.
- Los reportes **Existencias y valor del inventario** y **Kárdex** dan el detalle.

## 10. Impuestos, DIOT y contabilidad electrónica

### Impuestos

![Pantalla de impuestos](capturas/impuestos.png)

En **SAT**, **Impuestos**:

| Pestaña | Qué muestra |
|---|---|
| Resumen del mes | IVA, ISR propio y retenciones por pagar, con la fecha límite general y el resumen de todo el año. |
| IVA | El cálculo en flujo de efectivo: cobrado, retenido, acreditable y saldo a favor. |
| ISR provisional | El cálculo según el régimen de tu empresa. En RESICO la pestaña se llama **ISR (RESICO)**. |
| Anual | El ISR del ejercicio con lo que hay en tus libros y lo que debes revisar aparte. |

**Datos para el cálculo.** Captura aquí lo que no sale de tus libros: el coeficiente de utilidad (personas morales del régimen general), las pérdidas de años anteriores, el IVA a favor al iniciar el año, la zona fronteriza si aplica el IVA del 8%, y los pagos provisionales que hiciste antes de usar ContaOSS.

**Registrar pago.** Cuando pagues los impuestos del mes, haz clic en **Registrar pago** y elige la fecha y la cuenta. Se hace la póliza y el mes queda como **Pagado**. Si te equivocaste, usa **Deshacer**.

> Las tablas de impuestos cargadas son las de 2026. El programa avisa cuando consultas un año posterior.

### DIOT

En **SAT**, **DIOT**:

1. Elige el mes. La tabla se forma con los CFDI de proveedores que pagaste en ese mes.
2. Resuelve los avisos de **Revisa antes de presentar**. Haz clic en un proveedor para corregir su tipo de tercero o de operación.
3. Haz clic en **Descargar TXT para el SAT** y sube el archivo en el portal.

### Contabilidad electrónica

![Pantalla de contabilidad electrónica](capturas/contabilidad-electronica.png)

En **SAT**, **Contabilidad electrónica**, elige mes y año. El programa avisa si la balanza cuadra, si falta el RFC o si hay cuentas sin código agrupador válido.

| Archivo | Cuándo |
|---|---|
| Catálogo de cuentas | La primera vez y cuando agregues o cambies cuentas. |
| Balanza de comprobación | Cada mes. Elige **Envío normal** o **Complementaria**. Para la de cierre del ejercicio, elige el mes **Cierre del año (13)**. |
| Pólizas del periodo | Solo si el SAT las pide, o para una devolución o compensación. Lleva el número de orden o de trámite. |

**Descargar ZIP** deja el archivo listo para el Buzón Tributario. La flecha de al lado baja solo el XML.

## 11. Nómina

### Empleados

En **Nómina**, **Empleados**, **Nueva persona**. Para los anticipos basta el nombre. Para la nómina hacen falta RFC, CURP, número de seguro social, código postal, fecha de ingreso, salario diario y periodicidad de pago. La columna **Datos** dice qué le falta a cada persona.

### Valores del año

En **Nómina**, **Valores del año**, están la UMA, el salario mínimo, el subsidio al empleo y tu prima de riesgo. Vienen cargados con los de 2026. Compáralos con los oficiales y actualízalos cada año.

### Hacer una nómina

1. **Nómina**, **Nueva nómina**.
2. Elige la **Periodicidad**, las fechas del periodo, la **Fecha de pago** y la cuenta con que se paga.
3. Aparecen las personas activas con esa periodicidad y con salario capturado. Ajusta **Días**, **Otras percepciones** y **Descuentos**.
4. Revisa los totales y guarda.

El programa calcula el ISR, el IMSS del trabajador, el neto y las cuotas de la empresa. Aguinaldo, prima vacacional y horas extra tienen partes exentas: calcúlalos aparte.

### Recibos

Abre la nómina guardada y elige en **Más**:

- **Recibos XML (ZIP):** los XML para timbrar con tu PAC.
- **Timbrar recibos de prueba:** de práctica, sin validez fiscal.
- **Imprimir recibos:** un recibo por persona, con espacio para firma.
- **Ver póliza.**

## 12. Reportes

![Lista de reportes](capturas/reportes.png)

| Grupo | Reportes |
|---|---|
| Estados financieros | Estado de resultados, Balance general, Flujo de efectivo |
| Contabilidad | Balanza de comprobación, Auxiliares y libro mayor, Libro diario |
| Clientes | Antigüedad de saldos por cobrar, Ventas por cliente, Ventas por producto o servicio |
| Proveedores | Antigüedad de saldos por pagar, Compras por proveedor |
| Inventario | Existencias y valor del inventario, Kárdex |
| Fiscales | IVA cobrado y pagado, Retenciones, Auditoría de CFDI |

- Elige el **Periodo**, o **Personalizado** para escribir las fechas. El balance y las antigüedades piden una sola fecha.
- En el estado de resultados, **Columnas** lo separa por mes o lo compara con el año anterior.
- Haz clic en una cuenta o en un documento para ver su detalle.
- **Descargar CSV** lo abre en Excel. **Imprimir o PDF** lo manda a la impresora o lo guarda como PDF.
- La estrella marca un reporte como favorito. Los favoritos aparecen arriba y en el panel de secciones.

## 13. Tus datos: respaldos, empresas y cambio de equipo

### Dónde se guardan

En la carpeta `ContaOSS-Datos`, junto al programa. Si instalaste ContaOSS desde Microsoft Store, esa carpeta está dentro de tu carpeta de usuario. Nadie más ve tus datos.

**No borres ni muevas esa carpeta por separado:** ahí está toda tu contabilidad.

### Respaldos

- **Copia automática.** Cada día que trabajas se guarda sola una copia en `ContaOSS-Datos`, `Respaldos`. Se conservan las últimas 30 de cada empresa. Protege contra errores, pero no contra un disco dañado o un equipo robado.
- **Respaldo en otro lugar.** En **Ajustes**, **Respaldo y datos**, haz clic en **Descargar respaldo**. El archivo queda en tu carpeta Descargas. Cópialo a una memoria USB o a otro equipo. Hazlo con frecuencia, por ejemplo cada semana.
- **Restaurar.** En la misma pantalla, haz clic en **Restaurar un respaldo** y elige el archivo. Se agrega como otra empresa, así no pierdes lo que tienes ahora. Después puedes quitar la que no quieras. Las copias automáticas se restauran igual.

### Varias empresas

Haz clic en el nombre de la empresa, arriba a la izquierda, para cambiar o para **Agregar empresa**. Cada una tiene sus propios libros, catálogos y respaldos.

**Quitar empresa**, en **Ajustes**, **Respaldo y datos**, borra todos sus datos de este equipo y no se puede deshacer. Descarga antes un respaldo.

### Cambiar de equipo y actualizar

- **Llevarlo a otro equipo:** cierra el programa y copia juntos el programa y su carpeta `ContaOSS-Datos`. Con la versión de Microsoft Store, instala ContaOSS en el otro equipo y restaura un respaldo.
- **Versión nueva:** sigue [Actualizar sin perder tus datos](../README.md#actualizar-sin-perder-tus-datos).

Al cerrar la ventana, el programa guarda lo pendiente y hace la copia del día. Si hay un documento abierto con cambios sin guardar, pregunta antes de cerrar.

## 14. Atajos de teclado

| Tecla | Qué hace |
|---|---|
| `/` | Buscar |
| `Alt` + `F` | Nueva factura |
| `Alt` + `G` | Nuevo gasto |
| `Alt` + `C` | Nuevo cobro |
| `Alt` + `P` | Nueva póliza |
| `Alt` + `X` | Importar XML o ZIP |
| `Ctrl` + `Enter` | Guardar y cerrar el documento |
| `Esc` | Cerrar |
| `T`, `+` y `−` | En una fecha: hoy, un día más, un día menos |
| `?` | Ver la lista de atajos |

## 15. Rutina sugerida

**Cada semana**

- Factura y registra los cobros y gastos conforme ocurren.
- Atiende los **Pendientes** de Inicio.
- Descarga un respaldo y guárdalo fuera del equipo.

**Cada mes**

1. Descarga del SAT los XML emitidos y recibidos, con su metadata, y cárgalos en el buzón.
2. Contabiliza lo que esté **Por contabilizar** y revisa las pestañas **Faltan** y **Cancelados**.
3. Importa los estados de cuenta, clasifica los movimientos y haz la conciliación.
4. Revisa **Auditoría** y corrige lo que marque.
5. Consulta **Impuestos**. Después de pagar, usa **Registrar pago**.
6. Descarga la **DIOT** y la balanza de **Contabilidad electrónica**, y preséntalas en el portal del SAT.
7. Cuando el mes esté declarado, ciérralo en **Ajustes**, **Cierre**.

**Cada año**

- Actualiza los **Valores del año** de la nómina.
- Revisa los **Datos para el cálculo** de impuestos.
- Consulta la pestaña **Anual** de Impuestos y la balanza del mes 13.

## 16. Preguntas frecuentes

**¿Puedo emitir facturas válidas con ContaOSS?**
Todavía no por sí solo. Prepara el XML, pero el sello y el timbre los pone un PAC. Sigue los pasos de [Emitir un CFDI válido](#emitir-un-cfdi-válido).

**¿Por qué no descarga mis facturas del SAT?**
Para hacerlo tendría que guardar tu e.firma en un servidor, y ContaOSS no manda nada fuera de tu equipo. Por eso tú descargas los archivos y los cargas en el buzón.

**No puedo cambiar un documento.**
Hay tres causas. Los libros están cerrados hasta esa fecha: cambia la fecha en **Ajustes**, **Cierre**. El documento está cancelado. O viene de un CFDI timbrado: se pueden cambiar cuentas y notas, pero no importes.

**No me deja borrar una factura.**
Si tiene cobros, pagos o notas de crédito aplicados, quítalos primero. Si tiene un CFDI vigente, cancélala en lugar de borrarla.

**Una persona no aparece en la nómina.**
Revisa que esté activa, que tenga salario diario y que su periodicidad de pago sea la de la nómina que estás haciendo.

**El aviso de arriba dice «Sin guardar».**
El equipo no dejó escribir el último cambio. El programa lo intenta de nuevo solo. Revisa que haya espacio en el disco y descarga un respaldo antes de cerrar.

**Borré algo por error.**
El aviso que aparece al borrar trae **Deshacer** durante unos segundos. Si ya pasó, busca la copia automática del día anterior en `ContaOSS-Datos`, `Respaldos`, y restáurala: se agrega como otra empresa y de ahí recuperas lo que falta.

**¿Dónde aviso de un error o pido una mejora?**
En [la página de avisos del proyecto](https://github.com/vgarcias/ContaOSS/issues). Lo que escribas ahí es público, así que no incluyas datos de tu empresa.

---

ContaOSS es un proyecto independiente, sin relación con el SAT ni con ninguna otra autoridad. Se entrega sin garantía, como dice su [licencia MIT](../LICENSE). Consulta también el [aviso de privacidad](../app/PRIVACIDAD.md).
