import Logo from "@/components/Logo";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="min-h-dvh bg-lemon pb-12 dark:bg-background">
      <header className="px-5 py-4 md:px-8">
        <Logo />
      </header>
      <main className="mx-auto max-w-md px-5 pt-6 md:pt-14">{children}</main>
    </div>
  );
}
