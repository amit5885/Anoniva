"use client";
import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import axios, { AxiosError } from "axios";
import { Loader2, RefreshCcw } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { MAX_MESSAGE_LENGTH, messageSchema } from "@/schemas/messageSchema";
import { apiResponse } from "@/types/apiResponse";

const FIRST_IDEAS = [
  "What's a book, movie, or song that has had a lasting impact on you?",
  "If you could instantly learn any new skill, what would it be and why?",
  "What's something you've always wanted to try but haven't yet, and what's holding you back?",
];

const SendMessageForm = ({ username }: { username: string }) => {
  const [ideas, setIdeas] = useState(FIRST_IDEAS);
  const [isLoadingIdeas, setIsLoadingIdeas] = useState(false);
  const { toast } = useToast();

  const form = useForm<z.infer<typeof messageSchema>>({
    resolver: zodResolver(messageSchema),
    defaultValues: { content: "" },
  });
  const { isSubmitting } = form.formState;
  const content = useWatch({ control: form.control, name: "content" });

  const pickIdea = (idea: string) => {
    form.setValue("content", idea, { shouldValidate: true });
    // Also scrolls back up to the message on phones.
    form.setFocus("content");
  };

  const onSubmit = async (data: z.infer<typeof messageSchema>) => {
    try {
      const response = await axios.post<apiResponse>("/api/send-message", {
        ...data,
        username,
      });
      toast({ title: response.data.message });
      form.reset();
    } catch (error) {
      const axiosError = error as AxiosError<apiResponse>;
      toast({
        title: "Error",
        description:
          axiosError.response?.data.message ?? "Failed to send message",
        variant: "destructive",
      });
    }
  };

  const loadIdeas = async () => {
    setIsLoadingIdeas(true);
    try {
      const { data } = await axios.post<{ text: string }>(
        "/api/suggest-messages",
      );
      const newIdeas = data.text
        .split("||")
        .map((idea) => idea.trim())
        .filter(Boolean);
      if (newIdeas.length === 0) throw new Error("No ideas returned");
      setIdeas(newIdeas);
    } catch (error) {
      // The current ideas stay, so there is still something to pick.
      const isLimited =
        axios.isAxiosError(error) && error.response?.status === 429;
      toast({
        title: "Couldn't get new ideas",
        description: isLimited
          ? "Too many requests, please try again later"
          : "Please try again in a moment",
        variant: "destructive",
      });
    } finally {
      setIsLoadingIdeas(false);
    }
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[3fr_2fr] lg:gap-14">
      <Form {...form}>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem className="gap-4">
                <div className="-rotate-1 rounded-md bg-lemon p-5 text-ink ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
                  <div className="mb-2 flex items-baseline justify-between gap-4">
                    <FormLabel className="text-ink">Your message</FormLabel>
                    <span className="text-sm">
                      {content.length}/{MAX_MESSAGE_LENGTH}
                    </span>
                  </div>
                  <FormControl>
                    <Textarea
                      placeholder="Say the thing…"
                      className="min-h-44 resize-none rounded-none border-0 bg-transparent p-0 font-heading text-2xl leading-snug font-bold text-ink placeholder:text-ink/65 focus-visible:ring-0 focus-visible:ring-offset-0"
                      {...field}
                    />
                  </FormControl>
                </div>
                <FormMessage />
                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting || !content}
                >
                  {isSubmitting && <Loader2 className="animate-spin" />}
                  {isSubmitting ? "Sending…" : "Send anonymously"}
                </Button>
                <FormDescription className="text-foreground">
                  @{username} won&apos;t see who you are. Your message may be
                  shown publicly if @{username} replies.
                </FormDescription>
              </FormItem>
            )}
          />
        </form>
      </Form>

      <section>
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold">Stuck? Try one</h2>
          <Button
            variant="ghost"
            className="-mr-4"
            disabled={isLoadingIdeas}
            onClick={loadIdeas}
          >
            <RefreshCcw className={isLoadingIdeas ? "animate-spin" : ""} />
            New ideas
          </Button>
        </div>
        <ul className="grid gap-2.5">
          {ideas.map((idea) => (
            <li key={idea}>
              <button
                type="button"
                className="w-full rounded-lg bg-card p-4 text-left font-semibold wrap-anywhere text-card-foreground ring-offset-background hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden"
                onClick={() => pickIdea(idea)}
              >
                {idea}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export default SendMessageForm;
