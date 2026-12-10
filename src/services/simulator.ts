/**
 * Simulateur d'intérêts composés : capital de départ + versement mensuel + rendement annuel SUPPOSÉ.
 * C'est un outil pédagogique : le rendement est choisi par l'utilisateur, ce n'est pas une prévision.
 */
export const simulate = (initial: number, monthly: number, ratePct: number, years: number) => {
  const r = Math.pow(1 + ratePct / 100, 1 / 12) - 1; // taux mensuel équivalent
  let value = initial;
  let invested = initial;
  const points = [{ year: 0, value, invested }];
  for (let m = 1; m <= years * 12; m++) {
    value = value * (1 + r) + monthly;
    invested += monthly;
    if (m % 12 === 0) points.push({ year: m / 12, value, invested });
  }
  return points;
};
