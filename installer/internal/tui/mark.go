package tui

import (
	"image/color"
	"math"
	"strings"

	"charm.land/lipgloss/v2"
)

// The mark of public/favicon.svg: two slanted bars and a crossbar, in a box of
// 32 by 28 units. A half block is a square pixel, so it keeps its proportions.
const (
	markRatio = 32.0 / 28.0
	lean      = 7.5 / 28 // how far the bars move right for each unit up
)

type part uint8

const (
	empty part = iota
	left       // left bar and crossbar
	right      // right bar
)

// markAt is the part of the mark at a point, with x and y from 0 to 1.
func markAt(x, y float64) part {
	X, Y := 2+x*32, 4+y*28
	u := X + (Y-4)*lean // the point with the lean taken out
	switch {
	case Y >= 15 && Y <= 21 && u >= 13.95 && u <= 28.45:
		return left
	case u >= 9.5 && u <= 16:
		return left
	case u >= 27.5 && u <= 34:
		return right
	}
	return empty
}

// canvas is a grid of square pixels, two to a terminal cell from top to bottom.
type canvas struct {
	w, h int
	px   []color.Color
	// thin holds cells drawn as a fine line, seen where no pixel covers them.
	thin []color.Color
}

func newCanvas(w, rows int) *canvas {
	return &canvas{w: w, h: rows * 2, px: make([]color.Color, w*rows*2), thin: make([]color.Color, w*rows)}
}

func (c *canvas) set(x, y int, col color.Color) {
	if x >= 0 && y >= 0 && x < c.w && y < c.h {
		c.px[y*c.w+x] = col
	}
}

// resting is the mark at the size it rests in the header, set by hand so that
// its edges stay clean: l is the left bar with the crossbar, r the right one.
var resting = []string{
	"...lll..rrr",
	"..lll..rrr.",
	"..lll..rrr.",
	".llllllrr..",
	".llllllrr..",
	".lll..rrr..",
	"lll..rrr...",
	"lll..rrr...",
}

// drawMark paints the mark in the rectangle x, y, width w, in pixels.
func (cv *canvas) drawMark(x, y, w float64, colors func(p part, px, py float64) color.Color) {
	h := w / markRatio
	if w < smallMark+0.5 {
		for py, row := range resting {
			for px, c := range row {
				if c == '.' {
					continue
				}
				p := left
				if c == 'r' {
					p = right
				}
				cv.set(int(math.Round(x))+px, int(math.Round(y))+py, colors(p, float64(px)/smallMark, float64(py)/float64(len(resting))))
			}
		}
		return
	}
	for py := int(y) - 1; py <= int(y+h)+1; py++ {
		for px := int(x) - 1; px <= int(x+w)+1; px++ {
			var n [3]int
			for i := range 3 {
				for j := range 3 {
					n[markAt((float64(px)+(float64(i)+0.5)/3-x)/w, (float64(py)+(float64(j)+0.5)/3-y)/h)]++
				}
			}
			if n[left]+n[right] < 5 {
				continue
			}
			p := left
			if n[right] > n[left] {
				p = right
			}
			cv.set(px, py, colors(p, (float64(px)-x)/w, (float64(py)-y)/h))
		}
	}
}

// lines renders the canvas with half blocks, one string per terminal row. Cells
// with nothing in them are spaces, so the terminal keeps its own background.
func (c *canvas) lines(noColor bool) []string {
	out := make([]string, c.h/2)
	for row := range out {
		var b, run strings.Builder
		var fg, bg color.Color
		flush := func() {
			if run.Len() == 0 {
				return
			}
			s := lipgloss.NewStyle()
			if fg != nil {
				s = s.Foreground(fg)
			}
			if bg != nil {
				s = s.Background(bg)
			}
			b.WriteString(s.Render(run.String()))
			run.Reset()
		}
		for x := range c.w {
			top, bottom := c.px[row*2*c.w+x], c.px[(row*2+1)*c.w+x]
			glyph, f, g := " ", color.Color(nil), color.Color(nil)
			switch {
			case top == nil && bottom == nil && c.thin[row*c.w+x] != nil:
				glyph, f = "─", c.thin[row*c.w+x]
			case top != nil && bottom != nil:
				if top == bottom || noColor {
					glyph, f = "█", top
				} else {
					glyph, f, g = "▀", top, bottom
				}
			case top != nil:
				glyph, f = "▀", top
			case bottom != nil:
				glyph, f = "▄", bottom
			}
			if f != fg || g != bg {
				flush()
				fg, bg = f, g
			}
			run.WriteString(glyph)
		}
		flush()
		out[row] = b.String()
	}
	return out
}

func (t theme) markColors(glint float64) func(part, float64, float64) color.Color {
	return func(p part, x, y float64) color.Color {
		base := mint
		if p == right {
			base = violet
		}
		// The glint is a slanted band of light that crosses the mark once.
		if glint >= 0 {
			d := math.Abs(x + y*0.3 - (glint*1.9 - 0.3))
			if d < 0.2 {
				return t.mix(base, bright, 1-d/0.2)
			}
		}
		return t.color(base)
	}
}

func clamp01(x float64) float64 { return min(max(x, 0), 1) }

// easeOut arrives fast and settles; easeInOut starts and ends at rest.
func easeOut(x float64) float64 { x = 1 - clamp01(x); return 1 - x*x*x }

func easeInOut(x float64) float64 {
	x = clamp01(x)
	if x < 0.5 {
		return 4 * x * x * x
	}
	x = -2*x + 2
	return 1 - x*x*x/2
}

// noise is a fixed value from 0 to 1 for each i, so the opening is the same on
// every run and needs no state.
func noise(i int) float64 {
	v := math.Sin(float64(i)*12.9898+4.1) * 43758.5453
	return v - math.Floor(v)
}

// segment is a horizontal run of pixels.
type segment struct{ x0, x1, y float64 }

// markSegments cuts the mark, drawn in the given rectangle, into its pixel rows.
func markSegments(x, y, w float64) (segs []segment, parts []part) {
	h := w / markRatio
	for py := int(y); py <= int(y+h); py++ {
		start, cur := 0, empty
		for px := int(x) - 1; px <= int(x+w)+2; px++ {
			p := markAt((float64(px)+0.5-x)/w, (float64(py)+0.5-y)/h)
			if p == cur {
				continue
			}
			if cur != empty {
				segs = append(segs, segment{float64(start), float64(px), float64(py)})
				parts = append(parts, cur)
			}
			start, cur = px, p
		}
	}
	return segs, parts
}
