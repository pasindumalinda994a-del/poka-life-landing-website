import * as React from "react";

export interface ContainerProps
  extends React.HTMLAttributes<HTMLDivElement> {}

export function Container({ className = "", ...props }: ContainerProps) {
  const classes = ["layout-container", className].filter(Boolean).join(" ");
  return <div className={classes} {...props} />;
}

