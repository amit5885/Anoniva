"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";

const HomeActions = () => {
  const { status } = useSession();

  if (status === "authenticated") {
    return (
      <Button asChild size="lg">
        <Link href="/dashboard">Open your inbox</Link>
      </Button>
    );
  }
  return (
    <>
      <Button asChild size="lg" className="grow sm:grow-0">
        <Link href="/signup">Create your page</Link>
      </Button>
      <Button asChild size="lg" variant="outline">
        <Link href="/signin">Log in</Link>
      </Button>
    </>
  );
};

export default HomeActions;
