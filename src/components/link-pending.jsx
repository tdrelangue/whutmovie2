"use client";

import { useLinkStatus } from "next/link";

// Put inside a <Link> that is `relative`: a moving line under it while the next
// page loads. It waits a moment first, so quick pages never flash it.
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className="link-pending" data-pending={pending || undefined} />;
}
