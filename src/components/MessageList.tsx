"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import axios, { AxiosError } from "axios";
import { Loader2, RefreshCcw } from "lucide-react";
import { useDebounceCallback } from "usehooks-ts";
import MessageCard from "@/components/MessageCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { Message } from "@/model/Message";
import { MAX_SEARCH_LENGTH, type MessageView } from "@/schemas/messageListSchema";
import { apiResponse } from "@/types/apiResponse";

const TABS: { view: MessageView; label: string }[] = [
  { view: "inbox", label: "Inbox" },
  { view: "filtered", label: "Filtered" },
];

const MessageList = () => {
  const [view, setView] = useState<MessageView>("inbox");
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [counts, setCounts] = useState({ inbox: 0, filtered: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const latestRequest = useRef(0);

  const { toast } = useToast();
  const search = useDebounceCallback((text: string) => setQuery(text.trim()), 300);

  /** Loads the first page, or the page after `cursor`. True on success. */
  const load = useCallback(
    async (cursor?: string) => {
      const request = ++latestRequest.current;
      // A slow answer to an earlier search must not replace a newer one.
      const isOutdated = () => request !== latestRequest.current;

      setIsLoading(true);
      try {
        const { data } = await axios.get<apiResponse>("/api/get-messages", {
          params: { view, q: query || undefined, cursor },
        });
        if (isOutdated()) return false;
        const loaded = data.messages ?? [];
        setMessages((previous) =>
          cursor ? [...previous, ...loaded] : loaded,
        );
        setNextCursor(data.nextCursor ?? null);
        setCounts(data.counts ?? { inbox: 0, filtered: 0 });
        return true;
      } catch (error) {
        if (isOutdated()) return false;
        const axiosError = error as AxiosError<apiResponse>;
        toast({
          title: "Error",
          description:
            axiosError.response?.data.message ?? "Failed to fetch messages",
          variant: "destructive",
        });
        return false;
      } finally {
        if (!isOutdated()) setIsLoading(false);
      }
    },
    [view, query, toast],
  );

  useEffect(() => {
    // Loads from the API; the flagged setState is only the loading flag.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const changeView = (newView: MessageView) => {
    if (newView !== view) {
      setMessages([]);
      setNextCursor(null);
      setView(newView);
    }
  };

  const refresh = async () => {
    if (await load()) {
      toast({
        title: "Refreshed Messages",
        description: "Showing latest messages",
      });
    }
  };

  const handleDelete = (messageId: string) => {
    setMessages((previous) =>
      previous.filter((message) => String(message._id) !== messageId),
    );
    setCounts((previous) => ({ ...previous, [view]: previous[view] - 1 }));
  };

  const handleReplyChange = (messageId: string, reply?: string) => {
    setMessages((previous) =>
      previous.map((message) =>
        String(message._id) === messageId ? { ...message, reply } : message,
      ),
    );
  };

  const emptyText = isLoading
    ? "Loading messages…"
    : query
      ? "No messages match your search."
      : "No messages to display.";

  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Button
            key={tab.view}
            variant={view === tab.view ? "default" : "outline"}
            aria-pressed={view === tab.view}
            onClick={() => changeView(tab.view)}
          >
            {tab.label} ({counts[tab.view]})
          </Button>
        ))}
        <Button
          aria-label="Refresh messages"
          variant="outline"
          disabled={isLoading}
          onClick={refresh}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCcw className="h-4 w-4" />
          )}
        </Button>
        <Input
          type="search"
          aria-label="Search messages"
          placeholder="Search messages and replies"
          className="sm:ml-auto sm:w-72"
          maxLength={MAX_SEARCH_LENGTH}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
        {messages.map((message) => (
          <MessageCard
            key={String(message._id)}
            message={message}
            onMessageDelete={handleDelete}
            onReplyChange={handleReplyChange}
          />
        ))}
        {messages.length === 0 && !nextCursor && <p>{emptyText}</p>}
      </div>
      {nextCursor && (
        <div className="mt-4 flex justify-center">
          <Button
            variant="outline"
            disabled={isLoading}
            onClick={() => load(nextCursor)}
          >
            {isLoading && <Loader2 className="animate-spin" />}
            Show more
          </Button>
        </div>
      )}
    </>
  );
};

export default MessageList;
