/**
 * Derive work arrangement conservatively from untrusted job-advert prose.
 * A mention of "remote teams" isn't an offer of remote employment.
 * Explicit provider workplace types take precedence (see asOpportunity).
 */
export function deriveWorkArrangement(text: string): 'remote' | 'hybrid' | 'onsite' | 'unknown' {
  const hybridNegated = /\b(?:not|no|without)\s+(?:a\s+)?hybrid\b|\bhybrid\s+(?:work(?:ing)?\s+)?(?:is\s+)?not\s+(?:available|offered|allowed)\b/i.test(text);
  if (!hybridNegated && /\bhybrid\b/i.test(text)) return 'hybrid';

  // Reject negative statements before considering affirmative remote wording.
  if (/\b(?:not (?:an? )?(?:fully )?remote(?: position| role)?|no remote(?: work(?:ing)?)?|does not (?:offer|allow|permit) remote(?: work(?:ing)?)?|remote work(?:ing)? (?:is|are) not (?:available|allowed|offered|permitted)|office[- ]based(?: role| position| only)?|on[- ]?site only)\b/i.test(text)) {
    return 'onsite';
  }

  if (/\b(?:fully remote|100% remote|remote-first|remote role|remote position|remote work(?:ing)?|work from anywhere)\b/i.test(text)) {
    return 'remote';
  }

  return 'unknown';
}
