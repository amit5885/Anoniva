"use client";
import { useState } from "react";
import axios from "axios";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import type { PublicReplyPage } from "@/lib/publicReplies";

// Fixed time zone, so the server and the browser print the same date.
const dateFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
});

type PublicRepliesProps = {
  username: string;
  firstPage: PublicReplyPage;
};

const PublicReplies = ({ username, firstPage }: PublicRepliesProps) => {
  const [replies, setReplies] = useState(firstPage.replies);
  const [hasMore, setHasMore] = useState(firstPage.hasMore);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  if (replies.length === 0) {
    return null;
  }

  const showMore = async () => {
    setIsLoading(true);
    try {
      const { data } = await axios.get<PublicReplyPage>("/api/public-replies", {
        params: { username, before: replies[replies.length - 1].repliedAt },
      });
      setReplies((previous) => [...previous, ...data.replies]);
      setHasMore(data.hasMore);
    } catch {
      toast({
        title: "Error",
        description: "Failed to load more replies",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="my-6">
      <h2 className="mb-4 text-2xl font-semibold tracking-tight">
        Replies from @{username}
      </h2>
      <div className="grid gap-4">
        {replies.map(({ content, reply, repliedAt }) => (
          <Card key={repliedAt} className="wrap-anywhere">
            <CardHeader>
              <CardTitle className="text-lg leading-snug">{content}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-wrap">{reply}</p>
              <p className="mt-3 text-sm text-muted-foreground">
                {dateFormat.format(new Date(repliedAt))}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
      {hasMore && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" disabled={isLoading} onClick={showMore}>
            {isLoading && <Loader2 className="animate-spin" />}
            Show more
          </Button>
        </div>
      )}
    </section>
  );
};

export default PublicReplies;
