import type { ComponentProps } from "react";

/**
 * Nút bấm. Khi bị khóa vẫn giữ được tiêu điểm (aria-disabled thay cho disabled), để người
 * dùng bàn phím không bị mất chỗ, ví dụ lúc bấm Vòng sau tới khung cuối.
 */
export function Button({
  disabled = false,
  onClick,
  className = "",
  ...rest
}: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={`button ${className}`}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      {...rest}
    />
  );
}
