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
import { Ban, X } from "lucide-react";
import type { Message } from "@/model/Message";
import { useToast } from "@/hooks/use-toast";
import axios, { AxiosError } from "axios";
import { apiResponse } from "@/types/apiResponse";

type MessageCardProps = {
  message: Message;
  onMessageDelete: (messageId: string) => void;
  onReplyChange: (messageId: string, reply?: string) => void;
};

const MessageCard = ({
  message,
  onMessageDelete,
  onReplyChange,
}: MessageCardProps) => {
  const { toast } = useToast();

  const handleDeleteConfirm = async () => {
    try {
      const result = await axios.delete<apiResponse>(
        `/api/delete-message/${message._id}`,
      );
      toast({
        title: result.data.message,
      });

      onMessageDelete(message._id?.toString() ?? "");
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ?? "Failed to delete message",
        variant: "destructive",
      });
    }
  };

  const handleBlockConfirm = async () => {
    try {
      const result = await axios.post<apiResponse>(
        `/api/block-sender/${message._id}`,
      );
      toast({
        title: result.data.message,
      });
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ?? "Failed to block sender",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="card-border">
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle>{message.content}</CardTitle>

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
        <div className="text-sm">
          {dayjs(message.createdAt).format("MMMM D, YYYY, h:mm A")}
        </div>
      </CardHeader>

      {message.reply && (
        <CardContent className="text-sm wrap-anywhere">
          <p className="font-medium">Your public reply</p>
          <p className="mt-1 whitespace-pre-wrap">{message.reply}</p>
        </CardContent>
      )}

      <CardContent className="flex flex-wrap gap-2">
        {message.canPublish && !message.isFiltered && (
          <PublicReplyDialog
            messageId={String(message._id)}
            content={message.content}
            reply={message.reply}
            onReplyChange={(reply) => onReplyChange(String(message._id), reply)}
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
          messageId={String(message._id)}
          onReported={() => onMessageDelete(String(message._id))}
        />
      </CardContent>
    </Card>
  );
};

export default MessageCard;
