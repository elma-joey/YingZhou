param([string]$Studio='D:\DevEco Studio')
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$env:DEVECO_SDK_HOME=Join-Path $Studio 'sdk'
$env:JAVA_HOME=Join-Path $Studio 'jbr'
$env:NODE_HOME=Join-Path $Studio 'tools\node'
$env:PATH="$env:NODE_HOME;$env:JAVA_HOME\bin;$Studio\tools\ohpm\bin;$env:PATH"
& "$Studio\tools\hvigor\bin\hvigorw.bat" assembleHap --mode module -p product=default -p module=entry@default -p buildMode=debug --no-daemon
exit $LASTEXITCODE
