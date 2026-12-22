package tui

import (
	"fmt"
	"math"
	"regexp"
	"slices"
	"strings"
	"time"

	tea "charm.land/bubbletea/v2"
	"charm.land/lipgloss/v2"

	"github.com/Helix128/hyperai/installer/internal/engine"
)

const (
	maxContent = 76
	maxRows    = 30

	smallMark  = 11 // width in pixels of the mark in the header
	headerRows = 4  // rows the mark takes
)

func (m *Model) tooSmall() bool {
	return m.width > 0 && (m.width < minWidth || m.height < minHeight)
}

// layout is where things go: the content column and the frame's top row.
type layout struct{ left, width, top, rows int }

func (m *Model) layout() layout {
	w := min(m.width-4, maxContent)
	rows := min(m.height, maxRows)
	return layout{left: (m.width - w) / 2, width: w, top: (m.height - rows) / 2, rows: rows}
}

// bodyRows is the height between the header and the footer.
func (l layout) bodyRows() int {
	n := l.rows - headerRows - 3 // a gap, another one and the footer
	if l.rows >= 22 {
		n -= 2 // room above and below
	}
	return n
}

func (l layout) markTop() int {
	if l.rows >= 22 {
		return l.top + 1
	}
	return l.top
}

func (m *Model) View() tea.View {
	v := tea.NewView(m.render())
	v.AltScreen = true
	v.WindowTitle = "HyperAI"
	return v
}

func (m *Model) render() string {
	switch {
	case m.width <= 0 || m.height <= 0:
		return ""
	case m.tooSmall():
		return m.small()
	case m.introducing():
		return m.opening()
	}
	return strings.Join(m.frame(), "\n")
}

func (m *Model) small() string {
	lines := []string{
		m.theme.strong("HyperAI"),
		fmt.Sprintf("Needs %dx%d. Now %dx%d.", minWidth, minHeight, m.width, m.height),
		m.theme.dim("Make the window larger, or press q."),
	}
	switch {
	case m.leaving:
		lines = []string{"Stopping the running steps…"}
	case m.confirm:
		lines = []string{"Stop the " + m.words().stop + "?", "y stop   n keep going"}
	}
	for i := range lines {
		lines[i] = fit(lines[i], m.width)
	}
	return strings.Join(lines[:min(len(lines), m.height)], "\n")
}

// frame is the screen once the opening is over, one string per row.
func (m *Model) frame() []string {
	l := m.layout()
	out := make([]string, m.height)
	put := func(row, col int, s string) {
		if row >= 0 && row < m.height && s != "" {
			out[row] = fit(strings.Repeat(" ", max(col, 0))+s, m.width)
		}
	}
	top := l.markTop()
	for i, s := range m.header() {
		put(top+i, l.left, s)
	}

	// A new screen slides in from the side it comes from.
	shift, shown := 0, 1.0
	if m.since(m.slide, slideFor) {
		k := float64(m.now.Sub(m.slide)) / float64(slideFor)
		shift = int(math.Round((1 - easeOut(k)) * float64(6*m.direction)))
		shift = max(shift, -l.left)
		shown = easeOut(k * 1.3)
	}
	body, scrollable := m.body(l)
	for i, s := range body[:min(len(body), int(math.Ceil(shown*float64(len(body)))))] {
		put(top+headerRows+1+i, l.left+shift, s)
	}
	put(top+headerRows+2+l.bodyRows(), l.left, m.footer(scrollable))
	return out
}

func (m *Model) header() []string {
	c := newCanvas(smallMark, headerRows)
	glint := -1.0
	if m.screen == resultScreen && m.since(m.seen, glintFor) && m.report().OK {
		glint = float64(m.now.Sub(m.seen)) / float64(glintFor)
	}
	c.drawMark(0, 0, smallMark, m.theme.markColors(glint))
	rows := c.lines(m.theme.plain())
	rows[1] += "  " + m.theme.strong("HyperAI")

	names := []string{"Tools", "Clients", "Review", m.words().step, "Result"}
	for i, n := range names {
		switch {
		case screen(i) == m.screen:
			names[i] = look{fg: m.theme.color(bright), bold: true, underline: true}.render(n)
		case screen(i) < m.screen && (screen(i) != clientsScreen || m.needsClients()):
			names[i] = m.theme.fg(mint, n)
		default:
			names[i] = m.theme.dim(n)
		}
	}
	rows[2] += "  " + strings.Join(names, m.theme.dim(" › "))
	return rows
}

