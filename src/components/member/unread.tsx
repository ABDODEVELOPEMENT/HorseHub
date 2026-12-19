"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeEvent } from "@/server/realtime/events";
import { useMember } from "./member-provider";

/** Unread counters: the server's numbers first, then the live ones. */
export function useUnread(initial: { messages: number; notifications: number }) {
  const member = useMember();
  return member?.ready && member.signedIn ? member.unread : initial;
}

/** The dot on the account link in the header. */
export function AccountUnread({ initial }: { initial: { messages: number; notifications: number } }) {
  const { messages, notifications } = useUnread(initial);
  if (messages + notifications === 0) return null;
  return (
    <>
      <span className="absolute -right-1 -top-1 size-2 rounded-full bg-gold ring-2 ring-ink" aria-hidden />
      <span className="sr-only">({messages} unread {messages === 1 ? "message" : "messages"}, {notifications} {notifications === 1 ? "notification" : "notifications"})</span>
    </>
  );
}

/** " (3)" after the word Messages in the mobile menu. */
export function MessageCount({ initial }: { initial: number }) {
  const { messages } = useUnread({ messages: initial, notifications: 0 });
  return messages > 0 ? <> ({messages})</> : null;
}

/** Re-reads the current page's server data when one of these events arrives. */
export function RefreshOn({ events }: { events: RealtimeEvent["type"][] }) {
  const router = useRouter();
  const onEvent = useMember()?.onEvent;
  const wanted = useRef(events);
  useEffect(() => {
    if (!onEvent) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onEvent((event) => {
      if (!wanted.current.includes(event.type)) return;
      clearTimeout(timer);
      timer = setTimeout(() => router.refresh(), 250);
    });
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [onEvent, router]);
  return null;
}
