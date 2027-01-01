import { useState, type FormEvent } from 'react';
import { Plus, Zap } from 'lucide-react';

interface Props {
  placeholder: string;
  ariaLabel: string;
  onQuickAdd: (name: string) => Promise<void> | void;
}

/**
 * One-input quick add: type a name, press Enter, done. Everything else
 * gets sensible defaults and can be filled in later via Edit — the full
 * form is optional, not a gate.
 */
export default function QuickAdd({ placeholder, ariaLabel, onQuickAdd }: Props) {
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const name = value.trim();
    if (!name || busy) return;
    setBusy(true);
    try {
      await onQuickAdd(name);
      setValue('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="quick-add" onSubmit={handleSubmit}>
      <Zap size={16} aria-hidden="true" />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        enterKeyHint="done"
      />
      <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !value.trim()}>
        <Plus size={15} /> {busy ? 'Adding…' : 'Add'}
      </button>
    </form>
  );
}
