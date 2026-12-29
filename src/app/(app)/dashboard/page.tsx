"use client";
import { useState, useCallback, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "next-auth/react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { acceptMessageSchema } from "@/schemas/acceptMessageSchema";
import axios, { AxiosError } from "axios";
import { apiResponse } from "@/types/apiResponse";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import MessageList from "@/components/MessageList";

function DashboardPage() {
  const [isSwitchLoading, setIsSwitchLoading] = useState(false);
  // null until the saved setting has loaded
  const [filterMessages, setFilterMessages] = useState<boolean | null>(null);

  const { toast } = useToast();

  const { data: session } = useSession();

  const username = session?.user?.username;

  const form = useForm({
    resolver: zodResolver(acceptMessageSchema),
  });

  const { register, control, setValue } = form;

  const acceptMessages = useWatch({ control, name: "acceptMessages" });

  const fetchAcceptMessage = useCallback(async () => {
    setIsSwitchLoading(true);
    try {
      const response = await axios.get<apiResponse>("/api/accept-messages");
      setValue("acceptMessages", response.data.isAcceptingMessages ?? false);
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ||
          "Failed to fetch message settings",
        variant: "destructive",
      });
    } finally {
      setIsSwitchLoading(false);
    }
  }, [setValue, toast]);

  const fetchFilterSetting = useCallback(async () => {
    try {
      const response = await axios.get<apiResponse>("/api/filter-messages");
      setFilterMessages(response.data.filterMessages ?? null);
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message || "Failed to get filter setting",
        variant: "destructive",
      });
    }
  }, [toast]);

  useEffect(() => {
    if (!session || !session.user) return;

    // Loads from the API; the flagged setState is only the loading flag.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAcceptMessage();
    fetchFilterSetting();
  }, [
    session,
    setValue,
    fetchAcceptMessage,
    fetchFilterSetting,
  ]);

  //handle switch change
  const handleSwitchChange = async () => {
    try {
      const response = await axios.post<apiResponse>("/api/accept-messages", {
        acceptMessages: !acceptMessages,
      });

      setValue("acceptMessages", !acceptMessages);
      toast({
        title: response.data.message,
        variant: "default",
      });
    } catch (error) {
      console.error(error);
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ||
          "Failed to update message settings",
        variant: "destructive",
      });
    }
  };

  const handleFilterChange = async (enabled: boolean) => {
    try {
      const response = await axios.post<apiResponse>("/api/filter-messages", {
        filterMessages: enabled,
      });
      setFilterMessages(enabled);
      toast({ title: response.data.message });
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ||
          "Failed to update filter setting",
        variant: "destructive",
      });
    }
  };

  if (!session || !session.user) {
    return (
      <div className="container mx-auto w-full text-center flex  justify-center items-center h-screen text-2xl tracking-wide font-semibold">
        Please Login
      </div>
    );
  }

  // Safe to use window: there is no session during server rendering.
  const profileUrl = `${window.location.origin}/u/${username}`;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(profileUrl);
    toast({
      title: "Copied",
      description: "Profile URL copied to clipboard",
    });
  };

  return (
    <div className="my-8 mx-4 md:mx-8 lg:mx-auto p-6 bg-card text-card-foreground rounded-xl w-full max-w-6xl">
      <h1 className="text-4xl font-bold mb-4">User Dashboard</h1>

      <div className="mb-4">
        <h2 className="text-lg font-semibold mb-2">Copy Your Link</h2>{" "}
        <div className="flex items-center">
          <input
            type="text"
            value={profileUrl}
            disabled
            className="input input-bordered w-full p-2 mr-2"
          />
          <Button onClick={copyToClipboard}>Copy</Button>
        </div>
      </div>

      <div className="mb-4">
        <Switch
          {...register("acceptMessages")}
          aria-label="Accept messages"
          checked={acceptMessages}
          onCheckedChange={handleSwitchChange}
          disabled={isSwitchLoading}
        />
        <span className="ml-2">
          Accept Messages: {acceptMessages ? "On" : "Off"}
        </span>
      </div>

      <div className="mb-4">
        <Switch
          aria-label="Filter abusive messages"
          checked={filterMessages ?? false}
          onCheckedChange={handleFilterChange}
          disabled={filterMessages === null}
        />
        <span className="ml-2">
          Filter Abusive Messages:{" "}
          {filterMessages === null ? "…" : filterMessages ? "On" : "Off"}
        </span>
      </div>
      <Separator />

      <MessageList />
    </div>
  );
}
export default DashboardPage;
