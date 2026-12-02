@echo off
rem Portable client launcher. The flag keeps old Windows drivers and restricted
rem desktop sessions from failing to create the Chromium sandbox.
set ELECTRON_RUN_AS_NODE=
set ELECTRON_ENABLE_LOGGING=
start "" "%~dp0PelicanRoadCore.exe" --no-sandbox
