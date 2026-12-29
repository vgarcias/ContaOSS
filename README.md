# ContaOSS

Programa de escritorio para Windows, hecho en Rust, para llevar la contabilidad en México: CFDI 4.0, contabilidad electrónica (Anexo 24), DIOT, IVA e ISR, bancos, inventario y nómina. Los datos se guardan en el equipo y no se envían a ningún servidor.

## Descargar

El programa listo para usar está en [Releases](https://github.com/vgarcias/ContaOSS/releases/latest). Cópialo a una carpeta tuya, por ejemplo en Documentos, y ábrelo desde ahí.

## Construir

```
cd app/portable
cargo build --release
```

Necesita Rust con las herramientas de C++ de Visual Studio. Deja `app/portable/target/release/contaoss.exe`, un solo archivo de 1.5 MB que no se instala. Ni para construirlo ni para usarlo hace falta Node: las páginas de `app/src` van dentro tal cual y se muestran con WebView2.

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

## Licencia

MIT; el texto está en [LICENSE](LICENSE). Los iconos son de Lucide y conservan sus propias licencias, en [LICENCIAS.txt](app/LICENCIAS.txt).
