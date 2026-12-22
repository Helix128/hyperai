package engine

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"unicode"
)

// Nothing a command prints reaches an event without the split into lines and
// the cleaning, whichever way the step passes it on.
func TestEventsCarryCleanLines(t *testing.T) {
	const raw = "one\n\x1b[2Jtwo\x1b]0;evil\a\r\n\nthree"
	var lines []string
	Run(context.Background(), []Step{{ID: "a", run: func(_ context.Context, line func(string)) (string, error) {
		line(raw)
		return "", errors.New(raw)
	}}}, func(e Event) {
		if strings.ContainsFunc(e.Line, unicode.IsControl) {
			t.Errorf("control characters in %q", e.Line)
		}
		if e.Line != "" {
			lines = append(lines, string(e.State)+" "+e.Line)
		}
	})
	want := "running one|running [2Jtwo]0;evil|running three|failed one [2Jtwo]0;evil  three"
	if got := strings.Join(lines, "|"); got != want {
		t.Errorf("got %q, want %q", got, want)
	}
}

func TestVersionIsCleaned(t *testing.T) {
	bin := t.TempDir()
	if runtime.GOOS == "windows" {
		t.Skip("finds programs by extension")
	}
	env := Env{Home: bin, Path: bin, OS: "linux", Run: func(_ context.Context, _ Command, out io.Writer) error {
		_, err := io.WriteString(out, "tool \x1b[2J9.9\n")
		return err
	}}
	if err := os.WriteFile(filepath.Join(bin, "hypercomp"), nil, 0o700); err != nil {
		t.Fatal(err)
	}
	if v := Detect(context.Background(), env).Tools[Compact].Version; v != "[2J9.9" {
		t.Errorf("version %q", v)
	}
}
