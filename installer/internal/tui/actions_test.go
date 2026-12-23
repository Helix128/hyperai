package tui

import (
	"fmt"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	tea "charm.land/bubbletea/v2"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

// installed is a machine with both tools, set up for some clients.
func installed() engine.State {
	s := state()
	for t, clients := range map[engine.Tool][]engine.Client{
		engine.Compact: {engine.Claude, engine.Codex},
		engine.Coop:    {engine.Claude},
	} {
		ts := s.Tools[t]
		ts.Installed, ts.Version, ts.OnPath, ts.Clients = true, "1.2.0", true, map[engine.Client]bool{}
		for _, c := range clients {
			ts.Clients[c] = true
		}
		s.Tools[t] = ts
	}
	s.Clients[engine.OpenCode] = true
	return s
}

// fakePlan stands in for engine.Plan with the shapes the screen reads.
func fakePlan(s engine.State, c engine.Choice) (steps []engine.Step) {
	add := func(verb string, t engine.Tool, cl engine.Client, removes ...string) {
		st := engine.Step{ID: verb + ":" + string(t), Title: verb + " " + t.Name(), Tool: t, Client: cl,
			Command: t.Command() + " " + verb, Removes: removes}
		if verb == "uninstall" || verb == "remove" {
			st.Note = "Saved data is kept."
		}
		if cl != "" {
			st.ID += ":" + string(cl)
			st.Title += " for " + cl.Name()
		}
		steps = append(steps, st)
	}
	for _, t := range c.Tools {
		bin := s.Tools[t].Bin
		switch c.Action(s, t) {
		case engine.Install:
			add("install", t, "")
		case engine.Update:
			add("update", t, "")
		case engine.Uninstall:
			if s.Tools[t].UpdateFirst {
				add("update", t, "")
			}
			if len(c.Remove) > 0 {
				panic("an uninstall was planned with clients to keep the program for")
			}
			add("uninstall", t, "", bin)
		case engine.Repair:
			for _, cl := range engine.Clients {
				switch {
				case slices.Contains(c.Clients, cl):
					add("setup", t, cl)
				case slices.Contains(c.Remove, cl):
					add("remove", t, cl, "~/.settings")
				}
			}
		}
	}
	return steps
}

func manage(t *testing.T, s engine.State, width, height int) *harness {
	h := newHarness(t, false, width, height)
	h.m.cfg.Plan = fakePlan
	h.send(foundMsg(s))
	return h
}

func (h *harness) lacks(words ...string) {
	h.t.Helper()
	for _, w := range words {
		if strings.Contains(h.text(), w) {
			h.t.Errorf("unwanted %q in:\n%s", w, h.text())
		}
	}
}

func chose(h *harness) string {
	c := h.m.choice()
	var out []string
	for _, t := range c.Tools {
		out = append(out, string(t)+"="+string(c.Action(*h.m.found, t)))
	}
	return fmt.Sprint(out, c.Clients, c.Remove)
}

var arrows = map[string]tea.KeyPressMsg{"left": {Code: tea.KeyLeft}, "right": {Code: tea.KeyRight}}

func init() {
	for k, v := range arrows {
		keys[k] = v
	}
}

func TestInstalledRows(t *testing.T) {
	h := manage(t, installed(), 80, 24)
	h.has("installed 1.2.0", "Set up for Claude Code, Codex CLI", "[Update]", "Repair or modify",
		"Uninstall", "Leave as is", "Gets the newest version", "←→ change")
	h.lacks("[x]")
	if got := chose(h); got != "[compact=update coop=update] [] []" {
		t.Errorf("default is %s", got)
	}
	for _, step := range []struct{ key, want, says string }{
		{"right", "[Repair or modify]", "add or remove clients"},
		{"l", "[Uninstall]", "Saved data and your projects stay"},
		{"right", "[Leave as is]", "Nothing about this tool changes"},
		{"right", "[Leave as is]", ""},
		{"h", "[Uninstall]", ""},
		{"left", "[Repair or modify]", ""},
		{"space", "[Uninstall]", ""},
		{"space", "[Leave as is]", ""},
		{"space", "[Update]", ""},
		{"left", "[Update]", ""},
	} {
		h.press(step.key)
		h.has(step.want, step.says)
	}
	// All left as is: there is nothing to continue with.
	h.press("left", "right", "right", "right", "down", "right", "right", "right", "enter")
	h.on(toolsScreen)
	h.has("Nothing to do")
}

func TestToolsFlagLeavesTheOtherAlone(t *testing.T) {
	m := New(Config{Tools: []engine.Tool{engine.Coop}})
	m.Update(foundMsg(installed()))
	if c := m.choice(); fmt.Sprint(c.Tools) != "[coop]" {
		t.Errorf("chose %v", c)
	}
}

func TestEnterWaitsForDetection(t *testing.T) {
	h := newHarness(t, false, 80, 24)
	h.press("enter")
	h.on(toolsScreen)
	h.has("Still looking for installed tools")
	h.send(foundMsg(state()))
	h.lacks("Still looking")
	h.press("enter")
	h.on(clientsScreen)
}

func TestRepairPreselectsAndMarksRemovals(t *testing.T) {
	h := manage(t, installed(), 80, 24)
	h.press("right", "down", "right", "enter")
	h.on(clientsScreen)
	// OpenCode is found but was never set up.
	if got := chose(h); got != "[compact=repair coop=repair] [claude codex] []" {
		t.Errorf("preselected %s", got)
	}
	h.lacks("will be removed")
	h.press("down", "space")
	h.has("[ ] Codex CLI", "will be removed")
	if got := chose(h); got != "[compact=repair coop=repair] [claude] [codex]" {
		t.Errorf("chose %s", got)
	}
	h.press("enter")
	h.on(reviewScreen)
	h.has("Install or change", "Remove", "Remove Hypercompact and Hypercoop from Codex CLI?", "y confirm")
	for range 8 {
		h.press("down")
	}
	h.has("Hypercompact itself stays installed")
	h.press("enter")
	h.on(reviewScreen)
	if len(h.ran) != 0 {
		t.Fatal("enter removed something")
	}
	h.press("esc")
	h.on(clientsScreen)
	h.has("[ ] Codex CLI")
	h.press("enter")
	h.look()
	h.press("y")
	h.on(progressScreen)
	h.has("Repairing")
	h.finish()
	h.on(resultScreen)
	// Hypercoop was never set up for Codex CLI.
	h.has("Changes made", "removed from Codex CLI", "repaired, version 1.2.0", "Codex CLI    not set up")
}

func TestUninstall(t *testing.T) {
	s := installed()
	ts := s.Tools[engine.Coop]
	ts.UpdateFirst = true
	s.Tools[engine.Coop] = ts
	h := manage(t, s, 80, 24)
	h.press("right", "right", "down", "right", "right", "enter")
	h.on(reviewScreen) // no clients to choose
	h.has("Uninstall Hypercompact and Hypercoop?", filepath.FromSlash("removes ~/.local/bin/hypercomp"), "y confirm")
	h.lacks("enter uninstall")
	h.press("down", "down", "down", "down", "down", "down")
	h.has("Saved data is kept.")
	h.press("esc")
	h.on(toolsScreen)
	h.press("enter", "enter")
	h.on(reviewScreen)
	h.look()
	h.press("y")
	h.on(progressScreen)
	h.has("Uninstalling")
	h.press("q")
	h.has("Stop the uninstall?")
	h.press("n")
	h.finish("uninstall:coop")
	h.on(resultScreen)
	h.has("Some steps did not finish", "not uninstalled", "r retry")
	h.press("r")
	h.on(progressScreen)
	if len(h.ran[1]) != 1 || h.ran[1][0].ID != "uninstall:coop" {
		t.Fatalf("retried %v", h.ran[1])
	}
	h.finish()
	h.on(resultScreen)
	h.has("Uninstalled", "uninstalled", "Saved data is kept.")
	h.press("down", "down", "down", "down", "down", "down", "down", "down")
	h.has("Restart ")
	h.lacks("update with", "Update Hyper", "not in PATH")
}

func TestUninstallOneRepairTheOther(t *testing.T) {
	h := manage(t, installed(), 80, 24)
	h.press("right", "down", "right", "right", "enter")
	h.press("down", "space", "enter") // Codex CLI away from Hypercompact
	h.on(reviewScreen)
	h.has("Uninstall Hypercoop", "remove Hypercompact from Codex CLI?")
	var ids []string
	for _, s := range h.m.steps {
		ids = append(ids, s.ID)
	}
	if got := fmt.Sprint(ids); got != "[setup:compact:claude remove:compact:codex uninstall:coop]" {
		t.Errorf("planned %s", got)
	}
}

func TestUpdate(t *testing.T) {
	h := manage(t, installed(), 80, 24)
	h.press("down", "left", "right", "right", "right", "right", "enter")
	h.on(reviewScreen)
	h.has("update Hypercompact", "Hypercoop 1.2.0, left as it is", "enter update")
	h.look()
	h.press("y")
	h.on(reviewScreen)
	h.press("esc")
	h.on(toolsScreen)
	h.press("enter", "enter")
	h.has("Updating")
	h.finish()
	h.has("Updated")
}

func TestManageFits(t *testing.T) {
	s := installed()
	for t := range s.Tools {
		for _, c := range engine.Clients {
			s.Tools[t].Clients[c] = true
		}
	}
	h := manage(t, s, 60, 18)
	h.has("For Claude Code, Codex CLI, OpenCode, Antigravity", "Leave as is", "Gets the newest version")
	h.lacks("more")
	h.press("down")
	h.has("Gets the newest version")
	h.lacks("more")
}

// Golden frames of the screens that manage installed tools.
func TestManageGolden(t *testing.T) {
	for _, size := range [][2]int{{60, 18}, {80, 24}, {120, 40}} {
		h := manage(t, installed(), size[0], size[1])
		golden := h.golden(size)
		golden("installed")
		h.press("right", "down", "right", "enter", "down", "space")
		golden("repair-clients")
		h.press("enter")
		golden("repair-review")
		h.press("esc", "esc", "right", "down", "right", "enter")
		golden("uninstall-review")
		h.look()
		h.press("y")
		h.finish()
		golden("uninstall-result")
	}
}

// The real plan reads right on the screen: what is removed is under Remove, and
// an uninstall beside a repair that removes clients is still a full one.
func TestEnginePlanOnScreen(t *testing.T) {
	s := installed()
	ts := s.Tools[engine.Coop]
	ts.UpdateFirst = true
	s.Tools[engine.Coop] = ts
	h := newHarness(t, false, 60, 18)
	h.send(foundMsg(s))
	h.press("right", "down", "right", "right", "enter", "down", "space", "enter")
	h.on(reviewScreen)
	var change, remove []string
	for _, st := range h.m.steps {
		if h.m.takesAway(st) {
			remove = append(remove, st.ID)
		} else {
			change = append(change, st.ID)
		}
	}
	if got := fmt.Sprint(change, remove); got != "[setup:compact:claude verify:compact:claude update:coop] [remove:compact:codex uninstall:coop verify:coop]" {
		t.Errorf("planned %s", got)
	}
	seen := h.text()
	for range 60 {
		h.press("down")
		seen += h.text()
	}
	for _, want := range []string{"Update Hypercoop first, as this version cannot", "Stored outputs and statistics", "Files you edited"} {
		if !strings.Contains(seen, want) {
			t.Errorf("the review never shows %q", want)
		}
	}
	h.look()
	h.press("y")
	h.finish()
	h.on(resultScreen)
	r := h.m.report()
	if len(r.Tools) != 2 || !r.Tools[1].Gone || r.Tools[1].State != "uninstalled" {
		t.Errorf("report %+v", r.Tools)
	}
	h.has("removed", "uninstalled", "removed from Codex CLI")
}
