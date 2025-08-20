"use client";

import React from "react";
import ReactMarkdown from 'react-markdown';
import { ChatMessage, Thread } from "../types";
import { ToolCallComponent } from "./ToolCallComponent";
import { MessageActions } from "./MessageActions";

export function ChatMessages({ 
  activeThread, 
  composerHeight, 
  isLoading, 
  messagesEndRef, 
  handleCopyMessage, 
  handleBranchOff, 
  handleRetryMessage 
}: { 
  activeThread: Thread | undefined; 
  composerHeight: number; 
  isLoading: boolean; 
  messagesEndRef: React.RefObject<HTMLDivElement>;
  handleCopyMessage: () => void;
  handleBranchOff: (message: ChatMessage) => void;
  handleRetryMessage: (message: ChatMessage) => void;
}) {
  return (
    <div className="mx-auto mt-6 w-full max-w-3xl flex-1" style={{ paddingBottom: composerHeight + 24 }}>
      <div className="space-y-4">
        {activeThread?.messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] ${m.role === "user" ? "flex justify-end" : ""}`}>
              {/* Tool calls (only for assistant messages) */}
              {m.role === "assistant" && m.toolCalls && m.toolCalls.length > 0 && (
                <div className="mb-3 w-full">
                  {m.toolCalls.map((toolCall) => {
                    const toolResult = m.toolResults?.find(tr => tr.toolCallId === toolCall.toolCallId);
                    return (
                      <ToolCallComponent 
                        key={toolCall.toolCallId}
                        toolCall={toolCall}
                        toolResult={toolResult}
                      />
                    );
                  })}
                </div>
              )}
              
              {/* Message content */}
              {m.content && (
                <div className="w-full">
                  <div
                    className={`${
                      m.role === "user"
                        ? "bg-[#f5dbef] text-[#432A78]"
                        : "bg-[#fdf7fd] text-rose-900"
                    } whitespace-pre-wrap rounded-2xl px-4 py-3`}
                  >
                    {m.role === "assistant" ? (
                      <div className="prose prose-sm max-w-none prose-headings:text-rose-900 prose-p:text-rose-900 prose-li:text-rose-900 prose-strong:text-rose-900 prose-code:text-rose-800 prose-code:bg-rose-100 prose-code:px-1 prose-code:py-0.5 prose-code:rounded prose-pre:bg-rose-100 prose-pre:text-rose-800">
                        <ReactMarkdown>
                          {m.content}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      m.content
                    )}
                  </div>
                  
                  {/* Message Actions - only for assistant messages */}
                  {m.role === "assistant" && (
                    <MessageActions
                      message={m}
                      onCopy={handleCopyMessage}
                      onBranchOff={() => handleBranchOff(m)}
                      onRetry={() => handleRetryMessage(m)}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="flex items-center gap-1 rounded-2xl bg-[#fdf7fd] px-4 py-3">
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
              <span className="typing-dot"></span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
