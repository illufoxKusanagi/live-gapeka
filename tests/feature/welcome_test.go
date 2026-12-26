package feature_test

import (
	"testing"

	"app/tests"
)

func TestTheHomePageRendersRadar(t *testing.T) {
	client := tests.New(t)

	client.Get("/").
		AssertOK().
		AssertInertia("Radar/Index").
		AssertProp("name", "Live GAPEKA 2026")
}
