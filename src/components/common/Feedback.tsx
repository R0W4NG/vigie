import { IonButton, IonIcon } from '@ionic/react';
import { alertCircleOutline, informationCircleOutline, warningOutline } from 'ionicons/icons';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Badge "DÉMO" : rappelle que les cours affichés sont fictifs */
export const DemoBadge: React.FC = () => {
  const { t } = useTranslation();
  return <span className="v-badge demo">{t('common.demo')}</span>;
};

/** Mention légale affichée en bas des écrans financiers */
export const Disclaimer: React.FC = () => {
  const { t } = useTranslation();
  return <p className="v-disclaimer">{t('common.disclaimer')}</p>;
};

export const Banner: React.FC<{ kind?: 'info' | 'warning' | 'danger'; children: ReactNode }> = ({
  kind = 'info',
  children,
}) => (
  <div className={`v-banner ${kind}`} role={kind === 'danger' ? 'alert' : 'status'}>
    <IonIcon
      icon={kind === 'info' ? informationCircleOutline : kind === 'warning' ? warningOutline : alertCircleOutline}
    />
    <div>{children}</div>
  </div>
);

export const EmptyState: React.FC<{
  icon: string;
  title: string;
  text?: string;
  action?: { label: string; onClick: () => void };
}> = ({ icon, title, text, action }) => (
  <div className="v-empty">
    <IonIcon icon={icon} />
    <h3>{title}</h3>
    {text && <p>{text}</p>}
    {action && (
      <IonButton shape="round" onClick={action.onClick}>
        {action.label}
      </IonButton>
    )}
  </div>
);
