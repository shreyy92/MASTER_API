"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";

import { COMMAND_SUGGESTIONS } from "@/constants/sampleDashboardData";
import { cn } from "@/lib/cn";

export interface CommandInputProps {
  suggestions?: string[];
  className?: string;
}

export function CommandInput({
  suggestions = COMMAND_SUGGESTIONS,
  className,
}: CommandInputProps) {
  const [query, setQuery] = useState("");
  const [previewNotice, setPreviewNotice] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setPreviewNotice(
        "Visual concept preview — intelligent routing and backend query execution will connect in a later stage."
      );
      return;
    }
    setPreviewNotice(
      `Concept preview: "${trimmed}" captured. Live AI routing is not connected in Stage 2.`
    );
  };

  return (
    <div className={cn("mx-auto w-full max-w-[640px]", className)}>
      <form
        onSubmit={handleSubmit}
        className="group relative flex items-center rounded-2xl border border-white/[0.10] bg-[#151515]/80 p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all focus-within:border-[#2F6BFF]/55 focus-within:shadow-[0_0_32px_rgba(82,39,255,0.20)]"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A4CF5]">
          <Sparkles className="h-4 w-4" />
        </div>

        <input
          type="text"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            if (previewNotice) setPreviewNotice(null);
          }}
          placeholder="Ask MASTER_API anything..."
          aria-label="Ask MASTER_API anything"
          className="h-10 min-w-0 flex-1 bg-transparent px-1 text-[14px] text-white placeholder-[#6E6E6E] focus:outline-none"
        />

        <span className="mr-2 hidden rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10px] text-[#6E6E6E] sm:inline-block">
          Concept UI
        </span>

        <motion.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          aria-label="Preview command"
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-3.5 text-[13px] font-medium text-white shadow-[0_6px_20px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 sm:h-10"
        >
          <span className="hidden sm:inline">Preview</span>
          <ArrowUpRight className="h-4 w-4" />
        </motion.button>
      </form>

      {/* Suggestion pills */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {suggestions.map((suggestion) => (
          <motion.button
            key={suggestion}
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setQuery(suggestion);
              setPreviewNotice(null);
            }}
            className="min-h-[44px] rounded-full border border-white/[0.08] bg-[#151515]/70 px-3.5 py-2 text-[12px] text-[#8C8C8C] backdrop-blur-md transition-colors hover:border-[#5A4CF5]/40 hover:bg-[#1D1D1D]/85 hover:text-white sm:min-h-[32px] sm:px-3 sm:py-1"
          >
            {suggestion}
          </motion.button>
        ))}
      </div>

      {previewNotice ? (
        <p
          role="status"
          className="mt-2.5 text-center text-[12px] text-[#8C8C8C]"
        >
          {previewNotice}
        </p>
      ) : null}
    </div>
  );
}
