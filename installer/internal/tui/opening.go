package tui

import (
	"image/color"
	"strings"
	"time"

	"charm.land/lipgloss/v2"
)

// The opening: scattered lines of output gather into the mark's rows, then the
// mark travels to the header while the first screen appears under it.
const (
	gatherFor  = 600 * time.Millisecond
	travelFrom = 680 * time.Millisecond
)

func (m *Model) opening() string {
	l := m.layout()
	t := m.now.Sub(m.intro)
	c := newCanvas(m.width, m.height)

	// The mark large in the middle, and at rest in the header. Pixels.
	bigW := min(float64(m.width)*0.5, float64(m.height*2)*0.62*markRatio, 36)
	bigX, bigY := (float64(m.width)-bigW)/2, (float64(m.height*2)-bigW/markRatio)/2
	smallX, smallY := float64(l.left), float64(l.markTop()*2)

	if t < travelFrom {
		m.gather(c, t, bigX, bigY, bigW)
		return strings.Join(c.lines(m.theme.plain()), "\n")
	}

	k := easeInOut(float64(t-travelFrom) / float64(introFor-travelFrom))
	w := bigW + (smallMark-bigW)*k
	c.drawMark(bigX+(smallX-bigX)*k, bigY+(smallY-bigY)*k, w, m.theme.markColors(-1))
	mark := c.lines(m.theme.plain())
	under := int(bigY+(smallY-bigY)*k+w/markRatio)/2 + 1 // first row under the mark
	frame := m.frame()
	// Rows appear from the top down as the mark leaves them.
	reach := int(easeOut((k-0.35)/0.6) * float64(m.height))
	for row, s := range mark {
		text := frame[row]
		if row >= reach {
			text = ""
		}
		used := lipgloss.Width(strings.TrimRight(stripSpaces(c, row), " "))
		switch {
		case used == 0:
			if row >= under || row < l.markTop()+headerRows && k > 0.85 {
				mark[row] = text
			} else {
				mark[row] = ""
			}
		case k > 0.85 && used <= indent(text):
			// The mark has arrived beside the name: show both.
			mark[row] = lipgloss.NewStyle().MaxWidth(used).Render(s) + text[used:]
		}
	}
	return strings.Join(mark, "\n")
}

// stripSpaces is the row of the canvas as plain cells, to find where it ends.
func stripSpaces(c *canvas, row int) string {
	b := []byte(strings.Repeat(" ", c.w))
	for x := range c.w {
		if c.px[row*2*c.w+x] != nil || c.px[(row*2+1)*c.w+x] != nil {
			b[x] = '#'
		}
	}
	return string(b)
}

func indent(s string) int { return len(s) - len(strings.TrimLeft(s, " ")) }

func (m *Model) gather(c *canvas, t time.Duration, x, y, w float64) {
	target := newCanvas(c.w, c.h/2)
	target.drawMark(x, y, w, m.theme.markColors(-1))
	dim := m.theme.color(faint)

	// words draws part of a line of output: fine strokes with gaps between.
	words := func(x0, x1, y float64, seed int, col color.Color) {
		row, from := int(y+0.5)/2, int(x0+0.5)
		for px := from; px < int(x1+0.5); px++ {
			if px >= 0 && px < c.w && row >= 0 && row < c.h/2 && noise(seed*31+(px-from)) > 0.16 {
				c.thin[row*c.w+px] = col
			}
		}
	}

	// Stray lines that drift inward and go out.
	for i := range 22 {
		life := float64(t) / float64(gatherFor) / (0.45 + noise(i+900)*0.5)
		if life >= 1 {
			continue
		}
		sx, sy := noise(i)*float64(c.w), noise(i+100)*float64(c.h)
		pull := easeInOut(life) * 0.55
		sx += (float64(c.w)/2 - sx) * pull
		sy += (float64(c.h)/2 - sy) * pull
		size := (4 + noise(i+200)*18) * (1 - life)
		words(sx-size/2, sx+size/2, sy, i, dim)
	}

	// One line for each row of each stroke of the mark: fine while far away,
	// solid once it is nearly in place.
	n := 0
	for py := range target.h {
		for px := 0; px < target.w; {
			col := target.px[py*target.w+px]
			if col == nil {
				px++
				continue
			}
			end := px
			for end < target.w && target.px[py*target.w+end] == col {
				end++
			}
			n++
			delay := time.Duration(noise(n+300) * float64(160*time.Millisecond))
			k := easeInOut(float64(t-delay) / float64(gatherFor-160*time.Millisecond))
			size := 5 + noise(n+400)*18
			sx := noise(n+500) * (float64(c.w) - size)
			sy := noise(n+600) * float64(c.h-1)
			x0 := sx + (float64(px)-sx)*k
			x1 := sx + size + (float64(end)-sx-size)*k
			yy := sy + (float64(py)-sy)*k
			paint := m.blend(dim, col, (k-0.3)/0.5)
			if k < 0.72 {
				words(x0, x1, yy, n, paint)
			} else {
				for p := int(x0 + 0.5); p < int(x1+0.5); p++ {
					c.set(p, int(yy+0.5), paint)
				}
			}
			px = end
		}
	}
}

// blend mixes two colors of the canvas; without true color it switches.
func (m *Model) blend(a, b color.Color, k float64) color.Color {
	k = clamp01(k)
	x, ok := a.(rgb)
	y, ok2 := b.(rgb)
	if !ok || !ok2 || m.theme.depth != trueColor {
		if k < 0.5 {
			return a
		}
		return b
	}
	l := func(p, q uint8) uint8 { return uint8(float64(p) + (float64(q)-float64(p))*k) }
	return rgb{l(x.r, y.r), l(x.g, y.g), l(x.b, y.b)}
}
