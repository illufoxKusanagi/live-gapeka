package feature_test

import (
	"net/http"
	"strings"
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/mail"
	"go.laravel.com/mailtest"

	"app/mails"
	"app/tests"
)

func TestUsersCanSubmitASuggestionEmail(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	msg := "Tambahkan fitur filter jadwal per stasiun asal dan tujuan."

	client.PostJSON("/api/suggestions", map[string]any{
		"category":    "feature",
		"name":        "Budi Santoso",
		"reply_email": "Budi@Example.com",
		"message":     msg,
		"page_url":    "/schedules",
	}).AssertOK().AssertJSON(map[string]any{
		"ok": true,
	})

	emails.AssertSentTimes[mails.SuggestionSubmitted](1)
	emails.AssertSent(func(m mails.SuggestionSubmitted, email *mail.Email) bool {
		return email.HasTo("randomin.vidz@gmail.com") &&
			len(email.ReplyTo) == 1 &&
			email.ReplyTo[0].Email == "budi@example.com" &&
			email.ReplyTo[0].Name == "Budi Santoso" &&
			strings.Contains(email.Subject, "Saran Fitur") &&
			strings.Contains(email.HTML, msg) &&
			strings.Contains(email.Text, msg)
	})

	rendered, err := mail.Render(client.Context(), mails.SuggestionSubmitted{
		Category:       "other",
		CategoryLabel:  "Lainnya",
		Message:        "Saran anonim tanpa email balasan untuk pengujian template.",
		SubmittedAtWIB: "27 Des 2026 09:30 WIB",
	})
	if err != nil {
		t.Fatalf("mail.Render failed: %v", err)
	}
	if !strings.Contains(rendered.HTML, "Anonim") || !strings.Contains(rendered.Text, "Saran anonim tanpa email balasan") {
		t.Fatalf("rendered email missing expected content: html=%q text=%q", rendered.HTML, rendered.Text)
	}
}

func TestSuggestionValidationRejectsInvalidInput(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	client.PostJSON("/api/suggestions", map[string]any{
		"category": "feature",
		"message":  "pendek",
	}).AssertStatus(http.StatusUnprocessableEntity).AssertInvalid("message")

	client.PostJSON("/api/suggestions", map[string]any{
		"category": "invalid-category",
		"message":  "Pesan ini cukup panjang untuk lolos aturan panjang minimum.",
	}).AssertStatus(http.StatusUnprocessableEntity).AssertInvalid("category")

	client.PostJSON("/api/suggestions", map[string]any{
		"category":    "bug",
		"reply_email": "bukan-email",
		"message":     "Pesan ini cukup panjang untuk lolos aturan panjang minimum.",
	}).AssertStatus(http.StatusUnprocessableEntity).AssertInvalid("reply_email")

	emails.AssertNothingSent()
}

func TestSuggestionHoneypotSilentlyDropsSpam(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)

	client.PostJSON("/api/suggestions", map[string]any{
		"category": "other",
		"message":  "Promosi spam otomatis yang harus diabaikan oleh honeypot.",
		"website":  "https://spam.example.com",
	}).AssertOK().AssertJSON(map[string]any{
		"ok": true,
	})

	emails.AssertNothingSent()
}

func TestSuggestionReturns503WhenMailerUnconfiguredInProduction(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_ENV":        "production",
		"MAIL_MAILER":    "log",
		"RESEND_API_KEY": "",
	}))
	emails := mailtest.New(client)

	client.PostJSON("http://localhost/api/suggestions", map[string]any{
		"category": "schedule",
		"message":  "Jadwal KA Argo Bromo Anggrek perlu dicek ulang pada stasiun Cirebon.",
	}).AssertStatus(http.StatusServiceUnavailable).AssertJSON(map[string]any{
		"ok":        false,
		"code":      "mail_unconfigured",
		"recipient": "randomin.vidz@gmail.com",
	})

	emails.AssertNothingSent()
}

func TestSuggestionReturns503WhenResendKeyMissingInProduction(t *testing.T) {
	client := tests.New(t, laraveltest.Env(map[string]string{
		"APP_ENV":        "production",
		"MAIL_MAILER":    "resend",
		"RESEND_API_KEY": "",
	}))
	emails := mailtest.New(client)

	client.PostJSON("http://localhost/api/suggestions", map[string]any{
		"category": "schedule",
		"message":  "Jadwal KA Argo Bromo Anggrek perlu dicek ulang pada stasiun Cirebon.",
	}).AssertStatus(http.StatusServiceUnavailable).AssertJSON(map[string]any{
		"ok":        false,
		"code":      "mail_unconfigured",
		"recipient": "randomin.vidz@gmail.com",
	})

	emails.AssertNothingSent()
}

func TestSuggestionEndpointEnforcesRateLimit(t *testing.T) {
	client := tests.New(t)
	_ = mailtest.New(client)

	payload := map[string]any{
		"category": "map",
		"message":  "Posisi jalur ganda antara Bekasi dan Cikarang terlihat bergeser sedikit.",
	}

	for i := range 5 {
		res := client.PostJSON("/api/suggestions", payload)
		if res.Status != http.StatusOK {
			t.Fatalf("request %d returned status %d, want 200: %s", i+1, res.Status, res.Body)
		}
	}

	client.PostJSON("/api/suggestions", payload).AssertStatus(http.StatusTooManyRequests)
}
