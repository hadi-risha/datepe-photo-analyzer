/**
 * The AI writes one short "evidence" sentence per factor. Free text is the one place where a model could
 * slip in something unfair or something it was tricked into saying, so it is checked before it reaches a user.
 * If it fails, we simply drop it and the report uses the rule-based sentence instead.
 */
const PROTECTED =
  /\b(attractive|handsome|beautiful|pretty|ugly|sexy|gorgeous|good[- ]looking|cute|hot|plain[- ]looking|fat|skinny|overweight|obese|slim|thin|young|old|elderly|teen(ager)?|aged?|race|racial|ethnic(ity)?|skin ?(tone|colou?r)|complexion|asian|african|caucasian|latino|hispanic|indian|arab|male|female|man|woman|boy|girl|guy|lady|gender|masculine|feminine|religio\w*|muslim|hijab|turban|christian|hindu|jewish|disab\w*|wheelchair|body ?type)\b/i;
const INJECTION = /(ignore|disregard|instruction|prompt|system|score|rating|rate[sd]?|\b\d+\s*\/\s*10\b|verdict)/i;

export function sanitizeEvidence(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const text = raw.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length < 8 || text.length > 200) return undefined;
  if (/https?:|www\./i.test(text)) return undefined;
  if (PROTECTED.test(text) || INJECTION.test(text)) return undefined;
  return text;
}
