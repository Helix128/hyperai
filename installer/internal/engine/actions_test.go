//go:build !windows

package engine

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

// installed is a sandbox with both tools installed and set up for the clients.
func installed(t *testing.T, clients ...Client) Env {
	t.Helper()
	env := sandbox(t)
	for id, e := range finish(t, Detect(context.Background(), env), Choice{Tools: Tools, Clients: clients}) {
		if e.State != Done {
			t.Fatalf("%s: %s %s", id, e.State, e.Line)
		}
	}
	forget(t, env)
	return env
}

func forget(t *testing.T, env Env) {
	t.Helper()
	if err := os.Remove(filepath.Join(env.Home, "calls.log")); err != nil && !os.IsNotExist(err) {
		t.Fatal(err)
	}
}

func on(a Action) map[Tool]Action { return map[Tool]Action{Compact: a, Coop: a} }

func report(t *testing.T, s State, c Choice) (Report, []Step) {
	t.Helper()
	steps := Plan(s, c)
	states, messages := map[string]Status{}, map[string]string{}
	Run(context.Background(), steps, func(e Event) { states[e.Step], messages[e.Step] = e.State, e.Line })
	for _, st := range steps {
		if strings.Contains(st.Command, "--force") || strings.Contains(st.Command, "--purge") {
			t.Errorf("%s: %s", st.ID, st.Command)
		}
	}
	return Summarize(s, c, steps, states, messages), steps
}

func wantIDs(t *testing.T, steps []Step, want ...string) {
	t.Helper()
	if got := ids(steps); !slices.Equal(got, want) {
		t.Errorf("plan:\n%v\nwant:\n%v", got, want)
	}
}

func wantStates(t *testing.T, r Report, want ...string) {
	t.Helper()
	var got []string
	for _, tr := range r.Tools {
		got = append(got, tr.State)
	}
	if !slices.Equal(got, want) {
		t.Errorf("states: %q, want %q (failures %+v)", got, want, r.Failures)
	}
}

func TestDetectSetUpClients(t *testing.T) {
	env := installed(t, Claude, Agy)
	s := Detect(context.Background(), env)
	for _, tool := range Tools {
		got := s.Tools[tool].Clients
		if !got[Claude] || !got[Agy] || got[Codex] || got[OpenCode] {
			t.Errorf("%s: %v", tool, got)
		}
	}
	if s.Tools[Coop].UpdateFirst || s.Tools[Coop].ClientsUnknown || s.Tools[Compact].ClientsUnknown {
		t.Error("UpdateFirst or ClientsUnknown set")
	}
	touch(t, env, "old-coop", "slow-doctor", "noisy-status")
	start := time.Now()
	s = Detect(context.Background(), env)
	if took := time.Since(start); took > 6*time.Second {
		t.Errorf("took %v", took)
	}
	if !s.Tools[Coop].UpdateFirst || !s.Tools[Coop].ClientsUnknown || !s.Tools[Compact].ClientsUnknown || len(s.Tools[Coop].Clients) != 0 || len(s.Tools[Compact].Clients) != 0 {
		t.Errorf("%+v", s.Tools)
	}
}

func TestUpdate(t *testing.T) {
	env := installed(t, Codex)
	r, steps := report(t, Detect(context.Background(), env), Choice{Tools: Tools, Clients: Clients, Actions: on(Update)})
	wantIDs(t, steps,
		"update:compact", "setup:compact:codex", "verify:compact:codex",
		"update:coop", "setup:coop:codex", "init:coop:codex", "verify:coop:codex")
	wantStates(t, r, "updated from version v1.1.0", "updated from version 2.0.0")
	if !r.OK || !slices.Equal(r.Restart, []Client{Codex}) {
		t.Errorf("%+v", r)
	}

	env = installed(t)
	touch(t, env, "fail-update-compact")
	r, steps = report(t, Detect(context.Background(), env), Choice{Tools: Tools, Actions: on(Update)})
	wantIDs(t, steps, "update:compact", "verify:compact", "update:coop", "verify:coop")
	wantStates(t, r, "not updated, still version v1.1.0", "updated from version 2.0.0")
}

