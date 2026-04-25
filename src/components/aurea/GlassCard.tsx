import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function GlassCard({
  children,
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={cn(
        "glass rounded-3xl p-6 transition-smooth hover:shadow-float",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}