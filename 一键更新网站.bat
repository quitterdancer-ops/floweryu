@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title 安全更新 floweryu
set "NO_PAUSE=%~1"

echo ========================================
echo          安全更新 floweryu 网站
echo ========================================
echo.

where git >nul 2>nul
if errorlevel 1 (
    echo [错误] 没有找到 Git，请先安装 Git for Windows。
    goto :error
)

where node >nul 2>nul
if errorlevel 1 (
    echo [错误] 没有找到 Node.js，请先安装 Node.js 22。
    goto :error
)

set "USE_NPM="
where npm >nul 2>nul
if not errorlevel 1 set "USE_NPM=1"
if not defined USE_NPM (
    if not exist "node_modules\vite\bin\vite.js" (
        echo [错误] 没有找到 npm，也没有找到项目内的 Vite（node_modules\vite\bin\vite.js）。
        echo 请安装包含 npm 的 Node.js 22，或在网站仓库执行 npm install 后重试。
        goto :error
    )
)

for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set "BRANCH=%%b"
if not defined BRANCH (
    echo [错误] 当前目录不是有效的 Git 仓库。
    goto :error
)
if /i not "%BRANCH%"=="main" (
    echo [错误] 当前分支是 %BRANCH%，请切换到 main 后再运行。
    goto :error
)

echo [1/5] 检查并构建网站……
if not exist "node_modules\" (
    echo 首次运行，正在安装项目依赖……
    call npm ci
    if errorlevel 1 goto :error
)
if defined USE_NPM (
    call npm run build
) else (
    echo 未找到 npm，改用项目内的 Vite 直接构建……
    call node node_modules\vite\bin\vite.js build
)
if errorlevel 1 (
    echo.
    echo [错误] 网站构建失败，尚未提交或上传。请检查上方的错误信息。
    goto :error
)
echo 网站构建通过。
echo.

echo [2/5] 当前仓库状态：
git status
if errorlevel 1 goto :error
echo.

echo [3/5] 待提交的已暂存改动：
git diff --cached --name-status
if errorlevel 1 goto :error
git --no-pager diff --cached --stat
if errorlevel 1 goto :error
git --no-pager diff --cached --
if errorlevel 1 goto :error
echo.
echo 以下未暂存改动不会被提交：
git --no-pager diff --stat
if errorlevel 1 goto :error
echo 以下未跟踪文件不会被提交：
git ls-files --others --exclude-standard
if errorlevel 1 goto :error
echo.

git diff --cached --quiet
set "DIFF_EXIT=%ERRORLEVEL%"
if "%DIFF_EXIT%"=="0" (
    set "HAS_CHANGES="
) else if "%DIFF_EXIT%"=="1" (
    set "HAS_CHANGES=1"
) else (
    echo [错误] 无法检查暂存区，已停止。
    goto :error
)

if not defined HAS_CHANGES (
    echo [提示] 没有已暂存改动。本脚本不会自动添加文件。
    echo 如需要提交，请先执行：git add -- "具体文件路径"
    echo 然后重新运行本脚本。已有的未推送提交仍可继续推送。
    echo.
)

echo 请核对上面的仓库状态、已暂存文件和完整差异。
echo 输入 Y 后才会获取远程状态、提交已暂存文件并普通推送到 main。
set /p "CONFIRM=确认继续吗？[Y/N]："
if /i not "%CONFIRM%"=="Y" (
    echo 已取消，未提交或推送。
    goto :cancelled
)

echo.
echo [4/5] 获取 GitHub 最新状态……
git fetch origin main
if errorlevel 1 (
    echo [错误] 无法获取远程 main。请检查网络和 Git 认证，尚未提交或推送。
    goto :error
)

set "BEHIND="
for /f "delims=" %%c in ('git rev-list --count HEAD..origin/main 2^>nul') do set "BEHIND=%%c"
if not defined BEHIND (
    echo [错误] 无法比较本地与远程提交，已停止。
    goto :error
)
if not "%BEHIND%"=="0" (
    echo [错误] 远程 main 有 %BEHIND% 个本地尚未包含的提交，已安全停止。
    echo 请先备份并同步远程改动，解决差异后重新运行。本脚本不会自动变基或强推。
    goto :error
)

if defined HAS_CHANGES (
    git commit -m "Update website"
    if errorlevel 1 goto :error
) else (
    echo 没有新的已暂存改动，将只推送已有提交。
)
echo.

echo [5/5] 普通推送到 GitHub，不使用强制推送……
git push origin main
if errorlevel 1 (
    echo.
    echo [错误] 推送失败，已停止且未强推。本地文件和提交仍保留。
    echo 请根据上方 Git 提示检查认证、远程更新或分支保护规则。
    goto :error
)
echo.

echo ========================================
echo 完成：改动已推送到 GitHub。
echo 请在 Actions 中等待 Deploy to GitHub Pages 成功。
echo 网页地址：https://quitterdancer-ops.github.io/floweryu/
echo ========================================
echo.
if /i not "%NO_PAUSE%"=="--no-pause" (
    start "" "https://github.com/quitterdancer-ops/floweryu/actions"
    pause
)
exit /b 0

:cancelled
if /i not "%NO_PAUSE%"=="--no-pause" pause
exit /b 0

:error
if /i not "%NO_PAUSE%"=="--no-pause" pause
exit /b 1
