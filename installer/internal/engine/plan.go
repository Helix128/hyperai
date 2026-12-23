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

	Also string // said in the plan, after the files

	download bool      // may run while other downloads run
	kept     *[]string // filled by run: what an uninstall said it kept
	touched  *[]Client // filled by run: the clients an uninstall took something from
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
// that is already installed gets no install step, and only Install does
// anything to a tool that is not.
func Plan(s State, c Choice) []Step {
	env := s.Env
	var installs, steps []Step
	// Client setup and verification run with the install directories in PATH,
	// because hypercoop doctor looks the programs up there.
	var dirs []string
	for _, t := range Tools {
		dirs = append(dirs, filepath.Dir(s.Tools[t].Bin))
	}
	vars := env.varsWith(dirs...)

	for _, t := range Tools {
		ts := s.Tools[t]
		action := c.Action(s, t)
		if !slices.Contains(c.Tools, t) || ts.Unavailable != "" || (!ts.Installed && action != Install) {
			continue
		}
		// own runs the tool's program with args.
		own := func(args ...string) Command { return Command{Path: ts.Bin, Args: args, Env: vars} }
		update := Step{
			ID: "update:" + string(t), Title: "Update " + t.Name(), Tool: t,
			Command: t.Update(), Writes: []string{ts.Bin}, run: updateRun(env, ts, own),
		}
		var remove []Client
		if action == Repair || action == Uninstall {
			for _, cl := range Clients {
				// A named client is removed even when not detected: the tool's
				// uninstall is safe to repeat, and detection only sees part of a setup.
				if slices.Contains(c.Remove, cl) {
					remove = append(remove, cl)
				}
			}
		}
		full := action == Uninstall && len(c.Remove) == 0
		var first []string // what the steps that uninstall depend on
		if ts.UpdateFirst && (full || len(remove) > 0) {
			update.Title = "Update " + t.Name() + " first, as this version cannot uninstall"
			steps = append(steps, update)
			first = []string{update.ID}
		}
		for _, cl := range remove {
			steps = append(steps, removeStep(env, t, ts, cl, c.Remove, own, first))
		}
		if full {
			steps = append(steps, uninstallSteps(env, t, ts, own, first)...)
		}
		if action == Uninstall {
			continue
		}

		var deps []string
		clients := c.Clients
		setupEnv := env
		setupEnv.newVersion = action == Update || !ts.Installed
		setupEnv.setUp = ts.Clients[Claude] || ts.ClientsUnknown
		switch {
		case action == Update:
			steps = append(steps, update)
			deps = []string{update.ID}
			clients = nil
			for _, cl := range Clients {
				if ts.Clients[cl] {
					clients = append(clients, cl)
				}
			}
		case !ts.Installed:
			in := Step{
				ID: "install:" + string(t), Title: "Install " + t.Name(), Tool: t,
				Command: installCommand(env.OS, t), Writes: []string{ts.Bin},
				download: true, run: installRun(env, t, ts.Bin),
			}
			installs = append(installs, in)
			deps = []string{in.ID}
		}
		verified := false
		for _, cl := range Clients {
			if slices.Contains(clients, cl) && !slices.Contains(remove, cl) {
				verified = true
				steps = append(steps, setupSteps(setupEnv, t, cl, own, deps)...)
			}
		}
		if !verified {
			steps = append(steps, Step{
				ID: "verify:" + string(t), Title: "Check " + t.Name(), Tool: t, Depends: deps,
				Command: t.Command() + " --version", run: commandRun(env, own("--version"), ""),
			})
		}
		if action == Update && ts.ClientsUnknown {
			steps = append(steps, unknownClientsStep(t, deps))
		}
	}
	return append(installs, steps...)
}

// unknownClientsStep fails, so an update that may have left clients behind does
// not count as complete. It has no command: the installer is not kept.
func unknownClientsStep(t Tool, deps []string) Step {
	return Step{
		ID: "clients:" + string(t), Tool: t, Depends: deps, Title: "Refresh the clients of " + t.Name(),
		run: func(context.Context, func(string)) (string, error) {
			return "", errors.New("Could not check which clients use " + t.Name() +
				", so they may not all be refreshed. Run the installer again, choose Repair, and pick only the clients you use.")
		},
	}
}

const latest = "already the latest version, "

func updateRun(env Env, ts ToolState, own func(...string) Command) func(context.Context, func(string)) (string, error) {
	run := commandRun(env, own("update"), "")
	return func(ctx context.Context, line func(string)) (string, error) {
		if _, err := run(ctx, line); err != nil {
			return "", err
		}
		if v := toolVersion(ctx, env, ts.Bin); v != "unknown" && v == ts.Version {
			return latest + v, nil
		}
		return "", nil
	}
}