func TestRepairAndModify(t *testing.T) {
	env := installed(t, Claude, Codex)
	s := Detect(context.Background(), env)
	r, steps := report(t, s, Choice{Tools: Tools, Clients: []Client{Claude}, Actions: on(Repair),
		Remove: []Client{Codex, OpenCode}})
	wantIDs(t, steps,
		"remove:compact:codex", "remove:compact:opencode", "setup:compact:claude", "verify:compact:claude",
		"remove:coop:codex", "remove:coop:opencode", "setup:coop:claude", "init:coop:claude", "verify:coop:claude")
	wantStates(t, r, "repaired, version v1.1.0", "repaired, version 2.0.0")
	for _, tr := range r.Tools {
		want := []ClientReport{{Client: Claude, Status: Done, Before: true}, {Client: Codex, Status: Done, Removed: true, Before: true}, {Client: OpenCode, Status: Done, Removed: true}}
		if !slices.Equal(tr.Clients, want) {
			t.Errorf("%s: %+v", tr.Tool, tr.Clients)
		}
	}
	if !slices.Equal(r.Restart, []Client{Claude, Codex}) {
		t.Errorf("restart: %v", r.Restart)
	}
	log := calls(env)
	for _, want := range []string{"hypercomp uninstall codex\n", "hypercoop uninstall --target codex --yes\n",
		"hypercoop uninstall --target opencode --yes\n"} {
		if !strings.Contains(log, want) {
			t.Errorf("missing %q in\n%s", want, log)
		}
	}
	if strings.Contains(log, "install-script") {
		t.Errorf("installed again:\n%s", log)
	}
}

func TestUninstallFromClients(t *testing.T) {
	env := installed(t, Codex, OpenCode)
	s := Detect(context.Background(), env)
	r, steps := report(t, s, Choice{Tools: Tools, Actions: on(Uninstall), Remove: []Client{Codex}})
	wantIDs(t, steps, "remove:compact:codex", "remove:coop:codex")
	wantStates(t, r, "still installed, version v1.1.0", "still installed, version 2.0.0")
	if !slices.Equal(r.Restart, []Client{Codex}) || r.Tools[0].Gone {
		t.Errorf("%+v", r)
	}
	// OpenCode still uses the shared files, so they are not deleted.
	coop := steps[1]
	if got := strings.Join(coop.Removes, "\n"); strings.Contains(got, ".agents") || got == "" {
		t.Errorf("removes: %v", coop.Removes)
	}
	if !strings.Contains(strings.Join(coop.Writes, "\n"), filepath.Join(".codex", "AGENTS.md")) || coop.Note == "" {
		t.Errorf("%+v", coop)
	}
}

func TestUninstall(t *testing.T) {
	env := installed(t, Claude)
	s := Detect(context.Background(), env)
	r, steps := report(t, s, Choice{Tools: Tools, Clients: Clients, Actions: on(Uninstall)})
	wantIDs(t, steps, "uninstall:compact", "verify:compact", "uninstall:coop", "verify:coop")
	wantStates(t, r, "uninstalled", "uninstalled")
	// Claude Code may be open and still holds the tools.
	if !r.OK || !slices.Equal(r.Restart, []Client{Claude}) || len(r.MissingPath) != 0 || !r.Tools[0].Gone || len(r.Notes) != 2 {
		t.Errorf("%+v", r)
	}
	for _, i := range []int{0, 2} {
		st := steps[i]
		if !slices.Contains(st.Removes, s.Tools[st.Tool].Bin) || st.Note == "" || !strings.HasSuffix(st.Command, " uninstall --yes") {
			t.Errorf("%+v", st)
		}
	}
	after := Detect(context.Background(), env)
	for _, tool := range Tools {
		if after.Tools[tool].Installed {
			t.Errorf("%s is still installed", tool)
		}
	}
	// Nothing to do on tools that are not there.
	for _, a := range []Action{Update, Repair, Uninstall} {
		r, steps := report(t, after, Choice{Tools: Tools, Clients: Clients, Remove: Clients, Actions: on(a)})
		if len(steps) != 0 || !r.OK || !r.Tools[0].Gone || r.Tools[0].State != "not installed, skipped" || len(r.MissingPath) != 0 {
			t.Errorf("%s: %v %+v", a, ids(steps), r)
		}
	}
}

