package schedules

import (
	"strings"

	"go.laravel.com/inertia"
	"go.laravel.com/web"

	"app/services"
)

func Index(r *web.Request) *web.Response {
	query := r.URL.Query()
	initialQuery := strings.TrimSpace(query.Get("q"))
	initialCategory := strings.TrimSpace(query.Get("category"))

	return inertia.Render("Schedules/Index", inertia.Props{
		"meta":            services.LoadDatasetMeta(r),
		"initialQuery":    initialQuery,
		"initialCategory": initialCategory,
	})
}
