import { AppText, Button, Sheet } from '@baari/ui';
import { useT } from '@/lib/i18n';

/** "Are you sure?" for actions that cannot be undone (cancel token, delete account). */
export function ConfirmSheet(props: {
  visible: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
  busy?: boolean;
}) {
  const t = useT();
  return (
    <Sheet visible={props.visible} onClose={props.onClose} title={props.title}>
      <AppText>{props.message}</AppText>
      <Button label={t('common.confirm')} onPress={props.onConfirm} loading={props.busy} />
      <Button label={t('common.back')} variant="ghost" onPress={props.onClose} />
    </Sheet>
  );
}