// setupSteps sets a tool up for a client and checks it.
func setupSteps(env Env, t Tool, cl Client, own func(...string) Command, deps []string) []Step {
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
		setup.Also = sharedInstead(env, t, cl)
		verify.Command = "hypercomp status --scope user"
		verify.Depends = []string{setup.ID}
		verify.run = verifyCompact(env, own, cl)
		return []Step{setup, verify}
	}
	args := []string{"setup", "--global", "--target", string(cl)}
	setup.Command = show(t, args)
	setup.Writes = coopSetupWrites(env, cl)
	setup.run = commandRun(env, own(args...), setup.Command+" --force")
	verify.Command = "hypercoop doctor --target " + string(cl)
	verify.Depends = []string{setup.ID}
	verify.run = verifyCoop(env, own, cl)
	setup.Also = sharedInstead(env, t, cl)
	if cl == Agy {
		setup.Note = "Antigravity has no global init. In each project, run: hypercoop init --target agy"
		return []Step{setup, verify}
	}
	args = []string{"init", "--global", "--target", string(cl)}
	in := Step{ID: "init" + suffix, Tool: t, Client: cl, Depends: []string{setup.ID},
		Title: "Add Hypercoop rules for " + cl.Name(), Command: show(t, args),
		Writes: coopInitWrites(env, cl)}
	in.run = commandRun(env, own(args...), in.Command+" --force")
	verify.Depends = []string{in.ID}
	return []Step{setup, in, verify}
}

// The tools decide what stays; these say so in the review and the result.
const (
	compactKeeps = "Stored outputs and statistics are kept."
	coopKeeps    = "Files you edited, settings Hypercoop did not add, projects and saved data are kept."
)

// removal lists what taking a tool away from a client edits and deletes. gone
// are all the clients that lose the tool in this plan.
func removal(env Env, t Tool, ts ToolState, cl Client, gone []Client) (writes, removes []string) {
	if t == Compact {
		for _, f := range compactWrites(env, cl) {
			// The plugin is Hypercompact's own; the other files are the client's.
			if isFolder(f) || (cl == OpenCode || cl == Agy) && filepath.Base(f) != "settings.json" {
				removes = append(removes, f)
			} else {
				writes = append(writes, f)
			}
		}
		return writes, removes
	}
	for _, f := range coopSetupWrites(env, cl) {
		if isFolder(f) {
			removes = append(removes, f)
		} else {
			writes = append(writes, f)
		}
	}
	if cl == Agy {
		return writes, nil
	}
	// Codex and OpenCode share files, which stay until both are gone.
	other := map[Client]Client{Codex: OpenCode, OpenCode: Codex}[cl]
	stays := !slices.Contains(gone, other)
	shared := ts.Clients[other] && stays
	maybe := ts.ClientsUnknown && !ts.Clients[other] && stays && other != ""
	for _, f := range coopInitWrites(env, cl) {
		switch {
		case filepath.Base(f) == "CLAUDE.md" || filepath.Base(f) == "AGENTS.md":
			writes = append(writes, f) // only Hypercoop's block goes
		case shared && inAgents(f):
		case maybe && inAgents(f):
			removes = append(removes, f+" (unless "+other.Name()+" is set up)")
		case filepath.Base(f) == "agents":
			removes = append(removes, "Hypercoop's agent profiles in "+f)
		default:
			removes = append(removes, f)
		}
	}
	return writes, removes
}

func inAgents(path string) bool {
	sep := string(filepath.Separator)
	return strings.Contains(path, sep+".agents"+sep)
}

// ifSetUp marks the files of a client that may not be set up, unless they are
// listed already or carry a condition of their own.
func ifSetUp(files, listed []string) []string {
	var out []string
	for _, f := range files {
		switch {
		case slices.Contains(listed, f):
		case strings.HasSuffix(f, " is set up)"):
			out = append(out, f)
		default:
			out = append(out, f+" (if set up)")
		}
	}
	return out
}

func removeStep(env Env, t Tool, ts ToolState, cl Client, gone []Client, own func(...string) Command, deps []string) Step {
	args, keeps := []string{"uninstall", string(cl)}, compactKeeps
	if t == Coop {
		args, keeps = []string{"uninstall", "--target", string(cl), "--yes"}, coopKeeps
	}
	st := Step{
		ID: "remove:" + string(t) + ":" + string(cl), Tool: t, Client: cl, Depends: deps,
		Title: "Remove " + t.Name() + " from " + cl.Name(), Command: show(t, args), Note: keeps,
		kept: new([]string), touched: new([]Client),
	}
	st.run = touching(env, t, []Client{cl}, uninstallRun(env, t, ts, own, args, st.kept), st.touched)
	st.Writes, st.Removes = removal(env, t, ts, cl, gone)
	if !ts.Clients[cl] {
		st.Writes, st.Removes = ifSetUp(st.Writes, nil), ifSetUp(st.Removes, nil)
	}
	return st
}