func (m *Model) footer(scrollable bool) string {
	key := func(k, what string) string { return m.theme.fg(bright, k) + " " + m.theme.dim(what) }
	join := func(s ...string) string { return strings.Join(s, "   ") }
	switch {
	case m.leaving:
		return m.theme.fg(amber, "Stopping the running steps…")
	case m.confirm:
		return look{fg: m.theme.color(amber), bold: true}.render("Stop the "+m.words().stop+"?") + "  " +
			join(key("y", "stop"), key("n", "keep going"))
	}
	hints := func(before []string, after ...string) string {
		if scrollable {
			before = append(before, key("↑↓", "scroll"))
		}
		return join(append(before, after...)...)
	}
	switch m.screen {
	case toolsScreen:
		change := key("space", "select")
		if m.installed(engine.Tools[m.cursor]) {
			change = key("←→", "change")
		}
		return join(key("↑↓", "move"), change, key("enter", "continue"), key("q", "quit"))
	case clientsScreen:
		return join(key("space", "select"), key("enter", "continue"), key("esc", "back"), key("q", "quit"))
	case reviewScreen:
		accept := key("enter", strings.ToLower(m.words().step))
		switch {
		case m.removes():
			accept = key("y", "confirm")
		case m.words() == wording[""]:
			accept = key("enter", "continue")
		}
		return hints([]string{accept}, key("esc", "back"), key("q", "quit"))
	case progressScreen:
		return hints(nil, key("q", "stop"))
	}
	if !m.report().OK {
		return hints([]string{key("r", "retry")}, key("q", "quit"))
	}
	return hints([]string{key("enter", "close")})
}

// content is a screen's text: rows that stay, then rows that scroll.
type content struct {
	head, list []string
	focus      int // row of list to keep in view, or -1
}

func (m *Model) content(width int) content {
	switch m.screen {
	case toolsScreen:
		return m.toolList()
	case clientsScreen:
		return m.clientList()
	case reviewScreen:
		return m.review(width)
	case progressScreen:
		return m.progress(width)
	}
	return m.outcome(width)
}

// offset is the first list row shown.
func (m *Model) offset(c content, rows int) int {
	most := max(len(c.list)-rows, 0)
	at := m.scroll
	if m.screen == progressScreen && m.follow && c.focus >= 0 {
		at = c.focus - rows*2/3
	}
	return max(min(at, most), 0)
}

// body is the rows between the header and the footer, and whether they scroll.
func (m *Model) body(l layout) ([]string, bool) {
	c := m.content(l.width)
	rows := l.bodyRows() - len(c.head)
	at := m.offset(c, rows)
	list := c.list[at:min(at+rows, len(c.list))]
	if len(c.list) > rows {
		list = append([]string(nil), list...)
		if at > 0 {
			list[0] = m.theme.dim(fmt.Sprintf("  ↑ %d more", at+1))
		}
		if below := len(c.list) - at - len(list); below > 0 {
			list[len(list)-1] = m.theme.dim(fmt.Sprintf("  ↓ %d more", below+1))
		}
		// The progress list scrolls from where it is followed.
		if m.follow {
			m.scroll = at
		}
	}
	out := append(c.head, list...)
	for i := range out {
		out[i] = fit(out[i], l.width)
	}
	return out, len(c.list) > rows
}

func (m *Model) maxScroll() int {
	l := m.layout()
	c := m.content(l.width)
	return max(len(c.list)-(l.bodyRows()-len(c.head)), 0)
}

// cursorCell draws one row of the cursor bar, in half cells so that it glides.
func (m *Model) cursorCell(row int, rowOf func(int) int, height int, p paint) string {
	at := float64(rowOf(m.cursor))
	if m.since(m.glide, glideFor) {
		k := easeOut(float64(m.now.Sub(m.glide)) / float64(glideFor))
		at = float64(rowOf(m.from)) + (at-float64(rowOf(m.from)))*k
	}
	from := int(math.Round(at * 2))
	upper := row*2 >= from && row*2 < from+height*2
	lower := row*2+1 >= from && row*2+1 < from+height*2
	switch {
	case upper && lower:
		return m.theme.fg(p, "▌")
	case upper:
		return m.theme.fg(p, "▘")
	case lower:
		return m.theme.fg(p, "▖")
	}
	return " "
}

