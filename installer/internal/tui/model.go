// Package tui is the installer's screen, a Bubble Tea model over the engine's
// Plan and Event. It runs no command itself.
package tui

import (
	"context"
	"slices"
	"strings"
	"time"

	tea "charm.land/bubbletea/v2"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

const (
	frame     = time.Second / 30
	introFor  = 1150 * time.Millisecond
	slideFor  = 160 * time.Millisecond
	glideFor  = 90 * time.Millisecond
	fillFor   = 220 * time.Millisecond
	holdFor   = 450 * time.Millisecond // between the last step and the result
	glintFor  = 700 * time.Millisecond
	tailLines = 8

	minWidth, minHeight = 60, 18
)

type screen int

const (
	toolsScreen screen = iota
	clientsScreen
	reviewScreen
	progressScreen
	resultScreen
)

// Config is what the screen needs from outside.
type Config struct {
	Detect func() engine.State
	// Run runs steps and closes the channel when they are over.
	Run     func(context.Context, []engine.Step) <-chan engine.Event
	Plan    func(engine.State, engine.Choice) []engine.Step // nil is engine.Plan
	Now     func() time.Time
	Motion  bool
	Tools   []engine.Tool   // chosen with --tools; nil is both
	Clients []engine.Client // chosen with --clients; nil is the ones found
}

type stepRun struct {
	status     engine.Status
	lines      []string // the last output lines
	message    string
	start, end time.Time
}

// Model is the whole screen.
type Model struct {
	cfg    Config
	width  int
	height int
	theme  theme

	screen  screen
	cursor  int
	from    int // row the cursor glides from
	scroll  int
	follow  bool                 // the progress list follows the running step
	tools   map[engine.Tool]bool // whether to install a missing tool
	pick    map[engine.Tool]int  // the entry of offers for an installed tool
	clients map[engine.Client]bool
	// touched clients keep their value when the clients screen opens again.
	touched map[engine.Client]bool
	found   *engine.State // nil until detection ends
	notice  string

	steps   []engine.Step
	runs    map[string]*stepRun
	events  <-chan engine.Event
	cancel  context.CancelFunc
	running bool
	confirm bool // asking whether to stop
	leaving bool // stopping, and quitting when the steps are over
	ran     bool

	reviewed                                time.Time // when the review opened
	now                                     time.Time
	intro, slide, glide, began, ended, seen time.Time
	direction                               int
	ticking                                 bool

	interrupted bool
}

type (
	foundMsg     engine.State
	eventsMsg    []engine.Event
	ranMsg       struct{}
	tickMsg      time.Time
	interruptMsg struct{}
)

// New builds the model on its first screen.
func New(cfg Config) *Model {
	if cfg.Now == nil {
		cfg.Now = time.Now
	}
	if cfg.Plan == nil {
		cfg.Plan = engine.Plan
	}
	m := &Model{
		pick: map[engine.Tool]int{},
		cfg:  cfg, theme: theme{depth: trueColor, dark: true},
		tools: map[engine.Tool]bool{}, clients: map[engine.Client]bool{}, touched: map[engine.Client]bool{},
	}
	for _, t := range engine.Tools {
		m.tools[t] = cfg.Tools == nil || slices.Contains(cfg.Tools, t)
	}
	for _, c := range cfg.Clients {
		m.clients[c] = true
	}
	m.now = cfg.Now()
	if cfg.Motion {
		m.intro = m.now
	}
	return m
}

func (m *Model) Init() tea.Cmd {
	detect := func() tea.Msg { return foundMsg(m.cfg.Detect()) }
	m.ticking = m.moving()
	cmds := []tea.Cmd{detect, tea.RequestBackgroundColor}
	if m.ticking {
		cmds = append(cmds, m.tick())
	}
	return tea.Batch(cmds...)
}

func (m *Model) tick() tea.Cmd {
	every := frame
	if !m.cfg.Motion {
		every = time.Second / 4 // only the elapsed time changes
	}
	return tea.Tick(every, func(t time.Time) tea.Msg { return tickMsg(t) })
}

func (m *Model) since(t time.Time, d time.Duration) bool {
	return !t.IsZero() && m.now.Sub(t) < d
}

func (m *Model) introducing() bool { return m.since(m.intro, introFor) }

// moving reports whether the next frame can differ without any input. The ticker
// stops when it is false.
func (m *Model) moving() bool {
	return m.introducing() || m.since(m.slide, slideFor) || m.since(m.glide, glideFor) ||
		m.running || m.screen == progressScreen && !m.ended.IsZero() ||
		m.screen == resultScreen && m.since(m.seen, glintFor) ||
		m.found == nil && m.cfg.Motion && m.screen < progressScreen
}

func (m *Model) Update(msg tea.Msg) (tea.Model, tea.Cmd) {
	m.now = m.cfg.Now()
	var cmd tea.Cmd
	switch msg := msg.(type) {
	case tea.WindowSizeMsg:
		m.width, m.height = msg.Width, msg.Height
	case tea.ColorProfileMsg:
		m.theme.depth = depthOf(msg.Profile.String())
	case tea.BackgroundColorMsg:
		m.theme.dark = msg.IsDark()
	case tea.KeyPressMsg:
		cmd = m.key(msg.String())
	case foundMsg:
		m.detected(engine.State(msg))
	case eventsMsg:
		for _, e := range msg {
			m.event(e)
		}
		cmd = m.listen()
	case ranMsg:
		cmd = m.finished()
	case interruptMsg:
		cmd = m.interrupt()
	case tickMsg:
		m.ticking = false
		if m.screen == progressScreen && !m.running && !m.ended.IsZero() && m.now.Sub(m.ended) >= holdFor {
			m.result()
		}
	}
	if !m.ticking && m.moving() {
		m.ticking = true
		cmd = tea.Batch(cmd, m.tick())
	}
	return m, cmd
}

func (m *Model) detected(s engine.State) {
	m.found, m.notice = &s, ""
	for _, t := range engine.Tools {
		// A tool that was not chosen, by --tools or by space, is left as is.
		if s.Tools[t].Installed && !m.tools[t] {
			m.pick[t] = len(offers) - 1
		}
		m.tools[t] = s.Tools[t].Unavailable == "" && (m.tools[t] || s.Tools[t].Installed)
	}
}

func (m *Model) unavailable(t engine.Tool) string {
	if m.found == nil {
		return ""
	}
	return m.found.Tools[t].Unavailable
}

func (m *Model) choice() engine.Choice {
	c := engine.Choice{Actions: map[engine.Tool]engine.Action{}}
	clients := false
	for _, t := range engine.Tools {
		if !m.tools[t] || m.installed(t) && m.action(t) == leave {
			continue
		}
		c.Tools = append(c.Tools, t)
		if m.installed(t) {
			c.Actions[t] = m.action(t)
		}
		clients = clients || m.action(t) == engine.Install || m.action(t) == engine.Repair
	}
	if !clients {
		return c
	}
	var setUp map[engine.Client]bool
	if m.found != nil {
		setUp = m.setUp()
	}
	for _, cl := range engine.Clients {
		switch {
		case m.clients[cl]:
			c.Clients = append(c.Clients, cl)
		case setUp[cl]:
			c.Remove = append(c.Remove, cl)
		}
	}
	return c
}

func (m *Model) rows() int {
	switch m.screen {
	case toolsScreen:
		return len(engine.Tools)
	case clientsScreen:
		return len(engine.Clients)
	}
	return 0
}

func (m *Model) animate(t *time.Time) {
	if m.cfg.Motion {
		*t = m.now
	}
}

// go_ changes the screen. direction is 1 forward and -1 back.
func (m *Model) go_(s screen, direction int) {
	m.screen, m.direction = s, direction
	m.cursor, m.from, m.scroll, m.notice = 0, 0, 0, ""
	m.glide = time.Time{}
	m.animate(&m.slide)
}

func (m *Model) key(k string) tea.Cmd {
	quit := k == "q" || k == "ctrl+c"
	if m.leaving {
		return nil
	}
	// The stop question is asked and answered at any size.
	if m.confirm {
		if quit || k == "y" {
			return m.interrupt()
		}
		m.confirm = false
		return nil
	}
	if m.introducing() && !m.tooSmall() {
		m.intro = time.Time{}
		if quit {
			return m.quit()
		}
		return nil
	}
	if m.tooSmall() && !quit {
		// Nothing can be accepted that was not on screen.
		return nil
	}
	if quit {
		if m.running {
			m.confirm = true
			return nil
		}
		return m.quit()
	}
	switch k {
	case "up", "k":
		m.move(-1)
	case "down", "j":
		m.move(1)
	case "left", "h":
		m.change(-1)
	case "right", "l":
		m.change(1)
	case "space":
		m.toggle()
	case "y":
		// Keys that arrive in one burst must not confirm a review that was
		// not drawn yet.
		if m.screen == reviewScreen && m.removes() && !m.since(m.reviewed, slideFor+frame) {
			return m.run()
		}
	case "enter":
		return m.enter()
	case "esc":
		switch {
		case m.screen == reviewScreen && m.needsClients():
			m.go_(clientsScreen, -1)
		case m.screen == reviewScreen || m.screen == clientsScreen:
			m.go_(toolsScreen, -1)
		}
	case "r":
		if m.screen == resultScreen {
			return m.retry()
		}
	}
	return nil
}

func (m *Model) move(d int) {
	n := m.rows()
	if n == 0 {
		m.follow = false
		m.scroll = max(min(m.scroll+d, m.maxScroll()), 0)
		return
	}
	next := max(min(m.cursor+d, n-1), 0)
	if next != m.cursor {
		m.from, m.cursor, m.notice = m.cursor, next, ""
		m.animate(&m.glide)
	}
}

func (m *Model) toggle() {
	m.notice = ""
	switch m.screen {
	case toolsScreen:
		switch t := engine.Tools[m.cursor]; {
		case m.installed(t):
			m.pick[t] = (m.pick[t] + 1) % len(offers)
		case m.unavailable(t) == "":
			m.tools[t] = !m.tools[t]
		}
	case clientsScreen:
		c := engine.Clients[m.cursor]
		m.clients[c], m.touched[c] = !m.clients[c], true
	}
}

// change moves to the action before or after, on an installed tool.
func (m *Model) change(d int) {
	if m.screen != toolsScreen || !m.installed(engine.Tools[m.cursor]) {
		return
	}
	t := engine.Tools[m.cursor]
	m.pick[t], m.notice = max(min(m.pick[t]+d, len(offers)-1), 0), ""
}

func (m *Model) enter() tea.Cmd {
	switch m.screen {
	case toolsScreen:
		switch {
		case m.found == nil:
			m.notice = "Still looking for installed tools. One moment."
		case len(m.choice().Tools) > 0 && m.needsClients():
			m.preselect()
			m.go_(clientsScreen, 1)
		case len(m.choice().Tools) > 0:
			m.review_()
		case slices.ContainsFunc(engine.Tools, m.installed):
			m.notice = "Nothing to do. Change an action to continue."
		default:
			m.notice = "Choose at least one tool with space."
		}
	case clientsScreen:
		m.review_()
	case reviewScreen:
		if len(m.steps) == 0 || m.removes() {
			return nil // a removal needs y
		}
		return m.run()
	case resultScreen:
		return m.quit()
	}
	return nil
}

func (m *Model) review_() {
	m.go_(reviewScreen, 1)
	m.steps, m.reviewed = m.planSteps(), m.now
}

// run starts the accepted plan.
func (m *Model) run() tea.Cmd {
	m.runs = map[string]*stepRun{}
	m.go_(progressScreen, 1)
	return m.start(m.steps)
}

func (m *Model) start(steps []engine.Step) tea.Cmd {
	ctx, cancel := context.WithCancel(context.Background())
	m.cancel, m.running, m.ran, m.follow = cancel, true, true, true
	m.began, m.ended = m.now, time.Time{}
	for _, s := range steps {
		m.runs[s.ID] = &stepRun{status: engine.Waiting}
	}
	m.events = m.cfg.Run(ctx, steps)
	return m.listen()
}

// listen waits for events and takes all that are there, so a command that prints
// a lot costs one update for each batch.
func (m *Model) listen() tea.Cmd {
	ch := m.events
	return func() tea.Msg {
		e, ok := <-ch
		if !ok {
			return ranMsg{}
		}
		batch := eventsMsg{e}
		for len(batch) < 256 {
			select {
			case e, ok := <-ch:
				if !ok {
					return batch
				}
				batch = append(batch, e)
			default:
				return batch
			}
		}
		return batch
	}
}

func (m *Model) event(e engine.Event) {
	r := m.runs[e.Step]
	if r == nil {
		return
	}
	switch e.State {
	case engine.Waiting:
	case engine.Running:
		if r.status != engine.Running {
			r.start = m.now
		}
		if e.Line != "" {
			r.lines = append(r.lines, e.Line)
			if len(r.lines) > tailLines {
				r.lines = r.lines[1:]
			}
		}
	default:
		r.message, r.end = e.Line, m.now
	}
	r.status = e.State
}

func (m *Model) finished() tea.Cmd {
	m.running, m.confirm, m.ended = false, false, m.now
	m.cancel()
	if m.leaving {
		return tea.Quit
	}
	if !m.cfg.Motion {
		m.result()
	}
	return nil
}

func (m *Model) result() {
	m.go_(resultScreen, 1)
	m.animate(&m.seen)
}

// retry runs the steps that did not finish again.
func (m *Model) retry() tea.Cmd {
	var again []engine.Step
	for _, s := range m.steps {
		if m.runs[s.ID].status != engine.Done {
			again = append(again, s)
		}
	}
	if len(again) == 0 {
		return nil
	}
	m.go_(progressScreen, -1)
	return m.start(again)
}

// interrupt stops the steps and quits once they are over.
func (m *Model) interrupt() tea.Cmd {
	if !m.running {
		// A finished result stays what it is.
		if m.screen != resultScreen {
			m.interrupted = true
		}
		return tea.Quit
	}
	m.confirm, m.leaving, m.interrupted = false, true, true
	m.cancel()
	return nil
}

func (m *Model) quit() tea.Cmd {
	if !m.ran {
		m.interrupted = true
	}
	return tea.Quit
}

// report is the outcome of the run so far.
func (m *Model) report() engine.Report {
	states, messages := map[string]engine.Status{}, map[string]string{}
	for id, r := range m.runs {
		states[id], messages[id] = r.status, r.message
	}
	c := m.choice()
	// Remove would make an uninstall read as one that keeps the program. The
	// screen only removes clients by repairing, and the steps say which.
	if m.has(engine.Uninstall) {
		c.Remove = nil
	}
	r := engine.Summarize(*m.found, c, m.steps, states, messages)
	// A repair that took the tool from a client that had it is not only a repair.
	for i, t := range r.Tools {
		var from []engine.Client
		for _, c := range t.Clients {
			if c.Removed && c.Status == engine.Done && c.Before {
				from = append(from, c.Client)
			}
		}
		if len(from) > 0 && strings.HasPrefix(t.State, "repaired") {
			r.Tools[i].State = "removed from " + names(from)
		}
	}
	return r
}
