import type { AiErrorCode } from "@coherent/protocol";

const MESSAGES: Record<AiErrorCode, string> = {
  AI_KEY_REJECTED: "The AI service didn’t accept the key.",
  AI_LIMIT_REACHED: "The AI service says you’ve reached your limit or are out of credit.",
  AI_NOT_REACHED: "The AI service didn’t answer.",
  AI_REFUSED: "The AI service refused the request. Check the model name and the address.",
  AI_BAD_ANSWER: "The AI gave an answer that couldn’t be used. Another model may work better.",
};

export function describeAiError(code: unknown): string {
  return MESSAGES[code as AiErrorCode] ?? "Something went wrong.";
}