func toolPaint(t engine.Tool) (paint, paint) {
	if t == engine.Compact {
		return mint, cyan
	}
	return violet, lilac
}

func (m *Model) box(on bool, p paint) string {
	// Brackets and a letter: ASCII, so it looks the same in every terminal.
	if on {
		return m.theme.dim("[") + m.theme.fg(p, "x") + m.theme.dim("]")
	}
	return m.theme.dim("[ ]")
}

func (m *Model) spinner() string {
	if !m.cfg.Motion {
		return "◆"
	}
	return string([]rune("⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏")[m.now.UnixMilli()/90%10])
}

func pad(s string, n int) string { return s + strings.Repeat(" ", max(n-lipgloss.Width(s), 0)) }

// status is what is known about a tool.
func (m *Model) status(t engine.Tool) string {
	if m.found == nil {
		return m.spinner() + " looking"
	}
	switch ts := m.found.Tools[t]; {
	case ts.Unavailable != "":
		return "unavailable"
	case ts.Installed && ts.Version != "unknown":
		return "installed " + ts.Version
	case ts.Installed:
		return "installed"
	}
	return "not installed"
}

// actions lists what an installed tool offers, the current one in brackets.
func (m *Model) actions(t engine.Tool, p paint) string {
	var out strings.Builder
	for i, o := range offers {
		if i == m.pick[t] {
			out.WriteString(m.theme.dim("[") + look{fg: m.theme.color(p), bold: true}.render(o.name) + m.theme.dim("]"))
		} else {
			out.WriteString(" " + m.theme.dim(o.name) + " ")
		}
	}
	return out.String()
}

// setUpFor says which clients an installed tool is set up for.
func (m *Model) setUpFor(t engine.Tool, width int) string {
	var on []engine.Client
	for _, c := range engine.Clients {
		if m.found.Tools[t].Clients[c] {
			on = append(on, c)
		}
	}
	if len(on) == 0 {
		if m.found.Tools[t].ClientsUnknown {
			return "Could not check which clients use it"
		}
		return "Not set up for any client"
	}
	s := "Set up for " + names(on)
	if lipgloss.Width(s) > width {
		s = "For " + names(on)
	}
	return s
}

func (m *Model) toolList() content {
	what := map[engine.Tool]string{
		engine.Compact: "Shortens tool output and saves the original.",
		engine.Coop:    "Splits work into reviewed tasks in Git worktrees.",
	}
	width := m.layout().width - 6
	// A block is a tool's rows without the cursor bar; a blank row follows it.
	blocks, starts, at := make([][]string, len(engine.Tools)), make([]int, len(engine.Tools)), 0
	for i, t := range engine.Tools {
		p, q := toolPaint(t)
		name := pad(m.theme.gradient(t.Name(), p, q), 16) + m.theme.dim(m.status(t))
		if m.installed(t) {
			blocks[i] = []string{"    " + name, "    " + m.theme.dim(m.setUpFor(t, width)), "    " + m.actions(t, p)}
			if i == m.cursor {
				blocks[i] = append(blocks[i], "    "+m.theme.fg(bright, offers[m.pick[t]].about))
			}
		} else {
			box, about := m.box(m.tools[t], p), what[t]
			if why := m.unavailable(t); why != "" {
				box, about = m.theme.dim("[-]"), why
			}
			blocks[i] = []string{box + " " + name, "    " + m.theme.dim(about)}
		}
		starts[i], at = at, at+len(blocks[i])+1
	}
	rowOf := func(i int) int { return starts[i] }
	a, _ := toolPaint(engine.Tools[m.cursor])
	height := len(blocks[m.cursor])
	var list []string
	for i, b := range blocks {
		for _, row := range append(b, "") {
			line := m.cursorCell(len(list), rowOf, height, a)
			if row != "" {
				line += " " + row
			}
			list = append(list, line)
		}
		if i == len(blocks)-1 {
			list = list[:len(list)-1]
		}
	}
	about := m.theme.dim("Use both together, or one alone.")
	if m.notice != "" {
		about = m.theme.fg(amber, "! "+m.notice)
	}
	return content{head: []string{m.theme.strong("Choose tools"), about, ""}, list: list, focus: -1}
}

