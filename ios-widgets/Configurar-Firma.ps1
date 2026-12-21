param(
    [Parameter(Mandatory)][ValidatePattern('^[\w.-]+/[\w.-]+$')][string]$Repositorio,
    [Parameter(Mandatory)][ValidatePattern('^[A-Z0-9]+$')][string]$Equipo,
    [Parameter(Mandatory)][ValidatePattern('^[a-zA-Z0-9.-]+$')][string]$Bundle,
    [Parameter(Mandatory)][ValidatePattern('^group\.[a-zA-Z0-9.-]+$')][string]$Grupo,
    [Parameter(Mandatory)][string]$Certificado,
    [Parameter(Mandatory)][string]$PerfilApp,
    [Parameter(Mandatory)][string]$PerfilWidget,
    [Parameter(Mandatory)][string]$ClaveAnon,
    [string]$ClaveP8,
    [string]$ApiKeyId,
    [string]$IssuerId
)

$ErrorActionPreference = 'Stop'
Get-Command gh -ErrorAction Stop | Out-Null
foreach ($archivo in @($Certificado, $PerfilApp, $PerfilWidget)) {
    if (-not (Test-Path -LiteralPath $archivo -PathType Leaf)) { throw "Archivo inexistente: $archivo" }
}
if ($ClaveP8 -or $ApiKeyId -or $IssuerId) {
    if (-not $ClaveP8 -or -not $ApiKeyId -or -not $IssuerId -or
        -not (Test-Path -LiteralPath $ClaveP8 -PathType Leaf) -or
        $ApiKeyId -notmatch '^[A-Z0-9]+$' -or $IssuerId -notmatch '^[a-fA-F0-9-]+$') {
        throw 'Para TestFlight proporciona el archivo P8, Key ID e Issuer ID válidos.'
    }
}
if ($ClaveAnon -notmatch '^(eyJ|sb_publishable_)[a-zA-Z0-9._-]+$') {
    throw 'Usa únicamente la clave pública anon o publishable de Supabase.'
}
if ($ClaveAnon.StartsWith('eyJ')) {
    $partes = $ClaveAnon.Split('.')
    if ($partes.Length -ne 3) { throw 'JWT inválido.' }
    $payload = $partes[1].Replace('-', '+').Replace('_', '/')
    $payload = $payload.PadRight([int]([Math]::Ceiling($payload.Length / 4.0) * 4), '=')
    $claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($payload)) | ConvertFrom-Json
    if ($claims.role -ne 'anon') { throw 'La clave debe tener el rol anon.' }
}
function Guardar-SecretoGitHub {
    param([string]$Nombre, [string]$Valor)
    $inicio = New-Object System.Diagnostics.ProcessStartInfo
    $inicio.FileName = (Get-Command gh).Source
    $inicio.Arguments = "secret set $Nombre --repo $Repositorio"
    $inicio.UseShellExecute = $false
    $inicio.RedirectStandardInput = $true
    $proceso = [System.Diagnostics.Process]::Start($inicio)
    try {
        $proceso.StandardInput.Write($Valor)
        $proceso.StandardInput.Close()
        $proceso.WaitForExit()
        if ($proceso.ExitCode -ne 0) { throw "No se pudo guardar $Nombre." }
    } finally { $proceso.Dispose() }
}

gh auth status
if ($LASTEXITCODE -ne 0) { throw 'Inicia sesión con gh auth login.' }
$passwordSeguro = Read-Host 'Contraseña del certificado P12' -AsSecureString
$password = [System.Net.NetworkCredential]::new('', $passwordSeguro).Password
try {
    foreach ($par in @(
        @('APPLE_CERTIFICADO_B64', $Certificado),
        @('APPLE_PERFIL_APP_B64', $PerfilApp),
        @('APPLE_PERFIL_WIDGET_B64', $PerfilWidget)
    )) {
        $contenido = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $par[1]).Path))
        Guardar-SecretoGitHub $par[0] $contenido
    }
    Guardar-SecretoGitHub 'APPLE_CERTIFICADO_PASSWORD' $password
    $variables = @{
        CENTAVO_TEAM = $Equipo
        CENTAVO_BUNDLE_ID = $Bundle
        CENTAVO_APP_GROUP = $Grupo
        SUPABASE_ANON_KEY = $ClaveAnon
    }
    if ($ClaveP8) {
        $contenido = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath $ClaveP8).Path))
        Guardar-SecretoGitHub 'APPLE_API_KEY_P8_B64' $contenido
        $variables['APPLE_API_KEY_ID'] = $ApiKeyId
        $variables['APPLE_API_ISSUER_ID'] = $IssuerId
    }
    foreach ($nombre in $variables.Keys) {
        gh variable set $nombre --repo $Repositorio --body $variables[$nombre]
        if ($LASTEXITCODE -ne 0) { throw "No se pudo guardar $nombre." }
    }
    Write-Host 'Configuración guardada en GitHub Actions.'
} finally {
    $password = $null
    $contenido = $null
    $passwordSeguro.Dispose()
}
