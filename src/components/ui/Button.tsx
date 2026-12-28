import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "danger" | "onBoard";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "border border-line bg-surface text-ink hover:border-control hover:bg-paper",
  danger: "border border-danger/40 bg-surface text-danger hover:bg-danger-soft",
  onBoard: "bg-tool text-ink hover:bg-white",
};

/** Also used for links and Clerk buttons that should look like a button. */
export function buttonStyles(variant: Variant = "primary") {
  return `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant, type = "button", className = "", ...props }: ButtonProps) {
  return <button type={type} className={`${buttonStyles(variant)} ${className}`} {...props} />;
}
