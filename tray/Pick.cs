// The real folder window of Windows, in front of the browser. Home AI starts it; the chosen path goes back as text.
using System; using System.Drawing; using System.Runtime.InteropServices; using System.Text; using System.Windows.Forms;
static class Pick {
  [ComImport, Guid("DC1C5A9C-E88A-4DDE-A5A1-60F82A20AEF7")] class Dialog { }
  [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IShellItem { void BindToHandler(IntPtr a, ref Guid b, ref Guid c, out IntPtr d); void GetParent(out IShellItem p); void GetDisplayName(uint how, out IntPtr name); void GetAttributes(uint m, out uint a); void Compare(IShellItem o, uint h, out int r); }
  [ComImport, Guid("42F85136-DB7E-439C-85F1-E4075D135FC8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IFileDialog {
    [PreserveSig] int Show(IntPtr owner); void SetFileTypes(uint n, IntPtr l); void SetFileTypeIndex(uint i); void GetFileTypeIndex(out uint i); void Advise(IntPtr e, out uint c); void Unadvise(uint c); void SetOptions(uint o); void GetOptions(out uint o);
    void SetDefaultFolder(IShellItem f); void SetFolder(IShellItem f); void GetFolder(out IShellItem f); void GetCurrentSelection(out IShellItem i); void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string n); void GetFileName(out IntPtr n); void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string t); void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string t); void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string t); void GetResult(out IShellItem i); }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)] static extern void SHCreateItemFromParsingName(string path, IntPtr b, ref Guid id, out IShellItem item);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h); [DllImport("user32.dll")] static extern void keybd_event(byte k, byte s, uint f, UIntPtr x);
  [STAThread] static int Main() {
    string start = Environment.GetEnvironmentVariable("PICK_START") ?? "", title = Environment.GetEnvironmentVariable("PICK_TITLE") ?? "Choose a folder"; bool file = Environment.GetEnvironmentVariable("PICK_WHAT") == "exe"; Application.EnableVisualStyles();
    using (var f = new Form { ShowInTaskbar = false, TopMost = true, FormBorderStyle = FormBorderStyle.None, StartPosition = FormStartPosition.CenterScreen, Size = new Size(1, 1), Opacity = 0 }) {
      f.Show(); keybd_event(0x87, 0, 0, UIntPtr.Zero); keybd_event(0x87, 0, 2, UIntPtr.Zero); SetForegroundWindow(f.Handle); // F24 does nothing, but lets this window come to the front
      string got = null;
      if (file) { using (var d = new OpenFileDialog { Title = title, Filter = "Ollama|ollama.exe", FileName = "ollama.exe", InitialDirectory = start, CheckFileExists = true }) if (d.ShowDialog(f) == DialogResult.OK) got = d.FileName; }
      else {
        var d = (IFileDialog)new Dialog(); uint o; d.GetOptions(out o); d.SetOptions(o | 0x20 | 0x40 | 0x8); d.SetTitle(title); d.SetOkButtonLabel("Use this folder"); // folders only, real places, leave the working folder alone
        try { var id = typeof(IShellItem).GUID; IShellItem s; SHCreateItemFromParsingName(start, IntPtr.Zero, ref id, out s); d.SetFolder(s); } catch { }
        if (d.Show(f.Handle) == 0) { IShellItem r; d.GetResult(out r); IntPtr p; r.GetDisplayName(0x80058000, out p); got = Marshal.PtrToStringUni(p); Marshal.FreeCoTaskMem(p); }
      }
      if (got == null) return 2; var b = new UTF8Encoding(false).GetBytes(got); using (var s = Console.OpenStandardOutput()) s.Write(b, 0, b.Length); return 0;
    }
  }
}
