import Link from "next/link";
import { ThemeDropdown } from "@/components/theme-dropdown";

export function Nav() {
  return (
    <header className="border-b border-base-300 bg-base-100">
      <div className="navbar mx-auto max-w-6xl px-4">
        <div className="navbar-start">
          <Link className="text-lg font-semibold" href="/">
            RewardRouter
          </Link>
        </div>
        <nav className="navbar-end gap-1">
          <Link className="btn btn-ghost btn-sm" href="/stores">
            Stores
          </Link>
          <Link className="btn btn-ghost btn-sm" href="/orders">
            Orders
          </Link>
          <Link className="btn btn-ghost btn-sm" href="/redeem">
            Redeem
          </Link>
          <Link className="btn btn-primary btn-sm" href="/dashboard">
            Dashboard
          </Link>
          <ThemeDropdown />
        </nav>
      </div>
    </header>
  );
}
