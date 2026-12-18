import { useEffect, useRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: 'primary' | 'danger' | 'ghost';
};

export function Button({ tone, className = '', type = 'button', ...props }: ButtonProps) {
  return <button className={`btn ${tone ? `btn--${tone}` : ''} ${className}`} type={type} {...props} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field">
    {label}
    {children}
    {hint && <span className="field-hint">{hint}</span>}
  </label>;
}

export function PageHeading({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <div className="page-head">
    <div><h1>{title}</h1>{children && <p>{children}</p>}</div>
    {action}
  </div>;
}

export function Dialog({ label, onClose, children, className }: {
  label: string; onClose: () => void; children: ReactNode; className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => element.close();
  }, []);

  return <dialog ref={dialog} className={className ? `dialog ${className}` : 'dialog'} aria-label={label} onCancel={(event) => { event.preventDefault(); onClose(); }}>
    {children}
  </dialog>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <section className="card empty">
    <h2>{title}</h2>
    {children && <p className="muted">{children}</p>}
    {action && <div className="btn-row">{action}</div>}
  </section>;
}

export function assetUrl(campaignId: string, assetId: string) {
  return `gm-asset://local/${encodeURIComponent(campaignId)}/${encodeURIComponent(assetId)}`;
}
