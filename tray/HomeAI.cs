// Home AI.exe: starts the server beside it, opens the website, and stays as an icon beside the clock. No command is needed.
using System; using System.Diagnostics; using System.Drawing; using System.IO; using System.Net; using System.Threading; using System.Windows.Forms; using Microsoft.Win32;
[assembly: System.Reflection.AssemblyTitle("Home AI")] [assembly: System.Reflection.AssemblyProduct("Home AI")] [assembly: System.Reflection.AssemblyVersion("1.0.0.0")]
static class HomeAI {
  static readonly string Root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'), Node = Path.Combine(Root, @"runtime\node.exe"), Server = Path.Combine(Root, @"src\main.js"), Me = Application.ExecutablePath;
  static string Port { get { return Environment.GetEnvironmentVariable("HOMEAI_PORT") ?? "8787"; } }
  static string Site { get { return "http://localhost:" + Port; } }
  const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run", ASKED = @"Software\HomeAI";
  static NotifyIcon icon; static ToolStripMenuItem state, turn, auto; static bool busy, wasUp; static SynchronizationContext ui;

  [STAThread] static void Main(string[] args) {
    bool quiet = Array.IndexOf(args, "/quiet") >= 0, test = Array.IndexOf(args, "/test") >= 0, first; Application.EnableVisualStyles();
    if (test) { Environment.ExitCode = Start() ? 0 : 1; return; } // for our own test: start and end
    using (var one = new Mutex(true, @"Local\HomeAI-" + Port, out first)) {
      if (!first) { if (!quiet) Open(); return; }
      if (!File.Exists(Node) || !File.Exists(Server)) { MessageBox.Show("Some files are missing beside Home AI.exe. Copy the whole folder again, not only the program.", "Home AI", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
      var form = new Form { ShowInTaskbar = false, WindowState = FormWindowState.Minimized, FormBorderStyle = FormBorderStyle.FixedToolWindow, Opacity = 0 }; IntPtr h = form.Handle; ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
      var m = new ContextMenuStrip(); state = new ToolStripMenuItem("Starting") { Enabled = false }; m.Items.Add(state); m.Items.Add(new ToolStripSeparator());
      var open = m.Items.Add("Open Home AI", null, delegate { Open(); }); open.Font = new Font(open.Font, FontStyle.Bold);
      m.Items.Add("Copy the address for phones", null, delegate { string s = Address(); try { Clipboard.SetText(s); } catch { } Say("Copied: " + s, "Open it on a phone or laptop in the same Wi-Fi."); });
      m.Items.Add("Let phones and other laptops in", null, delegate { LetIn(); }); m.Items.Add(new ToolStripSeparator());
      auto = new ToolStripMenuItem("Start with Windows", null, delegate { Auto(!IsAuto()); auto.Checked = IsAuto(); }) { Checked = IsAuto() }; m.Items.Add(auto);
      turn = new ToolStripMenuItem("Stop", null, delegate { Work(wasUp ? "Stopping" : "Starting", delegate { if (wasUp) Run("stop"); else Start(); }); }); m.Items.Add(turn);
      m.Items.Add("Quit", null, delegate { Work("Stopping", delegate { Run("stop"); ui.Post(delegate { icon.Visible = false; Application.Exit(); }, null); }); });
      icon = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Me), Text = "Home AI", ContextMenuStrip = m, Visible = true }; icon.DoubleClick += delegate { Open(); };
      var clock = new System.Windows.Forms.Timer { Interval = 5000 }; clock.Tick += delegate { if (!busy) ThreadPool.QueueUserWorkItem(delegate { bool u = Up(); ui.Post(delegate { Show(u); }, null); }); }; clock.Start();
      Work("Starting", delegate { bool ok = Start(); ui.Post(delegate { Show(ok); if (!ok) { MessageBox.Show("Home AI did not start. Perhaps another program uses port " + Port + ".\n\nLook into the folder “logs” beside Home AI.exe.", "Home AI", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; } if (!quiet) { Open(); FirstTime(); } }, null); });
      Application.Run(); icon.Visible = false; GC.KeepAlive(form); GC.KeepAlive(h);
    }
  }
  static void Work(string what, ThreadStart f) { if (busy) return; busy = true; state.Text = what; turn.Enabled = false; new Thread(delegate () { try { f(); } catch (Exception e) { ui.Post(delegate { Say("It did not work", e.Message); }, null); } bool u = Up(); ui.Post(delegate { busy = false; Show(u); }, null); }) { IsBackground = true }.Start(); }
  static void Show(bool up) { wasUp = up; if (busy) return; state.Text = up ? "Home AI runs" : "Home AI is stopped"; turn.Text = up ? "Stop" : "Start"; turn.Enabled = true; icon.Text = state.Text; }
  static void Say(string a, string b) { icon.ShowBalloonTip(5000, a, b, ToolTipIcon.None); }
  static bool Up() { try { var r = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + Port + "/health"); r.Timeout = 1500; r.Proxy = null; using (var s = new StreamReader(r.GetResponse().GetResponseStream())) return s.ReadToEnd() == "ok"; } catch { return false; } }
  static string Run(string what) { var p = Process.Start(new ProcessStartInfo(Node, "\"" + Server + "\" " + what) { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true }); string t = p.StandardOutput.ReadToEnd(); p.WaitForExit(60000); return t; }
  // the server is started without our pipes, or it would keep them open
  static bool Start() { if (Up()) return true; Process.Start(new ProcessStartInfo(Node, "\"" + Server + "\" start") { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true }); for (int n = 0; n < 60; n++) { Thread.Sleep(500); if (Up()) return true; } return false; }
  static void Open() { try { Process.Start(Site); } catch { Say("Open this in your browser", Site); } }
  static string Address() { foreach (var l in Run("status").Split('\n')) { int i = l.IndexOf("Other devices:"); if (i >= 0) return l.Substring(i + 14).Trim().Split(' ')[0]; } return Site; }
  static bool IsAuto() { using (var k = Registry.CurrentUser.OpenSubKey(RUN)) return k != null && (k.GetValue("HomeAI") as string ?? "").IndexOf(Me, StringComparison.OrdinalIgnoreCase) >= 0; }
  static void Auto(bool on) { using (var k = Registry.CurrentUser.CreateSubKey(RUN)) if (on) k.SetValue("HomeAI", "\"" + Me + "\" /quiet"); else k.DeleteValue("HomeAI", false); }
  static void LetIn() { try { Process.Start(new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(Root, "setup.ps1") + "\"") { UseShellExecute = true, Verb = "runas" }); } catch { Say("Not changed", "Windows needs your yes for this."); } }
  /** Once on each laptop. */
  static void FirstTime() {
    using (var k = Registry.CurrentUser.CreateSubKey(ASKED)) { string id = "asked " + Root.ToLowerInvariant(); if (k.GetValue(id) != null) return; k.SetValue(id, 1); }
    if (MessageBox.Show("May phones and other laptops in your home Wi-Fi use Home AI?\n\nWindows then asks for your permission once. You can also do this later from the icon beside the clock.", "Home AI", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes) LetIn();
    if (MessageBox.Show("Shall Home AI start by itself when you sign in to Windows?", "Home AI", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes) { Auto(true); auto.Checked = true; }
  }
}
