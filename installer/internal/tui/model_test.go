package tui

import (
	"context"
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	tea "charm.land/bubbletea/v2"
	"charm.land/lipgloss/v2"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

var update = flag.Bool("update", false, "rewrite the golden frames")

// harness drives the model with a clock and an engine run that the test feeds.
type harness struct {
	t     *testing.T
	m     *Model
	clock time.Time
	ctx   context.Context
	ran   [][]engine.Step
	ch    chan engine.Event
}

func state() engine.State {
	s := engine.State{
		Env:     engine.Env{Home: filepath.FromSlash("/home/dev"), OS: "linux", Arch: "amd64", Path: "/usr/bin"},
		Tools:   map[engine.Tool]engine.ToolState{},
		Clients: map[engine.Client]bool{engine.Claude: true, engine.Codex: true},
	}
	for _, t := range engine.Tools {
		s.Tools[t] = engine.ToolState{Bin: filepath.FromSlash("/home/dev/.local/bin/" + t.Command())}
	}
	return s
}

func newHarness(t *testing.T, motion bool, width, height int) *harness {
	h := &harness{t: t, clock: time.Unix(1000, 0)}
	h.m = New(Config{
		Motion: motion,
		Now:    func() time.Time { return h.clock },
		Detect: state,
		Run: func(ctx context.Context, steps []engine.Step) <-chan engine.Event {
			h.ctx, h.ran = ctx, append(h.ran, steps)
			h.ch = make(chan engine.Event, 100)
			return h.ch
		},
	})
	h.send(tea.WindowSizeMsg{Width: width, Height: height})
	return h
}

// ready is a harness past the opening, with detection done and no motion.
func ready(t *testing.T) *harness {
	h := newHarness(t, false, 80, 24)
	h.send(foundMsg(state()))
	return h
}

func (h *harness) send(msg tea.Msg) tea.Cmd {
	_, cmd := h.m.Update(msg)
	return cmd
}

var keys = map[string]tea.KeyPressMsg{
	"enter": {Code: tea.KeyEnter}, "esc": {Code: tea.KeyEscape}, "space": {Code: tea.KeySpace, Text: " "},
	"up": {Code: tea.KeyUp}, "down": {Code: tea.KeyDown}, "ctrl+c": {Code: 'c', Mod: tea.ModCtrl},
}

func (h *harness) press(names ...string) (cmd tea.Cmd) {
	for _, n := range names {
		msg, ok := keys[n]
		if !ok {
			msg = tea.KeyPressMsg{Code: rune(n[0]), Text: n}
		}
		if msg.String() != n {
			h.t.Fatalf("key %q reads as %q", n, msg.String())
		}
		cmd = h.send(msg)
	}
	return cmd
}

func (h *harness) pass(d time.Duration) tea.Cmd {
	h.clock = h.clock.Add(d)
	return h.send(tickMsg(h.clock))
}

var escapes = regexp.MustCompile("\x1b\\[[0-9;:]*m")

func (h *harness) text() string { return escapes.ReplaceAllString(h.m.render(), "") }

func (h *harness) has(wants ...string) {
	h.t.Helper()
	for _, w := range wants {
		if !strings.Contains(h.text(), w) {
			h.t.Errorf("missing %q in:\n%s", w, h.text())
		}
	}
}

func (h *harness) on(s screen) {
	h.t.Helper()
	if h.m.screen != s {
		h.t.Fatalf("on screen %d, want %d:\n%s", h.m.screen, s, h.text())
	}
}

func quits(cmd tea.Cmd) bool {
	if cmd == nil {
		return false
	}
	_, ok := cmd().(tea.QuitMsg)
	return ok
}

// report sends events as the engine would.
func (h *harness) report(events ...engine.Event) { h.send(eventsMsg(events)) }

// finish ends the run, failing the steps named and skipping those after them.
func (h *harness) finish(fail ...string) tea.Cmd {
	blocked := map[string]bool{}
	for _, s := range h.ran[len(h.ran)-1] {
		e := engine.Event{Step: s.ID, State: engine.Done}
		for _, d := range s.Depends {
			if blocked[d] {
				e.State = engine.Skipped
			}
		}
		for _, f := range fail {
			if s.ID == f {
				e.State, e.Line = engine.Failed, "exit status 1"
				h.report(engine.Event{Step: s.ID, State: engine.Running, Line: "Checksum mismatch"})
			}
		}
		blocked[s.ID] = e.State != engine.Done
		h.report(e)
	}
	return h.send(ranMsg{})
}

func (h *harness) toProgress() {
	h.press("enter", "enter", "enter")
	h.on(progressScreen)
}

func TestForwardAndBack(t *testing.T) {
	h := ready(t)
	h.on(toolsScreen)
	h.press("esc")
	h.on(toolsScreen)
	h.press("enter")
	h.on(clientsScreen)
	h.press("esc")
	h.on(toolsScreen)
	h.press("enter", "enter")
	h.on(reviewScreen)
	h.has("Nothing is downloaded or written until you press enter", "Install Hypercompact", "curl -fsSL", filepath.FromSlash("~/.local/bin/hypercomp"))
	h.press("esc")
	h.on(clientsScreen)
	if len(h.ran) != 0 {
		t.Fatal("something ran before the review was accepted")
	}
	h.press("enter", "enter")
	h.on(progressScreen)
	h.press("esc")
	h.on(progressScreen)
	h.finish()
	h.on(resultScreen)
	h.has("Everything is ready", "not in PATH", "Claude Code", "Codex CLI", "ready",
		"Restart Claude Code, Codex CLI.", "hypercomp update", "hypercoop update")
	if !quits(h.press("enter")) || h.m.interrupted {
		t.Error("enter on the result does not close cleanly")
	}
}

func TestToggleAndMove(t *testing.T) {
	h := ready(t)
	h.press("space", "down", "space")
	h.press("enter")
	h.on(toolsScreen)
	h.has("Choose at least one tool")
	h.press("space", "enter")
	h.on(clientsScreen)
	h.press("k", "space", "j", "j", "j", "j", "j", "space")
	if c := h.m.choice(); fmt.Sprint(c.Tools, c.Clients) != "[coop] [codex agy]" {
		t.Errorf("chose %v", c)
	}
	h.press("space", "up", "up", "space")
	h.has("No client chosen")
}

func TestQuitBeforeInstall(t *testing.T) {
	for _, path := range [][]string{{"q"}, {"ctrl+c"}, {"enter", "q"}, {"enter", "enter", "ctrl+c"}} {
		h := ready(t)
		cmd := h.press(path...)
		if !quits(cmd) || !h.m.interrupted || len(h.ran) != 0 {
			t.Errorf("%v: quit=%v interrupted=%v", path, quits(cmd), h.m.interrupted)
		}
	}
}

func TestStopAsksOnce(t *testing.T) {
	for _, keys := range [][2]string{{"q", "y"}, {"q", "q"}, {"ctrl+c", "ctrl+c"}} {
		h := ready(t)
		h.toProgress()
		h.press(keys[0])
		h.has("Stop the installation?")
		h.press("n")
		if h.ctx.Err() != nil || h.m.confirm {
			t.Fatal("n did not keep going")
		}
		h.press(keys[0], keys[1])
		if h.ctx.Err() == nil {
			t.Fatalf("%v did not stop the steps", keys)
		}
		h.has("Stopping")
		if !quits(h.finish()) || !h.m.interrupted {
			t.Errorf("%v: did not leave once the steps were over", keys)
		}
	}
}

func TestSignal(t *testing.T) {
	h := ready(t)
	if !quits(h.send(interruptMsg{})) || !h.m.interrupted {
		t.Error("a signal before the install does not quit")
	}
	h = ready(t)
	h.toProgress()
	if quits(h.send(interruptMsg{})) || h.ctx.Err() == nil {
		t.Fatal("a signal does not stop the steps first")
	}
	if !quits(h.send(ranMsg{})) {
		t.Error("did not quit after the steps")
	}
}

func TestFailureAndRetry(t *testing.T) {
	h := ready(t)
	h.toProgress()
	h.finish("install:coop")
	h.on(resultScreen)
	h.has("Some steps did not finish", "Install Hypercoop", "│ Checksum mismatch", "Run it by hand",
		"HYPERCOOP_SKIP_SETUP=1", "r retry")
	all := len(h.ran[0])
	h.press("r")
	h.on(progressScreen)
	// Hypercompact finished, so only Hypercoop's steps run again.
	if got := len(h.ran[1]); got == 0 || got >= all {
		t.Fatalf("retry runs %d of %d steps", got, all)
	}
	for _, s := range h.ran[1] {
		if s.Tool != engine.Coop {
			t.Errorf("retry runs %s again", s.ID)
		}
	}
	h.finish()
	h.on(resultScreen)
	h.has("Everything is ready")
	if strings.Contains(h.text(), "r retry") {
		t.Error("retry offered with nothing to retry")
	}
}

// What is found sets the clients, and those touched keep their value.
func TestClientsFollowDetection(t *testing.T) {
	h := ready(t)
	h.press("enter", "down", "space", "esc") // Codex CLI turned off by hand
	h.press("enter")
	if c := h.m.choice(); fmt.Sprint(c.Clients) != "[claude]" {
		t.Errorf("chose %v", c.Clients)
	}
}

func TestUnavailable(t *testing.T) {
	h := newHarness(t, false, 80, 24)
	s := state()
	s.Tools[engine.Coop] = engine.ToolState{Unavailable: "Hypercoop has no Windows ARM64 build."}
	h.send(foundMsg(s))
	h.has("[-] Hypercoop", "unavailable", "no Windows ARM64 build")
	h.press("down", "space")
	if h.m.tools[engine.Coop] {
		t.Error("an unavailable tool was selected")
	}
}

func TestFlagsPreselect(t *testing.T) {
	m := New(Config{Tools: []engine.Tool{engine.Coop}, Clients: []engine.Client{engine.Agy}})
	m.Update(foundMsg(state()))
	if c := m.choice(); fmt.Sprint(c.Tools, c.Clients) != "[coop] [agy]" {
		t.Errorf("chose %v", c)
	}
}

func TestOpening(t *testing.T) {
	h := newHarness(t, true, 80, 24)
	if first := h.text(); !strings.Contains(first, "─") {
		t.Errorf("the first frame is empty:\n%s", first)
	}
	h.press("enter") // skips the opening, and only that
	h.on(toolsScreen)
	h.has("Choose tools")

	h = newHarness(t, true, 80, 24)
	if !quits(h.press("q")) {
		t.Error("q does not quit during the opening")
	}
	h = newHarness(t, true, 80, 24)
	h.pass(1200 * time.Millisecond)
	h.has("Choose tools", "HyperAI")
}

func TestTickerStops(t *testing.T) {
	h := newHarness(t, true, 80, 24)
	h.send(foundMsg(state()))
	if !h.m.ticking {
		t.Fatal("the opening does not tick")
	}
	h.pass(introFor)
	if h.m.ticking {
		t.Error("still ticking on a still screen")
	}
	h.press("enter")
	if !h.m.ticking {
		t.Error("the slide does not tick")
	}
	h.pass(slideFor)
	if h.m.ticking {
		t.Error("still ticking after the slide")
	}
	h.press("enter")
	h.pass(slideFor)
	h.press("enter")
	h.pass(time.Second)
	if !h.m.ticking {
		t.Error("progress does not tick")
	}
	h.finish()
	h.pass(holdFor)
	h.on(resultScreen)
	h.pass(glintFor)
	if h.m.ticking {
		t.Error("still ticking on the result")
	}
}

func TestNoMotion(t *testing.T) {
	h := newHarness(t, false, 80, 24)
	h.has("Choose tools")
	if h.m.ticking {
		t.Error("ticking with no motion")
	}
	h.send(foundMsg(state()))
	h.toProgress()
	h.report(engine.Event{Step: "install:coop", State: engine.Running})
	before := h.text()
	h.clock = h.clock.Add(33 * time.Millisecond)
	if h.text() != before {
		t.Error("the progress screen moves with no motion")
	}
	h.finish()
	h.on(resultScreen)
}

// Every state reads without color: by words and by the shape of its mark.
func TestStatesWithoutColor(t *testing.T) {
	h := ready(t)
	h.m.theme.depth = noColor
	h.has("[x] Hypercompact")
	h.press("space")
	h.has("[ ] Hypercompact")
	h.press("space")
	h.toProgress()
	h.report(
		engine.Event{Step: "install:compact", State: engine.Running},
		engine.Event{Step: "install:compact", State: engine.Done},
		engine.Event{Step: "install:coop", State: engine.Running},
		engine.Event{Step: "install:coop", State: engine.Failed, Line: "exit status 1"},
		engine.Event{Step: "setup:coop:claude", State: engine.Skipped},
		engine.Event{Step: "setup:compact:claude", State: engine.Running, Line: "a\tline " + strings.Repeat("x", 200)},
	)
	h.has("✓ Install Hypercompact", "✕ Install Hypercoop", "◆ Set up Hypercompact", "▒", "a  line xxx",
		"○ Check Hypercompact", "– Set up Hypercoop for Claude Code", "1 of 12 done")
	if h.m.render() != "" && strings.Contains(h.m.render(), "38;") {
		t.Error("color with no color")
	}
}

func TestResize(t *testing.T) {
	h := ready(t)
	sizes := [][2]int{{60, 18}, {80, 24}, {120, 40}, {300, 90}, {59, 30}, {90, 17}, {10, 3}, {1, 1}, {62, 19}}
	check := func() {
		t.Helper()
		for _, s := range sizes {
			h.send(tea.WindowSizeMsg{Width: s[0], Height: s[1]})
			lines := strings.Split(h.text(), "\n")
			if len(lines) > s[1] {
				t.Errorf("screen %d at %v: %d rows", h.m.screen, s, len(lines))
			}
			for _, line := range lines {
				if lipgloss.Width(line) > s[0] {
					t.Errorf("screen %d at %v: too wide: %q", h.m.screen, s, line)
				}
			}
			if small := s[0] < minWidth || s[1] < minHeight; small != h.m.tooSmall() {
				t.Errorf("at %v tooSmall=%v", s, h.m.tooSmall())
			} else if small && s[0] >= 30 && s[1] >= 3 {
				h.has("Needs 60x18")
			}
			if !h.m.tooSmall() {
				h.has("HyperAI", " q ")
			}
		}
		h.send(tea.WindowSizeMsg{Width: 80, Height: 24})
	}
	check()
	h.press("enter")
	check()
	h.press("enter")
	check()
	// Nothing can be accepted while the plan is not on screen.
	h.send(tea.WindowSizeMsg{Width: 40, Height: 10})
	h.press("enter")
	if len(h.ran) != 0 {
		t.Fatal("installed from a screen that was too small")
	}
	h.send(tea.WindowSizeMsg{Width: 80, Height: 24})
	h.press("enter")
	h.report(engine.Event{Step: "install:coop", State: engine.Running, Line: strings.Repeat("y", 400)})
	check()
	h.finish("install:coop")
	h.on(resultScreen)
	for _, s := range sizes[:2] {
		h.send(tea.WindowSizeMsg{Width: s[0], Height: s[1]})
		for range 60 {
			h.press("down")
		}
		h.has("hypercomp update")
	}
}

// The opening and the slide stay inside the window at every moment.
func TestMotionStaysInside(t *testing.T) {
	for _, s := range [][2]int{{60, 18}, {80, 24}, {220, 60}} {
		h := newHarness(t, true, s[0], s[1])
		h.send(foundMsg(state()))
		check := func() {
			for _, line := range strings.Split(h.text(), "\n") {
				if lipgloss.Width(line) > s[0] {
					t.Fatalf("at %v after %v: %q", s, h.clock, line)
				}
			}
			if n := strings.Count(h.text(), "\n") + 1; n > s[1] {
				t.Fatalf("at %v: %d rows", s, n)
			}
		}
		for range 40 {
			check()
			h.pass(frame)
		}
		for _, k := range []string{"enter", "esc"} {
			h.press(k)
			for range 6 {
				check()
				h.pass(frame)
			}
		}
	}
}

// A screen that ends while steps run, after a panic or a lost terminal, stops
// them before the program does.
func TestCutOff(t *testing.T) {
	h := ready(t)
	h.toProgress()
	events := make(chan engine.Event)
	ctx, stop := context.WithCancel(context.Background())
	go func() {
		<-ctx.Done()
		events <- engine.Event{Step: "install:coop", State: engine.Failed}
		close(events)
	}()
	done := make(chan struct{})
	go func() { h.m.cutOff(stop, events); close(done) }()
	select {
	case <-done:
	case <-time.After(2 * time.Second):
		stop()
		t.Fatal("the steps were not stopped")
	}
	if h.m.running || !h.m.interrupted || h.m.runs["install:coop"].status != engine.Failed {
		t.Errorf("running=%v interrupted=%v", h.m.running, h.m.interrupted)
	}
}

// Below the minimum size the stop question is still asked and answered.
func TestStopWhenSmall(t *testing.T) {
	for answer, stops := range map[string]bool{"y": true, "n": false} {
		h := ready(t)
		h.toProgress()
		h.send(tea.WindowSizeMsg{Width: 40, Height: 10})
		h.press("q")
		h.has("Stop the installation?", "y stop")
		if h.ctx.Err() != nil {
			t.Fatal("stopped without asking")
		}
		h.press(answer)
		if h.m.confirm || (h.ctx.Err() != nil) != stops {
			t.Errorf("%s: confirm=%v stopped=%v", answer, h.m.confirm, h.ctx.Err() != nil)
		}
	}
}

func TestTickRate(t *testing.T) {
	for motion, least := range map[bool]time.Duration{true: time.Second / 31, false: time.Second / 5} {
		h := newHarness(t, motion, 80, 24)
		since := time.Now()
		h.m.tick()()
		if d := time.Since(since); d < least {
			t.Errorf("motion=%v: ticks every %v", motion, d)
		}
	}
}

// golden compares the screen with a file of testdata.
func (h *harness) golden(size [2]int) func(string) {
	t := h.t
	return func(name string) {
		t.Helper()
		var rows []string
		for _, r := range strings.Split(h.text(), "\n") {
			rows = append(rows, strings.TrimRight(r, " "))
		}
		// Plan joins paths with the separator of the system under test.
		got := strings.ReplaceAll(strings.Join(rows, "\n"), `\`, "/") + "\n"
		path := filepath.Join("testdata", fmt.Sprintf("%s-%dx%d.txt", name, size[0], size[1]))
		if *update {
			if err := os.MkdirAll("testdata", 0o755); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(path, []byte(got), 0o644); err != nil {
				t.Fatal(err)
			}
		}
		want, err := os.ReadFile(path)
		if err != nil {
			t.Fatal(err)
		}
		if got != strings.ReplaceAll(string(want), "\r\n", "\n") {
			t.Errorf("%s differs:\n%s", path, got)
		}
	}
}

// Golden frames. Rewrite them with: go test ./internal/tui -update
func TestGolden(t *testing.T) {
	for _, size := range [][2]int{{60, 18}, {80, 24}, {120, 40}} {
		h := newHarness(t, false, size[0], size[1])
		h.send(foundMsg(state()))
		golden := h.golden(size)
		golden("tools")
		h.press("enter")
		golden("clients")
		h.press("enter")
		golden("review")
		h.press("enter")
		h.report(
			engine.Event{Step: "install:compact", State: engine.Running},
			engine.Event{Step: "install:compact", State: engine.Done},
			engine.Event{Step: "install:coop", State: engine.Running, Line: "Downloading hypercoop"},
		)
		golden("progress")
		h.finish("install:coop")
		golden("failure")
		h.press("r")
		h.finish()
		golden("result")
	}
}

// Long Windows paths break at their separator, as the others do.
func TestWrapBreaksBothSeparators(t *testing.T) {
	plain := func(s string) string { return s }
	path := "writes ~/.config/opencode/plugins/hypercompact.js, ~/.config/opencode/opencode.json"
	want := strings.Join(wrap(path, "   ", 30, plain), "\n")
	got := strings.Join(wrap(strings.ReplaceAll(path, "/", `\`), "   ", 30, plain), "\n")
	if strings.ReplaceAll(got, `\`, "/") != want {
		t.Errorf("got:\n%s\nwant:\n%s", got, want)
	}
}

// The mark in the header is one letter: every row of each bar touches the next.
func TestRestingMarkIsConnected(t *testing.T) {
	if len(resting) != headerRows*2 {
		t.Fatalf("%d pixel rows", len(resting))
	}
	for _, bar := range "lr" {
		for i, row := range resting[1:] {
			shared := 0
			for x := range row {
				if rune(row[x]) == bar && rune(resting[i][x]) == bar {
					shared++
				}
			}
			// Two shared pixels read as a stroke; one reads as a loose block.
			if shared < 2 {
				t.Errorf("rows %d and %d of %c share %d pixels", i, i+1, bar, shared)
			}
		}
	}
}

// Further down the review, the Claude Code steps say which files stand in for
// the tools' folders.
func TestGoldenReviewClaude(t *testing.T) {
	for _, size := range [][2]int{{60, 18}, {80, 24}, {120, 40}} {
		h := newHarness(t, false, size[0], size[1])
		h.send(foundMsg(state()))
		h.press("enter", "enter")
		for range 12 {
			h.press("down")
		}
		h.golden(size)("review-claude")
	}
}
