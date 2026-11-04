# Optional Windows layout smoke test. Uses only Edge and built-in PowerShell/.NET.
# All browser data and screenshots stay in an isolated, ignored project directory.
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDirectory = Join-Path $projectRoot '.test-browser-layout'
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
$edgePath = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
$port = 9228
$profileDirectory = Join-Path $outputDirectory ('profile-' + [Guid]::NewGuid().ToString('N'))
$browserProcess = Start-Process -FilePath $edgePath -WindowStyle Hidden -PassThru -ArgumentList @('--headless','--disable-gpu','--no-first-run',"--remote-debugging-port=$port",('--user-data-dir="' + $profileDirectory + '"'),'about:blank')
$socket = [Net.WebSockets.ClientWebSocket]::new()
$script:commandId = 0
function Invoke-Cdp($method, $parameters = @{}) {
    $script:commandId++
    $command = @{ id = $script:commandId; method = $method; params = $parameters } | ConvertTo-Json -Depth 20 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($command)
    $timeout = [Threading.CancellationTokenSource]::new(15000)
    try {
        $socket.SendAsync([ArraySegment[byte]]::new($bytes), [Net.WebSockets.WebSocketMessageType]::Text, $true, $timeout.Token).GetAwaiter().GetResult() | Out-Null
        do {
            $message = [Text.StringBuilder]::new()
            do {
                $buffer = [byte[]]::new(65536)
                $received = $socket.ReceiveAsync([ArraySegment[byte]]::new($buffer), $timeout.Token).GetAwaiter().GetResult()
                [void]$message.Append([Text.Encoding]::UTF8.GetString($buffer, 0, $received.Count))
            } while (-not $received.EndOfMessage)
            $response = $message.ToString() | ConvertFrom-Json
        } while ($response.id -ne $script:commandId)
        if ($response.error) { throw ($response.error | ConvertTo-Json -Compress) }
        return $response.result
    } finally { $timeout.Dispose() }
}
function Invoke-JavaScript([string]$expression) {
    $response = Invoke-Cdp 'Runtime.evaluate' @{ expression = $expression; returnByValue = $true; awaitPromise = $true }
    if ($response.exceptionDetails) { throw ($response.exceptionDetails | ConvertTo-Json -Depth 6) }
    return $response.result.value
}
function Wait-ForJavaScript([string]$expression) {
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        if (Invoke-JavaScript $expression) { return }
        Start-Sleep -Milliseconds 100
    }
    throw "Timed out waiting for: $expression"
}
try {
    $tabs = $null
    for ($attempt = 0; $attempt -lt 50; $attempt++) {
        try { $tabs = Invoke-RestMethod "http://localhost:$port/json"; break } catch { Start-Sleep -Milliseconds 100 }
    }
    if (-not $tabs) { throw 'Edge debugging endpoint did not start.' }
    $tab = $tabs | Where-Object type -eq 'page' | Select-Object -First 1
    $socket.ConnectAsync([Uri]$tab.webSocketDebuggerUrl, [Threading.CancellationToken]::None).GetAwaiter().GetResult() | Out-Null
    Invoke-Cdp 'Page.enable' | Out-Null
    Invoke-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 1; mobile = $true } | Out-Null
    $pageUrl = ([Uri](Join-Path $projectRoot 'index.html')).AbsoluteUri
    Invoke-Cdp 'Page.navigate' @{ url = $pageUrl } | Out-Null
    Wait-ForJavaScript 'Boolean(document.querySelector(".workout-card"))'
    Invoke-JavaScript 'location.hash = "workout/pierna1"; true' | Out-Null
    Wait-ForJavaScript 'Boolean(document.querySelector(".workout-bar"))'
    Invoke-JavaScript 'document.querySelectorAll("input[data-key=reps]").forEach(input => { input.value = 12; input.dispatchEvent(new Event("input", {bubbles:true})); }); document.querySelectorAll("input[data-key=rir]").forEach(input => { if (input.value === "1") input.click(); }); true' | Out-Null
    $draftBeforeReload = Invoke-JavaScript 'JSON.stringify(JSON.parse(localStorage.getItem("gym-tracker-v1")).draft)'
    Invoke-Cdp 'Page.reload' | Out-Null
    Wait-ForJavaScript 'Boolean(document.querySelector(".workout-bar"))'
    $draftAfterReload = Invoke-JavaScript 'JSON.stringify(JSON.parse(localStorage.getItem("gym-tracker-v1")).draft)'
    if ($draftBeforeReload -ne $draftAfterReload) { throw 'Draft changed after page reload.' }
    Write-Output 'PASS Real page reload preserves draft values and completion flags.'
    $measurements = @()
    $measureExpression = @'
