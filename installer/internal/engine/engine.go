// Package engine holds everything the installer does, without drawing it:
// Detect finds what is installed, Plan lists the steps and Run runs them.
package engine

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
)

// Tool is one of the two tools the installer installs.
type Tool string

// Client is a coding client the tools can be set up for.
type Client string

const (
	Compact Tool = "compact"
	Coop    Tool = "coop"

	Claude   Client = "claude"
	Codex    Client = "codex"
	OpenCode Client = "opencode"
	Agy      Client = "agy"
)

// Tools and Clients list every value in the order the installer shows them.
var (
	Tools   = []Tool{Compact, Coop}
	Clients = []Client{Claude, Codex, OpenCode, Agy}
)

// Action is what can be done with a tool.
type Action string

const (
	Install   Action = "install"
	Update    Action = "update"
	Repair    Action = "repair" // set up again, and add or remove clients
	Uninstall Action = "uninstall"
)

// Name is the product name.
func (t Tool) Name() string {
	if t == Compact {
		return "Hypercompact"
	}
	return "Hypercoop"
}

// Command is the name of the tool's program.
func (t Tool) Command() string {
	if t == Compact {
		return "hypercomp"
	}
	return "hypercoop"
}

// Update is the tool's own update command.
func (t Tool) Update() string { return t.Command() + " update" }

// Name is the client's product name.
func (c Client) Name() string {
	switch c {
	case Claude:
		return "Claude Code"
	case Codex:
		return "Codex CLI"
	case OpenCode:
		return "OpenCode"
	}
	return "Antigravity"
}

// Env is the machine the installer works on. Tests point it at a temporary home.
type Env struct {
	Home    string
	Path    string   // PATH
	OS      string   // as runtime.GOOS
	Arch    string   // as runtime.GOARCH
	Vars    []string // environment passed to commands, as KEY=value
	Scripts string   // directory with the tool scripts; empty downloads them
	Run     Runner   // nil runs real processes

	newVersion bool // set by Plan: a tool is installed or updated first
	setUp      bool // set by Plan: Claude Code may already have that tool
}

func (e Env) getenv(key string) string {
	for i := len(e.Vars) - 1; i >= 0; i-- {
		k, v, _ := strings.Cut(e.Vars[i], "=")
		if k == key || (e.OS == "windows" && strings.EqualFold(k, key)) {
			return v
		}
	}
	return ""
}

// installDir is where the tool's install script puts its program.
func (e Env) installDir(t Tool) string {
	if e.OS == "windows" {
		local := e.getenv("LOCALAPPDATA")
		if local == "" {
			local = filepath.Join(e.Home, "AppData", "Local")
		}
		// The Hypercompact script takes no environment variable on Windows.
		if t == Compact {
			return filepath.Join(local, "Hypercompact", "bin")
		}
		if dir := e.getenv("HYPERCOOP_INSTALL_DIR"); dir != "" {
			return dir
		}
		return filepath.Join(local, "Programs", "hypercoop")
	}
	key := "HYPERCOOP_INSTALL_DIR"
	if t == Compact {
		key = "HYPERCOMPACT_INSTALL_DIR"
	}
	if dir := e.getenv(key); dir != "" {
		return dir
	}
	return filepath.Join(e.Home, ".local", "bin")
}

// find returns the path of the program name in the given directories, or "".
func (e Env) find(name string, dirs ...string) string {
	exts := []string{""}
	if e.OS == "windows" {
		exts = []string{".exe", ".cmd", ".bat"}
	}
	for _, dir := range dirs {
		if !filepath.IsAbs(dir) {
			continue
		}
		for _, ext := range exts {
			p := filepath.Join(dir, name+ext)
			info, err := os.Stat(p)
			if err == nil && !info.IsDir() && (e.OS == "windows" || info.Mode()&0o111 != 0) {
				return p
			}
		}
	}
	return ""
}

func (e Env) pathDirs() []string { return filepath.SplitList(e.Path) }

func (e Env) onPath(dir string) bool {
	return slices.ContainsFunc(e.pathDirs(), func(p string) bool {
		if p == "" {
			return false
		}
		a, b := filepath.Clean(p), filepath.Clean(dir)
		return a == b || (e.OS == "windows" && strings.EqualFold(a, b))
	})
}

// ToolState describes one tool on this machine.
type ToolState struct {
	Installed   bool
	Version     string          // "unknown" when the program does not report one
	Bin         string          // where the program is, or where the install puts it
	OnPath      bool            // whether the directory of Bin is in PATH
	Unavailable string          // why the tool cannot be installed here; empty if it can
	Clients     map[Client]bool // set up for this tool; empty when not installed
	// UpdateFirst is true when the installed version has no uninstall command.
	UpdateFirst bool
	// ClientsUnknown is true when the tool could not say which clients it is
	// set up for; Clients then holds only those it did report.
	ClientsUnknown bool
}

