import {
  Brush,
  CheckCircle2,
  Droplets,
  Hammer,
  Leaf,
  LoaderCircle,
  Paintbrush,
  ShieldCheck,
  Shirt,
  Snowflake,
  Sparkles,
  Wrench,
  Zap,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useLang } from "./i18n.jsx";

const SERVICE_ICONS = [
  [/clean/i, Sparkles],
  [/plumb/i, Droplets],
  [/electric/i, Zap],
  [/\bac\b|air condition/i, Snowflake],
  [/carpent/i, Hammer],
  [/paint/i, Paintbrush],
  [/garden/i, Leaf],
  [/laundry/i, Shirt],
  [/appliance/i, Wrench],
  [/pest/i, ShieldCheck],
];

export function ServiceIcon({ name = "", className = "" }) {
  const Icon = SERVICE_ICONS.find(([pattern]) => pattern.test(name))?.[1] || Wrench;
  return <span className={`service-icon ${className}`} aria-hidden="true"><Icon size={22} strokeWidth={1.8} /></span>;
}

export function LoadingState({ label }) {
  const { t } = useLang();
  return (
    <div className="state-panel" role="status" aria-live="polite">
      <LoaderCircle className="spinner" size={24} aria-hidden="true" />
      <span>{label || t("common.loading")}</span>
    </div>
  );
}

export function ErrorState({ title, message, onRetry }) {
  const { t } = useLang();
  return (
    <div className="state-panel state-error" role="alert">
      <span className="state-icon"><Wrench size={20} aria-hidden="true" /></span>
      <div>
        <strong>{title || t("common.somethingWrong")}</strong>
        <p>{message || t("common.loadError")}</p>
      </div>
      {onRetry && <button className="text-button" type="button" onClick={onRetry}>{t("common.tryAgain")}</button>}
    </div>
  );
}

export function PageHeading({ eyebrow, title, description, align = "left" }) {
  return (
    <div className={`page-heading page-heading-${align}`}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1>{title}</h1>
      {description && <p className="page-description">{description}</p>}
    </div>
  );
}

export function ServiceCard({ service, serviceName, description, priceLabel, bookLabel, detailsLabel, onBook }) {
  return (
    <article className="service-card">
      <div className="service-card-top">
        <ServiceIcon name={service.name} />
        <span className="service-card-arrow" aria-hidden="true">↗</span>
      </div>
      <h3>{serviceName}</h3>
      <p>{description}</p>
      <div className="service-card-bottom">
        <span className="service-price">{priceLabel}</span>
        <span className="service-card-actions">{detailsLabel && <Link className="book-link" to={`/service/${service.id}`}>{detailsLabel}</Link>}{onBook && <button className="book-link" type="button" onClick={onBook}>{bookLabel}<span aria-hidden="true"> →</span></button>}</span>
      </div>
    </article>
  );
}

export function TrustNote({ children }) {
  return <span className="trust-note"><CheckCircle2 size={15} aria-hidden="true" />{children}</span>;
}

export function Field({ label, hint, children, className = "" }) {
  return <label className={`field ${className}`.trim()}><span className="field-label">{label}</span>{children}{hint && <small className="field-hint">{hint}</small>}</label>;
}
