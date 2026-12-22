package engine

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"os/exec"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"
)

// Status is where a step is.
type Status string

const (
	Waiting Status = "waiting"
	Running Status = "running"
	Done    Status = "done"
	Failed  Status = "failed"
	Skipped Status = "skipped"
)

// Event reports a step. Line is a line of output while the step runs; with done,
// failed or skipped it is a message about the outcome, and may be empty.
type Event struct {
	Step  string
	State Status
	Line  string
}

// Run runs steps in the order Plan returns them. Install steps run at the same
// time; all other steps run one at a time, because both tools write the same
// client files. A step is skipped when a step it depends on did not finish.
// Dependencies that are not in steps count as done, so a caller retries by
// passing only the steps that did not finish. When ctx is cancelled, Run stops
// the running processes and skips the rest. emit is never called concurrently,
// and the lines it gets are single lines without control characters.
func Run(ctx context.Context, steps []Step, emit func(Event)) {
	var mu sync.Mutex
	unfinished := map[string]string{} // ID to title
	for _, s := range steps {
		unfinished[s.ID] = s.Title
		emit(Event{Step: s.ID, State: Waiting})
	}
	send := func(e Event) {
		mu.Lock()
		defer mu.Unlock()
		if e.State == Done {
			delete(unfinished, e.Step)
		}
		if e.State != Running || e.Line == "" {
			e.Line = clean(strings.TrimSpace(e.Line))
			emit(e)
			return
		}
		// A step may pass on a command's whole output, so this, the only way
		// to emit, splits and cleans it.
		w := output{line: func(line string) { emit(Event{e.Step, e.State, line}) }}
		_, _ = w.Write([]byte(e.Line))
		w.flush()
	}
	one := func(s Step) {
		if ctx.Err() != nil {
			send(Event{s.ID, Skipped, "Interrupted."})
			return
		}
		mu.Lock()
		blocker := ""
		for _, d := range s.Depends {
			if title, ok := unfinished[d]; ok {
				blocker = title
			}
		}
		mu.Unlock()
		if blocker != "" {
			send(Event{s.ID, Skipped, "Not run because this step did not finish: " + blocker})
			return
		}
		send(Event{s.ID, Running, ""})
		// A panic would end the program with the terminal still in the state the
		// screen needs, so it fails the step instead.
		note, err := func() (note string, err error) {
			defer func() {
				if r := recover(); r != nil {
					err = fmt.Errorf("internal error: %v", r)
				}
			}()
			return s.run(ctx, func(line string) { send(Event{s.ID, Running, line}) })
		}()
		switch {
		case ctx.Err() != nil:
			send(Event{s.ID, Failed, "Interrupted."})
		case err != nil:
			send(Event{s.ID, Failed, err.Error()})
		default:
			send(Event{s.ID, Done, note})
		}
	}
	var wg sync.WaitGroup
	for _, s := range steps {
		if s.download {
			wg.Add(1)
			go func() {
				defer wg.Done()
				one(s)
			}()
		}
	}
	wg.Wait()
	for _, s := range steps {
		if !s.download {
			one(s)
		}
	}
}

// Command is one program to run.
type Command struct {
	Path string
	Args []string
	Dir  string
	Env  []string
}

// Runner runs a command, writes its combined output to out and stops the whole
// process tree when ctx is cancelled.
type Runner func(ctx context.Context, cmd Command, out io.Writer) error

const (
	maxCapture = 64 << 10 // output kept for parsing
	maxLine    = 500      // bytes of one reported line
)

// capture runs cmd. It returns the start of the output, up to maxCapture, and
// passes each line to line when line is not nil.
func (e Env) capture(ctx context.Context, cmd Command, line func(string)) (string, error) {
	run := e.Run
	if run == nil {
		run = runProcess
	}
	// Windows PowerShell started from PowerShell 7 inherits its module path and
	// then fails to load commands such as Get-FileHash.
	if e.OS == "windows" {
		cmd.Env = slices.DeleteFunc(slices.Clone(cmd.Env), func(v string) bool {
			name, _, _ := strings.Cut(v, "=")
			return strings.EqualFold(name, "PSModulePath")
		})
	}
	w := &output{line: line}
	err := run(ctx, cmd, w)
	w.flush()
	return w.head.String(), err
}

type output struct {
	head    bytes.Buffer
	partial []byte
	line    func(string)
}

func (o *output) Write(p []byte) (int, error) {
	o.head.Write(p[:min(len(p), maxCapture-o.head.Len())])
	for _, b := range p {
		switch {
		case b == '\n':
			o.flush()
		case len(o.partial) < maxLine:
			o.partial = append(o.partial, b)
		}
	}
	return len(p), nil
}

func (o *output) flush() {
	s := clean(string(o.partial))
	o.partial = o.partial[:0]
	if o.line != nil && strings.TrimSpace(s) != "" {
		o.line(s)
	}
}

// clean drops the control characters that would let a command's output move the
// cursor or talk to the terminal. A line break becomes a space.
func clean(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r == '\n':
			return ' '
		case unicode.IsControl(r) && r != '\t', unicode.Is(unicode.Bidi_Control, r):
			return -1
		}
		return r
	}, strings.ToValidUTF8(s, ""))
}

func runProcess(ctx context.Context, c Command, out io.Writer) error {
	cmd := exec.CommandContext(ctx, c.Path, c.Args...)
	cmd.Dir, cmd.Env = c.Dir, c.Env
	cmd.Stdout, cmd.Stderr = out, out
	cmd.WaitDelay = 3 * time.Second
	cleanup := killTree(cmd)
	err := cmd.Run()
	cleanup(ctx.Err() != nil)
	// The program succeeded but left a child holding the output open.
	if errors.Is(err, exec.ErrWaitDelay) && ctx.Err() == nil {
		return nil
	}
	return err
}
