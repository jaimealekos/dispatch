# Despliegue de Dispatch: pruebas, empaquetado para Windows y copia
# espejo de la carpeta empaquetada al destino. Cierra antes la app si corre.
# El empaquetado se hace en una copia local (-Compilacion) porque Windows no carga
# los binarios nativos de las herramientas desde una unidad de red.
#
# Uso:  powershell -ExecutionPolicy Bypass -File app\scripts\deploy.ps1 [-Destino <ruta>] [-Compilacion <ruta>] [-Zip <fichero.zip>]
# Con -Zip deja ademas el paquete listo para descargar en ese fichero.

[CmdletBinding()]
param(
    [string]$Destino = (Join-Path $env:LOCALAPPDATA 'dopesheetwriter'),
    [string]$Compilacion = (Join-Path $env:TEMP 'dsw-build'),
    [string]$Zip = ''
)

$ErrorActionPreference = 'Stop'

# Carpeta del programa (app\, la padre de scripts\) y raíz del repositorio. Se copia el
# repositorio entero porque las pruebas leen también README.md y docs\.
$raiz = Split-Path -Parent $PSScriptRoot
$repositorio = Split-Path -Parent $raiz

# El destino no puede quedar vacío ni ser la raíz de una unidad: un /MIR encima borraría de más.
if ([string]::IsNullOrWhiteSpace($Destino)) {
    throw 'El parametro -Destino no puede estar vacio.'
}
if ([string]::IsNullOrWhiteSpace($Compilacion)) {
    throw 'El parametro -Compilacion no puede estar vacio.'
}

# /MIR borra lo que no este en el origen: solo se admite una carpeta que no exista, este
# vacia o contenga alguna de las marcas de un despliegue anterior.
function Assert-CarpetaReemplazable([string]$Ruta, [string[]]$Marcas) {
    $completa = [System.IO.Path]::GetFullPath($Ruta)
    if ($completa -eq [System.IO.Path]::GetPathRoot($completa)) {
        throw "No puede ser la raiz de una unidad: $Ruta"
    }
    if (-not (Test-Path -LiteralPath $completa)) { return }
    if (-not (Get-ChildItem -LiteralPath $completa -Force | Select-Object -First 1)) { return }
    foreach ($marca in $Marcas) {
        if (Test-Path -LiteralPath (Join-Path $completa $marca)) { return }
    }
    throw "La carpeta $completa tiene ficheros y no es de un despliegue anterior: se borrarian. Elige otra."
}
Assert-CarpetaReemplazable $Destino @('Dispatch.exe', 'DopesheetWriter.exe')
Assert-CarpetaReemplazable $Compilacion @('app\scripts\deploy.ps1', 'scripts\deploy.ps1')

# Las herramientas de transcripcion (vendor\transcriber) deben existir antes de copiar el proyecto.
$whisperCli = Join-Path $raiz 'vendor\transcriber\whisper\whisper-cli.exe'
if (-not (Test-Path -LiteralPath $whisperCli)) {
    Write-Host 'Faltan las herramientas de transcripcion; ejecutando fetch-transcriber.ps1 ...'
    & (Join-Path $PSScriptRoot 'fetch-transcriber.ps1')
}

Write-Host "Copiando el proyecto a $Compilacion ..."
New-Item -ItemType Directory -Force -Path $Compilacion | Out-Null
robocopy $repositorio $Compilacion /MIR /R:2 /W:1 /XD (Join-Path $raiz 'dist') (Join-Path $repositorio '.git') /NFL /NDL /NJH /NJS /NP
# Robocopy: 0-7 son exitos; 8 o mas es un fallo real.
if ($LASTEXITCODE -ge 8) {
    throw "robocopy (copia de compilacion) ha fallado (codigo $LASTEXITCODE)."
}
$LASTEXITCODE = 0

$programa = Join-Path $Compilacion 'app'
Push-Location $programa
try {
    Write-Host 'Ejecutando pruebas...'
    npm test
    if ($LASTEXITCODE -ne 0) {
        throw "Las pruebas han fallado (codigo $LASTEXITCODE)."
    }

    Write-Host 'Empaquetando para Windows...'
    npm run package:win
    if ($LASTEXITCODE -ne 0) {
        throw "El empaquetado ha fallado (codigo $LASTEXITCODE)."
    }

    $origen = Join-Path $programa 'dist\Dispatch-win32-x64'
    if (-not (Test-Path -LiteralPath $origen)) {
        throw "No existe la carpeta empaquetada: $origen"
    }

    # DopesheetWriter es el nombre del ejecutable hasta la 1.1.1.
    $procesos = 'Dispatch', 'DopesheetWriter'
    Write-Host 'Cerrando la aplicacion si esta en marcha...'
    Get-Process -Name $procesos -ErrorAction SilentlyContinue |
        Stop-Process -Force -ErrorAction SilentlyContinue
    Get-Process -Name $procesos -ErrorAction SilentlyContinue |
        Wait-Process -Timeout 10

    Write-Host "Copiando a $Destino ..."
    New-Item -ItemType Directory -Force -Path $Destino | Out-Null
    robocopy $origen $Destino /MIR /R:2 /W:1
    # Robocopy: 0-7 son exitos; 8 o mas es un fallo real.
    if ($LASTEXITCODE -ge 8) {
        throw "robocopy ha fallado (codigo $LASTEXITCODE)."
    }
    $LASTEXITCODE = 0

    Write-Host "Despliegue completado en $Destino."

    if ($Zip -ne '') {
        # Una ruta relativa cuenta desde app\.
        $zipRuta = if ([System.IO.Path]::IsPathRooted($Zip)) { $Zip } else { Join-Path $raiz $Zip }
        $zipCompleto = [System.IO.Path]::GetFullPath($zipRuta)
        New-Item -ItemType Directory -Force -Path (Split-Path -Parent $zipCompleto) | Out-Null
        Write-Host "Comprimiendo en $zipCompleto ..."
        # tar.exe de Windows: crea zip64, sin el limite de 2 GB de Compress-Archive.
        # Compresion minima: casi todo el peso es el modelo, que apenas se reduce.
        & "$env:SystemRoot\System32\tar.exe" -a -c --options zip:compression-level=1 -f $zipCompleto -C (Split-Path -Parent $origen) (Split-Path -Leaf $origen)
        if ($LASTEXITCODE -ne 0) {
            throw "La compresion ha fallado (codigo $LASTEXITCODE)."
        }
    }
}
finally {
    Pop-Location
}

# Robocopy devuelve 1-7 cuando copia con exito; el script no debe propagar ese codigo.
exit 0
