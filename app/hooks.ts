"use client";

import React from "react";
import { Thread } from "./types";

export function useThreads() {
  const STORAGE_THREADS = "t3chat:threads";
  const STORAGE_ACTIVE = "t3chat:activeThreadId";

  const [threads, setThreads] = React.useState<Thread[]>([{ id: crypto.randomUUID(), title: "Greeting Title", messages: [] }]);
  const [activeThreadId, setActiveThreadId] = React.useState<string>("");

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_THREADS);
      if (raw) {
        const parsed = JSON.parse(raw) as Thread[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setThreads(parsed);
        }
      }
      const savedActive = localStorage.getItem(STORAGE_ACTIVE);
      if (savedActive) setActiveThreadId(savedActive);
    } catch {}
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_THREADS, JSON.stringify(threads));
    } catch {}
  }, [threads]);

  React.useEffect(() => {
    try {
      if (activeThreadId) localStorage.setItem(STORAGE_ACTIVE, activeThreadId);
    } catch {}
  }, [activeThreadId]);

  React.useEffect(() => {
    if (!activeThreadId && threads[0]) {
      setActiveThreadId(threads[0].id);
    }
  }, [threads, activeThreadId]);

  return { threads, setThreads, activeThreadId, setActiveThreadId };
}

export function useModel() {
  const STORAGE_MODEL = "t3chat:selectedModel";
  const [selectedModel, setSelectedModel] = React.useState("gpt-5-mini");

  React.useEffect(() => {
    try {
      const savedModel = localStorage.getItem(STORAGE_MODEL);
      if (savedModel) setSelectedModel(savedModel);
    } catch {}
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MODEL, selectedModel);
    } catch {}
  }, [selectedModel]);

  return { selectedModel, setSelectedModel };
}
