package services

import (
	"context"
	"encoding/json"
	"os"

	"go.laravel.com/config"
)

type DatasetCounts struct {
	Stations  int `json:"stations"`
	Trains    int `json:"trains"`
	Intercity int `json:"intercity"`
	Local     int `json:"local"`
	Commuter  int `json:"commuter"`
	MRT       int `json:"mrt"`
	LRT       int `json:"lrt"`
	Whoosh    int `json:"whoosh"`
	Airport   int `json:"airport"`
	Freight   int `json:"freight"`
	Sumatra   int `json:"sumatra"`
}

type DatasetMeta struct {
	Edition       string        `json:"edition"`
	Regulation    string        `json:"regulation"`
	EffectiveDate string        `json:"effectiveDate"`
	GeneratedAt   string        `json:"generatedAt"`
	Counts        DatasetCounts `json:"counts"`
}

// LoadDatasetMeta reads public/data/meta.json and falls back to clean defaults
// when the static dataset has not been generated yet (e.g. during tests).
func LoadDatasetMeta(ctx context.Context) DatasetMeta {
	defaults := DatasetMeta{
		Edition:       "GAPEKA 2026",
		Regulation:    "KP-DJKA 116 Tahun 2026",
		EffectiveDate: "2026-12-01",
	}

	raw, err := os.ReadFile(config.From(ctx).App.PublicPath("data", "meta.json"))
	if err != nil {
		return defaults
	}

	var meta DatasetMeta
	if err := json.Unmarshal(raw, &meta); err != nil {
		return defaults
	}
	if meta.Edition == "" {
		meta.Edition = defaults.Edition
	}
	if meta.Regulation == "" {
		meta.Regulation = defaults.Regulation
	}
	if meta.EffectiveDate == "" {
		meta.EffectiveDate = defaults.EffectiveDate
	}

	return meta
}
