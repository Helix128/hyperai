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
	Client  Client
	Status  Status
	Removed bool
	Before  bool // set up before the run, or it could not be checked
}

// State says what happened to the client, for every way to show a report.
func (c ClientReport) State() string {
	switch {
	case c.Removed && c.Status == Done && c.Before:
		return "removed"
	case c.Removed && c.Status == Done:
		return "not set up" // as far as could be seen, it was not there either
	case c.Removed && c.Status == Failed:
		return "removal failed"
	case c.Removed:
		return "not removed"
	case c.Status == Done:
		return "ready"
	case c.Status == Failed:
		return "failed"
	case c.Before:
		return "not changed"
	}
	return "not set up"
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
		removed := map[Client]bool{}
		lost := map[Client]bool{} // the clients that an uninstall took the tool from
		done := true
		for _, st := range steps {
			if st.Tool != t {
				continue
			}
			got := states[st.ID]
			if st.touched != nil { // a failed uninstall may have changed files too
				for _, c := range *st.touched {
					lost[c] = true
				}
			}
			if got != Done {
				r.OK, done = false, false
				if got == Failed {
					r.Failures = append(r.Failures, Failure{st.ID, st.Title, st.Command, messages[st.ID]})
				}
			} else {
				if st.kept != nil {
					tr.Kept = appendNew(tr.Kept, *st.kept...) // once for all clients
				}
				all := strings.HasPrefix(st.ID, "uninstall:")
				for _, c := range Clients {
					if (all || st.Client == c && strings.HasPrefix(st.ID, "remove:")) && ts.Clients[c] {
						lost[c] = true
					}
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
				removed[st.Client] = strings.HasPrefix(st.ID, "remove:")
			}
		}
		for _, c := range Clients {
			if got := clients[c]; got != "" {
				tr.Clients = append(tr.Clients, ClientReport{c, got, removed[c], ts.Clients[c] || ts.ClientsUnknown})
			}
			// Taking away what was never there changes nothing.
			changed := lost[c] || clients[c] == Done && (!removed[c] || ts.ClientsUnknown)
			if changed && !slices.Contains(r.Restart, c) {
				r.Restart = append(r.Restart, c)
			}
		}
		action := choice.Action(s, t)
		updated := states["update:"+string(t)] == Done
		note := messages["update:"+string(t)]
		same := updated && strings.HasPrefix(note, latest)
		// The version found before the run no longer holds after a new one.
		version := ", version " + ts.Version
		if updated && !same {
			version = ""
		}
		switch {
		case !ts.Installed && action != Install:
			tr.State, tr.Gone = "not installed, skipped", true
		case !ts.Installed:
			if states["install:"+string(t)] != Done {
				tr.State = "not installed"
			}
		case action == Update && same:
			tr.State = note
		case action == Update && updated:
			tr.State = "updated from version " + ts.Version
		case action == Update:
			tr.State = "not updated, still version " + ts.Version
		case action == Uninstall && len(choice.Remove) == 0:
			if done {
				tr.State, tr.Gone = "uninstalled", true
			} else {
				tr.State = "not uninstalled" + version
			}
		case action == Uninstall:
			tr.State = "still installed" + version
		case choice.Actions[t] == Repair && done:
			tr.State = "repaired" + version
		default:
			tr.State = "already installed" + version
		}
		tr.Kept = tr.Kept[:min(len(tr.Kept), maxKept)]
		tr.Updated = updated
		if !tr.Gone {
			present = append(present, t)
		}
		r.Tools = append(r.Tools, tr)
	}
	slices.SortFunc(r.Restart, func(a, b Client) int { return slices.Index(Clients, a) - slices.Index(Clients, b) })
	r.MissingPath = s.MissingPath(present)
	return r
}
