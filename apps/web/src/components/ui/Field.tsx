import type { InputHTMLAttributes } from 'react';
import styles from './Field.module.scss';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export function Field({ label, error, ...rest }: Props) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <input className={styles.input} aria-invalid={!!error} {...rest} />
      {error && <span className={styles.error}>{error}</span>}
    </label>
  );
}