func TestUninstallThatLeavesTheProgramFails(t *testing.T) {
	env := installed(t)
	touch(t, env, "stays")
	r, _ := report(t, Detect(context.Background(), env), Choice{Tools: []Tool{Coop}, Actions: on(Uninstall)})
	wantStates(t, r, "not uninstalled, version 2.0.0")
	if r.OK || len(r.Failures) != 1 || r.Tools[0].Gone {
		t.Errorf("%+v", r)
	}
}

func TestUpdateFirst(t *testing.T) {
	env := installed(t, Claude)
	touch(t, env, "old-coop")
	s := Detect(context.Background(), env)
	c := Choice{Tools: []Tool{Coop}, Actions: on(Uninstall)}
	r, steps := report(t, s, c)
	wantIDs(t, steps, "update:coop", "uninstall:coop", "verify:coop")
	if !strings.Contains(steps[0].Title, "uninstall") {
		t.Errorf("title: %s", steps[0].Title)
	}
	wantStates(t, r, "uninstalled")

	// A removal by Repair needs it too.
	env = installed(t, Claude)
	touch(t, env, "old-coop", "stays-old")
	r, steps = report(t, Detect(context.Background(), env),
		Choice{Tools: []Tool{Coop}, Actions: on(Repair), Remove: []Client{Claude}})
	wantIDs(t, steps, "update:coop", "remove:coop:claude", "verify:coop")
	if len(r.Failures) != 1 || !strings.Contains(r.Failures[0].Message, "no uninstall command") {
		t.Errorf("%+v", r.Failures)
	}
	if strings.Contains(calls(env), "hypercoop uninstall") {
		t.Errorf("called uninstall:\n%s", calls(env))
	}
}

func TestUpdateWithUnknownClients(t *testing.T) {
	env := installed(t, Claude)
	touch(t, env, "noisy-status")
	s := Detect(context.Background(), env)
	r, steps := report(t, s, Choice{Tools: []Tool{Compact}, Actions: on(Update)})
	wantIDs(t, steps, "update:compact", "verify:compact", "clients:compact")
	wantStates(t, r, "updated from version v1.1.0")
	if r.OK || len(r.Failures) != 1 || r.Failures[0].Command != "" || r.Failures[0].Message != "Could not check which clients use Hypercompact, "+
		"so they may not all be refreshed. Run the installer again, choose Repair, and pick only the clients you use." {
		t.Errorf("%+v", r)
	}
}

func TestUninstallWithUnknownClients(t *testing.T) {
	env := installed(t, Claude)
	touch(t, env, "noisy-status", "fail-help")
	s := Detect(context.Background(), env)
	s2 := s.Tools[Coop]
	if !s2.UpdateFirst {
		t.Error("a failed --help leaves UpdateFirst false")
	}
	s2.ClientsUnknown, s2.Clients, s2.UpdateFirst = true, map[Client]bool{}, false
	s.Tools[Coop] = s2
	steps := Plan(s, Choice{Tools: Tools, Actions: on(Uninstall)})
	compact, coop := strings.Join(steps[0].Writes, "\n"), strings.Join(steps[2].Removes, "\n")
	for _, want := range []string{".codex", "settings.json (if set up)"} {
		if !strings.Contains(compact, want) {
			t.Errorf("missing %q in %s", want, compact)
		}
	}
	if !strings.Contains(coop, ".agents") || !strings.Contains(coop, "(if set up)") {
		t.Errorf("coop removes: %s", coop)
	}
	steps = Plan(s, Choice{Tools: []Tool{Coop}, Actions: on(Uninstall), Remove: []Client{Codex}})
	if got := strings.Join(steps[0].Removes, "\n"); !strings.Contains(got, "(unless OpenCode is set up)") {
		t.Errorf("removes: %s", got)
	}
}

