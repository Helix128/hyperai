// Command hyperai installs Hypercompact and Hypercoop.
package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"os"
	"os/signal"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"syscall"

	"github.com/Helix128/hyperai/installer/internal/engine"
	"github.com/Helix128/hyperai/installer/internal/plain"
	"github.com/Helix128/hyperai/installer/internal/tui"
)

const usage = `Usage: hyperai [flags]

Installs Hypercompact, Hypercoop or both, and sets them up for your clients.

  --tools compact,coop                  tools to install (default: both)
  --clients claude,codex,agy,opencode   clients to set up (default: the ones found)
  --dry-run                             print the plan and change nothing
  --yes                                 run the plan
  --scripts DIR                         read the tool install scripts from DIR
                                        instead of downloading them
  --help                                print this help

In a terminal, without --yes and --dry-run, a screen asks what to install.
HYPERAI_NO_MOTION=1 turns its animation off and NO_COLOR its colors.

Exit codes: 0 all done, 1 a step failed, 2 wrong use or --yes missing,
130 interrupted or output closed.
`

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM, syscall.SIGHUP)
	defer stop()
	// Without this, writing to a closed pipe ends the program before it stops
	// the processes it started. run treats the failed write as an interruption.
	signal.Notify(make(chan os.Signal, 1), syscall.SIGPIPE)
	os.Exit(run(ctx, os.Args[1:], os.Stdout, os.Stderr))
}

// stopOnError cancels the run when the output can no longer be written.
type stopOnError struct {
	w      io.Writer
	cancel context.CancelFunc
}

func (s stopOnError) Write(p []byte) (int, error) {
	n, err := s.w.Write(p)
	if err != nil {
		s.cancel()
	}
	return n, err
}

func run(ctx context.Context, args []string, out, errOut io.Writer) int {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	out = stopOnError{out, cancel}
	f := flag.NewFlagSet("hyperai", flag.ContinueOnError)
	f.SetOutput(io.Discard)
	tools := f.String("tools", "", "")
	clients := f.String("clients", "", "")
	dryRun := f.Bool("dry-run", false, "")
	yes := f.Bool("yes", false, "")
	scripts := f.String("scripts", "", "")
	wrong := func(format string, a ...any) int {
		fmt.Fprintf(errOut, "hyperai: "+format+"\nRun hyperai --help for the flags.\n", a...)
		return 2
	}
	if err := f.Parse(args); errors.Is(err, flag.ErrHelp) {
		fmt.Fprint(out, usage)
		return 0
	} else if err != nil {
		return wrong("%v", err)
	}
	if f.NArg() > 0 {
		return wrong("unexpected argument %q", f.Arg(0))
	}
	set := map[string]bool{}
	f.Visit(func(fl *flag.Flag) { set[fl.Name] = true })
	chosenTools, err := list(*tools, set["tools"], "--tools", engine.Tools)
	if err != nil {
		return wrong("%v", err)
	}
	chosenClients, err := list(*clients, set["clients"], "--clients", engine.Clients)
	if err != nil {
		return wrong("%v", err)
	}

	home, err := os.UserHomeDir()
	if err != nil {
		fmt.Fprintln(errOut, "hyperai:", err)
		return 1
	}
	// A relative home would install under the current directory.
	if !filepath.IsAbs(home) {
		return wrong("the home directory %q is not an absolute path.", home)
	}
	env := engine.Env{
		Home: home, Path: os.Getenv("PATH"), OS: runtime.GOOS, Arch: runtime.GOARCH,
		Vars: os.Environ(), Scripts: *scripts,
	}
	// The screen needs a person at a terminal; the flags that answer for them
	// keep the plain lines.
	if !*yes && !*dryRun && os.Getenv("TERM") != "dumb" && isTerminal(os.Stdin) && isTerminal(os.Stdout) {
		return tui.Run(ctx, tui.Options{
			Env: env, Tools: chosenTools, Clients: chosenClients,
			Motion: os.Getenv("HYPERAI_NO_MOTION") != "1",
		}, os.Stdin, os.Stdout, errOut)
	}
	s := engine.Detect(ctx, env)
	if ctx.Err() != nil {
		return 130
	}
	if !set["tools"] {
		chosenTools = engine.Tools
	}
	for _, t := range chosenTools {
		if why := s.Tools[t].Unavailable; why != "" && set["tools"] {
			return wrong("%s Leave %s out of --tools.", why, t)
		}
	}
	if !set["clients"] {
		for _, c := range engine.Clients {
			if s.Clients[c] {
				chosenClients = append(chosenClients, c)
			}
		}
	}
	outcome := plain.Run(ctx, s, plain.Options{
		Choice: engine.Choice{Tools: chosenTools, Clients: chosenClients},
		DryRun: *dryRun, Yes: *yes,
	}, out)
	switch {
	case ctx.Err() != nil:
		return 130
	case outcome == plain.Failed:
		return 1
	case outcome == plain.Unconfirmed:
		return 2
	}
	return 0
}

// list reads a comma separated flag value made of the allowed names.
func list[T ~string](value string, set bool, name string, allowed []T) ([]T, error) {
	if !set {
		return nil, nil
	}
	var out []T
	for _, part := range strings.Split(value, ",") {
		v := T(strings.TrimSpace(part))
		if !slices.Contains(allowed, v) {
			names := make([]string, len(allowed))
			for i, a := range allowed {
				names[i] = string(a)
			}
			return nil, fmt.Errorf("unknown value %q for %s; use %s", v, name, strings.Join(names, ","))
		}
		out = append(out, v)
	}
	return out, nil
}
