package tui

import (
	"image/color"
	"math"
	"strings"

	"charm.land/lipgloss/v2"
)

// paint is one brand color: its 16 color fallback, its 256 color fallback and
// the true color, for dark and for light terminals.
type paint struct {
	dark, light shade
}

type shade struct {
	ansi, x256 int
	rgb        rgb
}

type rgb struct{ r, g, b uint8 }

func (c rgb) RGBA() (r, g, b, a uint32) {
	return color.RGBA{c.r, c.g, c.b, 255}.RGBA()
}

var (
	mint   = paint{shade{10, 43, rgb{0x1e, 0xe5, 0xa8}}, shade{2, 29, rgb{0x00, 0x87, 0x61}}}
	cyan   = paint{shade{14, 75, rgb{0x6c, 0xc4, 0xff}}, shade{6, 25, rgb{0x0b, 0x6c, 0xb0}}}
	lilac  = paint{shade{13, 183, rgb{0xc4, 0xa7, 0xff}}, shade{5, 97, rgb{0x7a, 0x52, 0xcc}}}
	violet = paint{shade{5, 99, rgb{0x90, 0x74, 0xff}}, shade{5, 56, rgb{0x56, 0x34, 0xd6}}}
	bright = paint{shade{15, 255, rgb{0xee, 0xf0, 0xf6}}, shade{0, 234, rgb{0x17, 0x19, 0x20}}}
	muted  = paint{shade{8, 244, rgb{0x80, 0x85, 0x94}}, shade{8, 242, rgb{0x66, 0x6b, 0x78}}}
	faint  = paint{shade{8, 240, rgb{0x55, 0x5b, 0x6b}}, shade{7, 250, rgb{0xb9, 0xbd, 0xc6}}}
	coral  = paint{shade{9, 210, rgb{0xff, 0x7d, 0x90}}, shade{1, 160, rgb{0xc0, 0x23, 0x3c}}}
	amber  = paint{shade{11, 222, rgb{0xf5, 0xc8, 0x6b}}, shade{3, 130, rgb{0x94, 0x5f, 0x00}}}
)

// depth is how much color the terminal shows.
type depth int

const (
	noColor depth = iota
	ansi16
	ansi256
	trueColor
)

// depthOf reads the name Bubble Tea gives a color profile.
func depthOf(profile string) depth {
	switch profile {
	case "TrueColor":
		return trueColor
	case "ANSI256":
		return ansi256
	case "ANSI":
		return ansi16
	}
	return noColor
}

type theme struct {
	depth depth
	dark  bool
}

func (t theme) shade(p paint) shade {
	if t.dark {
		return p.dark
	}
	return p.light
}

// plain reports that no color reaches the terminal, as with NO_COLOR.
func (t theme) plain() bool { return t.depth == noColor }

func (t theme) color(p paint) color.Color {
	s := t.shade(p)
	switch {
	case t.plain():
		return lipgloss.NoColor{}
	case t.depth == ansi16:
		return lipgloss.ANSIColor(s.ansi)
	case t.depth == ansi256:
		return lipgloss.ANSIColor(s.x256)
	}
	return s.rgb
}

// mix blends from a to b. Without true color it switches at the middle.
func (t theme) mix(a, b paint, k float64) color.Color {
	k = min(max(k, 0), 1)
	if t.depth != trueColor {
		if k < 0.5 {
			return t.color(a)
		}
		return t.color(b)
	}
	x, y := t.shade(a).rgb, t.shade(b).rgb
	l := func(p, q uint8) uint8 { return uint8(math.Round(float64(p) + (float64(q)-float64(p))*k)) }
	return rgb{l(x.r, y.r), l(x.g, y.g), l(x.b, y.b)}
}

type look struct {
	fg                       color.Color
	bold, underline, reverse bool
}

// wraps keeps the sequences around each look: building a Lip Gloss style for
// every piece of every frame is most of the work of the progress screen. Only
// the program's loop draws, so it needs no lock.
var wraps = map[look][2]string{}

// render draws s, which has no line breaks, with a look.
func (l look) render(s string) string {
	w, ok := wraps[l]
	if !ok {
		style := lipgloss.NewStyle().Foreground(l.fg).Bold(l.bold).Underline(l.underline).Reverse(l.reverse)
		w[0], w[1], _ = strings.Cut(style.Render("x"), "x")
		wraps[l] = w
	}
	return w[0] + s + w[1]
}

func (t theme) fg(p paint, s string) string { return look{fg: t.color(p)}.render(s) }

func (t theme) dim(s string) string { return t.fg(muted, s) }

func (t theme) strong(s string) string { return look{fg: t.color(bright), bold: true}.render(s) }

// fit cuts s to at most width columns.
func fit(s string, width int) string {
	if lipgloss.Width(s) <= width {
		return s
	}
	return lipgloss.NewStyle().MaxWidth(width).Render(s)
}

// gradient colors each rune of s from a to b.
func (t theme) gradient(s string, a, b paint) string {
	r := []rune(s)
	var out strings.Builder
	for i, c := range r {
		k := 0.0
		if len(r) > 1 {
			k = float64(i) / float64(len(r)-1)
		}
		out.WriteString(look{fg: t.mix(a, b, k), bold: true}.render(string(c)))
	}
	return out.String()
}
