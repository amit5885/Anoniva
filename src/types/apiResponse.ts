import type { Message } from "@/model/Message";

export interface apiResponse {
  success: boolean;
  message: string;
  isAcceptingMessages?: boolean;
  filterMessages?: boolean;
  messages?: Array<Message>;
  nextCursor?: string | null;
  counts?: { inbox: number; filtered: number };
}
