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
        className={`inline-flex items-center justify-center rounded-md border-2 border-white px-6 py-3 text-[16px] font-medium uppercase text-white transition-colors disabled:pointer-events-none disabled:opacity-50 ${className}`}
        {...props}
      >
        {children ?? "Explore the legend"}
      </button>
    );
  }
);

Button.displayName = "Button";

export { Button };
