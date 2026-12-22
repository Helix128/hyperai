package engine

import (
	"slices"
	"strings"
)

// Report is the outcome of a run, for the screen and the plain output to show.
type Report struct {
	MissingPath []string // directories to add to PATH
	Tools       []ToolReport
	Notes       []string
	Failures    []Failure
	Restart     []Client
	OK          bool // every step is done
}

// ToolReport is the state of one chosen tool.
type ToolReport struct {
	Tool Tool
	// State says what happened, such as "installed", "updated from version X"
	// or "uninstalled".
	State       string
	Gone        bool     // uninstalled, or skipped as not installed: no more advice about it
	Updated     bool     // the update command ran, so no advice to update
	Kept        []string // lines in which an uninstall named what it kept
	Unavailable string
	Clients     []ClientReport
}

// ClientReport is Done, Failed or, for a client whose steps did not run,
// Skipped. Removed means the steps took the tool away from the client.
type ClientReport struct {
	Client   Client
	Status   Status
	Removed  bool
	NotSetUp bool // there was nothing to remove
}

// Failure is a step that failed, with the command to run by hand.
type Failure struct {
	ID, Title, Command, Message string
}

// Summarize reports a run from the last state and message of each step.
func Summarize(s State, choice Choice, steps []Step, states map[string]Status, messages map[string]string) Report {
	r := Report{OK: true}
	var present []Tool // the tools whose programs clients still need
	for _, t := range Tools {
		if !slices.Contains(choice.Tools, t) {
			continue
		}
		ts := s.Tools[t]
		tr := ToolReport{Tool: t, State: "installed", Unavailable: ts.Unavailable}
		if ts.Unavailable != "" {
			r.Tools = append(r.Tools, tr)
			continue
		}
		clients := map[Client]Status{}
		removed, notSetUp := map[Client]bool{}, map[Client]bool{}
		done := true
		for _, st := range steps {
			if st.Tool != t {
				continue
			}
			got := states[st.ID]
			if got != Done {
				r.OK, done = false, false
				if got == Failed {
					r.Failures = append(r.Failures, Failure{st.ID, st.Title, st.Command, messages[st.ID]})
				}
			} else {
				if st.kept != nil {
					tr.Kept = append(tr.Kept, *st.kept...)
				}
				note := messages[st.ID]
				if strings.HasPrefix(st.ID, "update:") && strings.HasPrefix(note, latest) {
					note = "" // it is the tool's state
				}
				for _, n := range []string{note, st.Note} {
					if n != "" {
						r.Notes = append(r.Notes, st.Title+": "+n)
					}
				}
			}
			if st.Client != "" && (clients[st.Client] == "" || got == Failed ||
				(got != Done && clients[st.Client] == Done)) {
				if got != Done && got != Failed {
					got = Skipped
				}
				clients[st.Client] = got
				removed[st.Client] = strings.HasPrefix(st.ID, "remove:") && !st.notSetUp
				notSetUp[st.Client] = st.notSetUp
			}
		}
		for _, c := range Clients {
			if got := clients[c]; got != "" {
				tr.Clients = append(tr.Clients, ClientReport{c, got, removed[c], notSetUp[c]})
				if got == Done && !notSetUp[c] && !slices.Contains(r.Restart, c) {
					r.Restart = append(r.Restart, c)
				}
			}
		}
		action := choice.Action(s, t)
		updated := states["update:"+string(t)] == Done
		switch {
		case !ts.Installed && action != Install:
			tr.State, tr.Gone = "not installed, skipped", true
		case !ts.Installed:
			if states["install:"+string(t)] != Done {
				tr.State = "not installed"
			}
		case action == Uninstall && len(choice.Remove) == 0:
			if done {
				tr.State, tr.Gone = "uninstalled", true
			} else {
				tr.State = "not uninstalled, version " + ts.Version
			}
		case updated:
			tr.State = "updated from version " + ts.Version
		case action == Update:
			tr.State = "not updated, still version " + ts.Version
		case action == Uninstall:
			tr.State = "still installed, version " + ts.Version
		case choice.Actions[t] == Repair && done:
			tr.State = "repaired, version " + ts.Version
		default:
			tr.State = "already installed, version " + ts.Version
		}
		tr.Kept = tr.Kept[:min(len(tr.Kept), maxKept)]
		tr.Updated = updated
		if note := messages["update:"+string(t)]; updated && !tr.Gone && strings.HasPrefix(note, latest) {
			tr.State = note
		}
		if !tr.Gone {
			present = append(present, t)
		}
		r.Tools = append(r.Tools, tr)
	}
	r.MissingPath = s.MissingPath(present)
	return r
}
