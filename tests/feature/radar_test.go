package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/broadcast"
	"go.laravel.com/broadcasttest"
	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/events"
	"app/tests"
)

func TestPagesRenderInertiaComponentsAndSharedProps(t *testing.T) {
	client := tests.New(t)

	// Full HTML visit on / checks Inertia root page + shared Reverb config
	client.Get("/").
		AssertOK().
		AssertProp("name", "Live GAPEKA 2026").
		AssertProp("reverb.enabled", true).
		AssertProp("reverb.key", "live-gapeka-key").
		AssertProp("reverb.host", "localhost").
		AssertProp("reverb.port", 8080).
		AssertProp("reverb.scheme", "http").
		AssertProp("meta.edition", "GAPEKA 2026")

	// Full HTML visit verifies exact Inertia component names and query focus props
	client.Get("/?train=ka-6&station=gmr").
		AssertOK().
		AssertInertia("Radar/Index").
		AssertProp("focusTrainId", "ka-6").
		AssertProp("focusStationCode", "GMR").
		AssertPropCount("initialLiveGps", 0).
		AssertPropCount("initialSpottingReports", 0)

	client.Get("/schedules?q=Argo&category=intercity").
		AssertOK().
		AssertInertia("Schedules/Index").
		AssertProp("initialQuery", "Argo").
		AssertProp("initialCategory", "intercity").
		AssertProp("meta.edition", "GAPEKA 2026")

	client.Get("/stations/gmr").
		AssertOK().
		AssertInertia("Stations/Show").
		AssertProp("stationCode", "GMR").
		AssertPropCount("stationSpottingReports", 0)
}

func TestLiveGPSValidationUpsertExpiryAndDelete(t *testing.T) {
	client := tests.New(t)
	broadcasts := broadcasttest.New(client)

	// Out-of-Indonesia coordinates must fail validation with 422
	client.PostJSON("/api/live-gps", map[string]any{
		"session_token": "tok-invalid",
		"train_id":      "ka-6",
		"ka_number":     "6",
		"train_name":    "Argo Bromo Anggrek",
		"reporter_name": "Railfan",
		"lat":           -25.0,
		"lng":           50.0,
		"speed_kmh":     100,
		"heading":       90,
		"accuracy_m":    10,
	}).AssertUnprocessable().AssertInvalid("lat", "lng")

	broadcasts.AssertNothingBroadcasted()

	// Create session tok-1
	client.PostJSON("/api/live-gps", map[string]any{
		"session_token": "tok-1",
		"train_id":      "ka-6",
		"ka_number":     "6",
		"train_name":    "Argo Bromo Anggrek",
		"reporter_name": "Budi",
		"lat":           -6.1766,
		"lng":           106.8306,
		"speed_kmh":     85.5,
		"heading":       92,
		"accuracy_m":    12,
	}).AssertOK().AssertJSONMatches(func(j *webtest.JSON) {
		j.Scope("session", func(s *webtest.JSON) {
			s.Equals("session_token", "tok-1").
				Equals("train_id", "ka-6").
				Equals("speed_kmh", 85.5).
				Etc()
		})
	})

	broadcasts.AssertBroadcasted(func(ev events.GPSUpdated, b broadcasttest.Broadcast) bool {
		return len(b.Channels) == 1 &&
			b.Channels[0] == broadcast.Public("radar.gps") &&
			ev.Session.SessionToken == "tok-1"
	})

	// Upsert same session_token should update existing row rather than inserting a duplicate
	client.PostJSON("/api/live-gps", map[string]any{
		"session_token": "tok-1",
		"train_id":      "ka-6",
		"ka_number":     "6",
		"train_name":    "Argo Bromo Anggrek",
		"reporter_name": "Budi",
		"lat":           -6.2100,
		"lng":           107.1200,
		"speed_kmh":     112.0,
		"heading":       95,
		"accuracy_m":    8,
	}).AssertOK().AssertJSONMatches(func(j *webtest.JSON) {
		j.Scope("session", func(s *webtest.JSON) {
			s.Equals("session_token", "tok-1").
				Equals("speed_kmh", 112).
				Etc()
		})
	})

	client.AssertDatabaseCount("live_gps_sessions", 1)

	// Advance 3 minutes and create tok-2, then advance 3 more minutes so tok-1 expires (5m TTL)
	client.Travel(3 * time.Minute)
	client.PostJSON("/api/live-gps", map[string]any{
		"session_token": "tok-2",
		"train_id":      "ka-44",
		"ka_number":     "44",
		"train_name":    "Taksaka",
		"reporter_name": "Sari",
		"lat":           -7.7892,
		"lng":           110.3635,
		"speed_kmh":     98.0,
		"heading":       180,
		"accuracy_m":    15,
	}).AssertOK()

	client.Travel(3 * time.Minute)

	// GET /api/live-gps must exclude expired tok-1 and return active tok-2
	client.GetJSON("/api/live-gps").AssertOK().AssertJSONMatches(func(j *webtest.JSON) {
		j.Count("sessions", 1).
			First("sessions", func(s *webtest.JSON) {
				s.Equals("session_token", "tok-2").
					Equals("train_id", "ka-44").
					Etc()
			})
	})

	// Delete tok-2 and assert GPSStopped broadcast
	client.DeleteJSON("/api/live-gps/tok-2").
		AssertOK().
		AssertJSON(map[string]any{
			"deleted":       true,
			"session_token": "tok-2",
		})

	client.AssertDatabaseMissing("live_gps_sessions", db.Values{"session_token": "tok-2"})

	broadcasts.AssertBroadcasted(func(ev events.GPSStopped, b broadcasttest.Broadcast) bool {
		return len(b.Channels) == 1 &&
			b.Channels[0] == broadcast.Public("radar.gps") &&
			ev.SessionToken == "tok-2" &&
			ev.TrainID == "ka-44"
	})
}

