package routes

import (
	"net/http"

	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/radar"
	"app/handlers/schedules"
	"app/handlers/stations"
)

func Web(route *routing.Router, cfg *config.Config) {
	route.Get("/", radar.Index).Name("radar.index")
	route.Get("/schedules", schedules.Index).Name("schedules.index")
	route.Get("/stations/{code}", stations.Show).Name("stations.show")

	route.Fallback(func(*web.Request) *web.Response {
		return web.Abort(http.StatusNotFound)
	})
}
