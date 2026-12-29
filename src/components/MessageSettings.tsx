"use client";
import { useEffect, useState } from "react";
import axios, { AxiosError } from "axios";
import { Switch } from "@/components/ui/switch";
import { useSend } from "@/hooks/use-send";
import { useToast } from "@/hooks/use-toast";
import type { apiResponse } from "@/types/apiResponse";

type SettingProps = {
  label: string;
  url: string;
  /** Name of the setting in the request and in the response. */
  field: "acceptMessages" | "filterMessages" | "emailAlerts";
  responseField: "isAcceptingMessages" | "filterMessages" | "emailAlerts";
};

const Setting = ({ label, url, field, responseField }: SettingProps) => {
  // null until the saved setting has loaded
  const [isOn, setIsOn] = useState<boolean | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();
  const send = useSend();

  useEffect(() => {
    axios
      .get<apiResponse>(url)
      .then(({ data }) => setIsOn(data[responseField] ?? null))
      .catch((error: AxiosError<apiResponse>) =>
        toast({
          title: "Error",
          description:
            error.response?.data.message ?? "Failed to load your settings",
          variant: "destructive",
        }),
      );
  }, [url, responseField, toast]);

  const handleChange = async (checked: boolean) => {
    setIsSaving(true);
    await send(
      () => axios.post(url, { [field]: checked }),
      "Failed to save your setting",
      () => setIsOn(checked),
    );
    setIsSaving(false);
  };

  return (
    <label className="flex min-h-11 items-center justify-between gap-4 font-semibold">
      {label}
      <Switch
        checked={isOn ?? false}
        disabled={isOn === null || isSaving}
        onCheckedChange={handleChange}
      />
    </label>
  );
};

const MessageSettings = () => (
  <section
    aria-label="Settings"
    className="rounded-xl bg-card px-5 py-3 text-card-foreground"
  >
    <Setting
      label="Accept messages"
      url="/api/accept-messages"
      field="acceptMessages"
      responseField="isAcceptingMessages"
    />
    <Setting
      label="Filter abusive messages"
      url="/api/filter-messages"
      field="filterMessages"
      responseField="filterMessages"
    />
    <Setting
      label="Email me about new messages"
      url="/api/email-alerts"
      field="emailAlerts"
      responseField="emailAlerts"
    />
  </section>
);

export default MessageSettings;
