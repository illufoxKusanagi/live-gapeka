package livegps

import (
	"log/slog"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/event"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/events"
	"app/models"
)

type storeRequest struct {
	SessionToken string  `json:"session_token"`
	TrainID      string  `json:"train_id"`
	KANumber     string  `json:"ka_number"`
	TrainName    string  `json:"train_name"`
	ReporterName string  `json:"reporter_name"`
	Lat          float64 `json:"lat"`
	Lng          float64 `json:"lng"`
	SpeedKMH     float64 `json:"speed_kmh"`
	Heading      float64 `json:"heading"`
	AccuracyM    float64 `json:"accuracy_m"`
}

func (f *storeRequest) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.SessionToken, rule.Required, rule.Max(128)),
		rule.Field(&f.TrainID, rule.Required, rule.Max(128)),
		rule.Field(&f.KANumber, rule.Required, rule.Max(32)),
		rule.Field(&f.TrainName, rule.Required, rule.Max(120)),
		rule.Field(&f.ReporterName, rule.Required, rule.Max(60)),
		rule.Field(&f.Lat, rule.Required, rule.Min(-11.0), rule.Max(6.0)),
		rule.Field(&f.Lng, rule.Required, rule.Min(95.0), rule.Max(141.0)),
		rule.Field(&f.SpeedKMH, rule.Min(0.0), rule.Max(420.0)),
		rule.Field(&f.Heading, rule.Min(0.0), rule.Max(360.0)),
		rule.Field(&f.AccuracyM, rule.Min(0.0), rule.Max(5000.0)),
	)
}

func Index(r *web.Request) *web.Response {
	now := date.Now(r)
	trainID := strings.TrimSpace(r.URL.Query().Get("train_id"))

	q := model.Query[models.LiveGPSSession]().WhereGt("expires_at", now)
	if trainID != "" {
		q = q.WhereEq("train_id", trainID)
	}

	sessions, err := q.OrderByDesc("updated_at").Get(r)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]any{"sessions": sessions})
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[storeRequest]()
	if err != nil {
		return web.Fail(err)
	}

	expiresAt := date.Now(r).Add(5 * time.Minute)

	existing, err := model.Query[models.LiveGPSSession]().
		WhereEq("session_token", form.SessionToken).
		First(r)
	if err != nil && !db.IsNotFound(err) {
		return web.Fail(err)
	}

	var session models.LiveGPSSession
	if db.IsNotFound(err) {
		session = models.LiveGPSSession{
			SessionToken: form.SessionToken,
			TrainID:      form.TrainID,
			KANumber:     form.KANumber,
			TrainName:    form.TrainName,
			ReporterName: form.ReporterName,
			Lat:          form.Lat,
			Lng:          form.Lng,
			SpeedKMH:     form.SpeedKMH,
			Heading:      form.Heading,
			AccuracyM:    form.AccuracyM,
			ExpiresAt:    expiresAt,
		}
		if err := model.Create(r, &session); err != nil {
			return web.Fail(err)
		}
	} else {
		session = existing
		if err := model.Update(r, &session, db.Values{
			"train_id":      form.TrainID,
			"ka_number":     form.KANumber,
			"train_name":    form.TrainName,
			"reporter_name": form.ReporterName,
			"lat":           form.Lat,
			"lng":           form.Lng,
			"speed_kmh":     form.SpeedKMH,
			"heading":       form.Heading,
			"accuracy_m":    form.AccuracyM,
			"expires_at":    expiresAt,
		}); err != nil {
			return web.Fail(err)
		}
	}

	if err := event.Dispatch(r, events.GPSUpdated{Session: session}); err != nil {
		slog.WarnContext(r, "failed to broadcast gps.updated", "error", err, "session_token", session.SessionToken)
	}

	return web.JSON(map[string]any{"session": session})
}

func Destroy(r *web.Request) *web.Response {
	token := strings.TrimSpace(r.PathValue("token"))

	session, err := model.Query[models.LiveGPSSession]().
		WhereEq("session_token", token).
		First(r)
	if err != nil && !db.IsNotFound(err) {
		return web.Fail(err)
	}

	trainID := ""
	if err == nil {
		trainID = session.TrainID
		if delErr := model.Delete(r, &session); delErr != nil && !db.IsNotFound(delErr) {
			return web.Fail(delErr)
		}
		if dispErr := event.Dispatch(r, events.GPSStopped{
			SessionToken: token,
			TrainID:      trainID,
		}); dispErr != nil {
			slog.WarnContext(r, "failed to broadcast gps.stopped", "error", dispErr, "session_token", token)
		}
	}

	return web.JSON(map[string]any{
		"deleted":       true,
		"session_token": token,
	})
}
