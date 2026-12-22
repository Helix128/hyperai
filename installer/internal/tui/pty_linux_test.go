// Tests of the built program on a pseudo-terminal.
package tui_test

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"testing"
	"time"
	"unsafe"
)

var build = sync.OnceValues(func() (string, error) {
	dir, err := os.MkdirTemp("", "hyperai-screen-")
	if err != nil {
		return "", err
	}
	program := filepath.Join(dir, "hyperai")
	cmd := exec.Command("go", "build", "-o", program, "../..")
	cmd.Stderr = os.Stderr
	return program, cmd.Run()
})

func TestMain(m *testing.M) {
	code := m.Run()
	if program, _ := build(); program != "" {
		os.RemoveAll(filepath.Dir(program))
	}
	os.Exit(code)
}

// term is the program on a pseudo-terminal, with what it wrote.
type term struct {
	t    *testing.T
	cmd  *exec.Cmd
	pty  *os.File
	home string
	mu   sync.Mutex
	all  []byte
	done chan struct{}
}

func ioctl(t *testing.T, f *os.File, req, arg uintptr) {
	t.Helper()
	if _, _, errno := syscall.Syscall(syscall.SYS_IOCTL, f.Fd(), req, arg); errno != 0 {
		t.Fatal(errno)
	}
}

func start(t *testing.T, width, height int, marks ...string) *term {
	t.Helper()
	return startWith(t, width, height, nil, nil, marks...)
}

// startWith adds env to the program's environment.
func startWith(t *testing.T, width, height int, env, args []string, marks ...string) *term {
	t.Helper()
	return startOn(t, width, height, env, args, nil, marks...)
}

