package bootstrap

import (
	"net/url"
	"strconv"

	laravel "go.laravel.com"
	"go.laravel.com/auth"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/database/seeders"
	"app/jobs"
	"app/listeners"
	"app/models"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Web.Append(auth.Session[models.User]{})

			m.Web.Append(inertia.Middleware{
				Share:     share,
				ErrorPage: "Error",
			})
		},
		Views: resources.Views,

		Drivers:    []db.Driver{sqlite.Driver},
		Migrations: migrations.All,
		Schema:     schema.Dumps,
		Seeders:    seeders.All,

		Commands:  commands.All,
		Schedule:  commands.Schedule,
		Listeners: listeners.All,
		Jobs:      jobs.All,

		Services: laravel.BuildServices(services.New),
	}
}

func share(r *web.Request) (inertia.Props, error) {
	cfg := config.From(r)
	reverbCfg := cfg.Broadcasting.Connections["reverb"]

	reverbHost := "localhost"
	reverbPort := 8080
	reverbScheme := "http"
	if parsed, err := url.Parse(reverbCfg.URL); err == nil {
		if parsed.Scheme != "" {
			reverbScheme = parsed.Scheme
		}
		if h := parsed.Hostname(); h != "" {
			reverbHost = h
		}
		if p, err := strconv.Atoi(parsed.Port()); err == nil && p > 0 {
			reverbPort = p
		}
	}

	return inertia.Props{
		"name":   cfg.App.Name,
		"status": r.Session().Get("status"),
		"reverb": map[string]any{
			"enabled": reverbCfg.Key != "",
			"key":     reverbCfg.Key,
			"host":    reverbHost,
			"port":    reverbPort,
			"scheme":  reverbScheme,
		},
	}, nil
}
