// Pseudo-terminal runs that manage installed stand-in tools.
package tui_test

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// startInstalled starts the program where the stand-in install scripts have
// already run. marks are files in the home directory: what is set up and how the
// stand-ins behave.
func startInstalled(t *testing.T, width, height int, marks ...string) *term {
	t.Helper()
	scripts, _ := filepath.Abs("../../testdata/scripts")
	prepare := func(vars []string) {
		for _, name := range []string{"hypercompact.sh", "hypercoop.sh"} {
			cmd := exec.Command("/bin/sh", filepath.Join(scripts, name))
			cmd.Env = vars
			if out, err := cmd.CombinedOutput(); err != nil {
				t.Fatalf("%s: %v\n%s", name, err, out)
			}
		}
	}
	tm := startOn(t, width, height, []string{"HYPERAI_NO_MOTION=1"}, nil, prepare, marks...)
	tm.wait("[Update]")
	return tm
}

const right, enter = "\x1b[C", "\r"

func (tm *term) log(name string) {
	tm.t.Helper()
	tm.t.Logf("%s:\n%s", name, strings.TrimRight(screenOf(tm.output()), "\n"))
}

func (tm *term) calls() string {
	tm.t.Helper()
	data, err := os.ReadFile(filepath.Join(tm.home, "calls.log"))
	if err != nil {
		tm.t.Fatal(err)
	}
	return string(data)
}

func (tm *term) exists(name string) bool {
	_, err := os.Stat(filepath.Join(tm.home, name))
	return err == nil
}

// finishRun waits for the result, closes it and returns what was left in the terminal.
func (tm *term) finishRun(title string) string {
	tm.t.Helper()
	tm.wait(title)
	tm.wait("enter close")
	tm.log("result")
	tm.send(enter)
	code, out := tm.exit()
	if code != 0 {
		tm.t.Errorf("exit %d:\n%s", code, out)
	}
	return out
}

func eachSize(t *testing.T, run func(t *testing.T, width, height int)) {
	for _, size := range [][2]int{{60, 18}, {80, 24}, {120, 40}} {
		t.Run(fmt.Sprintf("%dx%d", size[0], size[1]), func(t *testing.T) { run(t, size[0], size[1]) })
	}
}

func TestUpdateInstalled(t *testing.T) {
	eachSize(t, func(t *testing.T, width, height int) {
		tm := startInstalled(t, width, height, "compact-claude", "coop-claude")
		tm.log("tools")
		tm.send(enter)
		tm.wait("enter update")
		tm.send(enter)
		out := tm.finishRun("✓ Updated")
		has(t, out, "HyperAI: updated.", "updated from version")
		if strings.Contains(out, "Update Hyper") {
			t.Errorf("advice to update what was just updated:\n%s", out)
		}
		has(t, tm.calls(), "hypercomp update", "hypercoop update", "hypercomp install claude")
		if strings.Contains(tm.calls(), "uninstall") {
			t.Errorf("an update uninstalled:\n%s", tm.calls())
		}
	})
}

func TestModifyRemovesAClient(t *testing.T) {
	eachSize(t, func(t *testing.T, width, height int) {
		tm := startInstalled(t, width, height, "compact-claude", "compact-codex", "coop-claude")
		tm.send(right) // repair Hypercompact
		tm.wait("[Repair or modify]")
		tm.send("jlll") // leave Hypercoop as is
		tm.wait("[Leave as is]")
		tm.send(enter)
		tm.wait("found, set up") // Claude Code
		tm.send("j ")
		tm.wait("will be removed")
		tm.log("clients")
		tm.send(enter)
		tm.wait("Remove Hypercompact from Codex CLI?")
		tm.log("review")
		tm.send(enter) // does nothing: a removal needs y
		tm.send("\x1b")
		tm.wait("will be removed")
		if strings.Contains(tm.calls(), "uninstall") {
			t.Fatalf("enter removed something:\n%s", tm.calls())
		}
		tm.send(enter)
		tm.wait("y confirm")
		pressY(tm)
		tm.finishRun("✓ Changes made")
		has(t, tm.calls(), "hypercomp uninstall codex", "hypercomp install claude")
		if tm.exists("compact-codex") || !tm.exists("compact-claude") || !tm.exists(".local/bin/hypercomp") {
			t.Errorf("wrong removal:\n%s", tm.calls())
		}
		if strings.Contains(tm.calls(), "hypercoop setup") {
			t.Errorf("a tool left as is was set up:\n%s", tm.calls())
		}
	})
}