// uninstallSteps runs the tool's own uninstall and checks the program is gone.
func uninstallSteps(env Env, t Tool, ts ToolState, own func(...string) Command, deps []string) []Step {
	args, keeps := []string{"uninstall", "--yes"}, compactKeeps
	if t == Coop {
		keeps = coopKeeps
	}
	st := Step{
		ID: "uninstall:" + string(t), Tool: t, Depends: deps, Title: "Uninstall " + t.Name(),
		Command: show(t, args), Note: keeps, kept: new([]string), touched: new([]Client),
	}
	st.run = touching(env, t, Clients, uninstallRun(env, t, ts, own, args, st.kept), st.touched)
	for _, cl := range Clients {
		if ts.Clients[cl] {
			writes, removes := removal(env, t, ts, cl, Clients)
			st.Writes = appendNew(st.Writes, writes...)
			st.Removes = appendNew(st.Removes, removes...)
		}
	}
	// The tool removes every client's setup, so name what those not reported may
	// have too.
	for _, cl := range Clients {
		if ts.ClientsUnknown && !ts.Clients[cl] {
			writes, removes := removal(env, t, ts, cl, Clients)
			st.Writes = appendNew(st.Writes, ifSetUp(writes, st.Writes)...)
			st.Removes = appendNew(st.Removes, ifSetUp(removes, st.Removes)...)
		}
	}
	st.Removes = append(st.Removes, ts.Bin)
	find := "command -v "
	if env.OS == "windows" {
		find = "where.exe "
	}
	return []Step{st, {
		ID: "verify:" + string(t), Tool: t, Depends: []string{st.ID},
		Title: "Check that " + t.Name() + " is gone", Command: find + t.Command(), run: goneRun(ts.Bin),
	}}
}

func appendNew(list []string, more ...string) []string {
	for _, m := range more {
		if !slices.Contains(list, m) {
			list = append(list, m)
		}
	}
	return list
}

const maxKept = 20

// keeping collects the lines of an uninstall that name what stayed: those under
// a "Kept:" heading, and any other that says kept or stays.
func keeping(run func(context.Context, func(string)) (string, error), kept *[]string) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, line func(string)) (string, error) {
		*kept = nil
		var found []string
		under := false
		note, err := run(ctx, func(s string) {
			line(s)
			text := strings.TrimSpace(s)
			indented := s != strings.TrimLeft(s, " \t")
			heading := text == "Kept:"
			under = heading || (under && indented)
			low := strings.ToLower(text)
			says := !indented && (strings.Contains(low, "kept") || strings.Contains(low, "stay"))
			if !heading && (under || says) && len(found) < maxKept {
				found = append(found, text)
			}
		})
		if err == nil {
			*kept = found
		}
		return note, err
	}
}

func uninstallRun(env Env, t Tool, ts ToolState, own func(...string) Command, args []string, kept *[]string) func(context.Context, func(string)) (string, error) {
	run := keeping(commandRun(env, own(args...), ""), kept)
	if !ts.UpdateFirst {
		return run
	}
	return func(ctx context.Context, line func(string)) (string, error) {
		out, err := env.capture(ctx, own("--help"), nil)
		if err != nil {
			return "", err
		}
		if !strings.Contains(out, "uninstall") {
			return "", errors.New("This version of " + t.Name() + " still has no uninstall command, so nothing was removed.")
		}
		return run(ctx, line)
	}
}

// touching notes the clients that lose something of the tool while run works,
// also when it fails. Detection sees only part of a setup, so an uninstall can
// clean a client that was not reported. A tool may write a file again without
// changing its settings, so what counts is how often the file names the tool.
func touching(env Env, t Tool, clients []Client, run func(context.Context, func(string)) (string, error), touched *[]Client) func(context.Context, func(string)) (string, error) {
	traces := func(cl Client) string {
		files := compactWrites(env, cl)
		if t == Coop {
			files = append(coopSetupWrites(env, cl), coopInitWrites(env, cl)...)
		}
		var all strings.Builder
		for _, f := range files {
			// Codex and OpenCode share these, so they say nothing about either.
			if inAgents(f) {
				continue
			}
			if entries, err := os.ReadDir(f); err == nil {
				fmt.Fprint(&all, "folder ", len(entries))
			} else if b, err := os.ReadFile(f); err == nil {
				fmt.Fprint(&all, "file ", strings.Count(strings.ToLower(string(b)), t.Command()))
			}
			all.WriteByte('\n')
		}
		return all.String()
	}
	return func(ctx context.Context, line func(string)) (string, error) {
		before := map[Client]string{}
		for _, cl := range clients {
			before[cl] = traces(cl)
		}
		note, err := run(ctx, line)
		for _, cl := range clients {
			// A retry adds to what the failed try did.
			if traces(cl) != before[cl] && !slices.Contains(*touched, cl) {
				*touched = append(*touched, cl)
			}
		}
		return note, err
	}
}

