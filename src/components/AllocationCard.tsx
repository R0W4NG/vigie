import { IonLabel, IonSegment, IonSegmentButton } from '@ionic/react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../context/AppContext';
import { allocation } from '../services/portfolio';

import AllocationChart from './charts/AllocationChart';

type Group = 'company' | 'sector' | 'country' | 'currency';

/** Carte "Répartition" : par entreprise, secteur, pays ou devise */
const AllocationCard: React.FC<{ groups?: Group[] }> = ({ groups = ['company', 'sector', 'country'] }) => {
  const { t } = useTranslation();
  const { openPositions, convert, stockOf } = useApp();
  const [group, setGroup] = useState<Group>(groups[0]);

  const slices = useMemo(
    () =>
      allocation(
        openPositions,
        (p) => {
          const stock = stockOf(p.symbol);
          if (group === 'sector') return stock?.sector ?? 'other';
          if (group === 'country') return stock?.country ?? '??';
          if (group === 'currency') return p.currency;
          return p.symbol;
        },
        convert,
      ),
    [openPositions, group, convert, stockOf],
  );

  const labelOf = (key: string) => {
    if (group === 'sector') return t(`sectors.${key}`);
    if (group === 'country') return t(`countries.${key}`, { defaultValue: key });
    if (group === 'company') return stockOf(key)?.name ?? key;
    return key;
  };

  return (
    <div className="v-card">
      <div className="v-card-header">
        <h2 className="v-card-title">{t('allocation.title')}</h2>
      </div>
      <IonSegment value={group} onIonChange={(e) => setGroup(e.detail.value as Group)} className="v-period">
        {groups.map((g) => (
          <IonSegmentButton key={g} value={g}>
            <IonLabel>{t(`allocation.${g}`)}</IonLabel>
          </IonSegmentButton>
        ))}
      </IonSegment>
      <div style={{ marginTop: 12 }}>
        <AllocationChart slices={slices} labelOf={labelOf} othersLabel={t('allocation.others')} />
      </div>
    </div>
  );
};

export default AllocationCard;
