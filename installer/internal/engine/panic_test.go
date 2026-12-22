package engine

import (
	"context"
	"testing"
)

func TestPanicFailsTheStep(t *testing.T) {
	var last Event
	Run(context.Background(), []Step{{ID: "a", run: func(context.Context, func(string)) (string, error) {
		panic("boom")
	}}}, func(e Event) { last = e })
	if last.State != Failed || last.Line != "internal error: boom" {
		t.Errorf("got %+v", last)
	}
}
