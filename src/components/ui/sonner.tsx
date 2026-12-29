"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"

import { MessageIcon } from "@/components/feedback/message-tones"
import { Spinner } from "@/components/feedback/spinner"

const icons: ToasterProps["icons"] = {
  success: <MessageIcon tone="success" />,
  info: <MessageIcon tone="info" />,
  warning: <MessageIcon tone="warning" />,
  error: <MessageIcon tone="danger" />,
  loading: <Spinner size={18} />,
}

/** Short messages after an action. The library's own look is overridden, hence the "!". */
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="bottom-right"
    closeButton
    duration={5000}
    icons={icons}
    toastOptions={{
      classNames: {
        toast: "items-center! gap-3! rounded-2xl! p-3.5! pr-10! font-sans! shadow-[0_12px_32px_-8px_rgb(16_38_84/0.22)]!",
        default: "border-border! bg-popover!",
        success: "border-success-solid/30! bg-success-subtle!",
        error: "border-destructive-solid/30! bg-destructive-subtle!",
        warning: "border-warning-solid/35! bg-warning-subtle!",
        info: "border-primary/25! bg-primary-subtle!",
        icon: "m-0! size-8! shrink-0! justify-center!",
        title: "text-[13.5px]! leading-5! font-semibold! text-foreground!",
        description: "mt-0.5! text-[13px]! leading-[18px]! text-secondary-foreground!",
        closeButton: "top-3! right-3! left-auto! size-6! translate-0! border-0! bg-transparent! text-muted-foreground! hover:bg-foreground/5! hover:text-foreground!",
      },
    }}
    {...props}
  />
)

export { Toaster }
