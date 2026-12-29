# ContaOSS

Contabilidad para México que vive en el navegador: CFDI 4.0, contabilidad electrónica (Anexo 24), DIOT, IVA e ISR, bancos, inventario y nómina. Los datos se guardan en el equipo (IndexedDB) y no se envían a ningún servidor.

## Versión portátil en Rust (Windows, sin Node)

```
cd portable
cargo build --release
```

Necesita Rust con las herramientas de C++ de Visual Studio. Deja `portable/target/release/contaoss.exe`; la copia lista para usar es `release/ContaOSS-Portatil-Rust-1.0.0.exe`. Es un solo archivo de 1.5 MB que no se instala. Ni para construirlo ni para usarlo hace falta Node: las páginas de `src` van dentro tal cual.

- Los datos y las copias diarias se guardan en `ContaOSS-Datos`, junto al programa. Para llevarlos a otro equipo se cierra el programa y se copian los dos.
- Usa WebView2, que ya viene en Windows 11 y en casi todos los Windows 10. Si falta, el programa lo dice y abre la página para descargarlo.
- No abre desde un ZIP ni desde una carpeta sin permiso de escritura, porque ahí se perderían los datos.
- No comparte datos con la versión Electron ni con la web: se pasan con un respaldo.
- No está firmado, así que Windows puede avisar «editor desconocido».

`cargo test` revisa archivos, copias y direcciones. `node portable/probar.mjs` abre el programa real y lo prueba de punta a punta (solo para desarrollo).

## Programa de escritorio con Electron (Windows)

```
npm install
npm run package
```

Deja en `release` dos archivos: `ContaOSS-Instalador-1.0.0.exe` (instala para tu usuario, sin permisos de administrador, y pone el acceso directo) y `ContaOSS-Portatil-1.0.0.exe` (se abre sin instalar). `npm run desktop` lo abre sin empaquetar. La parte de escritorio tiene su propio `package.json` en `desktop`; los dos comandos instalan lo que necesita.

- Los datos se guardan en `%APPDATA%\ContaOSS`; desinstalar no los borra. El portátil usa esa misma carpeta, no la memoria USB.
- Cada día de trabajo se guarda una copia en `Documentos\ContaOSS\Respaldos` (las últimas 30 por empresa). Se restauran en Ajustes, Respaldo y datos.
- Los datos de la versión web no pasan solos: descarga ahí un respaldo y restáuralo en el programa.
- No está firmado con un certificado, así que Windows puede avisar «editor desconocido» la primera vez.

## Construir y abrir como página web

Necesitas Node.js 20 o más reciente.

```
npm install
npm run build
npx serve dist
```

`dist` es una carpeta de archivos estáticos: se puede publicar en cualquier servidor web. Abrir `dist/index.html` con doble clic no funciona, porque el navegador bloquea los módulos y la base de datos en archivos sueltos.

## Pruebas

`npm test` revisa la partida doble, IVA en flujo de efectivo, DIOT, nómina, CFDI y los reportes de la empresa de ejemplo. `npm run test:desktop` abre el programa de escritorio con un perfil temporal y revisa arranque, datos, copias y cierre (después de `npm run package` o `npm run desktop`).

## Qué falta para uso fiscal real

- El timbrado es de prueba y no tiene validez fiscal. El XML sale completo pero sin sello; hay que timbrarlo con un PAC. Si se vuelve a cargar timbrado, se relaciona con su documento.
- No descarga XML del SAT por sí solo: se cargan los ZIP y la metadata bajados del portal.
- Las tarifas de ISR son las de 2026. UMA, salario mínimo, subsidio y prima de riesgo se cambian en Nómina, «Valores del año», y deben compararse con los oficiales.

## Orden del código

- `src/core`: reglas contables y fiscales, sin pantalla. `books.js` es el único lugar donde un documento se convierte en póliza.
- `portable`: el programa portátil en Rust; `bridge.js` es lo único que las páginas pueden pedirle.
- `desktop`: la ventana de Windows y lo poco que las páginas pueden pedirle.
- `src/ui`: piezas de pantalla. `src/views`: cada pantalla.
