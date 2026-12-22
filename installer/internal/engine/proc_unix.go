//go:build !windows

package engine

import (
	"os/exec"
	"syscall"
	"time"
)

// killTree puts cmd in its own process group and ends the group on cancel: first
// SIGTERM, so install scripts remove their temporary files, then SIGKILL.
func killTree(cmd *exec.Cmd) func(cancelled bool) {
	cmd.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	var timer *time.Timer
	cmd.Cancel = func() error {
		pgid := cmd.Process.Pid
		timer = time.AfterFunc(2*time.Second, func() { _ = syscall.Kill(-pgid, syscall.SIGKILL) })
		return syscall.Kill(-pgid, syscall.SIGTERM)
	}
	return func(cancelled bool) {
		if timer != nil {
			timer.Stop()
		}
		if cancelled && cmd.Process != nil {
			_ = syscall.Kill(-cmd.Process.Pid, syscall.SIGKILL)
		}
	}
}
