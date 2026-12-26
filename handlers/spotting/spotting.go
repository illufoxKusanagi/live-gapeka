package spotting

import (
	"log/slog"
	"strings"

	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/events"
	"app/models"
)

type storeRequest struct {
	TrainID      string  `json:"train_id"`
	KANumber     string  `json:"ka_number"`
	TrainName    string  `json:"train_name"`
	StationCode  string  `json:"station_code" transform:"uppercase"`
	StationName  string  `json:"station_name"`
	Locomotive   *string `json:"locomotive"`
	ConsistNotes *string `json:"consist_notes"`
	DelayMinutes int64   `json:"delay_minutes"`
	Status       string  `json:"status"`
	Notes        *string `json:"notes"`
	ReporterName string  `json:"reporter_name"`
}

func (f *storeRequest) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.TrainID, rule.Required, rule.Max(128)),
		rule.Field(&f.KANumber, rule.Required, rule.Max(32)),
		rule.Field(&f.TrainName, rule.Required, rule.Max(120)),
		rule.Field(&f.StationCode, rule.Required, rule.Max(32)),
		rule.Field(&f.StationName, rule.Required, rule.Max(120)),
		rule.Field(&f.Locomotive, rule.Max(64)),
		rule.Field(&f.ConsistNotes, rule.Max(200)),
		rule.Field(&f.DelayMinutes, rule.Min(-60), rule.Max(720)),
		rule.Field(&f.Status, rule.Required, rule.In("on_time", "delayed", "early", "passing", "dwelling", "cancelled")),
		rule.Field(&f.Notes, rule.Max(500)),
		rule.Field(&f.ReporterName, rule.Required, rule.Max(60)),
	)
}

func Index(r *web.Request) *web.Response {
	query := r.URL.Query()
	trainID := strings.TrimSpace(query.Get("train_id"))
	stationCode := strings.ToUpper(strings.TrimSpace(query.Get("station_code")))

	q := model.Query[models.SpottingReport]()
	if trainID != "" {
		q = q.WhereEq("train_id", trainID)
	}
	if stationCode != "" {
		q = q.WhereEq("station_code", stationCode)
	}

	reports, err := q.OrderByDesc("created_at").OrderByDesc("id").Limit(100).Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"reports": reports})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[storeRequest]()
	if err != nil {
		return web.Fail(err)
	}

	report := models.SpottingReport{
		TrainID:      form.TrainID,
		KANumber:     form.KANumber,
		TrainName:    form.TrainName,
		StationCode:  form.StationCode,
		StationName:  form.StationName,
		Locomotive:   form.Locomotive,
		ConsistNotes: form.ConsistNotes,
		DelayMinutes: form.DelayMinutes,
		Status:       form.Status,
		Notes:        form.Notes,
		ReporterName: form.ReporterName,
	}

	if err := model.Create(r, &report); err != nil {
		return web.Fail(err)
	}

	if err := event.Dispatch(r, events.SpottingReported{Report: report}); err != nil {
		slog.WarnContext(r, "failed to broadcast spotting.reported", "error", err, "report_id", report.ID)
	}

	return web.Created(map[string]any{"report": report})
}
