package engine

import (
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
)

// killTree ends cmd and its children on cancel.
// ponytail: taskkill follows parent links, so a child whose parent already exited
// survives; use a job object (golang.org/x/sys/windows) if that happens.
func killTree(cmd *exec.Cmd) func(cancelled bool) {
	cmd.Cancel = func() error {
		taskkill := filepath.Join(os.Getenv("SystemRoot"), "System32", "taskkill.exe")
		if err := exec.Command(taskkill, "/T", "/F", "/PID", strconv.Itoa(cmd.Process.Pid)).Run(); err != nil {
			return cmd.Process.Kill()
		}
		return nil
	}
	return func(bool) {}
}
