import { describe, expect, it } from "vitest";

import {
  MAX_MESSAGE_LENGTH,
  MAX_ROOM_NAME_LENGTH,
  MAX_USERNAME_LENGTH,
  dedupeMessages,
  getMessageValidationError,
  getRoomValidationError,
  getUserValidationError,
  normalizeRoomName,
  sortRoomsByActivity,
  type Message,
  type Room,
} from "@/lib/chat";

describe("chat validation helpers", () => {
  it("rejects empty usernames", () => {
    expect(getUserValidationError("   ")).toBe("用户名不能为空。");
  });

  it("rejects overly long usernames", () => {
    expect(getUserValidationError("a".repeat(MAX_USERNAME_LENGTH + 1))).toContain("用户名不能超过");
  });

  it("rejects empty room names", () => {
    expect(getRoomValidationError("   ")).toBe("房间名不能为空。");
  });

  it("rejects overly long room names", () => {
    expect(getRoomValidationError("a".repeat(MAX_ROOM_NAME_LENGTH + 1))).toContain("房间名不能超过");
  });

  it("rejects empty messages", () => {
    expect(getMessageValidationError("   ")).toBe("消息内容不能为空。");
  });

  it("rejects overly long messages", () => {
    expect(getMessageValidationError("a".repeat(MAX_MESSAGE_LENGTH + 1))).toContain("消息不能超过");
  });

  it("normalizes room names by trimming and lowercasing", () => {
    expect(normalizeRoomName("  Design Review  ")).toBe("design review");
  });
});

describe("chat collection helpers", () => {
  it("sorts rooms by latest activity", () => {
    const rooms: Room[] = [
      {
        id: "room-1",
        name: "A",
        createdAt: "2026-03-06T10:00:00.000Z",
        lastMessageAt: "2026-03-06T10:01:00.000Z",
      },
      {
        id: "room-2",
        name: "B",
        createdAt: "2026-03-06T10:00:00.000Z",
        lastMessageAt: "2026-03-06T10:03:00.000Z",
      },
    ];

    expect(sortRoomsByActivity(rooms).map((room) => room.id)).toEqual(["room-2", "room-1"]);
  });

  it("dedupes message ids and keeps chronological order", () => {
    const existing: Message[] = [
      {
        id: "message-1",
        roomId: "room-1",
        username: "Joy",
        content: "hello",
        createdAt: "2026-03-06T10:00:00.000Z",
      },
    ];
    const incoming: Message[] = [
      {
        id: "message-1",
        roomId: "room-1",
        username: "Joy",
        content: "hello",
        createdAt: "2026-03-06T10:00:00.000Z",
      },
      {
        id: "message-2",
        roomId: "room-1",
        username: "Ming",
        content: "world",
        createdAt: "2026-03-06T10:01:00.000Z",
      },
    ];

    expect(dedupeMessages(existing, incoming).map((message) => message.id)).toEqual([
      "message-1",
      "message-2",
    ]);
  });
});
