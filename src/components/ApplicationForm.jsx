"use client";

import React, { useRef, useState } from "react";
import { Upload, X, Loader2, CheckCircle2 } from "lucide-react";
import { apiClient, formatApiErrorDetail } from "@/src/lib/api";
import { toast } from "sonner";
import { useT } from "@/src/contexts/LangContext";

const MAX_PHOTOS = 4;
const MAX_PHOTO_BYTES = 1_500_000;

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const initial = {
  name: "",
  age: "",
  email: "",
  phone: "",
  city: "",
  height_cm: "",
  weight_kg: "",
  dress_size: "",
  languages: "",
  availability: "",
  message: "",
  consent: false,
};

export default function ApplicationForm() {
  const { t } = useT();
  const [form, setForm] = useState(initial);
  const [photos, setPhotos] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const fileRef = useRef(null);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const next = [...photos];
    for (const f of files) {
      if (next.length >= MAX_PHOTOS) break;
      if (f.size > MAX_PHOTO_BYTES) {
        toast.error(t("apply.err.tooLarge", { name: f.name }));
        continue;
      }
      try {
        const data = await fileToBase64(f);
        next.push({ name: f.name, dataUrl: data });
      } catch {
        toast.error(t("apply.err.unreadable", { name: f.name }));
      }
    }
    setPhotos(next);
    if (fileRef.current) fileRef.current.value = "";
  };

  const removePhoto = (idx) => setPhotos((p) => p.filter((_, i) => i !== idx));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.consent) {
      toast.error(t("apply.err.consent"));
      return;
    }
    if (photos.length === 0) {
      toast.error(t("apply.err.noPhotos"));
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        age: form.age ? parseInt(form.age, 10) : undefined,
        height_cm: form.height_cm ? parseInt(form.height_cm, 10) : null,
        weight_kg: form.weight_kg ? parseInt(form.weight_kg, 10) : null,
        photos: photos.map((p) => p.dataUrl),
      };
      await apiClient.post("/applications", payload);
      setSuccess(true);
      setForm(initial);
      setPhotos([]);
      toast.success(t("apply.toast.success"));
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    "w-full bg-transparent border-0 border-b border-coal-900/20 focus:border-brand-red px-0 py-3 text-coal-900 placeholder-coal-600/50 focus:outline-none focus:ring-0 transition-colors text-base";

  if (success) {
    return (
      <section id="apply" data-testid="apply-section" className="section bg-cream-100 border-t border-coal-900/8">
        <div className="max-w-2xl mx-auto px-6 text-center">
          <CheckCircle2 className="text-brand-red mx-auto mb-8" size={64} strokeWidth={1} />
          <div className="overline mb-4">{t("apply.success.overline")}</div>
          <h2 className="headline text-4xl sm:text-5xl text-coal-900 mb-6">
            {t("apply.success.line1")} <span className="italic text-brand-red">{t("apply.success.line2")}</span>
          </h2>
          <p className="text-coal-700 text-lg leading-relaxed mb-10">{t("apply.success.text")}</p>
          <button
            data-testid="application-submit-another"
            className="text-xs uppercase tracking-[0.3em] text-coal-700 hover:text-coal-900 link-underline"
            onClick={() => setSuccess(false)}
          >
            {t("apply.success.again")}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="apply"
      data-testid="apply-section"
      className="relative section bg-cream-100 border-t border-coal-900/8 overflow-hidden"
    >
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-brand-red/8 blur-[140px] pointer-events-none" />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-12">
        <div className="text-center mb-10 sm:mb-16">
          <div className="overline mb-4 sm:mb-6">{t("apply.overline")}</div>
          <h2 className="headline text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-coal-900 mb-4 sm:mb-6">
            {t("apply.line1")} <span className="italic text-brand-red">{t("apply.line2")}</span>
          </h2>
          <p className="text-coal-700 text-sm sm:text-base max-w-xl mx-auto px-2">{t("apply.intro")}</p>
        </div>

        <form onSubmit={submit} data-testid="application-form" className="space-y-8 sm:space-y-10 bg-ivory border border-coal-900/8 p-5 sm:p-8 lg:p-12 shadow-sm">
          <FormSection title={t("apply.section.about")}>
            <Grid>
              <Field label={t("apply.field.name")} required>
                <input data-testid="form-name" required value={form.name} onChange={(e) => set("name", e.target.value)} className={inputCls} />
              </Field>
              <Field label={t("apply.field.age")} required>
                <input data-testid="form-age" required type="number" min={18} max={70} value={form.age} onChange={(e) => set("age", e.target.value)} className={inputCls} />
              </Field>
              <Field label={t("apply.field.email")} required>
                <input data-testid="form-email" required type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
              </Field>
              <Field label={t("apply.field.phone")} required>
                <input data-testid="form-phone" required value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+49 …" className={inputCls} />
              </Field>
              <Field label={t("apply.field.city")} required>
                <input data-testid="form-city" required value={form.city} onChange={(e) => set("city", e.target.value)} placeholder={t("apply.ph.city")} className={inputCls} />
              </Field>
              <Field label={t("apply.field.languages")}>
                <input data-testid="form-languages" value={form.languages} onChange={(e) => set("languages", e.target.value)} placeholder={t("apply.ph.languages")} className={inputCls} />
              </Field>
            </Grid>
          </FormSection>

          <FormSection title={t("apply.section.measurements")}>
            <Grid>
              <Field label={t("apply.field.height")}>
                <input data-testid="form-height" type="number" min={140} max={210} value={form.height_cm} onChange={(e) => set("height_cm", e.target.value)} className={inputCls} />
              </Field>
              <Field label={t("apply.field.weight")}>
                <input data-testid="form-weight" type="number" min={40} max={150} value={form.weight_kg} onChange={(e) => set("weight_kg", e.target.value)} className={inputCls} />
              </Field>
              <Field label={t("apply.field.dress")}>
                <input data-testid="form-dress-size" value={form.dress_size} onChange={(e) => set("dress_size", e.target.value)} placeholder={t("apply.ph.dress")} className={inputCls} />
              </Field>
              <Field label={t("apply.field.availability")}>
                <input data-testid="form-availability" value={form.availability} onChange={(e) => set("availability", e.target.value)} placeholder={t("apply.ph.availability")} className={inputCls} />
              </Field>
            </Grid>
          </FormSection>

          <FormSection title={t("apply.section.photos")}>
            <p className="text-coal-700 text-sm mb-6">{t("apply.photos.help", { max: MAX_PHOTOS })}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
              {photos.map((p, i) => (
                <div key={i} className="relative aspect-[3/4] bg-cream-100 border border-coal-900/12 overflow-hidden" data-testid={`photo-preview-${i}`}>
                  <img src={p.dataUrl} alt={p.name} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    data-testid={`photo-remove-${i}`}
                    className="absolute top-2 right-2 w-7 h-7 bg-coal-900/85 hover:bg-brand-red text-white flex items-center justify-center transition"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
              {photos.length < MAX_PHOTOS && (
                <button
                  type="button"
                  data-testid="photo-upload-btn"
                  onClick={() => fileRef.current?.click()}
                  className="aspect-[3/4] border border-dashed border-coal-900/20 hover:border-brand-red hover:bg-brand-red/5 flex flex-col items-center justify-center gap-2 text-coal-600 hover:text-brand-red transition"
                >
                  <Upload size={20} />
                  <span className="text-[10px] uppercase tracking-[0.25em] text-center px-2">{t("apply.photos.add")}</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} data-testid="photo-file-input" />
          </FormSection>

          <FormSection title={t("apply.section.note")}>
            <Field label={t("apply.field.message")}>
              <textarea data-testid="form-message" rows={4} value={form.message} onChange={(e) => set("message", e.target.value)} className={`${inputCls} resize-none`} />
            </Field>
          </FormSection>

          <label className="flex items-start gap-3 text-sm text-coal-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(e) => set("consent", e.target.checked)}
              data-testid="form-consent"
              className="mt-1 w-4 h-4 accent-brand-red"
            />
            <span>{t("apply.consent")}</span>
          </label>

          <div className="pt-4">
            <button
              type="submit"
              disabled={submitting}
              data-testid="form-submit-btn"
              className="group w-full inline-flex items-center justify-center gap-3 px-8 sm:px-12 py-4 sm:py-5 bg-brand-red hover:bg-brand-redBright disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs uppercase tracking-[0.3em] sm:tracking-[0.32em] font-semibold transition-all duration-500 hover:shadow-[0_0_40px_rgba(179,0,22,0.35)]"
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" size={16} /> {t("apply.submitting")}
                </>
              ) : (
                t("apply.submit")
              )}
            </button>
            <p className="text-coal-600 text-xs mt-6">{t("apply.disclaimer")}</p>
          </div>
        </form>
      </div>
    </section>
  );
}

function Field({ label, required, children }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-[0.28em] text-coal-600 mb-2 block">
        {label} {required && <span className="text-brand-red">*</span>}
      </span>
      {children}
    </label>
  );
}

function FormSection({ title, children }) {
  return (
    <div>
      <div className="flex items-center gap-4 mb-8">
        <h3 className="font-serif text-2xl text-coal-900">{title}</h3>
        <div className="flex-1 h-px bg-coal-900/12" />
      </div>
      {children}
    </div>
  );
}

function Grid({ children }) {
  return <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-6">{children}</div>;
}
