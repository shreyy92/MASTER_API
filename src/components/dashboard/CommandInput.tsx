"use client";

import { motion } from "framer-motion";
import { Loader2, Search, Sparkles } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { cn } from "@/lib/cn";

export const LIVE_SEARCH_SUGGESTIONS: string[] = [
  "Weather API",
  "Data Science APIs",
  "Machine Learning API",
  "Geolocation API",
  "Payment API",
  "News API",
];

export interface CommandInputProps {
  value?: string;
  loading?: boolean;
  onSearch?: (query: string) => void;
  suggestions?: string[];
  className?: string;
}

export function CommandInput({
  value,
  loading = false,
  onSearch,
  suggestions = LIVE_SEARCH_SUGGESTIONS,
  className,
}: CommandInputProps) {
  const [query, setQuery] = useState(value ?? "");

  useEffect(() => {
    if (value !== undefined) {
      setQuery(value);
    }
  }, [value]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    onSearch?.(trimmed);
  };

  return (
    <div className={cn("mx-auto w-full max-w-[680px]", className)}>
      <form
        onSubmit={handleSubmit}
        className="group relative flex items-center rounded-2xl border border-white/[0.12] bg-[#151515]/85 p-1.5 shadow-[0_16px_44px_rgba(0,0,0,0.45)] backdrop-blur-xl transition-all focus-within:border-[#2F6BFF]/65 focus-within:shadow-[0_0_32px_rgba(82,39,255,0.22)]"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#5A4CF5]">
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#2F6BFF]" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
        </div>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search any API topic, category, or capability (e.g. Weather API, Data Science, Payments)..."
          aria-label="Search APIs across verified catalogue and directories"
          className="h-10 min-w-0 flex-1 bg-transparent px-1 text-[14px] text-white placeholder-[#6E6E6E] focus:outline-none"
        />

        <motion.button
          type="submit"
          disabled={loading || !query.trim()}
          whileTap={{ scale: 0.97 }}
          aria-label="Search APIs"
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2F6BFF] via-[#5A4CF5] to-[#5227FF] px-4 text-[13px] font-medium text-white shadow-[0_6px_20px_rgba(47,107,255,0.28)] transition-opacity hover:opacity-95 disabled:opacity-50 sm:h-10"
        >
          <Search className="h-3.5 w-3.5" />
          <span>{loading ? "Searching..." : "Search APIs"}</span>
        </motion.button>
      </form>

      {/* Suggestion pills: clicking immediately executes real backend search */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        {suggestions.map((suggestion) => (
          <motion.button
            key={suggestion}
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              setQuery(suggestion);
              onSearch?.(suggestion);
            }}
            className={cn(
              "min-h-[38px] rounded-full border px-3.5 py-1.5 text-[12px] backdrop-blur-md transition-colors sm:min-h-[32px] sm:px-3 sm:py-1",
              query.trim().toLowerCase() === suggestion.toLowerCase()
                ? "border-[#2F6BFF]/60 bg-[#2F6BFF]/20 text-white"
                : "border-white/[0.08] bg-[#151515]/70 text-[#9A9A9A] hover:border-[#5A4CF5]/45 hover:bg-[#1D1D1D]/85 hover:text-white"
            )}
          >
            {suggestion}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
