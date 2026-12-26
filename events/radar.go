package events

import (
	"go.laravel.com/broadcast"

	"app/models"
)

type GPSUpdated struct {
	Session models.LiveGPSSession `json:"session"`
}

func (GPSUpdated) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Public("radar.gps")}
}

func (GPSUpdated) BroadcastAs() string {
	return "gps.updated"
}

func (GPSUpdated) BroadcastNow() bool {
	return true
}

type GPSStopped struct {
	SessionToken string `json:"session_token"`
	TrainID      string `json:"train_id"`
}

func (GPSStopped) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Public("radar.gps")}
}

func (GPSStopped) BroadcastAs() string {
	return "gps.stopped"
}

func (GPSStopped) BroadcastNow() bool {
	return true
}

type SpottingReported struct {
	Report models.SpottingReport `json:"report"`
}

func (SpottingReported) BroadcastOn() []broadcast.Channel {
	return []broadcast.Channel{broadcast.Public("radar.spotting")}
}

func (SpottingReported) BroadcastAs() string {
	return "spotting.reported"
}

func (SpottingReported) BroadcastNow() bool {
	return true
}
