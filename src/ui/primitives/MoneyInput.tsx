import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { formatMinorInput, parseMoneyToMinor } from "../../lib/format";
import { Input } from "./Field";

type MoneyInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> & {
  valueMinor: number | null;
  onValueChange: (minor: number | null) => void;
};

/**
 * A PHP amount input that keeps centavos as an integer. Typing stays raw while
 * focused; blurting formats to two decimals. Invalid text never overwrites the
 * last valid value.
 */
export function MoneyInput({
  valueMinor,
  onValueChange,
  onFocus,
  onBlur,
  id,
  ...props
}: MoneyInputProps) {
  const [display, setDisplay] = useState(() => formatMinorInput(valueMinor));
  const [focused, setFocused] = useState(false);
  const lastValid = useRef(valueMinor);

  useEffect(() => {
    if (!focused) setDisplay(formatMinorInput(valueMinor));
    lastValid.current = valueMinor;
  }, [valueMinor, focused]);

  return (
    <div className="money-input">
      <span className="money-input__symbol" aria-hidden="true">
        ₱
      </span>
      <Input
        {...props}
        id={id}
        inputMode="decimal"
        autoComplete="off"
        value={display}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onChange={(event) => {
          const raw = event.target.value;
          setDisplay(raw);
          if (!raw.trim()) {
            lastValid.current = null;
            onValueChange(null);
            return;
          }
          const parsed = parseMoneyToMinor(raw);
          if (parsed !== null) {
            lastValid.current = parsed;
            onValueChange(parsed);
          }
        }}
        onBlur={(event) => {
          setFocused(false);
          const parsed = parseMoneyToMinor(display);
          const next = parsed ?? lastValid.current;
          setDisplay(formatMinorInput(next));
          onValueChange(next);
          onBlur?.(event);
        }}
      />
    </div>
  );
}
