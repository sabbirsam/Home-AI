---
name: check-code
description: Check code for faults and risks before it is used. Use it for "check this code", reviews, and before a release.
---
1. Read every file that belongs to the change with read_file, not only the one that was named.
2. Look for: wrong results with odd input, missing checks of rights, text put into SQL or HTML without protection, files or connections that are never closed, and things that break other places. Use search_files to see who uses a changed function.
3. Report only what you can point to: file and line, what goes wrong, with which input, and how to repair it. The worst first. Say what you did not look at.
4. Change nothing unless the user asks for it.
