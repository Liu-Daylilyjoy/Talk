export const MAX_USERNAME_LENGTH = 24;
export const MAX_ROOM_NAME_LENGTH = 40;
export const MAX_MESSAGE_LENGTH = 300;
export const MESSAGE_HISTORY_LIMIT = 50;

export type Room = {
  id: string;
  name: string;
  createdAt: string;
  lastMessageAt: string;
};

export type Message = {
  id: string;
  roomId: string;
  username: string;
  content: string;
  createdAt: string;
};

export type RoomRow = {
  id: string;
  name: string;
  normalized_name: string;
  created_at: string;
  last_message_at: string;
};

export type MessageRow = {
  id: string;
  room_id: string;
  username: string;
  content: string;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      rooms: {
        Row: RoomRow;
        Insert: {
          id?: string;
          name: string;
          last_message_at?: string;
        };
        Update: {
          last_message_at?: string;
          name?: string;
        };
        Relationships: [];
      };
      messages: {
        Row: MessageRow;
        Insert: {
          id?: string;
          room_id: string;
          username: string;
          content: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          room_id?: string;
          username?: string;
          content?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "messages_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export function sanitizeValue(value: string) {
  return value.trim();
}

export function getUserValidationError(value: string) {
  const sanitized = sanitizeValue(value);

  if (!sanitized) {
    return "用户名不能为空。";
  }

  if (sanitized.length > MAX_USERNAME_LENGTH) {
    return `用户名不能超过 ${MAX_USERNAME_LENGTH} 个字符。`;
  }

  return "";
}

export function getRoomValidationError(value: string) {
  const sanitized = sanitizeValue(value);

  if (!sanitized) {
    return "房间名不能为空。";
  }

  if (sanitized.length > MAX_ROOM_NAME_LENGTH) {
    return `房间名不能超过 ${MAX_ROOM_NAME_LENGTH} 个字符。`;
  }

  return "";
}

export function getMessageValidationError(value: string) {
  const sanitized = sanitizeValue(value);

  if (!sanitized) {
    return "消息内容不能为空。";
  }

  if (sanitized.length > MAX_MESSAGE_LENGTH) {
    return `消息不能超过 ${MAX_MESSAGE_LENGTH} 个字符。`;
  }

  return "";
}

export function normalizeRoomName(value: string) {
  return sanitizeValue(value).toLocaleLowerCase("zh-CN");
}

export function mapRoom(row: RoomRow): Room {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    lastMessageAt: row.last_message_at,
  };
}

export function mapMessage(row: MessageRow): Message {
  return {
    id: row.id,
    roomId: row.room_id,
    username: row.username,
    content: row.content,
    createdAt: row.created_at,
  };
}

export function sortRoomsByActivity(rooms: Room[]) {
  return [...rooms].sort((left, right) => {
    return new Date(right.lastMessageAt).getTime() - new Date(left.lastMessageAt).getTime();
  });
}

export function dedupeMessages(current: Message[], incoming: Message[]) {
  const byId = new Map<string, Message>();

  for (const message of [...current, ...incoming]) {
    byId.set(message.id, message);
  }

  return [...byId.values()].sort((left, right) => {
    return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
  });
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}
