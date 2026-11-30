import { useId, type ReactNode } from "react";

type SectionCardProps = {
  title: string;
  meta?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  footer?: ReactNode;
};

export function SectionCard({
  title,
  meta,
  action,
  children,
  className,
  bodyClassName,
  footer
}: SectionCardProps) {
  const titleId = useId();

  return (
    <section
      className={["card", className ?? ""].filter(Boolean).join(" ")}
      aria-labelledby={titleId}
    >
      <div className="card__header">
        <div className="card__heading">
          <h2 className="card__title" id={titleId}>
            {title}
          </h2>
          {meta ? <span className="card__meta">{meta}</span> : null}
        </div>
        {action}
      </div>
      <div className={["card__body", bodyClassName ?? ""].filter(Boolean).join(" ")}>
        {children}
      </div>
      {footer ? <div className="card__footer">{footer}</div> : null}
    </section>
  );
}
