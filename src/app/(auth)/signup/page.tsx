"use client";
import { SITE_URL } from "@/lib/site";
import { Suspense, useState, useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import * as z from "zod";
import Link from "next/link";
import { useDebounceCallback } from "usehooks-ts";
import { useToast } from "@/hooks/use-toast";
import { useRouter } from "next/navigation";
import { signupSchema } from "@/schemas/signupSchema";
import axios, { AxiosError } from "axios";
import { apiResponse } from "@/types/apiResponse";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import GoogleLogin from "@/components/GoogleLogin";
import { Loader2 } from "lucide-react";

type UsernameCheck = {
  username: string;
  message: string;
  isAvailable: boolean;
};

const SignupPage = () => {
  const [username, setUsername] = useState("");
  const [usernameCheck, setUsernameCheck] = useState<UsernameCheck>();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const debounced = useDebounceCallback(setUsername, 300);
  const { toast } = useToast();
  const router = useRouter();

  //zod implementation
  const form = useForm<z.infer<typeof signupSchema>>({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      username: "",
      email: "",
      password: "",
    },
  });

  useEffect(() => {
    if (!username) return;
    // A slow answer about an earlier name must not replace a newer one.
    let isOutdated = false;

    const checkUsername = async () => {
      let result: UsernameCheck;
      try {
        const { data } = await axios.get<apiResponse>(
          "/api/check-unique-user",
          { params: { username } },
        );
        result = { username, message: data.message, isAvailable: true };
      } catch (err) {
        const axiosError = err as AxiosError<apiResponse>;
        result = {
          username,
          message:
            axiosError.response?.data.message ??
            "Error while checking unique username.",
          isAvailable: false,
        };
      }
      if (!isOutdated) setUsernameCheck(result);
    };

    checkUsername();
    return () => {
      isOutdated = true;
    };
  }, [username]);

  const typedUsername = useWatch({ control: form.control, name: "username" });
  // Shown only while it is about the name in the field.
  const currentCheck =
    typedUsername && usernameCheck?.username === typedUsername
      ? usernameCheck
      : undefined;

  const onSubmit = async (data: z.infer<typeof signupSchema>) => {
    setIsSubmitting(true);

    try {
      await axios.post<apiResponse>("/api/signup", data);
      router.replace(`/verify/${data.username}`);
    } catch (err) {
      if (err instanceof Error) {
        const axiosError = err as AxiosError<apiResponse>;
        toast({
          title: "Signup failed",
          description: axiosError.response?.data.message,
          variant: "destructive",
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <h1 className="text-5xl leading-none font-extrabold tracking-tight">
        Make your page
      </h1>
      <p className="mt-3 mb-7 text-lg">Pick a name and start getting messages.</p>

      <Form {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-5"
        >
          <FormField
            name="username"
            control={form.control}
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input
                    autoComplete="username"
                    autoCapitalize="none"
                    {...field}
                    onChange={(e) => {
                      field.onChange(e);
                      debounced(e.target.value);
                    }}
                  />
                </FormControl>
                <FormDescription className="wrap-anywhere text-foreground">
                  Your link: {new URL(SITE_URL).host}/u/
                  {typedUsername || "yourname"}
                </FormDescription>
                <p
                  aria-live="polite"
                  className={`text-sm font-medium empty:hidden ${currentCheck?.isAvailable ? "text-success" : "text-destructive"}`}
                >
                  {!fieldState.error && currentCheck?.message}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            name="email"
            control={form.control}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" {...field} />
                </FormControl>
                <FormDescription className="text-foreground">
                  We&apos;ll also email you about new messages. You can turn
                  that off.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel>Password</FormLabel>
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
              "Create your page"
            )}
          </Button>
        </form>
      </Form>
      <Suspense>
        <GoogleLogin />
      </Suspense>
      <p className="mt-6 text-center">
        Already have a page?{" "}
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

export default SignupPage;