func (m *Model) clientList() content {
	rowOf := func(i int) int { return i }
	var setUp map[engine.Client]bool
	if m.found != nil {
		setUp = m.setUp()
	}
	var list []string
	for i, c := range engine.Clients {
		status := m.spinner() + " looking"
		if m.found != nil {
			status = "not found"
			if m.found.Clients[c] {
				status = "found"
			}
		}
		status = m.theme.dim(status)
		switch {
		case setUp[c] && m.clients[c]:
			status += m.theme.dim(", set up")
		case setUp[c]:
			status += m.theme.dim(", ") + m.theme.fg(amber, "will be removed")
		}
		name := pad(c.Name(), 16)
		if i == m.cursor {
			name = m.theme.strong(name)
		}
		list = append(list, m.cursorCell(i, rowOf, 1, cyan)+" "+m.box(m.clients[c], mint)+" "+name+status)
	}
	if c := m.choice(); m.found != nil && len(c.Clients) == 0 && len(c.Remove) == 0 {
		list = append(list, "", m.theme.fg(amber, "! No client chosen: no client is set up."))
	}
	about := "The clients found here are already selected."
	if len(setUp) > 0 {
		about = "The clients already set up are selected."
	}
	return content{head: []string{m.theme.strong("Choose clients"), m.theme.dim(about), ""}, list: list, focus: -1}
}

