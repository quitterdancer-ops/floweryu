@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title 一键更新 floweryu
set "NO_PAUSE=%~1"

echo ========================================
echo          一键更新 floweryu 网站
echo ========================================
echo.

where git >nul 2>nul
if errorlevel 1 (
    echo [错误] 没有找到 Git，请先安装 Git。
    goto :error
)

where node >nul 2>nul
if errorlevel 1 (
    echo [错误] 没有找到 Node.js，请先安装 Node.js 22。
    goto :error
)

where npm >nul 2>nul
if errorlevel 1 (
    echo [错误] 没有找到 npm，请先安装 Node.js。
    goto :error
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

echo [1/4] 检查并构建网站……
if not exist "node_modules\" (
    echo 首次运行，正在安装项目依赖……
    call npm ci
    if errorlevel 1 goto :error
)
call npm run build
if errorlevel 1 (
    echo.
    echo [错误] 网站构建失败，尚未上传。请检查上方的错误信息。
    goto :error
)
echo 网站构建通过。
echo.

echo [2/4] 收集本地改动……
git add -A
if errorlevel 1 goto :error

git diff --cached --quiet
if errorlevel 1 (
    set "HAS_CHANGES=1"
) else (
    set "HAS_CHANGES="
)

if defined HAS_CHANGES (
    echo 本次提交的文件：
    git diff --cached --name-status
    git commit -m "Update website %DATE% %TIME%"
    if errorlevel 1 goto :error
) else (
    echo 没有新的文件改动，继续检查未推送提交和远程更新。
)
echo.

echo [3/4] 获取 GitHub 上的最新改动……
git pull --rebase origin main
if errorlevel 1 goto :pull_error
echo.

echo [4/4] 上传到 GitHub……
git push origin main
if errorlevel 1 goto :error
echo.

echo ========================================
echo 完成：本地改动已与 GitHub 同步。
echo A new commit triggers GitHub Actions to update the website.
echo Wait for Deploy to GitHub Pages to turn green.
echo ========================================
echo 网页地址：https://quitterdancer-ops.github.io/floweryu/
echo.

if /i not "%NO_PAUSE%"=="--no-pause" (
    start "" "https://github.com/quitterdancer-ops/floweryu/actions"
    pause
)
exit /b 0

:pull_error
echo.
echo [错误] 远程改动与本地改动发生冲突，脚本已停止，尚未推送。
echo 请先解决 Git 提示的冲突文件，再重新运行本脚本。
echo.

:error
if /i not "%NO_PAUSE%"=="--no-pause" pause
exit /b 1
