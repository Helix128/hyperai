package engine

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

// Choice is what the person picked.
type Choice struct {
	Tools   []Tool
	Clients []Client
	// Actions holds what to do with a tool; see Action for the default.
	Actions map[Tool]Action
	// Remove lists clients to take the tools away from. With Repair it is the
	// modify part; with Uninstall it keeps the program, and empty means all.
	Remove []Client
}

// Action is what to do with a chosen tool: the picked one, or else Install for a
// missing tool and Repair for an installed one.
func (c Choice) Action(s State, t Tool) Action {
	if a := c.Actions[t]; a != "" {
		return a
	}
	if s.Tools[t].Installed {
		return Repair
	}
	return Install
}

// Step is one thing Run does.
type Step struct {
	ID      string
	Title   string
	Tool    Tool
	Client  Client   // empty when the step belongs to no client
	Depends []string // IDs of the steps that must be done first
	Command string   // the command to show, and to run by hand if the step fails
	Writes  []string // what the step creates or changes
	Removes []string // what the step deletes
	Note    string   // shown with the result when the step is done

	download bool // may run while other downloads run
	run      func(ctx context.Context, line func(string)) (note string, err error)
}

// scriptSources are the tools' published install scripts, the same addresses as
// the site's install commands.
var scriptSources = map[Tool]string{
	Compact: "https://raw.githubusercontent.com/Helix128/hypercompact/main/scripts/install-release",
	Coop:    "https://raw.githubusercontent.com/Helix128/hypercoop/main/scripts/install",
}

var skipSetup = map[Tool]string{Compact: "HYPERCOMPACT_SKIP_SETUP", Coop: "HYPERCOOP_SKIP_SETUP"}

// Plan lists the steps for a choice, each after the steps it depends on. A tool
// that is already installed gets no install step.
func Plan(s State, c Choice) []Step {
	env := s.Env
	var installs, steps []Step
	// Client setup and verification run with the install directories in PATH,
	// because hypercoop doctor looks the programs up there.
	path := env.Path
	for _, t := range Tools {
		if dir := filepath.Dir(s.Tools[t].Bin); !env.onPath(dir) {
			path += string(os.PathListSeparator) + dir
		}
	}
	vars := append(slices.Clone(env.Vars), "PATH="+path)

	for _, t := range Tools {
		ts := s.Tools[t]
		if !slices.Contains(c.Tools, t) || ts.Unavailable != "" {
			continue
		}
		var deps []string
		if !ts.Installed {
			in := Step{
				ID: "install:" + string(t), Title: "Install " + t.Name(), Tool: t,
				Command: installCommand(env.OS, t), Writes: []string{ts.Bin},
				download: true, run: installRun(env, t, ts.Bin),
			}
			installs = append(installs, in)
			deps = []string{in.ID}
		}
		// own runs the tool's program with args.
		own := func(args ...string) Command { return Command{Path: ts.Bin, Args: args, Env: vars} }
		verified := false
		for _, cl := range Clients {
			if !slices.Contains(c.Clients, cl) {
				continue
			}
			verified = true
			suffix := ":" + string(t) + ":" + string(cl)
			setup := Step{ID: "setup" + suffix, Tool: t, Client: cl, Depends: deps,
				Title: "Set up " + t.Name() + " for " + cl.Name()}
			verify := Step{ID: "verify" + suffix, Tool: t, Client: cl,
				Title: "Check " + t.Name() + " for " + cl.Name()}
			if t == Compact {
				args := []string{"install", string(cl), "--scope", "user"}
				setup.Command = show(t, args)
				setup.Writes = compactWrites(env, cl)
				setup.run = commandRun(env, own(args...), "")
				verify.Command = "hypercomp status --scope user"
				verify.Depends = []string{setup.ID}
				verify.run = verifyCompact(env, own, cl)
				steps = append(steps, setup, verify)
				continue
			}
			args := []string{"setup", "--global", "--target", string(cl)}
			setup.Command = show(t, args)
			setup.Writes = coopSetupWrites(env, cl)
			setup.run = commandRun(env, own(args...), setup.Command+" --force")
			steps = append(steps, setup)
			verify.Command = "hypercoop doctor --target " + string(cl)
			verify.Depends = []string{setup.ID}
			verify.run = verifyCoop(env, own, cl)
			if cl == Agy {
				steps[len(steps)-1].Note = "Antigravity has no global init. In each project, run: hypercoop init --target agy"
			} else {
				args := []string{"init", "--global", "--target", string(cl)}
				in := Step{ID: "init" + suffix, Tool: t, Client: cl, Depends: []string{setup.ID},
					Title: "Add Hypercoop rules for " + cl.Name(), Command: show(t, args),
					Writes: coopInitWrites(env, cl)}
				in.run = commandRun(env, own(args...), in.Command+" --force")
				verify.Depends = []string{in.ID}
				steps = append(steps, in)
			}
			steps = append(steps, verify)
		}
		if !verified {
			steps = append(steps, Step{
				ID: "verify:" + string(t), Title: "Check " + t.Name(), Tool: t, Depends: deps,
				Command: t.Command() + " --version", run: commandRun(env, own("--version"), ""),
			})
		}
	}
	return append(installs, steps...)
}

