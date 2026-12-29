import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

const Logo = () => (
  <Link
    href="/"
    className="inline-flex items-center gap-2 font-heading text-2xl font-extrabold"
  >
    <svg aria-hidden="true" className="size-8" viewBox="0 0 30 30">
      <g className="stroke-ink" strokeWidth="2" strokeLinejoin="round">
        <path d="M4 5l19-2 3 18-7 6-13 1z" fill="#ffe666" />
        <path d="M26 21l-6 .6-1 5.4z" fill="#c92a10" />
      </g>
    </svg>
    {SITE_NAME}
  </Link>
);

export default Logo;
