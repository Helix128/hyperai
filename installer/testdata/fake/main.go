// Command fake stands in for hypercomp and hypercoop on Windows. The stand-in
// scripts copy it under the tool's name. It records its calls and registrations
// in USERPROFILE.
package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func main() {
	home := os.Getenv("USERPROFILE")
	file := func(name string) string { return filepath.Join(home, name) }
	has := func(name string) bool { _, err := os.Stat(file(name)); return err == nil }
	mark := func(name string) { _ = os.WriteFile(file(name), nil, 0o600) }
	tool := strings.TrimSuffix(strings.ToLower(filepath.Base(os.Args[0])), ".exe")
	args := os.Args[1:]

	if log, err := os.OpenFile(file("calls.log"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600); err == nil {
		fmt.Fprintln(log, tool, strings.Join(args, " "))
		log.Close()
	}
	switch verb := args[0]; {
	case verb == "--version":
		fmt.Println(tool, "0.0.0")
	case verb == "--help":
		fmt.Println(tool, "uninstall")
	case verb == "update":
	case verb == "uninstall": // [<client> | --target <client>] [--yes]
		// A running program cannot delete itself here, so only clients go.
		for _, a := range args[1:] {
			name := "compact-" + a
			if tool == "hypercoop" {
				name = "coop-" + a
			}
			_ = os.Remove(file(name))
		}
	case verb == "status":
		fmt.Printf(`[{"agent":"claude","installed":%t}]`+"\n", has("compact-claude"))
	case verb == "doctor":
		state := "not registered or disabled"
		if has("coop-" + args[2]) {
			state = "registered"
		}
		fmt.Printf("%s: missing | MCP: %s | subagent limits: present\n", args[2], state)
		os.Exit(1)
	case tool == "hypercomp": // install <client>
		if has("fail-compact-" + args[1]) {
			fmt.Fprintln(os.Stderr, "cannot set up", args[1])
			os.Exit(1)
		}
		mark("compact-" + args[1])
	case verb == "setup": // setup --global --target <client>
		mark("coop-" + args[3])
	}
}
