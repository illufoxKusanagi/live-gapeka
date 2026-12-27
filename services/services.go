package services

import (
	"context"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/config"
)

type Suggestions struct {
	RecipientEmail string
}

type Services struct {
	Suggestions Suggestions
}

func New(env *config.Env, app *laravel.App) Services {
	recipient := strings.TrimSpace(env.String("SUGGESTION_TO_EMAIL", "randomin.vidz@gmail.com"))
	if recipient == "" {
		recipient = "randomin.vidz@gmail.com"
	}

	return Services{
		Suggestions: Suggestions{
			RecipientEmail: recipient,
		},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
