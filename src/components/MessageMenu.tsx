"use client";
import { useRef, useState } from "react";
import axios from "axios";
import { Ban, Ellipsis, Flag, Trash2 } from "lucide-react";
import ReportMessageDialog from "@/components/ReportMessageDialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSend } from "@/hooks/use-send";

type MessageMenuProps = {
  messageId: string;
  /** The message was deleted or reported, so it is gone. */
  onRemoved: () => void;
};

const MessageMenu = ({ messageId, onRemoved }: MessageMenuProps) => {
  const [dialog, setDialog] = useState<"block" | "report" | "delete" | null>(
    null,
  );
  const menuButton = useRef<HTMLButtonElement>(null);
  const send = useSend();

  const dialogProps = (name: typeof dialog) => ({
    open: dialog === name,
    onOpenChange: (open: boolean) => setDialog(open ? name : null),
  });
  // The dialogs open from a menu that is gone by the time they close.
  const returnFocus = (event: Event) => {
    event.preventDefault();
    menuButton.current?.focus();
  };

  const blockSender = () =>
    send(
      () => axios.post(`/api/block-sender/${messageId}`),
      "Failed to block sender",
    );

  const deleteMessage = () =>
    send(
      () => axios.delete(`/api/delete-message/${messageId}`),
      "Failed to delete message",
      onRemoved,
    );

  return (
    <>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuButton}
            variant="ghost"
            size="icon"
            aria-label="More actions"
          >
            <Ellipsis className="size-6!" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setDialog("block")}>
            <Ban />
            Block sender
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setDialog("report")}>
            <Flag />
            Report
          </DropdownMenuItem>
          <DropdownMenuItem
            className="text-destructive"
            onSelect={() => setDialog("delete")}
          >
            <Trash2 />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog {...dialogProps("block")}>
        <AlertDialogContent onCloseAutoFocus={returnFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>Block this sender?</AlertDialogTitle>
            <AlertDialogDescription>
              You won&apos;t get messages from them for 30 days, and they
              won&apos;t be told. Other people on the same Wi-Fi or network may
              be blocked too. This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={blockSender}>Block</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <ReportMessageDialog
        {...dialogProps("report")}
        messageId={messageId}
        onReported={onRemoved}
        onCloseAutoFocus={returnFocus}
      />

      <AlertDialog {...dialogProps("delete")}>
        <AlertDialogContent onCloseAutoFocus={returnFocus}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be gone for good. If you replied to it, the reply
              disappears from your page too.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={deleteMessage}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default MessageMenu;
