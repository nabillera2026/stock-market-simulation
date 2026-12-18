# Vercel에 올리기: 이 컴퓨터에서 만든 완성본 파일만 그대로 올린다(Vercel에서 다시 만들지 않음).
# 서버(로그인·데이터)는 Firebase가 그대로 맡는다.
# 실행: powershell -ExecutionPolicy Bypass -File .\scripts\deploy-vercel.ps1
$ErrorActionPreference = 'Stop'
$env:Path = "C:\Program Files\nodejs;C:\Program Files\Git\cmd;" + $env:Path
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 링크 미리보기 주소를 Vercel 주소로 맞춰 만든다. (Firebase 연결값은 .env.production.local에서 읽음)
$env:VITE_SITE_URL = 'https://stock-market-simulation-pearl.vercel.app/'
npx vite build --outDir dist-vercel --emptyOutDir
Remove-Item Env:VITE_SITE_URL

# 프로젝트(Git) 폴더 밖에서 올려야 Vercel이 프로젝트 전체를 가져가 다시 만들지 않는다.
# '.vercel/output' 형식(미리 만든 결과물)으로 두고 --prebuilt로 올린다.
$out = Join-Path $env:TEMP 'stock-market-simulation-vercel'
$static = Join-Path $out '.vercel\output\static'
if (Test-Path $static) { Remove-Item -Recurse -Force $static }
New-Item -ItemType Directory -Force $static | Out-Null
Copy-Item "$root\dist-vercel\*" $static -Recurse
Set-Content -Encoding ascii (Join-Path $out '.vercel\output\config.json') '{"version":3}'

Set-Location $out
npx --yes vercel@latest link --yes --project stock-market-simulation
npx --yes vercel@latest deploy --prebuilt --prod --yes
Set-Location $root
