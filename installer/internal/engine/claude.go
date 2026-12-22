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
	return e.newVersion || exists(filepath.Join(folder, ".claude-plugin", "plugin.json"))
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
	return "If Claude Code is older or restricts plugins, " + t.Name() + " uses the shared settings files instead."
}
