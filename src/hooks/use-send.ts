import type { AxiosError } from "axios";
import { useToast } from "@/hooks/use-toast";
import type { apiResponse } from "@/types/apiResponse";

/** Sends a request, then shows its message or the error. */
export function useSend() {
  const { toast } = useToast();

  return async (
    request: () => Promise<{ data: apiResponse }>,
    errorText: string,
    onSuccess?: () => void,
  ) => {
    try {
      const response = await request();
      toast({ title: response.data.message });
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
}
