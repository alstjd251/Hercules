import React from 'react';

export default function HandBar({
  hand = [],
  energy = 0,
  disabled = false,
  getCardLabel = (card) => String(card),
  onPlayCard,
}) {
  return (
    <section className="hand-bar" aria-label="패 목록">
      <div className="hand-header">
        <h4>손패 ({hand.length})</h4>
        <span>남은 에너지: {energy}</span>
      </div>

      {hand.length === 0 ? (
        <p className="hand-empty">손패가 없습니다. 턴 종료를 눌러 주세요.</p>
      ) : (
        <div className="hand-cards">
          {hand.map((card, idx) => {
            const isObject = card && typeof card === 'object';
            const cardId = isObject ? card.id ?? card.cardId ?? idx : card;
            const cost = isObject ? Number(card.cost ?? 0) : 0;
            const label = isObject
              ? card.name || getCardLabel(cardId)
              : getCardLabel(cardId);
            const description = isObject ? card.description || card.desc || '' : '';
            const canAfford = energy >= cost;
            const isCardDisabled = disabled || !canAfford;

            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                className={`hand-card ${!canAfford ? 'unaffordable' : ''}`}
                disabled={isCardDisabled}
                onClick={() => onPlayCard?.(idx, card)}
              >
                <div className="hand-card-top">
                  <strong className="hand-card-name">{label}</strong>
                  {isObject && <span className="hand-card-cost">{cost}</span>}
                </div>
                {description && (
                  <p className="hand-card-desc">{description}</p>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}