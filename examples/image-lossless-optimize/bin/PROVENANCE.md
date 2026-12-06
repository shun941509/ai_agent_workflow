# Windows x64 JPEG tools

This software is based in part on the work of the Independent JPEG Group.

The three unmodified binaries and two license files come from the official
libjpeg-turbo 3.2.1 Windows x64 GCC release. The installer was extracted with
7-Zip. Its Authenticode signature validated, and its SHA-256 matched the value
published with the release. The template runs the two tools directly from this
directory with their companion `libjpeg-62.dll`. The x64 PE import tables use
only that bundled library and the Windows system libraries `KERNEL32.dll` and
`msvcrt.dll`.

- [libjpeg-turbo 3.2.1 release](https://github.com/libjpeg-turbo/libjpeg-turbo/releases/tag/3.2.1)
- [Windows x64 GCC archive](https://github.com/libjpeg-turbo/libjpeg-turbo/releases/download/3.2.1/libjpeg-turbo-3.2.1-gcc-x64.exe)
- [License notices](LICENSE.md) and [IJG license](README.ijg)

| File | SHA-256 |
| --- | --- |
| `libjpeg-turbo-3.2.1-gcc-x64.exe` | `82aceacc61827c77e4c113c3fee279ebb21867c6489af5790379a3a94488a433` |
| `jpegtran.exe` | `a92ab27dabb285d711c15a001d886c503b87a74191acac1fbc59bfbda01afac3` |
| `djpeg.exe` | `03fb2bd9925dafcab63bfd70d9bbbc6fe7e247b92c88176d221a5c9ae0cbf12b` |
| `libjpeg-62.dll` | `917a9702d48184103cd8623f604b6eea255416f312c38ebe46819eddba18b6b7` |
