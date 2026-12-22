package tui

import (
	"maps"
	"slices"
	"strings"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

// leave is the choice to do nothing with an installed tool. The engine has no
// action for it: the tool is left out of Choice.Tools.
const leave engine.Action = ""

// offers is what an installed tool offers, in screen order. The first one is the
// default, so it is never Uninstall.
var offers = []struct {
	action      engine.Action
	name, about string
}{
	{engine.Update, "Update", "Gets the newest version. Your clients stay set up."},
	{engine.Repair, "Repair or modify", "Sets it up again. You can add or remove clients."},
	{engine.Uninstall, "Uninstall", "Removes it. Saved data and your projects stay."},
	{leave, "Leave as is", "Nothing about this tool changes."},
}

// words fit what a run does: one action, or "" for a mix of them.
type words struct{ step, doing, done, stop string }

var wording = map[engine.Action]words{
	engine.Install:   {"Install", "Installing", "Everything is ready", "installation"},
	engine.Update:    {"Update", "Updating", "Updated", "update"},
	engine.Repair:    {"Repair", "Repairing", "Set up again", "repair"},
	engine.Uninstall: {"Uninstall", "Uninstalling", "Uninstalled", "uninstall"},
	"":               {"Apply", "Making changes", "All done", "changes"},
}

func (m *Model) installed(t engine.Tool) bool {
	return m.found != nil && m.found.Tools[t].Installed && m.unavailable(t) == ""
}

// action is what the run does with a chosen tool.
func (m *Model) action(t engine.Tool) engine.Action {
	if !m.installed(t) {
		return engine.Install
	}
	return offers[m.pick[t]].action
}

func (m *Model) has(actions ...engine.Action) bool {
	return slices.ContainsFunc(m.choice().Tools, func(t engine.Tool) bool { return slices.Contains(actions, m.action(t)) })
}

// needsClients reports whether there are clients to choose.
func (m *Model) needsClients() bool { return m.has(engine.Install, engine.Repair) }

// setUp is the clients that the tools being repaired are set up for.
func (m *Model) setUp() map[engine.Client]bool {
	out := map[engine.Client]bool{}
	for _, t := range engine.Tools {
		if m.tools[t] && m.installed(t) && m.action(t) == engine.Repair {
			maps.Copy(out, m.found.Tools[t].Clients)
		}
	}
	maps.DeleteFunc(out, func(_ engine.Client, on bool) bool { return !on })
	return out
}

// preselect marks the clients nobody has touched: those already set up for a
// repair, and otherwise those found. --clients replaces the found ones and only
// adds to those set up, so nothing is removed that the person did not untick.
func (m *Model) preselect() {
	setUp := m.setUp()
	for _, c := range engine.Clients {
		switch {
		case m.touched[c]:
		case m.cfg.Clients != nil:
			m.clients[c] = setUp[c] || slices.Contains(m.cfg.Clients, c)
		case len(setUp) > 0:
			m.clients[c] = setUp[c]
		default:
			m.clients[c] = m.found.Clients[c]
		}
	}
}

// planSteps plans the choice. Choice.Remove also tells an uninstall to keep the
// program, so uninstalls are planned apart from the repairs that remove clients.
func (m *Model) planSteps() []engine.Step {
	c := m.choice()
	if len(c.Remove) == 0 || !m.has(engine.Uninstall) {
		return m.cfg.Plan(*m.found, c)
	}
	rest, gone := c, c
	rest.Tools, gone.Tools, gone.Remove = nil, nil, nil
	for _, t := range c.Tools {
		if m.action(t) == engine.Uninstall {
			gone.Tools = append(gone.Tools, t)
		} else {
			rest.Tools = append(rest.Tools, t)
		}
	}
	return append(m.cfg.Plan(*m.found, rest), m.cfg.Plan(*m.found, gone)...)
}

// removes reports whether the plan takes anything away, which needs a y.
func (m *Model) removes() bool {
	return len(m.steps) > 0 && (m.has(engine.Uninstall) || len(m.choice().Remove) > 0 ||
		slices.ContainsFunc(m.steps, func(s engine.Step) bool { return len(s.Removes) > 0 }))
}

// question names what a removing plan takes away.
func (m *Model) question() string {
	c := m.choice()
	var gone, parts []string
	for _, t := range c.Tools {
		if m.action(t) == engine.Uninstall {
			gone = append(gone, t.Name())
		}
	}
	if len(gone) > 0 {
		parts = append(parts, "Uninstall "+strings.Join(gone, " and "))
	}
	// The engine takes every named client away from every repaired tool.
	var repaired []string
	for _, t := range c.Tools {
		if m.action(t) == engine.Repair {
			repaired = append(repaired, t.Name())
		}
	}
	if len(c.Remove) > 0 {
		verb := "remove "
		if len(parts) == 0 {
			verb = "Remove "
		}
		parts = append(parts, verb+strings.Join(repaired, " and ")+" from "+names(c.Remove))
	}
	if len(parts) == 0 {
		return "Remove what is listed under Remove?"
	}
	return strings.Join(parts, " and ") + "?"
}

func names(clients []engine.Client) string {
	list := make([]string, len(clients))
	for i, c := range clients {
		list[i] = c.Name()
	}
	return strings.Join(list, ", ")
}

// words fit what the chosen tools do.
func (m *Model) words() words {
	var one engine.Action
	for i, t := range m.choice().Tools {
		switch a := m.action(t); {
		case i == 0:
			one = a
		case a != one:
			one = ""
		}
	}
	w := wording[one]
	if one == engine.Repair && len(m.choice().Remove) > 0 {
		w.done = "Changes made"
	}
	return w
}
