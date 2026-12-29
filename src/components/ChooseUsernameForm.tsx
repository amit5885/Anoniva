"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosError } from "axios";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { useForm, useWatch } from "react-hook-form";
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
import { SITE_URL } from "@/lib/site";
import { chooseUsernameSchema } from "@/schemas/signupSchema";
import { apiResponse } from "@/types/apiResponse";

type ChooseUsernameFormProps = { token: string; email: string };

const ChooseUsernameForm = ({ token, email }: ChooseUsernameFormProps) => {
  const form = useForm<z.infer<typeof chooseUsernameSchema>>({
    resolver: zodResolver(chooseUsernameSchema),
    defaultValues: { username: "" },
  });
  const username = useWatch({ control: form.control, name: "username" });
  const { isSubmitting } = form.formState;

  const onSubmit = async (data: z.infer<typeof chooseUsernameSchema>) => {
    try {
      await axios.post<apiResponse>("/api/google-signup", { ...data, token });
      // The account exists now, so Google can log in to it.
      await signIn(
        "google",
        { callbackUrl: "/dashboard" },
        { login_hint: email },
      );
    } catch (err) {
      const axiosError = err as AxiosError<apiResponse>;
      form.setError("username", {
        message:
          axiosError.response?.data.message ??
          "Something went wrong, please try again",
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <FormField
          name="username"
          control={form.control}
          render={({ field }) => (
            <FormItem>
              <FormLabel>Username</FormLabel>
              <FormControl>
                <Input
                  autoComplete="username"
                  autoCapitalize="none"
                  {...field}
                />
              </FormControl>
              <FormDescription className="wrap-anywhere text-foreground">
                Your link: {new URL(SITE_URL).host}/u/{username || "yourname"}
              </FormDescription>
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
            "Create your page"
          )}
        </Button>
        <p>
          We&apos;ll email you about new messages. You can turn that off in your
          inbox.
        </p>
      </form>
    </Form>
  );
};

export default ChooseUsernameForm;
