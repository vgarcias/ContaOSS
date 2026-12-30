<p align="center">
  <img src="app/public/logo.svg" alt="Logo de ContaOSS" width="240">
</p>

# ContaOSS

Programa de escritorio para Windows, hecho en Rust, para llevar la contabilidad en México: CFDI 4.0, contabilidad electrónica (Anexo 24), DIOT, IVA e ISR, bancos, inventario y nómina. Los datos se guardan en el equipo y no se envían a ningún servidor.

## Descargar

El programa listo para usar está en la [página de descarga](https://github.com/vgarcias/ContaOSS/releases/latest). Es un solo archivo y no se instala. Funciona en Windows 10 y 11.

¿Es tu primera vez o Windows muestra un aviso? Sigue el manual de abajo.

## Manual para descargar y abrir ContaOSS

No necesitas saber de computadoras. Son cuatro pasos y se hacen una sola vez.

### Por qué Windows muestra avisos

Las empresas pagan un certificado, llamado firma digital, para que Windows reconozca sus programas. ContaOSS es gratuito y todavía no lo tiene, así que Windows avisa que no sabe quién lo hizo. El aviso no significa que haya encontrado un virus.

Continúa solo si descargaste el archivo de esta página: `github.com/vgarcias/ContaOSS`. Si te llegó por correo, por WhatsApp o desde otro sitio, bórralo y descárgalo de aquí.

> Los botones pueden llamarse un poco distinto según tu versión de Windows o del navegador. Cuando hay dos nombres comunes, aquí aparecen los dos.

### Paso 1. Descarga el archivo

1. Abre la [página de descarga](https://github.com/vgarcias/ContaOSS/releases/latest).
2. Baja hasta la parte que dice **Assets**. Si está cerrada, haz clic en ella.
3. Haz clic en el archivo que empieza con **ContaOSS-Portable** y termina en **.exe**. Los que dicen *Source code* no te sirven: son para programadores.

El archivo queda en tu carpeta **Descargas**.

### Paso 2. Si el navegador detiene la descarga

**Microsoft Edge** puede decir que el archivo «no se descarga habitualmente»:

1. Abre la lista de descargas, arriba a la derecha, o presiona `Ctrl` + `J`.
2. Pasa el ratón sobre ContaOSS y haz clic en los tres puntos **(…)**.
3. Elige **Conservar**.
4. Si vuelve a preguntar, haz clic en **Mostrar más** y luego en **Conservar de todos modos**.

**Google Chrome** puede marcar el archivo como sospechoso o poco común:

1. Presiona `Ctrl` + `J` para ver las descargas.
2. Busca ContaOSS y elige **Conservar** o **Descargar de todos modos**. A veces la opción está en los tres puntos o en la flecha junto al archivo.

**Firefox:** haz clic en la flecha de descargas, arriba a la derecha, luego en el archivo, y elige **Permitir descarga**.

### Paso 3. Pon el programa en su propia carpeta

ContaOSS guarda tus datos junto al programa, por eso conviene darle un lugar fijo antes de abrirlo.

1. Abre **Documentos** y crea una carpeta llamada `ContaOSS`: clic derecho en un espacio vacío, **Nuevo**, **Carpeta**.
2. Abre **Descargas**, haz clic derecho en el archivo de ContaOSS y elige **Cortar**.
3. Regresa a la carpeta `ContaOSS`, haz clic derecho en un espacio vacío y elige **Pegar**.

Si tus Documentos se sincronizan con OneDrive, es mejor crear la carpeta `ContaOSS` en **Este equipo**, **Disco local (C:)**.

### Paso 4. Ábrelo por primera vez

1. Haz doble clic en el archivo de ContaOSS.
2. Si aparece una ventana azul que dice **Windows protegió su PC** (o «tu PC»), haz clic en **Más información**. Es un texto pequeño, no un botón.
3. Comprueba que el nombre de la aplicación empiece con `ContaOSS-Portable`. Donde va el autor dirá **Editor desconocido** o **Publisher desconocido**; es normal.
4. Haz clic en **Ejecutar de todas formas** (o «Ejecutar de todos modos»).

Si en lugar de esa ventana aparece **Advertencia de seguridad de Abrir archivo**, haz clic en **Ejecutar**.

Listo. Verás la pantalla con el logo y el botón **Entrar**. Para conocerlo sin capturar nada, elige **Ver un ejemplo**. Normalmente Windows no vuelve a preguntar, salvo cuando descargues una versión nueva.

Lo que sigue, desde dar de alta tu empresa, está en la [guía de uso](docs/guia-de-uso.md).

**Para tenerlo en el escritorio:** haz clic derecho en el archivo, elige **Mostrar más opciones** (solo en Windows 11), **Enviar a**, **Escritorio (crear acceso directo)**. No muevas el archivo solo: tus datos se quedarían en la otra carpeta.

### Si todavía no abre

| Qué ves | Qué hacer |
|---|---|
| La ventana azul solo tiene el botón **No ejecutar** | Haz clic en **Más información** para que aparezca el otro botón. |
| No hay forma de continuar, o el aviso no aparece y tampoco abre | Haz clic derecho en el archivo, elige **Propiedades**, marca **Desbloquear** abajo a la derecha y haz clic en **Aceptar**. Si no ves esa casilla, el archivo ya está desbloqueado. |
| **Control inteligente de aplicaciones** (o *Smart App Control*) lo bloqueó | Algunos equipos con Windows 11 traen esta protección, que no permite hacer excepciones para un solo programa. No te recomendamos apagarla solo por ContaOSS, porque protege todo el equipo. Usa otra computadora. |
| El archivo desaparece después de descargarlo | Lo quitó el antivirus. No apagues el antivirus. Haz primero la comprobación de abajo con una descarga nueva y, si tienes dudas, [avísanos](https://github.com/vgarcias/ContaOSS/issues) con el nombre del antivirus y el mensaje exacto. |
| «Tu administrador» o «tu organización» bloqueó la aplicación | Es una computadora de trabajo o escuela. Pide permiso a la persona encargada de sistemas. |
| Parece que abriste ContaOSS desde un archivo ZIP o una carpeta temporal | Repite el paso 3 y ábrelo desde su carpeta. |
| Esta carpeta no permite escribir | Mueve el programa a una carpeta tuya, como la del paso 3. |
| ContaOSS necesita WebView2 | Elige **Sí**. Se abrirá la página de Microsoft; descarga e instala el **Evergreen Bootstrapper** y vuelve a abrir ContaOSS. |

Si nada funciona, [cuéntanos qué pasó](https://github.com/vgarcias/ContaOSS/issues) y agrega una foto del aviso. Necesitas una cuenta gratuita de GitHub. Lo que escribas ahí es público, así que no incluyas datos de tu empresa.

### Comprobar que el archivo es el original (opcional)

Cada versión tiene una clave única, llamada SHA-256. Si la de tu archivo es igual a la publicada, nadie lo modificó y se descargó completo.

1. Haz clic derecho en el botón **Inicio** de Windows y elige **Terminal** o **Windows PowerShell**.
2. Copia esta línea, pégala ahí y presiona `Enter`. Si ya moviste el archivo a otra carpeta, cambia la ruta entre comillas.

   ```powershell
   Get-FileHash "$HOME\Downloads\ContaOSS-Portable-*.exe" | Format-List
   ```

3. Compara lo que dice en **Hash** con el SHA-256 de la [página de descarga](https://github.com/vgarcias/ContaOSS/releases/latest). No importa si unas letras están en mayúsculas y otras en minúsculas.

Si no coinciden, no abras el archivo: bórralo y descárgalo otra vez.

### Actualizar sin perder tus datos

1. En ContaOSS, entra a **Ajustes**, **Respaldo y datos** y haz clic en **Descargar respaldo**. Guarda ese archivo en otro lugar, por ejemplo en una memoria USB.
2. Cierra ContaOSS.
3. Descarga la versión nueva y ponla en la misma carpeta, junto a `ContaOSS-Datos`.
4. Abre la versión nueva. Cuando compruebes que están tus datos, puedes borrar el programa anterior.

**No borres la carpeta `ContaOSS-Datos`:** ahí está toda tu contabilidad.

## Guía de uso

La [guía de uso](docs/guia-de-uso.md) explica paso a paso cómo dar de alta tu empresa, facturar, cargar los XML del SAT, conciliar bancos, calcular impuestos, hacer la nómina y respaldar tus datos.

## Para programadores: construir

```
cd app/portable
cargo build --release
```

Necesita Rust con las herramientas de C++ de Visual Studio. Deja `app/portable/target/release/contaoss.exe`, un solo archivo de 1.5 MB que no se instala. Ni para construirlo ni para usarlo hace falta Node: las páginas de `app/src` van dentro tal cual y se muestran con WebView2.

Para publicar, `app/portable/empaquetar.ps1` construye el programa sin las rutas de tu equipo y arma el paquete MSIX de Microsoft Store. En la versión de la tienda, `ContaOSS-Datos` va en la carpeta del usuario, porque la del programa es de solo lectura.

- Los datos y las copias diarias se guardan en `ContaOSS-Datos`, junto al programa. Para llevarlos a otro equipo se cierra el programa y se copian los dos.
- Usa WebView2, que ya viene en Windows 11 y en casi todos los Windows 10. Si falta, el programa lo dice y abre la página para descargarlo.
- No abre desde un ZIP ni desde una carpeta sin permiso de escritura, porque ahí se perderían los datos.
- Los datos de la antigua versión con Electron o de la web no pasan solos: descarga ahí un respaldo y restáuralo aquí en Ajustes, Respaldo y datos.
- No está firmado, así que Windows puede avisar «editor desconocido».

## Pruebas

- `cargo test`, en `app/portable`: archivos, copias y direcciones.
- `npm test`, en `app`: partida doble, IVA en flujo de efectivo, DIOT, nómina, CFDI, reportes y pantallas. Necesita Node.js 22 o más reciente, sin instalar paquetes.
- `npm run test:programa`, en `app`: abre el programa ya construido y lo prueba de punta a punta.

Node solo se usa para estas dos últimas pruebas.

## Qué falta para uso fiscal real

- El timbrado es de prueba y no tiene validez fiscal. El XML sale completo pero sin sello; hay que timbrarlo con un PAC. Si se vuelve a cargar timbrado, se relaciona con su documento.
- No descarga XML del SAT por sí solo: se cargan los ZIP y la metadata bajados del portal.
- Las tarifas de ISR son las de 2026. UMA, salario mínimo, subsidio y prima de riesgo se cambian en Nómina, «Valores del año», y deben compararse con los oficiales.

## Orden del código

- `app/src/core`: reglas contables y fiscales, sin pantalla. `books.js` es el único lugar donde un documento se convierte en póliza.
- `app/portable`: el programa en Rust; `bridge.js` es lo único que las páginas pueden pedirle.
- `app/src/ui`: piezas de pantalla. `app/src/views`: cada pantalla.

## Referencias y avisos

**Avisos**

- ContaOSS es un proyecto independiente, sin relación con el SAT ni con ninguna otra autoridad.
- El timbrado es de prueba y no tiene validez fiscal.
- Los cálculos son de apoyo y no sustituyen a un contador. Compáralos con la fuente oficial antes de declarar.
- Se entrega sin garantía, como dice la licencia MIT.
- Privacidad: [PRIVACIDAD.md](app/PRIVACIDAD.md).

**Fuentes oficiales**

- [Resolución Miscelánea Fiscal 2026 y sus anexos](https://www.sat.gob.mx/minisitio/NormatividadRMFyRGCE/normatividad_rmf_rgce2026.html), del SAT.
- [Verificar un CFDI](https://verificacfdi.facturaelectronica.sat.gob.mx/), del SAT.
- [Ley del ISR](https://www.diputados.gob.mx/LeyesBiblio/ref/lisr.htm) y [Ley del IVA](https://www.diputados.gob.mx/LeyesBiblio/ref/liva.htm), de la Cámara de Diputados.
- [Valor de la UMA](https://www.inegi.org.mx/temas/uma/), del INEGI, y [salarios mínimos](https://www.gob.mx/conasami), de la CONASAMI.

**Para quien modifique el programa**

- Para publicar usa `empaquetar.ps1`. Un `cargo build --release` normal deja dentro del `.exe` el nombre de tu usuario de Windows.
- Si cambian las bibliotecas o la versión de Rust, corre `npm run licencias` en `app`; `empaquetar.ps1` se detiene si falta hacerlo.
- El paquete de la tienda guarda los datos en otra carpeta solo cuando se abre instalado. Si abres su `.exe` directamente, se comporta como el portátil.
- No muevas `app/PRIVACIDAD.md`: Microsoft Store enlaza a esa dirección.

## Licencia

ContaOSS usa la licencia MIT; el texto está en [LICENSE](LICENSE). Los iconos, de Lucide, y las bibliotecas que van dentro del programa conservan las suyas, en [LICENCIAS.txt](app/LICENCIAS.txt). También se leen en el programa, en Ayuda, «Avisos, licencias y referencias».
