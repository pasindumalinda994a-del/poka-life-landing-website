import * as React from "react";

type GridVariant = "responsive" | "4" | "8";

export interface GridProps
  extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GridVariant;
}

export function Grid({
  variant = "responsive",
  className = "",
  ...props
}: GridProps) {
  const variantClass =
    variant === "4"
      ? "layout-grid-4"
      : variant === "8"
      ? "layout-grid-8"
      : "layout-grid-responsive";

  const classes = [variantClass, className].filter(Boolean).join(" ");

  return <div className={classes} {...props} />;
}

