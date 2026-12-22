//go:build !linux && !windows

package main

import "os"

// isTerminal is always false: no release is built for this system, and plain
// mode works anywhere.
func isTerminal(*os.File) bool { return false }
