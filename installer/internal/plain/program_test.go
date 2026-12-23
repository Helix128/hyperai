//go:build !windows

// Tests of the built program.
package plain_test

import (
	"bufio"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

var program string

func TestMain(m *testing.M) {
	dir, err := os.MkdirTemp("", "hyperai-test-")
	if err != nil {
		panic(err)
	}
	program = filepath.Join(dir, "hyperai")
	build := exec.Command("go", "build", "-o", program, "../..")
	build.Stderr = os.Stderr
	if err := build.Run(); err != nil {
		panic(err)
	}
	code := m.Run()
	os.RemoveAll(dir)
	os.Exit(code)
}

type box struct{ home, bin, scripts string }

func newBox(t *testing.T) box {
	t.Helper()
	root := t.TempDir()
	b := box{home: filepath.Join(root, "home"), bin: filepath.Join(root, "bin")}
	for _, dir := range []string{b.home, b.bin} {
		if err := os.Mkdir(dir, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"sh", "mkdir", "rmdir", "chmod", "cat", "sleep", "rm"} {
		real, err := exec.LookPath(name)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(real, filepath.Join(b.bin, name)); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(b.bin, "claude"), nil, 0o700); err != nil {
		t.Fatal(err)
	}
	b.scripts, _ = filepath.Abs("../../testdata/scripts")
	return b
}

func (b box) command(args ...string) *exec.Cmd {
	cmd := exec.Command(program, append([]string{"--scripts", b.scripts}, args...)...)
	cmd.Env = []string{"HOME=" + b.home, "PATH=" + b.bin}
	return cmd
}

func (b box) run(t *testing.T, args ...string) (int, string) {
	t.Helper()
	out, err := b.command(args...).CombinedOutput()
	var exit *exec.ExitError
	if errors.As(err, &exit) {
		return exit.ExitCode(), string(out)
	}
	if err != nil {
		t.Fatal(err)
	}
	return 0, string(out)
}

func (b box) untouched(t *testing.T) {
	t.Helper()
	if entries, _ := os.ReadDir(b.home); len(entries) != 0 {
		t.Errorf("the home directory changed: %v", entries)
	}
}

func has(t *testing.T, out string, wants ...string) {
	t.Helper()
	for _, w := range wants {
		if !strings.Contains(out, w) {
			t.Errorf("missing %q in:\n%s", w, out)
		}
	}
}

func TestWrongUse(t *testing.T) {
	b := newBox(t)
	for _, args := range [][]string{
		{"--nope"}, {"extra"}, {"--tools"}, {"--tools", ""}, {"--tools", "compact,x"},
		{"--clients", "all"}, {"--clients", ""}, {"--yes=maybe"},
	} {
		if code, out := b.run(t, args...); code != 2 {
			t.Errorf("%q: exit %d\n%s", args, code, out)
		}
	}
	b.untouched(t)
}

func TestHelp(t *testing.T) {
	b := newBox(t)
	code, out := b.run(t, "--help")
	if code != 0 {
		t.Errorf("exit %d", code)
	}
	has(t, out, "--tools", "--clients", "--action", "--dry-run", "--yes", "--scripts")
}

func TestPlanOnly(t *testing.T) {
	b := newBox(t)
	for args, want := range map[string]int{"": 2, "--dry-run": 0, "--dry-run --yes": 0} {
		code, out := b.run(t, strings.Fields(args)...)
		if code != want {
			t.Errorf("%q: exit %d, want %d\n%s", args, code, want, out)
		}
		has(t, out, "Plan", "Clients: Claude Code", "1. Install Hypercompact", "setup --global --target claude",
			"Hypercompact uses the shared settings files instead", "Hypercoop uses the shared settings files and CLAUDE.md instead")
		if strings.Contains(out, "Codex CLI") {
			t.Errorf("a client that was not found is in the plan:\n%s", out)
		}
	}
	b.untouched(t)
}

func TestInstall(t *testing.T) {
	b := newBox(t)
	code, out := b.run(t, "--yes")
	if code != 0 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	has(t, out, "Hypercompact: installed", "Claude Code: ready", "is not in PATH",
		"Restart Claude Code.", "hypercomp update", "hypercoop update")
	if strings.Index(out, "is not in PATH") > strings.Index(out, "Hypercompact: installed") {
		t.Error("the PATH warning does not come first in the result")
	}
	code, out = b.run(t, "--yes", "--tools", "coop", "--clients", "agy")
	if code != 0 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	has(t, out, "Hypercoop: already installed, version 2.0.0", "Antigravity: ready", "hypercoop init --target agy")
	if strings.Contains(out, "Install Hypercoop") || strings.Contains(out, "Hypercompact: already") {
		t.Errorf("unexpected steps:\n%s", out)
	}
}

func TestFailedStepExits1(t *testing.T) {
	b := newBox(t)
	if err := os.WriteFile(filepath.Join(b.home, "fail-install-coop"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	code, out := b.run(t, "--yes")
	if code != 1 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	has(t, out, "| Checksum mismatch", "Hypercoop: not installed", "Claude Code: not set up",
		"Hypercompact: installed", "Claude Code: ready",
		"Install Hypercoop: curl -fsSL https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install.sh")
}

func TestInterruptExits130(t *testing.T) {
	b := newBox(t)
	if err := os.WriteFile(filepath.Join(b.home, "hang"), nil, 0o600); err != nil {
		t.Fatal(err)
	}
	cmd := b.command("--yes", "--tools", "coop")
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	lines := bufio.NewScanner(stdout)
	for lines.Scan() {
		if strings.Contains(lines.Text(), "running: Install Hypercoop") {
			break
		}
	}
	if err := cmd.Process.Signal(syscall.SIGINT); err != nil {
		t.Fatal(err)
	}
	for lines.Scan() {
	}
	var exit *exec.ExitError
	if err := cmd.Wait(); !errors.As(err, &exit) || exit.ExitCode() != 130 {
		t.Fatalf("got %v, want exit 130", err)
	}
}

// hanging starts an install whose hypercoop script hangs, in its own process
// group, and returns once the script has started its child.
func hanging(t *testing.T, b box) (*exec.Cmd, io.Closer, int) {
	t.Helper()
	cmd := b.command("--yes")
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		t.Fatal(err)
	}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	var pid int
	for range 500 {
		data, _ := os.ReadFile(filepath.Join(b.home, "child.pid"))
		if pid, err = strconv.Atoi(strings.TrimSpace(string(data))); err == nil {
			t.Cleanup(func() { _ = syscall.Kill(pid, syscall.SIGKILL) })
			return cmd, stdout, pid
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("the script did not start")
	return nil, nil, 0
}

func exits130AndStops(t *testing.T, cmd *exec.Cmd, child int) {
	t.Helper()
	var exit *exec.ExitError
	if err := cmd.Wait(); !errors.As(err, &exit) || exit.ExitCode() != 130 {
		t.Errorf("got %v, want exit 130", err)
	}
	for range 100 {
		stat, err := os.ReadFile("/proc/" + strconv.Itoa(child) + "/stat")
		if syscall.Kill(child, 0) != nil || (err == nil && strings.Contains(string(stat), ") Z ")) {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Errorf("child %d is still running", child)
}

// Ctrl+C on `hyperai --yes | tee log` also ends the reader.
func TestInterruptWithClosedOutput(t *testing.T) {
	b := newBox(t)
	touch(t, b, "hang")
	cmd, stdout, child := hanging(t, b)
	stdout.Close()
	if err := syscall.Kill(-cmd.Process.Pid, syscall.SIGINT); err != nil {
		t.Fatal(err)
	}
	exits130AndStops(t, cmd, child)
}

func TestClosedOutputStops(t *testing.T) {
	b := newBox(t)
	// Hypercompact finishes while Hypercoop hangs, so the installer writes again.
	touch(t, b, "hang", "slow-compact")
	cmd, stdout, child := hanging(t, b)
	stdout.Close()
	exits130AndStops(t, cmd, child)
}

func TestResultShowsForceCommand(t *testing.T) {
	b := newBox(t)
	touch(t, b, "differs", "preserved")
	code, out := b.run(t, "--yes", "--tools", "coop", "--clients", "claude")
	_, result, found := strings.Cut(out, "\nResult\n")
	if code != 1 || !found {
		t.Fatalf("exit %d\n%s", code, out)
	}
	has(t, result, "hypercoop init --global --target claude --force",
		"hypercoop setup --global --target claude --force")
}

func TestRelativeHome(t *testing.T) {
	b := newBox(t)
	cmd := b.command("--yes")
	cmd.Dir = t.TempDir()
	cmd.Env = []string{"HOME=rel", "PATH=" + b.bin}
	out, _ := cmd.CombinedOutput()
	if code := cmd.ProcessState.ExitCode(); code != 2 {
		t.Errorf("exit %d\n%s", code, out)
	}
	if entries, _ := os.ReadDir(cmd.Dir); len(entries) != 0 {
		t.Errorf("wrote under the current directory: %v", entries)
	}
}

func TestNoisyCheckIsCleaned(t *testing.T) {
	b := newBox(t)
	touch(t, b, "noisy-status")
	code, out := b.run(t, "--yes", "--tools", "compact")
	if code != 1 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	if strings.ContainsAny(out, "\x1b\a") {
		t.Errorf("escapes in plain output:\n%q", out)
	}
	has(t, out, "    | warn one\n", "    | warn three\n", "    | last line\n")
}

func touch(t *testing.T, b box, names ...string) {
	t.Helper()
	for _, n := range names {
		if err := os.WriteFile(filepath.Join(b.home, n), nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
}

func TestActions(t *testing.T) {
	b := newBox(t)
	// Nothing is installed, so there is nothing to do.
	for _, action := range []string{"update", "repair", "uninstall"} {
		code, out := b.run(t, "--action", action)
		if code != 0 {
			t.Errorf("%s: exit %d\n%s", action, code, out)
		}
		has(t, out, "Hypercompact: not installed, skipped", "Nothing was changed")
	}
	b.untouched(t)
	if code, out := b.run(t, "--action", "purge"); code != 2 {
		t.Errorf("exit %d\n%s", code, out)
	}

	if code, out := b.run(t, "--yes", "--clients", "claude,codex"); code != 0 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	check := func(args string, code int, wants ...string) string {
		t.Helper()
		got, out := b.run(t, strings.Fields(args)...)
		if got != code {
			t.Fatalf("%s: exit %d, want %d\n%s", args, got, code, out)
		}
		has(t, out, wants...)
		return out
	}
	out := check("--action update --yes", 0, "Hypercompact: updated", "Hypercoop: updated", "Codex CLI: ready")
	if strings.Contains(out, "Update Hypercoop with") {
		t.Errorf("update advice after an update:\n%s", out)
	}
	// A failed update leaves the clients as they were.
	for _, tool := range []string{"compact", "coop"} {
		fail := filepath.Join(b.home, "fail-update-"+tool)
		if err := os.WriteFile(fail, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		out = check("--action update --yes --tools "+tool, 1, "not updated, still version", "Claude Code: not changed", "Codex CLI: not changed")
		if strings.Contains(out, "not set up") {
			t.Errorf("a client that is set up reads as not set up:\n%s", out)
		}
		os.Remove(fail)
	}
	check("--action update --clients claude", 2, "--clients does not apply to --action update")
	// A client left out of --clients stays.
	out = check("--action repair --clients claude --yes", 0, "Hypercoop: repaired")
	if strings.Contains(out, "Remove ") {
		t.Errorf("a removal is planned:\n%s", out)
	}
	check("--action uninstall --dry-run", 0, "Removes: ", "kept")
	check("--action uninstall", 2, "Removes: ")
	check("--action uninstall --clients codex --yes", 0, "Codex CLI: removed", "Restart Codex CLI.",
		"Hypercoop: still installed")
	check("--action uninstall --clients codex --yes", 0, "Codex CLI: not set up")
	out = check("--action uninstall --yes", 0, "\nKept\n", "you edited it", "Hypercompact: uninstalled", "Hypercoop: uninstalled", "Restart Claude Code.")
	for _, not := range []string{"not in PATH", "hypercomp update", "hypercoop update"} {
		if strings.Contains(out, not) {
			t.Errorf("unexpected %q in:\n%s", not, out)
		}
	}
}

func TestPlanSaysWhatIsSkippedOrUnchecked(t *testing.T) {
	b := newBox(t)
	if code, out := b.run(t, "--yes", "--tools", "compact"); code != 0 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	touch(t, b, "noisy-status")
	code, out := b.run(t, "--action", "uninstall", "--dry-run")
	if code != 0 {
		t.Fatalf("exit %d\n%s", code, out)
	}
	has(t, out, "Skipped: Hypercoop is not installed.",
		"Hypercompact: could not check which clients are set up.", "(if set up)")
}
