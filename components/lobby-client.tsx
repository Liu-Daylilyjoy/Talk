"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useEffectEvent, useMemo, useState } from "react";

import { UsernameForm } from "@/components/username-form";
import {
  ensureRoom,
  fetchRooms,
  getSupabaseBrowserClient,
  subscribeToRooms,
} from "@/lib/chat-api";
import {
  MAX_ROOM_NAME_LENGTH,
  formatDateTime,
  getRoomValidationError,
  getUserValidationError,
  type Room,
} from "@/lib/chat";
import { toDisplayError } from "@/lib/errors";
import { getStoredUsername, saveStoredUsername } from "@/lib/username-storage";

export function LobbyClient() {
  const router = useRouter();
  const [usernameDraft, setUsernameDraft] = useState("");
  const [activeUsername, setActiveUsername] = useState("");
  const [roomDraft, setRoomDraft] = useState("");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(true);
  const [isCreatingRoom, setIsCreatingRoom] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const hasUsername = useMemo(() => activeUsername.length > 0, [activeUsername]);

  useEffect(() => {
    const storedUsername = getStoredUsername();

    if (storedUsername) {
      setUsernameDraft(storedUsername);
      setActiveUsername(storedUsername);
    }
  }, []);

  const loadRooms = useEffectEvent(async (showSpinner: boolean) => {
    if (showSpinner) {
      setIsLoadingRooms(true);
    }

    try {
      const nextRooms = await fetchRooms();
      setRooms(nextRooms);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(toDisplayError(error, "房间列表加载失败，请检查 Supabase 配置。"));
    } finally {
      if (showSpinner) {
        setIsLoadingRooms(false);
      }
    }
  });

  useEffect(() => {
    void loadRooms(true);

    let client: ReturnType<typeof getSupabaseBrowserClient> | null = null;
    let channel: RealtimeChannel | null = null;

    try {
      client = getSupabaseBrowserClient();
      channel = subscribeToRooms(client, () => {
        void loadRooms(false);
      });
    } catch (error) {
      setErrorMessage(toDisplayError(error, "实时连接初始化失败，请检查环境变量。"));
      setIsLoadingRooms(false);
    }

    return () => {
      if (client && channel) {
        void client.removeChannel(channel);
      }
    };
  }, []);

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
    setSuccessMessage("用户名已保存，现在可以加入房间。");
  };

  const handleCreateRoom = async () => {
    const userError = getUserValidationError(activeUsername);
    if (userError) {
      setErrorMessage("请先保存用户名，再创建或进入房间。");
      setSuccessMessage("");
      return;
    }

    const roomError = getRoomValidationError(roomDraft);
    if (roomError) {
      setErrorMessage(roomError);
      setSuccessMessage("");
      return;
    }

    setIsCreatingRoom(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const room = await ensureRoom(roomDraft);
      setRoomDraft("");
      startTransition(() => {
        router.push(`/rooms/${room.id}`);
      });
    } catch (error) {
      setErrorMessage(toDisplayError(error, "创建房间失败，请稍后再试。"));
    } finally {
      setIsCreatingRoom(false);
    }
  };

  return (
    <main className="page-shell">
      <section className="hero">
        <span className="eyebrow">Talk Lobby</span>
        <h1>开一个房间，马上开始聊天。</h1>
        <p>适合朋友、同事或临时活动现场使用的简易多人聊天室，任何打开页面的人都能直接加入。</p>
      </section>

      <section className="grid">
        <div className="stack">
          <UsernameForm
            username={usernameDraft}
            onUsernameChange={setUsernameDraft}
            onSave={handleSaveUsername}
          />

          <div className="card sidebar stack">
            <div>
              <h2 className="section-title">创建房间</h2>
              <p className="helper-text">支持任意访客创建。若房间名已存在，会直接进入该房间。</p>
            </div>

            <div className="field">
              <label htmlFor="roomName">房间名称</label>
              <input
                id="roomName"
                className="input"
                maxLength={MAX_ROOM_NAME_LENGTH}
                placeholder="例如：设计评审、周末夜聊"
                value={roomDraft}
                onChange={(event) => setRoomDraft(event.target.value)}
              />
            </div>

            <div className="actions">
              <button className="button" type="button" onClick={handleCreateRoom} disabled={isCreatingRoom}>
                {isCreatingRoom ? "进入中..." : "创建或进入"}
              </button>
              {hasUsername ? (
                <span className="meta-text">当前用户名：{activeUsername}</span>
              ) : (
                <span className="meta-text">请先保存用户名</span>
              )}
            </div>
          </div>

          {errorMessage ? <div className="status status-error">{errorMessage}</div> : null}
          {successMessage ? <div className="status status-success">{successMessage}</div> : null}
        </div>

        <div className="card room-panel stack">
          <div>
            <h2 className="section-title">大厅房间</h2>
            <p className="helper-text">按最近活跃时间排序。点击房间即可进入。</p>
          </div>

          {isLoadingRooms ? <div className="empty-state">房间列表加载中...</div> : null}

          {!isLoadingRooms && rooms.length === 0 ? (
            <div className="empty-state">还没有房间。先在左侧输入房间名，创建第一个聊天室。</div>
          ) : null}

          {!isLoadingRooms && rooms.length > 0 ? (
            <div className="room-list">
              {rooms.map((room) => (
                <Link className="room-link" href={`/rooms/${room.id}`} key={room.id}>
                  <strong>{room.name}</strong>
                  <span className="meta-text">最近活跃：{formatDateTime(room.lastMessageAt)}</span>
                  <span className="meta-text">创建时间：{formatDateTime(room.createdAt)}</span>
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </main>
  );
}
