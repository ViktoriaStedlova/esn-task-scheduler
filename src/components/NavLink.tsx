"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function NavLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const active = pathname?.startsWith(href);

  return (
    <Link
      href={href}
      className={`px-3 py-2 border-b-2 -mb-px transition-colors ${
        active
          ? "border-esn-blue text-esn-blue font-medium"
          : "border-transparent text-neutral-600 hover:text-neutral-900"
      }`}
    >
      {children}
    </Link>
  );
}
