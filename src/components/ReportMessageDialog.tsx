"use client";
import { useState } from "react";
import axios, { AxiosError } from "axios";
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
import { useToast } from "@/hooks/use-toast";
import { REPORT_REASONS, type ReportReason } from "@/schemas/reportSchema";
import { apiResponse } from "@/types/apiResponse";

type ReportMessageDialogProps = {
  messageId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReported: () => void;
  onCloseAutoFocus: (event: Event) => void;
};

const ReportMessageDialog = ({
  messageId,
  open,
  onOpenChange,
  onReported,
  onCloseAutoFocus,
}: ReportMessageDialogProps) => {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const { toast } = useToast();

  const handleReport = async () => {
    try {
      const result = await axios.post<apiResponse>(
        `/api/report-message/${messageId}`,
        { reason },
      );
      toast({ title: result.data.message });
      onReported();
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ?? "Failed to report message",
        variant: "destructive",
      });
    }
  };

  return (
    <AlertDialog
      open={open}
      onOpenChange={(isOpen) => {
        setReason(null);
        onOpenChange(isOpen);
      }}
    >
      <AlertDialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>Report this message?</AlertDialogTitle>
          <AlertDialogDescription>
            We&apos;ll get a copy of the message and remove it from your inbox.
            To block the sender too, do that first.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <fieldset className="grid gap-1">
          <legend className="mb-1 font-semibold">What&apos;s wrong with it?</legend>
          {Object.entries(REPORT_REASONS).map(([value, label]) => (
            <label key={value} className="flex min-h-8 items-center gap-2">
              <input
                type="radio"
                name={`report-reason-${messageId}`}
                className="h-4 w-4 accent-primary"
                checked={reason === value}
                onChange={() => setReason(value as ReportReason)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={!reason} onClick={handleReport}>
            Send report
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ReportMessageDialog;
