import * as React from "react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = "", children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={`inline-flex items-center justify-center bg-white rounded-md border-2 border-white bg-transparent px-6 py-3 text-sm font-medium text-black transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 disabled:pointer-events-none disabled:opacity-50 ${className}`}
        {...props}
      >
        {children ?? "Start Experience"}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button };
