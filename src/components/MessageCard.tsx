"use client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import dayjs from "dayjs";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import PublicReplyDialog from "@/components/PublicReplyDialog";
import ReportMessageDialog from "@/components/ReportMessageDialog";
import { Ban, Inbox, Star, X } from "lucide-react";
import type { Message } from "@/model/Message";
import { useToast } from "@/hooks/use-toast";
import axios, { AxiosError } from "axios";
import { apiResponse } from "@/types/apiResponse";

type MessageCardProps = {
  message: Message;
  onDelete: () => void;
  onChange: (changes: Partial<Message>) => void;
};

const MessageCard = ({ message, onDelete, onChange }: MessageCardProps) => {
  const { toast } = useToast();
  const id = String(message._id);

  /** Sends a request, then shows its message or the error. */
  const send = async (
    request: () => Promise<{ data: apiResponse }>,
    errorText: string,
    onSuccess?: () => void,
  ) => {
    try {
      const result = await request();
      toast({ title: result.data.message });
      onSuccess?.();
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description: axiosError.response?.data.message ?? errorText,
        variant: "destructive",
      });
    }
  };

  const handleDeleteConfirm = () =>
    send(
      () => axios.delete(`/api/delete-message/${id}`),
      "Failed to delete message",
      onDelete,
    );

  const handleBlockConfirm = () =>
    send(
      () => axios.post(`/api/block-sender/${id}`),
      "Failed to block sender",
    );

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
    <Card className="card-border">
      <CardHeader>
        <div className="flex justify-between items-center gap-2">
          <CardTitle className="mr-auto min-w-0 wrap-anywhere">
            {message.content}
          </CardTitle>

          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label="Favourite"
            aria-pressed={!!message.isFavourite}
            onClick={handleFavourite}
          >
            <Star
              className={
                message.isFavourite ? "fill-amber-400 text-amber-500" : ""
              }
            />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" aria-label="Delete message">
                <X className="h-5 w-5" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete
                  this message.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    handleDeleteConfirm();
                  }}
                >
                  Continue
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-sm">
            {dayjs(message.createdAt).format("MMMM D, YYYY, h:mm A")}
          </span>
          {message.isUnread && (
            <span className="rounded-full bg-destructive px-2 py-0.5 text-xs text-destructive-foreground">
              New
            </span>
          )}
        </div>
      </CardHeader>

      {message.reply && (
        <CardContent className="text-sm wrap-anywhere">
          <p className="font-medium">Your public reply</p>
          <p className="mt-1 whitespace-pre-wrap">{message.reply}</p>
        </CardContent>
      )}

      <CardContent className="flex flex-wrap gap-2">
        {message.isFiltered && (
          <Button variant="outline" size="sm" onClick={handleMoveToInbox}>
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
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Ban />
              Block sender
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Block this sender?</AlertDialogTitle>
              <AlertDialogDescription>
                You won&apos;t get messages from them for 30 days, and they
                won&apos;t be told. Other people on the same Wi-Fi or network
                may be blocked too. This can&apos;t be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleBlockConfirm}>
                Block
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <ReportMessageDialog
          messageId={id}
          onReported={onDelete}
        />
      </CardContent>
    </Card>
  );
};

export default MessageCard;
