import Link from "next/link";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";

export default function UserNotFound() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="px-5 py-4 md:px-8">
        <Logo />
      </header>
      <main className="m-auto flex max-w-md flex-col items-start gap-5 p-5 pb-24">
        <div className="slip -rotate-2 bg-lemon p-6 pr-12 text-ink">
          <h1 className="text-4xl leading-none font-extrabold md:text-5xl">
            User not found
          </h1>
        </div>
        <p className="text-lg">
          Check the link for typos, or ask the person to send it again.
        </p>
        <Button asChild size="lg">
          <Link href="/">Go to the home page</Link>
        </Button>
      </main>
    </div>
  );
}