// startOn can prepare the home directory before the program starts.
func startOn(t *testing.T, width, height int, env, args []string, prepare func(vars []string), marks ...string) *term {
	t.Helper()
	program, err := build()
	if err != nil {
		t.Fatal(err)
	}
	root := t.TempDir()
	home, bin := filepath.Join(root, "home"), filepath.Join(root, "bin")
	for _, dir := range []string{home, bin} {
		if err := os.Mkdir(dir, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	for _, name := range []string{"sh", "mkdir", "rmdir", "chmod", "cat", "sleep", "rm"} {
		real, err := exec.LookPath(name)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(real, filepath.Join(bin, name)); err != nil {
			t.Fatal(err)
		}
	}
	if err := os.WriteFile(filepath.Join(bin, "claude"), nil, 0o700); err != nil {
		t.Fatal(err)
	}
	for _, m := range marks {
		if err := os.WriteFile(filepath.Join(home, m), nil, 0o600); err != nil {
			t.Fatal(err)
		}
	}
	scripts, _ := filepath.Abs("../../testdata/scripts")

	master, err := os.OpenFile("/dev/ptmx", os.O_RDWR, 0)
	if err != nil {
		t.Skip("no pseudo-terminal:", err)
	}
	var unlock, n int32
	ioctl(t, master, syscall.TIOCSPTLCK, uintptr(unsafe.Pointer(&unlock)))
	ioctl(t, master, syscall.TIOCGPTN, uintptr(unsafe.Pointer(&n)))
	slave, err := os.OpenFile("/dev/pts/"+strconv.Itoa(int(n)), os.O_RDWR|syscall.O_NOCTTY, 0)
	if err != nil {
		t.Fatal(err)
	}
	size := [4]uint16{uint16(height), uint16(width)}
	ioctl(t, master, syscall.TIOCSWINSZ, uintptr(unsafe.Pointer(&size)))

	cmd := exec.Command(program, append([]string{"--scripts", scripts}, args...)...)
	// Every place the tools write to is inside the temporary home.
	cmd.Env = []string{"HOME=" + home, "USERPROFILE=" + home, "HYPERCOOP_HOME=" + home,
		"XDG_CONFIG_HOME=" + filepath.Join(home, ".config"), "CLAUDE_CONFIG_DIR=" + filepath.Join(home, ".claude"),
		"CODEX_HOME=" + filepath.Join(home, ".codex"), "PATH=" + bin, "TERM=xterm-256color"}
	cmd.Env = append(cmd.Env, env...)
	if prepare != nil {
		prepare(cmd.Env)
	}
	cmd.Stdin, cmd.Stdout, cmd.Stderr = slave, slave, slave
	cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true, Setctty: true}
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	slave.Close()
	tm := &term{t: t, cmd: cmd, pty: master, home: home, done: make(chan struct{})}
	go func() {
		defer close(tm.done)
		buf := make([]byte, 4096)
		for {
			n, err := master.Read(buf)
			tm.mu.Lock()
			tm.all = append(tm.all, buf[:n]...)
			tm.mu.Unlock()
			if err != nil {
				return
			}
		}
	}()
	t.Cleanup(func() {
		_ = cmd.Process.Kill()
		master.Close()
	})
	return tm
}

func (tm *term) output() string {
	tm.mu.Lock()
	defer tm.mu.Unlock()
	return string(tm.all)
}

// screen is what the terminal shows: the cursor movements and erases the program
// uses, applied to a grid.
func screenOf(out string) string {
	grid := [60][200]rune{}
	row, col, last := 0, 0, ' '
	clear := func(r, from, to int) {
		for c := from; c < min(to, 200); c++ {
			grid[r][c] = ' '
		}
	}
	for r := range grid {
		clear(r, 0, 200)
	}
	put := func(c rune) {
		if row < 60 && col < 200 {
			grid[row][col] = c
		}
		col, last = col+1, c
	}
	rs := []rune(out)
	for i := 0; i < len(rs); i++ {
		switch c := rs[i]; c {
		case '\r':
			col = 0
		case '\n':
			row = min(row+1, 59)
		case '\b':
			col = max(col-1, 0)
		case '\t':
			col = (col/8 + 1) * 8
		case 0x1b:
			if i+1 >= len(rs) {
				break
			}
			i++
			if rs[i] == 'M' {
				row = max(row-1, 0)
			}
			if rs[i] == ']' { // a title or a color query, up to BEL or ESC \
				for i+1 < len(rs) && rs[i] != 7 && rs[i] != '\\' {
					i++
				}
			}
			if rs[i] != '[' {
				continue
			}
			j := i + 1
			for j < len(rs) && (rs[j] < '@' || rs[j] > '~') {
				j++
			}
			if j >= len(rs) {
				break
			}
			param := string(rs[i+1 : j])
			i = j
			a, b, _ := strings.Cut(param, ";")
			n, _ := strconv.Atoi(a)
			m, _ := strconv.Atoi(b)
			count := max(n, 1)
			switch rs[j] {
			case 'H', 'f':
				row, col = max(n, 1)-1, max(m, 1)-1
			case 'A':
				row = max(row-count, 0)
			case 'B':
				row = min(row+count, 59)
			case 'C':
				col += count
			case 'D':
				col = max(col-count, 0)
			case 'G', '`':
				col = count - 1
			case 'd':
				row = count - 1
			case 'X':
				clear(row, col, col+count)
			case 'P': // delete characters, moving the rest of the row left
				if col < 200 {
					at := copy(grid[row][col:], grid[row][min(col+count, 200):])
					clear(row, col+at, 200)
				}
			case 'b':
				for range count {
					put(last)
				}
			case 'J':
				if n == 0 {
					clear(row, col, 200)
					for r := row + 1; r < 60; r++ {
						clear(r, 0, 200)
					}
				} else if !strings.HasPrefix(param, "?") {
					for r := range grid {
						clear(r, 0, 200)
					}
				}
			case 'K':
				switch n {
				case 0:
					clear(row, col, 200)
				case 1:
					clear(row, 0, col+1)
				case 2:
					clear(row, 0, 200)
				}
			}
		default:
			put(c)
		}
	}
	var b strings.Builder
	for _, r := range grid {
		b.WriteString(strings.TrimRight(string(r[:]), " ") + "\n")
	}
	return b.String()
}

func (tm *term) wait(want string) {
	tm.t.Helper()
	for range 1000 {
		if strings.Contains(screenOf(tm.output()), want) {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	tm.t.Fatalf("never showed %q:\n%s", want, screenOf(tm.output()))
}

func (tm *term) send(keys string) {
	tm.t.Helper()
	if _, err := tm.pty.WriteString(keys); err != nil {
		tm.t.Fatal(err)
	}
}

// exit waits for the program and returns its code and what it left on the normal
// screen, after checking that it gave the terminal back.
func (tm *term) exit() (int, string) {
	tm.t.Helper()
	err := make(chan error, 1)
	go func() { err <- tm.cmd.Wait() }()
	var e error
	select {
	case e = <-err:
	case <-time.After(15 * time.Second):
		tm.t.Fatalf("the program did not end:\n%s", screenOf(tm.output()))
	}
	<-tm.done
	code := 0
	var exit *exec.ExitError
	if errors.As(e, &exit) {
		code = exit.ExitCode()
	} else if e != nil {
		tm.t.Fatal(e)
	}
	out := tm.output()
	i := strings.LastIndex(out, "\x1b[?1049l")
	if i < 0 {
		tm.t.Fatalf("the alternate screen was not left")
	}
	if strings.LastIndex(out, "\x1b[?25h") < strings.LastIndex(out, "\x1b[?25l") {
		tm.t.Error("the cursor was left hidden")
	}
	return code, out[i:]
}

func has(t *testing.T, out string, wants ...string) {
	t.Helper()
	for _, w := range wants {
		if !strings.Contains(out, w) {
			t.Errorf("missing %q in:\n%s", w, out)
		}
	}
}

func toProgress(tm *term) {
	tm.t.Helper()
	tm.wait("Choose tools")
	time.Sleep(1300 * time.Millisecond) // the opening, which would take the key
	tm.send("\r")
	tm.wait("Choose clients")
	tm.send("\r")
	tm.wait("Nothing is downloaded or written")
	if entries, _ := os.ReadDir(tm.home); len(entries) > 1 {
		tm.t.Errorf("the home directory changed before the review was accepted: %v", entries)
	}
	tm.send("\r")
}

func TestSuccess(t *testing.T) {
	for _, size := range [][2]int{{80, 24}, {120, 40}} {
		t.Run(fmt.Sprintf("%dx%d", size[0], size[1]), func(t *testing.T) {
			tm := start(t, size[0], size[1])
			toProgress(tm)
			tm.wait("Everything is ready")
			tm.send("\r")
			code, out := tm.exit()
			if code != 0 {
				t.Errorf("exit %d", code)
			}
			has(t, out, "HyperAI: everything is ready.", "Claude Code: ready", "is not in PATH",
				"Restart Claude Code.", "hypercomp update", "hypercoop update")
		})
	}
}

func TestFailureAndRetry(t *testing.T) {
	tm := start(t, 80, 24, "fail-install-coop")
	toProgress(tm)
	tm.wait("Some steps did not finish")
	tm.wait("Checksum mismatch")
	if err := os.Remove(filepath.Join(tm.home, "fail-install-coop")); err != nil {
		t.Fatal(err)
	}
	tm.send("r")
	tm.wait("Everything is ready")
	tm.send("q")
	code, out := tm.exit()
	if code != 0 {
		t.Errorf("exit %d", code)
	}
	has(t, out, "Hypercoop: installed")
}

func TestFailureExits1(t *testing.T) {
	tm := start(t, 80, 24, "fail-install-coop")
	toProgress(tm)
	tm.wait("Some steps did not finish")
	tm.send("q")
	code, out := tm.exit()
	if code != 1 {
		t.Errorf("exit %d", code)
	}
	has(t, out, "Run these by hand", "Hypercoop: not installed", "Hypercompact: installed")
}

// A terminal is not enough for the screen: these keep the plain lines.
func TestPlainOnATerminal(t *testing.T) {
	for name, c := range map[string]struct {
		term string
		args []string
		code int
	}{
		"dumb":    {"dumb", nil, 2},
		"dry run": {"xterm-256color", []string{"--dry-run"}, 0},
		"yes":     {"xterm-256color", []string{"--yes"}, 0},
	} {
		t.Run(name, func(t *testing.T) {
			tm := startWith(t, 80, 24, []string{"TERM=" + c.term}, c.args)
			err := make(chan error, 1)
			go func() { err <- tm.cmd.Wait() }()
			select {
			case <-err:
			case <-time.After(15 * time.Second):
				t.Fatal("the program waited")
			}
			<-tm.done
			if code := tm.cmd.ProcessState.ExitCode(); code != c.code {
				t.Errorf("exit %d, want %d", code, c.code)
			}
			has(t, tm.output(), "Plan")
			if strings.Contains(tm.output(), "\x1b[") {
				t.Errorf("escape sequences in plain output:\n%q", tm.output())
			}
		})
	}
}

func TestNoisyCheck(t *testing.T) {
	for _, size := range [][2]int{{80, 24}, {60, 18}} {
		t.Run(fmt.Sprintf("%dx%d", size[0], size[1]), func(t *testing.T) {
			tm := start(t, size[0], size[1], "noisy-status")
			toProgress(tm)
			tm.wait("Some steps did not finish")
			tm.wait("r retry")
			if out := tm.output(); strings.Contains(out, "\x1b]0;evil") {
				t.Error("an escape from a command reached the terminal")
			}
			rows := strings.Split(strings.TrimRight(screenOf(tm.output()), "\n"), "\n")
			if len(rows) > size[1] {
				t.Errorf("%d rows:\n%s", len(rows), strings.Join(rows, "\n"))
			}
			tm.send("q")
			tm.exit()
		})
	}
}

// Any value of NO_COLOR turns color off.
func TestNoColor(t *testing.T) {
	for _, value := range []string{"1", "yes", "0"} {
		t.Run(value, func(t *testing.T) {
			tm := startWith(t, 80, 24, []string{"NO_COLOR=" + value, "COLORTERM=truecolor"}, nil)
			tm.wait("Choose tools")
			tm.send("q")
			tm.exit()
			if found := colorCode.FindString(tm.output()); found != "" {
				t.Errorf("color %q with NO_COLOR=%s", found, value)
			}
		})
	}
}

var colorCode = regexp.MustCompile("\x1b\\[(?:[0-9;]*;)?(?:3[0-7]|4[0-7]|9[0-7]|10[0-7]|[34]8;[0-9;]+)(?:;[0-9;]*)?m")

func TestNoMotionSetting(t *testing.T) {
	tm := startWith(t, 80, 24, []string{"HYPERAI_NO_MOTION=1"}, nil)
	tm.wait("Choose tools")
	// The opening begins with scattered lines; with no motion there are none.
	if strings.Contains(tm.output(), "──") {
		t.Error("the opening was drawn")
	}
	tm.send("\r")
	tm.wait("Choose clients")
	tm.send("q")
	tm.exit()
}

// However much a command prints, the screen is redrawn at most 30 times a second.
func TestRedrawsAtMost30PerSecond(t *testing.T) {
	const begin = "\x1b[?2026h" // the start of each frame
	tm := start(t, 80, 24, "flood")
	// Say that frames can be marked, so that they can be counted.
	tm.send("\x1b[?2026;2$y")
	toProgress(tm)
	tm.wait("line ")
	before, since := strings.Count(tm.output(), begin), time.Now()
	time.Sleep(2 * time.Second)
	n, seconds := strings.Count(tm.output(), begin)-before, time.Since(since).Seconds()
	tm.send("\x03\x03")
	tm.exit()
	if rate := float64(n) / seconds; rate < 10 || rate > 31 {
		t.Errorf("%.1f frames per second", rate)
	}
}

func TestQuitBeforeInstall(t *testing.T) {
	tm := start(t, 80, 24)
	tm.wait("Choose tools")
	time.Sleep(1300 * time.Millisecond)
	tm.send("\r")
	tm.wait("Choose clients")
	tm.send("\x1b")
	tm.wait("Choose tools")
	tm.send("\x03")
	code, out := tm.exit()
	if code != 130 {
		t.Errorf("exit %d", code)
	}
	has(t, out, "nothing was installed or changed")
	if entries, _ := os.ReadDir(tm.home); len(entries) != 0 {
		t.Errorf("the home directory changed: %v", entries)
	}
}

// stopped checks that the child of the hanging script is gone.
func stopped(t *testing.T, tm *term) {
	t.Helper()
	data, err := os.ReadFile(filepath.Join(tm.home, "child.pid"))
	if err != nil {
		t.Fatal(err)
	}
	pid, _ := strconv.Atoi(strings.TrimSpace(string(data)))
	for range 100 {
		stat, err := os.ReadFile("/proc/" + strconv.Itoa(pid) + "/stat")
		if syscall.Kill(pid, 0) != nil || err == nil && strings.Contains(string(stat), ") Z ") {
			return
		}
		time.Sleep(20 * time.Millisecond)
	}
	_ = syscall.Kill(pid, syscall.SIGKILL)
	t.Errorf("child %d is still running", pid)
}

func TestInterrupt(t *testing.T) {
	for name, stop := range map[string]func(*term){
		"ctrl+c": func(tm *term) {
			tm.send("\x03")
			tm.wait("Stop the installation?")
			tm.send("\x03")
		},
		"sigterm": func(tm *term) { _ = tm.cmd.Process.Signal(syscall.SIGTERM) },
	} {
		t.Run(name, func(t *testing.T) {
			tm := start(t, 80, 24, "hang")
			toProgress(tm)
			tm.wait("hanging")
			stop(tm)
			code, out := tm.exit()
			if code != 130 {
				t.Errorf("exit %d", code)
			}
			has(t, out, "HyperAI: stopped.", "Run hyperai again")
			stopped(t, tm)
		})
	}
}
