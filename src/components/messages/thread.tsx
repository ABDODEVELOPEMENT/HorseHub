"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { inputClass } from "@/components/forms/field";
import { useMember } from "@/components/member/member-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import type { MessageView } from "@/server/services/messaging";

type Page = { items: MessageView[]; nextCursor: string | null };
/** A message that is on its way, or that could not be sent. */
type Outgoing = { clientId: string; body: string; createdAt: string; error: string | null };

const STATUS_LABEL = { sent: "Sent", delivered: "Delivered", read: "Read" } as const;

async function api<T>(path: string, init?: { method: "POST"; body?: unknown }): Promise<{ data: T; nextCursor: string | null }> {
  const res = await fetch(`/api/v1${path}`, {
    cache: "no-store",
    // keepalive: a message still arrives when the member leaves the page right after sending it.
    ...(init ? { method: init.method, keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body ?? {}) } : {}),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error?.message ?? "We couldn't reach HorseHub. Check your connection and try again.");
  return { data: body.data, nextCursor: body.meta?.nextCursor ?? null };
}

/** Newer copies win, and every message appears once, oldest first. */
function merge(current: MessageView[], incoming: MessageView[]): MessageView[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** One conversation: live messages, delivery status, earlier messages and the reply box. */
export function Thread({ conversationId, otherName, canReply, initial }: { conversationId: string; otherName: string; canReply: boolean; initial: Page }) {
  const onEvent = useMember()?.onEvent;
  const [messages, setMessages] = useState(initial.items);
  const [olderCursor, setOlderCursor] = useState(initial.nextCursor);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const base = `/conversations/${conversationId}`;

  const refresh = useCallback(async () => {
    try {
      const { data } = await api<MessageView[]>(`${base}/messages?limit=50`);
      setMessages((current) => merge(current, data));
    } catch {
      // The next event or page load brings it.
    }
  }, [base]);

  useEffect(() => {
    if (!onEvent) return;
    return onEvent((event) => {
      if (event.type === "resync" || ((event.type === "message.created" || event.type === "message.receipt") && event.conversationId === conversationId)) void refresh();
      if (event.type === "session.ended") setNotice("You've been signed out. Sign in again to continue this conversation.");
    });
  }, [onEvent, conversationId, refresh]);

  // Read once it is actually on screen, not when the page is only prefetched or in a background tab.
  const lastUnread = messages.findLast((m) => !m.mine && m.status !== "read")?.id;
  useEffect(() => {
    if (!lastUnread) return;
    const mark = () => {
      if (document.visibilityState === "visible") void api(`${base}/read`, { method: "POST" }).then(refresh, () => {});
    };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [lastUnread, base, refresh]);

  const count = messages.length + outgoing.length;
  const newestId = messages.at(-1)?.id;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) firstRender.current = false;
    else end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [newestId, outgoing.length]);

  const loadOlder = async () => {
    if (!olderCursor) return;
    setLoadingOlder(true);
    try {
      const { data, nextCursor } = await api<MessageView[]>(`${base}/messages?before=${olderCursor}`);
      setMessages((current) => merge(current, data));
      setOlderCursor(nextCursor);
      setNotice(null);
    } catch (err) {
      setNotice((err as Error).message);
    } finally {
      setLoadingOlder(false);
    }
  };

  const deliver = async (item: Outgoing) => {
    setOutgoing((list) => [...list.filter((o) => o.clientId !== item.clientId), { ...item, error: null }]);
    try {
      const { data } = await api<MessageView>(`${base}/messages`, { method: "POST", body: { body: item.body, clientId: item.clientId } });
      setMessages((current) => merge(current, [data]));
      setOutgoing((list) => list.filter((o) => o.clientId !== item.clientId));
    } catch (err) {
      setOutgoing((list) => list.map((o) => (o.clientId === item.clientId ? { ...o, error: (err as Error).message } : o)));
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (body.length < 2) return;
    setText("");
    void deliver({ clientId: newId(), body, createdAt: new Date().toISOString(), error: null });
  };

  // The live copy can arrive before our own request has answered; show it once.
  const stored = new Set(messages.map((m) => m.clientId));
  const pending = outgoing.filter((o) => !stored.has(o.clientId));

  return (
    <>
      {olderCursor && (
        <p className="mt-6 text-center">
          <button type="button" onClick={loadOlder} disabled={loadingOlder} className="text-[0.7rem] uppercase tracking-[0.2em] text-gold hover:text-gold-soft disabled:opacity-60">
            {loadingOlder ? "Loading…" : "Show earlier messages"}
          </button>
        </p>
      )}
      {notice && <p role="alert" className="mt-6 text-center text-xs text-red-300">{notice}</p>}

      <ol aria-label="Messages" aria-live="polite" aria-relevant="additions" data-count={count} className="mt-8 space-y-4">
        {messages.map((m) => (
          <Bubble key={m.id} mine={m.mine} body={m.body}>
            {m.mine ? "You" : otherName} · <time dateTime={m.createdAt}>{formatDateTime(m.createdAt)}</time>
            {m.mine && <> · <span>{STATUS_LABEL[m.status]}</span></>}
          </Bubble>
        ))}
        {pending.map((o) => (
          <Bubble key={o.clientId} mine body={o.body} faded={!o.error}>
            {o.error ? (
              <span role="alert" className="normal-case tracking-normal text-red-300">
                Not sent. {o.error}{" "}
                <button type="button" onClick={() => void deliver(o)} className="text-gold underline underline-offset-4">Try again</button>{" "}
                <button type="button" onClick={() => setOutgoing((list) => list.filter((x) => x.clientId !== o.clientId))} className="text-mute-2 underline underline-offset-4">Discard</button>
              </span>
            ) : (
              "You · Sending…"
            )}
          </Bubble>
        ))}
      </ol>
      <div ref={end} />

      <div className="mt-8 border-t border-line pt-6">
        {canReply ? (
          <form className="mt-5 space-y-3" onSubmit={send}>
            <label htmlFor={`reply-${conversationId}`} className="sr-only">Your reply</label>
            <textarea id={`reply-${conversationId}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} className={inputClass} placeholder="Write a reply…" maxLength={2000} />
            <Button type="submit" size="sm" disabled={text.trim().length < 2}>Send reply</Button>
          </form>
        ) : (
          <p className="text-sm text-mute-2">This member&apos;s account is no longer active, so replies are closed.</p>
        )}
      </div>
    </>
  );
}

function Bubble({ mine, body, faded, children }: { mine: boolean; body: string; faded?: boolean; children: React.ReactNode }) {
  return (
    <li className={cn("max-w-[85%] px-4 py-3 text-sm leading-relaxed", mine ? "ml-auto bg-gold/10 text-bone" : "bg-ink-2 text-bone/90", faded && "opacity-70")}>
      <p className="whitespace-pre-line break-words">{body}</p>
      <p className="mt-2 text-[0.65rem] uppercase tracking-[0.16em] text-mute">{children}</p>
    </li>
  );
}

/** `crypto.randomUUID` exists only on https and localhost; this also works when testing over a local network address. */
function newId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((n) => n.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
