// Reset.exe: brings a Home AI that does not work back into order. Two ways: only the network and the settings, or everything from the beginning.
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.IO; using System.Text; using System.Threading; using System.Windows.Forms; using Microsoft.Win32;
[assembly: System.Reflection.AssemblyTitle("Reset Home AI")] [assembly: System.Reflection.AssemblyProduct("Home AI")] [assembly: System.Reflection.AssemblyVersion("1.0.0.0")]
static class Reset {
  static readonly string Root = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\'), Node = Path.Combine(Root, @"runtime\node.exe"), Server = Path.Combine(Root, @"src\main.js"), Tray = Path.Combine(Root, "Home AI.exe");
  static Form form; static Label state; static Button soft, hard; static CheckBox sure; static bool works;

  [STAThread] static void Main() {
    Application.EnableVisualStyles(); bool first;
    using (var one = new Mutex(true, @"Local\HomeAI-reset-" + Root.ToLowerInvariant().Replace('\\', '/'), out first)) {
      if (!first) return;
      if (!File.Exists(Node) || !File.Exists(Server) || !File.Exists(Tray)) { MessageBox.Show("Reset.exe must be in the folder of Home AI, and some files are missing there. Copy the whole folder again.", "Reset Home AI", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
      form = new Form { Text = "Reset Home AI", Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath), Font = SystemFonts.MessageBoxFont, FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, StartPosition = FormStartPosition.CenterScreen, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Padding = new Padding(16), BackColor = SystemColors.Window };
      var p = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, Dock = DockStyle.Fill }; form.Controls.Add(p);
      Text(p, "Reset network and settings", true); Text(p, "Try this first. It closes Home AI, goes back to port 8787, forgets what Windows was told about the network, and sets the settings to how they came. Then Home AI starts and asks again.\n\nUsers, chats, keys and models stay.", false);
      soft = Press(p, "Reset network and settings"); soft.Click += delegate { Go(false); };
      Text(p, "Hard reset", true); Text(p, "Everything from the beginning, also the network. All users, chats, keys and settings are gone from Home AI, and you make a new owner account.\n\nThe old data is moved into the folder “backups”, so it can be brought back. Delete it there yourself if nobody may have it. Downloaded models stay.", false);
      sure = new CheckBox { Text = "Yes, remove all users, chats and keys", AutoSize = true, Margin = new Padding(6, 0, 3, 8) }; p.Controls.Add(sure);
      hard = Press(p, "Hard reset"); hard.Enabled = false; hard.Click += delegate { Go(true); }; sure.CheckedChanged += delegate { hard.Enabled = sure.Checked && !works; };
      state = Text(p, "Windows asks for your permission once.", false);
      form.FormClosing += delegate (object o, FormClosingEventArgs e) { if (works && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; }; // half a reset is worse than none
      Application.Run(form);
    }
  }
  static Label Text(Control p, string t, bool bold) { var x = new Label { Text = t, AutoSize = true, UseMnemonic = false, MaximumSize = new Size(440, 0), Margin = new Padding(3, 3, 3, 10) }; if (bold) x.Font = new Font(form.Font.FontFamily, form.Font.Size + 2, FontStyle.Bold); p.Controls.Add(x); return x; }
  static Button Press(Control p, string t) { var b = new Button { Text = t, AutoSize = true, MinimumSize = new Size(440, 34), Margin = new Padding(3, 0, 3, 22) }; p.Controls.Add(b); return b; }
  static void Say(string t) { form.BeginInvoke((ThreadStart)delegate { state.Text = t; }); }

  static void Go(bool all) {
    if (works) return; works = true; soft.Enabled = hard.Enabled = sure.Enabled = false;
    new Thread(delegate () {
      string bad = "", note = "";
      try {
        Say("Closing Home AI"); CloseAll();
        Say(all ? "Putting the old data aside" : "Setting the settings back"); string said; if (Run(all ? "reset everything" : "reset settings", 240000, out said) != 0) bad = said != "" ? said : "The reset did not finish."; else note = said;
        if (bad == "") { Say("Resetting the network. Windows may ask you now."); if (!Network()) note += "\n\nWindows did not get your yes, so what it knows about the network stayed as it was."; Forget(all); }
      } catch (Exception e) { bad = e.Message; }
      form.BeginInvoke((ThreadStart)delegate {
        works = false;
        if (bad != "") { state.Text = "It did not work."; MessageBox.Show(form, bad + (all ? "" : "\n\nIf this comes again, use the hard reset."), "Reset Home AI", MessageBoxButtons.OK, MessageBoxIcon.Warning); soft.Enabled = sure.Enabled = true; hard.Enabled = sure.Checked; return; }
        state.Text = "Done."; MessageBox.Show(form, note.Trim() + "\n\nHome AI starts now. If Windows asks whether Node.js may use the network, press Allow.", "Reset Home AI", MessageBoxButtons.OK, MessageBoxIcon.Information);
        try { Process.Start(new ProcessStartInfo(Tray) { WorkingDirectory = Root, UseShellExecute = false }); } catch (Exception e) { MessageBox.Show(form, "Home AI could not be started: " + e.Message, "Reset Home AI"); } form.Close();
      });
    }) { IsBackground = true }.Start();
  }
  static bool Is(Process p, string file) { try { return string.Equals(p.MainModule.FileName, file, StringComparison.OrdinalIgnoreCase); } catch { return false; } }
  /** Only the programs of this folder. */
  static void CloseAll() {
    foreach (var p in Process.GetProcessesByName("Home AI")) using (p) if (Is(p, Tray)) { p.Kill(); p.WaitForExit(5000); }
    string s; Run("stop", 20000, out s);
    foreach (var p in Process.GetProcessesByName("node")) using (p) if (Is(p, Node)) using (var k = Process.Start(new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "taskkill.exe"), "/F /T /PID " + p.Id) { UseShellExecute = false, CreateNoWindow = true })) k.WaitForExit(5000);
    for (int n = 0; n < 20; n++) { bool left = false; foreach (var p in Process.GetProcessesByName("node")) using (p) left |= Is(p, Node); if (!left) return; Thread.Sleep(250); }
    throw new Exception("Home AI could not be closed. Restart the laptop and try again.");
  }
  static int Run(string what, int most, out string said) {
    using (var p = Process.Start(new ProcessStartInfo(Node, "\"" + Server + "\" " + what) { WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 })) {
      var o = p.StandardOutput.ReadToEndAsync(); var e = p.StandardError.ReadToEndAsync(); if (!p.WaitForExit(most)) { try { p.Kill(); } catch { } said = "It took too long."; return 1; }
      said = o.Wait(2000) ? o.Result.Trim() : ""; if (p.ExitCode != 0 && said == "" && e.Wait(2000)) foreach (var l in e.Result.Split('\n')) if (l.IndexOf("Error") >= 0) { said = l.Trim(); break; } return p.ExitCode;
    }
  }
  /** Takes every answer about our node.exe out of the firewall. Then Windows, or Home AI itself, asks anew. */
  static bool Network() {
    if (Environment.GetEnvironmentVariable("HOMEAI_NO_ADMIN") == "1") return true; // for our own test
    try { using (var p = Process.Start(new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -File \"" + Path.Combine(Root, "setup.ps1") + "\" -Quiet -Forget") { UseShellExecute = true, Verb = "runas", WindowStyle = ProcessWindowStyle.Hidden })) return p.WaitForExit(90000) && p.ExitCode == 0; } catch (System.ComponentModel.Win32Exception) { return false; }
  }
  /** What Home AI.exe asked already in this folder. */
  static void Forget(bool all) {
    string me = Root.ToLowerInvariant(); using (var k = Registry.CurrentUser.OpenSubKey(@"Software\HomeAI", true)) if (k != null) foreach (var n in k.GetValueNames()) if (n.EndsWith(" " + me)) k.DeleteValue(n, false);
    if (all) using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Run", true)) if (k != null && (k.GetValue("HomeAI") as string ?? "").IndexOf("\"" + Tray + "\"", StringComparison.OrdinalIgnoreCase) >= 0) k.DeleteValue("HomeAI", false);
  }
}
