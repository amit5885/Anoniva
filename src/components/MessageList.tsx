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
import type { apiResponse, MessageCounts } from "@/types/apiResponse";

const TABS: { view: MessageView; label: string }[] = [
  { view: "inbox", label: "Inbox" },
  { view: "favourites", label: "Favourites" },
  { view: "filtered", label: "Filtered" },
];

const NO_COUNTS: MessageCounts = {
  inbox: 0,
  favourites: 0,
  filtered: 0,
  unread: 0,
};

const MessageList = () => {
  const [view, setView] = useState<MessageView>("inbox");
  const [query, setQuery] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [counts, setCounts] = useState(NO_COUNTS);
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
        setCounts(data.counts ?? NO_COUNTS);

        // The "New" labels stay until the next load. If this fails, the
        // messages are simply still new next time.
        const ids = loaded.filter((m) => m.isUnread).map((m) => m._id);
        if (ids.length > 0) {
          axios.post("/api/read-messages", { ids }).catch(() => {});
        }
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

  const updateCounts = (changes: Partial<MessageCounts>) =>
    setCounts((previous) => ({
      inbox: previous.inbox + (changes.inbox ?? 0),
      favourites: previous.favourites + (changes.favourites ?? 0),
      filtered: previous.filtered + (changes.filtered ?? 0),
      unread: previous.unread + (changes.unread ?? 0),
    }));

  const removeFromList = (message: Message) =>
    setMessages((previous) => previous.filter((m) => m._id !== message._id));

  const handleDelete = (message: Message) => {
    removeFromList(message);
    updateCounts({
      [message.isFiltered ? "filtered" : "inbox"]: -1,
      favourites: message.isFavourite ? -1 : 0,
      unread: message.isUnread && !message.isFiltered ? -1 : 0,
    });
  };

  const handleChange = (message: Message, changes: Partial<Message>) => {
    if (changes.isFavourite !== undefined) {
      // Stays listed under Favourites until the next load, so it can be undone.
      updateCounts({ favourites: changes.isFavourite ? 1 : -1 });
    }
    if (changes.isFiltered === false) {
      updateCounts({ filtered: -1, inbox: 1 });
      if (view === "filtered") {
        removeFromList(message);
        return;
      }
    }
    setMessages((previous) =>
      previous.map((m) => (m._id === message._id ? { ...m, ...changes } : m)),
    );
  };

  const emptyText = isLoading
    ? "Loading messages…"
    : query
      ? "No messages match your search."
      : view === "inbox"
        ? "No messages to display. Share your link to get your first one."
        : "No messages to display.";

  return (
    <section aria-label="Messages" className="min-w-0">
      <div className="flex flex-wrap gap-3">
        <div className="flex grow flex-wrap gap-1 rounded-xl bg-secondary p-1 text-secondary-foreground">
          {TABS.map((tab) => (
            <Button
              key={tab.view}
              variant={view === tab.view ? "default" : "ghost"}
              className="grow px-3"
              aria-pressed={view === tab.view}
              onClick={() => changeView(tab.view)}
            >
              {tab.label} ({counts[tab.view]})
              {tab.view === "inbox" && counts.unread > 0 && (
                <span className="rounded-full bg-destructive px-2 py-0.5 text-xs text-destructive-foreground">
                  {counts.unread} new
                </span>
              )}
            </Button>
          ))}
        </div>
        <div className="flex grow basis-72 items-center gap-1">
          <Input
            type="search"
            aria-label="Search messages"
            placeholder="Search messages and replies"
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(e) => search(e.target.value)}
          />
          <Button
            aria-label="Refresh messages"
            variant="ghost"
            size="icon"
            className="shrink-0"
            disabled={isLoading}
            onClick={refresh}
          >
            {isLoading ? <Loader2 className="animate-spin" /> : <RefreshCcw />}
          </Button>
        </div>
      </div>
      <div className="mt-5 grid items-start gap-4 md:grid-cols-2">
        {messages.map((message) => (
          <MessageCard
            key={String(message._id)}
            message={message}
            onDelete={() => handleDelete(message)}
            onChange={(changes) => handleChange(message, changes)}
          />
        ))}
      </div>
      {messages.length === 0 && !nextCursor && (
        <p className="rounded-xl border-2 border-dashed border-input px-5 py-12 text-center text-lg font-semibold">
          {emptyText}
        </p>
      )}
      {nextCursor && (
        <div className="mt-6 flex justify-center">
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
    </section>
  );
};

export default MessageList;