func show(t Tool, args []string) string { return t.Command() + " " + strings.Join(args, " ") }

func installCommand(goos string, t Tool) string {
	if goos != "windows" {
		return fmt.Sprintf("curl -fsSL %s.sh | %s=1 sh", scriptSources[t], skipSetup[t])
	}
	if t == Compact {
		return fmt.Sprintf("& ([scriptblock]::Create((irm %s.ps1))) -SkipSetup", scriptSources[t])
	}
	return fmt.Sprintf("$env:%s=1; irm %s.ps1 | iex", skipSetup[t], scriptSources[t])
}

// installRun runs the tool's published install script with its setup skipped, so
// download, checksum and signature checks stay in that script.
func installRun(env Env, t Tool, bin string) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, line func(string)) (string, error) {
		ext := ".sh"
		if env.OS == "windows" {
			ext = ".ps1"
		}
		var script string
		if env.Scripts != "" {
			// The file names are hypercompact.sh, hypercoop.sh and the .ps1 pair.
			abs, err := filepath.Abs(filepath.Join(env.Scripts, strings.ToLower(t.Name())+ext))
			if err != nil {
				return "", err
			}
			if _, err := os.Stat(abs); err != nil {
				return "", err
			}
			script = abs
		} else {
			dir, err := os.MkdirTemp("", "hyperai-")
			if err != nil {
				return "", err
			}
			defer os.RemoveAll(dir)
			script = filepath.Join(dir, "install"+ext)
			line("Downloading " + scriptSources[t] + ext)
			if err := download(ctx, scriptSources[t]+ext, script); err != nil {
				return "", err
			}
		}
		shell, args := "sh", []string{script}
		if env.OS == "windows" {
			shell, args = "powershell", []string{"-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script}
			if t == Compact {
				args = append(args, "-SkipSetup")
			}
		}
		path := env.find(shell, env.pathDirs()...)
		if path == "" {
			return "", errors.New(shell + " was not found in PATH")
		}
		vars := append(slices.Clone(env.Vars), skipSetup[t]+"=1")
		if _, err := env.capture(ctx, Command{Path: path, Args: args, Env: vars}, line); err != nil {
			return "", err
		}
		if _, err := os.Stat(bin); err != nil {
			return "", fmt.Errorf("the install script finished, but %s does not exist", bin)
		}
		return "", nil
	}
}

const maxScript = 1 << 20

func download(ctx context.Context, url, dest string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return err
	}
	client := &http.Client{Timeout: time.Minute}
	res, err := client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("download of %s failed: %s", url, res.Status)
	}
	body, err := io.ReadAll(io.LimitReader(res.Body, maxScript+1))
	if err != nil {
		return err
	}
	// A cut script must never run.
	if len(body) > maxScript {
		return fmt.Errorf("download of %s failed: the script is larger than %d bytes", url, maxScript)
	}
	return os.WriteFile(dest, body, 0o600)
}

// commandRun runs a setup command. force is the command that replaces files that
// differ; it is only shown, never run.
func commandRun(env Env, cmd Command, force string) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, line func(string)) (string, error) {
		var kept []string
		differs := false
		_, err := env.capture(ctx, cmd, func(s string) {
			if key, ok := strings.CutSuffix(strings.TrimSpace(s), " (existing value preserved)"); ok && len(kept) < 20 {
				kept = append(kept, key)
			}
			differs = differs || strings.Contains(s, "--force")
			line(s)
		})
		if force != "" {
			if err != nil && differs && slices.Contains(cmd.Args, "init") {
				return "", errors.New("Some files differ from this release. To replace them, run: " + force)
			}
			if err == nil && len(kept) > 0 {
				return "Kept your values for " + strings.Join(kept, ", ") + ". To replace them, run: " + force, nil
			}
		}
		return "", err
	}
}

func verifyCompact(env Env, own func(...string) Command, cl Client) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, line func(string)) (string, error) {
		if _, err := env.capture(ctx, own("--version"), line); err != nil {
			return "", err
		}
		out, err := env.capture(ctx, own("status", "--scope", "user", "--json"), nil)
		if err != nil {
			line(out)
			return "", err
		}
		var list []struct {
			Agent     string `json:"agent"`
			Installed bool   `json:"installed"`
		}
		// The array may follow warnings that hypercomp prints first.
		if i := strings.Index(out, "[{"); i >= 0 {
			out = out[i:]
		}
		if err := json.NewDecoder(strings.NewReader(out)).Decode(&list); err != nil {
			line(out)
			return "", errors.New("hypercomp status did not print the expected JSON")
		}
		for _, st := range list {
			if st.Agent == string(cl) && st.Installed {
				return "", nil
			}
		}
		return "", errors.New("hypercomp status does not report Hypercompact as installed for " + cl.Name())
	}
}

