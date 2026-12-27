import { type FormEvent, useId, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Mail, MessageSquarePlus, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type SuggestionCategory = 'feature' | 'schedule' | 'map' | 'bug' | 'other';

type FieldErrorKey = 'category' | 'name' | 'reply_email' | 'message';

type FieldErrors = Partial<Record<FieldErrorKey, string>>;

interface SuggestionApiResponse {
    ok?: boolean;
    code?: string;
    message?: string;
    recipient?: string;
    errors?: Partial<Record<string, string[]>>;
}

const DEFAULT_RECIPIENT = 'randomin.vidz@gmail.com';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CATEGORY_OPTIONS: ReadonlyArray<{ value: SuggestionCategory; label: string }> = [
    { value: 'feature', label: 'Saran Fitur' },
    { value: 'schedule', label: 'Koreksi Jadwal GAPEKA' },
    { value: 'map', label: 'Peta & Jalur Rel' },
    { value: 'bug', label: 'Laporan Bug' },
    { value: 'other', label: 'Lainnya' },
];

export function SuggestionDialog() {
    const categoryId = useId();
    const nameId = useId();
    const emailId = useId();
    const messageId = useId();

    const nameRef = useRef<HTMLInputElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);
    const messageRef = useRef<HTMLTextAreaElement>(null);

    const [open, setOpen] = useState(false);
    const [category, setCategory] = useState<SuggestionCategory>('feature');
    const [name, setName] = useState('');
    const [replyEmail, setReplyEmail] = useState('');
    const [message, setMessage] = useState('');
    const [website, setWebsite] = useState('');

    const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
    const [bannerError, setBannerError] = useState<string | null>(null);
    const [fallbackRecipient, setFallbackRecipient] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [submittedRecipient, setSubmittedRecipient] = useState(DEFAULT_RECIPIENT);

    const trimmedMessageLength = message.trim().length;
    const categoryLabel = CATEGORY_OPTIONS.find((option) => option.value === category)?.label ?? category;

    const mailtoBody = [
        `Kategori: ${categoryLabel}`,
        name.trim() ? `Nama: ${name.trim()}` : null,
        replyEmail.trim() ? `Email Balasan: ${replyEmail.trim()}` : null,
        typeof window !== 'undefined' ? `Halaman: ${window.location.href}` : null,
        '',
        message.trim(),
    ]
        .filter((line): line is string => line !== null)
        .join('\n');

    const mailtoHref = `mailto:${fallbackRecipient ?? DEFAULT_RECIPIENT}?subject=${encodeURIComponent(
        `[Kotak Saran Live GAPEKA 2026] ${categoryLabel}`,
    )}&body=${encodeURIComponent(mailtoBody)}`;

    const resetTransientState = () => {
        setFieldErrors({});
        setBannerError(null);
        setFallbackRecipient(null);
    };

    const resetFormFields = () => {
        setCategory('feature');
        setName('');
        setReplyEmail('');
        setMessage('');
        setWebsite('');
    };

    const handleOpenChange = (nextOpen: boolean) => {
        if (nextOpen) {
            resetTransientState();
            if (isSubmitted) {
                resetFormFields();
                setIsSubmitted(false);
            }
        } else {
            resetTransientState();
            if (isSubmitted) {
                resetFormFields();
                setIsSubmitted(false);
            }
        }
        setOpen(nextOpen);
    };

    const focusFirstInvalidField = (errors: FieldErrors) => {
        if (errors.name) {
            nameRef.current?.focus();
            return;
        }
        if (errors.reply_email) {
            emailRef.current?.focus();
            return;
        }
        if (errors.message) {
            messageRef.current?.focus();
        }
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (isSubmitting) return;

        const trimmedEmail = replyEmail.trim();
        const trimmedMessage = message.trim();
        const nextErrors: FieldErrors = {};

        if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
            nextErrors.reply_email = 'Format email tidak valid.';
        }

        if (trimmedMessage.length < 10) {
            nextErrors.message = 'Saran minimal 10 karakter.';
        }

        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            setBannerError(null);
            setFallbackRecipient(null);
            focusFirstInvalidField(nextErrors);
            return;
        }

        setIsSubmitting(true);
        resetTransientState();

        try {
            const response = await fetch('/api/suggestions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    category,
                    name: name.trim(),
                    reply_email: trimmedEmail,
                    message: trimmedMessage,
                    page_url: typeof window !== 'undefined' ? window.location.href : '',
                    website,
                }),
            });

            let payload: SuggestionApiResponse | null = null;
            try {
                payload = (await response.json()) as SuggestionApiResponse;
            } catch {
                payload = null;
            }

            if (response.ok) {
                setSubmittedRecipient(payload?.recipient || DEFAULT_RECIPIENT);
                setIsSubmitted(true);
                return;
            }

            if (response.status === 422) {
                const serverErrors: FieldErrors = {};
                const rawErrors = payload?.errors;
                if (rawErrors) {
                    if (rawErrors.category?.[0]) serverErrors.category = rawErrors.category[0];
                    if (rawErrors.name?.[0]) serverErrors.name = rawErrors.name[0];
                    if (rawErrors.reply_email?.[0]) serverErrors.reply_email = rawErrors.reply_email[0];
                    if (rawErrors.message?.[0]) serverErrors.message = rawErrors.message[0];
                }

                if (Object.keys(serverErrors).length > 0) {
                    setFieldErrors(serverErrors);
                    focusFirstInvalidField(serverErrors);
                } else {
                    setBannerError(payload?.message || 'Periksa kembali data masukan Anda.');
                }
                return;
            }

            if (response.status === 429) {
                setBannerError('Terlalu banyak pengiriman. Silakan tunggu beberapa menit sebelum mengirim saran lagi.');
                return;
            }

            setFallbackRecipient(payload?.recipient || DEFAULT_RECIPIENT);
            setBannerError(
                payload?.message ||
                    'Layanan pengiriman email sedang tidak tersedia. Anda tetap dapat mengirim masukan langsung lewat aplikasi email.',
            );
        } catch {
            setFallbackRecipient(DEFAULT_RECIPIENT);
            setBannerError(
                'Koneksi ke server gagal. Anda tetap dapat mengirim masukan langsung melalui aplikasi email.',
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className="rounded-full bg-background/95 shadow-sm backdrop-blur-sm"
                    aria-label="Buka kotak saran"
                >
                    <MessageSquarePlus aria-hidden="true" />
                    <span>Saran</span>
                </Button>
            </DialogTrigger>

            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Kotak Saran</DialogTitle>
                    <DialogDescription>
                        Kirim masukan jadwal GAPEKA 2026, koreksi peta, atau ide fitur langsung ke tim pengembang.
                    </DialogDescription>
                </DialogHeader>

                {isSubmitted ? (
                    <div className="space-y-4">
                        <div
                            role="status"
                            aria-live="polite"
                            className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4"
                        >
                            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-foreground" aria-hidden="true" />
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-foreground">Saran terkirim</p>
                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    Terima kasih! Masukan Anda telah dikirimkan ke {submittedRecipient}.
                                </p>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    resetTransientState();
                                    resetFormFields();
                                    setIsSubmitted(false);
                                }}
                            >
                                Kirim Saran Lain
                            </Button>
                            <Button type="button" onClick={() => handleOpenChange(false)}>
                                Tutup
                            </Button>
                        </DialogFooter>
                    </div>
                ) : (
                    <form noValidate onSubmit={handleSubmit} className="space-y-4">
                        {bannerError && (
                            <div
                                role="alert"
                                className="space-y-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-xs text-foreground"
                            >
                                <p className="leading-relaxed text-destructive">{bannerError}</p>
                                {fallbackRecipient && (
                                    <Button asChild variant="outline" size="sm">
                                        <a href={mailtoHref}>
                                            <Mail aria-hidden="true" />
                                            <span>Kirim via Aplikasi Email</span>
                                        </a>
                                    </Button>
                                )}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor={categoryId}>Kategori</Label>
                            <Select
                                value={category}
                                onValueChange={(value) => {
                                    setCategory(value as SuggestionCategory);
                                    if (fieldErrors.category) {
                                        setFieldErrors((prev) => ({ ...prev, category: undefined }));
                                    }
                                }}
                            >
                                <SelectTrigger
                                    id={categoryId}
                                    className="w-full"
                                    aria-invalid={Boolean(fieldErrors.category)}
                                    aria-describedby={fieldErrors.category ? 'suggestion-category-error' : undefined}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {CATEGORY_OPTIONS.map((option) => (
                                        <SelectItem key={option.value} value={option.value}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {fieldErrors.category && (
                                <p id="suggestion-category-error" className="text-xs text-destructive">
                                    {fieldErrors.category}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor={nameId}>Nama</Label>
                            <Input
                                ref={nameRef}
                                id={nameId}
                                name="name"
                                type="text"
                                maxLength={80}
                                autoComplete="name"
                                placeholder="Nama Anda (opsional)"
                                value={name}
                                aria-invalid={Boolean(fieldErrors.name)}
                                aria-describedby={fieldErrors.name ? 'suggestion-name-error' : undefined}
                                onChange={(event) => {
                                    setName(event.target.value);
                                    if (fieldErrors.name) {
                                        setFieldErrors((prev) => ({ ...prev, name: undefined }));
                                    }
                                }}
                            />
                            {fieldErrors.name && (
                                <p id="suggestion-name-error" className="text-xs text-destructive">
                                    {fieldErrors.name}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor={emailId}>Email Balasan</Label>
                            <Input
                                ref={emailRef}
                                id={emailId}
                                name="reply_email"
                                type="email"
                                maxLength={120}
                                autoComplete="email"
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                placeholder="email@contoh.com (opsional)"
                                value={replyEmail}
                                aria-invalid={Boolean(fieldErrors.reply_email)}
                                aria-describedby={fieldErrors.reply_email ? 'suggestion-email-error' : undefined}
                                onChange={(event) => {
                                    const nextEmail = event.target.value;
                                    setReplyEmail(nextEmail);
                                    if (
                                        fieldErrors.reply_email &&
                                        (!nextEmail.trim() || EMAIL_REGEX.test(nextEmail.trim()))
                                    ) {
                                        setFieldErrors((prev) => ({ ...prev, reply_email: undefined }));
                                    }
                                }}
                                onBlur={() => {
                                    const trimmed = replyEmail.trim();
                                    if (trimmed && !EMAIL_REGEX.test(trimmed)) {
                                        setFieldErrors((prev) => ({
                                            ...prev,
                                            reply_email: 'Format email tidak valid.',
                                        }));
                                    }
                                }}
                            />
                            {fieldErrors.reply_email && (
                                <p id="suggestion-email-error" className="text-xs text-destructive">
                                    {fieldErrors.reply_email}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                                <Label htmlFor={messageId}>
                                    Saran / Masukan <span aria-hidden="true">*</span>
                                </Label>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    {trimmedMessageLength.toLocaleString('id-ID')} / 2.000
                                </span>
                            </div>
                            <Textarea
                                ref={messageRef}
                                id={messageId}
                                name="message"
                                required
                                minLength={10}
                                maxLength={2000}
                                rows={4}
                                placeholder="Tuliskan saran, koreksi jadwal, atau kendala yang Anda temui..."
                                value={message}
                                aria-invalid={Boolean(fieldErrors.message)}
                                aria-describedby={fieldErrors.message ? 'suggestion-message-error' : undefined}
                                onChange={(event) => {
                                    const nextMessage = event.target.value;
                                    setMessage(nextMessage);
                                    if (fieldErrors.message && nextMessage.trim().length >= 10) {
                                        setFieldErrors((prev) => ({ ...prev, message: undefined }));
                                    }
                                }}
                            />
                            {fieldErrors.message && (
                                <p id="suggestion-message-error" className="text-xs text-destructive">
                                    {fieldErrors.message}
                                </p>
                            )}
                        </div>

                        <div className="sr-only" aria-hidden="true">
                            <input
                                type="text"
                                name="website"
                                value={website}
                                onChange={(event) => setWebsite(event.target.value)}
                                tabIndex={-1}
                                autoComplete="off"
                            />
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleOpenChange(false)}
                                disabled={isSubmitting}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="animate-spin" aria-hidden="true" />
                                        <span>Mengirim...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send aria-hidden="true" />
                                        <span>Kirim Saran</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
