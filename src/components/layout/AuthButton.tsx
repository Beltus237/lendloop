import { Show, SignInButton } from "@clerk/nextjs";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/Button";

interface AuthButtonProps {
  label?: string;
  variant?: "primary" | "secondary";
}

/** Sign-in for visitors, and a way back to the tools for signed-in members. */
export function AuthButton({ label = "Sign in to lend or borrow", variant = "primary" }: AuthButtonProps) {
  return (
    <>
      <Show when="signed-out">
        <SignInButton mode="modal" forceRedirectUrl="/tools" signUpForceRedirectUrl="/tools">
          <button type="button" className={buttonStyles(variant)}>
            {label}
          </button>
        </SignInButton>
      </Show>
      <Show when="signed-in">
        <Link href="/tools" className={buttonStyles(variant)}>
          Browse tools
        </Link>
      </Show>
    </>
  );
}
