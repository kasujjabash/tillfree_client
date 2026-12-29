import Image from "next/image";

import navyLogo from "@/assets/brand/tillfree-logo-navy.svg";
import mark from "@/assets/brand/tillfree-mark.svg";
import whiteLogo from "@/assets/brand/tillfree-logo-white.svg";
import { cn } from "@/lib/utils";

/** The Tillfree logo. Use `white` on navy surfaces and `navy` on light ones; set the height with `className`. */
export function Logo({ variant = "navy", className }: { variant?: "navy" | "white"; className?: string }) {
  return (
    <Image src={variant === "white" ? whiteLogo : navyLogo} alt="Tillfree" loading="eager" className={cn("h-7 w-auto", className)} />
  );
}

/** The symbol on its own, for tight spaces. Decorative: the name is always nearby. */
export function LogoMark({ className }: { className?: string }) {
  return <Image src={mark} alt="" loading="eager" className={cn("h-5 w-auto", className)} />;
}