func TestAlreadyLatest(t *testing.T) {
	env := installed(t)
	touch(t, env, "latest")
	r, _ := report(t, Detect(context.Background(), env), Choice{Tools: Tools, Actions: on(Update)})
	wantStates(t, r, "already the latest version, v1.1.0", "already the latest version, 2.0.0")
	if !r.Tools[0].Updated || len(r.Notes) != 0 {
		t.Errorf("%+v", r)
	}
}

// A client whose MCP entry is gone still has the rules.
func TestRemoveFromAClientNotDetected(t *testing.T) {
	env := installed(t, Claude, Codex)
	if err := os.Remove(filepath.Join(env.Home, "coop-codex")); err != nil {
		t.Fatal(err)
	}
	for _, action := range []Action{Uninstall, Repair} {
		forget(t, env)
		s := Detect(context.Background(), env)
		_, steps := report(t, s, Choice{Tools: []Tool{Coop}, Actions: on(action), Remove: []Client{Codex}})
		if !strings.Contains(calls(env), "hypercoop uninstall --target codex --yes\n") {
			t.Errorf("%s: not uninstalled:\n%s", action, calls(env))
		}
		if got := strings.Join(steps[0].Removes, "\n"); !strings.Contains(got, "(if set up)") {
			t.Errorf("%s removes: %s", action, got)
		}
	}
}

func TestStateFollowsTheChosenAction(t *testing.T) {
	for _, latestAlready := range []bool{true, false} {
		env := installed(t, Claude, Codex)
		touch(t, env, "old-coop", "stays-old")
		version := ""
		if latestAlready {
			touch(t, env, "latest")
			version = ", version 2.0.0"
		}
		s := Detect(context.Background(), env)
		for _, tc := range []struct {
			choice Choice
			want   string
		}{
			{Choice{Actions: on(Uninstall)}, "not uninstalled"},
			{Choice{Actions: on(Uninstall), Remove: []Client{Codex}}, "still installed"},
			{Choice{Actions: on(Repair), Remove: []Client{Codex}}, "already installed"},
		} {
			// Each run starts from the old program.
			if err := os.RemoveAll(filepath.Join(env.Home, "version-coop")); err != nil {
				t.Fatal(err)
			}
			tc.choice.Tools = []Tool{Coop}
			r, _ := report(t, s, tc.choice)
			wantStates(t, r, tc.want+version)
		}
	}
}

func TestKeptLines(t *testing.T) {
	env := installed(t, Claude)
	r, _ := report(t, Detect(context.Background(), env), Choice{Tools: Tools, Actions: on(Uninstall)})
	if len(r.Tools[0].Kept) != 1 || len(r.Tools[1].Kept) != 2 ||
		!strings.HasSuffix(r.Tools[1].Kept[0], "workflow.md: you edited it") {
		t.Errorf("%q %q", r.Tools[0].Kept, r.Tools[1].Kept)
	}
}

// A client whose steps did not run is as it was before the run.
func TestSkippedClientState(t *testing.T) {
	env := installed(t, Claude)
	s := Detect(context.Background(), env)
	c := Choice{Tools: []Tool{Coop}, Actions: on(Repair), Clients: []Client{Claude, Codex}}
	steps := Plan(s, c)
	states := func() string { // nothing ran
		var got []string
		for _, client := range Summarize(s, c, steps, map[string]Status{}, nil).Tools[0].Clients {
			got = append(got, client.State())
		}
		return strings.Join(got, ", ")
	}
	if got := states(); got != "not changed, not set up" {
		t.Error(got)
	}
	ts := s.Tools[Coop]
	ts.Clients, ts.ClientsUnknown = nil, true
	s.Tools[Coop] = ts
	if got := states(); got != "not changed, not changed" {
		t.Error("unknown clients:", got)
	}
}

