"use client";
import axios from "axios";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { Inbox, Star } from "lucide-react";
import MessageMenu from "@/components/MessageMenu";
import PublicReplyDialog from "@/components/PublicReplyDialog";
import { Button } from "@/components/ui/button";
import { useSend } from "@/hooks/use-send";
import type { Message } from "@/model/Message";

dayjs.extend(relativeTime);

const SLIP_COLORS = ["bg-lemon", "bg-sky", "bg-white", "bg-mint"];

type MessageCardProps = {
  message: Message;
  onDelete: () => void;
  onChange: (changes: Partial<Message>) => void;
};

const MessageCard = ({ message, onDelete, onChange }: MessageCardProps) => {
  const send = useSend();
  const id = String(message._id);
  const sentAt = dayjs(message.createdAt);
  // Taken from the sending time, so a message keeps its colour.
  const color = SLIP_COLORS[sentAt.valueOf() % SLIP_COLORS.length];
  const isRecent = dayjs().diff(sentAt, "day") < 7;

  const handleFavourite = () => {
    const isFavourite = !message.isFavourite;
    return send(
      () => axios.patch(`/api/update-message/${id}`, { isFavourite }),
      "Failed to update favourites",
      () => onChange({ isFavourite }),
    );
  };

  const handleMoveToInbox = () =>
    send(
      () => axios.patch(`/api/update-message/${id}`, { moveToInbox: true }),
      "Failed to move message",
      () => onChange({ isFiltered: false }),
    );

  return (
    <article className={`slip p-5 text-ink wrap-anywhere ${color}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 font-heading text-xl leading-snug font-bold">
          {message.content}
        </p>
        <Button
          variant="ghost"
          size="icon"
          className="-mt-2 -mr-2 shrink-0"
          aria-label="Favourite"
          aria-pressed={!!message.isFavourite}
          onClick={handleFavourite}
        >
          <Star
            className={`size-6! ${message.isFavourite ? "fill-[#ff8a00]" : ""}`}
          />
        </Button>
      </div>

      {message.reply && (
        <div className="mt-3 rounded-lg bg-ink/8 px-4 py-3">
          <p className="text-sm font-bold">You replied</p>
          <p className="whitespace-pre-wrap">{message.reply}</p>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 pr-3">
        <div className="mr-auto flex items-center gap-2 text-sm">
          <time
            dateTime={sentAt.toISOString()}
            title={sentAt.format("MMMM D, YYYY, h:mm A")}
          >
            {isRecent ? sentAt.fromNow() : sentAt.format("MMM D, YYYY")}
          </time>
          {message.isUnread && (
            <span className="rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-destructive-foreground">
              New
            </span>
          )}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {message.isFiltered && (
            <Button variant="outline" onClick={handleMoveToInbox}>
              <Inbox />
              Move to inbox
            </Button>
          )}
          {message.canPublish && !message.isFiltered && (
            <PublicReplyDialog
              messageId={id}
              content={message.content}
              reply={message.reply}
              onReplyChange={(reply) => onChange({ reply })}
            />
          )}
          <MessageMenu messageId={id} onRemoved={onDelete} />
        </div>
      </div>
    </article>
  );
};

export default MessageCard;
