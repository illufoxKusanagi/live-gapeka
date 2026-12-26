package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createLiveGPSSessionsTable(ctx context.Context) error {
	return schema.Create(ctx, "live_gps_sessions", func(table *schema.Blueprint) {
		table.ID()
		table.String("session_token").Unique()
		table.String("train_id").Index()
		table.String("ka_number")
		table.String("train_name")
		table.String("reporter_name")
		table.Double("lat")
		table.Double("lng")
		table.Double("speed_kmh").Default(0)
		table.Double("heading").Default(0)
		table.Double("accuracy_m").Default(0)
		table.Timestamp("expires_at").Index()
		table.Timestamps()
	})
}
