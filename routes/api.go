package routes

import (
	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/routing"
	"go.laravel.com/web"

	"app/handlers/livegps"
	"app/handlers/spotting"
)

func API(route *routing.Router, cfg *config.Config) {
	route.Get("/version", version)

	route.Get("/live-gps", livegps.Index)
	route.Post("/live-gps", livegps.Store)
	route.Delete("/live-gps/{token}", livegps.Destroy)

	route.Get("/spotting", spotting.Index)
	route.Post("/spotting", spotting.Store)
}

func version(*web.Request) *web.Response {
	return web.JSON(map[string]string{"laravel": laravel.Version})
}
