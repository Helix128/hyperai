// Package plain shows the installer as plain lines. It never reads input.
package plain

import (
	"cmp"
	"context"
	"fmt"
	"io"
	"slices"
	"strings"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

// Options is what the flags asked for.
type Options struct {
	Choice engine.Choice
	DryRun bool
	Yes    bool
}

// Outcome says how a run ended.
type Outcome int

const (
	OK          Outcome = iota
	Failed              // a step did not finish
	Unconfirmed         // the plan was printed, but --yes was missing
)

const tail = 15 // output lines shown for a failed step

// Run prints the plan and, with Yes, runs it.
func Run(ctx context.Context, s engine.State, o Options, out io.Writer) Outcome {
	say := func(format string, a ...any) { fmt.Fprintf(out, format+"\n", a...) }

	say("Found")
	for _, t := range engine.Tools {
		switch ts := s.Tools[t]; {
		case ts.Installed && o.Choice.Action(s, t) == engine.Uninstall:
			say("  %s: %s installed.", t.Name(), ts.Version)
		case ts.Installed:
			say("  %s: %s installed. Update it with: %s", t.Name(), ts.Version, t.Update())
		case ts.Unavailable != "":
			say("  %s: unavailable. %s", t.Name(), ts.Unavailable)
		default:
			say("  %s: not installed", t.Name())
		}
	}
	var found []engine.Client
	for _, c := range engine.Clients {
		if s.Clients[c] {
			found = append(found, c)
		}
	}
	say("  Clients: %s", cmp.Or(names(found), "none"))
	setsUp := slices.ContainsFunc(o.Choice.Tools, func(t engine.Tool) bool {
		a := o.Choice.Action(s, t)
		return a == engine.Install || a == engine.Repair
	})
	if setsUp && len(o.Choice.Clients) == 0 && len(o.Choice.Remove) == 0 {
		say("  No client is chosen, so no client is set up. Choose with --clients.")
	}

	steps := engine.Plan(s, o.Choice)
	if len(steps) == 0 {
		for _, t := range engine.Summarize(s, o.Choice, nil, nil, nil).Tools {
			say("  %s: %s", t.Tool.Name(), cmp.Or(t.Unavailable, t.State))
		}
		say("\nNothing was changed.")
		return OK
	}
	say("\nPlan")
	for _, t := range engine.Tools {
		ts := s.Tools[t]
		if !slices.Contains(o.Choice.Tools, t) || ts.Unavailable != "" || o.Choice.Action(s, t) == engine.Install {
			continue
		}
		if !ts.Installed {
			say("  Skipped: %s is not installed.", t.Name())
		} else if ts.ClientsUnknown {
			say("  %s: could not check which clients are set up.", t.Name())
		}
	}
	for i, st := range steps {
		say("  %d. %s", i+1, st.Title)
		if st.Command != "" {
			say("     Command: %s", st.Command)
		}
		if len(st.Writes) > 0 {
			say("     Writes: %s", strings.Join(st.Writes, ", "))
		}
		if len(st.Removes) > 0 {
			say("     Removes: %s", strings.Join(st.Removes, ", "))
		}
		if st.Note != "" && (strings.HasPrefix(st.ID, "remove:") || strings.HasPrefix(st.ID, "uninstall:")) {
			say("     Note: %s", st.Note)
		}
	}
	if o.DryRun {
		say("\nDry run: nothing was changed.")
		return OK
	}
	if !o.Yes {
		say("\nNothing was changed. To run this plan, run the same command with --yes.")
		return Unconfirmed
	}

	say("\nProgress")
	byID := map[string]engine.Step{}
	for _, st := range steps {
		byID[st.ID] = st
	}
	states := map[string]engine.Status{}
	lines := map[string][]string{}
	messages := map[string]string{}
	engine.Run(ctx, steps, func(e engine.Event) {
		st := byID[e.Step]
		previous := states[e.Step]
		states[e.Step] = e.State
		switch e.State {
		case engine.Waiting:
		case engine.Running:
			if previous != engine.Running {
				say("  running: %s", st.Title)
			}
			if e.Line != "" {
				lines[e.Step] = append(lines[e.Step], e.Line)
				if len(lines[e.Step]) > tail {
					lines[e.Step] = lines[e.Step][1:]
				}
			}
		default:
			messages[e.Step] = e.Line
			say("  %s: %s", e.State, st.Title)
			if e.State == engine.Failed {
				for _, l := range lines[e.Step] {
					say("    | %s", l)
				}
			}
			if e.Line != "" {
				say("    %s", e.Line)
			}
		}
	})

	r := engine.Summarize(s, o.Choice, steps, states, messages)
	Result(out, r)
	if !r.OK {
		return Failed
	}
	return OK
}

// Result prints a report.
func Result(out io.Writer, r engine.Report) {
	say := func(format string, a ...any) { fmt.Fprintf(out, format+"\n", a...) }
	say("\nResult")
	// A missing PATH entry breaks the clients, so it comes first.
	for _, dir := range r.MissingPath {
		say("  Warning: %s is not in PATH. Add it, then restart your clients.", dir)
		say("  Clients start hypercoop by name and cannot find it until you do.")
	}
	for _, t := range r.Tools {
		if t.Unavailable != "" {
			say("  %s: unavailable. %s", t.Tool.Name(), t.Unavailable)
			continue
		}
		say("  %s: %s", t.Tool.Name(), t.State)
		for _, c := range t.Clients {
			state := "not set up"
			switch {
			case c.Removed && c.Status == engine.Done:
				state = "removed"
			case c.Removed && c.Status == engine.Failed:
				state = "removal failed"
			case c.Removed:
				state = "not removed"
			case c.Status == engine.Done:
				state = "ready"
			case c.Status == engine.Failed:
				state = "failed"
			}
			say("    %s: %s", c.Client.Name(), state)
		}
	}
	section := func(title string, items []string) {
		if len(items) > 0 {
			say("\n%s", title)
			for _, item := range items {
				say("  %s", item)
			}
		}
	}
	section("Notes", r.Notes)
	var kept []string
	for _, t := range r.Tools {
		for _, line := range t.Kept {
			kept = append(kept, t.Tool.Name()+": "+line)
		}
	}
	section("Kept", kept)
	var byHand, next []string
	for _, f := range r.Failures {
		line := f.Title
		if f.Command != "" {
			line += ": " + f.Command
		}
		byHand = append(byHand, line)
		// The message can hold the command with --force.
		if f.Message != "" {
			byHand = append(byHand, "  "+f.Message)
		}
	}
	section("Run these by hand", byHand)
	if len(r.Restart) > 0 {
		next = append(next, "Restart "+names(r.Restart)+".")
	}
	for _, t := range r.Tools {
		if t.Unavailable == "" && !t.Gone && !t.Updated {
			next = append(next, fmt.Sprintf("Update %s with: %s", t.Tool.Name(), t.Tool.Update()))
		}
	}
	section("Next", next)
}

func names(clients []engine.Client) string {
	list := make([]string, len(clients))
	for i, c := range clients {
		list[i] = c.Name()
	}
	return strings.Join(list, ", ")
}
