import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@supabase/supabase-js";

import {
  MESSAGE_HISTORY_LIMIT,
  getMessageValidationError,
  getRoomValidationError,
  mapMessage,
  mapRoom,
  normalizeRoomName,
  sanitizeValue,
  sortRoomsByActivity,
  type Database,
  type Message,
  type MessageRow,
} from "@/lib/chat";

let browserClient: SupabaseClient<Database> | null = null;

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function requireConfiguredValue(value: string | undefined, name: string) {
  if (!value) {
    throw new Error(`缺少环境变量 ${name}`);
  }

  return value;
}

export function getSupabaseBrowserClient() {
  if (!browserClient) {
    browserClient = createClient<Database>(
      requireConfiguredValue(supabaseUrl, "NEXT_PUBLIC_SUPABASE_URL"),
      requireConfiguredValue(supabaseAnonKey, "NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    );
  }

  return browserClient;
}

const ROOM_COLUMNS = "id,name,normalized_name,created_at,last_message_at";
const MESSAGE_COLUMNS = "id,room_id,username,content,created_at";

export async function fetchRooms() {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.from("rooms").select(ROOM_COLUMNS);

  if (error) {
    throw error;
  }

  return sortRoomsByActivity((data ?? []).map(mapRoom));
}

export async function fetchRoomById(roomId: string) {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client.from("rooms").select(ROOM_COLUMNS).eq("id", roomId).single();

  if (error) {
    throw error;
  }

  return mapRoom(data);
}

export async function ensureRoom(roomName: string) {
  const roomError = getRoomValidationError(roomName);
  if (roomError) {
    throw new Error(roomError);
  }

  const client = getSupabaseBrowserClient();
  const sanitizedName = sanitizeValue(roomName);
  const normalizedName = normalizeRoomName(roomName);
  const existing = await findRoomByNormalizedName(client, normalizedName);

  if (existing) {
    return existing;
  }

  const { data, error } = await client
    .from("rooms")
    .insert({ name: sanitizedName, last_message_at: new Date().toISOString() })
    .select(ROOM_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      const retryRoom = await findRoomByNormalizedName(client, normalizedName);

      if (retryRoom) {
        return retryRoom;
      }
    }

    throw error;
  }

  return mapRoom(data);
}

export async function fetchMessages(roomId: string) {
  const client = getSupabaseBrowserClient();
  const { data, error } = await client
    .from("messages")
    .select(MESSAGE_COLUMNS)
    .eq("room_id", roomId)
    .order("created_at", { ascending: false })
    .limit(MESSAGE_HISTORY_LIMIT);

  if (error) {
    throw error;
  }

  return (data ?? []).map(mapMessage).reverse();
}

export async function sendMessage(roomId: string, username: string, content: string) {
  const messageError = getMessageValidationError(content);
  if (messageError) {
    throw new Error(messageError);
  }

  const client = getSupabaseBrowserClient();
  const trimmedUsername = sanitizeValue(username);
  const trimmedContent = sanitizeValue(content);

  const { data, error } = await client
    .from("messages")
    .insert({
      room_id: roomId,
      username: trimmedUsername,
      content: trimmedContent,
    })
    .select(MESSAGE_COLUMNS)
    .single();

  if (error) {
    throw error;
  }

  const createdMessage = mapMessage(data);
  const { error: updateError } = await client
    .from("rooms")
    .update({ last_message_at: createdMessage.createdAt })
    .eq("id", roomId);

  if (updateError) {
    throw updateError;
  }

  return createdMessage;
}

export function subscribeToRooms(
  client: SupabaseClient<Database>,
  onChange: () => void,
): RealtimeChannel {
  return client
    .channel("rooms-lobby")
    .on("postgres_changes", { event: "*", schema: "public", table: "rooms" }, onChange)
    .subscribe();
}

export function subscribeToMessages(
  client: SupabaseClient<Database>,
  roomId: string,
  onMessage: (message: Message) => void,
): RealtimeChannel {
  return client
    .channel(`room-${roomId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "messages",
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        const row = payload.new as MessageRow;
        onMessage(mapMessage(row));
      },
    )
    .subscribe();
}

async function findRoomByNormalizedName(client: SupabaseClient<Database>, normalizedName: string) {
  const { data, error } = await client
    .from("rooms")
    .select(ROOM_COLUMNS)
    .eq("normalized_name", normalizedName)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data ? mapRoom(data) : null;
}
