"use client";
import React from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { User } from "next-auth";
import Logo from "@/components/Logo";
import { Button } from "@/components/ui/button";

const Navbar = () => {
  const { data: session } = useSession();

  const user: User = session?.user;

  return (
    <nav className="px-4 py-3 md:px-6 md:py-4">
      <div className="container mx-auto flex items-center justify-between gap-4">
        <Logo />
        {session ? (
          <div className="flex min-w-0 items-center gap-4">
            <span className="hidden truncate sm:inline">
              Welcome, {user?.username || user?.email}
            </span>
            <Button variant="outline" onClick={() => signOut()}>
              Log out
            </Button>
          </div>
        ) : (
          <Button asChild variant="outline">
            <Link href="/signin">Log in</Link>
          </Button>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
