package engine

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func put(t *testing.T, path, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
}

// planned lists what a plan writes and removes for Claude Code, as paths under
// home, and what it says besides.
func planned(env Env, tool Tool, installed bool, action Action) (writes, removes, also string) {
	ts := ToolState{Installed: installed, Bin: filepath.Join(env.Home, "bin", tool.Command()), Clients: map[Client]bool{Claude: installed}}
	c := Choice{Tools: []Tool{tool}, Clients: []Client{Claude}, Actions: map[Tool]Action{tool: action}}
	if action == Uninstall {
		c.Remove = []Client{Claude}
	}
	var w, r []string
	for _, st := range Plan(State{Env: env, Tools: map[Tool]ToolState{tool: ts}}, c) {
		if st.Client == Claude {
			w, r = appendNew(w, st.Writes...), appendNew(r, st.Removes...)
			also += st.Also
		}
	}
	names := func(files []string) string {
		return strings.ReplaceAll(filepath.ToSlash(strings.Join(files, " ")), filepath.ToSlash(env.Home)+"/", "")
	}
	return names(w), names(r), also
}

func TestClaudeFiles(t *testing.T) {
	const (
		rules     = ".claude/rules/workflow.md .claude/skills/hypercoop-discovery/SKILL.md .claude/agents"
		ruleFiles = ".claude/rules/workflow.md .claude/skills/hypercoop-discovery/SKILL.md Hypercoop's agent profiles in .claude/agents"
		compact   = ".claude/skills/hypercompact/"
		coop      = ".claude/skills/hypercoop/"
		shared    = ".claude/settings.json .claude.json"
		coopOld   = ".claude.json .claude/settings.json"
	)
	env := Env{Home: t.TempDir()}
	check := func(label string, tool Tool, installed bool, action Action, writes, removes string, says bool) {
		t.Helper()
		w, r, also := planned(env, tool, installed, action)
		if w != writes || r != removes || (also != "") != says {
			t.Errorf("%s %s:\nwrites %q\nremoves %q\nsays %q", label, tool, w, r, also)
		}
		// Without its folder only Hypercoop adds a block to CLAUDE.md.
		if says && (!strings.Contains(also, tool.Name()) || !strings.Contains(also, "shared settings files") ||
			strings.Contains(also, "CLAUDE.md") != (tool == Coop)) {
			t.Errorf("%s: %q", label, also)
		}
	}
	// A skill of the same name is not the tool's folder.
	put(t, filepath.Join(env.Home, ".claude", "skills", "hypercompact", "SKILL.md"), "")
	// An update over an earlier setup also cleans the shared files.
	for tool, want := range map[Tool]string{
		Compact: compact + " " + shared,
		Coop:    coop + " .claude/settings.json .claude.json " + rules,
	} {
		w, _, also := planned(env, tool, true, Update)
		if w != want || !strings.HasPrefix(also, "Entries of an earlier version are removed") || !strings.Contains(also, tool.Name()+" uses the shared settings files") {
			t.Errorf("update old %s: %q %q", tool, w, also)
		}
	}
	moved := env
	moved.Vars = []string{"CLAUDE_CONFIG_DIR=" + filepath.Join(env.Home, "cfg")}
	if w, _, _ := planned(moved, Compact, true, Update); w != "cfg/skills/hypercompact/ cfg/settings.json cfg/.claude.json" {
		t.Errorf("update old, moved: %q", w)
	}
	check("install", Compact, false, Install, compact, "", true)
	check("install", Coop, false, Install, coop+" .claude/settings.json "+rules, "", true)
	check("repair old", Compact, true, Repair, shared, "", false)
	check("repair old", Coop, true, Repair, coopOld+" .claude/CLAUDE.md "+rules, "", false)
	check("remove old", Compact, true, Uninstall, shared, "", false)
	check("remove old", Coop, true, Uninstall, coopOld+" .claude/CLAUDE.md", ruleFiles, false)

	for _, name := range []string{"hypercompact", "hypercoop"} {
		put(t, filepath.Join(env.Home, ".claude", "skills", name, ".claude-plugin", "plugin.json"), "{}")
	}
	check("update", Compact, true, Update, compact, "", true)
	check("update", Coop, true, Update, coop+" .claude/settings.json "+rules, "", true)
	check("repair", Compact, true, Repair, compact, "", false)
	check("repair", Coop, true, Repair, coop+" .claude/settings.json "+rules, "", false)
	check("remove", Compact, true, Uninstall, "", compact, false)
	check("remove", Coop, true, Uninstall, ".claude/settings.json", coop+" "+ruleFiles, false)

	put(t, filepath.Join(env.Home, ".claude", "CLAUDE.md"), "mine\n<!-- BEGIN hypercoop -->\nx\n<!-- END hypercoop -->\n")
	check("block, install", Coop, false, Install, coop+" .claude/settings.json .claude/CLAUDE.md "+rules, "", true)
	check("block, remove", Coop, true, Uninstall, ".claude/settings.json .claude/CLAUDE.md", coop+" "+ruleFiles, false)
}
