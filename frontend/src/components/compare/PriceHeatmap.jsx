/**
 * PriceHeatmap Component
 * Visualizes price distribution across neighborhoods
 */
export default function PriceHeatmap({ data1, data2, ville1, ville2 }) {
  const getColorForPrice = (price, minPrice, maxPrice) => {
    const normalized = (price - minPrice) / (maxPrice - minPrice);
    
    // Color scale from green (low) to red (high)
    if (normalized < 0.25) return '#22c55e';
    if (normalized < 0.5) return '#84cc16';
    if (normalized < 0.75) return '#eab308';
    return '#ef4444';
  };

  const renderHeatmap = (data, ville) => {
    if (!data || data.length === 0) {
      return (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '200px',
          color: 'var(--text-muted)',
          fontSize: '14px',
        }}>
          Aucune donnée disponible pour {ville}
        </div>
      );
    }

    const prices = data.map(d => d.prix_m2);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    return (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: '8px' }}>
        {data.map((item) => (
          <div
            key={item.quartier}
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-sm)',
              background: getColorForPrice(item.prix_m2, minPrice, maxPrice),
              color: '#fff',
              fontSize: '11px',
              fontWeight: 600,
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
            title={`${item.quartier}: ${item.prix_m2.toLocaleString('fr-MA')} DH/m²`}
          >
            <div style={{ marginBottom: '4px' }}>{item.quartier}</div>
            <div style={{ fontSize: '13px', fontWeight: 700 }}>
              {item.prix_m2.toLocaleString('fr-MA')}
            </div>
            <div style={{ fontSize: '10px', opacity: 0.9 }}>DH/m²</div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      padding: 'var(--space-lg)',
      boxShadow: 'var(--shadow-sm)',
    }}>
      <h3 style={{
        fontFamily: "'Sora', sans-serif",
        fontSize: '16px',
        fontWeight: 700,
        color: 'var(--text-primary)',
        marginBottom: 'var(--space-md)',
      }}>
        Distribution des prix par quartier
      </h3>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-lg)' }}>
        {/* Ville 1 Heatmap */}
        <div>
          <h4 style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--primary)',
            marginBottom: 'var(--space-sm)',
          }}>
            {ville1}
          </h4>
          {renderHeatmap(data1, ville1)}
        </div>

        {/* Ville 2 Heatmap */}
        <div>
          <h4 style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--accent)',
            marginBottom: 'var(--space-sm)',
          }}>
            {ville2}
          </h4>
          {renderHeatmap(data2, ville2)}
        </div>
      </div>

      {/* Legend */}
      <div style={{
        marginTop: 'var(--space-md)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '8px',
        fontSize: '12px',
        color: 'var(--text-secondary)',
      }}>
        <span>Prix bas</span>
        <div style={{ width: '120px', height: '12px', background: 'linear-gradient(to right, #22c55e, #84cc16, #eab308, #ef4444)', borderRadius: '6px' }} />
        <span>Prix élevé</span>
      </div>
    </div>
  );
}
