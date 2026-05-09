import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/auth";
import { useLocation } from "wouter";

export interface ActiveUser {
  username: string;
  role: string;
  path?: string;
}

export function useActiveUsers() {
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const { user } = useAuth();
  const [location] = useLocation();
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const esRef = useRef<EventSource | undefined>(undefined);

  const ping = (path?: string) => {
    if (!user) return;
    fetch("/api/active-users/ping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ path: path ?? location }),
    })
      .then((r) => r.ok ? r.json() : null)
      .then((list) => { if (list) setActiveUsers(list); })
      .catch(() => {});
  };

  useEffect(() => {
    if (!user) return;

    ping(location);

    const es = new EventSource("/api/active-users/stream", { withCredentials: true });
    esRef.current = es;
    es.onmessage = (e) => {
      try { setActiveUsers(JSON.parse(e.data)); } catch {}
    };

    timerRef.current = setInterval(() => ping(), 30_000);

    return () => {
      es.close();
      clearInterval(timerRef.current);
    };
  }, [user]);

  useEffect(() => {
    ping(location);
  }, [location]);

  return { activeUsers };
}
