package mails

import (
	"context"
	"fmt"

	"go.laravel.com/mail"
)

type SuggestionSubmitted struct {
	Category       string
	CategoryLabel  string
	SenderName     string
	ReplyEmail     string
	Message        string
	PageURL        string
	SubmittedAtWIB string
}

func (m SuggestionSubmitted) Build(ctx context.Context) mail.Message {
	msg := mail.Message{
		Subject: fmt.Sprintf("[Live GAPEKA 2026] %s — Saran Pengguna", m.CategoryLabel),
		View:    "mails.suggestion",
		Data:    m,
	}

	if m.ReplyEmail != "" {
		if m.SenderName != "" {
			msg.ReplyTo = []mail.Address{mail.Addr(m.ReplyEmail, m.SenderName)}
		} else {
			msg.ReplyTo = []mail.Address{mail.Addr(m.ReplyEmail)}
		}
	}

	return msg
}
