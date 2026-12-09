import { useI18n } from '../i18n/i18n';
import { Sheet } from './Sheet';

/** A yes/cancel question in a sheet (the app never uses the browser's confirm()). */
export function ConfirmSheet(props: {
  title: string;
  body: string;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Sheet title={props.title} onClose={props.onClose}>
      <p className="confirm-body">{props.body}</p>
      <div className="editor-actions">
        <button type="button" className="button button-big" onClick={props.onConfirm} disabled={props.busy}>
          {props.confirmLabel}
        </button>
        <button type="button" className="chip-button" onClick={props.onClose}>
          {t('editor.cancel')}
        </button>
      </div>
    </Sheet>
  );
}
