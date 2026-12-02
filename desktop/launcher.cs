// Tiny native launcher for the portable Electron runtime. Keeping the
// Chromium runtime in a separate executable lets us pass --no-sandbox without
// asking the player to use a .cmd, which matters on older Windows and remote
// desktops where Chromium's sandbox cannot initialise.
using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Windows.Forms;

internal static class Launcher
{
    [STAThread]
    private static void Main(string[] args)
    {
        string dir = AppDomain.CurrentDomain.BaseDirectory;
        string core = Path.Combine(dir, "PelicanRoadCore.exe");
        if (!File.Exists(core))
        {
            MessageBox.Show(
                "PelicanRoadCore.exe is missing. Please keep the whole folder together.",
                "鹈鹕再上路",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
            return;
        }

        var psi = new ProcessStartInfo(core)
        {
            WorkingDirectory = dir,
            UseShellExecute = false,
            Arguments = "--no-sandbox" + (args.Length > 0 ? " " + string.Join(" ", args) : ""),
        };
        try
        {
            Process.Start(psi);
        }
        catch (Exception ex)
        {
            try { File.AppendAllText(Path.Combine(dir, "launcher-error.log"), ex + Environment.NewLine, Encoding.UTF8); } catch { }
            MessageBox.Show(
                "Could not start the game.\n\n" + ex.Message,
                "鹈鹕再上路",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error);
        }
    }
}
