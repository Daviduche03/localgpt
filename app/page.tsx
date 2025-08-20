"use client";

import React from "react";
import { Welcome } from "./components/Welcome";
import { ChatMessages } from "./components/ChatMessages";
import { Composer } from "./components/Composer";
import { ToolsModalContent } from "./components/ToolsModal";
import { useThreads, useModel } from "./hooks";
import { ChatMessage, Thread, Category, ToolCall, ToolResult } from "./types";
import { ContextModal } from "./components/ContextModal";
import { IconPlus } from "./components/icons";

export default function Home() {
  const { threads, setThreads, activeThreadId, setActiveThreadId } = useThreads();
  const { selectedModel, setSelectedModel } = useModel();
  const [input, setInput] = React.useState("");
  const [isModelMenuOpen, setIsModelMenuOpen] = React.useState(false);
  const [modelQuery, setModelQuery] = React.useState("");
  const modelMenuRef = React.useRef<HTMLDivElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [attachments, setAttachments] = React.useState<File[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [messageStartTime, setMessageStartTime] = React.useState<number | null>(null);
  const [firstTokenTime, setFirstTokenTime] = React.useState<number | null>(null);
  const messagesEndRef = React.useRef<HTMLDivElement | null>(null);
  const composerRef = React.useRef<HTMLDivElement | null>(null);
  const [composerHeight, setComposerHeight] = React.useState<number>(160);
  const [selectedCategory, setSelectedCategory] = React.useState<Category>("create");
  const [isToolsModalOpen, setIsToolsModalOpen] = React.useState(false);
  const [selectedTools, setSelectedTools] = React.useState<string[]>([]);
  const [context, setContext] = React.useState("");
  const [isContextModalOpen, setIsContextModalOpen] = React.useState(false);

  const modelOptions = React.useMemo(
    () => [
      "o4-mini",
      "gpt-5",
      "Gemini 2.5 Pro",
      "Gemini 2.5 Flash",
      "DeepSeek R1 Llama 70B",
      "Llama 3.3 70B",
    ],
    []
  );

  const filteredModels = React.useMemo(
    () => modelOptions.filter((m) => m.toLowerCase().includes(modelQuery.toLowerCase())),
    [modelOptions, modelQuery]
  );

  React.useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (isModelMenuOpen && modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setIsModelMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [isModelMenuOpen]);

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [threads, isLoading]);

  React.useEffect(() => {
    function measure() {
      const h = composerRef.current?.offsetHeight ?? 160;
      setComposerHeight(h);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const activeThread = threads.find((t) => t.id === activeThreadId) ?? threads[0];
  const showWelcome = (activeThread?.messages.length ?? 0) === 0 && input.trim().length === 0;

  async function sendMessage(text: string, retryFromMessage?: ChatMessage) {
    if (!text.trim()) return;
    
    let targetMessages: ChatMessage[];
    if (retryFromMessage) {
      const msgIndex = activeThread.messages.findIndex(m => m.id === retryFromMessage.id);
      targetMessages = activeThread.messages.slice(0, msgIndex);
    } else {
      targetMessages = activeThread.messages;
    }
    
    const userMsg: ChatMessage = { 
      id: crypto.randomUUID(), 
      role: "user", 
      content: text.trim(),
      timestamp: Date.now()
    };
    
    const optimistic = threads.map((t) => {
      if (t.id !== activeThread.id) return t;
      const isFirst = targetMessages.length === 0;
      const maybeTitle = isFirst ? text.trim().slice(0, 40) || t.title : t.title;
      return { ...t, title: maybeTitle, messages: [...targetMessages, userMsg] };
    });
    setThreads(optimistic);
    if (!retryFromMessage) setInput("");
    setIsLoading(true);
    setMessageStartTime(Date.now());
    setFirstTokenTime(null);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          attachments: attachments.map((f) => ({ name: f.name, size: f.size, type: f.type })),
          messages: [...targetMessages, userMsg],
          tools: selectedTools,
          context: context,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      
      if (contentType.includes("text/plain")) {
        const reader = res.body?.getReader();
        const decoder = new TextDecoder();
        let acc = "";
        const streamMsgId = "stream-" + userMsg.id;
        
        const initialMsg: ChatMessage = { 
          id: streamMsgId, 
          role: "assistant", 
          content: "",
          model: selectedModel,
          timestamp: Date.now()
        };
        setThreads((prev) => prev.map((t) => t.id === activeThread.id ? { ...t, messages: [...t.messages, initialMsg] } : t));
        
        if (reader) {
          try {
            let toolCalls: ToolCall[] = [];
            let toolResults: ToolResult[] = [];
            let totalChars = 0;
            let streamStartTime = Date.now();
            let firstChunkTime: number | null = null;
            
            while (true) {
              const { value, done } = await reader.read();
              if (done) {
                break;
              }
              const chunk = decoder.decode(value, { stream: true });
              acc += chunk;
              
              if (!firstChunkTime && chunk.trim().length > 0) {
                firstChunkTime = Date.now();
              }
              
              totalChars += chunk.length;
              
              const parseToolData = (content: string) => {
                let cleanContent = content;
                const newToolCalls: ToolCall[] = [...toolCalls];
                const newToolResults: ToolResult[] = [...toolResults];
                
                const toolCallMatches = cleanContent.matchAll(/__TOOL_CALL__(.*?)__TOOL_CALL__/g);
                for (const match of toolCallMatches) {
                  try {
                    const toolCall = JSON.parse(match[1]) as ToolCall;
                    if (!newToolCalls.find(tc => tc.toolCallId === toolCall.toolCallId)) {
                      newToolCalls.push(toolCall);
                    }
                    cleanContent = cleanContent.replace(match[0], '');
                  } catch (e) {
                  }
                }
                
                const toolResultMatches = cleanContent.matchAll(/__TOOL_RESULT__(.*?)__TOOL_RESULT__/g);
                for (const match of toolResultMatches) {
                  try {
                    const toolResult = JSON.parse(match[1]) as ToolResult;
                    if (!newToolResults.find(tr => tr.toolCallId === toolResult.toolCallId)) {
                      newToolResults.push(toolResult);
                    }
                    cleanContent = cleanContent.replace(match[0], '');
                  } catch (e) {
                  }
                }
                
                toolCalls = newToolCalls;
                toolResults = newToolResults;
                return cleanContent.trim();
              };
              
              const cleanContent = parseToolData(acc);
              
              const currentTime = Date.now();
              const elapsedTime = (currentTime - streamStartTime) / 1000;
              
              const estimatedTokens = Math.ceil(cleanContent.length / 3.5);
              const tokensPerSecond = estimatedTokens > 0 && elapsedTime > 0.1 ? estimatedTokens / elapsedTime : 0;
              
              const ttft = firstChunkTime && messageStartTime ? firstChunkTime - messageStartTime : undefined;
              
              setThreads((prev) => prev.map((t) => {
                if (t.id !== activeThread.id) return t;
                return {
                  ...t,
                  messages: t.messages.map((m) => 
                    m.id === streamMsgId ? { 
                      ...m, 
                      content: cleanContent,
                      toolCalls,
                      toolResults,
                      timeToFirstToken: ttft,
                      tokensPerSecond: tokensPerSecond > 0 ? tokensPerSecond : undefined,
                      totalTokens: estimatedTokens > 0 ? estimatedTokens : undefined
                    } : m
                  )
                };
              }));
            }
          } catch (error) {
            const errorMsg: ChatMessage = { id: crypto.randomUUID(), role: "assistant", content: "Sorry, streaming failed." };
            setThreads((prev) => prev.map((t) => {
              if (t.id !== activeThread.id) return t;
              return {
                ...t,
                messages: t.messages.map((m) => m.id === streamMsgId ? errorMsg : m)
              };
            }));
          }
        } else {
          const fullText = await res.text();
          const botMsg: ChatMessage = { 
            id: crypto.randomUUID(), 
            role: "assistant", 
            content: fullText,
            model: selectedModel,
            timestamp: Date.now(),
            timeToFirstToken: firstTokenTime || undefined
          };
          setThreads((prev) => prev.map((t) => t.id === activeThread.id ? { ...t, messages: [...t.messages, botMsg] } : t));
        }
      } else {
        const data = await res.json();
        const botMsg: ChatMessage = { 
          id: crypto.randomUUID(), 
          role: "assistant", 
          content: String(data.content ?? ""),
          model: selectedModel,
          timestamp: Date.now(),
          timeToFirstToken: firstTokenTime || undefined
        };
        setThreads((prev) => prev.map((t) => t.id === activeThread.id ? { ...t, messages: [...t.messages, botMsg] } : t));
      }
      setAttachments([]);
    } catch (e) {
      const errorMsg: ChatMessage = { 
        id: crypto.randomUUID(), 
        role: "assistant", 
        content: "Sorry, something went wrong.",
        model: selectedModel,
        timestamp: Date.now()
      };
      setThreads((prev) => prev.map((t) => t.id === activeThread.id ? { ...t, messages: [...t.messages, errorMsg] } : t));
    } finally {
      setIsLoading(false);
      setMessageStartTime(null);
      setFirstTokenTime(null);
    }
  }

  function startNewChat() {
    const id = crypto.randomUUID();
    const newThread: Thread = { id, title: "New Chat", messages: [] };
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(id);
    setInput("");
  }

  function onSuggestionClick(prompt: string) {
    setInput(prompt);
  }
  
  function handleCopyMessage() {}
  
  function handleBranchOff(message: ChatMessage) {
    const messageIndex = activeThread.messages.findIndex(m => m.id === message.id);
    const messagesUpToHere = activeThread.messages.slice(0, messageIndex);
    
    const newThreadId = crypto.randomUUID();
    const newThread: Thread = {
      id: newThreadId,
      title: `Branch: ${message.content.slice(0, 30)}...`,
      messages: messagesUpToHere
    };
    
    setThreads(prev => [newThread, ...prev]);
    setActiveThreadId(newThreadId);
  }
  
  function handleRetryMessage(message: ChatMessage) {
    const messageIndex = activeThread.messages.findIndex(m => m.id === message.id);
    if (messageIndex > 0) {
      const userMessage = activeThread.messages[messageIndex - 1];
      if (userMessage.role === "user") {
        sendMessage(userMessage.content, message);
      }
    }
  }

  return (
    <div className="font-sans min-h-screen w-full bg-[#fdf7fd]">
      <div className="fixed left-3 top-3 z-50">
        <button
          aria-label="New chat"
          onClick={startNewChat}
          className="grid h-9 w-9 place-items-center rounded-lg bg-[#f5dbef] text-[#ca0277] shadow-sm hover:brightness-95"
        >
          <IconPlus />
        </button>
      </div>
      <div className="mx-auto flex gap-6 p-4 sm:p-6 lg:py-8 justify-center">
        <div className="w-full space-y-6 px-2 pt-8 duration-300 animate-in fade-in-50 zoom-in-90 sm:px-8 pt-18">
          {showWelcome && (
            <Welcome 
              selectedCategory={selectedCategory} 
              setSelectedCategory={setSelectedCategory} 
              onSuggestionClick={onSuggestionClick} 
            />
          )}

          <ChatMessages 
            activeThread={activeThread} 
            composerHeight={composerHeight} 
            isLoading={isLoading} 
            messagesEndRef={messagesEndRef as React.RefObject<HTMLDivElement>} 
            handleCopyMessage={handleCopyMessage} 
            handleBranchOff={handleBranchOff} 
            handleRetryMessage={handleRetryMessage} 
          />

          <Composer 
            input={input} 
            setInput={setInput} 
            sendMessage={sendMessage} 
            composerRef={composerRef as React.RefObject<HTMLDivElement>} 
            selectedModel={selectedModel} 
            isModelMenuOpen={isModelMenuOpen} 
            setIsModelMenuOpen={setIsModelMenuOpen} 
            modelMenuRef={modelMenuRef as React.RefObject<HTMLDivElement>} 
            modelQuery={modelQuery} 
            setModelQuery={setModelQuery} 
            filteredModels={filteredModels} 
            setSelectedModel={setSelectedModel} 
            isToolsModalOpen={isToolsModalOpen} 
            setIsToolsModalOpen={setIsToolsModalOpen} 
            selectedTools={selectedTools} 
            fileInputRef={fileInputRef as React.RefObject<HTMLInputElement>} 
            setAttachments={setAttachments} 
            attachments={attachments} 
            setIsContextModalOpen={setIsContextModalOpen}
          />
        </div>
      </div>

      {isToolsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">Select Tools</h2>
              <button
                onClick={() => setIsToolsModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                ×
              </button>
            </div>
            <div className="p-6 overflow-y-auto max-h-[60vh]">
              <ToolsModalContent 
                selectedTools={selectedTools}
                setSelectedTools={setSelectedTools}
              />
            </div>
            <div className="flex justify-end gap-3 p-6 border-t border-gray-200">
              <button
                onClick={() => setIsToolsModalOpen(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => setIsToolsModalOpen(false)}
                className="px-6 py-2 bg-[#aa4673] text-white rounded-lg hover:bg-[#aa4673]/90 transition"
              >
                Done ({selectedTools.length} selected)
              </button>
            </div>
          </div>
        </div>
      )}

      <ContextModal 
        isOpen={isContextModalOpen}
        onClose={() => setIsContextModalOpen(false)}
        onSave={(newContext) => {
          setContext(newContext);
          setIsContextModalOpen(false);
        }}
        initialContext={context}
      />
    </div>
  );
}