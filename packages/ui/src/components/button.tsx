import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"
import { KirimForm } from "@bantu/ui/components/kirim-form"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-full font-bold max-w-full whitespace-nowrap no-underline max-sm:leading-snug max-sm:whitespace-normal transition-[scale,background-color,box-shadow] duration-200 ease-pegas select-none active:scale-95 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default: "bg-hijau text-white active:bg-hijau-gelap pointer-fine:hover:scale-103",
        outline: "text-teks shadow-[inset_0_0_0_2px_var(--teks)] active:bg-white/35 pointer-fine:hover:scale-103",
        secondary: "bg-mint text-teks pointer-fine:hover:scale-103",
        putih: "bg-white text-hijau pointer-fine:hover:scale-103",
        terang: "bg-terang text-teks pointer-fine:hover:scale-103",
        ghost: "text-teks hover:bg-abu aria-expanded:bg-abu",
        destructive: "bg-bahaya text-white pointer-fine:hover:scale-103",
        link: "text-hijau underline underline-offset-4",
      },
      size: {
        default: "min-h-12 px-5",
        sm: "min-h-11 px-4 text-base",
        lg: "min-h-[58px] px-[30px]",
        icon: "size-11",
        "icon-sm": "size-11",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : props.type === "submit" ? KirimForm : "button"
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
}

export { Button, buttonVariants }
