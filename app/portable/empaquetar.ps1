<#
Construye ContaOSS para publicar y deja en app\release el programa portátil y el paquete MSIX para Microsoft Store.
Nombre, Editor y EditorVisible se copian tal cual del Centro de partners: Administración del producto, Identidad del producto.
La tienda firma el paquete al publicarlo; aquí no se firma.
  powershell -ExecutionPolicy Bypass -File empaquetar.ps1 -Nombre 12345Editor.ContaOSS -Editor "CN=..." -EditorVisible "..."
#>
param([Parameter(Mandatory)][string]$Nombre, [Parameter(Mandatory)][string]$Editor, [Parameter(Mandatory)][string]$EditorVisible, [string]$Titulo = 'ContaOSS', [string]$Salida)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot\..\..").Path
if (-not $Salida) { $Salida = "$repo\app\release" }
$target = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { "$PSScriptRoot\target" }
$kit = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin\10.*\x64\makeappx.exe" | Sort-Object { [version]$_.Directory.Parent.Name } | Select-Object -Last 1
if (-not $kit) { throw 'Falta el SDK de Windows (makeappx.exe).' }
$bin = $kit.DirectoryName
$version = [regex]::Match([IO.File]::ReadAllText("$PSScriptRoot\Cargo.toml"), '(?m)^version = "([\d.]+)"').Groups[1].Value

# El programa lleva dentro las licencias de sus bibliotecas; si cambiaron, hay que reunirlas de nuevo.
node "$PSScriptRoot\..\licencias\reunir.mjs" --comprobar
if ($LASTEXITCODE) { throw 'Corre «npm run licencias» en app y revisa el cambio antes de publicar.' }

# Sin esto, Rust deja dentro del programa las rutas de quien lo construye.
$antes = $env:RUSTFLAGS
$env:RUSTFLAGS = "-C target-feature=+crt-static --remap-path-prefix=$env:USERPROFILE\.cargo=cargo --remap-path-prefix=$env:USERPROFILE\.rustup=rustup --remap-path-prefix=$repo=contaoss"
Push-Location $PSScriptRoot
try { cargo build --release --locked; if ($LASTEXITCODE) { throw 'No se pudo construir el programa.' } } finally { Pop-Location; $env:RUSTFLAGS = $antes }

$dir = Join-Path $target 'msix'
if (Test-Path $dir) { Remove-Item $dir -Recurse -Force }
New-Item -ItemType Directory -Force "$dir\paquete", $Salida | Out-Null
Copy-Item "$target\release\contaoss.exe" "$dir\paquete\ContaOSS.exe"
Copy-Item "$PSScriptRoot\msix\Assets" "$dir\paquete\Assets" -Recurse
$xml = [IO.File]::ReadAllText("$PSScriptRoot\msix\AppxManifest.xml")
$datos = @{ Nombre = $Nombre; Editor = $Editor; EditorVisible = $EditorVisible; Titulo = $Titulo; Version = "$version.0" }
foreach ($k in $datos.Keys) { $xml = $xml.Replace("{$k}", [Security.SecurityElement]::Escape($datos[$k])) }
[IO.File]::WriteAllText("$dir\paquete\AppxManifest.xml", $xml)

& "$bin\makepri.exe" createconfig /cf "$dir\pri.xml" /dq es-MX /o | Out-Null
if ($LASTEXITCODE) { throw 'makepri createconfig falló.' }
# Es un solo paquete: sin esto, las imágenes de alta resolución quedan en un índice aparte que Windows no lee.
$pri = [IO.File]::ReadAllText("$dir\pri.xml") -replace '(?s)<packaging>.*?</packaging>', ''
[IO.File]::WriteAllText("$dir\pri.xml", $pri)
& "$bin\makepri.exe" new /pr "$dir\paquete" /cf "$dir\pri.xml" /mn "$dir\paquete\AppxManifest.xml" /of "$dir\paquete\resources.pri" /o | Out-Null
if ($LASTEXITCODE) { throw 'makepri new falló.' }
$msix = "$Salida\ContaOSS-Tienda-$version.msix"
& "$bin\makeappx.exe" pack /d "$dir\paquete" /p $msix /o
if ($LASTEXITCODE) { throw 'makeappx falló.' }
Copy-Item "$target\release\contaoss.exe" "$Salida\ContaOSS-Portable-$version.exe" -Force
Get-Item $msix, "$Salida\ContaOSS-Portable-$version.exe" | Select-Object Name, Length
