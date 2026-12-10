"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

const API = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000").replace(/\/$/, "");

type Person = { id: string; profile: { displayName: string; avatarUrl?: string | null } | null };
type Offer = {
  id: string;
  title: string;
  platform: string;
  owner: { id: string; profile: { displayName: string } | null };
};
type FriendRequest = { id: string; sender?: Person; recipient?: Person };
type Proposal = {
  id: string;
  status: string;
  conversationId?: string | null;
  sender?: Person;
  recipient?: Person;
  senderOffer: { title: string; platform: string };
  recipientOffer?: { title: string; platform: string } | null;
};
type Message = { id: string; senderId: string; body: string; createdAt: string };
type NotificationItem = {
  id: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
};

export function Dashboard() {
  const [lang, setLang] = useState<"en" | "ar">("ar");
  const [me, setMe] = useState<Person | null>(null);
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<Person[]>([]);
  const [friends, setFriends] = useState<Person[]>([]);
  const [blocks, setBlocks] = useState<Person[]>([]);
  const [incoming, setIncoming] = useState<FriendRequest[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequest[]>([]);
  const [proposalsIn, setProposalsIn] = useState<Proposal[]>([]);
  const [proposalsOut, setProposalsOut] = useState<Proposal[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [reportTarget, setReportTarget] = useState<{
    type: "USER" | "OFFER";
    id: string;
    label: string;
  } | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [reportDetails, setReportDetails] = useState("");
  const [selectedFriend, setSelectedFriend] = useState("");
  const [selectedOffer, setSelectedOffer] = useState("");
  const [offerTitle, setOfferTitle] = useState("");
  const [offerDescription, setOfferDescription] = useState("");
  const [offerPlatform, setOfferPlatform] = useState("efootball");
  const [platformIdentifier, setPlatformIdentifier] = useState("");
  const [desiredPlatform, setDesiredPlatform] = useState("");
  const [termsAcknowledged, setTermsAcknowledged] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ar = lang === "ar";

  const t = useMemo(
    () =>
      ar
        ? {
            title: "مجتمع CHANGE V",
            subtitle: "اكتشف الأصدقاء وتواصل معهم بأمان.",
            search: "ابحث عن مستخدم بالاسم",
            find: "بحث",
            add: "إرسال طلب صداقة",
            friends: "الأصدقاء",
            removeFriend: "إزالة الصديق",
            block: "حظر",
            blockedUsers: "المستخدمون المحظورون",
            unblock: "إلغاء الحظر",
            incoming: "طلبات واردة",
            outgoing: "طلبات مرسلة",
            accept: "قبول",
            decline: "رفض",
            proposals: "عروض التبادل الخاصة",
            createOffer: "نشر عرض عام",
            offerTitle: "عنوان العرض",
            offerDescription: "صف العرض",
            platform: "المنصة",
            desiredPlatform: "المنصة المطلوبة (اختياري)",
            platformIdentifier: "معرّف الحساب العام",
            platformIdentifierHint:
              "أدخل اسم المستخدم أو معرّف اللاعب العام فقط، دون بريد الدخول أو كلمة المرور.",
            publish: "نشر العرض",
            publicOffers: "العروض العامة",
            terms: "أفهم شروط المنصة وأن الإعلان لا يثبت ملكية الحساب.",
            sendProposal: "إرسال عرض لصديق",
            chooseFriend: "اختر صديقاً",
            chooseOffer: "اختر عرضك المنشور",
            send: "إرسال العرض",
            received: "العروض الواردة",
            sent: "العروض المرسلة",
            openChat: "فتح المحادثة",
            chat: "المحادثة الخاصة",
            write: "اكتب رسالة...",
            sendMessage: "إرسال",
            login: "سجّل الدخول للوصول إلى حسابك.",
            loading: "جارٍ التحميل...",
            noItems: "لا توجد عناصر حالياً.",
            safety:
              "لا تشارك كلمات مرور أو رموز تحقق أو بيانات استرجاع لأي منصة خارجية. تأكد من شروط كل منصة قبل أي تبادل.",
            logout: "تسجيل الخروج",
            pending: "قيد الانتظار",
            accepted: "مقبول",
            declined: "مرفوض",
            notifications: "الإشعارات",
            markRead: "تحديد كمقروء",
            report: "إبلاغ",
            reportTitle: "إرسال بلاغ",
            reportReason: "سبب البلاغ",
            reportDetails: "تفاصيل إضافية (اختياري)",
            submitReport: "إرسال البلاغ",
            cancel: "إلغاء",
          }
        : {
            title: "CHANGE V community",
            subtitle: "Discover friends and connect safely.",
            search: "Search users by display name",
            find: "Search",
            add: "Send friend request",
            friends: "Friends",
            removeFriend: "Remove friend",
            block: "Block",
            blockedUsers: "Blocked users",
            unblock: "Unblock",
            incoming: "Incoming requests",
            outgoing: "Sent requests",
            accept: "Accept",
            decline: "Decline",
            proposals: "Private exchange proposals",
            createOffer: "Publish a public offer",
            offerTitle: "Offer title",
            offerDescription: "Describe your offer",
            platform: "Platform",
            desiredPlatform: "Desired platform (optional)",
            platformIdentifier: "Public account identifier",
            platformIdentifierHint:
              "Enter only a public username or player ID — never a login email or password.",
            publish: "Publish offer",
            publicOffers: "Public offers",
            terms: "I understand platform rules and that listings do not prove ownership.",
            sendProposal: "Send a proposal to a friend",
            chooseFriend: "Choose a friend",
            chooseOffer: "Choose your published offer",
            send: "Send proposal",
            received: "Received proposals",
            sent: "Sent proposals",
            openChat: "Open conversation",
            chat: "Private conversation",
            write: "Write a message...",
            sendMessage: "Send",
            login: "Sign in to access your account.",
            loading: "Loading...",
            noItems: "Nothing here yet.",
            safety:
              "Never share external passwords, verification codes, or recovery details. Check each platform's rules before any exchange.",
            logout: "Sign out",
            pending: "Pending",
            accepted: "Accepted",
            declined: "Declined",
            notifications: "Notifications",
            markRead: "Mark as read",
            report: "Report",
            reportTitle: "Submit a report",
            reportReason: "Reason for report",
            reportDetails: "Additional details (optional)",
            submitReport: "Submit report",
            cancel: "Cancel",
          },
    [ar],
  );

  const call = useCallback(async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
    const response = await fetch(API + path, {
      ...init,
      credentials: "include",
      headers: { "content-type": "application/json", ...(init.headers ?? {}) },
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "Request failed.");
    return data;
  }, []);

  const refresh = useCallback(async () => {
    const [meData, friendData, requestData, proposalData, offerData, notificationData, blockData] =
      await Promise.all([
        call<{ user: Person }>("/auth/me"),
        call<{ friends: Person[] }>("/friends"),
        call<{ incoming: FriendRequest[]; outgoing: FriendRequest[] }>("/friend-requests"),
        call<{ incoming: Proposal[]; outgoing: Proposal[] }>("/exchange-proposals"),
        call<{ offers: Offer[] }>("/offers?page=1&pageSize=50"),
        call<{ notifications: NotificationItem[]; unreadCount: number }>("/notifications"),
        call<{ blocks: Person[] }>("/blocks"),
      ]);
    setMe(meData.user);
    setFriends(friendData.friends);
    setIncoming(requestData.incoming);
    setOutgoing(requestData.outgoing);
    setProposalsIn(proposalData.incoming);
    setProposalsOut(proposalData.outgoing);
    setOffers(offerData.offers);
    setNotifications(notificationData.notifications);
    setUnreadCount(notificationData.unreadCount);
    setBlocks(blockData.blocks);
  }, [call]);

  useEffect(() => {
    void refresh().catch((reason: unknown) =>
      setError(reason instanceof Error ? reason.message : "Unable to load account."),
    );
  }, [refresh]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  async function search(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      const result = await call<{ users: Person[] }>("/users?q=" + encodeURIComponent(query));
      setUsers(result.users);
    });
  }

  async function sendFriend(id: string) {
    await run(async () => {
      await call("/friend-requests", { method: "POST", body: JSON.stringify({ recipientId: id }) });
      setNotice(ar ? "تم إرسال طلب الصداقة." : "Friend request sent.");
      await refresh();
    });
  }

  async function blockUser(id: string) {
    await run(async () => {
      await call("/blocks", { method: "POST", body: JSON.stringify({ userId: id }) });
      setNotice(
        ar
          ? "تم حظر المستخدم وإغلاق المحادثات. يمكنك إلغاء الحظر من القائمة."
          : "User blocked and conversations closed. You can unblock them from the list.",
      );
      setUsers((current) => current.filter((person) => person.id !== id));
      await refresh();
    });
  }

  async function unblockUser(id: string) {
    await run(async () => {
      await call("/blocks/" + id, { method: "DELETE" });
      setNotice(ar ? "تم إلغاء الحظر." : "User unblocked.");
      await refresh();
    });
  }

  async function removeFriend(id: string) {
    await run(async () => {
      await call("/friends/" + id, { method: "DELETE" });
      await refresh();
    });
  }

  async function decideFriend(id: string, accept: boolean) {
    await run(async () => {
      await call("/friend-requests/" + id + (accept ? "/accept" : "/decline"), { method: "POST" });
      await refresh();
    });
  }

  async function createOffer(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      await call("/offers", {
        method: "POST",
        body: JSON.stringify({
          platform: offerPlatform,
          ...(desiredPlatform ? { desiredPlatform } : {}),
          title: offerTitle,
          description: [
            offerDescription.trim(),
            platformIdentifier.trim()
              ? `${ar ? "المعرّف العام" : "Public identifier"}: ${platformIdentifier.trim()}`
              : "",
          ]
            .filter(Boolean)
            .join("\n\n"),
          termsAcknowledged,
        }),
      });
      setOfferTitle("");
      setOfferDescription("");
      setPlatformIdentifier("");
      setDesiredPlatform("");
      setTermsAcknowledged(false);
      setNotice(ar ? "تم نشر العرض." : "Offer published.");
      await refresh();
    });
  }

  async function sendProposal(event: FormEvent) {
    event.preventDefault();
    await run(async () => {
      await call("/exchange-proposals", {
        method: "POST",
        body: JSON.stringify({ recipientId: selectedFriend, senderOfferId: selectedOffer }),
      });
      setNotice(ar ? "تم إرسال العرض الخاص." : "Private proposal sent.");
      await refresh();
    });
  }

  async function decideProposal(id: string, accept: boolean) {
    await run(async () => {
      const result = await call<{ conversation?: { id: string } }>(
        "/exchange-proposals/" + id + (accept ? "/accept" : "/decline"),
        { method: "POST" },
      );
      if (result.conversation) {
        setConversationId(result.conversation.id);
        await loadMessages(result.conversation.id);
      }
      await refresh();
    });
  }

  async function loadMessages(id: string) {
    const result = await call<{ messages: Message[] }>("/conversations/" + id + "/messages");
    setMessages(result.messages);
    setConversationId(id);
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!conversationId || !message.trim()) return;
    await run(async () => {
      await call("/conversations/" + conversationId + "/messages", {
        method: "POST",
        body: JSON.stringify({ body: message.trim() }),
      });
      setMessage("");
      await loadMessages(conversationId);
    });
  }

  async function markNotificationRead(id: string) {
    await run(async () => {
      await call("/notifications/" + id + "/read", { method: "PATCH" });
      await refresh();
    });
  }

  async function submitReport(event: FormEvent) {
    event.preventDefault();
    if (!reportTarget) return;
    await run(async () => {
      await call("/reports", {
        method: "POST",
        body: JSON.stringify({
          targetType: reportTarget.type,
          targetId: reportTarget.id,
          reason: reportReason,
          ...(reportDetails.trim() ? { details: reportDetails.trim() } : {}),
        }),
      });
      setReportTarget(null);
      setReportReason("");
      setReportDetails("");
      setNotice(ar ? "تم إرسال البلاغ للمراجعة." : "Report submitted for review.");
    });
  }

  async function logout() {
    await run(async () => {
      await call("/auth/logout", { method: "POST" });
      window.location.href = "/auth/login";
    });
  }

  const myOffers = offers.filter((offer) => offer.owner.id === me?.id);
  const proposalStatusLabel = (status: string) =>
    status === "PENDING" ? t.pending : status === "ACCEPTED" ? t.accepted : t.declined;
  const display = (person?: Person) => person?.profile?.displayName ?? "CHANGE V user";
  const section = "rounded-2xl border border-slate-700 bg-slate-900/80 p-5";
  const button =
    "rounded-xl bg-cyan-400 px-3 py-2 text-sm font-bold text-slate-950 disabled:opacity-50";
  const secondary =
    "rounded-xl border border-slate-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";

  if (!me)
    return (
      <main className="mx-auto max-w-3xl p-8 text-white">
        <p>{error || t.loading}</p>
        <a className="mt-4 inline-block text-cyan-300 underline" href="/auth/login">
          {t.login}
        </a>
      </main>
    );

  return (
    <main
      dir={ar ? "rtl" : "ltr"}
      className="mx-auto min-h-screen max-w-6xl px-4 py-8 text-white sm:px-6"
    >
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black tracking-[.35em] text-cyan-300">CHANGE V</p>
          <h1 className="mt-2 text-3xl font-black">{t.title}</h1>
          <p className="mt-1 text-sm text-slate-400">{t.subtitle}</p>
        </div>
        <div className="flex gap-2">
          <button className={secondary} onClick={() => setLang(ar ? "en" : "ar")}>
            {ar ? "English" : "العربية"}
          </button>
          <button className={secondary} onClick={() => void logout()}>
            {t.logout}
          </button>
        </div>
      </header>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-red-800 bg-red-950/40 p-3 text-sm text-red-200"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-200"
        >
          {notice}
        </p>
      )}
      {reportTarget && (
        <section className={section + " mb-5"}>
          <h2 className="mb-3 text-xl font-bold">
            {t.reportTitle}: {reportTarget.label}
          </h2>
          <form onSubmit={submitReport} className="space-y-3">
            <input
              required
              minLength={3}
              maxLength={120}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
              placeholder={t.reportReason}
            />
            <textarea
              maxLength={2000}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
              placeholder={t.reportDetails}
            />
            <div className="flex gap-2">
              <button disabled={busy} className={button}>
                {t.submitReport}
              </button>
              <button
                type="button"
                disabled={busy}
                className={secondary}
                onClick={() => setReportTarget(null)}
              >
                {t.cancel}
              </button>
            </div>
          </form>
        </section>
      )}
      <section className={section + " mb-5"}>
        <h2 className="mb-4 text-xl font-bold">
          {t.notifications} ({unreadCount})
        </h2>
        {notifications.length ? (
          <ul className="space-y-2">
            {notifications.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl bg-slate-800 p-3"
              >
                <div>
                  <p className="font-semibold">{item.title}</p>
                  <p className="text-sm text-slate-300">{item.body}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString(ar ? "ar" : "en")}
                  </p>
                </div>
                {!item.readAt && (
                  <button
                    disabled={busy}
                    className={secondary}
                    onClick={() => void markNotificationRead(item.id)}
                  >
                    {t.markRead}
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">{t.noItems}</p>
        )}
      </section>
      <section className={section + " mb-5"}>
        <h2 className="mb-3 text-xl font-bold">{ar ? "صفحات المنصات" : "Platform pages"}</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["efootball", "eFootball"],
            ["freefire", "Free Fire"],
            ["tiktok", "TikTok"],
            ["instagram", "Instagram"],
            ["facebook", "Facebook"],
          ].map(([slug, label]) => (
            <a
              key={slug}
              href={"/platforms/" + slug}
              className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-3 text-center font-semibold hover:border-cyan-300"
            >
              {label}
            </a>
          ))}
        </div>
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.search}</h2>
          <form onSubmit={search} className="flex gap-2">
            <input
              minLength={2}
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-950 px-3 py-2"
              placeholder={t.search}
            />
            <button disabled={busy} className={button}>
              {t.find}
            </button>
          </form>
          <ul className="mt-4 space-y-3">
            {users.map((user) => (
              <li
                key={user.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-slate-800 p-3"
              >
                <span>{display(user)}</span>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    onClick={() => void sendFriend(user.id)}
                    className={button}
                  >
                    {t.add}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      setReportTarget({ type: "USER", id: user.id, label: display(user) })
                    }
                    className={secondary}
                  >
                    {t.report}
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => void blockUser(user.id)}
                    className={secondary}
                  >
                    {t.block}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {users.length === 0 && <p className="mt-3 text-sm text-slate-500">{t.noItems}</p>}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.createOffer}</h2>
          <form onSubmit={createOffer} className="space-y-3">
            <input
              required
              minLength={3}
              maxLength={120}
              value={offerTitle}
              onChange={(e) => setOfferTitle(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
              placeholder={t.offerTitle}
            />
            <textarea
              required
              minLength={10}
              maxLength={1800}
              value={offerDescription}
              onChange={(e) => setOfferDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
              placeholder={t.offerDescription}
            />
            <label className="block text-sm">
              {offerPlatform === "efootball"
                ? ar
                  ? "معرّف لاعب eFootball"
                  : "eFootball Player ID"
                : offerPlatform === "freefire"
                  ? ar
                    ? "معرّف لاعب Free Fire (UID)"
                    : "Free Fire Player UID"
                  : offerPlatform === "tiktok"
                    ? ar
                      ? "اسم مستخدم TikTok العام"
                      : "Public TikTok username"
                    : offerPlatform === "instagram"
                      ? ar
                        ? "اسم مستخدم Instagram العام"
                        : "Public Instagram username"
                      : ar
                        ? "رابط الملف العام على Facebook"
                        : "Public Facebook profile URL"}
              <input
                required
                minLength={2}
                maxLength={120}
                value={platformIdentifier}
                onChange={(e) => setPlatformIdentifier(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
                placeholder={
                  offerPlatform === "efootball"
                    ? "eFootball Player ID"
                    : offerPlatform === "freefire"
                      ? "Free Fire UID"
                      : "@username or public profile URL"
                }
              />
              <span className="mt-1 block text-xs text-amber-200">{t.platformIdentifierHint}</span>
            </label>
            <label className="block text-sm">
              {t.platform}
              <select
                value={offerPlatform}
                onChange={(e) => setOfferPlatform(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
              >
                <option value="efootball">eFootball</option>
                <option value="freefire">Free Fire</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="facebook">Facebook</option>
              </select>
            </label>
            <label className="block text-sm">
              {t.desiredPlatform}
              <select
                value={desiredPlatform}
                onChange={(e) => setDesiredPlatform(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
              >
                <option value="">—</option>
                <option value="efootball">eFootball</option>
                <option value="freefire">Free Fire</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="facebook">Facebook</option>
              </select>
            </label>
            <label className="flex items-start gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={termsAcknowledged}
                onChange={(e) => setTermsAcknowledged(e.target.checked)}
              />
              {t.terms}
            </label>
            <button disabled={busy || !termsAcknowledged} className={button}>
              {t.publish}
            </button>
          </form>
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.publicOffers}</h2>
          {offers.length ? (
            <ul className="space-y-2">
              {offers.map((offer) => (
                <li
                  key={offer.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-slate-800 p-3"
                >
                  <div>
                    <p className="font-semibold">{offer.title}</p>
                    <p className="text-xs text-slate-400">
                      {offer.owner.profile?.displayName ?? "CHANGE V user"} · {offer.platform}
                    </p>
                  </div>
                  {offer.owner.id !== me.id && (
                    <button
                      disabled={busy}
                      className={secondary}
                      onClick={() =>
                        setReportTarget({ type: "OFFER", id: offer.id, label: offer.title })
                      }
                    >
                      {t.report}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">
            {t.friends} ({friends.length})
          </h2>
          {friends.length ? (
            <ul className="space-y-2">
              {friends.map((friend) => (
                <li
                  key={friend.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-800 p-3"
                >
                  <span>{display(friend)}</span>
                  <button
                    type="button"
                    disabled={busy}
                    className={secondary}
                    onClick={() => void removeFriend(friend.id)}
                  >
                    {t.removeFriend}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className={secondary}
                    onClick={() => void blockUser(friend.id)}
                  >
                    {t.block}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">
            {t.blockedUsers} ({blocks.length})
          </h2>
          {blocks.length ? (
            <ul className="space-y-2">
              {blocks.map((person) => (
                <li
                  key={person.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-slate-800 p-3"
                >
                  <span>{display(person)}</span>
                  <button
                    type="button"
                    disabled={busy}
                    className={secondary}
                    onClick={() => void unblockUser(person.id)}
                  >
                    {t.unblock}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.incoming}</h2>
          {incoming.length ? (
            incoming.map((item) => (
              <div
                key={item.id}
                className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-800 p-3"
              >
                <span>{display(item.sender)}</span>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() => void decideFriend(item.id, true)}
                  >
                    {t.accept}
                  </button>
                  <button
                    disabled={busy}
                    className={secondary}
                    onClick={() => void decideFriend(item.id, false)}
                  >
                    {t.decline}
                  </button>
                </div>
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.outgoing}</h2>
          {outgoing.length ? (
            outgoing.map((item) => (
              <p key={item.id} className="mb-2 rounded-xl bg-slate-800 p-3">
                {display(item.recipient)} — {t.pending}
              </p>
            ))
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.sendProposal}</h2>
          <form onSubmit={sendProposal} className="space-y-3">
            <select
              required
              value={selectedFriend}
              onChange={(e) => setSelectedFriend(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
            >
              <option value="">{t.chooseFriend}</option>
              {friends.map((friend) => (
                <option key={friend.id} value={friend.id}>
                  {display(friend)}
                </option>
              ))}
            </select>
            <select
              required
              value={selectedOffer}
              onChange={(e) => setSelectedOffer(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 p-3"
            >
              <option value="">{t.chooseOffer}</option>
              {myOffers.map((offer) => (
                <option key={offer.id} value={offer.id}>
                  {offer.title} ({offer.platform})
                </option>
              ))}
            </select>
            <button disabled={busy || !friends.length || !myOffers.length} className={button}>
              {t.send}
            </button>
            {!myOffers.length && (
              <p className="text-xs text-amber-200">
                {ar
                  ? "انشر عرضاً أولاً حتى تتمكن من اقتراح تبادل."
                  : "Publish an offer first to send a proposal."}
              </p>
            )}
          </form>
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.received}</h2>
          {proposalsIn.length ? (
            proposalsIn.map((proposal) => (
              <div key={proposal.id} className="mb-3 rounded-xl bg-slate-800 p-3">
                <p className="font-semibold">
                  {display(proposal.sender)} · {proposal.senderOffer.title}
                </p>
                <p className="my-2 text-xs text-slate-400">
                  {proposalStatusLabel(proposal.status)}
                </p>
                {proposal.status === "ACCEPTED" && proposal.conversationId && (
                  <button
                    className={secondary}
                    onClick={() => void run(() => loadMessages(proposal.conversationId!))}
                  >
                    {t.openChat}
                  </button>
                )}
                {proposal.status === "PENDING" && (
                  <div className="flex gap-2">
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() => void decideProposal(proposal.id, true)}
                    >
                      {t.accept}
                    </button>
                    <button
                      className={secondary}
                      disabled={busy}
                      onClick={() => void decideProposal(proposal.id, false)}
                    >
                      {t.decline}
                    </button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.sent}</h2>
          {proposalsOut.length ? (
            proposalsOut.map((proposal) => (
              <p key={proposal.id} className="mb-2 rounded-xl bg-slate-800 p-3">
                {display(proposal.recipient)} · {proposal.senderOffer.title} ·{" "}
                {proposalStatusLabel(proposal.status)}{" "}
                {proposal.status === "ACCEPTED" && proposal.conversationId && (
                  <button
                    className={secondary}
                    onClick={() => void loadMessages(proposal.conversationId!)}
                  >
                    {t.openChat}
                  </button>
                )}
              </p>
            ))
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
        <section className={section}>
          <h2 className="mb-4 text-xl font-bold">{t.chat}</h2>
          {conversationId ? (
            <>
              <div className="mb-3 max-h-64 space-y-2 overflow-y-auto">
                {messages.map((item) => (
                  <p key={item.id} className="rounded-xl bg-slate-800 p-3 text-sm">
                    {item.body}
                  </p>
                ))}
              </div>
              <form onSubmit={sendMessage} className="flex gap-2">
                <input
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-600 bg-slate-950 p-2"
                  placeholder={t.write}
                />
                <button disabled={busy} className={button}>
                  {t.sendMessage}
                </button>
              </form>
            </>
          ) : (
            <p className="text-sm text-slate-500">{t.noItems}</p>
          )}
        </section>
      </div>
      <p className="mt-6 rounded-xl border border-amber-800/60 bg-amber-950/30 p-4 text-sm text-amber-100">
        {t.safety}
      </p>
    </main>
  );
}
