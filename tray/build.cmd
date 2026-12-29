@rem Makes "Home AI.exe" again. Only needed when tray\HomeAI.cs was changed.
cd /d "%~dp0.."
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe -nologo -target:winexe -optimize+ -codepage:65001 -win32icon:tray\icon.ico -r:System.Windows.Forms.dll -r:System.Drawing.dll "-out:Home AI.exe" tray\HomeAI.cs
