// Small preview pictures, the same ones Windows Explorer shows. Home AI sends one line “number<TAB>size<TAB>path”, and gets “number<TAB>picture” back.
using System; using System.Drawing; using System.Drawing.Imaging; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading;
static class Thumb {
  [StructLayout(LayoutKind.Sequential)] struct Size2 { public int W, H; }
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFactory { [PreserveSig] int GetImage(Size2 s, int flags, out IntPtr bitmap); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string path, IntPtr b, ref Guid id, out IFactory item);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  static string Make(string path, int size) {
    var id = typeof(IFactory).GUID; IFactory f; SHCreateItemFromParsingName(path, IntPtr.Zero, ref id, out f); IntPtr h; int r = f.GetImage(new Size2 { W = size, H = size }, 0x8, out h); Marshal.ReleaseComObject(f); if (r != 0) return ""; // 0x8: a real preview, never only the sign of a program
    try { using (var b = Image.FromHbitmap(h)) using (var m = new MemoryStream()) { var c = Array.Find(ImageCodecInfo.GetImageEncoders(), x => x.MimeType == "image/jpeg"); var p = new EncoderParameters(1); p.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 80L); b.Save(m, c, p); return Convert.ToBase64String(m.ToArray()); } } finally { DeleteObject(h); }
  }
  [STAThread] static void Main() {
    var i = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); var o = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)) { AutoFlush = true }; string l;
    while ((l = i.ReadLine()) != null) { var p = l.Split(new[] { '\t' }, 3); if (p.Length < 3) continue; string t = ""; try { t = Make(p[2], int.Parse(p[1])); } catch { } o.WriteLine(p[0] + "\t" + t); }
  }
}
