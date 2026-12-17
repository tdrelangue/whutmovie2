import Link from "next/link";
import { LinkPending } from "@/components/link-pending";
import { cn } from "@/lib/utils";

// A filter or sort choice: says which one is on, and shows when it's loading.
export function FilterLink({ isActive, className, children, ...props }) {
  return (
    <Link aria-current={isActive ? "true" : undefined} className={cn("relative", className)} {...props}>
      {children}
      <LinkPending />
    </Link>
  );
}
