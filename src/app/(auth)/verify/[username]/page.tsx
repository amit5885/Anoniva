"use client";
import React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { verifySchema } from "@/schemas/verifySchema";
import axios, { AxiosError } from "axios";
import { apiResponse } from "@/types/apiResponse";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ResendCode from "@/components/ResendCode";

function VerifyAccount() {
  const router = useRouter();
  const param = useParams<{ username: string }>();
  const { toast } = useToast();

  const form = useForm<z.infer<typeof verifySchema>>({
    resolver: zodResolver(verifySchema),
    defaultValues: {
      code: "",
    },
  });

  const onSubmit = async (data: z.infer<typeof verifySchema>) => {
    try {
      const response = await axios.post<apiResponse>("/api/verify-code", {
        username: param.username,
        code: data.code,
      });
      toast({
        title: "Email verified",
        description: response.data.message,
      });
      router.replace(`/signin`);
    } catch (err) {
      if (err instanceof Error) {
        const axiosError = err as AxiosError<apiResponse>;
        toast({
          title: "Verification failed",
          description: axiosError.response?.data.message,
          variant: "destructive",
        });
      }
    }
  };

  return (
    <>
      <h1 className="text-5xl leading-none font-extrabold tracking-tight">
        Check your email
      </h1>
      <p className="mt-3 mb-7 text-lg">We sent you a 6-digit code. Enter it to finish creating your page.</p>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            name="code"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Verification code</FormLabel>
                <FormControl>
                  <Input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="h-16 text-center font-heading text-3xl font-bold tracking-[0.3em]"
                    {...field}
                    onChange={(e) =>
                      // Codes are often pasted with spaces around them.
                      field.onChange(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                  />
                </FormControl>

                <FormMessage />
              </FormItem>
            )}
          />
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={form.formState.isSubmitting}
          >
            Verify
          </Button>
        </form>
      </Form>
      <p className="mt-8 mb-3 text-center">
        No email, or an old code? Check your spam folder first.
      </p>
      <ResendCode username={param.username} />
      <p className="mt-6 text-center">
        Wrong email address?{" "}
        <Link
          href="/signup"
          className="font-bold underline underline-offset-4"
        >
          Sign up again
        </Link>
      </p>
    </>
  );
}

export default VerifyAccount;