// wrap breaks s into indented rows of at most width columns.
func wrap(s, indent string, width int, style func(string) string) []string {
	var out []string
	for _, line := range strings.Split(lipgloss.Wrap(s, width-lipgloss.Width(indent), ` /\`), "\n") {
		out = append(out, indent+style(line))
	}
	return out
}

// short writes paths under the home directory with a tilde.
func (m *Model) short(s string) string {
	if m.found == nil || m.found.Env.Home == "" {
		return s
	}
	home := strings.TrimRight(m.found.Env.Home, `/\`)
	s = strings.ReplaceAll(s, home+"/", "~/")
	return strings.ReplaceAll(s, home+`\`, `~\`)
}

func (m *Model) review(width int) content {
	title := m.theme.strong("Review")
	head := []string{title, m.theme.dim("Nothing is downloaded or written until you press enter."), ""}
	if len(m.steps) == 0 {
		return content{head: head, list: []string{m.theme.fg(amber, "! Nothing to do. Press esc and change a choice.")}, focus: -1}
	}
	var change, remove, checks []engine.Step
	var keeps []string // what the removing steps say they leave
	for _, s := range m.steps {
		if !m.takesAway(s) {
			// A check of a tool changes nothing.
			if s.ID == "verify:"+string(s.Tool) || s.ID == "clients:"+string(s.Tool) {
				checks = append(checks, s)
			} else {
				change = append(change, s)
			}
			continue
		}
		remove = append(remove, s)
		if s.Note != "" && !slices.Contains(keeps, s.Note) {
			keeps = append(keeps, s.Note)
		}
	}

	removing := m.removes()
	if removing {
		question := m.question()
		if len(change) > 0 {
			question += " Other changes are listed below."
		}
		head = []string{title}
		head = append(head, wrap(question, "", width, func(s string) string {
			return look{fg: m.theme.color(amber), bold: true}.render(s)
		})...)
		head = append(head, m.theme.fg(bright, "Saved data and your projects stay. Details below."),
			m.theme.dim("Press y to go ahead. Nothing changes before that."), "")
	}

	var list, stays []string
	stay := func(s string) { stays = append(stays, wrap(s, "   ", width, m.theme.dim)...) }
	chosen := m.choice().Tools
	for _, t := range engine.Tools {
		if !m.installed(t) {
			continue
		}
		ts := m.found.Tools[t]
		switch {
		case !slices.Contains(chosen, t):
			name := t.Name()
			if ts.Version != "unknown" {
				name += " " + ts.Version
			}
			stay(name + ", left as it is.")
		case m.action(t) == engine.Repair && len(m.choice().Remove) > 0:
			stay(t.Name() + " itself stays installed.")
		}
	}
	for _, k := range keeps {
		stay(k)
	}
	for _, t := range chosen {
		if m.action(t) == engine.Uninstall && m.found.Tools[t].ClientsUnknown {
			list = append(list, wrap(t.Name()+" is removed from every client, including any it could not check.", "", width,
				func(s string) string { return m.theme.fg(amber, s) })...)
		}
	}
	show := func(steps []engine.Step) {
		for _, s := range steps {
			p, _ := toolPaint(s.Tool)
			title := wrap(s.Title, "   ", width, func(t string) string { return m.theme.fg(bright, t) })
			title[0] = m.theme.fg(p, " • ") + strings.TrimPrefix(title[0], "   ")
			list = append(list, title...)
			command := s.Command
			if command == "" {
				command = "Could not check which clients use " + s.Tool.Name() + ", so this step reports it."
			}
			list = append(list, wrap(command, "   ", width, m.theme.dim)...)
			if len(s.Writes) > 0 {
				verb := "writes "
				if m.takesAway(s) {
					verb = "edits "
				}
				list = append(list, wrap(verb+m.short(strings.Join(s.Writes, ", ")), "   ", width, m.theme.dim)...)
			}
			if len(s.Removes) > 0 {
				list = append(list, wrap("removes "+m.short(strings.Join(s.Removes, ", ")), "   ", width, m.theme.dim)...)
			}
		}
	}
	group := func(name string, any bool) {
		if any && (removing || len(stays) > 0) {
			list = append(list, m.theme.strong(name))
		}
	}
	group("Install or change", len(change) > 0)
	show(change)
	group("Remove", len(remove) > 0)
	show(remove)
	group("Checks", len(checks) > 0)
	show(checks)
	group("Stays", len(stays) > 0)
	list = append(list, stays...)
	return content{head: head, list: list, focus: -1}
}

// takesAway reports whether a step belongs under Remove in the review.
func (m *Model) takesAway(s engine.Step) bool {
	return len(s.Removes) > 0 || strings.HasPrefix(s.ID, "remove:") || strings.HasPrefix(s.ID, "uninstall:") ||
		strings.HasPrefix(s.ID, "verify:") && m.action(s.Tool) == engine.Uninstall
}

func clock(d time.Duration) string {
	switch {
	case d < 10*time.Second:
		return fmt.Sprintf("%.1fs", d.Seconds())
	case d < time.Minute:
		return fmt.Sprintf("%ds", int(d/time.Second))
	}
	s := int(d / time.Second)
	return fmt.Sprintf("%dm%02ds", s/60, s%60)
}

// eighths fill a cell from the left.
var eighths = []string{"", "▏", "▎", "▍", "▌", "▋", "▊", "▉", "█"}

// bar draws the part from a to b, in cells, of a bar of width w. The edges are
// drawn to an eighth of a cell; a cell filled from the right is the reverse of a
// cell filled from the left, which leaves the terminal's background unpainted.
func (m *Model) bar(a, b float64, w int, p, q paint, track string) string {
	var out strings.Builder
	for i := range w {
		from, to := clamp01(a-float64(i)), clamp01(b-float64(i))
		cell := look{fg: m.theme.mix(p, q, float64(i)/float64(w-1))}
		start, end := int(math.Round(from*8)), int(math.Round(to*8))
		switch {
		case end <= start:
			out.WriteString(m.theme.dim(track))
		case start == 0:
			out.WriteString(cell.render(eighths[end]))
		case end == 8:
			cell.reverse = true
			out.WriteString(cell.render(eighths[start]))
		default:
			out.WriteString(cell.render("▌"))
		}
	}
	return out.String()
}

func (m *Model) stepBar(s engine.Step, r *stepRun, w int) string {
	p, q := toolPaint(s.Tool)
	line := func() string {
		var out strings.Builder
		for i := range w {
			out.WriteString(look{fg: m.theme.mix(p, q, float64(i)/float64(w-1))}.render("━"))
		}
		return out.String()
	}
	switch r.status {
	case engine.Running:
		if !m.cfg.Motion {
			return m.theme.fg(p, strings.Repeat("▒", w))
		}
		// The engine reports no amount of work, so the bar only says "busy".
		size := float64(w) * 0.35
		k := float64(m.now.Sub(r.start)%(1300*time.Millisecond)) / float64(1300*time.Millisecond)
		at := easeInOut(k)*(float64(w)+size) - size
		return m.bar(at, at+size, w, p, q, "─")
	case engine.Done:
		if m.cfg.Motion && m.since(r.end, fillFor) {
			return m.bar(0, easeOut(float64(m.now.Sub(r.end))/float64(fillFor))*float64(w), w, p, q, "─")
		}
		return line()
	case engine.Failed:
		return m.theme.fg(coral, strings.Repeat("╌", w))
	}
	return "" // waiting and skipped steps have only their mark
}

func (m *Model) stateMark(s engine.Status) string {
	switch s {
	case engine.Running:
		return m.theme.fg(cyan, m.spinner())
	case engine.Done:
		return m.theme.fg(mint, "✓")
	case engine.Failed:
		return m.theme.fg(coral, "✕")
	case engine.Skipped:
		return m.theme.dim("–")
	}
	return m.theme.dim("○")
}

func (m *Model) progress(width int) content {
	barW := max(min(width-46, 24), 10)
	titleW := min(width-2-barW-7, 44)
	done, focus := 0, -1
	var list []string
	air := len(m.steps)*2+4 <= m.layout().bodyRows()
	for _, s := range m.steps {
		r := m.runs[s.ID]
		title := fit(s.Title, titleW)
		elapsed := ""
		switch r.status {
		case engine.Done:
			done++
			elapsed = clock(r.end.Sub(r.start))
		case engine.Failed:
			if !r.start.IsZero() {
				elapsed = clock(r.end.Sub(r.start))
			}
		case engine.Running:
			title = m.theme.strong(title)
			elapsed = clock(m.now.Sub(r.start))
		case engine.Waiting:
			title = m.theme.dim(title)
		case engine.Skipped:
			title = m.theme.dim(title)
		}
		list = append(list, m.stateMark(r.status)+" "+pad(title, titleW)+" "+
			pad(m.stepBar(s, r, barW), barW)+" "+m.theme.dim(fmt.Sprintf("%5s", elapsed)))
		text := ""
		switch {
		case r.status == engine.Running:
			focus = len(list)
			if n := len(r.lines); n > 0 {
				text = r.lines[n-1]
			}
		case r.status == engine.Failed:
			text = r.message
			if focus < 0 && !m.running {
				focus = len(list)
			}
		}
		if text != "" || r.status == engine.Running {
			list = append(list, "  "+m.theme.dim(fit(clean(m.short(text)), width-2)))
			if r.status == engine.Running {
				focus = len(list) - 1
			}
		} else if air {
			list = append(list, "")
		}
	}
	title := m.words().doing
	switch {
	case m.leaving:
		title = "Stopping"
	case !m.running:
		title = "Finished"
	}
	end := m.now
	if !m.running {
		end = m.ended
	}
	right := m.theme.dim(fmt.Sprintf("%d of %d done   %s", done, len(m.steps), clock(end.Sub(m.began))))
	left := m.theme.strong(title)
	// The total ends where the step times end.
	full := 2 + titleW + 1 + barW + 1 + 5
	return content{head: []string{pad(left, full-lipgloss.Width(right)) + right, ""}, list: list, focus: focus}
}

func clean(s string) string { return strings.ReplaceAll(s, "\t", "  ") }

// keptLines is what the uninstalls said they left.
func keptLines(r engine.Report) []string {
	var out []string
	for _, t := range r.Tools {
		for _, line := range t.Kept {
			out = append(out, t.Tool.Name()+": "+line)
		}
	}
	return out
}

// exitStatus is all a command says when it fails without a word.
var exitStatus = regexp.MustCompile(`^exit status \d+$`)

func (m *Model) outcome(width int) content {
	r := m.report()
	head := []string{m.theme.fg(mint, "✓ ") + m.theme.gradient(m.words().done, mint, lilac), ""}
	if !r.OK {
		head[0] = m.theme.fg(coral, "✕ ") + m.theme.strong("Some steps did not finish")
	}
	var list []string
	text := func(s string) string { return m.theme.fg(bright, s) }
	// A missing PATH entry breaks the clients, so it comes first.
	for _, dir := range r.MissingPath {
		warn := wrap(m.short(dir)+" is not in PATH. Add it, then restart your clients.", "  ", width,
			func(s string) string { return m.theme.fg(amber, s) })
		warn[0] = m.theme.fg(amber, "! ") + strings.TrimPrefix(warn[0], "  ")
		list = append(list, warn...)
		list = append(list, wrap("Clients start hypercoop by name and cannot find it until you do.", "  ", width, m.theme.dim)...)
		list = append(list, "")
	}
	for _, f := range r.Failures {
		list = append(list, m.theme.fg(coral, "✕ ")+m.theme.strong(f.Title))
		lines := m.runs[f.ID].lines
		for _, line := range lines[max(len(lines)-5, 0):] {
			list = append(list, m.theme.dim("  │ "+clean(m.short(line))))
		}
		message := f.Message
		if message == "" || exitStatus.MatchString(message) {
			message = f.Title + " did not work. Press r to try again."
		}
		list = append(list, wrap(clean(message), "  ", width, text)...)
		if f.Command != "" {
			list = append(list, "  "+m.theme.dim("Run it by hand:"))
			list = append(list, wrap(f.Command, "  ", width, func(s string) string { return m.theme.fg(cyan, s) })...)
		}
		list = append(list, "")
	}
	// The tools stand side by side, so the result fits a small window.
	column := width / 2
	var blocks [][]string
	for _, t := range r.Tools {
		p, q := toolPaint(t.Tool)
		name := m.theme.gradient(t.Tool.Name(), p, q)
		var b []string
		switch {
		case t.Unavailable != "":
			b = append(b, m.theme.dim("– ")+name)
			b = append(b, wrap("unavailable. "+t.Unavailable, "  ", column-1, m.theme.dim)...)
		default:
			mark := m.theme.fg(mint, "✓ ")
			unfinished := slices.ContainsFunc(m.steps, func(s engine.Step) bool {
				return s.Tool == t.Tool && m.runs[s.ID].status != engine.Done
			})
			if unfinished {
				mark = m.theme.fg(coral, "✕ ")
			}
			b = append(b, mark+name)
			b = append(b, wrap(t.State, "  ", column-1, m.theme.dim)...)
		}
		for _, c := range t.Clients {
			state, mark := "not set up", m.theme.dim("–")
			if c.Removed {
				state = "not removed"
			}
			switch c.Status {
			case engine.Done:
				state, mark = "ready", m.theme.fg(mint, "✓")
				if c.Removed {
					state = "removed"
				}
			case engine.Failed:
				state, mark = "failed", m.theme.fg(coral, "✕")
			}
			b = append(b, "  "+mark+" "+pad(c.Client.Name(), 13)+m.theme.dim(state))
		}
		blocks = append(blocks, b)
	}
	for i := 0; ; i++ {
		row, more := "", false
		for n, b := range blocks {
			if i < len(b) {
				more = true
				row += strings.Repeat(" ", max(n*column-lipgloss.Width(row), 0)) + b[i]
			}
		}
		if !more {
			break
		}
		list = append(list, row)
	}
	if len(r.Notes) > 0 {
		list = append(list, "", m.theme.strong("Notes"))
		for _, n := range r.Notes {
			list = append(list, wrap(n, "  ", width, m.theme.dim)...)
		}
	}
	if kept := keptLines(r); len(kept) > 0 {
		list = append(list, "", m.theme.strong("Kept"))
		for _, k := range kept {
			list = append(list, wrap(m.short(k), "  ", width, m.theme.dim)...)
		}
	}
	var next []string
	if len(r.Restart) > 0 {
		next = append(next, wrap("Restart "+names(r.Restart)+".", "  ", width, text)...)
	}
	for _, t := range r.Tools {
		if t.Unavailable == "" && !t.Gone && !t.Updated {
			next = append(next, "  "+m.theme.dim("Update "+t.Tool.Name()+" with ")+m.theme.fg(cyan, t.Tool.Update()))
		}
	}
	if len(next) > 0 {
		list = append(append(list, "", m.theme.strong("Next")), next...)
	}
	return content{head: head, list: list, focus: -1}
}
