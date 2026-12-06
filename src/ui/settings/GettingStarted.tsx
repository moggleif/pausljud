import type { GettingStartedStep } from '../../app/gettingStarted';
import { useI18n } from '../i18nContext';

type StepId = GettingStartedStep['id'];

interface Props {
  steps: readonly GettingStartedStep[];
  dismissed: boolean;
  onGo: (step: StepId) => void;
  onDismiss: () => void;
}

function StepText({ step }: { step: GettingStartedStep }) {
  const { t } = useI18n();
  if (step.id === 'sounds')
    return <>{t('start.sounds', { count: step.withSound, total: step.total })}</>;
  return <>{t(`start.${step.id}`)}</>;
}

function Step({ step, onGo }: { step: GettingStartedStep; onGo: (step: StepId) => void }) {
  const { t } = useI18n();
  return (
    <li class={step.done ? 'start-step done' : 'start-step'}>
      <span class="start-status">
        <span aria-hidden="true">{step.done ? '✓' : '○'}</span>{' '}
        <span class="visually-hidden">{t(step.done ? 'start.done' : 'start.todo')}: </span>
      </span>
      <span class="start-text">
        <StepText step={step} />
      </span>
      <button type="button" class="secondary" onClick={() => onGo(step.id)}>
        {t(`start.go.${step.id}`)}
      </button>
    </li>
  );
}

/** De tre stegen till första matchen, tills de är klara eller kortet stängts (#173). */
export function GettingStarted({ steps, dismissed, onGo, onDismiss }: Props) {
  const { t } = useI18n();
  if (dismissed || steps.every((s) => s.done)) return null;
  return (
    <section class="card start">
      <h2>{t('start.title')}</h2>
      <ol class="start-steps">
        {steps.map((step) => (
          <Step key={step.id} step={step} onGo={onGo} />
        ))}
      </ol>
      <button type="button" class="secondary" onClick={onDismiss}>
        {t('start.dismiss')}
      </button>
    </section>
  );
}