(() => {
  const cards = [...document.querySelectorAll('.exercise-card:not(.optional)')];
  const bar = document.querySelector('.workout-bar').getBoundingClientRect();
  const touchControls = [...document.querySelectorAll('.stepper button, .rir-option, .set-complete')];
  const overflowing = [...document.querySelectorAll('.workout-form *')].filter(el => { const r = el.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(el => el.className);
  window.scrollTo(0, document.documentElement.scrollHeight);
  const last = document.querySelector('.workout-end').getBoundingClientRect();
  return { workout: document.querySelector('h1').textContent, width: innerWidth, viewportWidth: visualViewport.width, horizontalOverflow: document.documentElement.scrollWidth > innerWidth, overflowing,
    firstCardHeight: Math.round(cards[0].getBoundingClientRect().height), barHeight: Math.round(bar.height),
    finalContentVisible: last.bottom <= bar.top, navigationHidden: getComputedStyle(document.getElementById('navigation')).display === 'none',
    smallestTouchWidth: Math.min(...touchControls.map(el => el.getBoundingClientRect().width)),
    smallestTouchHeight: Math.min(...touchControls.map(el => el.getBoundingClientRect().height)) };
})()
'@
    foreach ($width in @(390, 320, 768, 1280)) {
        Invoke-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = $width; height = 844; deviceScaleFactor = 1; mobile = ($width -lt 768) } | Out-Null
        $metrics = Invoke-JavaScript $measureExpression
        $measurements += $metrics
        if ($metrics.horizontalOverflow -or $metrics.overflowing.Count -or -not $metrics.finalContentVisible -or -not $metrics.navigationHidden -or $metrics.smallestTouchWidth -lt 44 -or $metrics.smallestTouchHeight -lt 44) { throw ($metrics | ConvertTo-Json -Depth 5) }
        if ($width -eq 390) {
            Invoke-JavaScript 'window.scrollTo(0,0); true' | Out-Null
            $screenshot = Invoke-Cdp 'Page.captureScreenshot' @{ format = 'png' }
            [IO.File]::WriteAllBytes((Join-Path $outputDirectory 'workout-390.png'), [Convert]::FromBase64String($screenshot.data))
        }
    }
    Invoke-Cdp 'Emulation.setDeviceMetricsOverride' @{ width = 390; height = 844; deviceScaleFactor = 1; mobile = $true } | Out-Null
    foreach ($workoutId in @('empujes','pierna2','traccions')) {
        Invoke-JavaScript 'document.querySelector("[data-action=discard]").click(); document.getElementById("dialog-confirm").click(); true' | Out-Null
        Wait-ForJavaScript 'Boolean(document.querySelector(".workout-card"))'
        Invoke-JavaScript ('location.hash = "workout/' + $workoutId + '"; true') | Out-Null
        Wait-ForJavaScript 'Boolean(document.querySelector(".workout-bar"))'
        $metrics = Invoke-JavaScript $measureExpression
        $measurements += $metrics
        if ($metrics.horizontalOverflow -or $metrics.overflowing.Count -or -not $metrics.finalContentVisible) { throw ($metrics | ConvertTo-Json -Depth 5) }
    }
    $measurements | ConvertTo-Json -Depth 5 | Set-Content -Encoding UTF8 (Join-Path $outputDirectory 'layout-results.json')
    $measurements | Format-Table workout,width,firstCardHeight,barHeight,horizontalOverflow,finalContentVisible,smallestTouchWidth,smallestTouchHeight
    Invoke-JavaScript 'document.querySelector("[data-action=discard]").click(); document.getElementById("dialog-confirm").click(); true' | Out-Null
    Wait-ForJavaScript 'Boolean(document.querySelector(".workout-card"))'
    Invoke-Cdp 'Page.navigate' @{ url = ([Uri](Join-Path $projectRoot 'tests/index.html')).AbsoluteUri } | Out-Null
    Wait-ForJavaScript 'Boolean(document.getElementById("results")) && /ALL .* TESTS PASSED|FAIL /.test(document.getElementById("results").textContent)'
    $testResults = Invoke-JavaScript 'document.getElementById("results").textContent'
    Write-Output $testResults
    if ($testResults -match 'FAIL ') { throw 'Functional browser tests failed.' }
} finally {
    $socket.Dispose()
    if (-not $browserProcess.HasExited) { Stop-Process -Id $browserProcess.Id -ErrorAction SilentlyContinue }
    if ([IO.Path]::GetFullPath($profileDirectory).StartsWith($outputDirectory + '\') -and (Test-Path -LiteralPath $profileDirectory)) {
        Remove-Item -LiteralPath $profileDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
}
