' Starts the DOE/BRE simulator local server hidden (no console window).
Dim fso, shell, here, nodeExe
Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
here = fso.GetParentFolderName(WScript.ScriptFullName)
shell.CurrentDirectory = here
' Run node hidden (window style 0), do not wait.
shell.Run "node """ & here & "\launch-server.mjs""", 0, False
