package suggestions

import (
	"net/http"
	"strings"
	"time"

	"go.laravel.com/config"
	"go.laravel.com/date"
	"go.laravel.com/mail"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/mails"
	"app/services"
)

type StoreSuggestion struct {
	Category   string  `json:"category"`
	Name       *string `json:"name"`
	ReplyEmail *string `json:"reply_email" transform:"lowercase"`
	Message    string  `json:"message"`
	PageURL    *string `json:"page_url"`
	Website    *string `json:"website"`
}

func (f *StoreSuggestion) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Category, rule.Required, rule.In("feature", "schedule", "map", "bug", "other")),
		rule.Field(&f.Name, rule.Max(80)),
		rule.Field(&f.ReplyEmail, rule.Email, rule.Max(120)),
		rule.Field(&f.Message, rule.Required, rule.Min(10), rule.Max(2000)),
		rule.Field(&f.PageURL, rule.Max(255)),
		rule.Field(&f.Website, rule.Max(255)),
	)
}

var categoryLabels = map[string]string{
	"feature":  "Saran Fitur",
	"schedule": "Koreksi Jadwal GAPEKA",
	"map":      "Peta & Jalur Rel",
	"bug":      "Laporan Bug",
	"other":    "Lainnya",
}

func Store(r *web.Request) *web.Response {
	form, err := r.Validate[StoreSuggestion]()
	if err != nil {
		return web.Fail(err)
	}

	if form.Website != nil && strings.TrimSpace(*form.Website) != "" {
		return web.JSON(map[string]any{
			"ok":      true,
			"message": "Terima kasih! Saran Anda telah diterima.",
		})
	}

	cfg := config.From(r)
	recipient := services.From(r).Suggestions.RecipientEmail
	if cfg.App.Env == config.Production && (cfg.Mail.Mailer == "" || cfg.Mail.Mailer == "log" || (cfg.Mail.Mailer == "resend" && strings.TrimSpace(cfg.Mail.Resend.Key) == "")) {
		return web.JSON(map[string]any{
			"ok":        false,
			"code":      "mail_unconfigured",
			"message":   "Layanan pengiriman email saran belum dikonfigurasi di server.",
			"recipient": recipient,
		}).WithStatus(http.StatusServiceUnavailable)
	}

	wib := time.FixedZone("WIB", 7*3600)
	submittedAtWIB := date.Now(r).In(wib).Format("02 Jan 2006 15:04 WIB")

	mailable := mails.SuggestionSubmitted{
		Category:       form.Category,
		CategoryLabel:  categoryLabels[form.Category],
		SenderName:     trimmedValue(form.Name),
		ReplyEmail:     trimmedValue(form.ReplyEmail),
		Message:        strings.TrimSpace(form.Message),
		PageURL:        trimmedValue(form.PageURL),
		SubmittedAtWIB: submittedAtWIB,
	}

	if err := mail.To(mail.Addr(recipient)).Send(r, mailable); err != nil {
		return web.JSON(map[string]any{
			"ok":        false,
			"code":      "mail_failed",
			"message":   "Gagal mengirim email saran saat ini. Silakan coba lagi atau kirim langsung via email.",
			"recipient": recipient,
		}).WithStatus(http.StatusBadGateway)
	}

	return web.JSON(map[string]any{
		"ok":      true,
		"message": "Terima kasih! Saran Anda berhasil dikirim ke tim Live GAPEKA 2026.",
	})
}

func trimmedValue(v *string) string {
	if v == nil {
		return ""
	}
	return strings.TrimSpace(*v)
}
