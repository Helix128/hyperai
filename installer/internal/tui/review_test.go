package tui

import (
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

// A bare exit status says nothing to someone who does not program.
func TestFailureInPlainWords(t *testing.T) {
	h := ready(t)
	h.toProgress()
	h.finish("install:coop")
	h.has("Install Hypercoop did not work.", "Press r to try again")
	h.lacks("exit status")
}

func sizeMsg(w, h int) tea.WindowSizeMsg { return tea.WindowSizeMsg{Width: w, Height: h} }
