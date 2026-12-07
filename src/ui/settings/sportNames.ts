import type { SportNames } from '../../app/profiles';
import type { I18n } from '../../i18n';

/** Sportens namn på valt språk, och Ny profil för standardknapparna (#267). */
export const sportNames =
  (t: I18n['t']): SportNames =>
  (sport) =>
    sport ? t(`template.${sport}`) : t('profile.new');
