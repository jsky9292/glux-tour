@echo off
rem GLUX 현장 노트 자동 발행 (작업 스케줄러 09:00 / 19:00)
rem 스케줄러 환경은 PATH가 짧을 수 있어 node·vercel 경로를 직접 넣는다
set PATH=C:\Program Files\nodejs;C:\Users\STORY\AppData\Roaming\npm;%PATH%
cd /d D:\glux_tour
echo ==== %date% %time% >> content\story-run.log
node scripts\story\draft.js >> content\story-run.log 2>&1
node scripts\story\publish.js --count=1 >> content\story-run.log 2>&1
