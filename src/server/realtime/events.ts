/** Events pushed to a member's open pages. They are hints: the page then reads the real data through the API. */
export type RealtimeEvent =
  | { type: "message.created"; conversationId: string; messageId: string; senderId: string }
  | { type: "message.receipt"; conversationId: string; kind: "delivered" | "read"; readerId: string }
  | { type: "notification.created"; notificationId: string }
  | { type: "notification.read" }
  /** The server lost its event feed for a moment; reload anything that might have changed. */
  | { type: "resync" }
  /** The account was suspended or signed out everywhere; the stream closes after this. */
  | { type: "session.ended" };
