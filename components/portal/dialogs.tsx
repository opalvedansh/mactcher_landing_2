'use client';

// The web stand-in for mymatcher's showAlert action sheet: one host mounted
// in Providers, opened from anywhere with showAlert().
import { useEffect, useState } from 'react';
import { Modal } from './ui';
import { Icon } from './icons';

export type AlertButton = { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void | Promise<void> };
type Alert = { title: string; message?: string; buttons: AlertButton[] };

let open: ((a: Alert | null) => void) | null = null;

export function showAlert(title: string, message?: string, buttons: AlertButton[] = [{ text: 'OK' }]) {
  open?.({ title, message, buttons });
}

export function DialogHost() {
  const [alert, setAlert] = useState<Alert | null>(null);
  useEffect(() => {
    open = setAlert;
    return () => { open = null; };
  }, []);
  if (!alert) return null;
  const close = () => setAlert(null);
  // Close first: a handler may open the next dialog.
  const press = (b: AlertButton) => { close(); b.onPress?.(); };
  const cancel = alert.buttons.find((b) => b.style === 'cancel');
  const actions = alert.buttons.filter((b) => b !== cancel);
  // Laid out as the app's ActionSheet: one grouped card of actions, Cancel on its own.
  return (
    <Modal title={alert.title} onClose={close}>
      {alert.message && <p className="action-sheet__message">{alert.message}</p>}
      {actions.length > 0 && (
        <div className="action-sheet__group">
          {actions.map((b) => (
            <button key={b.text} className={b.style === 'destructive' ? 'action-sheet__row action-sheet__row--danger' : 'action-sheet__row'} onClick={() => press(b)}>
              <span className="grow">{b.text}</span>
              {b.style !== 'destructive' && <Icon name="next" size={16} />}
            </button>
          ))}
        </div>
      )}
      {cancel && <button className="action-sheet__cancel" onClick={() => press(cancel)}>{cancel.text}</button>}
    </Modal>
  );
}
