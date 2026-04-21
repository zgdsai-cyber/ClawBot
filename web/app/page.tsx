"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import styles from "./page.module.css";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  partial?: boolean;
}

const ZEROCLAW_URL =
  process.env.NEXT_PUBLIC_ZEROCLAW_URL ?? "http://localhost:42617";

/** Convert http(s) to ws(s) for WebSocket connection */
function toWsUrl(base: string): string {
  return base.replace(/^http/, "ws") + "/ws/chat";
}

let msgCounter = 0;
function uid(): string {
  return String(++msgCounter);
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const ws = new WebSocket(toWsUrl(ZEROCLAW_URL));
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      setError(null);
    };

    ws.onclose = () => {
      setConnected(false);
      // Auto-reconnect after 3 s
      reconnectTimer.current = setTimeout(connect, 3000);
    };

    ws.onerror = () => {
      setError("Connection error — retrying…");
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data as string);
        handleServerMessage(data);
      } catch {
        // Non-JSON frame — treat as raw text delta
        setMessages((prev) => appendDelta(prev, event.data as string));
      }
    };
  }, []);

  useEffect(() => {
    connect();
    return () => {
      reconnectTimer.current && clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  function handleServerMessage(data: Record<string, unknown>) {
    const type = data.type as string | undefined;

    if (type === "delta" || type === "content_delta") {
      const text = (data.text ?? data.delta ?? data.content ?? "") as string;
      setMessages((prev) => appendDelta(prev, text));
    } else if (type === "message" || type === "response") {
      const text = (data.text ?? data.content ?? data.message ?? "") as string;
      setMessages((prev) => finaliseAssistant(prev, text));
    } else if (type === "done" || type === "end") {
      setMessages((prev) => sealLastAssistant(prev));
    } else if (data.content || data.text || data.message) {
      // Fallback: treat as complete assistant message
      const text = (data.content ?? data.text ?? data.message ?? "") as string;
      setMessages((prev) => finaliseAssistant(prev, text));
    }
  }

  function appendDelta(prev: Message[], delta: string): Message[] {
    const last = prev[prev.length - 1];
    if (last?.role === "assistant" && last.partial) {
      return [
        ...prev.slice(0, -1),
        { ...last, content: last.content + delta },
      ];
    }
    return [
      ...prev,
      { id: uid(), role: "assistant", content: delta, partial: true },
    ];
  }

  function finaliseAssistant(prev: Message[], text: string): Message[] {
    const last = prev[prev.length - 1];
    if (last?.role === "assistant" && last.partial) {
      return [...prev.slice(0, -1), { ...last, content: text, partial: false }];
    }
    return [...prev, { id: uid(), role: "assistant", content: text }];
  }

  function sealLastAssistant(prev: Message[]): Message[] {
    const last = prev[prev.length - 1];
    if (last?.role === "assistant" && last.partial) {
      return [...prev.slice(0, -1), { ...last, partial: false }];
    }
    return prev;
  }

  function sendMessage() {
    const text = input.trim();
    if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN)
      return;

    setMessages((prev) => [...prev, { id: uid(), role: "user", content: text }]);
    setInput("");

    // ZeroClaw ws/chat accepts plain text or JSON { message: "..." }
    wsRef.current.send(JSON.stringify({ message: text }));
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  return (
    <div className={styles.shell}>
      {/* Header */}
      <header className={styles.header}>
        <span className={styles.logo}>🦀 ClawBot</span>
        <span
          className={`${styles.status} ${connected ? styles.online : styles.offline}`}
        >
          {connected ? "Connected" : "Reconnecting…"}
        </span>
      </header>

      {/* Error banner */}
      {error && <div className={styles.errorBanner}>{error}</div>}

      {/* Messages */}
      <main className={styles.messages}>
        {messages.length === 0 && (
          <div className={styles.empty}>
            <p>Ask ClawBot anything — powered by Groq + ZeroClaw.</p>
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`${styles.bubble} ${m.role === "user" ? styles.userBubble : styles.botBubble}`}
          >
            <span className={styles.roleLabel}>
              {m.role === "user" ? "You" : "ClawBot"}
            </span>
            <p className={styles.bubbleText}>
              {m.content}
              {m.partial && <span className={styles.cursor}>▌</span>}
            </p>
          </div>
        ))}
        <div ref={bottomRef} />
      </main>

      {/* Input */}
      <footer className={styles.inputBar}>
        <textarea
          className={styles.textarea}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Message ClawBot… (Enter to send, Shift+Enter for newline)"
          rows={1}
        />
        <button
          className={styles.sendBtn}
          onClick={sendMessage}
          disabled={!connected || !input.trim()}
        >
          Send
        </button>
      </footer>
    </div>
  );
}
