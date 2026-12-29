"use client";
import { useEffect, useState } from "react";
import axios, { AxiosError } from "axios";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiResponse } from "@/types/apiResponse";

const WAIT_SECONDS = 60;

const ResendCode = ({ username }: { username: string }) => {
  const [isSending, setIsSending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const sendCode = async () => {
    setIsSending(true);
    try {
      const response = await axios.post<apiResponse>("/api/resend-code", {
        username,
      });
      toast({
        title: response.data.message,
        description: "Earlier codes no longer work.",
      });
      setSecondsLeft(WAIT_SECONDS);
    } catch (err) {
      const { response } = err as AxiosError<apiResponse>;
      toast({
        title: "Couldn't send a new code",
        description: response?.data.message ?? "Please try again.",
        variant: "destructive",
      });
      // A longer wait is the hourly limit, which the message explains.
      const retryAfter = Number(response?.headers["retry-after"]);
      if (retryAfter <= WAIT_SECONDS) {
        setSecondsLeft(retryAfter);
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="lg"
      className="w-full"
      disabled={isSending || secondsLeft > 0}
      onClick={sendCode}
    >
      {isSending && <Loader2 className="animate-spin" />}
      {secondsLeft > 0
        ? `Send a new code in ${secondsLeft}s`
        : "Send a new code"}
    </Button>
  );
};

export default ResendCode;
