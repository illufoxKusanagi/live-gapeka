package radar

import (
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	query := r.URL.Query()
	focusTrain := strings.TrimSpace(query.Get("train"))
	focusStation := strings.ToUpper(strings.TrimSpace(query.Get("station")))

	return inertia.Render("Radar/Index", inertia.Props{
		"meta":             services.LoadDatasetMeta(r),
		"focusTrainId":     focusTrain,
		"focusStationCode": focusStation,
	})
}
