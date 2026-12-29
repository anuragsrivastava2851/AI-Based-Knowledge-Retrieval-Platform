import { Link } from "@tanstack/react-router";

import { Logo } from "./Logo";
import { container } from "./shared";

const columns = [
  {
    title: "Product",
    links: [
      { href: "#features", label: "Features" },
      { href: "#how-it-works", label: "How it works" },
      { href: "#agents", label: "Agents" },
    ],
  },
  {
    title: "Explore",
    links: [
      { href: "#domains", label: "Domains" },
      { href: "#analytics", label: "Analytics" },
      { href: "#faq", label: "FAQ" },
    ],
  },
];

const linkClass = "text-sm text-muted-foreground transition-colors hover:text-foreground";

export function Footer() {
  return (
    <footer className="border-t bg-tint-lavender/50">
      <div className={`${container} grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4`}>
        <div className="sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-muted-foreground">
            Ask your documents anything. Get answers you can verify.
          </p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="text-sm font-bold">{col.title}</h2>
            <ul className="mt-4 space-y-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className={linkClass}>
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <nav aria-label="Account">
          <h2 className="text-sm font-bold">Account</h2>
          <ul className="mt-4 space-y-3">
            <li>
              <Link to="/login" className={linkClass}>
                Login
              </Link>
            </li>
            <li>
              <Link to="/signup" className={linkClass}>
                Get started
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <div className="border-t">
        <p className={`${container} py-6 text-sm text-muted-foreground`}>
          © 2026 Knowledge Assistant. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
