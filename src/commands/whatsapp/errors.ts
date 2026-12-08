import { ApiError } from "../../lib/api.js";

const WHATSAPP_ERROR_MESSAGES: Record<string, string> = {
  WA_NO_OPT_IN:
    "WhatsApp rejected the send: no valid opt-in is recorded for this recipient. Pass --opt-in-source and --opt-in-at for a consent you actually collected.",
  CONNECTION_NOT_ACTIVE:
    "The WhatsApp connection is not active. Check its status in the dashboard and try again.",
  MESSAGE_ID_CONFLICT:
    "This idempotency key was already used for a different message. Use a new --idempotency-key.",
  CONNECTION_NOT_FOUND:
    "WhatsApp connection not found in this project. Check --connection and --project.",
  MESSAGING_UNAVAILABLE:
    "WhatsApp messaging is temporarily unavailable. Try again in a few minutes.",
  NOT_SCHEDULED:
    "This message is no longer scheduled (it was already sent or cancelled), so it cannot be cancelled.",
  MESSAGE_NOT_FOUND: "Message not found in this project. Check the message id.",
};

const SCOPE_DENIED_MESSAGE =
  "This API key is not allowed to use WhatsApp for this project. Use a key with access to the project's channels.";

/** Replace a known API error with a short, actionable message; other errors pass through. */
export function mapWhatsappError(error: unknown): unknown {
  if (!(error instanceof ApiError)) {
    return error;
  }
  const message =
    (error.code ? WHATSAPP_ERROR_MESSAGES[error.code] : undefined) ??
    (error.status === 403 ? SCOPE_DENIED_MESSAGE : undefined);
  if (!message) {
    return error;
  }
  return new ApiError(error.status, message, {
    error: {
      code: error.code,
      message,
      request_id: error.requestId,
      error_id: error.errorId,
    },
  });
}
