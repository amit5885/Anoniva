"use client";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosError } from "axios";
import { Loader2 } from "lucide-react";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { newPasswordSchema } from "@/schemas/passwordResetSchema";
import { apiResponse } from "@/types/apiResponse";

const ResetPasswordForm = ({ token }: { token: string }) => {
  const [error, setError] = useState(token ? "" : "This link is incomplete");
  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<z.infer<typeof newPasswordSchema>>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "" },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = async (data: z.infer<typeof newPasswordSchema>) => {
    setError("");
    try {
      const response = await axios.post<apiResponse>("/api/reset-password", {
        token,
        password: data.password,
      });
      // An old login in this browser would skip the log-in page.
      await signOut({ redirect: false });
      toast({ title: response.data.message });
      router.replace("/signin");
    } catch (err) {
      const axiosError = err as AxiosError<apiResponse>;
      setError(
        axiosError.response?.data.message ??
          "Something went wrong, please try again",
      );
    }
  };

  return (
    <Form {...form}>
      {error && (
        <p role="alert" className="mb-5 font-semibold text-destructive">
          {error}.{" "}
          <Link
            href="/forgot-password"
            className="font-bold underline underline-offset-4"
          >
            Get a new link
          </Link>
        </p>
      )}
      {token && (
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>New password</FormLabel>
                <FormControl>
                  <Input
                    type="password"
                    autoComplete="new-password"
                    {...field}
                  />
                </FormControl>
                {!fieldState.error && (
                  <FormDescription className="text-foreground">
                    At least 8 characters.
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Please wait
              </>
            ) : (
              "Save new password"
            )}
          </Button>
        </form>
      )}
    </Form>
  );
};

export default ResetPasswordForm;