// goneRun checks that the program was deleted. On Windows that can happen a
// moment after the uninstall command ends.
func goneRun(bin string) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, _ func(string)) (string, error) {
		for range 50 {
			if _, err := os.Stat(bin); errors.Is(err, os.ErrNotExist) {
				return "", nil
			}
			select {
			case <-ctx.Done():
				return "", ctx.Err()
			case <-time.After(100 * time.Millisecond):
			}
		}
		return "", errors.New(bin + " is still there")
	}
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
		set, out, err := compactStatus(ctx, env, own)
		if err != nil {
			line(out)
			return "", err
		}
		if !set[cl] {
			return "", errors.New("hypercomp status does not report Hypercompact as installed for " + cl.Name())
		}
		return "", nil
	}
}

// compactStatus asks which clients Hypercompact is set up for. out is what it
// printed, to show when err is not nil.
func compactStatus(ctx context.Context, env Env, own func(...string) Command) (set map[Client]bool, out string, err error) {
	out, err = env.capture(ctx, own("status", "--scope", "user", "--json"), nil)
	if err != nil {
		return nil, out, err
	}
	var list []struct {
		Agent     Client `json:"agent"`
		Installed bool   `json:"installed"`
	}
	// The array may follow warnings that hypercomp prints first.
	js := out
	if i := strings.Index(out, "[{"); i >= 0 {
		js = out[i:]
	}
	if err := json.NewDecoder(strings.NewReader(js)).Decode(&list); err != nil {
		return nil, out, errors.New("hypercomp status did not print the expected JSON")
	}
	set = map[Client]bool{}
	for _, st := range list {
		set[st.Agent] = st.Installed
	}
	return set, out, nil
}

// coopRegistered asks whether Hypercoop's MCP server is registered for a
// client, in an empty folder so that no project is read. answered is false when
// doctor did not print the client's line.
func coopRegistered(ctx context.Context, env Env, own func(...string) Command, cl Client, line func(string)) (registered, answered bool, err error) {
	dir, err := os.MkdirTemp("", "hyperai-")
	if err != nil {
		return false, false, err
	}
	defer os.RemoveAll(dir)
	cmd := own("doctor", "--target", string(cl))
	cmd.Dir = dir
	// doctor exits 1 outside a project, so only its client line counts.
	_, _ = env.capture(ctx, cmd, func(s string) {
		if line != nil {
			line(s)
		}
		if strings.HasPrefix(s, string(cl)+":") && strings.Contains(s, "| MCP: ") {
			answered = true
			registered = registered || strings.Contains(s, "| MCP: registered |")
		}
	})
	return registered, answered, ctx.Err()
}

func verifyCoop(env Env, own func(...string) Command, cl Client) func(context.Context, func(string)) (string, error) {
	return func(ctx context.Context, line func(string)) (string, error) {
		if _, err := env.capture(ctx, own("--version"), line); err != nil {
			return "", err
		}
		registered, _, err := coopRegistered(ctx, env, own, cl, line)
		if err != nil {
			return "", err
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
		dir := e.dirOr("CLAUDE_CONFIG_DIR", ".claude")
		if folder := skillFolder(dir, "hypercompact"); e.usesFolder(folder) {
			if !e.cleans(folder) {
				return []string{folder}
			}
			return []string{folder, filepath.Join(dir, "settings.json"), e.compactMCP()}
		}
		return []string{filepath.Join(dir, "settings.json"), e.compactMCP()}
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
		settings := e.in(".claude", "settings.json")
		// One line stays in settings.json either way.
		if folder := skillFolder(e.in(".claude"), "hypercoop"); e.usesFolder(folder) {
			if !e.cleans(folder) {
				return []string{folder, settings}
			}
			return []string{folder, settings, e.in(".claude.json")}
		}
		return []string{e.in(".claude.json"), settings}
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
		files := []string{e.in(".claude", "rules", "workflow.md"),
			e.in(".claude", "skills", "hypercoop-discovery", "SKILL.md"), e.in(".claude", "agents")}
		md := e.in(".claude", "CLAUDE.md")
		if !e.usesFolder(skillFolder(e.in(".claude"), "hypercoop")) || hasBlock(md) {
			files = append([]string{md}, files...)
		}
		return files
	case Codex:
		return append([]string{e.in(".codex", "AGENTS.md"), e.in(".codex", "agents")}, shared...)
	case Agy:
		return nil // it has no global init
	}
	return append([]string{e.in(".config", "opencode", "agents")}, shared...)
}
