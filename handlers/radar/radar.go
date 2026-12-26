package radar

import (
	"strings"

	"go.laravel.com/date"
	"go.laravel.com/inertia"
	"go.laravel.com/model"
	"go.laravel.com/web"

	"app/models"
	"app/services"
)

func Index(r *web.Request) *web.Response {
	now := date.Now(r)

	sessions, err := model.Query[models.LiveGPSSession]().
		WhereGt("expires_at", now).
		OrderByDesc("updated_at").
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	reports, err := model.Query[models.SpottingReport]().
		OrderByDesc("created_at").
		OrderByDesc("id").
		Limit(30).
		Get(r)
	if err != nil {
		return web.Fail(err)
	}

	query := r.URL.Query()
	focusTrain := strings.TrimSpace(query.Get("train"))
	focusStation := strings.ToUpper(strings.TrimSpace(query.Get("station")))

	return inertia.Render("Radar/Index", inertia.Props{
		"meta":                   services.LoadDatasetMeta(r),
		"initialLiveGps":         sessions,
		"initialSpottingReports": reports,
		"focusTrainId":           focusTrain,
		"focusStationCode":       focusStation,
	})
}
