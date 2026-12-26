package stations

import (
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/services"
)

func Show(r *web.Request) *web.Response {
	code := strings.ToUpper(strings.TrimSpace(r.PathValue("code")))

	return inertia.Render("Stations/Show", inertia.Props{
		"stationCode": code,
		"meta":        services.LoadDatasetMeta(r),
	})
}
