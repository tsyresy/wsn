import { STATUSES, type Mode, type Parcel } from './domain';
import { StatusIcon } from './StatusBadge';

type JourneyTrackProps = {
  status: Parcel['status'];
  confirmedStatus: Parcel['status'];
  mode: Mode;
  compact?: boolean;
};

export default function JourneyTrack({
  status, confirmedStatus, mode, compact = false,
}: JourneyTrackProps) {
  const currentIndex = STATUSES.indexOf(status);
  const confirmedIndex = STATUSES.indexOf(confirmedStatus);
  const firstIndex = compact || currentIndex === 0 ? 0 : 1;
  const stages = STATUSES.slice(firstIndex);
  const ongoing = currentIndex > 0 && currentIndex < STATUSES.length - 1;

  function stageState(index: number) {
    if (index <= confirmedIndex) return 'confirmed';
    if (index <= currentIndex) return 'estimated';
    return 'upcoming';
  }

  return (
    <span
      className={`journey-track ${compact ? 'journey-track-compact' : 'journey-track-detail'}`}
      role={compact ? 'img' : 'list'}
      aria-label={`Étape actuelle : ${status}. Dernière étape confirmée : ${confirmedStatus}.`}
    >
      {stages.map((stage, offset) => {
        const index = offset + firstIndex;
        const isCurrent = index === currentIndex;
        const isActive = ongoing && isCurrent;
        const incomingToActive = ongoing && index + 1 === currentIndex;
        const state = stageState(index);
        return (
          <span
            key={stage}
            className={`journey-track-step is-${state}${isCurrent ? ' is-current' : ''}${isActive ? ' is-active' : ''}`}
            role={compact ? undefined : 'listitem'}
            aria-hidden={compact ? true : undefined}
            aria-current={isCurrent && !compact ? 'step' : undefined}
            title={compact ? stage : undefined}
          >
            {offset < stages.length - 1 && (
              <span className={`journey-track-segment is-${stageState(index + 1)}`} aria-hidden="true">
                {incomingToActive && <span className="journey-track-wave"/>}
              </span>
            )}
            <span className="journey-track-node" aria-hidden="true">
              {(!compact || isCurrent) && <StatusIcon status={stage} mode={mode} active={isActive}/>}
            </span>
            {!compact && (
              <span className="journey-track-label">
                {stage}
                {state === 'estimated' && <small>À confirmer</small>}
              </span>
            )}
          </span>
        );
      })}
    </span>
  );
}
