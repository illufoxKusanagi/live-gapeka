package stations

import (
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
)

func Show(r *web.Request) *web.Response {
	code := strings.ToUpper(strings.TrimSpace(r.PathValue("code")))

	reports, err := model.Query[models.SpottingReport]().
		WhereEq("station_code", code).
		OrderByDesc("created_at").
		OrderByDesc("id").
		Limit(50).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return inertia.Render("Stations/Show", inertia.Props{
		"stationCode":            code,
		"meta":                   services.LoadDatasetMeta(r),
		"stationSpottingReports": reports,
	})
}