// pressY waits for the review to be on screen long enough to be confirmed.
func pressY(tm *term) {
	tm.t.Helper()
	time.Sleep(300 * time.Millisecond)
	tm.send("y")
}

// uninstallBoth chooses Uninstall for both tools and opens the review.
func uninstallBoth(tm *term) {
	tm.t.Helper()
	tm.send(right + right)
	tm.wait("[Uninstall]")
	tm.send("jll")
	tm.wait("Removes it.")
	tm.send(enter)
	tm.wait("Uninstall Hypercompact and Hypercoop?")
}

func uninstalled(t *testing.T, tm *term) {
	t.Helper()
	pressY(tm)
	out := tm.finishRun("✓ Uninstalled")
	has(t, out, "HyperAI: uninstalled.", "Kept", "you edited it", "Restart Claude Code")
	for _, unwanted := range []string{" update", "not in PATH"} {
		if strings.Contains(out, unwanted) {
			t.Errorf("unwanted %q in:\n%s", unwanted, out)
		}
	}
	if tm.exists(".local/bin/hypercomp") || tm.exists(".local/bin/hypercoop") {
		t.Errorf("a program is left:\n%s", tm.calls())
	}
}

func TestUninstall(t *testing.T) {
	eachSize(t, func(t *testing.T, width, height int) {
		tm := startInstalled(t, width, height, "compact-claude", "coop-claude")
		uninstallBoth(tm)
		tm.log("review")
		uninstalled(t, tm)
		has(t, tm.calls(), "hypercomp uninstall --yes", "hypercoop uninstall --yes")
		has(t, screenOf(tm.output()), "Hypercompact")
	})
}

func TestUninstallUpdatesFirst(t *testing.T) {
	eachSize(t, func(t *testing.T, width, height int) {
		tm := startInstalled(t, width, height, "compact-claude", "coop-claude", "old-coop")
		uninstallBoth(tm)
		tm.wait("Update Hypercoop first")
		tm.log("review")
		uninstalled(t, tm)
		calls := tm.calls()
		update, remove := strings.Index(calls, "hypercoop update"), strings.Index(calls, "hypercoop uninstall")
		if update < 0 || remove < update {
			t.Errorf("not updated first:\n%s", calls)
		}
	})
}

// Everything typed at once stops at the review.
func TestBurstDoesNotRemove(t *testing.T) {
	tm := startInstalled(t, 80, 24, "compact-claude", "coop-claude")
	tm.send(right + right + "jll" + enter + "y")
	tm.wait("Uninstall Hypercompact and Hypercoop?")
	time.Sleep(300 * time.Millisecond)
	tm.send("q")
	code, out := tm.exit()
	if code != 130 {
		t.Errorf("exit %d:\n%s", code, out)
	}
	if !tm.exists(".local/bin/hypercomp") || strings.Contains(tm.calls(), "uninstall") {
		t.Errorf("a burst of keys removed something:\n%s", tm.calls())
	}
}

// A tool that cannot say which clients use it is shown as such, and an update
// that may have left some behind does not count as complete.
func TestUnknownClients(t *testing.T) {
	eachSize(t, func(t *testing.T, width, height int) {
		tm := startInstalled(t, width, height, "noisy-status", "coop-claude")
		tm.wait("Could not check which clients use it")
		tm.send(enter)
		tm.wait("enter update")
		tm.send(enter)
		tm.wait("Some steps did not finish")
		tm.wait("r retry")
		tm.log("result")
		tm.send("q")
		code, out := tm.exit()
		if code != 1 {
			t.Errorf("exit %d:\n%s", code, out)
		}
		has(t, out, "Could not check which clients use Hypercompact")
	})
}

// A client whose steps did not run after a failed update is still set up.
func TestFailedUpdateLeavesClients(t *testing.T) {
	eachSize(t, func(t *testing.T, width, height int) {
		tm := startInstalled(t, width, height, "compact-claude", "coop-claude", "fail-update-coop")
		tm.send(enter)
		tm.wait("enter update")
		tm.send(enter)
		tm.wait("Some steps did not finish")
		tm.wait("r retry")
		var seen string
		for range 40 {
			tm.send("j")
			time.Sleep(10 * time.Millisecond)
			seen += screenOf(tm.output())
		}
		tm.log("result")
		tm.send("q")
		code, out := tm.exit()
		if code != 1 {
			t.Errorf("exit %d", code)
		}
		has(t, seen, "– Claude Code  not changed")
		has(t, out, "Claude Code: not changed")
		if strings.Contains(seen+out, "not set up") {
			t.Errorf("a client that is set up reads as not:\n%s\n%s", screenOf(tm.output()), out)
		}
	})
}
