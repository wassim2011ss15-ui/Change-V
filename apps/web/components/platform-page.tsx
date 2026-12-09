"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

const API = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");
const platforms = {
  efootball: {
    en: "eFootball",
    ar: "eFootball",
    labelEn: "Player ID",
    labelAr: "معرّف اللاعب",
    hintEn: "Use your public in-game player ID only.",
    hintAr: "أدخل معرّف اللاعب الظاهر داخل اللعبة فقط.",
  },
  freefire: {
    en: "Free Fire",
    ar: "Free Fire",
    labelEn: "Player UID",
    labelAr: "UID اللاعب",
    hintEn: "Use your public Free Fire UID only.",
    hintAr: "أدخل UID العام الخاص باللاعب فقط.",
  },
  tiktok: {
    en: "TikTok",
    ar: "TikTok",
    labelEn: "Public username",
    labelAr: "اسم المستخدم العام",
    hintEn: "Enter your public @username, not your login email.",
    hintAr: "أدخل اسم المستخدم العام، وليس بريد تسجيل الدخول.",
  },
  instagram: {
    en: "Instagram",
    ar: "Instagram",
    labelEn: "Public username",
    labelAr: "اسم المستخدم العام",
    hintEn: "Enter your public @username.",
    hintAr: "أدخل اسم المستخدم العام.",
  },
  facebook: {
    en: "Facebook",
    ar: "Facebook",
    labelEn: "Public profile URL",
    labelAr: "رابط الملف العام",
    hintEn: "Paste a link to your public profile.",
    hintAr: "ألصق رابط ملفك الشخصي العام.",
  },
} as const;

type Platform = keyof typeof platforms;

export function PlatformPage({ platform }: { platform: string }) {
  const router = useRouter();
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [desiredPlatform, setDesiredPlatform] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const valid = Object.prototype.hasOwnProperty.call(platforms, platform);
  if (!valid)
    return (
      <main className="mx-auto max-w-2xl p-8 text-white">
        Platform not found.{" "}
        <a className="underline" href="/">
          Back
        </a>
      </main>
    );
  const key = platform as Platform;
  const item = platforms[key];
  const ar = lang === "ar";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(API + "/offers", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          platform: key,
          ...(desiredPlatform ? { desiredPlatform } : {}),
          title: title.trim(),
          description: [
            description.trim(),
            (ar ? "المعرّف العام" : "Public identifier") + ": " + identifier.trim(),
          ].join("\n\n"),
          termsAcknowledged: accepted,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not publish offer.");
      setNotice(ar ? "تم نشر العرض بنجاح." : "Offer published successfully.");
      router.push("/");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  const input = "w-full rounded-xl border border-slate-600 bg-slate-950 p-3 text-white";
  const button = "rounded-xl bg-cyan-400 px-4 py-3 font-bold text-slate-950 disabled:opacity-50";

  return (
    <main dir={ar ? "rtl" : "ltr"} className="mx-auto min-h-screen max-w-3xl px-4 py-8 text-white">
      <header className="mb-6 flex items-center justify-between gap-3">
        <a href="/" className="text-cyan-300 underline">
          {ar ? "العودة إلى CHANGE V" : "Back to CHANGE V"}
        </a>
        <button
          type="button"
          className="rounded-xl border border-slate-600 px-3 py-2"
          onClick={() => setLang(ar ? "en" : "ar")}
        >
          {ar ? "English" : "العربية"}
        </button>
      </header>
      <section className="rounded-2xl border border-slate-700 bg-slate-900 p-6">
        <p className="text-xs font-black tracking-[.3em] text-cyan-300">CHANGE V</p>
        <h1 className="my-3 text-3xl font-black">
          {ar ? "صفحة عروض" : "Offers for"} {ar ? item.ar : item.en}
        </h1>
        <p className="mb-6 text-sm text-slate-300">
          {ar
            ? "أدخل معلومات العرض والمعرّف العام الخاص بهذه المنصة."
            : "Add your offer details and the public identifier for this platform."}
        </p>
        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-red-950 p-3 text-red-200">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-3 rounded-xl bg-emerald-950 p-3 text-emerald-200">
            {notice}
          </p>
        )}
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm">
            {ar ? "عنوان العرض" : "Offer title"}
            <input
              required
              minLength={3}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={input}
            />
          </label>
          <label className="block text-sm">
            {ar ? "وصف العرض" : "Offer description"}
            <textarea
              required
              minLength={10}
              maxLength={1800}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={input}
              rows={4}
            />
          </label>
          <label className="block text-sm">
            {ar ? item.labelAr : item.labelEn}
            <input
              required
              minLength={2}
              maxLength={120}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className={input}
              placeholder={
                key === "tiktok" || key === "instagram"
                  ? "@username"
                  : key === "facebook"
                    ? "https://facebook.com/…"
                    : ""
              }
            />
            <span className="mt-1 block text-xs text-slate-400">
              {ar ? item.hintAr : item.hintEn}
            </span>
          </label>
          <label className="block text-sm">
            {ar ? "المنصة المطلوبة (اختياري)" : "Desired platform (optional)"}
            <select
              value={desiredPlatform}
              onChange={(e) => setDesiredPlatform(e.target.value)}
              className={input}
            >
              <option value="">—</option>
              {Object.keys(platforms)
                .filter((p) => p !== key)
                .map((p) => (
                  <option key={p} value={p}>
                    {platforms[p as Platform].en}
                  </option>
                ))}
            </select>
          </label>
          <label className="flex items-start gap-2 text-xs text-amber-200">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            {ar
              ? "أوافق على شروط المنصة وأفهم أن المعرّف لا يثبت ملكية الحساب. لن أشارك كلمات مرور أو رموز تحقق أو بيانات استرجاع."
              : "I agree to follow platform rules. This identifier does not prove ownership. I will not share passwords, verification codes, or recovery details."}
          </label>
          <button disabled={busy || !accepted} className={button}>
            {busy ? (ar ? "جارٍ النشر..." : "Publishing...") : ar ? "نشر العرض" : "Publish offer"}
          </button>
        </form>
      </section>
    </main>
  );
}
