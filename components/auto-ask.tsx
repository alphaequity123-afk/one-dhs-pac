"use client";
import { useEffect } from "react";

/** A question carried over from the home page is submitted once when the Ask page opens. */
export function AutoAsk() {
  useEffect(() => { document.querySelector<HTMLFormElement>("form:has(#ask-question)")?.requestSubmit(); }, []);
  return null;
}
