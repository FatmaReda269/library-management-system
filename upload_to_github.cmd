@echo off
setlocal EnableExtensions
title Upload project to GitHub

rem ================================================================
rem  Uploads this project to a new GitHub repository.
rem  Double-click it inside the project folder, or run:
rem      upload_to_github.cmd "C:\path\to\project folder"
rem  It installs Git and GitHub CLI if missing (uses winget),
rem  signs you in through the browser, commits and pushes.
rem ================================================================

if "%~1"=="" (set "PROJECT=%~dp0") else (set "PROJECT=%~1")
cd /d "%PROJECT%" 2>nul || goto bad_folder
if not exist "vercel.json" goto bad_folder
echo.
echo Project folder: %CD%
echo.

rem Trust this folder even if it was copied from a USB stick or another user
set "GIT_CONFIG_COUNT=1"
set "GIT_CONFIG_KEY_0=safe.directory"
set "GIT_CONFIG_VALUE_0=*"

rem ---------- 1. Git ----------
set "PATH=%PATH%;%ProgramFiles%\Git\cmd;%LOCALAPPDATA%\Programs\Git\cmd"
where git >nul 2>&1 && goto git_ok
echo [1/5] Git is not installed. Installing it now (accept the Windows prompt if one appears)...
where winget >nul 2>&1 || goto no_winget
winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
where git >nul 2>&1 || goto restart_needed
:git_ok
echo [1/5] Git found.

rem ---------- 2. GitHub CLI ----------
set "PATH=%PATH%;%ProgramFiles%\GitHub CLI;%LOCALAPPDATA%\Programs\GitHub CLI"
where gh >nul 2>&1 && goto gh_ok
echo [2/5] GitHub CLI is not installed. Installing it now...
where winget >nul 2>&1 || goto no_winget
winget install --id GitHub.cli -e --source winget --accept-package-agreements --accept-source-agreements
where gh >nul 2>&1 || goto restart_needed
:gh_ok
echo [2/5] GitHub CLI found.

rem ---------- 3. Sign in ----------
gh auth status --hostname github.com >nul 2>&1 && goto signed_in
echo.
echo [3/5] Sign in to GitHub:
echo       - Copy the one-time code shown below
echo       - Press Enter, a browser opens, paste the code and authorize
echo       - If asked "Authenticate Git with your GitHub credentials?" press Enter
echo.
gh auth login --hostname github.com --git-protocol https --web
gh auth status --hostname github.com >nul 2>&1 || goto login_failed
:signed_in
set "GHUSER="
set "GHID="
for /f "delims=" %%i in ('gh api user --jq .login') do set "GHUSER=%%i"
for /f "delims=" %%i in ('gh api user --jq .id') do set "GHID=%%i"
if "%GHUSER%"=="" goto login_failed
echo [3/5] Signed in as %GHUSER%.

rem ---------- 4. Commit ----------
echo.
set "REPO=library-management-system"
set /p "REPO=Repository name (press Enter for library-management-system): "
set "VIS=--private"
choice /c PU /m "Make the repository [P]rivate or p[U]blic"
if errorlevel 2 set "VIS=--public"

if exist ".git" goto have_repo
git init -q
git symbolic-ref HEAD refs/heads/main
:have_repo
git config --local user.name "%GHUSER%"
git config --local user.email "%GHID%+%GHUSER%@users.noreply.github.com"
rem use the GitHub CLI login for this repository only
git config --local --unset-all credential.https://github.com.helper >nul 2>&1
git config --local credential.https://github.com.helper ""
git config --local --add credential.https://github.com.helper "!gh auth git-credential"

echo [4/5] Committing files...
git add -A
git diff --cached --quiet && echo       Nothing new to commit.
git diff --cached --quiet || git commit -q -m "Library Management System - Supabase + Vercel version"
for /f "delims=" %%b in ('git rev-parse --abbrev-ref HEAD') do set "BRANCH=%%b"

rem ---------- 5. Upload ----------
echo [5/5] Uploading to GitHub...
git remote get-url origin >nul 2>&1 && goto push_existing
gh repo create "%REPO%" %VIS% --source . --remote origin --push || goto create_failed
goto done
:push_existing
git push -u origin %BRANCH% || goto push_failed

:done
echo.
echo ================================================================
echo  DONE. Your project is at:  https://github.com/%GHUSER%/%REPO%
echo  Next: in Vercel press "Add New - Project" and import this repo.
echo ================================================================
echo.
choice /c YN /m "Not your PC? Sign out of GitHub on this computer now"
if errorlevel 2 goto end
gh auth logout --hostname github.com --user %GHUSER% 2>nul || gh auth logout --hostname github.com
echo Signed out.
goto end

rem ---------- errors ----------
:bad_folder
echo.
echo ERROR: "%PROJECT%" is not the project folder (vercel.json not found).
echo Put this file inside the project folder, or run:
echo     upload_to_github.cmd "C:\path\to\project folder"
goto end
:no_winget
echo.
echo ERROR: winget is not available on this PC. Install these two, then run this file again:
echo     https://git-scm.com/download/win
echo     https://cli.github.com
goto end
:restart_needed
echo.
echo The install finished but Windows needs a fresh window to see it.
echo Close this window and double-click upload_to_github.cmd again.
goto end
:login_failed
echo.
echo ERROR: GitHub sign-in did not finish. Run this file again.
goto end
:create_failed
echo.
echo ERROR: Could not create the repository "%REPO%".
echo If a repository with that name already exists on your account,
echo run this file again and type a different name.
goto end
:push_failed
echo.
echo ERROR: Upload failed. Check your internet connection and run this file again.
goto end

:end
echo.
pause
endlocal
