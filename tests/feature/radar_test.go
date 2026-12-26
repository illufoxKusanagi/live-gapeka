package feature_test

import (
	"testing"

	laravel "go.laravel.com"

	"app/tests"
)

func TestPagesRenderInertiaComponentsAndSharedProps(t *testing.T) {
	client := tests.New(t)

	client.Get("/").
		AssertOK().
		AssertInertia("Radar/Index").
		AssertProp("name", "Live GAPEKA 2026").
		AssertProp("meta.edition", "GAPEKA 2026")

	client.Get("/?train=ka-6&station=gmr").
		AssertOK().
		AssertInertia("Radar/Index").
		AssertProp("name", "Live GAPEKA 2026").
		AssertProp("focusTrainId", "ka-6").
		AssertProp("focusStationCode", "GMR").
		AssertProp("meta.edition", "GAPEKA 2026")

	client.Get("/schedules?q=Argo&category=intercity").
		AssertOK().
		AssertInertia("Schedules/Index").
		AssertProp("name", "Live GAPEKA 2026").
		AssertProp("initialQuery", "Argo").
		AssertProp("initialCategory", "intercity").
		AssertProp("meta.edition", "GAPEKA 2026")

	client.Get("/stations/gmr").
		AssertOK().
		AssertInertia("Stations/Show").
		AssertProp("name", "Live GAPEKA 2026").
		AssertProp("stationCode", "GMR").
		AssertProp("meta.edition", "GAPEKA 2026")

	client.Get("/up").
		AssertOK()

	client.GetJSON("/api/version").
		AssertOK().
		AssertJSON(map[string]string{"laravel": laravel.Version})
}
