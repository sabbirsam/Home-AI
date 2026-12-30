// Home AI.exe: starts the server beside it, opens the website, and stays as an icon beside the clock. No command is needed.
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.IO; using System.Net; using System.Net.NetworkInformation; using System.Net.Sockets; using System.Text.RegularExpressions; using System.Threading; using System.Windows.Forms; using Microsoft.Win32;
[assembly: System.Reflection.AssemblyTitle("Home AI")] [assembly: System.Reflection.AssemblyProduct("Home AI")] [assembly: System.Reflection.AssemblyVersion("1.0.0.0")]
static class HomeAI {
  static readonly string Root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'), Node = Path.Combine(Root, @"runtime\node.exe"), Server = Path.Combine(Root, @"src\main.js"), Me = Application.ExecutablePath;
  static readonly string PortFile = Path.Combine(Environment.GetEnvironmentVariable("HOMEAI_DATA") ?? Path.Combine(Root, "data"), "port");
  /** The same order as in main.js: HOMEAI_PORT, the port that was chosen here, 8787. */
  static int Port { get { int n; if (int.TryParse(Environment.GetEnvironmentVariable("HOMEAI_PORT"), out n) && n > 0) return n; try { if (int.TryParse(File.ReadAllText(PortFile).Trim(), out n) && n > 0 && n < 65536) return n; } catch { } return 8787; } }
  static string Site { get { return "http://localhost:" + Port; } }
  const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run", ASKED = @"Software\HomeAI";
  static NotifyIcon icon; static ToolStripMenuItem state, turn, auto, port; static volatile bool busy, quitting, hurry, giveUp, foreign; static bool wasUp; static volatile string shut; static volatile Form asking; static SynchronizationContext ui;