func TestSpottingReportCreationBroadcastAndFiltering(t *testing.T) {
	client := tests.New(t)
	broadcasts := broadcasttest.New(client)

	// Invalid status fails validation
	client.PostJSON("/api/spotting", map[string]any{
		"train_id":      "ka-6",
		"ka_number":     "6",
		"train_name":    "Argo Bromo Anggrek",
		"station_code":  "gmr",
		"station_name":  "Gambir",
		"delay_minutes": 0,
		"status":        "unknown_status",
		"reporter_name": "Andi",
	}).AssertUnprocessable().AssertInvalid("status")

	// Create spotting report at GMR (lowercase station_code gets uppercased)
	client.PostJSON("/api/spotting", map[string]any{
		"train_id":      "ka-6",
		"ka_number":     "6",
		"train_name":    "Argo Bromo Anggrek",
		"station_code":  "gmr",
		"station_name":  "Gambir",
		"locomotive":    "CC 206 13 55",
		"consist_notes": "8 Eksekutif + 1 Makan",
		"delay_minutes": 2,
		"status":        "delayed",
		"notes":         "Berangkat jalur 2",
		"reporter_name": "Andi",
	}).AssertCreated().AssertJSONMatches(func(j *webtest.JSON) {
		j.Scope("report", func(r *webtest.JSON) {
			r.Equals("station_code", "GMR").
				Equals("locomotive", "CC 206 13 55").
				Equals("delay_minutes", 2).
				Equals("status", "delayed").
				Etc()
		})
	})

	broadcasts.AssertBroadcasted(func(ev events.SpottingReported, b broadcasttest.Broadcast) bool {
		return len(b.Channels) == 1 &&
			b.Channels[0] == broadcast.Public("radar.spotting") &&
			ev.Report.StationCode == "GMR" &&
			ev.Report.TrainID == "ka-6"
	})

	// Create second report at BD
	client.PostJSON("/api/spotting", map[string]any{
		"train_id":      "ka-14",
		"ka_number":     "14",
		"train_name":    "Argo Parahyangan",
		"station_code":  "BD",
		"station_name":  "Bandung",
		"delay_minutes": 0,
		"status":        "on_time",
		"reporter_name": "Rina",
	}).AssertCreated()

	// Filter by station_code=GMR
	client.GetJSON("/api/spotting?station_code=GMR").
		AssertOK().
		AssertJSONMatches(func(j *webtest.JSON) {
			j.Count("reports", 1).
				First("reports", func(r *webtest.JSON) {
					r.Equals("station_code", "GMR").
						Equals("train_id", "ka-6").
						Etc()
				})
		})

	// Filter by train_id=ka-14
	client.GetJSON("/api/spotting?train_id=ka-14").
		AssertOK().
		AssertJSONMatches(func(j *webtest.JSON) {
			j.Count("reports", 1).
				First("reports", func(r *webtest.JSON) {
					r.Equals("station_code", "BD").
						Equals("train_id", "ka-14").
						Etc()
				})
		})

	// Station Inertia page includes GMR report
	client.Get("/stations/GMR").
		AssertOK().
		AssertInertia("Stations/Show").
		AssertPropCount("stationSpottingReports", 1).
		AssertProp("stationSpottingReports.0.station_code", "GMR")
}

func TestBroadcastFailureDoesNotBreakPersistence(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"BROADCAST_CONNECTION": "reverb",
		"REVERB_HOST":          "127.0.0.1",
		"REVERB_PORT":          "19999",
	}))

	client.PostJSON("/api/live-gps", map[string]any{
		"session_token": "tok-offline",
		"train_id":      "ka-7",
		"ka_number":     "7",
		"train_name":    "Argo Lawu",
		"reporter_name": "Tester",
		"lat":           -7.5567,
		"lng":           110.8211,
	}).AssertOK()

	client.GetJSON("/api/live-gps?train_id=ka-7").
		AssertOK().
		AssertJSONMatches(func(j *webtest.JSON) {
			j.Count("sessions", 1).
				First("sessions", func(s *webtest.JSON) {
					s.Equals("session_token", "tok-offline").Etc()
				})
		})

	client.PostJSON("/api/spotting", map[string]any{
		"train_id":      "ka-7",
		"ka_number":     "7",
		"train_name":    "Argo Lawu",
		"station_code":  "SLO",
		"station_name":  "Solo Balapan",
		"delay_minutes": 0,
		"status":        "on_time",
		"reporter_name": "Tester",
	}).AssertCreated()

	client.AssertDatabaseHas("live_gps_sessions", db.Values{"session_token": "tok-offline"})
	client.AssertDatabaseHas("spotting_reports", db.Values{"train_id": "ka-7", "station_code": "SLO"})
}
