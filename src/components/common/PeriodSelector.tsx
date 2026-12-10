import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/react';
import { useTranslation } from 'react-i18next';

import type { Period } from '../../models/types';

const PERIODS: Period[] = ['1D', '1W', '1M', '1Y', 'ALL'];

/** Choix de la période d'un graphique : jour, semaine, mois, année, depuis le début */
const PeriodSelector: React.FC<{ value: Period; onChange: (p: Period) => void }> = ({ value, onChange }) => {
  const { t } = useTranslation();
  return (
    <IonSegment
      className="v-period"
      value={value}
      onIonChange={(e) => e.detail.value && onChange(e.detail.value as Period)}
    >
      {PERIODS.map((p) => (
        <IonSegmentButton key={p} value={p}>
          <IonLabel>{t(`periodsShort.${p}`)}</IonLabel>
        </IonSegmentButton>
      ))}
    </IonSegment>
  );
};

export default PeriodSelector;
