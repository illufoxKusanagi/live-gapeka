package models

import (
	"time"

	"go.laravel.com/model"
)

type SpottingReport struct {
	model.Model

	ID           int64     `json:"id" db:"id"`
	TrainID      string    `json:"train_id" db:"train_id"`
	KANumber     string    `json:"ka_number" db:"ka_number"`
	TrainName    string    `json:"train_name" db:"train_name"`
	StationCode  string    `json:"station_code" db:"station_code"`
	StationName  string    `json:"station_name" db:"station_name"`
	Locomotive   *string   `json:"locomotive" db:"locomotive"`
	ConsistNotes *string   `json:"consist_notes" db:"consist_notes"`
	DelayMinutes int64     `json:"delay_minutes" db:"delay_minutes"`
	Status       string    `json:"status" db:"status"`
	Notes        *string   `json:"notes" db:"notes"`
	ReporterName string    `json:"reporter_name" db:"reporter_name"`
	CreatedAt    time.Time `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time `json:"updated_at" db:"updated_at"`
}

func (SpottingReport) TableName() string {
	return "spotting_reports"
}
