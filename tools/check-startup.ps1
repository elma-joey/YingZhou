param([string]$Hap = "$PSScriptRoot/../entry/build/default/outputs/default/entry-default-unsigned.hap")

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$app = (Get-Content -Raw -LiteralPath "$PSScriptRoot/../AppScope/app.json5" | ConvertFrom-Json).app
$style = Get-Content -Raw -LiteralPath "$PSScriptRoot/../entry/src/main/ets/WindowStyle.ets"
if (!$style.Contains('setWindowLayoutFullScreen(false)') -or !$style.Contains('setWindowLayoutFullScreen(value)')) {
    throw 'Normal pages must reserve system bars, including after fullscreen exit.'
}
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Hap).Path)
try {
    $reader = [IO.StreamReader]::new($archive.GetEntry('module.json').Open())
    try { $manifest = $reader.ReadToEnd() | ConvertFrom-Json } finally { $reader.Dispose() }
    foreach ($key in 'bundleName', 'versionName', 'versionCode') {
        if ($manifest.app.$key -cne $app.$key) { throw "HAP mismatch: $key" }
    }
    if ($manifest.module.mainElement -cne 'EntryAbility') { throw 'Unexpected entry ability' }
    if ('ohos.permission.KEEP_BACKGROUND_RUNNING' -notin $manifest.module.requestPermissions.name) { throw 'Missing transfer permission' }
    if ('dataTransfer' -notin $manifest.module.abilities[0].backgroundModes) { throw 'Missing data transfer mode' }
    if (!$archive.GetEntry('resources/rawfile/start.html')) { throw 'Missing local homepage' }
    foreach ($icon in 'star-tab','layout-grid','history','tasks-tab','more-tab') {
        if (!$archive.GetEntry("resources/rawfile/icons/$icon.svg")) { throw "Missing navigation icon $icon" }
    }

    # Debug builds retain the names of ArkUI calls in the bytecode string table.
    $stream = $archive.GetEntry('ets/modules.abc').Open()
    $buffer = [IO.MemoryStream]::new()
    try {
        $stream.CopyTo($buffer)
        $code = [Text.Encoding]::ASCII.GetString($buffer.ToArray())
    } finally {
        $stream.Dispose()
        $buffer.Dispose()
    }
    if ($code.Contains('setWindowBackgroundColor')) { throw 'Window background call found. Use the theme and root component.' }
    if (!$code.Contains('setWindowSystemBarProperties') -or !$code.Contains('setPreferredOrientation')) { throw 'Missing system bar or fullscreen support' }
    if (!$code.Contains('pages/Index') -or !$code.Contains('loadContent')) { throw 'Missing startup page or loader' }
    Write-Output "Startup package check passed: $($app.bundleName) $($app.versionName)"
} finally {
    $archive.Dispose()
}