// State is what Detect found.
type State struct {
	Env     Env
	Tools   map[Tool]ToolState
	Clients map[Client]bool // found in PATH
}

// detectLimit bounds Detect as a whole.
const detectLimit = 4500 * time.Millisecond

// Detect finds the installed tools with their version and the clients they are
// set up for, and the clients. It only asks the tools, within detectLimit; what
// it cannot learn in time counts as not set up.
func Detect(ctx context.Context, env Env) State {
	ctx, cancel := context.WithTimeout(ctx, detectLimit)
	defer cancel()
	s := State{Env: env, Tools: map[Tool]ToolState{}, Clients: map[Client]bool{}}
	for _, c := range Clients {
		s.Clients[c] = env.find(string(c), env.pathDirs()...) != ""
	}
	var mu sync.Mutex
	var wg sync.WaitGroup
	for _, t := range Tools {
		wg.Add(1)
		go func() {
			defer wg.Done()
			ts := detectTool(ctx, env, t)
			mu.Lock()
			s.Tools[t] = ts
			mu.Unlock()
		}()
	}
	wg.Wait()
	return s
}

func detectTool(ctx context.Context, env Env, t Tool) ToolState {
	var ts ToolState
	if t == Coop && env.OS == "windows" && env.Arch == "arm64" {
		ts.Unavailable = "Hypercoop has no Windows ARM64 build."
	}
	ts.Bin = env.find(t.Command(), env.pathDirs()...)
	if ts.Bin == "" {
		ts.Bin = env.find(t.Command(), env.installDir(t))
	}
	if ts.Bin == "" {
		ext := ""
		if env.OS == "windows" {
			ext = ".exe"
		}
		ts.Bin = filepath.Join(env.installDir(t), t.Command()+ext)
	} else {
		ts.Installed = true
		ts.Version = toolVersion(ctx, env, ts.Bin)
		detectSetup(ctx, env, t, &ts)
	}
	ts.OnPath = env.onPath(filepath.Dir(ts.Bin))
	return ts
}

// toolVersion is what the program reports with --version, or "unknown".
func toolVersion(ctx context.Context, env Env, bin string) string {
	out, err := env.capture(ctx, Command{Path: bin, Args: []string{"--version"}, Env: env.Vars}, nil)
	first, _, _ := strings.Cut(out, "\n")
	f := strings.Fields(first)
	if err != nil || len(f) == 0 {
		return "unknown"
	}
	v := clean(f[len(f)-1])
	return strings.ToValidUTF8(v[:min(len(v), 40)], "")
}

// detectSetup asks an installed tool what it is set up for.
func detectSetup(ctx context.Context, env Env, t Tool, ts *ToolState) {
	vars := env.varsWith(filepath.Dir(ts.Bin))
	own := func(args ...string) Command { return Command{Path: ts.Bin, Args: args, Env: vars} }
	ts.Clients = map[Client]bool{}
	if t == Compact {
		set, _, err := compactStatus(ctx, env, own)
		ts.ClientsUnknown = err != nil
		for _, c := range Clients {
			if set[c] {
				ts.Clients[c] = true
			}
		}
		return
	}
	var mu sync.Mutex
	var wg sync.WaitGroup
	wg.Add(1)
	go func() {
		defer wg.Done()
		out, err := env.capture(ctx, own("--help"), nil)
		// The uninstall step asks again, so not knowing only adds an update.
		ts.UpdateFirst = err != nil || !strings.Contains(out, "uninstall")
	}()
	for _, c := range Clients {
		wg.Add(1)
		go func() {
			defer wg.Done()
			registered, answered, _ := coopRegistered(ctx, env, own, c, nil)
			mu.Lock()
			defer mu.Unlock()
			if registered {
				ts.Clients[c] = true
			}
			if !answered {
				ts.ClientsUnknown = true
			}
		}()
	}
	wg.Wait()
}

// varsWith is Vars with the directories that are not in PATH added to it.
func (e Env) varsWith(dirs ...string) []string {
	path := e.Path
	for _, dir := range dirs {
		if !e.onPath(dir) {
			path += string(os.PathListSeparator) + dir
		}
	}
	return append(slices.Clone(e.Vars), "PATH="+path)
}

// MissingPath lists the directories of the chosen tools that are not in PATH.
func (s State) MissingPath(tools []Tool) []string {
	var dirs []string
	for _, t := range tools {
		ts := s.Tools[t]
		if dir := filepath.Dir(ts.Bin); ts.Unavailable == "" && !ts.OnPath && !slices.Contains(dirs, dir) {
			dirs = append(dirs, dir)
		}
	}
	return dirs
}
