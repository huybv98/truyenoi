import * as React from "react"
import { cn } from "@/lib/utils"
// The ssr entry: this primitive renders in Server Components, where the default entry (React context) cannot load.
import { CaretDown } from "@phosphor-icons/react/dist/ssr"

type NativeSelectProps = Omit<React.ComponentProps<"select">, "size"> & {
  size?: "sm" | "default"
}

function NativeSelect({
  className,
  size = "default",
  ...props
}: NativeSelectProps) {
  return (
    <div
      className={cn(
        "group/native-select relative w-fit has-[select:disabled]:opacity-50",
        className
      )}
      data-slot="native-select-wrapper"
      data-size={size}
    >
      <select
        data-slot="native-select"
        data-size={size}
        className="h-11 w-full min-w-0 appearance-none rounded-lg border border-line bg-sf py-1 pr-8 pl-3 text-base shadow-1 transition-colors outline-none focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ac disabled:pointer-events-none disabled:cursor-not-allowed aria-invalid:border-destructive md:text-sm"
        {...props}
      />
      <CaretDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-mu select-none" aria-hidden="true" data-slot="native-select-icon" />
    </div>
  )
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

function NativeSelectOptGroup({
  className,
  ...props
}: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("bg-[Canvas] text-[CanvasText]", className)}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
