import type { ButtonHTMLAttributes } from "react";
import { cn } from "../lib/cn";

const Btn = ({
  className,
  variant = "bold",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "bold" | "light" }) => (
  <button
    className={cn(
      "rounded-lg border-2 px-6 py-3 font-title tracking-wider transition active:scale-95 disabled:opacity-40",
      variant === "bold"
        ? "border-primary bg-primary/15 text-primary shadow-[0_0_20px_rgb(201_162_90/0.25)]"
        : "border-border bg-card/70 text-muted",
      className
    )}
    {...props}
  />
);

export default Btn;
