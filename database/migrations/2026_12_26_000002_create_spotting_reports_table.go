package migrations

import (
	"context"

	"go.laravel.com/schema"
)

func createSpottingReportsTable(ctx context.Context) error {
	return schema.Create(ctx, "spotting_reports", func(table *schema.Blueprint) {
		table.ID()
		table.String("train_id").Index()
		table.String("ka_number")
		table.String("train_name")
		table.String("station_code").Index()
		table.String("station_name")
		table.String("locomotive").Nullable()
		table.String("consist_notes").Nullable()
		table.Integer("delay_minutes").Default(0)
		table.String("status").Default("on_time")
		table.Text("notes").Nullable()
		table.String("reporter_name")
		table.Timestamps()
	})
}
