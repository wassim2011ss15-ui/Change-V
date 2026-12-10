"use client";

import { useEffect, useState, type FormEvent } from "react";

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
type Offer = {
  id: string;
  title: string;
  description: string;
  platform: string;
  desiredPlatform: string | null;
  createdAt: string;
  owner: { id: string; profile: { displayName: string } | null };
};

export function PlatformPage({ platform }: { platform: string }) {
  const [lang, setLang] = useState<"ar" | "en">("ar");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [desiredPlatform, setDesiredPlatform] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [offers, setOffers] = useState<Offer[]>([]);
  const [offersLoading, setOffersLoading] = useState(true);
  const [offersError, setOffersError] = useState("");
  const [reloadOffers, setReloadOffers] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const valid = Object.prototype.hasOwnProperty.call(platforms, platform);
  const key = valid ? (platform as Platform) : null;

  useEffect(() => {
    if (!key) return;
    let active = true;
    setOffersLoading(true);
    setOffersError("");
    fetch(API + "/offers?platform=" + encodeURIComponent(key) + "&page=" + page + "&pageSize=20", {
      credentials: "include",
    })
      .then(async (response) => {
        const data = (await response.json().catch(() => ({}))) as {
          offers?: Offer[];
          error?: string;
          pagination?: { totalPages?: number };
        };
        if (!response.ok) throw new Error(data.error ?? "Could not load offers.");
        if (active) {
          setOffers((current) =>
            page === 1 ? (data.offers ?? []) : [...current, ...(data.offers ?? [])],
          );
          setTotalPages(data.pagination?.totalPages ?? 1);
        }
      })
      .catch((reason: unknown) => {
        if (active) setOffersError(reason instanceof Error ? reason.message : "Request failed.");
      })
      .finally(() => {
        if (active) setOffersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [key, page, reloadOffers]);

  if (!key) {
    return (
      <main className="mx-auto max-w-2xl p-8 text-white">
        Platform not found.{" "}
        <a className="underline" href="/">
          Back
        </a>
      </main>
    );
  }

  const item = platforms[key];
  const ar = lang === "ar";
  const platformName = (value: string) => platforms[value as Platform]?.en ?? value;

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
      setTitle("");
      setDescription("");
      setIdentifier("");
      setAccepted(false);
      setPage(1);
      setReloadOffers((value) => value + 1);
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
      <section className="mb-6 rounded-2xl border border-slate-700 bg-slate-900 p-6">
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
              maxLength={1700}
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
              maxLength={100}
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
      <section className="rounded-2xl border border-slate-700 bg-slate-900 p-6">
        <h2 className="mb-4 text-xl font-bold">{ar ? "العروض المنشورة" : "Published offers"}</h2>
        {offersLoading ? (
          <p className="text-sm text-slate-400">
            {ar ? "جارٍ تحميل العروض..." : "Loading offers..."}
          </p>
        ) : offersError ? (
          <p role="alert" className="text-sm text-red-300">
            {offersError}
          </p>
        ) : offers.length ? (
          <ul className="space-y-3">
            {offers.map((offer) => (
              <li key={offer.id} className="rounded-xl border border-slate-700 bg-slate-800 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="font-bold">{offer.title}</h3>
                  <span className="text-xs text-cyan-300">
                    {offer.desiredPlatform
                      ? (ar ? "يريد: " : "Wants: ") + platformName(offer.desiredPlatform)
                      : ar
                        ? "بدون منصة مطلوبة"
                        : "No desired platform"}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-300">
                  {offer.description}
                </p>
                <p className="mt-3 text-xs text-slate-400">
                  {offer.owner.profile?.displayName ?? "CHANGE V user"} ·{" "}
                  {new Date(offer.createdAt).toLocaleDateString(ar ? "ar" : "en")}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">
            {ar
              ? "لا توجد عروض منشورة لهذه المنصة بعد."
              : "No offers have been published for this platform yet."}
          </p>
        )}
        {!offersLoading && !offersError && page < totalPages && (
          <button
            type="button"
            onClick={() => setPage((current) => current + 1)}
            className="mt-4 rounded-xl border border-slate-600 px-4 py-2 text-sm font-semibold hover:border-cyan-300"
          >
            {ar ? "تحميل المزيد" : "Load more"}
          </button>
        )}
      </section>
    </main>
  );
}
