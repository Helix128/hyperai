package tui

import (
	"context"
	"fmt"
	"io"
	"os"
	"strings"

	tea "charm.land/bubbletea/v2"

	"github.com/Helix128/hyperai/installer/internal/engine"
	"github.com/Helix128/hyperai/installer/internal/plain"
)

// Options is what the screen starts with.
type Options struct {
	Env     engine.Env
	Tools   []engine.Tool   // chosen with --tools; nil is both
	Clients []engine.Client // chosen with --clients; nil is the ones found
	Motion  bool
}

// Run shows the screen until the person leaves or ctx ends, restores the
// terminal, prints the outcome to out and returns the exit code.
func Run(ctx context.Context, o Options, in *os.File, out *os.File, errOut io.Writer) int {
	look, stopLooking := context.WithCancel(ctx)
	defer stopLooking()
	var events <-chan engine.Event
	var stop context.CancelFunc
	m := New(Config{
		Motion: o.Motion, Tools: o.Tools, Clients: o.Clients,
		Detect: func() engine.State { return engine.Detect(look, o.Env) },
		Run: func(c context.Context, steps []engine.Step) <-chan engine.Event {
			c, stop = context.WithCancel(c)
			ch := make(chan engine.Event, 1024)
			events = ch
			go func() {
				defer close(ch)
				engine.Run(c, steps, func(e engine.Event) { ch <- e })
			}()
			return ch
		},
	})
	// Signals arrive through ctx, so the running steps are stopped before the
	// program ends.
	options := []tea.ProgramOption{tea.WithInput(in), tea.WithOutput(out), tea.WithFPS(30), tea.WithoutSignalHandler()}
	if os.Getenv("NO_COLOR") != "" {
		// Bubble Tea reads only values such as 1 and true; any value counts.
		options = append(options, tea.WithEnvironment(append(os.Environ(), "NO_COLOR=1")))
	}
	p := tea.NewProgram(m, options...)
	ended := make(chan struct{})
	go func() {
		select {
		case <-ctx.Done():
			p.Send(interruptMsg{})
		case <-ended:
		}
	}()
	_, err := p.Run()
	close(ended)

	// The screen can end before the steps do, after a panic or a lost terminal:
	// stop them and take in what they report.
	m.cutOff(stop, events)
	m.interrupted = m.interrupted || !m.ran && ctx.Err() != nil
	m.summary(out)
	switch {
	case err != nil && ctx.Err() == nil:
		fmt.Fprintln(errOut, "hyperai:", err)
		return 1
	case m.interrupted:
		return 130
	case m.ran && !m.report().OK:
		return 1
	}
	return 0
}

// cutOff stops the steps that are still running and takes in their last events.
func (m *Model) cutOff(stop context.CancelFunc, events <-chan engine.Event) {
	if stop == nil || !m.running {
		return
	}
	stop()
	for e := range events {
		m.event(e)
	}
	m.running, m.interrupted = false, true
}

// summary leaves the outcome in the terminal's scrollback.
func (m *Model) summary(out io.Writer) {
	switch {
	case !m.ran:
		fmt.Fprintln(out, "HyperAI: nothing was installed or changed. Run hyperai again when you are ready.")
		return
	case m.interrupted:
		fmt.Fprintln(out, "HyperAI: stopped. Finished steps stay. Run hyperai again to do the rest.")
	case m.report().OK:
		fmt.Fprintln(out, "HyperAI: "+strings.ToLower(m.words().done)+".")
	default:
		fmt.Fprintln(out, "HyperAI: some steps did not finish.")
	}
	plain.Result(out, m.report())
}
