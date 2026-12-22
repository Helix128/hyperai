package engine

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

// sandbox is an isolated profile whose PATH holds only PowerShell.
func sandbox(t *testing.T) Env {
	t.Helper()
	home := t.TempDir()
	fake := filepath.Join(t.TempDir(), "fake.exe")
	if out, err := exec.Command("go", "build", "-o", fake, "../../testdata/fake/main.go").CombinedOutput(); err != nil {
		t.Fatalf("%v\n%s", err, out)
	}
	scripts, err := filepath.Abs("../../testdata/scripts")
	if err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(os.Getenv("SystemRoot"), "System32", "WindowsPowerShell", "v1.0")
	return Env{
		Home: home, Path: path, OS: "windows", Arch: "amd64", Scripts: scripts,
		Vars: append(os.Environ(), "USERPROFILE="+home, "LOCALAPPDATA="+filepath.Join(home, "AppData", "Local"),
			"HYPERCOOP_INSTALL_DIR=", "HYPERCOOP_HOME=", "FAKE_TOOL="+fake),
	}
}

func touch(t *testing.T, env Env, name string) {
	t.Helper()
	if err := os.WriteFile(filepath.Join(env.Home, name), nil, 0o600); err != nil {
		t.Fatal(err)
	}
}

func read(env Env, name string) string {
	b, _ := os.ReadFile(filepath.Join(env.Home, name))
	return strings.TrimSpace(string(b))
}

var claude = Choice{Tools: Tools, Clients: []Client{Claude}}

// finish runs the steps and returns the last event of each.
func finish(env Env) map[string]Event {
	last := map[string]Event{}
	Run(context.Background(), Plan(Detect(context.Background(), env), claude), func(e Event) { last[e.Step] = e })
	return last
}

func TestWindowsInstallAndSetUp(t *testing.T) {
	env := sandbox(t)
	for id, e := range finish(env) {
		if e.State != Done {
			t.Errorf("%s: %s %s", id, e.State, e.Line)
		}
	}
	if got := read(env, "install-compact.log"); got != "skip=True" {
		t.Errorf("compact script: %q", got)
	}
	if got := read(env, "install-coop.log"); got != "skip=1" {
		t.Errorf("coop script: %q", got)
	}
	log := read(env, "calls.log")
	for _, want := range []string{
		"hypercomp install claude --scope user",
		"hypercoop setup --global --target claude", "hypercoop init --global --target claude",
	} {
		if !strings.Contains(log, want) {
			t.Errorf("missing call %q in\n%s", want, log)
		}
	}
	s := Detect(context.Background(), env)
	if !s.Tools[Compact].Installed || !s.Tools[Coop].Installed {
		t.Errorf("not detected again: %+v", s.Tools)
	}
}

func TestWindowsFailingStep(t *testing.T) {
	env := sandbox(t)
	touch(t, env, "fail-install-coop")
	last := finish(env)
	for id, want := range map[string]Status{
		"install:coop": Failed, "setup:coop:claude": Skipped,
		"install:compact": Done, "verify:compact:claude": Done,
	} {
		if last[id].State != want {
			t.Errorf("%s: %+v, want %s", id, last[id], want)
		}
	}
}

func TestWindowsCancelStopsTheProcessTree(t *testing.T) {
	env := sandbox(t)
	touch(t, env, "hang")
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	s := Detect(ctx, env)
	last := map[string]Event{}
	Run(ctx, Plan(s, Choice{Tools: []Tool{Coop}}), func(e Event) {
		last[e.Step] = e
		if e.Line == "hanging" {
			cancel()
		}
	})
	if last["install:coop"].State != Failed {
		t.Errorf("events: %+v", last)
	}
	pid, err := strconv.Atoi(read(env, "child.pid"))
	if err != nil {
		t.Fatal(err)
	}
	child, err := os.FindProcess(pid)
	if err != nil {
		return // already gone
	}
	ended := make(chan struct{})
	go func() {
		_, _ = child.Wait()
		close(ended)
	}()
	select {
	case <-ended:
	case <-time.After(5 * time.Second):
		_ = child.Kill()
		t.Fatalf("child %d is still running", pid)
	}
}
