"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { UsernameForm } from "@/components/username-form";
import {
  fetchMessages,
  fetchRoomById,
  getSupabaseBrowserClient,
  sendMessage,
  subscribeToMessages,
} from "@/lib/chat-api";
import {
  MAX_MESSAGE_LENGTH,
  dedupeMessages,
  formatDateTime,
  getMessageValidationError,
  getUserValidationError,
  type Message,
  type Room,
} from "@/lib/chat";
import { toDisplayError } from "@/lib/errors";
import { getStoredUsername, saveStoredUsername } from "@/lib/username-storage";

type RoomClientProps = {
  roomId: string;
};

export function RoomClient({ roomId }: RoomClientProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageDraft, setMessageDraft] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [activeUsername, setActiveUsername] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    const storedUsername = getStoredUsername();

    if (storedUsername) {
      setUsernameDraft(storedUsername);
      setActiveUsername(storedUsername);
    }
  }, []);

  const scrollToBottom = () => {
    const listNode = listRef.current;

    if (listNode) {
      listNode.scrollTo({ top: listNode.scrollHeight, behavior: "smooth" });
    }
  };

  const loadRoomData = useEffectEvent(async () => {
    setIsLoading(true);

    try {
      const [nextRoom, nextMessages] = await Promise.all([fetchRoomById(roomId), fetchMessages(roomId)]);

      setRoom(nextRoom);
      setMessages(nextMessages);
      setErrorMessage("");

      queueMicrotask(() => {
        scrollToBottom();
      });
    } catch (error) {
      setErrorMessage(toDisplayError(error, "房间加载失败，请确认房间存在且 Supabase 已配置。"));
    } finally {
      setIsLoading(false);
    }
  });

  useEffect(() => {
    void loadRoomData();

    let client: ReturnType<typeof getSupabaseBrowserClient> | null = null;
    let channel: RealtimeChannel | null = null;

    try {
      client = getSupabaseBrowserClient();
      channel = subscribeToMessages(client, roomId, (message) => {
        setMessages((current) => dedupeMessages(current, [message]));
        queueMicrotask(() => {
          scrollToBottom();
        });
      });
    } catch (error) {
      setErrorMessage(toDisplayError(error, "实时消息订阅失败，请检查环境变量。"));
      setIsLoading(false);
    }

    return () => {
      if (client && channel) {
        void client.removeChannel(channel);
      }
    };
  }, [roomId]);

  const handleSaveUsername = () => {
    const validationError = getUserValidationError(usernameDraft);

    if (validationError) {
      setErrorMessage(validationError);
      setSuccessMessage("");
      return;
    }

    const trimmed = usernameDraft.trim();
    saveStoredUsername(trimmed);
    setActiveUsername(trimmed);
    setUsernameDraft(trimmed);
    setErrorMessage("");
    setSuccessMessage("用户名已更新。");
  };

  const handleSendMessage = async () => {
    const userError = getUserValidationError(activeUsername);
    if (userError) {
      setErrorMessage("请先保存用户名，再发送消息。");
      setSuccessMessage("");
      return;
    }

    const messageError = getMessageValidationError(messageDraft);
    if (messageError) {
      setErrorMessage(messageError);
      setSuccessMessage("");
      return;
    }

    setIsSending(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const createdMessage = await sendMessage(roomId, activeUsername, messageDraft);
      setMessages((current) => dedupeMessages(current, [createdMessage]));
      setMessageDraft("");
      queueMicrotask(() => {
        scrollToBottom();
      });
    } catch (error) {
      setErrorMessage(toDisplayError(error, "消息发送失败，请稍后再试。"));
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="page-shell room-layout">
      <header className="room-header">
        <div>
          <p className="eyebrow">Room</p>
          <h1>{room?.name ?? "正在进入房间..."}</h1>
          <p>{room ? "实时消息会自动同步到所有在线访客。" : "正在加载房间信息与历史消息。"}</p>
        </div>

        <div className="actions">
          <Link className="ghost-button" href="/">
            返回大厅
          </Link>
        </div>
      </header>

      <section className="grid">
        <div className="stack">
          <UsernameForm
            username={usernameDraft}
            onUsernameChange={setUsernameDraft}
            onSave={handleSaveUsername}
          />

          <div className="card sidebar stack">
            <div>
              <h2 className="section-title">房间信息</h2>
              <p className="helper-text">本房间最近保留固定条数的历史消息，适合轻量聊天场景。</p>
            </div>

            <div className="room-meta">
              <span>房间 ID：{roomId}</span>
              {room ? <span>创建时间：{formatDateTime(room.createdAt)}</span> : null}
            </div>

            {errorMessage ? <div className="status status-error">{errorMessage}</div> : null}
            {successMessage ? <div className="status status-success">{successMessage}</div> : null}
          </div>
        </div>

        <div className="card chat-panel">
          <div>
            <h2 className="section-title">聊天室</h2>
            <p className="helper-text">
              当前身份：{activeUsername || "未设置用户名"}。消息上限 {MAX_MESSAGE_LENGTH} 个字符。
            </p>
          </div>

          {isLoading ? <div className="empty-state">消息加载中...</div> : null}

          {!isLoading && messages.length === 0 ? (
            <div className="empty-state">这里还没有消息，发出第一句吧。</div>
          ) : null}

          {!isLoading && messages.length > 0 ? (
            <div className="message-list" ref={listRef}>
              {messages.map((message) => (
                <article className="message-item" key={message.id}>
                  <div className="message-meta">
                    <strong>{message.username}</strong>
                    <span>{formatDateTime(message.createdAt)}</span>
                  </div>
                  <div className="message-content">{message.content}</div>
                </article>
              ))}
            </div>
          ) : null}

          <div className="message-form">
            <div className="field">
              <label htmlFor="message">发送消息</label>
              <textarea
                id="message"
                className="textarea"
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder="输入你想说的话..."
                value={messageDraft}
                onChange={(event) => setMessageDraft(event.target.value)}
              />
            </div>

            <div className="actions">
              <button className="button" type="button" onClick={handleSendMessage} disabled={isSending}>
                {isSending ? "发送中..." : "发送消息"}
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
