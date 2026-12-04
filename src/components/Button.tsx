import type { ButtonHTMLAttributes } from "react";
import { cn } from "../lib/cn";

const Button = ({
  className,
  variant = "bold",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "bold" | "light" | "danger" }) => (
  <button
    className={cn(
      "rounded-full px-8 py-3 font-body font-semibold tracking-wide transition active:scale-95 disabled:opacity-40",
      {
        bold: "bg-primary text-bg shadow-[0_8px_30px_-6px] shadow-primary/60",
        light: "border border-white/10 bg-white/5 text-fg backdrop-blur",
        danger: "border border-fail/50 bg-fail/15 text-fail",
      }[variant],
      className
    )}
    {...props}
  />
);

export default Button;