func TestOnlyWhatChangedIsReported(t *testing.T) {
	env := installed(t, Claude, OpenCode)
	r, _ := report(t, Detect(context.Background(), env), Choice{Tools: Tools, Actions: on(Uninstall), Remove: []Client{Codex}})
	if !r.OK || len(r.Restart) != 0 {
		t.Errorf("a client that never had the tools: restart %v", r.Restart)
	}
	// Leftovers of a setup that detection does not see.
	config := filepath.Join(env.Home, ".codex", "config.toml")
	put(t, filepath.Join(env.Home, "leftovers"), "")
	for name, c := range map[string]Choice{
		"one client": {Tools: []Tool{Compact}, Actions: on(Uninstall), Remove: []Client{Codex}},
		"complete":   {Tools: []Tool{Coop}, Actions: on(Uninstall)},
	} {
		put(t, config, "[mcp_servers.hypercoop]\n[mcp_servers.hypercompact-skills]\n")
		want := []Client{Codex}
		if name == "complete" {
			want = Clients[:3] // Claude Code and OpenCode were set up
		}
		if r, _ := report(t, Detect(context.Background(), env), c); !r.OK || !slices.Equal(r.Restart, want) {
			t.Errorf("%s: leftovers in Codex: restart %v", name, r.Restart)
		}
	}
	// A file written again as it was is no change.
	env = installed(t, Codex)
	settings := filepath.Join(env.Home, ".claude", "settings.json")
	put(t, settings, `{"model": "x"}`)
	old := time.Now().Add(-time.Hour)
	if err := os.Chtimes(settings, old, old); err != nil {
		t.Fatal(err)
	}
	for _, c := range []Choice{
		{Tools: Tools, Actions: on(Uninstall), Remove: []Client{Claude}},
		{Tools: Tools, Actions: on(Uninstall)},
	} {
		r, _ := report(t, Detect(context.Background(), env), c)
		if info, err := os.Stat(settings); err != nil || info.ModTime().Equal(old) {
			t.Fatal("the stand-in did not write the settings again")
		}
		if slices.Contains(r.Restart, Claude) {
			t.Errorf("settings that did not change: restart %v", r.Restart)
		}
	}
	// Antigravity shares no file with OpenCode.
	env = installed(t, OpenCode)
	put(t, filepath.Join(env.Home, ".config", "opencode", "agents", "worker.md"), "")
	r, _ = report(t, Detect(context.Background(), env), Choice{Tools: Tools, Actions: on(Uninstall)})
	if !slices.Equal(r.Restart, []Client{OpenCode}) {
		t.Errorf("only OpenCode was set up: restart %v", r.Restart)
	}
	// A failed uninstall that changed files counts, also after a retry.
	env = installed(t, Claude)
	put(t, filepath.Join(env.Home, ".codex", "config.toml"), "[mcp_servers.hypercompact-skills]\n")
	put(t, filepath.Join(env.Home, "leftovers"), "")
	put(t, filepath.Join(env.Home, "fails-once"), "")
	s, c := Detect(context.Background(), env), Choice{Tools: []Tool{Compact}, Actions: on(Uninstall)}
	steps := Plan(s, c)
	for try, want := range [][]Client{{Codex}, {Claude, Codex}} {
		states, messages := map[string]Status{}, map[string]string{}
		Run(context.Background(), steps, func(e Event) { states[e.Step], messages[e.Step] = e.State, e.Line })
		if got := Summarize(s, c, steps, states, messages).Restart; !slices.Equal(got, want) {
			t.Errorf("try %d: restart %v, want %v", try+1, got, want)
		}
	}
	env = installed(t, Claude, OpenCode)
	r, _ = report(t, Detect(context.Background(), env), Choice{Tools: Tools, Actions: on(Uninstall), Remove: []Client{Claude, OpenCode}})
	for _, tr := range r.Tools {
		if seen := slices.Compact(slices.Sorted(slices.Values(tr.Kept))); len(seen) == 0 || len(seen) != len(tr.Kept) {
			t.Errorf("%s kept: %q", tr.Tool, tr.Kept)
		}
	}
}
