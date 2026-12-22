//go:build !windows

package engine

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// sandbox is an isolated home whose PATH holds only the programs the stand-in
// scripts need.
func sandbox(t *testing.T) Env {
	t.Helper()
	root := t.TempDir()
	home, bin := filepath.Join(root, "home"), filepath.Join(root, "bin")
	for _, dir := range []string{home, bin} {
		if err := os.Mkdir(dir, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"sh", "mkdir", "rmdir", "chmod", "cat", "sleep", "rm"} {
		real, err := exec.LookPath(name)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(real, filepath.Join(bin, name)); err != nil {
			t.Fatal(err)
		}
	}
	scripts, err := filepath.Abs("../../testdata/scripts")
	if err != nil {
		t.Fatal(err)
	}
	return Env{
		Home: home, Path: bin, OS: "linux", Arch: "amd64", Scripts: scripts,
		Vars: []string{"HOME=" + home, "PATH=" + bin},
	}
}

func touch(t *testing.T, env Env, names ...string) {
	t.Helper()
	for _, n := range names {
		if err := os.WriteFile(filepath.Join(env.Home, n), nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
}

func calls(env Env) string {
	b, _ := os.ReadFile(filepath.Join(env.Home, "calls.log"))
	return string(b)
}

// finish runs the steps and returns the last event of each.
func finish(t *testing.T, s State, c Choice) map[string]Event {
	t.Helper()
	last := map[string]Event{}
	Run(context.Background(), Plan(s, c), func(e Event) { last[e.Step] = e })
	return last
}

var everything = Choice{Tools: Tools, Clients: Clients}

func TestInstallEverythingThenAgain(t *testing.T) {
	env := sandbox(t)
	s := Detect(context.Background(), env)
	for _, tool := range Tools {
		if s.Tools[tool].Installed || s.Tools[tool].OnPath {
			t.Fatalf("%s: %+v", tool, s.Tools[tool])
		}
	}
	if dirs := s.MissingPath(Tools); !slices.Equal(dirs, []string{filepath.Join(env.Home, ".local/bin")}) {
		t.Fatalf("missing PATH: %v", dirs)
	}
	for id, e := range finish(t, s, everything) {
		if e.State != Done {
			t.Errorf("%s: %s %s", id, e.State, e.Line)
		}
	}
	log := calls(env)
	for _, want := range []string{
		"install-script hypercompact skip=1", "install-script hypercoop skip=1",
		"hypercomp install opencode --scope user",
		"hypercoop setup --global --target agy", "hypercoop init --global --target opencode",
	} {
		if !strings.Contains(log, want) {
			t.Errorf("missing call %q in\n%s", want, log)
		}
	}
	for _, not := range []string{"overlap", "--force", "init --global --target agy"} {
		if strings.Contains(log, not) {
			t.Errorf("unexpected %q in\n%s", not, log)
		}
	}

	// Found in the install directory although it is not in PATH.
	s = Detect(context.Background(), env)
	if got := s.Tools[Compact]; !got.Installed || got.Version != "v1.1.0" || got.OnPath {
		t.Fatalf("compact: %+v", got)
	}
	if got := s.Tools[Coop]; !got.Installed || got.Version != "2.0.0" {
		t.Fatalf("coop: %+v", got)
	}
	for _, id := range ids(Plan(s, everything)) {
		if strings.HasPrefix(id, "install:") {
			t.Errorf("installed tool has step %s", id)
		}
	}
}

func TestDetectClients(t *testing.T) {
	env := sandbox(t)
	if err := os.WriteFile(filepath.Join(env.Path, "codex"), nil, 0o700); err != nil {
		t.Fatal(err)
	}
	s := Detect(context.Background(), env)
	if !s.Clients[Codex] || s.Clients[Claude] || s.Clients[Agy] || s.Clients[OpenCode] {
		t.Fatalf("clients: %v", s.Clients)
	}
}

func TestFailureStopsOnlyDependents(t *testing.T) {
	env := sandbox(t)
	touch(t, env, "fail-install-coop", "fail-compact-codex")
	s := Detect(context.Background(), env)
	last := finish(t, s, Choice{Tools: Tools, Clients: []Client{Claude, Codex, OpenCode}})
	want := map[string]Status{
		"install:compact": Done, "install:coop": Failed,
		"setup:compact:claude": Done, "verify:compact:claude": Done,
		"setup:compact:codex": Failed, "verify:compact:codex": Skipped,
		"setup:compact:opencode": Done, "verify:compact:opencode": Done,
		"setup:coop:claude": Skipped, "init:coop:claude": Skipped, "verify:coop:claude": Skipped,
	}
	for id, state := range want {
		if last[id].State != state {
			t.Errorf("%s: %s %q, want %s", id, last[id].State, last[id].Line, state)
		}
	}
}

func TestDifferingFiles(t *testing.T) {
	env := sandbox(t)
	touch(t, env, "differs", "preserved")
	last := finish(t, Detect(context.Background(), env), Choice{Tools: []Tool{Coop}, Clients: []Client{Claude}})
	setup, in := last["setup:coop:claude"], last["init:coop:claude"]
	if setup.State != Done || !strings.Contains(setup.Line, "mcpServers.hypercoop.command") ||
		!strings.HasSuffix(setup.Line, "hypercoop setup --global --target claude --force") {
		t.Errorf("setup: %+v", setup)
	}
	if in.State != Failed || !strings.HasSuffix(in.Line, "hypercoop init --global --target claude --force") {
		t.Errorf("init: %+v", in)
	}
	if last["verify:coop:claude"].State != Skipped {
		t.Errorf("verify: %+v", last["verify:coop:claude"])
	}
}

func TestVerifyFails(t *testing.T) {
	env := sandbox(t)
	s := Detect(context.Background(), env)
	steps := Plan(s, Choice{Tools: Tools, Clients: []Client{Claude}})
	// Forget the registrations after setup, so only verification can notice.
	last := map[string]Event{}
	Run(context.Background(), steps, func(e Event) {
		last[e.Step] = e
		if e.State == Running && strings.HasPrefix(e.Step, "verify:") {
			os.Remove(filepath.Join(env.Home, "compact-claude"))
			os.Remove(filepath.Join(env.Home, "coop-claude"))
		}
	})
	for _, id := range []string{"verify:compact:claude", "verify:coop:claude"} {
		if last[id].State != Failed {
			t.Errorf("%s: %+v", id, last[id])
		}
	}
}

func TestInterruptStopsTheProcessTree(t *testing.T) {
	env := sandbox(t)
	touch(t, env, "hang")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	s := Detect(ctx, env)
	last := map[string]Event{}
	start := time.Now()
	Run(ctx, Plan(s, Choice{Tools: []Tool{Coop}, Clients: []Client{Claude}}), func(e Event) {
		last[e.Step] = e
		if e.Line == "hanging" {
			cancel()
		}
	})
	if took := time.Since(start); took > 10*time.Second {
		t.Fatalf("took %v", took)
	}
	if last["install:coop"].State != Failed || last["setup:coop:claude"].State != Skipped {
		t.Errorf("events: %+v", last)
	}
	b, err := os.ReadFile(filepath.Join(env.Home, "child.pid"))
	if err != nil {
		t.Fatal(err)
	}
	pid, _ := strconv.Atoi(strings.TrimSpace(string(b)))
	// The killed child may stay a zombie until init reaps it.
	for range 100 {
		stat, err := os.ReadFile("/proc/" + strconv.Itoa(pid) + "/stat")
		if syscall.Kill(pid, 0) != nil || (err == nil && strings.Contains(string(stat), ") Z ")) {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatalf("child %d is still running", pid)
}
