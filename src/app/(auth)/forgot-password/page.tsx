"use client";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosError } from "axios";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { forgotPasswordSchema } from "@/schemas/passwordResetSchema";
import { apiResponse } from "@/types/apiResponse";

const ForgotPasswordPage = () => {
  const [sentTo, setSentTo] = useState<string>();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof forgotPasswordSchema>>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });
  const { isSubmitting } = form.formState;

  const onSubmit = async (data: z.infer<typeof forgotPasswordSchema>) => {
    try {
      await axios.post<apiResponse>("/api/forgot-password", data);
      setSentTo(data.email);
    } catch (err) {
      const axiosError = err as AxiosError<apiResponse>;
      toast({
        title: "Couldn't send the link",
        description: axiosError.response?.data.message ?? "Please try again.",
        variant: "destructive",
      });
    }
  };

  if (sentTo) {
    return (
      <div role="status">
        <h1 className="text-5xl leading-none font-extrabold tracking-tight">
          Check your email
        </h1>
        <p className="mt-3 text-lg wrap-anywhere">
          If <strong>{sentTo}</strong> has an account, we&apos;ve sent a link to
          choose a new password. It works for 30 minutes.
        </p>
        <p className="mt-6">
          No email? Check your spam folder, and that this is the address you
          signed up with.{" "}
          <button
            type="button"
            onClick={() => setSentTo(undefined)}
            className="font-bold underline underline-offset-4"
          >
            Try again
          </button>
        </p>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-5xl leading-none font-extrabold tracking-tight">
        Forgot your password?
      </h1>
      <p className="mt-3 mb-7 text-lg">
        Enter your email and we&apos;ll send you a link to choose a new one.
      </p>

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-5"
        >
          <FormField
            name="email"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" {...field} />
                </FormControl>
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
              "Send me a link"
            )}
          </Button>
        </form>
      </Form>
      <p className="mt-6 text-center">
        Remembered it?{" "}
        <Link
          href="/signin"
          className="font-bold underline underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </>
  );
};

export default ForgotPasswordPage;
