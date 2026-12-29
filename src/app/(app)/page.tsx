import HomeActions from "@/components/HomeActions";
import { SITE_NAME } from "@/lib/site";

const STEPS = [
  {
    title: "Share your link",
    text: "Put it in your bio, story or group chat.",
    color: "bg-lemon",
  },
  {
    title: "Get anonymous messages",
    text: "People write without an account. You never see who sent it.",
    color: "bg-sky",
  },
  {
    title: "Answer the good ones",
    text: "Your reply and the message appear on your page.",
    color: "bg-mint",
  },
];

const CONTROLS = [
  "Filter abusive messages",
  "Block a sender",
  "Report a message",
  "Pause your page any time",
];

const slipText = "font-heading text-lg leading-snug font-bold md:text-2xl";

/** Sample messages dropping into a box. */
const MessageBox = () => (
  <div className="mx-auto flex w-full max-w-lg flex-col items-center text-ink">
    <p
      className={`slip w-4/5 -rotate-5 self-start bg-lemon p-5 ${slipText}`}
    >
      What song do you play when nobody is around?
    </p>
    <p className={`slip w-2/3 rotate-4 self-end bg-sky p-5 ${slipText}`}>
      You were right about the haircut.
    </p>
    <p
      className={`-mb-8 w-3/4 -rotate-2 rounded-md bg-white p-5 pb-14 ${slipText}`}
    >
      Who made you laugh hardest this year?
    </p>
    <svg
      aria-hidden="true"
      viewBox="0 0 400 185"
      className="relative block w-full"
    >
      <path d="M20 40L380 40 364 186 36 186z" fill="#c92a10" />
      <path d="M20 40L380 40 377 66 23 66z" fill="#a31f0a" />
      <rect y="14" width="400" height="34" rx="10" fill="#ff6a4d" />
      <rect x="60" y="24" width="280" height="12" rx="6" className="fill-ink" />
      <path d="M150 92l96-7 7 52-20 17-76 5z" className="fill-lemon" />
      <path d="M253 137l-19 2-1 15z" fill="#d9bd2f" />
      <path
        d="M168 108l62-4M170 122l44-3"
        className="stroke-ink"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

export default function Home() {
  return (
    <>
      <main>
        <section className="overflow-x-clip px-5 pt-6 md:px-6 md:pt-10">
          <div className="container mx-auto grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
            <div className="lg:pb-10">
              <h1 className="text-5xl leading-none font-extrabold tracking-tight text-balance md:text-7xl">
                Get the messages people never say out loud
              </h1>
              <p className="mt-5 mb-7 max-w-lg text-lg md:text-xl">
                Share one link. Friends write you anonymous messages, and you
                answer the ones you like.
              </p>
              <div className="flex flex-wrap gap-3">
                <HomeActions />
              </div>
            </div>
            <MessageBox />
          </div>
        </section>

        <section className="bg-card px-5 py-12 text-card-foreground md:px-6 md:py-18">
          <div className="container mx-auto">
            <h2 className="mb-6 text-4xl font-extrabold md:text-5xl">
              How it works
            </h2>
            <ol className="grid gap-4 md:grid-cols-3">
              {STEPS.map(({ title, text, color }) => (
                <li key={title} className={`rounded-xl p-6 text-ink ${color}`}>
                  <h3 className="mb-1 text-2xl font-extrabold">{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-ink px-5 pt-12 pb-10 text-white md:px-6 md:pt-16">
          <div className="container mx-auto grid items-center gap-7 md:grid-cols-2 md:gap-16">
            <div>
              <h2 className="mb-2 text-4xl font-extrabold md:text-5xl">
                You stay in charge
              </h2>
              <p className="text-lg text-white/85">
                Anonymous shouldn&apos;t mean anything goes.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2.5">
              {CONTROLS.map((control) => (
                <li
                  key={control}
                  className="rounded-full bg-white/15 px-4 py-2.5 font-semibold"
                >
                  {control}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="bg-ink px-5 pb-8 text-sm text-white/75 md:px-6">
        <p className="container mx-auto">
          &copy; 2026 {SITE_NAME}. All rights reserved.
        </p>
      </footer>
    </>
  );
}
