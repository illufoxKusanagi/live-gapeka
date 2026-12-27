package bootstrap

import (
	"crypto/rand"
	"encoding/base64"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/config"
	"go.laravel.com/db"
	"go.laravel.com/db/sqlite"
	"go.laravel.com/inertia"
	"go.laravel.com/middleware"
	"go.laravel.com/web"

	"app/commands"
	"app/database/migrations"
	"app/database/schema"
	"app/database/seeders"
	"app/jobs"
	"app/listeners"
	"app/resources"
	"app/routes"
	"app/services"
)

func Options() laravel.Options {
	return laravel.Options{
		Configure: configure,
		Routes: laravel.Routes{
			Web:      routes.Web,
			API:      routes.API,
			Channels: routes.Channels,
			Health:   "/up",
		},
		Middleware: func(m *laravel.Middleware, cfg *config.Config) {
			m.Proxies = []string{"*"}

			m.Replace(middleware.TrustHosts{
				Hosts: []string{"*.run.app", "*.cloud.run", "localhost", "127.0.0.1"},
			})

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

func configure(cfg *config.Config, env *config.Env) {
	if env.String("APP_NAME") == "" {
		cfg.App.Name = "Live GAPEKA 2026"
	}

	if env.String("K_SERVICE") != "" {
		cfg.Server.Host = "0.0.0.0"
		if port := env.Int("PORT"); port > 0 {
			cfg.Server.Port = port
		} else {
			cfg.Server.Port = 8080
		}
		cfg.Session.Driver = "cookie"
		cfg.Cache.Store = "memory"
		cfg.Queue.Default = "sync"
	} else if _, ok := env.Lookup("SERVER_PORT"); !ok {
		if port := env.Int("PORT"); port > 0 {
			cfg.Server.Port = port
		}
	}

	if cfg.App.Key == "" {
		key := make([]byte, 32)
		if _, err := rand.Read(key); err == nil {
			cfg.App.Key = "base64:" + base64.StdEncoding.EncodeToString(key)
		}
	}

	if cfg.App.Env != config.Testing && strings.TrimSpace(cfg.Mail.Resend.Key) != "" && (cfg.Mail.Mailer == "" || cfg.Mail.Mailer == "log") {
		cfg.Mail.Mailer = "resend"
	}
	if cfg.Mail.Mailer == "resend" && (cfg.Mail.FromAddress == "" || cfg.Mail.FromAddress == "hello@example.com") {
		cfg.Mail.FromAddress = "onboarding@resend.dev"
	}
	if cfg.Mail.FromName == "" {
		cfg.Mail.FromName = cfg.App.Name
	}
}

func share(r *web.Request) (inertia.Props, error) {
	return inertia.Props{
		"name":   config.From(r).App.Name,
		"status": r.Session().Get("status"),
	}, nil
}
