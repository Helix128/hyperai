package engine

import (
	"os"
	"path/filepath"
	"strings"
)

// For Claude Code the tools keep their setup in a folder of their own, or in the
// client's shared files when it is older or restricts plugins. They decide; the
// plan names the folder after an install or update, and else what is on disk.

// skillFolder is a tool's own folder under a Claude directory. The trailing
// separator tells it apart from the files.
func skillFolder(dir, name string) string {
	return filepath.Join(dir, "skills", name) + string(filepath.Separator)
}

func isFolder(path string) bool { return strings.HasSuffix(path, string(filepath.Separator)) }

// usesFolder reports whether a setup is, or will be, in the tool's folder. The
// folder alone does not say: it may hold only a skill.
func (e Env) usesFolder(folder string) bool {
	return e.newVersion || hasPlugin(folder)
}

func hasPlugin(folder string) bool {
	return exists(filepath.Join(folder, ".claude-plugin", "plugin.json"))
}

// cleans reports whether setting up the folder also takes an earlier version's
// entries out of the shared files.
func (e Env) cleans(folder string) bool { return e.newVersion && e.setUp && !hasPlugin(folder) }

// compactMCP is the file Claude Code keeps Hypercompact's MCP server in.
func (e Env) compactMCP() string {
	if dir := e.getenv("CLAUDE_CONFIG_DIR"); dir != "" {
		return filepath.Join(dir, ".claude.json")
	}
	return e.in(".claude.json")
}

// hasBlock reports whether the file holds the block an earlier Hypercoop added.
func hasBlock(path string) bool {
	b, _ := os.ReadFile(path)
	return strings.Contains(string(b), "<!-- BEGIN hypercoop -->")
}

// sharedInstead is what the plan says next to a tool's folder.
func sharedInstead(env Env, t Tool, cl Client) string {
	if cl != Claude || !env.newVersion {
		return ""
	}
	var folder string
	files := "the shared settings files"
	if t == Compact {
		folder = skillFolder(env.dirOr("CLAUDE_CONFIG_DIR", ".claude"), "hypercompact")
	} else {
		folder = skillFolder(coopHome(env).in(".claude"), "hypercoop")
		files += " and CLAUDE.md"
	}
	if env.cleans(folder) {
		return "Entries of an earlier version are removed from the shared settings files. " +
			"If Claude Code is older or restricts plugins, " + t.Name() + " uses " + files + " instead."
	}
	return "If Claude Code is older or restricts plugins, " + t.Name() + " uses " + files + " instead."
}
