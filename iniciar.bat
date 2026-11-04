@echo off
cd /d "%~dp0"
where py >nul 2>nul && (py servidor.py & goto :eof)
where python >nul 2>nul && (python servidor.py & goto :eof)
where npx >nul 2>nul && (start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:8000" & npx --yes http-server -p 8000 -c-1 & goto :eof)
echo Nao encontrei Python nem Node.js.
echo Instale o Python (python.org) ou use a extensao Live Server do VS Code.
pause
