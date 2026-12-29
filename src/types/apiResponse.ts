import type { Message } from "@/model/Message";

export interface MessageCounts {
  inbox: number;
  favourites: number;
  filtered: number;
  /** Unread messages in the whole inbox, whatever the search. */
  unread: number;
}

export interface apiResponse {
  success: boolean;
  message: string;
  isAcceptingMessages?: boolean;
  filterMessages?: boolean;
  emailAlerts?: boolean;
  messages?: Array<Message>;
  nextCursor?: string | null;
  counts?: MessageCounts;
}
