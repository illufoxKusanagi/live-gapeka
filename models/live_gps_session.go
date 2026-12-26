package models

import (
	"time"

	"go.laravel.com/model"
)

type LiveGPSSession struct {
	model.Model

	ID           int64     `json:"id" db:"id"`
	SessionToken string    `json:"session_token" db:"session_token"`
	TrainID      string    `json:"train_id" db:"train_id"`
	KANumber     string    `json:"ka_number" db:"ka_number"`
	TrainName    string    `json:"train_name" db:"train_name"`
	ReporterName string    `json:"reporter_name" db:"reporter_name"`
	Lat          float64   `json:"lat" db:"lat"`
	Lng          float64   `json:"lng" db:"lng"`
	SpeedKMH     float64   `json:"speed_kmh" db:"speed_kmh"`
	Heading      float64   `json:"heading" db:"heading"`
	AccuracyM    float64   `json:"accuracy_m" db:"accuracy_m"`
	ExpiresAt    time.Time `json:"expires_at" db:"expires_at"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time `json:"updated_at" db:"updated_at"`
}

func (LiveGPSSession) TableName() string {
	return "live_gps_sessions"
}
