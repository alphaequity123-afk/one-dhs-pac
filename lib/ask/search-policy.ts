/** Search externally when facts may change or the person asks for outside evidence. */
export function shouldSearchWeb(question: string, options: { attachment?: boolean; pagePath?: string } = {}): boolean {
 if (options.attachment) return false;
 if (/\b(latest|current|today|recent|verify|look up|search|external|outside|law|legal|eligib\w*|deadline|regulat\w*|statute|benefit amount|funding)\b/i.test(question) || /compar\w*.*(?:studies|research|evidence)/i.test(question)) return true;
 if (options.pagePath?.split("?")[0] === "/culture-navigator") return false;
 if (/\b(fictional|hypothetical)\b/i.test(question) && !/\b(current|latest|verify|external|search|look up)\b/i.test(question)) return false;
 if (/racioethnic|management ethnic representativeness|what opportunity looks like at work|garcia.{0,40}2026/i.test(question)) return false;
 if (options.pagePath && /\b(this (?:page|lesson|course|example|section)|summarize|rephrase|explain this|help me reflect|practice this)\b/i.test(question)) return false;
 return true;
}
