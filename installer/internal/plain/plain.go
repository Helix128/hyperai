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
	if len(o.Choice.Clients) == 0 {
		say("  No client is chosen, so no client is set up. Choose with --clients.")
	}

	steps := engine.Plan(s, o.Choice)
	say("\nPlan")
	for i, st := range steps {
		say("  %d. %s", i+1, st.Title)
		say("     Command: %s", st.Command)
		if len(st.Writes) > 0 {
			say("     Writes: %s", strings.Join(st.Writes, ", "))
		}
	}
	if o.DryRun {
		say("\nDry run: nothing was changed.")
		return OK
	}
	if !o.Yes {
		say("\nNothing was changed. To install, run the same command with --yes.")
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

	return result(s, o.Choice, steps, states, messages, say)
}

func result(s engine.State, choice engine.Choice, steps []engine.Step, states map[string]engine.Status,
	messages map[string]string, say func(string, ...any)) Outcome {
	say("\nResult")
	// A missing PATH entry breaks the clients, so it comes first.
	for _, dir := range s.MissingPath(choice.Tools) {
		say("  Warning: %s is not in PATH. Add it, then restart your clients.", dir)
		say("  Clients start hypercoop by name and cannot find it until you do.")
	}
	outcome := OK
	var tools []engine.Tool
	var restart []engine.Client
	var byHand, notes []string
	for _, t := range engine.Tools {
		if !slices.Contains(choice.Tools, t) {
			continue
		}
		ts := s.Tools[t]
		if ts.Unavailable != "" {
			say("  %s: unavailable. %s", t.Name(), ts.Unavailable)
			continue
		}
		tools = append(tools, t)
		state := "installed"
		if ts.Installed {
			state = "already installed, version " + ts.Version
		} else if states["install:"+string(t)] != engine.Done {
			state = "not installed"
		}
		say("  %s: %s", t.Name(), state)
		clients := map[engine.Client]engine.Status{}
		for _, st := range steps {
			if st.Tool != t {
				continue
			}
			got := states[st.ID]
			if got != engine.Done {
				outcome = Failed
				if got == engine.Failed {
					byHand = append(byHand, fmt.Sprintf("%s: %s", st.Title, st.Command))
					// The message can hold the command with --force.
					if m := messages[st.ID]; m != "" {
						byHand = append(byHand, "  "+m)
					}
				}
			} else {
				for _, n := range []string{messages[st.ID], st.Note} {
					if n != "" {
						notes = append(notes, fmt.Sprintf("%s: %s", st.Title, n))
					}
				}
			}
			if st.Client != "" && (clients[st.Client] == "" || got == engine.Failed ||
				(got == engine.Skipped && clients[st.Client] == engine.Done)) {
				clients[st.Client] = got
			}
		}
		for _, c := range engine.Clients {
			switch clients[c] {
			case "":
				continue
			case engine.Done:
				say("    %s: ready", c.Name())
				if !slices.Contains(restart, c) {
					restart = append(restart, c)
				}
			case engine.Failed:
				say("    %s: failed", c.Name())
			default:
				say("    %s: not set up", c.Name())
			}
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
	section("Notes", notes)
	section("Run these by hand", byHand)
	var next []string
	if len(restart) > 0 {
		next = append(next, "Restart "+names(restart)+".")
	}
	for _, t := range tools {
		next = append(next, fmt.Sprintf("Update %s with: %s", t.Name(), t.Update()))
	}
	section("Next", next)
	return outcome
}

func names(clients []engine.Client) string {
	list := make([]string, len(clients))
	for i, c := range clients {
		list[i] = c.Name()
	}
	return strings.Join(list, ", ")
}
