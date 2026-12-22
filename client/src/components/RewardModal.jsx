import React from 'react';

export default function RewardModal({
  reward,
  getCardLabel = (cardId) => String(cardId),
  getRelicLabel = (relicId) => String(relicId),
  onSelectCard,
  disabled = false,
}) {
  if (!reward) return null;

  const cardChoices = Array.isArray(reward.cardChoices) ? reward.cardChoices : [];

  return (
    <div className="reward-modal-backdrop" role="dialog" aria-modal="true" aria-label="과업 보상 선택">
      <div className="reward-modal">
        <h3>과업 승리 보상</h3>
        {reward.laborName && (
          <p className="reward-labor-name">달성 과업: {reward.laborName}</p>
        )}

        <div className="reward-summary">
          {typeof reward.healAmount === 'number' && (
            <p>휴식 회복: HP +{reward.healAmount}</p>
          )}
          {reward.relicId && (
            <p>획득 유물: <strong>{getRelicLabel(reward.relicId)}</strong></p>
          )}
        </div>

        <div className="reward-choices">
          <h4>덱에 추가할 카드 선택</h4>
          <div className="reward-card-grid">
            {cardChoices.map((card, idx) => {
              const isObject = card && typeof card === 'object';
              const cardId = isObject ? card.id ?? card.cardId ?? idx : card;
              const label = isObject
                ? card.name || getCardLabel(cardId)
                : getCardLabel(cardId);
              const description = isObject ? card.description || card.desc || '' : '';

              return (
                <button
                  key={`${cardId}-${idx}`}
                  type="button"
                  className="reward-card-btn"
                  disabled={disabled}
                  onClick={() => onSelectCard?.(cardId)}
                >
                  <strong>{label}</strong>
                  {description && <p>{description}</p>}
                </button>
              );
            })}
          </div>
        </div>

        <div className="reward-actions">
          <button
            type="button"
            className="reward-skip-btn"
            disabled={disabled}
            onClick={() => onSelectCard?.(null)}
          >
            카드 추가 없이 다음 과업으로
          </button>
        </div>
      </div>
    </div>
  );
}