  [STAThread] static void Main(string[] args) {
    bool quiet = Array.IndexOf(args, "/quiet") >= 0, test = Array.IndexOf(args, "/test") >= 0, first; Application.EnableVisualStyles();
    if (test) { Environment.ExitCode = Start() ? 0 : 1; return; } // for our own test: start and end
    // one icon for each folder, also after the port was changed
    int gone = Array.IndexOf(args, "/after"); if (gone >= 0) try { using (var p = Process.GetProcessById(int.Parse(args[gone + 1]))) p.WaitForExit(15000); } catch { } // a restart: the old one ends first
    using (var one = new Mutex(true, @"Local\HomeAI-" + Root.ToLowerInvariant().Replace('\\', '/') + Environment.GetEnvironmentVariable("HOMEAI_PORT"), out first)) {
      if (!first) { if (!quiet) Open(); return; }
      if (!File.Exists(Node) || !File.Exists(Server)) { MessageBox.Show("Some files are missing beside Home AI.exe. Copy the whole folder again, not only the program.", "Home AI", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
      var form = new Form { ShowInTaskbar = false, WindowState = FormWindowState.Minimized, FormBorderStyle = FormBorderStyle.FixedToolWindow, Opacity = 0 }; IntPtr h = form.Handle; ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
      var m = new ContextMenuStrip(); state = new ToolStripMenuItem("Starting") { Enabled = false }; m.Items.Add(state); m.Items.Add(new ToolStripSeparator());
      var open = m.Items.Add("Open Home AI", null, delegate { Open(); }); open.Font = new Font(open.Font, FontStyle.Bold);
      m.Items.Add("Copy the address for phones", null, delegate { string s = Address(); try { Clipboard.SetText(s); } catch { } Say("Copied: " + s, "Open it on a phone or laptop in the same Wi-Fi."); });
      var let = m.Items.Add("Let phones and other laptops in", null, delegate { Beside(delegate { LetIn(true); }); }); m.Items.Add(new ToolStripSeparator());
      auto = new ToolStripMenuItem("Start with Windows", null, delegate { Auto(!IsAuto()); auto.Checked = IsAuto(); }) { Checked = IsAuto() }; m.Items.Add(auto);
      turn = new ToolStripMenuItem("Stop", null, delegate { Work(wasUp ? "Stopping" : "Starting", delegate { if (wasUp) Run("stop"); else Begin(true); }); }); m.Items.Add(turn);
      port = new ToolStripMenuItem("Port"); m.Items.Add(port);
      port.DropDownItems.Add("Switch to another port", null, delegate { PortWork("Changing the port", delegate { Ask(false); }); });
      port.DropDownItems.Add("Force close the program that uses the port", null, delegate { PortWork("Starting", delegate { if (Up() && !Foreign()) { Say("Nothing to close", "Home AI itself runs on port " + Port + "."); return; } if (Holders(Port).Count == 0) { Say("Nothing to close", "No other program uses port " + Port + ". Home AI starts now."); Begin(true); } else Ask(true); }); });
      m.Opening += delegate { let.Text = "Let phones and other laptops in" + (shut == null ? "" : " (closed now)"); Beside(Look); port.Text = "Port " + Port; turn.Enabled = !quitting && (!busy || asking != null); if (asking != null) state.Text = "Waiting for your choice of the port"; };
      m.Items.Add("Restart", null, delegate { Quit(true); }); m.Items.Add("Quit", null, delegate { Quit(false); });
      icon = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Me), Text = "Home AI", ContextMenuStrip = m, Visible = true }; icon.DoubleClick += delegate { Open(); };
      var clock = new System.Windows.Forms.Timer { Interval = 5000 }; clock.Tick += delegate { if (!busy) ThreadPool.QueueUserWorkItem(delegate { bool u = Runs(); ui.Post(delegate { Show(u); }, null); }); }; clock.Start();
      Work("Starting", delegate { Begin(quiet); });
      Application.Run(); icon.Visible = false; GC.KeepAlive(form); GC.KeepAlive(h);
    }
  }
  /** Always possible, whatever runs or waits: first the polite way, then by force. A second press does not wait any more. */
  static void Quit(bool again) {
    if (quitting) { hurry = true; return; } quitting = true; state.Text = again ? "Restarting" : "Stopping"; Later(delegate (Form f) { f.Close(); });
    new Thread(delegate () {
      try { for (int n = 0; busy && !hurry && n < 30; n++) Thread.Sleep(100); Run("stop", 20000); } catch { }
      try { ForceEnd(); } catch { }
      ui.Post(delegate { icon.Visible = false; }, null); Thread.Sleep(300);
      var me = Process.GetCurrentProcess(); if (again) try { Process.Start(new ProcessStartInfo(Me, "/quiet /after " + me.Id) { WorkingDirectory = Root, UseShellExecute = false }); } catch { }
      me.Kill(); // no window and no thread can hold this back
    }) { IsBackground = true }.Start();
  }
  /** What is left of our own server, with all it started. Only the node.exe of this folder. */
  static void ForceEnd() {
    var ids = new List<int>(); int id = Keeper(); if (id > 0) ids.Add(id);
    foreach (var h in Holders(Port)) if (h.Ours) ids.Add(h.Id);
    foreach (int i in ids) try { using (var p = Process.GetProcessById(i)) if (!string.Equals(p.MainModule.FileName, Node, StringComparison.OrdinalIgnoreCase)) continue; using (var k = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "taskkill.exe"), "/F /T /PID " + i) { UseShellExecute = false, CreateNoWindow = true })) k.WaitForExit(5000); } catch { }
    if (id > 0) Keeper();
  }
  static bool Same(int id, string file) { try { using (var p = Process.GetProcessById(id)) return string.Equals(p.MainModule.FileName, file, StringComparison.OrdinalIgnoreCase); } catch { return false; } }
  /** The process that keeps our server alive, or 0. A note that came along with a copied folder, or stayed after a crash, is thrown away. */
  static int Keeper() { string f = Path.Combine(Path.GetDirectoryName(PortFile), "home-ai.pid"); int id; try { if (!File.Exists(f)) return 0; if (int.TryParse(File.ReadAllText(f).Trim(), out id)) try { using (var p = Process.GetProcessById(id)) if (string.Equals(p.MainModule.FileName, Node, StringComparison.OrdinalIgnoreCase)) return id; } catch (System.ComponentModel.Win32Exception) { return 0; } catch (ArgumentException) { } File.Delete(f); } catch { } return 0; }
  /** A Home AI answers, but the one of another folder, for example an older copy. Ours cannot stop it the usual way. */
  static bool Foreign() { var l = Holders(Port); return foreign = l.Exists(delegate (Holder h) { return h.Folder != null; }) && !l.Exists(delegate (Holder h) { return h.Ours; }); }
  static bool Runs() { return Up() && !(foreign && Foreign()); }
  static bool Halt { get { return quitting || giveUp; } }
  /** The port can always be changed: what runs now gives way. */
  static void PortWork(string what, ThreadStart f) {
    if (quitting) return; if (asking != null || !busy) { Work(what, f); return; }
    state.Text = what; giveUp = true; new Thread(delegate () { for (int n = 0; busy && n < 100; n++) Thread.Sleep(100); ui.Post(delegate { giveUp = false; if (asking == null) busy = false; Work(what, f); }, null); }) { IsBackground = true }.Start();
  }
  /** The port window lives on its own thread, so it never blocks the menu of the icon. */
  static void Later(Action<Form> f) { var w = asking; if (w != null) try { w.BeginInvoke((ThreadStart)delegate { f(w); }); } catch (InvalidOperationException) { } }
  static void Beside(ThreadStart f) { var t = new Thread(f) { IsBackground = true }; t.SetApartmentState(ApartmentState.STA); t.Start(); }
  static void Work(string what, ThreadStart f) { if (quitting) return; if (busy) { Later(delegate (Form w) { w.Activate(); }); return; } busy = true; state.Text = what; turn.Enabled = false; Beside(delegate { try { f(); } catch (Exception e) { ui.Post(delegate { Say("It did not work", e.Message); }, null); } bool u = Runs(); ui.Post(delegate { busy = false; Show(u); }, null); }); }
  static void Show(bool up) { wasUp = up; if (busy || quitting) return; state.Text = up ? "Home AI runs" : "Home AI is stopped"; turn.Text = up ? "Stop" : "Start"; turn.Enabled = true; icon.Text = state.Text; }
  static void Say(string a, string b) { icon.ShowBalloonTip(5000, a, b, ToolTipIcon.None); }
  static bool Up() { try { var r = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + Port + "/health"); r.Timeout = 1500; r.Proxy = null; using (var s = new StreamReader(r.GetResponse().GetResponseStream())) return s.ReadToEnd() == "ok"; } catch { return false; } }
  static string Run(string what, int most = 45000) { var p = Process.Start(new ProcessStartInfo(Node, "\"" + Server + "\" " + what) { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true }); var t = p.StandardOutput.ReadToEndAsync(); for (int n = 0; n < most && !hurry && !giveUp && !p.WaitForExit(100); n += 100) { } if (!p.HasExited) { try { p.Kill(); } catch { } return ""; } return t.Wait(2000) ? t.Result : ""; }
  // the server is started without our pipes, or it would keep them open
  static bool Start() { Keeper(); if (Up()) return !Foreign(); foreign = false; if (Taken()) return false; using (var p = Process.Start(new ProcessStartInfo(Node, "\"" + Server + "\" start") { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true })) for (var w = Stopwatch.StartNew(); w.ElapsedMilliseconds < 45000 && !Halt; ) { Thread.Sleep(500); if (Up()) return true; if (p.HasExited && p.ExitCode != 0 && Keeper() == 0) break; /* nothing is on its way any more */ } return false; }
  static void Open() { try { Process.Start(Site); } catch { Say("Open this in your browser", Site); } }
  static string Address() { foreach (var l in Run("status").Split('\n')) { int i = l.IndexOf("Other devices:"); if (i >= 0) return l.Substring(i + 14).Trim().Split(' ')[0]; } return Site; }
  static bool IsAuto() { using (var k = Registry.CurrentUser.OpenSubKey(RUN)) return k != null && (k.GetValue("HomeAI") as string ?? "").IndexOf(Me, StringComparison.OrdinalIgnoreCase) >= 0; }
  static void Auto(bool on) { using (var k = Registry.CurrentUser.CreateSubKey(RUN)) if (on) k.SetValue("HomeAI", "\"" + Me + "\" /quiet"); else k.DeleteValue("HomeAI", false); }

  // ---- the port ----
  class Holder { public int Id; public string Name = "a program", Folder; public bool Ours, Fixed; }
  /** Programs that listen on this port, on any address: one on 127.0.0.1 alone is enough to hide Home AI from the browser. */
  static List<Holder> Holders(int port) {
    var l = new List<Holder>(); string t; using (var p = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "netstat.exe"), "-ano") { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true })) { t = p.StandardOutput.ReadToEnd(); p.WaitForExit(); }
    // the word for LISTENING depends on the language of Windows, the empty other side does not
    foreach (Match m in Regex.Matches(t, @"^\s*TCP\s+\S+:" + port + @"\s+(?:0\.0\.0\.0|\[::\]):0\s+.*?(\d+)\s*$", RegexOptions.Multiline)) {
      int id = int.Parse(m.Groups[1].Value); if (l.Exists(delegate (Holder x) { return x.Id == id; })) continue; var h = new Holder { Id = id };
      try { using (var p = Process.GetProcessById(id)) { h.Name = p.ProcessName; try { string at = p.MainModule.FileName; h.Ours = string.Equals(at, Node, StringComparison.OrdinalIgnoreCase); if (!h.Ours && at.EndsWith(@"\runtime\node.exe", StringComparison.OrdinalIgnoreCase)) { string d = Path.GetDirectoryName(Path.GetDirectoryName(at)); if (File.Exists(Path.Combine(d, "Home AI.exe")) && File.Exists(Path.Combine(d, @"src\main.js"))) { h.Folder = d; h.Name = "another Home AI in " + d; } } } catch { } } } catch { }
      h.Fixed = id <= 4 || Array.IndexOf(new[] { "system", "svchost", "services", "lsass", "wininit", "winlogon", "csrss", "smss" }, h.Name.ToLowerInvariant()) >= 0; l.Add(h); // Windows would fall over without these
    }
    return l;
  }
  static bool IsFree(int port) {
    foreach (var e in IPGlobalProperties.GetIPGlobalProperties().GetActiveTcpListeners()) if (e.Port == port) return false;
    try { using (var s = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp)) s.Bind(new IPEndPoint(IPAddress.Any, port)); return true; } catch (SocketException) { return false; } // also when Windows keeps the port for itself
  }
  static int FreePort() { int now = Port; for (int p = 8787; p < 8987; p++) if (p != now && IsFree(p)) return p; return 18787; }
  static bool Taken() {
    if (IsFree(Port)) return false; var l = Holders(Port); if (l.Count == 0 || !l.TrueForAll(delegate (Holder h) { return h.Ours; })) return true;
    for (int n = 0; n < 20 && !Halt; n++) { if (Up()) return false; Thread.Sleep(500); } return true; // our own server, still on its way
  }
  /** Starts, and asks what to do when the port is taken. Runs beside the window, so it may wait. */
  static void Begin(bool quiet) {
    if (Start()) { Ready(quiet, false); return; }
    if (Halt) return; if (!IsFree(Port)) { Ask(true); return; }
    string why = Why(); Beside(delegate { Tell("Home AI did not start, but port " + Port + " is free.\n\n" + why, MessageBoxButtons.OK, MessageBoxIcon.Warning); });
  }
  static void Ready(bool quiet, bool moved) {
    Beside(delegate {
      if (quitting) return; ui.Post(delegate { Show(true); }, null); if (!quiet) Open();
      if (moved) Tell("Home AI now runs on port " + Port + ".\n\nPhones and apps need the new address: " + Address(), MessageBoxButtons.OK, MessageBoxIcon.Information);
      for (int n = 0; n < 8 && (shut = Shut()) != null && !quitting; n++) Thread.Sleep(500); /* Windows may still be asking */ if (!quiet || moved) LetIn(false); if (!quiet) FirstTime();
    });
  }
  /** The window with both ways out. It comes back until Home AI runs or the person cancels. */
  static void Ask(bool taken) {
    string note = "";
    while (true) {
      var l = taken ? Holders(Port) : new List<Holder>(); int choice = 0, to = FreePort(); choice = PortWindow(taken, l, note, ref to);
      if (choice == 0 || Halt) return;
      if (choice == 1) { note = Close(l); if (Halt) return; if (note != "") continue; if (Start()) { Ready(false, false); return; } if (Halt) return; note = "The program was closed, but Home AI still did not start. It may have started again by itself. Use another port."; taken = true; continue; }
      if (to == Port && Up() && !Foreign()) return;
      if (to != Port && !IsFree(to)) { note = "Port " + to + " is used too. Choose another one."; continue; }
      Run("stop", 20000); if (Halt) return; ForceEnd(); if (Up() && !Foreign()) { note = "Home AI could not be stopped, so the port was not changed."; continue; }
      int old = Port; SetPort(to); if (Start()) { Ready(false, old != to); return; } if (Halt) return;
      SetPort(old); taken = !IsFree(old); note = "Home AI did not start on port " + to + ". The port is " + old + " again."; if (!taken) Start();
    }
  }
  static void SetPort(int to) {
    Directory.CreateDirectory(Path.GetDirectoryName(PortFile)); File.WriteAllText(PortFile, to.ToString());
    if (Environment.GetEnvironmentVariable("HOMEAI_PORT") != null) Environment.SetEnvironmentVariable("HOMEAI_PORT", to.ToString()); // the server gets it from us
  }
  /** Closes only what the window named, and only if it still holds the port. Gives back what went wrong. */
  static string Close(List<Holder> shown) {
    int port = Port; foreach (var h in Holders(port)) if (h.Folder != null && shown.Exists(delegate (Holder x) { return x.Folder == h.Folder; })) CloseOther(h); else if (h.Ours) ForceEnd();
    var ids = new List<int>(); foreach (var h in Holders(port)) if (!h.Fixed && shown.Exists(delegate (Holder x) { return x.Id == h.Id && x.Name == h.Name; })) ids.Add(h.Id);
    string rest = ""; foreach (int id in ids) try { using (var p = Process.GetProcessById(id)) p.Kill(); } catch (ArgumentException) { } catch (InvalidOperationException) { } catch (System.ComponentModel.Win32Exception) { rest += " /PID " + id; }
    if (rest != "") try { using (var p = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "taskkill.exe"), "/F" + rest) { UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden })) p.WaitForExit(15000); } catch (System.ComponentModel.Win32Exception) { return "Windows needs your yes to close this program. Nothing was changed."; }
    for (int n = 0; n < 20; n++) { if (IsFree(port)) return ""; Thread.Sleep(250); }
    return "Port " + port + " is still used. The program could not be closed, or it started again by itself. Use another port.";
  }
  /** Another Home AI: the polite way, so its data stays whole. Then its icon, which would start it again. */
  static void CloseOther(Holder h) {
    try { var i = new ProcessStartInfo(Path.Combine(h.Folder, @"runtime\node.exe"), "\"" + Path.Combine(h.Folder, @"src\main.js") + "\" stop") { WorkingDirectory = h.Folder, UseShellExecute = false, CreateNoWindow = true }; i.EnvironmentVariables["HOMEAI_PORT"] = Port.ToString(); using (var p = Process.Start(i)) if (!p.WaitForExit(20000)) p.Kill(); } catch { }
    foreach (var p in Process.GetProcessesByName("Home AI")) using (p) if (Same(p.Id, Path.Combine(h.Folder, "Home AI.exe"))) try { p.Kill(); } catch { }
    int id; try { if (int.TryParse(File.ReadAllText(Path.Combine(h.Folder, @"data\home-ai.pid")).Trim(), out id) && Same(id, Path.Combine(h.Folder, @"runtime\node.exe"))) using (var p = Process.GetProcessById(id)) p.Kill(); } catch { }
  }
  /** 0 cancel, 1 close the other program, 2 use the port in `to`. */
  static int PortWindow(bool taken, List<Holder> l, string note, ref int to) {
    int choice = 0; bool can = l.Count > 0 && l.TrueForAll(delegate (Holder h) { return !h.Fixed; }); var names = new List<string>(); foreach (var h in l) names.Add(h.Folder != null ? h.Name : h.Name + " (number " + h.Id + ")"); string who = string.Join(", ", names.ToArray());
    using (var f = new Form { Text = "Home AI", Icon = icon.Icon, Font = SystemFonts.MessageBoxFont, FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen, TopMost = true, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Padding = new Padding(16), BackColor = SystemColors.Window }) {
      var p = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Dock = DockStyle.Fill }; f.Controls.Add(p);
      Action<string, bool> say = delegate (string t, bool bold) { var x = new Label { Text = t, AutoSize = true, UseMnemonic = false, MaximumSize = new Size(420, 0), Margin = new Padding(3, 3, 3, 10) }; if (bold) x.Font = new Font(f.Font, FontStyle.Bold); p.Controls.Add(x); };
      if (note != "") say(note, true);
      if (taken) {
        say("Port " + Port + " is used by another program, so Home AI cannot start.", note == ""); say(l.Count == 0 ? "Windows does not say which program it is, or keeps this port for itself. Use another port." : can ? "It is used by: " + who + ". Force closing ends it at once, and what is not saved there is lost." : "It is used by: " + who + ". This is a part of Windows and cannot be closed. Use another port.", false);
        var kill = new Button { Text = "Force close it and start Home AI on port " + Port, Enabled = can, AutoSize = true, MinimumSize = new Size(420, 34), Margin = new Padding(3, 3, 3, 12) }; kill.Click += delegate { choice = 1; f.Close(); }; p.Controls.Add(kill);
      } else say("Home AI uses port " + Port + ". On another port, phones and apps need the new address.", note == "");
      var row = new FlowLayoutPanel { AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, WrapContents = false, Margin = new Padding(0, 0, 0, 10) };
      var num = new NumericUpDown { Minimum = 1024, Maximum = 65535, Value = to, Width = 90, Margin = new Padding(3, 7, 8, 3), AccessibleName = "New port" };
      var go = new Button { Text = taken ? "Switch to this port and keep both running" : "Switch to this port", AutoSize = true, MinimumSize = new Size(318, 34) }; go.Click += delegate {
        if (Array.IndexOf(Closed, (int)num.Value) >= 0) { MessageBox.Show(f, "Browsers do not open port " + num.Value + ". Choose another one.", "Home AI"); return; } choice = 2; f.Close(); };
      row.Controls.Add(num); row.Controls.Add(go); p.Controls.Add(row);
      var no = new Button { Text = "Cancel", AutoSize = true, MinimumSize = new Size(100, 30), Anchor = AnchorStyles.Right, DialogResult = DialogResult.Cancel }; p.Controls.Add(no); f.CancelButton = no; f.AcceptButton = go; f.ActiveControl = go;
      f.Shown += delegate { asking = f; f.Activate(); if (quitting) f.Close(); }; if (quitting) return 0; try { f.ShowDialog(); } finally { asking = null; } to = (int)num.Value; return choice;
    }
  }
  static readonly int[] Closed = { 1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080 };

  // ---- phones and other laptops ----
  /** Null when Windows lets others in to our node.exe on this port, else the reason. Windows asks by itself only once for each folder, so its window is no sign of anything. Reading needs no permission. */
  static string Shut() {
    try {
      dynamic fw = Activator.CreateInstance(Type.GetTypeFromProgID("HNetCfg.FwPolicy2")); int now = fw.CurrentProfileTypes, open = 0, shut = 0; string port = Port.ToString();
      foreach (int bit in new[] { 1, 2, 4 }) if ((now & bit) != 0) { if (!(bool)fw.FirewallEnabled[bit]) open |= bit; else if ((bool)fw.BlockAllInboundTraffic[bit]) shut |= bit; }
      foreach (dynamic r in fw.Rules) try {
        if (!(bool)r.Enabled || (int)r.Direction != 1) continue; string app = r.ApplicationName; if (app == null || !string.Equals(Environment.ExpandEnvironmentVariables(app), Node, StringComparison.OrdinalIgnoreCase)) continue;
        int kind = r.Protocol; if (kind != 6 && kind != 256) continue; string ports = kind == 6 ? (string)r.LocalPorts : "*"; if (!string.IsNullOrEmpty(ports) && ports != "*" && Array.IndexOf(ports.Replace(" ", "").Split(','), port) < 0) continue;
        if ((int)r.Action == 1) open |= (int)r.Profiles; else shut |= (int)r.Profiles;
      } catch { }
      if ((now & open & ~shut) != 0) return null;
      return (now & 3) == 0 && (now & 4) != 0 ? "public" : "closed";
    } catch { return null; } // not known: say nothing wrong
  }
  static void Look() { shut = Shut(); }
  /** In front of all windows: the browser opens at the same time and would hide it. */
  static DialogResult Tell(string text, MessageBoxButtons b, MessageBoxIcon i) { using (var top = new Form { TopMost = true, ShowInTaskbar = false, StartPosition = FormStartPosition.CenterScreen, FormBorderStyle = FormBorderStyle.None, Opacity = 0, Size = new Size(1, 1) }) { top.Show(); top.Activate(); return MessageBox.Show(top, text, "Home AI", b, i); } }
  /** Opens the way for others, after a yes here and one from Windows. `asked` is false when Home AI brings it up by itself: then once for each folder, port and reason. */
  static void LetIn(bool asked) {
    Look(); string why = shut; if (why == null) { if (asked) Tell("Windows lets phones and other laptops in already.\n\nThe address for them: " + Address() + "\n\nIf it still does not open there: is the phone in the same Wi-Fi, and does another protection program on this laptop block it?", MessageBoxButtons.OK, MessageBoxIcon.Information); return; }
    if (!asked) using (var k = Registry.CurrentUser.CreateSubKey(ASKED)) { string id = "let in " + why + " " + Port + " " + Root.ToLowerInvariant(); if (k.GetValue(id) != null) return; k.SetValue(id, 1); }
    if (Tell("Windows does not let phones and other laptops in to Home AI yet.\n\n" + (why == "public" ? "Windows calls the network of this laptop “Public”. Is it your own home network? Yes sets it to “Private” and lets devices in it use Home AI. Choose No in a café, a hotel or an office." : "Shall devices in your home network use Home AI?") + "\n\nWindows then asks for your permission. You can also do this later from the icon beside the clock.", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
    try { using (var p = Process.Start(new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(Root, "setup.ps1") + "\" -Port " + Port + " -Quiet" + (why == "public" ? " -Private" : "")) { UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden })) p.WaitForExit(60000); }
    catch (System.ComponentModel.Win32Exception) { Tell("Nothing was changed, because Windows did not get your yes.\n\nYou can do it later: the icon beside the clock, “Let phones and other laptops in”.", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
    Look(); if (shut == null) Tell("Done. Phones and other laptops can open Home AI now:\n\n" + Address(), MessageBoxButtons.OK, MessageBoxIcon.Information);
    else Tell("Windows still does not let others in. Perhaps this laptop is managed by a company, or another protection program decides here.", MessageBoxButtons.OK, MessageBoxIcon.Warning);
  }
  /** Once on each laptop. */
  static void FirstTime() {
    using (var k = Registry.CurrentUser.CreateSubKey(ASKED)) { string id = "asked " + Root.ToLowerInvariant(); if (k.GetValue(id) != null) return; k.SetValue(id, 1); }
    if (!IsAuto() && Tell("Shall Home AI start by itself when you sign in to Windows?", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes) { Auto(true); ui.Post(delegate { auto.Checked = true; }, null); }
  }
  /** Why the server did not start, in its own words: a file that is missing after copying, a node.exe that this laptop refuses, or the newest line of the log. */
  static string Why() {
    try {
      using (var p = Process.Start(new ProcessStartInfo(Node, "\"" + Server + "\" status") { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true })) {
        var t = p.StandardError.ReadToEndAsync(); if (!p.WaitForExit(15000)) { p.Kill(); return "Node.js does not answer."; }
        if (p.ExitCode != 0) { foreach (var l in t.Result.Split('\n')) if (l.IndexOf("Error") >= 0) return l.Trim() + "\n\nPerhaps not everything was copied. Copy the whole folder again."; return "Node.js ended with the number 0x" + p.ExitCode.ToString("X") + "."; }
      }
      string f = Path.Combine(Root, @"logs\errors.log"); if (File.Exists(f) && File.GetLastWriteTime(f) > DateTime.Now.AddMinutes(-2)) { string last = ""; foreach (var l in File.ReadAllLines(f)) if (Regex.IsMatch(l, @"^\d{4}-\d\d-\d\dT")) last = l; if (last != "") return last; }
    } catch (Exception e) { return "This laptop does not run runtime\\node.exe: " + e.Message; }
    return "Look into the folder “logs” beside Home AI.exe.";
  }
}
