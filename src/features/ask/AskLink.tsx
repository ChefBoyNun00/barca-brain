"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { TextKey, TextVars } from "@/i18n/dictionary";
import { ASK_IS_OPEN } from "@/config/ai";
import { useT } from "@/i18n/language";

type AskLinkProps = {
  /** The question to open Ask Blaugrana with, written in the visitor's language. */
  question: TextKey;
  vars?: TextVars;
  className?: string;
  children: ReactNode;
};

/** Opens /ask with a question already typed, so a Hebrew reader asks in Hebrew. Hidden while ASK_IS_OPEN is false. */
export function AskLink({ question, vars, className, children }: AskLinkProps) {
  const t = useT();
  // While Ask is "coming soon", the "ask about this" links are not shown at all.
  if (!ASK_IS_OPEN) return null;
  return (
    <Link href={{ pathname: "/ask", query: { q: t(question, vars) } }} className={className}>
      {children}
    </Link>
  );
}
