function Field({ id, label, type = 'text', value, onChange, error, step, min, max, disabled }) {
    return (
        <div style={{ marginBottom: 10 }}>
            <label htmlFor={id} className="field-label">{label}</label>
            <input type={type} step={step} min={min} max={max} disabled={disabled} id={id} style={{ width: '100%' }} className={error ? 'is-invalid' : ''} value={value} onChange={(e) => onChange(e.target.value)}/>
            {error && <div className="invalid-feedback">{error}</div>}
        </div>
    );
}

export default Field;
