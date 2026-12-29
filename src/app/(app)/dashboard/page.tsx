"use client";
import { useState, useCallback, useEffect } from "react";
import type { Message } from "@/model/Message";
import { useToast } from "@/hooks/use-toast";
import { useSession } from "next-auth/react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { acceptMessageSchema } from "@/schemas/acceptMessageSchema";
import axios, { AxiosError } from "axios";
import { apiResponse } from "@/types/apiResponse";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCcw } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import MessageCard from "@/components/MessageCard";

function DashboardPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSwitchLoading, setIsSwitchLoading] = useState(false);
  // null until the saved setting has loaded
  const [filterMessages, setFilterMessages] = useState<boolean | null>(null);
  const [showFiltered, setShowFiltered] = useState(false);

  const { toast } = useToast();

  const { data: session } = useSession();

  const username = session?.user?.username;

  const form = useForm({
    resolver: zodResolver(acceptMessageSchema),
  });

  const { register, control, setValue } = form;

  const acceptMessages = useWatch({ control, name: "acceptMessages" });

  // optimistic ui
  const handleDeleteMessage = (messageId: string) => {
    setMessages((prevMessages) =>
      prevMessages.filter((msg) => msg._id?.toString() !== messageId),
    );
  };

  const handleReplyChange = (messageId: string, reply?: string) => {
    setMessages((prevMessages) =>
      prevMessages.map((msg) =>
        String(msg._id) === messageId ? ({ ...msg, reply } as Message) : msg,
      ),
    );
  };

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

  const fetchMessages = useCallback(
    async (refresh: boolean = false) => {
      setIsLoading(true);
      setIsSwitchLoading(false);
      try {
        const response = await axios.get<apiResponse>("/api/get-messages");
        setMessages(response?.data?.messages ?? []);
        if (refresh) {
          toast({
            title: "Refreshed Messages",
            description: "Showing latest messages",
          });
        }
      } catch (error) {
        const axiosError = error as AxiosError<apiResponse>;
        toast({
          title: "Error",
          description:
            axiosError.response?.data.message || "Failed to fetch messages",
          variant: "destructive",
        });
      } finally {
        setIsLoading(false);
        setIsSwitchLoading(false);
      }
    },
    [setIsLoading, setMessages, toast],
  );

  useEffect(() => {
    if (!session || !session.user) return;

    // Loads from the API; the flagged setState is only the loading flag.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchMessages();
    fetchAcceptMessage();
    fetchFilterSetting();
  }, [
    session,
    setValue,
    fetchMessages,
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

  const filteredMessages = messages.filter((message) => message.isFiltered);
  const inboxMessages = messages.filter((message) => !message.isFiltered);
  const visibleMessages = showFiltered ? filteredMessages : inboxMessages;

  return (
    <div className="my-8 mx-4 md:mx-8 lg:mx-auto p-6 bg-white rounded w-full max-w-6xl">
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

      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant={showFiltered ? "outline" : "default"}
          aria-pressed={!showFiltered}
          onClick={() => setShowFiltered(false)}
        >
          Inbox ({inboxMessages.length})
        </Button>
        <Button
          variant={showFiltered ? "default" : "outline"}
          aria-pressed={showFiltered}
          onClick={() => setShowFiltered(true)}
        >
          Filtered ({filteredMessages.length})
        </Button>
        <Button
          aria-label="Refresh messages"
          variant="outline"
          onClick={(e) => {
            e.preventDefault();
            fetchMessages(true);
          }}
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCcw className="h-4 w-4" />
          )}
        </Button>
      </div>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-6">
        {visibleMessages.length > 0 ? (
          visibleMessages.map((message) => (
            <MessageCard
              key={message._id?.toString()}
              message={message}
              onMessageDelete={handleDeleteMessage}
              onReplyChange={handleReplyChange}
            />
          ))
        ) : (
          <p>No messages to display.</p>
        )}
      </div>
    </div>
  );
}
export default DashboardPage;
