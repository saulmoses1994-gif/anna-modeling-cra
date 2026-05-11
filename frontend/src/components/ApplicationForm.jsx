import React, { useRef, useState } from "react";
import { Upload, X, Loader2, CheckCircle2 } from "lucide-react";
import { apiClient, formatApiErrorDetail } from "../lib/api";
import { toast } from "sonner";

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
        toast.error(`${f.name} is too large (max 1.5MB).`);
        continue;
      }
      try {
        const data = await fileToBase64(f);
        next.push({ name: f.name, dataUrl: data });
      } catch {
        toast.error(`Could not read ${f.name}`);
      }
    }
    setPhotos(next);
    if (fileRef.current) fileRef.current.value = "";
  };

  const removePhoto = (idx) => setPhotos((p) => p.filter((_, i) => i !== idx));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.consent) {
      toast.error("Please confirm you are 18+ and consent to the privacy terms.");
      return;
    }
    if (photos.length === 0) {
      toast.error("Please upload at least one photo.");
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
      toast.success("Application sent. We will be in touch within 48 hours.");
    } catch (err) {
      toast.error(formatApiErrorDetail(err.response?.data?.detail) || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <section id="apply" data-testid="apply-section" className="section bg-cream-100 border-t border-coal-900/8">
        <div className="max-w-2xl mx-auto px-6 text-center">
          <CheckCircle2 className="text-brand-red mx-auto mb-8" size={64} strokeWidth={1} />
          <div className="overline mb-4">Application Received</div>
          <h2 className="headline text-4xl sm:text-5xl text-coal-900 mb-6">
            Thank you, <span className="italic text-brand-red">truly.</span>
          </h2>
          <p className="text-coal-700 text-lg leading-relaxed mb-10">
            Our team reviews every application personally. You will hear from us
            via WhatsApp or Email within 48 hours. All details remain strictly confidential.
          </p>
          <button
            data-testid="application-submit-another"
            className="text-xs uppercase tracking-[0.3em] text-coal-700 hover:text-coal-900 link-underline"
            onClick={() => setSuccess(false)}
          >
            Submit Another Application
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="apply"
      data-testid="apply-section"
      className="relative section bg-cream-100 border-t border-coal-900/8"
    >
      <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[600px] rounded-full bg-brand-red/8 blur-[140px] pointer-events-none" />

      <div className="relative max-w-4xl mx-auto px-4 sm:px-6 lg:px-12">
        <div className="text-center mb-10 sm:mb-16">
          <div className="overline mb-4 sm:mb-6">Step Forward</div>
          <h2 className="headline text-3xl sm:text-4xl md:text-5xl lg:text-6xl text-coal-900 mb-4 sm:mb-6">
            Begin your <span className="italic text-brand-red">application.</span>
          </h2>
          <p className="text-coal-700 text-sm sm:text-base max-w-xl mx-auto px-2">
            Your information is encrypted and seen only by our two-person review team.
            Photos can be casual selfies — no professional shots required.
          </p>
        </div>

        <form onSubmit={submit} data-testid="application-form" className="space-y-8 sm:space-y-10 bg-ivory border border-coal-900/8 p-5 sm:p-8 lg:p-12 shadow-sm">
          <Section title="About You">
            <Grid>
              <Field label="Full Name" required>
                <input data-testid="form-name" required value={form.name} onChange={(e) => set("name", e.target.value)} className={inputCls} />
              </Field>
              <Field label="Age" required>
                <input data-testid="form-age" required type="number" min={18} max={70} value={form.age} onChange={(e) => set("age", e.target.value)} className={inputCls} />
              </Field>
              <Field label="Email" required>
                <input data-testid="form-email" required type="email" value={form.email} onChange={(e) => set("email", e.target.value)} className={inputCls} />
              </Field>
              <Field label="Phone / WhatsApp" required>
                <input data-testid="form-phone" required value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+49 ..." className={inputCls} />
              </Field>
              <Field label="City" required>
                <input data-testid="form-city" required value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Berlin, Munich, Frankfurt..." className={inputCls} />
              </Field>
              <Field label="Languages spoken">
                <input data-testid="form-languages" value={form.languages} onChange={(e) => set("languages", e.target.value)} placeholder="German, English, Russian..." className={inputCls} />
              </Field>
            </Grid>
          </Section>

          <Section title="Measurements">
            <Grid>
              <Field label="Height (cm)">
                <input data-testid="form-height" type="number" min={140} max={210} value={form.height_cm} onChange={(e) => set("height_cm", e.target.value)} className={inputCls} />
              </Field>
              <Field label="Weight (kg)">
                <input data-testid="form-weight" type="number" min={40} max={150} value={form.weight_kg} onChange={(e) => set("weight_kg", e.target.value)} className={inputCls} />
              </Field>
              <Field label="Dress size (EU)">
                <input data-testid="form-dress-size" value={form.dress_size} onChange={(e) => set("dress_size", e.target.value)} placeholder="36, 38, 40..." className={inputCls} />
              </Field>
              <Field label="Availability">
                <input data-testid="form-availability" value={form.availability} onChange={(e) => set("availability", e.target.value)} placeholder="Weekends, evenings, travel..." className={inputCls} />
              </Field>
            </Grid>
          </Section>

          <Section title="Photos">
            <p className="text-coal-700 text-sm mb-6">
              Up to {MAX_PHOTOS} photos. JPG or PNG, max 1.5MB each. One clear face photo plus full-body is ideal.
            </p>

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
                  <span className="text-[10px] uppercase tracking-[0.25em]">Add Photo</span>
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={handleFiles} data-testid="photo-file-input" />
          </Section>

          <Section title="A Note From You">
            <Field label="Anything you would like us to know?">
              <textarea data-testid="form-message" rows={4} value={form.message} onChange={(e) => set("message", e.target.value)} className={`${inputCls} resize-none`} />
            </Field>
          </Section>

          <label className="flex items-start gap-3 text-sm text-coal-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.consent}
              onChange={(e) => set("consent", e.target.checked)}
              data-testid="form-consent"
              className="mt-1 w-4 h-4 accent-brand-red"
            />
            <span>
              I confirm that I am 18 years of age or older, the information provided is accurate, and
              I consent to the confidential review of my application by Anna Models.
            </span>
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
                  <Loader2 className="animate-spin" size={16} /> Sending...
                </>
              ) : (
                <>Submit Application</>
              )}
            </button>
            <p className="text-coal-600 text-xs mt-6">Response within 48 hours · Strictly confidential</p>
          </div>
        </form>
      </div>
    </section>
  );
}

const inputCls =
  "w-full bg-transparent border-0 border-b border-coal-900/20 focus:border-brand-red px-0 py-3 text-coal-900 placeholder-coal-600/50 focus:outline-none focus:ring-0 transition-colors text-base";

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

function Section({ title, children }) {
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
