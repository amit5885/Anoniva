"use client";
import { useState } from "react";
import axios, { AxiosError } from "axios";
import { MessageCircleReply } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { MAX_REPLY_LENGTH } from "@/schemas/replySchema";
import { apiResponse } from "@/types/apiResponse";

type PublicReplyDialogProps = {
  messageId: string;
  content: string;
  reply?: string;
  onReplyChange: (reply?: string) => void;
};

const PublicReplyDialog = ({
  messageId,
  content,
  reply,
  onReplyChange,
}: PublicReplyDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState("");
  const { toast } = useToast();

  const text = draft.trim();
  const url = `/api/public-reply/${messageId}`;

  const handleOpenChange = (open: boolean) => {
    if (open) {
      setDraft(reply ?? "");
    }
    setIsOpen(open);
  };

  // Stays open on failure, so the text isn't lost.
  const save = async (
    request: () => Promise<{ data: apiResponse }>,
    newReply?: string,
  ) => {
    setIsSaving(true);
    try {
      const response = await request();
      toast({ title: response.data.message });
      onReplyChange(newReply);
      setIsOpen(false);
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description: axiosError.response?.data.message ?? "Failed to save reply",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" className="px-3">
          <MessageCircleReply />
          {reply ? "Edit reply" : "Reply"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {reply ? "Edit your public reply" : "Reply publicly"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            Anyone with your link will see this message and your reply. Check
            that it doesn&apos;t give away anything private.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-2">
          <Textarea
            aria-label="Your reply"
            placeholder="Write your reply"
            maxLength={MAX_REPLY_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <p className="text-right text-xs text-muted-foreground">
            {draft.length}/{MAX_REPLY_LENGTH}
          </p>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Preview</p>
          <div className="max-h-48 overflow-y-auto rounded-lg bg-secondary p-4 text-secondary-foreground wrap-anywhere">
            <p className="font-heading text-lg font-bold">{content}</p>
            <p className="mt-2 whitespace-pre-wrap">{text || "…"}</p>
          </div>
        </div>
        <AlertDialogFooter>
          {reply && (
            <Button
              className="mt-2 sm:mr-auto sm:mt-0"
              variant="destructive"
              disabled={isSaving}
              onClick={() => save(() => axios.delete(url))}
            >
              Remove from profile
            </Button>
          )}
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <Button
            disabled={isSaving || !text || text === reply}
            onClick={() => save(() => axios.put(url, { reply: text }), text)}
          >
            {reply ? "Save changes" : "Publish"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default PublicReplyDialog;
