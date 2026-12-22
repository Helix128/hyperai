package tui

import (
	"strings"
	"testing"
	"time"

	tea "charm.land/bubbletea/v2"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

// look lets the time pass that the review takes to be drawn.
func (h *harness) look() { h.clock = h.clock.Add(time.Second) }

const stayLine = "Saved data and your projects stay. Details below."

// What stays is said above the fold, wherever y already works.
func TestRemovingReviewSaysWhatStaysOnTop(t *testing.T) {
	for _, size := range [][2]int{{60, 18}, {80, 24}} {
		h := manage(t, installed(), size[0], size[1])
		h.press("right", "right", "down", "right", "right", "enter")
		h.has(stayLine)
		h.press("down", "down", "down")
		h.has(stayLine)
	}
	h := manage(t, installed(), 80, 24)
	h.press("enter")
	h.lacks(stayLine)
}

func TestReviewStepsHaveNoNumbers(t *testing.T) {
	h := manage(t, installed(), 120, 40)
	h.press("right", "down", "right", "right", "enter", "enter")
	h.on(reviewScreen)
	h.has("• setup Hypercompact")
	h.lacks(" 1 ", " 2 ")
}

// --clients may add ticks, and only the person takes one away.
func TestClientsFlagKeepsTheSetUpOnes(t *testing.T) {
	h := newHarness(t, false, 80, 24)
	h.m = New(Config{Clients: []engine.Client{engine.Agy}, Now: h.m.cfg.Now, Plan: fakePlan})
	h.send(sizeMsg(80, 24))
	h.send(foundMsg(installed()))
	h.press("right", "enter")
	h.lacks("will be removed")
	if got := chose(h); got != "[compact=repair coop=update] [claude codex agy] []" {
		t.Errorf("preselected %s", got)
	}
	h.press("down", "space", "esc", "enter")
	if got := chose(h); got != "[compact=repair coop=update] [claude agy] [codex]" {
		t.Errorf("after unticking %s", got)
	}
}

// Keys sent in one burst cannot confirm a review that was never drawn.
func TestYWaitsForTheReview(t *testing.T) {
	h := manage(t, installed(), 80, 24)
	h.press("right", "right", "enter", "y")
	h.on(reviewScreen)
	h.clock = h.clock.Add(slideFor)
	h.press("y")
	h.on(reviewScreen)
	h.clock = h.clock.Add(frame)
	h.press("y")
	h.on(progressScreen)
}

func TestQuestionMentionsOtherChanges(t *testing.T) {
	h := manage(t, installed(), 120, 40)
	h.press("right", "right", "enter") // uninstall one, update the other
	h.has("Uninstall Hypercompact? Other changes are listed below.")
	h = manage(t, installed(), 120, 40)
	h.press("right", "right", "down", "right", "right", "enter")
	h.lacks("Other changes")
}

// A repair that only removes says so, and its check is not an install or change.
func TestOnlyRemovingAClient(t *testing.T) {
	s := installed()
	s.Tools[engine.Compact].Clients[engine.Claude] = false
	h := newHarness(t, false, 120, 40)
	h.send(foundMsg(s))
	h.press("right", "down", "right", "right", "right", "enter")
	h.press("down", "space", "enter")
	h.on(reviewScreen)
	h.has("Remove Hypercompact from Codex CLI?", "Check Hypercompact")
	h.lacks("Install or change", "Other changes")
	h.look()
	h.press("y")
	h.finish()
	h.on(resultScreen)
	h.has("removed from Codex CLI")
	h.lacks("repaired")
	if got := h.m.report().Tools[0].State; got != "removed from Codex CLI" {
		t.Errorf("state %q", got)
	}
}

// Unticking a client takes both tools from it, but only one of them was there.
func TestRemovalIsClaimedOnlyWhereItWasSetUp(t *testing.T) {
	h := manage(t, installed(), 120, 40)
	h.press("right", "down", "right", "enter", "down", "space", "enter")
	h.on(reviewScreen)
	h.look()
	h.press("y")
	h.finish()
	h.on(resultScreen)
	r := h.m.report()
	if got := r.Tools[0].State; got != "removed from Codex CLI" {
		t.Errorf("Hypercompact: %q", got)
	}
	if got := r.Tools[1].State; !strings.HasPrefix(got, "repaired") {
		t.Errorf("Hypercoop: %q", got)
	}
	for i, want := range []string{"removed", "not set up"} {
		for _, c := range r.Tools[i].Clients {
			if c.Client == engine.Codex && c.State() != want {
				t.Errorf("%s: Codex reads %q", r.Tools[i].Tool.Name(), c.State())
			}
		}
	}
	h.has("– Codex CLI    not set up")
}

// A bare exit status says nothing to someone who does not program.
func TestFailureInPlainWords(t *testing.T) {
	h := ready(t)
	h.toProgress()
	h.finish("install:coop")
	h.has("Install Hypercoop did not work.", "Press r to try again")
	h.lacks("exit status")
}

func sizeMsg(w, h int) tea.WindowSizeMsg { return tea.WindowSizeMsg{Width: w, Height: h} }

// seen is every row of a screen, however far it scrolls.
func (h *harness) seen() string {
	out := h.text()
	for range 80 {
		h.press("down")
		out += h.text()
	}
	for range 80 {
		h.press("up")
	}
	return out
}

func shows(t *testing.T, text string, wants ...string) {
	t.Helper()
	for _, w := range wants {
		if !strings.Contains(text, w) {
			t.Errorf("never shows %q in:\n%s", w, text)
		}
	}
}

// Every client that was unticked is named, whether or not the tool reported it.
func TestQuestionNamesEveryRemoval(t *testing.T) {
	h := manage(t, installed(), 120, 40)
	h.press("right", "down", "right", "enter", "down", "space", "enter")
	h.has("Remove Hypercompact and Hypercoop from Codex CLI?")
	shows(t, h.seen(), "Hypercoop itself stays installed")
}

func TestUnknownClients(t *testing.T) {
	s := installed()
	ts := s.Tools[engine.Compact]
	ts.ClientsUnknown, ts.Clients = true, map[engine.Client]bool{}
	s.Tools[engine.Compact] = ts
	h := newHarness(t, false, 60, 18)
	h.send(foundMsg(s))
	h.has("Could not check which clients use it")
	h.lacks("Not set up")
	h.press("right", "right", "down", "right", "right", "right", "enter")
	h.has("Hypercompact is removed from every client")

	// An update cannot refresh clients it does not know, and says so.
	h = newHarness(t, false, 80, 24)
	h.send(foundMsg(s))
	h.press("down", "right", "right", "right", "enter")
	shows(t, h.seen(), "Refresh the clients of Hypercompact", "Could not check which clients use Hypercompact")
	h.look()
	h.press("enter")
	h.finish("clients:compact")
	h.on(resultScreen)
	seen := h.seen()
	if strings.Contains(seen, "Run it by hand") {
		t.Errorf("a command is offered where there is none:\n%s", seen)
	}
}

// An update that ran needs no advice to update, and what an uninstall kept is
// listed.
func TestAdviceAndKept(t *testing.T) {
	h := manage(t, installed(), 120, 40)
	h.press("enter")
	h.look()
	h.press("enter")
	h.finish()
	h.lacks("Update Hypercompact with", "Update Hypercoop with")

	h = ready(t)
	h.toProgress()
	h.finish()
	h.has("Update Hypercompact with hypercomp update")

	// Kept comes from the engine's run, so the report is given to the screen.
	r := engine.Report{OK: true, Tools: []engine.ToolReport{{Tool: engine.Coop, State: "uninstalled", Gone: true,
		Kept: []string{"workflow.md: you edited it"}}}}
	if got := strings.Join(keptLines(r), "\n"); got != "Hypercoop: workflow.md: you edited it" {
		t.Errorf("kept %q", got)
	}
}

// A version the tool did not report leaves no gap in the text.
func TestNoVersion(t *testing.T) {
	s := installed()
	ts := s.Tools[engine.Coop]
	ts.Version = "unknown"
	s.Tools[engine.Coop] = ts
	h := manage(t, s, 120, 40)
	h.press("down", "right", "right", "right", "enter")
	h.has("Hypercoop, left as it is.")
}