func verifyCoop(env Env, own func(...string) Command, cl Client) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, line func(string)) (string, error) {
		if _, err := env.capture(ctx, own("--version"), line); err != nil {
			return "", err
		}
		dir, err := os.MkdirTemp("", "hyperai-")
		if err != nil {
			return "", err
		}
		defer os.RemoveAll(dir)
		cmd := own("doctor", "--target", string(cl))
		cmd.Dir = dir
		// doctor exits 1 outside a project, so only its client line counts.
		registered := false
		_, err = env.capture(ctx, cmd, func(s string) {
			line(s)
			if strings.HasPrefix(s, string(cl)+":") && strings.Contains(s, "| MCP: registered |") {
				registered = true
			}
		})
		if ctx.Err() != nil {
			return "", ctx.Err()
		}
		if !registered {
			return "", errors.New("hypercoop doctor does not report the MCP server as registered for " + cl.Name())
		}
		return "", nil
	}
}

func (e Env) opencodeDir() string {
	if dir := e.getenv("XDG_CONFIG_HOME"); dir != "" {
		return filepath.Join(dir, "opencode")
	}
	return e.in(".config", "opencode")
}

func (e Env) in(parts ...string) string {
	return filepath.Join(append([]string{e.Home}, parts...)...)
}

func (e Env) dirOr(key string, parts ...string) string {
	if dir := e.getenv(key); dir != "" {
		return dir
	}
	return e.in(parts...)
}

// compactWrites mirrors the files of `hypercomp install <client> --scope user`.
func compactWrites(e Env, cl Client) []string {
	switch cl {
	case Claude:
		mcp := e.in(".claude.json")
		if dir := e.getenv("CLAUDE_CONFIG_DIR"); dir != "" {
			mcp = filepath.Join(dir, ".claude.json")
		}
		return []string{filepath.Join(e.dirOr("CLAUDE_CONFIG_DIR", ".claude"), "settings.json"), mcp}
	case Codex:
		dir := e.dirOr("CODEX_HOME", ".codex")
		return []string{filepath.Join(dir, "hooks.json"), filepath.Join(dir, "config.toml")}
	case OpenCode:
		return []string{filepath.Join(e.opencodeDir(), "plugins", "hypercompact.js")}
	}
	files := []string{e.in(".gemini", "config", "plugins", "hypercompact")}
	if _, err := os.Stat(e.in(".gemini", "settings.json")); err == nil {
		files = append(files, e.in(".gemini", "settings.json"))
	}
	return files
}

// coopHome is the home directory hypercoop writes to.
func coopHome(e Env) Env {
	if dir := e.getenv("HYPERCOOP_HOME"); dir != "" {
		e.Home = dir
	}
	return e
}

// coopSetupWrites mirrors `hypercoop setup --global --target <client>`.
func coopSetupWrites(e Env, cl Client) []string {
	e = coopHome(e)
	switch cl {
	case Claude:
		return []string{e.in(".claude.json"), e.in(".claude", "settings.json")}
	case Codex:
		return []string{e.in(".codex", "config.toml")}
	case OpenCode:
		// As hypercoop picks it: opencode.json only when it is there alone.
		file := e.in(".config", "opencode", "opencode.jsonc")
		if _, err := os.Lstat(file); err != nil {
			if json := strings.TrimSuffix(file, "c"); exists(json) {
				file = json
			}
		}
		return []string{file}
	}
	return []string{e.in(".gemini", "config", "mcp_config.json")}
}

func exists(path string) bool {
	_, err := os.Lstat(path)
	return err == nil
}

// coopInitWrites mirrors `hypercoop init --global --target <client>`.
func coopInitWrites(e Env, cl Client) []string {
	e = coopHome(e)
	shared := []string{e.in(".agents", "rules", "workflow.md"), e.in(".agents", "skills", "hypercoop-discovery", "SKILL.md")}
	switch cl {
	case Claude:
		return []string{e.in(".claude", "CLAUDE.md"), e.in(".claude", "rules", "workflow.md"),
			e.in(".claude", "skills", "hypercoop-discovery", "SKILL.md"), e.in(".claude", "agents")}
	case Codex:
		return append([]string{e.in(".codex", "AGENTS.md"), e.in(".codex", "agents")}, shared...)
	}
	return append([]string{e.in(".config", "opencode", "agents")}, shared...)
}
