package engine

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

func ids(steps []Step) []string {
	var out []string
	for _, s := range steps {
		out = append(out, s.ID)
	}
	return out
}

func state(goos, arch string) State {
	env := Env{Home: "/home/x", OS: goos, Arch: arch}
	return Detect(context.Background(), env)
}

func TestPlanOrder(t *testing.T) {
	steps := Plan(state("linux", "amd64"), Choice{Tools: []Tool{Coop, Compact}, Clients: []Client{Agy, Claude}})
	want := []string{
		"install:compact", "install:coop",
		"setup:compact:claude", "verify:compact:claude", "setup:compact:agy", "verify:compact:agy",
		"setup:coop:claude", "init:coop:claude", "verify:coop:claude", "setup:coop:agy", "verify:coop:agy",
	}
	if got := ids(steps); !slices.Equal(got, want) {
		t.Fatalf("plan:\n%v\nwant:\n%v", got, want)
	}
	for i, s := range steps {
		for _, d := range s.Depends {
			if !slices.Contains(want[:i], d) {
				t.Errorf("%s depends on %s, which is not before it", s.ID, d)
			}
		}
		if strings.Contains(s.Command, "--force") {
			t.Errorf("%s passes --force: %s", s.ID, s.Command)
		}
	}
	if note := steps[9].Note; !strings.Contains(note, "hypercoop init --target agy") {
		t.Errorf("Antigravity note: %q", note)
	}
}

func TestPlanWindows(t *testing.T) {
	both := Choice{Tools: Tools}
	steps := Plan(state("windows", "amd64"), both)
	if !strings.HasSuffix(steps[0].Command, "install-release.ps1))) -SkipSetup") {
		t.Errorf("compact: %s", steps[0].Command)
	}
	if !strings.HasPrefix(steps[1].Command, "$env:HYPERCOOP_SKIP_SETUP=1; irm ") {
		t.Errorf("coop: %s", steps[1].Command)
	}
	s := state("windows", "arm64")
	if s.Tools[Coop].Unavailable == "" || s.Tools[Compact].Unavailable != "" {
		t.Fatalf("arm64: %+v", s.Tools)
	}
	if got := ids(Plan(s, both)); !slices.Equal(got, []string{"install:compact", "verify:compact"}) {
		t.Errorf("arm64 plan: %v", got)
	}
}

func TestOutputIsBounded(t *testing.T) {
	env := Env{Run: func(_ context.Context, _ Command, out io.Writer) error {
		_, err := out.Write([]byte("\x1b[2J" + strings.Repeat("a", 2*maxCapture) + "\nlast"))
		return err
	}}
	var lines []string
	all, err := env.capture(context.Background(), Command{}, func(s string) { lines = append(lines, s) })
	if err != nil || len(all) != maxCapture || len(lines) != 2 || len(lines[0]) > maxLine || lines[1] != "last" {
		t.Fatalf("captured %d bytes, %d lines, err %v", len(all), len(lines), err)
	}
	if strings.ContainsRune(lines[0], 0x1b) {
		t.Error("escape character passed through")
	}
}

func TestDownload(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/ok" {
			http.NotFound(w, r)
		}
	}))
	defer server.Close()
	dest := filepath.Join(t.TempDir(), "s")
	if err := download(context.Background(), server.URL+"/ok", dest); err != nil {
		t.Fatal(err)
	}
	if err := download(context.Background(), server.URL+"/gone", dest); err == nil {
		t.Fatal("a 404 did not fail")
	}
}
