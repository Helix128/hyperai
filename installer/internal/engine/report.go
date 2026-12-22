package engine

import "slices"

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
	Tool        Tool
	State       string // "installed", "not installed" or "already installed, version X"
	Unavailable string
	Clients     []ClientReport
}

// ClientReport is Done, Failed or, for a client that was not set up, Skipped.
type ClientReport struct {
	Client Client
	Status Status
}

// Failure is a step that failed, with the command to run by hand.
type Failure struct {
	ID, Title, Command, Message string
}

// Summarize reports a run from the last state and message of each step.
func Summarize(s State, choice Choice, steps []Step, states map[string]Status, messages map[string]string) Report {
	r := Report{MissingPath: s.MissingPath(choice.Tools), OK: true}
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
		if ts.Installed {
			tr.State = "already installed, version " + ts.Version
		} else if states["install:"+string(t)] != Done {
			tr.State = "not installed"
		}
		clients := map[Client]Status{}
		for _, st := range steps {
			if st.Tool != t {
				continue
			}
			got := states[st.ID]
			if got != Done {
				r.OK = false
				if got == Failed {
					r.Failures = append(r.Failures, Failure{st.ID, st.Title, st.Command, messages[st.ID]})
				}
			} else {
				for _, n := range []string{messages[st.ID], st.Note} {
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
			}
		}
		for _, c := range Clients {
			if got := clients[c]; got != "" {
				tr.Clients = append(tr.Clients, ClientReport{c, got})
				if got == Done && !slices.Contains(r.Restart, c) {
					r.Restart = append(r.Restart, c)
				}
			}
		}
		r.Tools = append(r.Tools, tr)
	}
	return r
}
